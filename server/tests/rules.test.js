const request = require('supertest');

jest.mock('../src/models/Candidate');
jest.mock('../src/models/Job');
jest.mock('../src/models/Document');
jest.mock('../src/models/PendingAction');
jest.mock('../src/services/llm');

const Candidate = require('../src/models/Candidate');
const PendingAction = require('../src/models/PendingAction');
const { chatCompletion } = require('../src/services/llm');
const app = require('../src/app');
const { FALLBACK_ANSWER } = require('../src/services/agent/agentLoop');

describe('Core agent & permission rules', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('propose_stage_change creates a pending action without altering Candidate', async () => {
    const validId = '507f1f77bcf86cd799439011';
    Candidate.findById.mockResolvedValue({
      _id: validId,
      name: 'Aarav Mehta',
      stage: 'Interview',
    });
    PendingAction.create.mockResolvedValue({
      _id: 'act1',
      type: 'stage_change',
      candidate: validId,
      proposedChange: { stage: 'Offer' },
      status: 'pending',
    });

    chatCompletion
      .mockResolvedValueOnce({
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'call_1',
            function: {
              name: 'propose_stage_change',
              arguments: JSON.stringify({ candidateId: validId, newStage: 'Offer' }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        role: 'assistant',
        content: 'I have proposed moving Aarav Mehta to Offer. Please confirm.',
        tool_calls: [],
      });

    const res = await request(app)
      .post('/api/chat')
      .set('x-user-role', 'Recruiter')
      .send({ question: 'Move Aarav Mehta to Offer' });

    expect(res.status).toBe(200);
    expect(PendingAction.create).toHaveBeenCalledTimes(1);
    expect(Candidate.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(res.body.pendingAction).toMatchObject({
      id: 'act1',
      proposedStage: 'Offer',
      status: 'pending',
    });
    expect(res.body.sources).toEqual([
      { type: 'candidate', id: validId, label: 'Aarav Mehta' },
    ]);
  });

  test('Viewer is denied on confirm and Candidate stays unchanged', async () => {
    const res = await request(app)
      .post('/api/actions/act1/confirm')
      .set('x-user-role', 'Viewer');

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/Permission denied/i);
    expect(Candidate.findByIdAndUpdate).not.toHaveBeenCalled();
    expect(PendingAction.findById).not.toHaveBeenCalled();
  });

  test('Recruiter can confirm a pending action and update Candidate stage', async () => {
    const mockAction = {
      _id: 'act1',
      candidate: 'cand1',
      proposedChange: { stage: 'Offer' },
      status: 'pending',
      save: jest.fn().mockResolvedValue(true),
    };
    PendingAction.findById.mockResolvedValue(mockAction);
    Candidate.findByIdAndUpdate.mockResolvedValue({
      _id: 'cand1',
      name: 'Aarav Mehta',
      stage: 'Offer',
    });

    const res = await request(app)
      .post('/api/actions/act1/confirm')
      .set('x-user-role', 'Recruiter');

    expect(res.status).toBe(200);
    expect(Candidate.findByIdAndUpdate).toHaveBeenCalledWith(
      'cand1',
      { stage: 'Offer' },
      { new: true, runValidators: true }
    );
    expect(mockAction.status).toBe('confirmed');
  });

  test('Chat responds politely to greetings without triggering fallback', async () => {
    const res = await request(app)
      .post('/api/chat')
      .set('x-user-role', 'Viewer')
      .send({ question: 'hiii' });

    expect(res.status).toBe(200);
    expect(res.body.answer).toMatch(/Looker AI/i);
    expect(res.body.sources).toEqual([]);
  });

  test('Chat returns fallback response when retrieval finds no data', async () => {
    Candidate.find.mockReturnValue({
      populate: () => ({
        populate: () => ({
          sort: () => ({
            limit: jest.fn().mockResolvedValue([]),
          }),
        }),
      }),
    });

    chatCompletion
      .mockResolvedValueOnce({
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'call_2',
            function: {
              name: 'search_candidates',
              arguments: JSON.stringify({ skill: 'Rust' }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        role: 'assistant',
        content: 'Here is a made up answer.',
        tool_calls: [],
      });

    const res = await request(app)
      .post('/api/chat')
      .set('x-user-role', 'Viewer')
      .send({ question: 'Who knows Rust?' });

    expect(res.status).toBe(200);
    expect(res.body.answer).toBe(FALLBACK_ANSWER);
    expect(res.body.sources).toEqual([]);
  });

  test('Answers using candidate data include structured sources', async () => {
    Candidate.find.mockReturnValue({
      populate: () => ({
        populate: () => ({
          sort: () => ({
            limit: jest.fn().mockResolvedValue([
              {
                _id: 'cand2',
                name: 'Sneha Verma',
                email: 'sneha@example.com',
                stage: 'Applied',
                noticePeriodDays: 7,
                skills: ['Express'],
                job: { title: 'Backend Node.js Developer' },
                notes: 'Can join in 1 week.',
              },
            ]),
          }),
        }),
      }),
    });

    chatCompletion
      .mockResolvedValueOnce({
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: 'call_3',
            function: {
              name: 'search_candidates',
              arguments: JSON.stringify({ maxNoticeDays: 14 }),
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        role: 'assistant',
        content: 'Sneha Verma can join in 7 days.',
        tool_calls: [],
      });

    const res = await request(app)
      .post('/api/chat')
      .set('x-user-role', 'Viewer')
      .send({ question: 'Who can join soon?' });

    expect(res.status).toBe(200);
    expect(res.body.answer).toContain('Sneha Verma');
    expect(res.body.sources).toEqual([
      { type: 'candidate', id: 'cand2', label: 'Sneha Verma' },
    ]);
  });
});
