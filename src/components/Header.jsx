import Navigation from './Navigation';

function Header({ user, activePage, onNavigate, onLogout }) {
  const roleLabel =
    typeof user?.role === 'string' && user.role.trim() ? user.role.trim() : 'student';
  const isAdmin = roleLabel === 'admin';

  return (
    <header id="top">
      <div className="logo">
        <a
          href="#home"
          className="logo-link"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
        >
          Accessible Learning
        </a>
      </div>

      <Navigation activePage={activePage} onNavigate={onNavigate} />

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
                {roleLabel.toUpperCase()}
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
          <a
            href="#account"
            className="header-login-link"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('account');
            }}
          >
            Sign In
          </a>
        )}
      </div>
    </header>
  );
}

export default Header;
