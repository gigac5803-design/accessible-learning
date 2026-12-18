import Navigation from './Navigation';

function Header({ user, onLogout }) {
  const isAdmin = user?.role === 'admin';
  const initial = user?.username ? user.username.charAt(0).toUpperCase() : '?';

  return (
    <header id="top">
      <div className="header-inner">
        <a href="#top" className="logo">
          <span className="logo-mark" aria-hidden="true">AL</span>
          <span className="logo-text">Accessible Learning</span>
        </a>

        <Navigation />

        <div className="header-auth">
          {user ? (
            <>
              <span className="header-user-chip">
                <span className="user-avatar" aria-hidden="true">{initial}</span>
                <span className="header-user-name">{user.username}</span>
                <span
                  className={`role-badge ${
                    isAdmin ? 'role-badge--admin' : 'role-badge--student'
                  }`}
                >
                  {user.role.toUpperCase()}
                </span>
              </span>
              <button
                type="button"
                className="header-logout-btn"
                onClick={onLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <a href="#auth-section" className="header-login-link">
              Sign In / Register
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
