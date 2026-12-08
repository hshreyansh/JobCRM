import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

export default function ChatPanel({ role, onActionConfirmed }) {
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Ask me about candidates, open jobs, or company policy (e.g. "Who can join soon?").',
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
    loadDocs();
  }, [role]);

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
    <aside className="chat-panel">
      <div className="chat-header">
        <h2>AI Assistant</h2>
        <span className="muted">{docs.length} policy doc(s)</span>
      </div>

      <form onSubmit={handlePolicyUpload} className="policy-upload">
        <input
          type="file"
          accept=".txt"
          onChange={(e) => setPolicyFile(e.target.files[0] || null)}
        />
        <button type="submit" disabled={!policyFile}>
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
                      onClick={() => handleActionDecision(idx, m.pendingAction.id, 'confirm')}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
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
                {m.sources.map((s, sIdx) => (
                  <span key={sIdx} className="source-chip">
                    {s.type === 'document'
                      ? `${s.name} (chunk ${s.chunk})`
                      : `${s.type}: ${s.label || s.id}`}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="chat-msg bot">Thinking...</div>}
      </div>

      <form onSubmit={handleSend} className="chat-input-row">
        <input
          placeholder="Ask a question..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()}>
          Send
        </button>
      </form>
    </aside>
  );
}
