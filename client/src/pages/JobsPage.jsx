import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import ConfirmModal from '../components/ConfirmModal';

const EMPTY_JOB = { title: '', department: '', location: '' };

export default function JobsPage({ role }) {
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY_JOB);
  const [editingId, setEditingId] = useState(null);
  const [confirmState, setConfirmState] = useState({ open: false });

  async function loadJobs() {
    try {
      setError('');
      const data = await apiRequest('/api/jobs', { role });
      setJobs(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadJobs();
  }, [role]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setError('');
      if (editingId) {
        await apiRequest(`/api/jobs/${editingId}`, {
          method: 'PATCH',
          body: form,
          role,
        });
        setEditingId(null);
      } else {
        await apiRequest('/api/jobs', {
          method: 'POST',
          body: form,
          role,
        });
      }
      setForm(EMPTY_JOB);
      loadJobs();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(job) {
    setEditingId(job._id);
    setForm({
      title: job.title || '',
      department: job.department || '',
      location: job.location || '',
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_JOB);
  }

  async function toggleStatus(job) {
    try {
      setError('');
      const nextStatus = job.status === 'open' ? 'closed' : 'open';
      await apiRequest(`/api/jobs/${job._id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
        role,
      });
      loadJobs();
    } catch (err) {
      setError(err.message);
    }
  }

  function askDeleteJob(job) {
    setConfirmState({
      open: true,
      title: 'Delete Job',
      message: `Delete "${job.title}" (${job.department})?`,
      confirmLabel: 'Delete Job',
      onConfirm: async () => {
        setConfirmState({ open: false });
        try {
          setError('');
          await apiRequest(`/api/jobs/${job._id}`, {
            method: 'DELETE',
            role,
          });
          if (editingId === job._id) cancelEdit();
          loadJobs();
        } catch (err) {
          setError(err.message);
        }
      },
    });
  }

  return (
    <div className="page-stack">
      <div className="section-heading">
        <h2>Jobs ({jobs.length})</h2>
        <span className="muted">Create, edit, open/close, and manage job postings</span>
      </div>
      {error && <p className="error">{error}</p>}

      <section className="card card-accent-blue">
        <h3>{editingId ? 'Edit Job' : 'Add Job'}</h3>
        <form onSubmit={handleSubmit} className="inline-form">
          <input
            placeholder="Job title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <input
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            required
          />
          <input
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            required
          />
          <button type="submit" className="btn-primary">
            {editingId ? 'Save Changes' : 'Add Job'}
          </button>
          {editingId && (
            <button type="button" className="btn-secondary" onClick={cancelEdit}>
              Cancel
            </button>
          )}
        </form>
      </section>

      <section className="card">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Department</th>
              <th>Location</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job._id}>
                <td><strong>{job.title}</strong></td>
                <td>{job.department}</td>
                <td>{job.location}</td>
                <td>
                  <span className={`status-pill status-${job.status}`}>
                    {job.status}
                  </span>
                </td>
                <td>
                  <div className="action-buttons">
                    <button className="btn-secondary btn-sm" onClick={() => startEdit(job)}>
                      Edit
                    </button>
                    <button className="btn-sm" onClick={() => toggleStatus(job)}>
                      {job.status === 'open' ? 'Close' : 'Reopen'}
                    </button>
                    <button className="btn-reject btn-sm" onClick={() => askDeleteJob(job)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />
    </div>
  );
}
