import { useState, useEffect, useCallback, useMemo } from 'react';
import { API_URL, buildAuthHeaders, fetchWithTimeout } from '../api';
import AuthPanel from './AuthPanel';

const MAX_TITLE_LENGTH = 255;
const MAX_CATEGORY_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 5000;

function omitKey(obj, key) {
  const next = { ...obj };
  delete next[key];
  return next;
}

function MainContent({
  activePage,
  onNavigate,
  token,
  user,
  isLargeText,
  onToggleLargeText,
  onAuthSuccess,
  onLogout
}) {
  const userRole = typeof user?.role === 'string' ? user.role.trim() : '';
  const isAdmin = userRole === 'admin';

  // Part 1: Learning resources CRUD (PostgreSQL)
  const [items, setItems] = useState([]);
  const [resourceSearch, setResourceSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [serverStatus, setServerStatus] = useState('');
  const [dbStatus, setDbStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Add new resource form (POST - Admin only)
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);

  // Edit resource state (PATCH - Admin only)
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [editError, setEditError] = useState(null);

  // Safe inline delete confirmation state (Admin only)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Part 2: External public Dictionary API
  const [searchWord, setSearchWord] = useState('dyslexia');
  const [dictResult, setDictResult] = useState(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState(null);
  const [speechNotice, setSpeechNotice] = useState(null);

  // Part 3: AI text simplification (JWT protected: student & admin)
  const [aiResults, setAiResults] = useState({});
  const [aiLoadingId, setAiLoadingId] = useState(null);
  const [aiErrors, setAiErrors] = useState({});

  // Standalone AI Assistant page state
  const [aiCustomTitle, setAiCustomTitle] = useState('');
  const [aiCustomText, setAiCustomText] = useState('');
  const [aiCustomResult, setAiCustomResult] = useState('');
  const [aiCustomModel, setAiCustomModel] = useState('');
  const [aiCustomError, setAiCustomError] = useState(null);
  const [aiCustomLoading, setAiCustomLoading] = useState(false);

  // Reset editing, confirmation, and feedback states whenever user session/role changes
  useEffect(() => {
    setEditingId(null);
    setEditTitle('');
    setEditCategory('');
    setEditDescription('');
    setEditError(null);
    setActionError(null);
    setFormError(null);
    setFormSuccess(null);
    setConfirmDeleteId(null);
  }, [user, isAdmin]);

  // Case-insensitive deduplicated category options for the filter select
  const uniqueCategories = useMemo(() => {
    const seen = new Set();
    const categories = [];
    for (const item of items) {
      const cat = typeof item.category === 'string' ? item.category.trim() : '';
      if (!cat) continue;
      const key = cat.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        categories.push(cat);
      }
    }
    return categories;
  }, [items]);

  // Reset selectedCategory to 'All' if that category no longer exists after edit/delete
  useEffect(() => {
    if (selectedCategory === 'All') {
      return;
    }
    const stillExists = uniqueCategories.some(
      (cat) => cat.toLowerCase() === selectedCategory.toLowerCase()
    );
    if (!stillExists) {
      setSelectedCategory('All');
    }
  }, [uniqueCategories, selectedCategory]);

  // Single memoized filter calculation shared by empty-state check and grid rendering
  const filteredItems = useMemo(() => {
    const q = resourceSearch.trim().toLowerCase();
    const selectedLower = selectedCategory.toLowerCase();

    return items.filter((item) => {
      const itemCategory = (item.category || '').toLowerCase();
      const matchesCategory =
        selectedCategory === 'All' || itemCategory === selectedLower;
      const matchesSearch =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        itemCategory.includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [items, resourceSearch, selectedCategory]);

  const fetchBackendData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Load /status and /items independently so a status outage does not hide resources
      const [statusOutcome, itemsOutcome] = await Promise.allSettled([
        fetchWithTimeout(`${API_URL}/status`, {}, 60000),
        fetchWithTimeout(`${API_URL}/items`, {}, 60000)
      ]);

      if (statusOutcome.status === 'fulfilled' && statusOutcome.value.ok) {
        const statusData = await statusOutcome.value.json().catch(() => null);
        setServerStatus(statusData?.status || 'ok');
        setDbStatus(statusData?.database || '');
      } else {
        setServerStatus('unavailable');
        setDbStatus('');
      }

      if (itemsOutcome.status === 'rejected') {
        throw itemsOutcome.reason;
      }

      if (!itemsOutcome.value.ok) {
        throw new Error('Failed to load learning resources from server.');
      }

      const itemsData = await itemsOutcome.value.json();
      setItems(Array.isArray(itemsData) ? itemsData : []);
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
    if (isAdding) return;

    setFormError(null);
    setFormSuccess(null);
    setActionError(null);

    const trimmedTitle = title.trim();
    const trimmedCategory = category.trim();
    const trimmedDescription = description.trim();

    if (!trimmedTitle) {
      setFormError('Title is required. Please enter a title before submitting.');
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setFormError(`Title must be at most ${MAX_TITLE_LENGTH} characters.`);
      return;
    }
    if (trimmedCategory.length > MAX_CATEGORY_LENGTH) {
      setFormError(`Category must be at most ${MAX_CATEGORY_LENGTH} characters.`);
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      setFormError(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }

    try {
      setIsAdding(true);
      const response = await fetchWithTimeout(
        `${API_URL}/items`,
        {
          method: 'POST',
          headers: buildAuthHeaders(token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: trimmedTitle,
            category: trimmedCategory,
            description: trimmedDescription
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
    } finally {
      setIsAdding(false);
    }
  };

  const startEditing = (item) => {
    setConfirmDeleteId(null);
    setEditingId(item.id);
    setEditTitle(item.title || '');
    setEditCategory(item.category || '');
    setEditDescription(item.description || '');
    setEditError(null);
    setActionError(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditError(null);
  };

  // PATCH: Update an existing resource (Protected: Admin only)
  const handleUpdateItem = async (id) => {
    if (savingId === id) return;

    setEditError(null);
    setActionError(null);

    const trimmedTitle = editTitle.trim();
    const trimmedCategory = editCategory.trim();
    const trimmedDescription = editDescription.trim();

    if (!trimmedTitle) {
      setEditError('Title cannot be empty.');
      return;
    }
    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setEditError(`Title must be at most ${MAX_TITLE_LENGTH} characters.`);
      return;
    }
    if (!trimmedCategory) {
      setEditError('Category cannot be empty.');
      return;
    }
    if (trimmedCategory.length > MAX_CATEGORY_LENGTH) {
      setEditError(`Category must be at most ${MAX_CATEGORY_LENGTH} characters.`);
      return;
    }
    if (!trimmedDescription) {
      setEditError('Description cannot be empty.');
      return;
    }
    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      setEditError(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }

    try {
      setSavingId(id);
      const response = await fetchWithTimeout(
        `${API_URL}/items/${id}`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: trimmedTitle,
            category: trimmedCategory,
            description: trimmedDescription
          })
        },
        25000
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(formatApiError(response.status, data, 'Failed to update item'));
      }

      setItems((prev) => prev.map((item) => (item.id === id ? data : item)));
      // Drop stale AI summary/error because the resource text has changed
      setAiResults((prev) => omitKey(prev, id));
      setAiErrors((prev) => omitKey(prev, id));
      setEditingId(null);
      setEditError(null);
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingId(null);
    }
  };

  // DELETE: Remove a resource after inline confirmation (Protected: Admin only)
  const handleDeleteItem = async (id) => {
    if (deletingId === id) return;
    setActionError(null);

    try {
      setDeletingId(id);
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
      setAiResults((prev) => omitKey(prev, id));
      setAiErrors((prev) => omitKey(prev, id));
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  // Part 2: External Public Dictionary API via Backend
  const handleDictionarySearch = async (e) => {
    e.preventDefault();
    setSpeechNotice(null);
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

  const handleSpeakWord = (wordText) => {
    setSpeechNotice(null);
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      !window.speechSynthesis ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      setSpeechNotice(
        'Browser speech synthesis is not supported on this device. Please try a modern desktop browser or a word with an audio clip.'
      );
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(wordText);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeechNotice('Could not play pronunciation audio in this browser.');
    }
  };

  // Part 3: AI text simplification on resource cards (Protected: Student & Admin)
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

  // Standalone AI Assistant page handler (JWT protected: Student & Admin)
  const handleCustomAiSubmit = async (e) => {
    e.preventDefault();
    if (aiCustomLoading) return;

    setAiCustomError(null);
    setAiCustomResult('');
    setAiCustomModel('');

    const cleanText = aiCustomText.trim();
    if (!cleanText) {
      setAiCustomError('Please enter or select study text to simplify.');
      return;
    }
    if (cleanText.length > MAX_DESCRIPTION_LENGTH) {
      setAiCustomError(`Text must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }

    try {
      setAiCustomLoading(true);
      const response = await fetchWithTimeout(
        `${API_URL}/ai/simplify`,
        {
          method: 'POST',
          headers: buildAuthHeaders(token, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            title: aiCustomTitle.trim(),
            description: cleanText
          })
        },
        60000
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(formatApiError(response.status, data, 'AI simplification failed'));
      }

      setAiCustomResult(data.simplifiedText || '');
      setAiCustomModel(data.model || '');
    } catch (err) {
      setAiCustomError(err.message);
    } finally {
      setAiCustomLoading(false);
    }
  };

  const renderFontToggle = () => (
    <button
      type="button"
      onClick={onToggleLargeText}
      className="button button--secondary"
      aria-pressed={isLargeText}
    >
      {isLargeText ? 'Normal Font Size' : 'Increase Font Size'}
    </button>
  );

  // Page 1: Home
  if (activePage === 'home') {
    return (
      <main>
        <section className="page-hero">
          <div className="hero-content">
            <div className="hero-top-row">
              <p className="section-label">LEARNING FOR EVERYONE</p>
              {renderFontToggle()}
            </div>

            <h1>Accessible Learning</h1>
            <p>
              Learning becomes more manageable when information is clearly organized and
              presented in different ways. Explore our dyslexia guide, audio dictionary,
              PostgreSQL study resources, and AI text simplifier.
            </p>

            <div className="hero-actions">
              <button
                type="button"
                className="button"
                onClick={() => onNavigate('resources')}
              >
                Open Resources
              </button>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => onNavigate('dictionary')}
              >
                Try Word Helper
              </button>
              {serverStatus && (
                <span
                  className={`status-pill ${
                    serverStatus === 'unavailable' ? 'status-pill--warn' : ''
                  }`}
                >
                  Server: {serverStatus}
                  {dbStatus ? ` | DB: ${dbStatus}` : ''}
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="content-section">
          <h2 className="section-standalone-title">Explore Pages</h2>
          <div className="resources-grid">
            <article className="resource-item-card">
              <div>
                <h3>Understanding Dyslexia</h3>
                <p className="resource-desc">
                  Learn how dyslexia affects reading and spelling, common myths, and practical
                  classroom support strategies.
                </p>
              </div>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => onNavigate('dyslexia')}
              >
                Open Dyslexia Guide
              </button>
            </article>

            <article className="resource-item-card">
              <div>
                <h3>Word Helper (Dictionary API)</h3>
                <p className="resource-desc">
                  Look up English words, read clear definitions, and listen to pronunciation
                  audio via our backend proxy.
                </p>
              </div>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => onNavigate('dictionary')}
              >
                Open Dictionary
              </button>
            </article>

            <article className="resource-item-card">
              <div>
                <h3>Learning Resources (CRUD)</h3>
                <p className="resource-desc">
                  Browse, search, and filter study cards stored in Neon PostgreSQL. Admins can
                  create, edit, and delete entries.
                </p>
              </div>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => onNavigate('resources')}
              >
                Open Resources
              </button>
            </article>

            <article className="resource-item-card">
              <div>
                <h3>AI Easy-Read Assistant</h3>
                <p className="resource-desc">
                  Rewrite complex study notes into shorter, clearer sentences (protected with
                  JWT authentication).
                </p>
              </div>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => onNavigate('ai')}
              >
                Open AI Assistant
              </button>
            </article>

            <article className="resource-item-card">
              <div>
                <h3>Account &amp; Roles</h3>
                <p className="resource-desc">
                  Register as a student, log in with bcrypt + JWT authentication, or test
                  role-based permissions with demo accounts.
                </p>
              </div>
              <button
                type="button"
                className="button button--secondary"
                onClick={() => onNavigate('account')}
              >
                {user ? 'Manage Session' : 'Sign In / Register'}
              </button>
            </article>

            <article className="resource-item-card">
              <div>
                <h3>Accessible Reading Settings</h3>
                <p className="resource-desc">
                  Toggle larger typography across every page. Your preference is saved
                  automatically in your browser.
                </p>
              </div>
              {renderFontToggle()}
            </article>
          </div>
        </section>
      </main>
    );
  }

  // Page 2: Understanding Dyslexia
  if (activePage === 'dyslexia') {
    return (
      <main>
        <section className="page-hero">
          <div className="hero-content">
            <div className="hero-top-row">
              <p className="section-label">UNDERSTANDING LEARNING</p>
              {renderFontToggle()}
            </div>
            <h1>Understanding Dyslexia</h1>
            <p>
              Dyslexia is a learning difference that can affect reading, spelling, and writing.
              Understanding it is an important step toward more accessible education.
            </p>
          </div>
        </section>

        <section className="content-section section-card">
          <h2>What Is Dyslexia?</h2>
          <div className="about-columns">
            <p>
              Dyslexia is a specific learning difficulty that mainly affects skills involved in
              reading and spelling. Some people with dyslexia may find it hard to read words
              accurately or fluently, and the level of difficulty varies for each learner.
            </p>
            <p>
              Dyslexia is not the same as a lack of intelligence or motivation. A student may
              understand an idea well and still benefit from extra structure, audio support, or
              clearer typography when working with text.
            </p>
          </div>
        </section>

        <section className="content-section section-card">
          <h2>Common Learning Difficulties</h2>
          <div className="resources-grid">
            <article className="resource-item-card">
              <h3>Reading</h3>
              <p className="resource-desc">
                Recognizing unfamiliar words quickly or reading longer paragraphs fluently may
                require extra effort and clear spacing.
              </p>
            </article>
            <article className="resource-item-card">
              <h3>Spelling</h3>
              <p className="resource-desc">
                Remembering spelling patterns and writing words consistently can be challenging
                without structured feedback.
              </p>
            </article>
            <article className="resource-item-card">
              <h3>Working with Text</h3>
              <p className="resource-desc">
                When reading takes heavy concentration, summarizing and remembering written
                facts becomes easier with short easy-read blocks.
              </p>
            </article>
          </div>
        </section>

        <section className="content-section section-card">
          <h2>Common Misunderstandings</h2>
          <div className="alert-info">
            <strong>Myth:</strong> Dyslexia means a person is not intelligent.
            <br />
            <strong>Fact:</strong> Dyslexia affects specific reading/spelling processes and
            does not determine intelligence.
          </div>
          <div className="alert-info">
            <strong>Myth:</strong> Everyone with dyslexia has the same difficulties.
            <br />
            <strong>Fact:</strong> Every learner is different—some benefit most from audio,
            others from larger fonts or shorter summaries.
          </div>
          <div className="card-actions" style={{ marginTop: '14px' }}>
            <button
              type="button"
              className="button"
              onClick={() => onNavigate('resources')}
            >
              Browse Learning Resources
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => onNavigate('ai')}
            >
              Try AI Easy-Read Assistant
            </button>
          </div>
        </section>
      </main>
    );
  }

  // Page 3: Dictionary (External Public API)
  if (activePage === 'dictionary') {
    return (
      <main>
        <section className="page-hero">
          <div className="hero-content">
            <div className="hero-top-row">
              <p className="section-label">EXTERNAL PUBLIC API</p>
              {renderFontToggle()}
            </div>
            <h1>Word Helper (Dictionary API)</h1>
            <p>
              Look up difficult English words to read a clear definition and listen to
              pronunciation. Requests are proxied through our Express backend with automatic
              Datamuse fallback.
            </p>
          </div>
        </section>

        <section id="dictionary-section" className="content-section section-card">
          <h2>Search a Word</h2>
          <form onSubmit={handleDictionarySearch} className="inline-search-form" noValidate>
            <div className="inline-field">
              <label htmlFor="dictionary-word-input" className="field-label">
                English word
              </label>
              <div className="inline-search-row">
                <input
                  id="dictionary-word-input"
                  type="text"
                  placeholder="Enter an English word (e.g. reading, dyslexia, apple)"
                  value={searchWord}
                  onChange={(e) => setSearchWord(e.target.value)}
                />
                <button type="submit" className="button" disabled={dictLoading}>
                  {dictLoading ? 'Searching...' : 'Look Up'}
                </button>
              </div>
            </div>
          </form>

          {dictLoading && (
            <p className="muted-note" role="status">
              Loading word definition from Dictionary API...
            </p>
          )}

          {dictError && (
            <div className="alert-error" role="alert">
              {dictError}
            </div>
          )}

          {speechNotice && (
            <div className="alert-info" role="status">
              {speechNotice}
            </div>
          )}

          {dictResult && (
            <div className="dict-result-card">
              <h3>
                {dictResult.word}{' '}
                {dictResult.phonetic && (
                  <span className="phonetic-text">({dictResult.phonetic})</span>
                )}
              </h3>
              {dictResult.partOfSpeech && (
                <p>
                  <strong>Part of speech:</strong> {dictResult.partOfSpeech}
                </p>
              )}
              <p>
                <strong>Definition:</strong> {dictResult.definition}
              </p>
              {dictResult.example && (
                <p>
                  <strong>Example:</strong> &ldquo;{dictResult.example}&rdquo;
                </p>
              )}
              {dictResult.audioUrl ? (
                <audio controls src={dictResult.audioUrl} className="dict-audio">
                  Your browser does not support audio playback.
                </audio>
              ) : (
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => handleSpeakWord(dictResult.word)}
                  style={{ marginTop: '8px' }}
                >
                  Listen to Pronunciation
                </button>
              )}
            </div>
          )}
        </section>
      </main>
    );
  }

  // Page 4: Learning Resources (PostgreSQL CRUD + Filtering + RBAC)
  if (activePage === 'resources') {
    return (
      <main>
        <section className="page-hero">
          <div className="hero-content">
            <div className="hero-top-row">
              <p className="section-label">POSTGRESQL CRUD &amp; RBAC</p>
              {renderFontToggle()}
            </div>
            <h1>Learning Resources</h1>
            <p>
              Browse, search, and filter accessible study materials stored in Neon PostgreSQL.
              Students and Admins can simplify any card with AI; Admins can add, edit, and
              delete records.
            </p>
          </div>
        </section>

        <section id="resources-section" className="content-section section-card">
          <h2>
            Resource Library{' '}
            {serverStatus && (
              <span
                className={`status-pill ${
                  serverStatus === 'unavailable' ? 'status-pill--warn' : ''
                }`}
              >
                Server: {serverStatus}
                {dbStatus ? ` | DB: ${dbStatus}` : ''}
              </span>
            )}
          </h2>

          {!user && (
            <div className="alert-info">
              Viewing as <strong>Guest</strong>. Log in on the{' '}
              <a
                href="#account"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('account');
                }}
              >
                Account page
              </a>{' '}
              as a <strong>Student</strong> or <strong>Admin</strong> to use AI Text
              Simplification. Admin credentials are required to create, edit, or delete
              resources.
            </div>
          )}

          {user && !isAdmin && (
            <div className="alert-info">
              Logged in as <strong>Student</strong>. You can run AI Text Simplification on any
              card. Modifying or deleting database resources is restricted to{' '}
              <strong>Admin</strong> accounts.
            </div>
          )}

          {actionError && (
            <div className="alert-error" role="alert">
              {actionError}
            </div>
          )}

          {loading && (
            <div className="alert-info" role="status">
              Loading resources from server... If the backend on Render is waking up from
              sleep, the first request can take 30–50 seconds.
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
            <>
              <div className="resources-toolbar">
                <div className="toolbar-field">
                  <label htmlFor="resource-search-input" className="field-label">
                    Search resources
                  </label>
                  <input
                    id="resource-search-input"
                    type="text"
                    placeholder="Search by title, category, or description..."
                    value={resourceSearch}
                    onChange={(e) => setResourceSearch(e.target.value)}
                  />
                </div>
                <div className="toolbar-field">
                  <label htmlFor="resource-category-filter" className="field-label">
                    Filter by category
                  </label>
                  <select
                    id="resource-category-filter"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                  >
                    <option value="All">All Categories</option>
                    {uniqueCategories.map((cat) => (
                      <option key={cat.toLowerCase()} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <p className="muted-note">No learning resources match your search.</p>
              ) : (
                <div className="resources-grid">
                  {filteredItems.map((item) => {
                    const isEditingThis = editingId === item.id;
                    const isConfirmingDelete = confirmDeleteId === item.id;
                    const isSavingThis = savingId === item.id;
                    const isDeletingThis = deletingId === item.id;

                    return (
                      <article key={item.id} className="resource-item-card">
                        {isEditingThis ? (
                          <div className="edit-resource-form">
                            {editError && (
                              <div className="alert-error" role="alert" style={{ margin: 0 }}>
                                {editError}
                              </div>
                            )}
                            <div className="form-group-compact">
                              <label htmlFor={`edit-title-${item.id}`} className="field-label">
                                Title
                              </label>
                              <input
                                id={`edit-title-${item.id}`}
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Title"
                                disabled={isSavingThis}
                              />
                            </div>
                            <div className="form-group-compact">
                              <label
                                htmlFor={`edit-category-${item.id}`}
                                className="field-label"
                              >
                                Category
                              </label>
                              <input
                                id={`edit-category-${item.id}`}
                                type="text"
                                value={editCategory}
                                onChange={(e) => setEditCategory(e.target.value)}
                                placeholder="Category"
                                disabled={isSavingThis}
                              />
                            </div>
                            <div className="form-group-compact">
                              <label
                                htmlFor={`edit-description-${item.id}`}
                                className="field-label"
                              >
                                Description
                              </label>
                              <textarea
                                id={`edit-description-${item.id}`}
                                rows={3}
                                value={editDescription}
                                onChange={(e) => setEditDescription(e.target.value)}
                                placeholder="Description"
                                disabled={isSavingThis}
                              />
                            </div>
                            <div className="card-actions">
                              <button
                                type="button"
                                className="button"
                                onClick={() => handleUpdateItem(item.id)}
                                disabled={isSavingThis}
                              >
                                {isSavingThis ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                type="button"
                                className="button button--secondary"
                                onClick={cancelEditing}
                                disabled={isSavingThis}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <h3>{item.title}</h3>
                              <p className="resource-category">
                                <strong>Category:</strong> {item.category}
                              </p>
                              <p className="resource-desc">{item.description}</p>
                            </div>

                            <div>
                              <div className="card-actions">
                                <button
                                  type="button"
                                  className="button"
                                  onClick={() => handleSimplifyWithAI(item)}
                                  disabled={aiLoadingId === item.id || isDeletingThis}
                                >
                                  {aiLoadingId === item.id
                                    ? 'AI Simplifying...'
                                    : 'Simplify Text (AI)'}
                                </button>

                                {isAdmin && !isConfirmingDelete && (
                                  <>
                                    <button
                                      type="button"
                                      className="button button--secondary"
                                      onClick={() => startEditing(item)}
                                      disabled={isDeletingThis}
                                    >
                                      Edit
                                    </button>

                                    <button
                                      type="button"
                                      className="button button--danger"
                                      onClick={() => setConfirmDeleteId(item.id)}
                                      aria-label={`Delete ${item.title}`}
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}

                                {isAdmin && isConfirmingDelete && (
                                  <div
                                    className="confirm-delete-group"
                                    role="group"
                                    aria-label={`Confirm deletion of ${item.title}`}
                                  >
                                    <button
                                      type="button"
                                      className="button button--danger"
                                      onClick={() => handleDeleteItem(item.id)}
                                      disabled={isDeletingThis}
                                      aria-label={`Confirm deleting ${item.title}`}
                                    >
                                      {isDeletingThis ? 'Deleting...' : 'Confirm Delete'}
                                    </button>
                                    <button
                                      type="button"
                                      className="button button--secondary"
                                      onClick={() => setConfirmDeleteId(null)}
                                      disabled={isDeletingThis}
                                      aria-label={`Cancel deleting ${item.title}`}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                )}
                              </div>

                              {aiErrors[item.id] && (
                                <div
                                  className="alert-error"
                                  role="alert"
                                  style={{ marginTop: '10px' }}
                                >
                                  AI Error: {aiErrors[item.id]}
                                </div>
                              )}

                              {aiResults[item.id] && (
                                <div className="ai-result-box">
                                  <strong>AI Easy-Read Version:</strong>
                                  <p>{aiResults[item.id]}</p>
                                </div>
                              )}
                            </div>
                          </>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}

          <div className={`add-resource-box ${!isAdmin ? 'add-resource-box--locked' : ''}`}>
            <h3>Add New Resource {isAdmin ? '(Admin)' : '(Admin Only)'}</h3>
            {!isAdmin && (
              <p className="muted-note" style={{ marginBottom: '10px' }}>
                Log in as an Admin to add learning resources.
              </p>
            )}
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

            <form onSubmit={handleAddItem} className="add-resource-form" noValidate>
              <fieldset disabled={!isAdmin || isAdding} className="resource-fieldset">
                <div className="form-row-two">
                  <div className="form-group-compact">
                    <label htmlFor="new-resource-title" className="field-label">
                      Title (required)
                    </label>
                    <input
                      id="new-resource-title"
                      type="text"
                      placeholder="e.g. Phonics Practice Cards"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="form-group-compact">
                    <label htmlFor="new-resource-category" className="field-label">
                      Category
                    </label>
                    <input
                      id="new-resource-category"
                      type="text"
                      placeholder="e.g. Reading Tools"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group-compact">
                  <label htmlFor="new-resource-description" className="field-label">
                    Description
                  </label>
                  <textarea
                    id="new-resource-description"
                    rows={3}
                    placeholder="Short description of this learning resource"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div>
                  <button type="submit" className="button">
                    {isAdding ? 'Adding...' : 'Add Resource'}
                  </button>
                </div>
              </fieldset>
            </form>
          </div>
        </section>
      </main>
    );
  }

  // Page 5: AI Assistant (JWT-protected POST /api/ai/simplify)
  if (activePage === 'ai') {
    return (
      <main>
        <section className="page-hero">
          <div className="hero-content">
            <div className="hero-top-row">
              <p className="section-label">JWT-PROTECTED AI FEATURE</p>
              {renderFontToggle()}
            </div>
            <h1>AI Easy-Read Assistant</h1>
            <p>
              Rewrite complex study notes into shorter, clearer sentences. Pick a resource from
              your PostgreSQL library or paste your own paragraph below.
            </p>
          </div>
        </section>

        <section className="content-section section-card">
          <h2>Simplify Study Text</h2>
          {!user && (
            <div className="alert-info">
              You are viewing as <strong>Guest</strong>. Calling{' '}
              <code>POST /api/ai/simplify</code> without a JWT token returns{' '}
              <strong>401 Unauthorized</strong>. Log in on the{' '}
              <a
                href="#account"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('account');
                }}
              >
                Account page
              </a>{' '}
              to unlock simplification.
            </div>
          )}

          {items.length > 0 && (
            <div className="form-group">
              <label htmlFor="ai-resource-picker">Load text from a saved resource (optional)</label>
              <select
                id="ai-resource-picker"
                defaultValue=""
                onChange={(e) => {
                  const chosen = items.find((i) => String(i.id) === e.target.value);
                  if (chosen) {
                    setAiCustomTitle(chosen.title || '');
                    setAiCustomText(chosen.description || '');
                    setAiCustomError(null);
                    setAiCustomResult('');
                  }
                }}
              >
                <option value="">-- Choose a learning resource --</option>
                {items.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.title} ({item.category})
                  </option>
                ))}
              </select>
            </div>
          )}

          <form onSubmit={handleCustomAiSubmit} className="add-resource-form" noValidate>
            <div className="form-group-compact">
              <label htmlFor="ai-custom-title" className="field-label">
                Title (optional)
              </label>
              <input
                id="ai-custom-title"
                type="text"
                placeholder="e.g. Biology Chapter 2 Summary"
                value={aiCustomTitle}
                onChange={(e) => setAiCustomTitle(e.target.value)}
              />
            </div>

            <div className="form-group-compact">
              <label htmlFor="ai-custom-text" className="field-label">
                Study text to simplify (required)
              </label>
              <textarea
                id="ai-custom-text"
                rows={4}
                placeholder="Paste a difficult educational paragraph here..."
                value={aiCustomText}
                onChange={(e) => setAiCustomText(e.target.value)}
              />
            </div>

            <div>
              <button type="submit" className="button" disabled={aiCustomLoading}>
                {aiCustomLoading ? 'Simplifying...' : 'Simplify Text (AI)'}
              </button>
            </div>
          </form>

          {aiCustomError && (
            <div className="alert-error" role="alert" style={{ marginTop: '14px' }}>
              {aiCustomError}
            </div>
          )}

          {aiCustomResult && (
            <div className="ai-result-box" style={{ marginTop: '14px' }}>
              <strong>AI Easy-Read Version{aiCustomModel ? ` (${aiCustomModel})` : ''}:</strong>
              <p>{aiCustomResult}</p>
            </div>
          )}
        </section>
      </main>
    );
  }

  // Page 6: Account (Login / Register / Session)
  return (
    <main>
      <section className="page-hero">
        <div className="hero-content">
          <div className="hero-top-row">
            <p className="section-label">JWT AUTHENTICATION &amp; RBAC</p>
            {renderFontToggle()}
          </div>
          <h1>Account Access</h1>
          <p>
            Sign in with your account or register a new student profile. Passwords are hashed
            with bcrypt and protected routes verify your HS256 JWT Bearer token.
          </p>
        </div>
      </section>

      <AuthPanel user={user} onAuthSuccess={onAuthSuccess} onLogout={onLogout} />
    </main>
  );
}

export default MainContent;
