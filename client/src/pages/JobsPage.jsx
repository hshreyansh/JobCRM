import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

export default function JobsPage({ role }) {
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', department: '', location: '' });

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

  async function handleCreate(e) {
    e.preventDefault();
    try {
      setError('');
      await apiRequest('/api/jobs', {
        method: 'POST',
        body: form,
        role,
      });
      setForm({ title: '', department: '', location: '' });
      loadJobs();
    } catch (err) {
      setError(err.message);
    }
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

  async function handleDelete(id) {
    try {
      setError('');
      await apiRequest(`/api/jobs/${id}`, {
        method: 'DELETE',
        role,
      });
      loadJobs();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h2>Jobs</h2>
      {error && <p className="error">{error}</p>}

      <form onSubmit={handleCreate} className="inline-form">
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
        <button type="submit">Add Job</button>
      </form>

      <table>
        <thead>
          <tr>
            <th>Title</th>
            <th>Department</th>
            <th>Location</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job._id}>
              <td>{job.title}</td>
              <td>{job.department}</td>
              <td>{job.location}</td>
              <td>{job.status}</td>
              <td>
                <div className="action-buttons">
                  <button onClick={() => toggleStatus(job)}>
                    {job.status === 'open' ? 'Close' : 'Reopen'}
                  </button>
                  <button className="btn-reject" onClick={() => handleDelete(job._id)}>
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
