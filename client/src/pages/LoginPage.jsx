import { useEffect, useState } from 'react';
import { ROLES } from '../constants';

const INIT_STEPS = [
  'Verifying role permissions...',
  'Connecting Looker AI assistant...',
  'Loading candidates and open jobs...',
];

export default function LoginPage({ pathname = '/', navigate, onLogin }) {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingIdx, setLoadingIdx] = useState(0);
  const [pendingUser, setPendingUser] = useState(null);
  const [name, setName] = useState('Recruiter Admin');
  const [email, setEmail] = useState('recruiter@jobcrm.dev');
  const [selectedRole, setSelectedRole] = useState('Recruiter');

  const step = isLoading ? 'loading' : pathname === '/login' ? 'signin' : 'welcome';

  useEffect(() => {
    if (!isLoading || !pendingUser) return undefined;

    const stepTimer = setInterval(() => {
      setLoadingIdx((prev) => Math.min(prev + 1, INIT_STEPS.length - 1));
    }, 450);

    const doneTimer = setTimeout(() => {
      onLogin(pendingUser);
    }, 1400);

    return () => {
      clearInterval(stepTimer);
      clearTimeout(doneTimer);
    };
  }, [isLoading, pendingUser, onLogin]);

  function startWorkspace(userObj) {
    setPendingUser(userObj);
    setLoadingIdx(0);
    setIsLoading(true);
  }

  function handleSubmit(e) {
    e.preventDefault();
    startWorkspace({
      name: name.trim() || 'Demo User',
      email: email.trim() || 'demo@jobcrm.dev',
      role: selectedRole,
    });
  }

  return (
    <div className="login-page">
      {step === 'welcome' && (
        <div className="onboarding-card fade-in-card">
          <div className="step-indicator">Step 1 of 2 · Overview</div>
          <div className="login-brand-pill">
            <img
              src="/looker-icon.png"
              alt="Looker AI"
              width="40"
              height="40"
              className="looker-avatar-img"
            />
            <div>
              <strong>JobCRM</strong> with <span>Looker AI</span>
            </div>
          </div>

          <h1>Hire smarter with clean data &amp; source-cited AI.</h1>
          <p className="login-lead">
            Replace messy spreadsheets with automated CSV cleaning, grounded RAG policy search, and
            human-approved stage updates.
          </p>

          <div className="onboarding-grid">
            <div className="feature-tile tile-teal">
              <span className="tile-num">01</span>
              <div>
                <strong>Messy CSV Cleaner</strong>
                <p>Normalizes notice periods, stages, and deduplicates emails in under a second.</p>
              </div>
            </div>
            <div className="feature-tile tile-sky">
              <span className="tile-num">02</span>
              <div>
                <strong>Looker AI Assistant</strong>
                <p>Ranks candidates and answers policy questions with verified source citations.</p>
              </div>
            </div>
            <div className="feature-tile tile-amber">
              <span className="tile-num">03</span>
              <div>
                <strong>Safe Server Actions</strong>
                <p>Proposes changes safely; only Recruiters can confirm updates on the server.</p>
              </div>
            </div>
          </div>

          <div className="onboarding-footer">
            <button
              type="button"
              className="btn-ask onboarding-cta"
              onClick={() => navigate('/login')}
            >
              Continue to Sign In →
            </button>
          </div>
        </div>
      )}

      {step === 'signin' && (
        <div className="signin-card fade-in-card">
          <div className="signin-top">
            <span className="step-indicator-dark">Step 2 of 2 · Sign In</span>
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => navigate('/')}
            >
              ← Back
            </button>
          </div>

          <div className="signin-header">
            <img
              src="/looker-icon.png"
              alt="Looker AI"
              width="42"
              height="42"
              className="looker-avatar-img"
            />
            <div>
              <h2>Sign in to JobCRM</h2>
              <p className="muted">
                Choose Recruiter (full CRUD + confirm) or Viewer (read-only + chat).
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <label>
              Full Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
              />
            </label>
            <label>
              Work Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
              />
            </label>
            <label>
              Access Role
              <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r} {r === 'Recruiter' ? '(Full CRUD + Confirm)' : '(Read-only + Chat)'}
                  </option>
                ))}
              </select>
            </label>

            <button type="submit" className="btn-primary login-submit">
              Enter Workspace →
            </button>
          </form>
        </div>
      )}

      {step === 'loading' && (
        <div className="loading-screen fade-in-card">
          <img
            src="/looker-icon.png"
            alt="Looker AI"
            width="64"
            height="64"
            className="looker-avatar-img loading-avatar"
          />
          <div className="loading-ring" />
          <h2>Preparing your JobCRM Workspace</h2>
          <p className="loading-step-text">{INIT_STEPS[loadingIdx]}</p>
          <div className="loading-bar-track">
            <div
              className="loading-bar-fill"
              style={{ width: `${((loadingIdx + 1) / INIT_STEPS.length) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
