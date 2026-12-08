import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { STAGES } from '../constants';

export default function CandidatesPage({ role, refreshKey = 0 }) {
  const [candidates, setCandidates] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [stageFilter, setStageFilter] = useState('');
  const [maxNoticeFilter, setMaxNoticeFilter] = useState('');
  const [error, setError] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [csvFile, setCsvFile] = useState(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    job: '',
    stage: 'Applied',
    noticePeriodDays: 30,
    skills: '',
    notes: '',
  });

  async function loadData() {
    try {
      setError('');
      const params = new URLSearchParams();
      if (stageFilter) params.set('stage', stageFilter);
      if (maxNoticeFilter !== '') params.set('maxNotice', maxNoticeFilter);

      const [candData, jobData] = await Promise.all([
        apiRequest(`/api/candidates?${params.toString()}`, { role }),
        apiRequest('/api/jobs', { role }),
      ]);
      setCandidates(candData);
      setJobs(jobData);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
  }, [stageFilter, maxNoticeFilter, role, refreshKey]);

  async function handleCreate(e) {
    e.preventDefault();
    try {
      setError('');
      await apiRequest('/api/candidates', {
        method: 'POST',
        role,
        body: {
          ...form,
          noticePeriodDays: Number(form.noticePeriodDays),
          skills: form.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      setForm({
        name: '',
        email: '',
        phone: '',
        job: '',
        stage: 'Applied',
        noticePeriodDays: 30,
        skills: '',
        notes: '',
      });
      loadData();
    } catch (err) {
      setError(err.message);
    }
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

  async function handleCsvUpload(e) {
    e.preventDefault();
    if (!csvFile) return;
    try {
      setError('');
      const formData = new FormData();
      formData.append('file', csvFile);
      const data = await apiRequest('/api/candidates/import', {
        method: 'POST',
        role,
        body: formData,
        isFormData: true,
      });
      setImportResult(data);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <h2>Candidates</h2>
      {error && <p className="error">{error}</p>}

      <section className="card">
        <h3>Add Candidate</h3>
        <form onSubmit={handleCreate} className="inline-form">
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
          <select value={form.job} onChange={(e) => setForm({ ...form, job: e.target.value })}>
            <option value="">-- Select Job --</option>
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
            placeholder="Notice (days)"
            value={form.noticePeriodDays}
            onChange={(e) => setForm({ ...form, noticePeriodDays: e.target.value })}
          />
          <input
            placeholder="Skills (comma separated)"
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
          />
          <button type="submit">Add</button>
        </form>
      </section>

      <section className="card">
        <h3>Import & Clean CSV</h3>
        <form onSubmit={handleCsvUpload} className="inline-form">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setCsvFile(e.target.files[0] || null)}
          />
          <button type="submit" disabled={!csvFile}>
            Upload & Clean CSV
          </button>
        </form>

        {importResult && (
          <div className="report">
            <p>
              <strong>Summary:</strong> {importResult.summary.totalRows} rows read,{' '}
              {importResult.summary.importedCount} created, {importResult.summary.updatedCount}{' '}
              updated, {importResult.summary.droppedCount} dropped.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Email</th>
                  <th>Action</th>
                  <th>Issues Found</th>
                  <th>Resolution</th>
                </tr>
              </thead>
              <tbody>
                {importResult.report.map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.row}</td>
                    <td>{item.email}</td>
                    <td>{item.action}</td>
                    <td>{item.issues.join('; ')}</td>
                    <td>{item.resolution}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Job</th>
            <th>Stage</th>
            <th>Notice (days)</th>
            <th>Skills</th>
          </tr>
        </thead>
        <tbody>
          {candidates.map((c) => (
            <tr key={c._id}>
              <td>{c.name}</td>
              <td>{c.email}</td>
              <td>{c.job?.title || '-'}</td>
              <td>
                <select value={c.stage} onChange={(e) => handleStageChange(c._id, e.target.value)}>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </td>
              <td>{c.noticePeriodDays}</td>
              <td>{(c.skills || []).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
