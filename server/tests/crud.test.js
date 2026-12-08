const request = require('supertest');

jest.mock('../src/models/Candidate');
jest.mock('../src/models/Job');
jest.mock('../src/models/ImportBatch');

const Candidate = require('../src/models/Candidate');
const Job = require('../src/models/Job');
const ImportBatch = require('../src/models/ImportBatch');
const app = require('../src/app');

describe('CRUD & bulk import deletion', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Recruiter can create, update, and delete a Job; Viewer is denied', async () => {
    Job.create.mockResolvedValue({ _id: 'job1', title: 'AI Intern', department: 'Eng', location: 'Remote', status: 'open' });
    Job.findByIdAndUpdate.mockResolvedValue({ _id: 'job1', title: 'Senior AI Intern', status: 'closed' });
    Job.findByIdAndDelete.mockResolvedValue({ _id: 'job1' });

    const createRes = await request(app)
      .post('/api/jobs')
      .set('x-user-role', 'Recruiter')
      .send({ title: 'AI Intern', department: 'Eng', location: 'Remote' });
    expect(createRes.status).toBe(201);

    const updateRes = await request(app)
      .patch('/api/jobs/job1')
      .set('x-user-role', 'Recruiter')
      .send({ title: 'Senior AI Intern', status: 'closed' });
    expect(updateRes.status).toBe(200);

    const viewerDel = await request(app)
      .delete('/api/jobs/job1')
      .set('x-user-role', 'Viewer');
    expect(viewerDel.status).toBe(403);

    const delRes = await request(app)
      .delete('/api/jobs/job1')
      .set('x-user-role', 'Recruiter');
    expect(delRes.status).toBe(200);
    expect(delRes.body.deleted).toBe(true);
  });

  test('Recruiter can delete an entire uploaded CSV batch in one click', async () => {
    ImportBatch.findById.mockResolvedValue({
      _id: 'batch1',
      filename: 'sample_100_candidates.csv',
      candidateIds: ['c1', 'c2'],
    });
    Candidate.deleteMany.mockResolvedValue({ deletedCount: 2 });
    ImportBatch.findByIdAndDelete.mockResolvedValue({ _id: 'batch1' });

    const res = await request(app)
      .delete('/api/candidates/imports/batch1')
      .set('x-user-role', 'Recruiter');

    expect(res.status).toBe(200);
    expect(res.body.deletedCount).toBe(2);
    expect(Candidate.deleteMany).toHaveBeenCalledTimes(1);
    expect(ImportBatch.findByIdAndDelete).toHaveBeenCalledWith('batch1');
  });
});
