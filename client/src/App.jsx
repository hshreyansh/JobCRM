import { useState } from 'react';
import { ROLES } from './constants';
import CandidatesPage from './pages/CandidatesPage';
import JobsPage from './pages/JobsPage';

export default function App() {
  const [tab, setTab] = useState('candidates');
  const [role, setRole] = useState('Recruiter');

  return (
    <div className="container">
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
          <button className={tab === 'chat' ? 'active' : ''} onClick={() => setTab('chat')}>
            AI Assistant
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

      <main>
        {tab === 'candidates' && <CandidatesPage role={role} />}
        {tab === 'jobs' && <JobsPage role={role} />}
        {tab === 'chat' && (
          <div className="card">
            <h2>AI Assistant</h2>
            <p>Chatbot, policy document search, and safe actions will be wired in Steps 5–8.</p>
          </div>
        )}
      </main>
    </div>
  );
}
