import Navigation from './Navigation';

function Header({ user, onLogout }) {
  const isAdmin = user?.role === 'admin';

  return (
    <header id="top">
      <div className="logo">
        <h2>Accessible Learning</h2>
      </div>

      <Navigation />

      <div className="header-auth">
        {user ? (
          <>
            <span className="header-user-label">
              {user.username}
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
    </header>
  );
}

export default Header;
