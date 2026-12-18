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
      <section className="page-hero">
        <div>
          <button
            onClick={() => setIsLargeText(!isLargeText)}
            className="button"
            style={{ marginBottom: '20px' }}
          >
            {isLargeText ? 'Normal Font Size' : 'Increase Font Size'}
          </button>

          <p className="section-label">LEARNING FOR EVERYONE</p>
          <h1>Accessible Learning</h1>
          <p>
            Learning becomes more manageable when information is clearly
            organized and presented in different ways. Small changes can help
            students understand and use educational materials more effectively.
          </p>
        </div>
      </section>

      {/* Authentication & Role Status Panel */}
      <AuthPanel user={user} onAuthSuccess={onAuthSuccess} onLogout={onLogout} />

      <section className="content-section">
        <h2>What Is Accessible Learning?</h2>
        <p>
          Accessible learning means presenting educational information in ways that different students can use. It considers how people read, understand, interact with, and respond to learning materials.
        </p>
        <p>
          Some students benefit from shorter explanations, while others may find diagrams, audio or practical examples helpful. Offering different formats can make learning more flexible.
        </p>
      </section>

      {/* PART 2: External Public API (Dictionary & Pronunciation) */}
      <section id="dictionary-section" className="content-section">
        <h2>Word Helper (Dictionary API)</h2>
        <p>Look up difficult English words to see a clear definition and listen to pronunciation.</p>

        <form onSubmit={handleDictionarySearch} style={{ display: 'flex', gap: '10px', maxWidth: '500px', marginBottom: '15px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Enter an English word (e.g. reading)"
            value={searchWord}
            onChange={(e) => setSearchWord(e.target.value)}
            style={{ padding: '8px', flex: 1 }}
          />
          <button type="submit" className="button" disabled={dictLoading} style={{ marginTop: 0 }}>
            {dictLoading ? 'Searching...' : 'Look Up'}
          </button>
        </form>

        {dictLoading && <p>Loading word definition from Dictionary API...</p>}

        {dictError && (
          <div className="alert-error" role="alert">
            {dictError}
          </div>
        )}

        {dictResult && (
          <div style={{ border: '1px solid #4a90e2', borderRadius: '8px', padding: '15px', backgroundColor: '#f8fbff', marginBottom: '15px' }}>
            <h3 style={{ marginTop: 0 }}>
              {dictResult.word} {dictResult.phonetic && <span>({dictResult.phonetic})</span>}
            </h3>
            {dictResult.partOfSpeech && <p><strong>Part of speech:</strong> {dictResult.partOfSpeech}</p>}
            <p><strong>Definition:</strong> {dictResult.definition}</p>
            {dictResult.example && <p><strong>Example:</strong> &quot;{dictResult.example}&quot;</p>}
            {dictResult.audioUrl && (
              <audio controls src={dictResult.audioUrl} style={{ marginTop: '8px' }}>
                Your browser does not support audio playback.
              </audio>
            )}
          </div>
        )}
      </section>

      {/* PART 1 & PART 3: Learning Resources (PostgreSQL CRUD + JWT-protected AI Simplify) */}
      <section id="resources-section" className="content-section">
        <h2>
          Learning Resources{' '}
          {serverStatus && (
            <span className="status-pill">
              Server: {serverStatus}
              {dbStatus ? ` | DB: ${dbStatus}` : ''}
            </span>
          )}
        </h2>

        {!user && (
          <div className="alert-info">
            Viewing as <strong>Guest</strong>. Log in as a <strong>Student</strong> or <strong>Admin</strong> to use AI Text Simplification. Admin credentials are required to create, edit, or delete resources.
          </div>
        )}

        {user && !isAdmin && (
          <div className="alert-info">
            Logged in as <strong>Student</strong>. You can run AI Text Simplification on any card. Modifying or deleting database resources is restricted to <strong>Admin</strong> accounts.
          </div>
        )}

        {actionError && (
          <div className="alert-error" role="alert">
            {actionError}
          </div>
        )}

        {loading && (
          <div className="alert-info" role="status">
            Loading resources from server... If the backend on Render is waking up from sleep, the first request can take 30–50 seconds.
          </div>
        )}

        {error && (
          <div className="alert-error" role="alert">
            <p style={{ margin: '0 0 8px 0' }}>{error}</p>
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
          <div>
            {items.map((item) => (
              <div
                key={item.id}
                className="resource-item-card"
              >
                {editingId === item.id ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '480px' }}>
                    {editError && (
                      <div className="alert-error" role="alert" style={{ margin: 0 }}>
                        {editError}
                      </div>
                    )}
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      style={{ padding: '8px' }}
                    />
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      style={{ padding: '8px' }}
                    />
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      style={{ padding: '8px' }}
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" className="button" onClick={() => handleUpdateItem(item.id)}>
                        Save
                      </button>
                      <button type="button" className="button button--secondary" onClick={() => setEditingId(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3>{item.title}</h3>
                    <p><strong>Category:</strong> {item.category}</p>
                    <p>{item.description}</p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                      <button
                        type="button"
                        className="button"
                        onClick={() => handleSimplifyWithAI(item)}
                        disabled={aiLoadingId === item.id}
                      >
                        {aiLoadingId === item.id ? 'AI Simplifying...' : 'Simplify Text (AI)'}
                      </button>

                      {isAdmin && (
                        <>
                          <button type="button" className="button button--secondary" onClick={() => startEditing(item)}>
                            Edit
                          </button>

                          <button type="button" className="button button--danger" onClick={() => handleDeleteItem(item.id)}>
                            Delete
                          </button>
                        </>
                      )}
                    </div>

                    {aiErrors[item.id] && (
                      <div className="alert-error" role="alert" style={{ marginTop: '10px' }}>
                        AI Error: {aiErrors[item.id]}
                      </div>
                    )}

                    {aiResults[item.id] && (
                      <div style={{ marginTop: '12px', padding: '10px', backgroundColor: '#f0fdf4', borderLeft: '4px solid #22c55e', borderRadius: '4px' }}>
                        <strong>AI Easy-Read Version:</strong>
                        <p style={{ margin: '5px 0 0 0' }}>{aiResults[item.id]}</p>
                      </div>
                    )}
                  </>
                )}
              </div>
            ))}
          </div>
        )}

        <h3 style={{ marginTop: '24px' }}>
          Add New Resource {isAdmin ? '(Admin)' : '(Admin Only)'}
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

        <form onSubmit={handleAddItem} style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '460px' }}>
          <input
            type="text"
            placeholder="Title (required)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: '8px' }}
          />
          <input
            type="text"
            placeholder="Category (e.g. Reading Tools)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            style={{ padding: '8px' }}
          />
          <input
            type="text"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ padding: '8px' }}
          />
          <button type="submit" className="button">
            Add Resource
          </button>
        </form>
      </section>
    </main>
  );
}

export default MainContent;
