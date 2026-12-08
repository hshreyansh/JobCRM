import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client';

function LookerAvatar({ size = 32 }) {
  return (
    <img
      src="/looker-icon.png"
      alt="Looker AI"
      width={size}
      height={size}
      className="looker-avatar-img"
    />
  );
}

function SpinnerIcon() {
  return (
    <svg
      className="spin-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

const LLM_STATES = ['Thinking', 'Scoring', 'Exploring', 'Running tools', 'Ranking'];

export default function ChatPanel({ role, onActionConfirmed }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showHelpPill, setShowHelpPill] = useState(true);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hi, I am Looker AI. Ask me to find candidates by skill, role, or notice period, check company policy, or propose a stage change.',
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusIdx, setStatusIdx] = useState(0);
  const [docs, setDocs] = useState([]);
  const [policyFile, setPolicyFile] = useState(null);
  const [docStatus, setDocStatus] = useState('');
  const abortRef = useRef(null);

  useEffect(() => {
    if (!loading) {
      setStatusIdx(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setStatusIdx((prev) => (prev + 1) % LLM_STATES.length);
    }, 1300);
    return () => clearInterval(timer);
  }, [loading]);

  async function loadDocs() {
    try {
      const data = await apiRequest('/api/documents', { role });
      setDocs(data);
    } catch {
      // ignore initial load error
    }
  }

  useEffect(() => {
    if (isOpen) {
      loadDocs();
    }
  }, [role, isOpen]);

  async function handleSend(e) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { sender: 'user', text: question }]);
    setInput('');
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': role,
        },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: data.answer,
          sources: data.sources || [],
          pendingAction: data.pendingAction || null,
        },
      ]);
    } catch (err) {
      if (err.name === 'AbortError') {
        setMessages((prev) => [
          ...prev,
          { sender: 'bot', text: 'Stopped by user.', sources: [] },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { sender: 'bot', text: `Error: ${err.message}`, sources: [] },
        ]);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  function handleStop() {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  }

  async function handleActionDecision(msgIdx, actionId, decision) {
    try {
      const res = await apiRequest(`/api/actions/${actionId}/${decision}`, {
        method: 'POST',
        role,
      });
      setMessages((prev) =>
        prev.map((m, idx) =>
          idx === msgIdx
            ? {
                ...m,
                pendingAction: { ...m.pendingAction, status: res.action.status },
                actionError: '',
              }
            : m
        )
      );
      if (decision === 'confirm' && onActionConfirmed) {
        onActionConfirmed();
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m, idx) =>
          idx === msgIdx ? { ...m, actionError: err.message } : m
        )
      );
    }
  }

  async function handlePolicyUpload(e) {
    e.preventDefault();
    if (!policyFile) return;
    try {
      setDocStatus('');
      const formData = new FormData();
      formData.append('file', policyFile);
      const res = await apiRequest('/api/documents', {
        method: 'POST',
        role,
        body: formData,
        isFormData: true,
      });
      setDocStatus(`Uploaded ${res.name} (${res.chunkCount} chunks)`);
      setPolicyFile(null);
      loadDocs();
    } catch (err) {
      setDocStatus(err.message);
    }
  }

  return (
    <div className="chat-widget">
      {isOpen && (
        <section className="chat-popup" role="dialog" aria-label="Looker AI Assistant">
          <div className="chat-header">
            <div className="chat-brand">
              <span className="looker-icon">
                <LookerAvatar size={34} />
              </span>
              <div>
                <h2>Looker AI</h2>
                <p className="chat-subtitle">Talent Finder &amp; Recruiting Assistant</p>
              </div>
            </div>
            <div className="chat-header-right">
              <span className="doc-badge">{docs.length} policy</span>
              <button
                type="button"
                className="chat-close-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close Looker AI"
              >
                ×
              </button>
            </div>
          </div>

          <form onSubmit={handlePolicyUpload} className="policy-upload">
            <input
              type="file"
              accept=".txt"
              onChange={(e) => setPolicyFile(e.target.files[0] || null)}
            />
            <button type="submit" className="btn-secondary" disabled={!policyFile}>
              Upload Policy
            </button>
          </form>
          {docStatus && <p className="doc-status">{docStatus}</p>}

          <div className="chat-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-msg ${m.sender}`}>
                <div className="chat-bubble">{m.text}</div>
                {m.pendingAction && (
                  <div className="pending-action">
                    <div>
                      <strong>Proposed Stage Change:</strong> {m.pendingAction.candidateName} (
                      {m.pendingAction.currentStage} → {m.pendingAction.proposedStage})
                    </div>
                    <div className="muted">Status: {m.pendingAction.status}</div>
                    {m.pendingAction.status === 'pending' && (
                      <div className="action-buttons">
                        <button
                          type="button"
                          className="btn-confirm"
                          onClick={() => handleActionDecision(idx, m.pendingAction.id, 'confirm')}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="btn-reject"
                          onClick={() => handleActionDecision(idx, m.pendingAction.id, 'reject')}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                    {m.actionError && <p className="error">{m.actionError}</p>}
                  </div>
                )}
                {m.sources && m.sources.length > 0 && (
                  <div className="chat-sources">
                    <strong>Verified Sources:</strong>{' '}
                    {m.sources
                      .filter((s) => s.type === 'file' || s.type === 'document' || s.type === 'job')
                      .map((s, sIdx) => (
                        <span key={`f-${sIdx}`} className="source-chip source-verified">
                          ✓{' '}
                          {s.type === 'document'
                            ? `${s.name} (chunk ${s.chunk})`
                            : s.type === 'file'
                              ? `CSV: ${s.name}`
                              : `Job: ${s.label || s.id}`}
                        </span>
                      ))}
                    {(() => {
                      const cands = m.sources.filter((s) => s.type === 'candidate');
                      const shown = cands.slice(0, 3);
                      const extra = cands.length - shown.length;
                      return (
                        <>
                          {shown.map((s, cIdx) => (
                            <span key={`c-${cIdx}`} className="source-chip">
                              {s.label || s.id}
                            </span>
                          ))}
                          {extra > 0 && (
                            <span className="source-chip">+{extra} more matched</span>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="chat-msg bot">
                <div className="chat-bubble thinking-bubble">
                  <SpinnerIcon />
                  <span>{LLM_STATES[statusIdx]}</span>
                  <span className="thinking-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="chat-input-row">
            <input
              placeholder="Ask Looker AI (e.g. Who can join soon?)"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            {loading ? (
              <button type="button" className="btn-reject" onClick={handleStop}>
                Stop
              </button>
            ) : (
              <button type="submit" className="btn-ask" disabled={!input.trim()}>
                Ask
              </button>
            )}
          </form>
        </section>
      )}

      {!isOpen && showHelpPill && (
        <div className="chat-help-pill">
          <button
            type="button"
            className="chat-help-trigger"
            onClick={() => {
              setIsOpen(true);
              setShowHelpPill(false);
            }}
          >
            Need help? Ask Looker AI
          </button>
          <button
            type="button"
            className="chat-help-dismiss"
            onClick={() => setShowHelpPill(false)}
            aria-label="Dismiss suggestion"
          >
            ×
          </button>
        </div>
      )}

      <button
        type="button"
        className="chat-fab"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setShowHelpPill(false);
        }}
        title="Open Looker AI"
        aria-label="Toggle Looker AI"
      >
        <LookerAvatar size={46} />
      </button>
    </div>
  );
}
