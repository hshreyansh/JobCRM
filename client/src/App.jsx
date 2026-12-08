import { useState } from 'react';
import { ROLES } from './constants';
import CandidatesPage from './pages/CandidatesPage';
import JobsPage from './pages/JobsPage';
import ChatPanel from './components/ChatPanel';

export default function App() {
  const [tab, setTab] = useState('candidates');
  const [role, setRole] = useState('Recruiter');
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="app-shell">
      <header className="topbar">
        <h1>JobCRM</h1>
        <nav className="tabs">
          <button
            className={tab === 'candidates' ? 'active' : ''}
            onClick={() => setTab('candidates')}
          >
            Candidates
          </button>
          <button className={tab === 'jobs' ? 'active' : ''} onClick={() => setTab('jobs')}>
            Jobs
          </button>
        </nav>
        <label className="role-switcher">
          Role:{' '}
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="workspace-full">
        <main className="main-content">
          {tab === 'candidates' && <CandidatesPage role={role} refreshKey={refreshKey} />}
          {tab === 'jobs' && <JobsPage role={role} />}
        </main>
      </div>
      <ChatPanel role={role} onActionConfirmed={() => setRefreshKey((k) => k + 1)} />
    </div>
  );
}
