import { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import MainContent from './components/MainContent';
import Footer from './components/Footer';
import {
  API_URL,
  getStoredAuth,
  saveStoredAuth,
  clearStoredAuth,
  getStoredLargeText,
  saveStoredLargeText,
  buildAuthHeaders,
  fetchWithTimeout
} from './api';

const VALID_PAGES = new Set([
  'home',
  'dyslexia',
  'dictionary',
  'resources',
  'ai',
  'account'
]);

function getPageFromHash() {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase();
  if (VALID_PAGES.has(hash)) {
    return hash;
  }
  return 'home';
}

function App() {
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [isLargeText, setIsLargeText] = useState(() => getStoredLargeText());
  const [activePage, setActivePage] = useState(() => getPageFromHash());

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getPageFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const handleNavigate = useCallback((page) => {
    const nextPage = VALID_PAGES.has(page) ? page : 'home';
    setActivePage(nextPage);
    if (window.location.hash !== `#${nextPage}`) {
      window.location.hash = nextPage;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    saveStoredLargeText(isLargeText);
    document.body.classList.toggle('large-text-mode', isLargeText);
    return () => {
      document.body.classList.remove('large-text-mode');
    };
  }, [isLargeText]);

  useEffect(() => {
    if (!auth.token) {
      return;
    }

    let cancelled = false;

    async function verifySession() {
      try {
        const response = await fetchWithTimeout(
          `${API_URL}/auth/me`,
          { headers: buildAuthHeaders(auth.token) },
          45000
        );

        if (response.status === 401) {
          if (!cancelled) {
            clearStoredAuth();
            setAuth({ token: '', user: null });
          }
          return;
        }

        if (response.ok) {
          const data = await response.json();
          if (!cancelled && data.user) {
            saveStoredAuth(auth.token, data.user);
            setAuth({ token: auth.token, user: data.user });
          }
        }
      } catch {
        // Keep stored state if server is temporarily unreachable
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [auth.token]);

  const handleAuthSuccess = (token, user) => {
    saveStoredAuth(token, user);
    setAuth({ token, user });
  };

  const handleLogout = () => {
    clearStoredAuth();
    setAuth({ token: '', user: null });
  };

  const handleToggleLargeText = () => {
    setIsLargeText((prev) => !prev);
  };

  return (
    <div className={isLargeText ? 'app-shell large-text-mode' : 'app-shell'}>
      <Header
        user={auth.user}
        activePage={activePage}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
      />
      <MainContent
        activePage={activePage}
        onNavigate={handleNavigate}
        token={auth.token}
        user={auth.user}
        isLargeText={isLargeText}
        onToggleLargeText={handleToggleLargeText}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
      />
      <Footer />
    </div>
  );
}

export default App;
