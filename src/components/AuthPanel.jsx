import { useState } from 'react';
import { API_URL, fetchWithTimeout } from '../api';

function AuthPanel({ user, onAuthSuccess, onLogout }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authMessage, setAuthMessage] = useState(null);

  const resetFeedback = () => {
    setAuthError(null);
    setAuthMessage(null);
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    resetFeedback();
  };

  const fillDemoAccount = (demoEmail, demoPassword) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    resetFeedback();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    resetFeedback();

    const trimmedEmail = email.trim();
    const trimmedUsername = username.trim();

    if (mode === 'register' && trimmedUsername.length < 2) {
      setAuthError('Username must be at least 2 characters long.');
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register') {
      const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
      if (!strongPassword.test(password)) {
        setAuthError(
          'Password must be at least 8 characters and include uppercase, lowercase, and a number.'
        );
        return;
      }
    } else if (!password) {
      setAuthError('Password is required.');
      return;
    }

    try {
      setAuthLoading(true);
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        mode === 'register'
          ? { username: trimmedUsername, email: trimmedEmail, password }
          : { email: trimmedEmail, password };

      const response = await fetchWithTimeout(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, 45000);

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Authentication failed (HTTP ${response.status})`
        );
      }

      onAuthSuccess(data.token, data.user);
      setUsername('');
      setEmail('');
      setPassword('');
      setAuthMessage(
        mode === 'register'
          ? `Account created! Signed in as ${data.user.username}.`
          : `Welcome back, ${data.user.username}!`
      );
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  if (user) {
    const isAdmin = user.role === 'admin';
    return (
      <section id="auth-section" className="content-section auth-panel">
        <div className="auth-card auth-card--logged-in">
          <div>
            <h2 style={{ marginBottom: '6px' }}>Account Session</h2>
            <p style={{ margin: '0 0 8px 0' }}>
              Signed in as <strong>{user.username}</strong> ({user.email}){' '}
              <span
                className={`role-badge ${
                  isAdmin ? 'role-badge--admin' : 'role-badge--student'
                }`}
              >
                {user.role.toUpperCase()}
              </span>
            </p>
            <p className="auth-hint">
              {isAdmin
                ? 'Admin permissions active: you can create, edit, and delete learning resources and use AI text simplification.'
                : 'Student permissions active: you can browse resources, use the Dictionary helper, and run AI text simplification. Creating or deleting resources requires an Admin account.'}
            </p>
            {authMessage && <p className="alert-success">{authMessage}</p>}
          </div>

          <button
            type="button"
            className="button button--secondary"
            onClick={() => {
              resetFeedback();
              onLogout();
            }}
          >
            Logout
          </button>
        </div>
      </section>
    );
  }

  return (
    <section id="auth-section" className="content-section auth-panel">
      <div className="auth-card">
        <div className="auth-header-row">
          <div>
            <h2 style={{ marginBottom: '6px' }}>Account Access (JWT Auth)</h2>
            <p className="auth-hint" style={{ margin: 0 }}>
              Log in or register to unlock AI Text Simplification and role-based resource management.
            </p>
          </div>
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'auth-tab--active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`auth-tab ${mode === 'register' ? 'auth-tab--active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Register
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {authError && (
            <div className="alert-error" role="alert">
              {authError}
            </div>
          )}

          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-username">Username</label>
              <input
                id="auth-username"
                type="text"
                placeholder="e.g. alex_learner"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">
              {mode === 'register'
                ? 'Password (8+ chars, A-Z, a-z, 0-9)'
                : 'Password'}
            </label>
            <div className="password-input-wrap">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button type="submit" className="button" disabled={authLoading}>
            {authLoading
              ? mode === 'register'
                ? 'Creating account...'
                : 'Signing in...'
              : mode === 'register'
                ? 'Register as Student'
                : 'Login'}
          </button>
        </form>

        <div className="demo-accounts">
          <span>Demo accounts:</span>
          <button
            type="button"
            className="demo-chip"
            onClick={() => fillDemoAccount('admin@test.com', 'Admin123!')}
          >
            Fill Admin (admin@test.com)
          </button>
          <button
            type="button"
            className="demo-chip"
            onClick={() => fillDemoAccount('student@test.com', 'Student123!')}
          >
            Fill Student (student@test.com)
          </button>
        </div>
      </div>
    </section>
  );
}

export default AuthPanel;
