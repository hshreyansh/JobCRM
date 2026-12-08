const Candidate = require('../../models/Candidate');
const Job = require('../../models/Job');
const { searchDocuments } = require('../documentSearch');
const { STAGES, JOB_STATUSES } = require('../../config/constants');

const toolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'search_candidates',
      description:
        'Search candidates in the database by stage, jobId, skill, or maximum notice period in days.',
      parameters: {
        type: 'object',
        properties: {
          stage: {
            type: 'string',
            enum: STAGES,
            description: 'Optional hiring stage filter',
          },
          jobId: {
            type: 'string',
            description: 'Optional job ObjectId to filter candidates',
          },
          skill: {
            type: 'string',
            description: 'Optional skill keyword (e.g. React, Node.js, Python)',
          },
          maxNoticeDays: {
            type: 'number',
            description: 'Maximum notice period in days (e.g. 14 for candidates who can join soon)',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_candidate',
      description: 'Get full details for a single candidate by their ID.',
      parameters: {
        type: 'object',
        properties: {
          candidateId: {
            type: 'string',
            description: 'The MongoDB ObjectId of the candidate',
          },
        },
        required: ['candidateId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_jobs',
      description: 'List jobs in the database, optionally filtered by status (open or closed).',
      parameters: {
        type: 'object',
        properties: {
          status: {
            type: 'string',
            enum: JOB_STATUSES,
            description: 'Optional job status filter',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_policy_document',
      description:
        'Search uploaded company recruitment policy documents for rules on notice periods, hiring stages, remote work, or referrals.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Keywords or question to search in the policy document',
          },
        },
        required: ['query'],
      },
    },
  },
];

async function runTool(name, args = {}) {
  if (name === 'search_candidates') {
    const filter = {};
    if (args.stage && STAGES.includes(args.stage)) {
      filter.stage = args.stage;
    }
    if (args.jobId) {
      filter.job = args.jobId;
    }
    if (args.skill) {
      filter.skills = { $regex: String(args.skill), $options: 'i' };
    }
    if (args.maxNoticeDays !== undefined && args.maxNoticeDays !== null) {
      filter.noticePeriodDays = { $lte: Number(args.maxNoticeDays) };
    }

    const docs = await Candidate.find(filter)
      .populate('job', 'title department')
      .sort({ noticePeriodDays: 1 })
      .limit(20);

    const results = docs.map((c) => ({
      id: String(c._id),
      name: c.name,
      email: c.email,
      stage: c.stage,
      noticePeriodDays: c.noticePeriodDays,
      skills: c.skills,
      jobTitle: c.job ? c.job.title : null,
      notes: c.notes,
    }));

    return {
      data: results,
      sources: docs.map((c) => ({ type: 'candidate', id: String(c._id), label: c.name })),
      hasData: results.length > 0,
    };
  }

  if (name === 'get_candidate') {
    const c = await Candidate.findById(args.candidateId).populate('job', 'title department status');
    if (!c) {
      return { data: null, sources: [], hasData: false };
    }
    return {
      data: {
        id: String(c._id),
        name: c.name,
        email: c.email,
        phone: c.phone,
        stage: c.stage,
        noticePeriodDays: c.noticePeriodDays,
        skills: c.skills,
        source: c.source,
        jobTitle: c.job ? c.job.title : null,
        notes: c.notes,
      },
      sources: [{ type: 'candidate', id: String(c._id), label: c.name }],
      hasData: true,
    };
  }

  if (name === 'list_jobs') {
    const filter = {};
    if (args.status && JOB_STATUSES.includes(args.status)) {
      filter.status = args.status;
    }
    const jobs = await Job.find(filter).sort({ createdAt: -1 }).limit(20);
    return {
      data: jobs.map((j) => ({
        id: String(j._id),
        title: j.title,
        department: j.department,
        location: j.location,
        status: j.status,
      })),
      sources: jobs.map((j) => ({ type: 'job', id: String(j._id), label: j.title })),
      hasData: jobs.length > 0,
    };
  }

  if (name === 'search_policy_document') {
    const matches = await searchDocuments(args.query || '');
    return {
      data: matches,
      sources: matches.map((m) => ({
        type: 'document',
        name: m.documentName,
        chunk: m.chunkIndex,
      })),
      hasData: matches.length > 0,
    };
  }

  return {
    data: { error: `Unknown tool: ${name}` },
    sources: [],
    hasData: false,
  };
}

module.exports = { toolDefinitions, runTool };
