import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

function FinderIcon({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
      <path d="M11 8v6M8 11h6" />
    </svg>
  );
}

export default function ChatPanel({ role, onActionConfirmed }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hi, I am Looker AI. Ask me to find candidates by skill, role, or notice period, check company policy, or propose a stage change.',
      sources: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [docs, setDocs] = useState([]);
  const [policyFile, setPolicyFile] = useState(null);
  const [docStatus, setDocStatus] = useState('');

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

    try {
      const res = await apiRequest('/api/chat', {
        method: 'POST',
        role,
        body: { question },
      });
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: res.answer,
          sources: res.sources || [],
          pendingAction: res.pendingAction || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: `Error: ${err.message}`, sources: [] },
      ]);
    } finally {
      setLoading(false);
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
                <FinderIcon size={20} />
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
                    <strong>Sources:</strong>{' '}
                    {m.sources
                      .filter((s) => s.type === 'file' || s.type === 'document' || s.type === 'job')
                      .map((s, sIdx) => (
                        <span key={`f-${sIdx}`} className="source-chip">
                          {s.type === 'document'
                            ? `${s.name} (chunk ${s.chunk})`
                            : s.type === 'file'
                              ? `CSV: ${s.name}`
                              : `job: ${s.label || s.id}`}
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
                            <span className="source-chip">+{extra} more candidates</span>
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
                <div className="chat-bubble">Searching...</div>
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
            <button type="submit" className="btn-primary" disabled={loading || !input.trim()}>
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="chat-fab"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Toggle Looker AI"
      >
        <FinderIcon size={22} />
        <span>Looker AI</span>
      </button>
    </div>
  );
}
