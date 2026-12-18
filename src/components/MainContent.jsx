import { useState, useEffect, useCallback } from 'react';
import { API_URL, buildAuthHeaders, fetchWithTimeout } from '../api';
import AuthPanel from './AuthPanel';

function MainContent({ token, user, onAuthSuccess, onLogout }) {
  const [isLargeText, setIsLargeText] = useState(false);

  const isAdmin = user?.role === 'admin';

  // Part 1: Learning resources CRUD (PostgreSQL)
  const [items, setItems] = useState([]);
  const [serverStatus, setServerStatus] = useState('');
  const [dbStatus, setDbStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Add new resource form (POST - Admin only)
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);

  // Edit resource state (PATCH - Admin only)
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editError, setEditError] = useState(null);

  // Part 2: External public Dictionary API
  const [searchWord, setSearchWord] = useState('dyslexia');
  const [dictResult, setDictResult] = useState(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState(null);

  // Part 3: AI text simplification (JWT protected: student & admin)
  const [aiResults, setAiResults] = useState({});
  const [aiLoadingId, setAiLoadingId] = useState(null);
  const [aiErrors, setAiErrors] = useState({});

  const fetchBackendData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [statusRes, itemsRes] = await Promise.all([
        fetchWithTimeout(`${API_URL}/status`, {}, 60000),
        fetchWithTimeout(`${API_URL}/items`, {}, 60000)
      ]);

      if (!statusRes.ok || !itemsRes.ok) {
        throw new Error('Failed to load data from server.');
      }

      const statusData = await statusRes.json();
      const itemsData = await itemsRes.json();

      setServerStatus(statusData.status);
      setDbStatus(statusData.database || '');
      setItems(itemsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBackendData();
  }, [fetchBackendData]);

  const formatApiError = (status, data, fallback) => {
    const detail = data?.error || fallback;
    if (status === 401) {
      return `Unauthorized (401): ${detail}`;
    }
    if (status === 403) {
      return `Forbidden (403): ${detail}`;
    }
    return `${detail} (HTTP ${status})`;
  };

  // POST: Add a new learning resource (Protected: Admin only)
  const handleAddItem = async (e) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setActionError(null);

    if (!title.trim()) {
      setFormError('Title is required. Please enter a title before submitting.');
      return;
    }

    try {
      const response = await fetchWithTimeout(
        `${API_URL}/items`,
        {
          method: 'POST',
          headers: buildAuthHeaders(token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: title.trim(),
            category: category.trim(),
            description: description.trim()
          })
        },
        25000
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(formatApiError(response.status, data, 'Failed to add item'));
      }

      setItems((prev) => [...prev, data]);
      setTitle('');
      setCategory('');
      setDescription('');
      setFormSuccess(`Resource "${data.title}" saved to PostgreSQL.`);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const startEditing = (item) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditCategory(item.category);
    setEditDescription(item.description);
    setEditError(null);
    setActionError(null);
  };

  // PATCH: Update an existing resource (Protected: Admin only)
  const handleUpdateItem = async (id) => {
    setEditError(null);
    setActionError(null);

    if (!editTitle.trim()) {
      setEditError('Title cannot be empty.');
      return;
    }

    try {
      const response = await fetchWithTimeout(
        `${API_URL}/items/${id}`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: editTitle.trim(),
            category: editCategory.trim(),
            description: editDescription.trim()
          })
        },
        25000
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(formatApiError(response.status, data, 'Failed to update item'));
      }

      setItems((prev) => prev.map((item) => (item.id === id ? data : item)));
      setEditingId(null);
    } catch (err) {
      setEditError(err.message);
    }
  };

  // DELETE: Remove a resource (Protected: Admin only)
  const handleDeleteItem = async (id) => {
    setActionError(null);

    try {
      const response = await fetchWithTimeout(
        `${API_URL}/items/${id}`,
        {
          method: 'DELETE',
          headers: buildAuthHeaders(token)
        },
        25000
      );

      if (!response.ok && response.status !== 204) {
        const data = await response.json().catch(() => ({}));
        throw new Error(formatApiError(response.status, data, 'Failed to delete item'));
      }

      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setActionError(err.message);
    }
  };

  // Part 2: External Free Dictionary API via Backend
  const handleDictionarySearch = async (e) => {
    e.preventDefault();
    const cleanWord = searchWord.trim();
    if (!cleanWord) {
      setDictError('Please enter an English word.');
      return;
    }
    if (!/^[a-zA-Z-]+$/.test(cleanWord)) {
      setDictError('Please use English letters only (e.g. "apple" or "dyslexia").');
      return;
    }

    try {
      setDictLoading(true);
      setDictError(null);
      setDictResult(null);

      const response = await fetchWithTimeout(
        `${API_URL}/dictionary/${encodeURIComponent(cleanWord)}`,
        {},
        20000
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(formatApiError(response.status, data, 'Word not found'));
      }

      setDictResult(data);
    } catch (err) {
      setDictError(err.message);
    } finally {
      setDictLoading(false);
    }
  };

  // Part 3: AI text simplification (Protected: Student & Admin)
  const handleSimplifyWithAI = async (item) => {
    try {
      setAiLoadingId(item.id);
      setAiErrors((prev) => ({ ...prev, [item.id]: null }));

      const response = await fetchWithTimeout(
        `${API_URL}/ai/simplify`,
        {
          method: 'POST',
          headers: buildAuthHeaders(token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: item.title,
            description: item.description
          })
        },
        60000
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(formatApiError(response.status, data, 'AI simplification failed'));
      }

      setAiResults((prev) => ({ ...prev, [item.id]: data.simplifiedText }));
    } catch (err) {
      setAiErrors((prev) => ({ ...prev, [item.id]: err.message }));
    } finally {
      setAiLoadingId(null);
    }
  };

  return (
    <main className={isLargeText ? 'large-text-mode' : ''}>
      {/* Hero Section */}
      <section className="page-hero">
        <div className="hero-content">
          <div className="hero-top-row">
            <span className="section-label">LEARNING FOR EVERYONE</span>
            <button
              type="button"
              onClick={() => setIsLargeText(!isLargeText)}
              className={`font-toggle-btn ${isLargeText ? 'font-toggle-btn--active' : ''}`}
              aria-pressed={isLargeText}
            >
              <span className="font-toggle-icon" aria-hidden="true">Aa</span>
              {isLargeText ? 'Normal Font Size' : 'Increase Font Size'}
            </button>
          </div>

          <h1>Accessible Learning</h1>
          <p className="hero-subtitle">
            Learning becomes more manageable when information is clearly organized and presented
            in different formats. Explore audio pronunciation, easy-read AI summaries, and
            dyslexia-friendly study guides.
          </p>

          <div className="hero-highlights">
            <div className="hero-stat">
              <strong>Audio Dictionary</strong>
              <span>Definitions &amp; spoken pronunciation</span>
            </div>
            <div className="hero-stat">
              <strong>AI Easy-Read</strong>
              <span>Short, clear study summaries</span>
            </div>
            <div className="hero-stat">
              <strong>Role-Based Cloud DB</strong>
              <span>Neon PostgreSQL + JWT Auth</span>
            </div>
          </div>
        </div>
      </section>

      {/* Authentication & Role Status Panel */}
      <AuthPanel user={user} onAuthSuccess={onAuthSuccess} onLogout={onLogout} />

      {/* Overview Section */}
      <section className="content-section section-card">
        <h2>What Is Accessible Learning?</h2>
        <div className="about-grid">
          <p>
            Accessible learning means presenting educational information in ways that different
            students can comfortably read, understand, and use.
          </p>
          <p>
            Some learners benefit from larger text and shorter explanations, while others rely on
            audio pronunciation or structured cards. Offering multiple formats makes studying
            calmer and more flexible.
          </p>
        </div>
      </section>

      {/* PART 2: External Public API (Dictionary & Pronunciation) */}
      <section id="dictionary-section" className="content-section section-card">
        <div className="section-heading">
          <div>
            <h2>Word Helper (Dictionary API)</h2>
            <p className="section-subtitle">
              Look up difficult English words to read a clear definition and listen to pronunciation.
            </p>
          </div>
        </div>

        <form onSubmit={handleDictionarySearch} className="inline-search-form">
          <input
            type="text"
            placeholder="Enter an English word (e.g. dyslexia, apple, reading)"
            value={searchWord}
            onChange={(e) => setSearchWord(e.target.value)}
            aria-label="English word to look up"
          />
          <button type="submit" className="button" disabled={dictLoading}>
            {dictLoading ? 'Searching...' : 'Look Up'}
          </button>
        </form>

        {dictLoading && (
          <div className="alert-info" role="status">
            Loading word definition from Dictionary API...
          </div>
        )}

        {dictError && (
          <div className="alert-error" role="alert">
            {dictError}
          </div>
        )}

        {dictResult && (
          <div className="dict-result-card">
            <div className="dict-result-header">
              <h3>{dictResult.word}</h3>
              {dictResult.phonetic && (
                <span className="phonetic-pill">{dictResult.phonetic}</span>
              )}
              {dictResult.partOfSpeech && (
                <span className="pos-pill">{dictResult.partOfSpeech}</span>
              )}
            </div>
            <p className="dict-definition">
              <strong>Definition:</strong> {dictResult.definition}
            </p>
            {dictResult.example && (
              <blockquote className="dict-example">
                &ldquo;{dictResult.example}&rdquo;
              </blockquote>
            )}
            {dictResult.audioUrl && (
              <audio controls src={dictResult.audioUrl} className="dict-audio">
                Your browser does not support audio playback.
              </audio>
            )}
          </div>
        )}
      </section>

      {/* PART 1 & PART 3: Learning Resources (PostgreSQL CRUD + JWT-protected AI Simplify) */}
      <section id="resources-section" className="content-section section-card">
        <div className="section-heading">
          <div>
            <h2>
              Learning Resources
              {serverStatus && (
                <span className="status-pill">
                  Server: {serverStatus}
                  {dbStatus ? ` · DB: ${dbStatus}` : ''}
                </span>
              )}
            </h2>
            <p className="section-subtitle">
              Stored in Neon PostgreSQL. Students &amp; Admins can simplify text with AI; Admins can
              create, edit, and delete cards.
            </p>
          </div>
        </div>

        {!user && (
          <div className="alert-info">
            Viewing as <strong>Guest</strong>. Log in above as <strong>Student</strong> or{' '}
            <strong>Admin</strong> to use AI Text Simplification. Admin credentials are required
            to add, edit, or delete resources.
          </div>
        )}

        {user && !isAdmin && (
          <div className="alert-info">
            Logged in as <strong>Student</strong>. You can run AI Text Simplification on any card.
            Creating, editing, or deleting resources is restricted to <strong>Admin</strong> accounts.
          </div>
        )}

        {actionError && (
          <div className="alert-error" role="alert">
            {actionError}
          </div>
        )}

        {loading && (
          <div className="alert-info" role="status">
            Loading resources from server... If the backend on Render is waking up from sleep, the
            first request can take 30–50 seconds.
          </div>
        )}

        {error && (
          <div className="alert-error" role="alert">
            <p style={{ margin: '0 0 10px 0' }}>{error}</p>
            <button
              type="button"
              className="button button--secondary"
              style={{ marginTop: 0 }}
              onClick={fetchBackendData}
            >
              Retry Connection
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="resources-grid">
            {items.map((item) => (
              <article key={item.id} className="resource-item-card">
                {editingId === item.id ? (
                  <div className="edit-resource-form">
                    {editError && (
                      <div className="alert-error" role="alert" style={{ margin: 0 }}>
                        {editError}
                      </div>
                    )}
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Title"
                    />
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      placeholder="Category"
                    />
                    <textarea
                      rows={3}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description"
                    />
                    <div className="card-actions">
                      <button
                        type="button"
                        className="button"
                        onClick={() => handleUpdateItem(item.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="button button--secondary"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="resource-card-top">
                      <span className="category-pill">{item.category}</span>
                      <h3>{item.title}</h3>
                      <p className="resource-desc">{item.description}</p>
                    </div>

                    <div className="card-actions">
                      <button
                        type="button"
                        className="button button--ai"
                        onClick={() => handleSimplifyWithAI(item)}
                        disabled={aiLoadingId === item.id}
                      >
                        {aiLoadingId === item.id ? 'Simplifying...' : 'Simplify Text (AI)'}
                      </button>

                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            className="button button--secondary"
                            onClick={() => startEditing(item)}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="button button--danger"
                            onClick={() => handleDeleteItem(item.id)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>

                    {aiErrors[item.id] && (
                      <div className="alert-error" role="alert" style={{ marginTop: '12px' }}>
                        AI Error: {aiErrors[item.id]}
                      </div>
                    )}

                    {aiResults[item.id] && (
                      <div className="ai-result-box">
                        <strong>AI Easy-Read Version</strong>
                        <p>{aiResults[item.id]}</p>
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
        )}

        <div className="add-resource-box">
          <h3>
            Add New Resource{' '}
            <span className={`role-badge ${isAdmin ? 'role-badge--admin' : 'role-badge--student'}`}>
              {isAdmin ? 'ADMIN ENABLED' : 'ADMIN ONLY'}
            </span>
          </h3>

          {formError && (
            <div className="alert-error" role="alert">
              {formError}
            </div>
          )}
          {formSuccess && (
            <div className="alert-success" role="status">
              {formSuccess}
            </div>
          )}

          <form onSubmit={handleAddItem} className="add-resource-form">
            <div className="form-row-two">
              <input
                type="text"
                placeholder="Title (required)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <input
                type="text"
                placeholder="Category (e.g. Reading Tools)"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <textarea
              rows={3}
              placeholder="Short description of this learning resource"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <div>
              <button type="submit" className="button">
                Add Resource
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}

export default MainContent;
