import { useEffect, useState } from 'react';
import { ROLES } from './constants';
import CandidatesPage from './pages/CandidatesPage';
import JobsPage from './pages/JobsPage';
import LoginPage from './pages/LoginPage';
import ChatPanel from './components/ChatPanel';

function BrandLogo() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      <path d="M12 12v4M10 14h4" />
    </svg>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('jobcrm_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [pathname, setPathname] = useState(() => window.location.pathname || '/');
  const [refreshKey, setRefreshKey] = useState(0);

  function navigate(to) {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPathname(to);
  }

  useEffect(() => {
    function onPopState() {
      setPathname(window.location.pathname || '/');
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!user && pathname !== '/' && pathname !== '/login') {
      window.history.replaceState({}, '', '/');
      setPathname('/');
    }
  }, [user, pathname]);

  function handleLogin(userObj) {
    setUser(userObj);
    localStorage.setItem('jobcrm_user', JSON.stringify(userObj));
    navigate('/candidates');
  }

  function handleRoleChange(nextRole) {
    const updated = { ...user, role: nextRole };
    setUser(updated);
    localStorage.setItem('jobcrm_user', JSON.stringify(updated));
  }

  function handleLogout() {
    setUser(null);
    localStorage.removeItem('jobcrm_user');
    navigate('/');
  }

  if (!user || pathname === '/' || pathname === '/login') {
    return <LoginPage pathname={pathname} navigate={navigate} onLogin={handleLogin} />;
  }

  const activeTab = pathname === '/jobs' ? 'jobs' : 'candidates';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-group">
          <span className="brand-logo">
            <BrandLogo />
          </span>
          <div>
            <h1>JobCRM</h1>
            <span className="brand-tagline">with Looker AI</span>
          </div>
        </div>

        <nav className="tabs">
          <button
            className={activeTab === 'candidates' ? 'active' : ''}
            onClick={() => navigate('/candidates')}
          >
            Candidates
          </button>
          <button
            className={activeTab === 'jobs' ? 'active' : ''}
            onClick={() => navigate('/jobs')}
          >
            Jobs
          </button>
        </nav>

        <div className="topbar-right">
          <label className="role-switcher">
            <span
              className={`role-dot ${user.role === 'Recruiter' ? 'dot-recruiter' : 'dot-viewer'}`}
            />
            <span>{user.name}:</span>
            <select value={user.role} onChange={(e) => handleRoleChange(e.target.value)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="workspace-full">
        <main className="main-content">
          {activeTab === 'candidates' && <CandidatesPage role={user.role} refreshKey={refreshKey} />}
          {activeTab === 'jobs' && <JobsPage role={user.role} />}
        </main>
      </div>
      <ChatPanel role={user.role} onActionConfirmed={() => setRefreshKey((k) => k + 1)} />
    </div>
  );
}
