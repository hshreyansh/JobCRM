import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { STAGES } from '../constants';
import ConfirmModal from '../components/ConfirmModal';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  role: '',
  job: '',
  stage: 'Applied',
  noticePeriodDays: 30,
  skills: '',
  notes: '',
};

export default function CandidatesPage({ role, refreshKey = 0 }) {
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [imports, setImports] = useState([]);
  const [stageFilter, setStageFilter] = useState('');
  const [maxNoticeFilter, setMaxNoticeFilter] = useState('');
  const [error, setError] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [importing, setImporting] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [csvFile, setCsvFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [notePopover, setNotePopover] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  async function loadData() {
    try {
      setError('');
      const params = new URLSearchParams();
      if (stageFilter) params.set('stage', stageFilter);
      if (maxNoticeFilter !== '') params.set('maxNotice', maxNoticeFilter);

      const [candData, jobData, importData] = await Promise.all([
        apiRequest(`/api/candidates?${params.toString()}`, { role }),
        apiRequest('/api/jobs', { role }),
        apiRequest('/api/candidates/imports', { role }),
      ]);
      setCandidates(candData);
      setJobs(jobData);
      setImports(importData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
  }, [stageFilter, maxNoticeFilter, role, refreshKey]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setError('');
      const payload = {
        ...form,
        noticePeriodDays: Number(form.noticePeriodDays),
        skills: form.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await apiRequest(`/api/candidates/${editingId}`, {
          method: 'PATCH',
          role,
          body: payload,
        });
        setEditingId(null);
      } else {
        await apiRequest('/api/candidates', {
          method: 'POST',
          role,
          body: payload,
        });
      }
      setForm(EMPTY_FORM);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(c) {
    setEditingId(c._id);
    setForm({
      name: c.name || '',
      email: c.email || '',
      phone: c.phone || '',
      role: c.role || '',
      job: c.job?._id || '',
      stage: c.stage || 'Applied',
      noticePeriodDays: c.noticePeriodDays ?? 30,
      skills: (c.skills || []).join(', '),
      notes: c.notes || '',
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleStageChange(id, stage) {
    try {
      setError('');
      await apiRequest(`/api/candidates/${id}/stage`, {
        method: 'PATCH',
        role,
        body: { stage },
      });
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  function askDeleteCandidate(c) {
    setConfirmState({
      open: true,
      title: 'Delete Candidate',
      message: `Remove ${c.name} (${c.email}) from JobCRM?`,
      confirmLabel: 'Delete Candidate',
      onConfirm: async () => {
        setConfirmState({ open: false });
        try {
          setError('');
          await apiRequest(`/api/candidates/${c._id}`, { method: 'DELETE', role });
          if (editingId === c._id) cancelEdit();
          loadData();
        } catch (err) {
          setError(err.message);
        }
      },
    });
  }

  function askDeleteBatch(batch) {
    setConfirmState({
      open: true,
      title: 'Delete Uploaded File Data',
      message: `Delete all candidates imported from "${batch.filename}" (${batch.importedCount + batch.updatedCount} records)?`,
      confirmLabel: 'Delete File Data',
      onConfirm: async () => {
        setConfirmState({ open: false });
        try {
          setError('');
          setBusyAction(`Deleting ${batch.filename}...`);
          await apiRequest(`/api/candidates/imports/${batch._id}`, { method: 'DELETE', role });
          setImportResult(null);
          await loadData();
        } catch (err) {
          setError(err.message);
        } finally {
          setBusyAction('');
        }
      },
    });
  }

  function askClearAll() {
    setConfirmState({
      open: true,
      title: 'Clear All Candidates',
      message: `This will permanently delete all ${candidates.length} candidates and CSV import history. Continue?`,
      confirmLabel: 'Clear All',
      onConfirm: async () => {
        setConfirmState({ open: false });
        try {
          setError('');
          setBusyAction('Clearing all candidates...');
          await apiRequest('/api/candidates/all', { method: 'DELETE', role });
          setImportResult(null);
          cancelEdit();
          await loadData();
        } catch (err) {
          setError(err.message);
        } finally {
          setBusyAction('');
        }
      },
    });
  }

  async function handleCsvUpload(e) {
    e.preventDefault();
    if (!csvFile || importing) return;
    try {
      setError('');
      setImporting(true);
      const formData = new FormData();
      formData.append('file', csvFile);
      const data = await apiRequest('/api/candidates/import', {
        method: 'POST',
        role,
        body: formData,
        isFormData: true,
      });
      setImportResult(data);
      setCsvFile(null);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="page-stack">
      {error && <p className="error">{error}</p>}

      <div className="candidates-split">
        <aside className="csv-column">
          <section className="card card-accent-teal">
            <h3>Import &amp; Clean CSV</h3>
            <p className="muted">
              Normalizes notice periods, stages, whitespace, and deduplicates by email.
            </p>
            <form onSubmit={handleCsvUpload} className="inline-form">
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={importing}
                onChange={(e) => setCsvFile(e.target.files[0] || null)}
              />
              <button type="submit" className="btn-teal" disabled={!csvFile || importing}>
                {importing ? (
                  <span className="btn-loading-content">
                    <span className="css-spinner" />
                    Cleaning &amp; Importing...
                  </span>
                ) : (
                  'Upload & Clean CSV'
                )}
              </button>
            </form>
            {(importing || busyAction) && (
              <div className="processing-banner">
                <span className="css-spinner" />
                <span>{importing ? 'Cleaning CSV rows and saving to database...' : busyAction}</span>
              </div>
            )}

            <div className="file-tracker">
              <h4>Recent Uploaded Files</h4>
              {imports.length === 0 ? (
                <p className="muted">No CSV files uploaded yet.</p>
              ) : (
                <ul className="batch-list">
                  {imports.map((b) => (
                    <li key={b._id} className="batch-item">
                      <div>
                        <strong>{b.filename}</strong>
                        <div className="muted">
                          {b.importedCount} created, {b.updatedCount} updated, {b.droppedCount} dropped
                          {' · '}
                          {new Date(b.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-reject btn-sm"
                        onClick={() => askDeleteBatch(b)}
                      >
                        Delete File Data
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {importResult && (
              <div className="report">
                <p className="report-summary">
                  <strong>Cleaning Summary:</strong> {importResult.summary.totalRows} rows read,{' '}
                  {importResult.summary.importedCount} created, {importResult.summary.updatedCount}{' '}
                  updated, {importResult.summary.droppedCount} dropped.
                </p>
                <div className="table-scroll report-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Email</th>
                        <th>Action</th>
                        <th>Issues</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importResult.report.slice(0, 25).map((item, idx) => (
                        <tr key={idx}>
                          <td>{item.row}</td>
                          <td>{item.email}</td>
                          <td>{item.action}</td>
                          <td>{item.issues.join('; ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </aside>

        <div className="data-column">
          <div className="section-heading">
            <h2>Candidates ({candidates.length})</h2>
            <div className="action-buttons">
              {candidates.length > 0 && (
                <button type="button" className="btn-reject" onClick={askClearAll}>
                  Clear All Candidates
                </button>
              )}
            </div>
          </div>

          <section className="card card-accent-blue">
            <h3>{editingId ? 'Edit Candidate' : 'Add Candidate'}</h3>
            <form onSubmit={handleSubmit} className="inline-form">
              <input
                placeholder="Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <input
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
              <input
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <input
                placeholder="Target Role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              />
              <select value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })}>
                <option value="">-- Link Open Job --</option>
                {jobs.map((j) => (
                  <option key={j._id} value={j._id}>
                    {j.title}
                  </option>
                ))}
              </select>
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                placeholder="Notice (in days)"
                value={form.noticePeriodDays}
                onChange={(e) => setForm({ ...form, noticePeriodDays: e.target.value })}
              />
              <input
                placeholder="Skills (comma separated)"
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
              />
              <input
                placeholder="Notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              <button type="submit" className="btn-primary">
                {editingId ? 'Save Changes' : 'Add Candidate'}
              </button>
              {editingId && (
                <button type="button" className="btn-secondary" onClick={cancelEdit}>
                  Cancel
                </button>
              )}
            </form>
          </section>

          <section className="card">
            <div className="filters">
              <label>
                Stage:{' '}
                <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
                  <option value="">All</option>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Max Notice (days):{' '}
                <input
                  type="number"
                  min="0"
                  value={maxNoticeFilter}
                  onChange={(e) => setMaxNoticeFilter(e.target.value)}
                  placeholder="e.g. 14"
                />
              </label>
            </div>

            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone &amp; Email</th>
                    <th>Role</th>
                    <th>Stage</th>
                    <th>Notice (in days)</th>
                    <th>Skills</th>
                    <th>Notes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((c) => (
                    <tr key={c._id}>
                      <td><strong>{c.name}</strong></td>
                      <td>
                        <div>{c.phone || '-'}</div>
                        <div className="muted">{c.email}</div>
                      </td>
                      <td>{c.role || c.job?.title || '-'}</td>
                      <td>
                        <select
                          className={`stage-select stage-${c.stage.toLowerCase()}`}
                          value={c.stage}
                          onChange={(e) => handleStageChange(c._id, e.target.value)}
                        >
                          {STAGES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>{c.noticePeriodDays}</td>
                      <td className="skills-cell">{(c.skills || []).join(', ')}</td>
                      <td
                        className="notes-cell"
                        onMouseEnter={(e) => {
                          if (!c.notes) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          setNotePopover({
                            text: c.notes,
                            top: Math.min(rect.bottom + 6, window.innerHeight - 140),
                            left: Math.min(rect.left, window.innerWidth - 340),
                          });
                        }}
                        onMouseLeave={() => setNotePopover(null)}
                      >
                        <div className="notes-clamp">{c.notes || '-'}</div>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => startEdit(c)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-reject btn-sm"
                            onClick={() => askDeleteCandidate(c)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />

      {notePopover && (
        <div
          className="notes-popover"
          style={{ top: `${notePopover.top}px`, left: `${notePopover.left}px` }}
        >
          {notePopover.text}
        </div>
      )}
    </div>
  );
}
