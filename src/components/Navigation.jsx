const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'dyslexia', label: 'Dyslexia' },
  { id: 'dictionary', label: 'Dictionary' },
  { id: 'resources', label: 'Resources' },
  { id: 'ai', label: 'AI Assistant' },
  { id: 'account', label: 'Account' }
];

function Navigation({ activePage, onNavigate }) {
  return (
    <nav aria-label="Main navigation">
      {NAV_ITEMS.map((item) => {
        const isCurrent = activePage === item.id;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            aria-current={isCurrent ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.id);
            }}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

export default Navigation;
