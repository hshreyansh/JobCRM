const mongoose = require('mongoose');
const Candidate = require('../../models/Candidate');
const Job = require('../../models/Job');
const PendingAction = require('../../models/PendingAction');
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
          role: {
            type: 'string',
            description: 'Optional target role keyword (e.g. Backend, Intern, Designer)',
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
  {
    type: 'function',
    function: {
      name: 'propose_stage_change',
      description:
        'Propose moving a candidate to a new hiring stage. Creates a pending action for human approval without modifying the candidate.',
      parameters: {
        type: 'object',
        properties: {
          candidateId: {
            type: 'string',
            description: 'The MongoDB ObjectId of the candidate',
          },
          newStage: {
            type: 'string',
            enum: STAGES,
            description: 'The proposed target hiring stage',
          },
        },
        required: ['candidateId', 'newStage'],
      },
    },
  },
];

async function runTool(name, args = {}, userRole = 'Viewer') {
  if (name === 'search_candidates') {
    const filter = {};
    if (args.stage && STAGES.includes(args.stage)) {
      filter.stage = args.stage;
    }
    if (args.jobId && mongoose.isValidObjectId(args.jobId)) {
      filter.job = args.jobId;
    }
    if (args.skill) {
      filter.skills = { $regex: String(args.skill), $options: 'i' };
    }
    if (args.role) {
      filter.role = { $regex: String(args.role), $options: 'i' };
    }
    if (args.maxNoticeDays !== undefined && args.maxNoticeDays !== null) {
      filter.noticePeriodDays = { $lte: Number(args.maxNoticeDays) };
    }

    const docs = await Candidate.find(filter)
      .populate('job', 'title department')
      .populate('importBatch', 'filename')
      .sort({ noticePeriodDays: 1 })
      .limit(20);

    // Re-rank candidates by relevance (role/skill match + faster notice + active stage)
    const stageScore = { Offer: 4, Interview: 3, Screening: 2, Applied: 1, Hired: 2, Rejected: 0 };
    const rankedDocs = docs
      .map((c) => {
        let score = stageScore[c.stage] || 0;
        if (args.role && c.role && c.role.toLowerCase().includes(String(args.role).toLowerCase())) {
          score += 5;
        }
        if (args.skill && c.skills.some((s) => s.toLowerCase().includes(String(args.skill).toLowerCase()))) {
          score += 4;
        }
        if (c.noticePeriodDays <= 14) {
          score += 2;
        }
        return { doc: c, score };
      })
      .sort((a, b) => b.score - a.score || a.doc.noticePeriodDays - b.doc.noticePeriodDays)
      .slice(0, 10)
      .map((item) => item.doc);

    const results = rankedDocs.map((c) => ({
      id: String(c._id),
      name: c.name,
      email: c.email,
      phone: c.phone,
      role: c.role,
      stage: c.stage,
      noticePeriodDays: c.noticePeriodDays,
      skills: c.skills,
      jobTitle: c.job ? c.job.title : null,
      sourceFile: c.importBatch ? c.importBatch.filename : c.source || 'manual',
      notes: c.notes,
    }));

    const fileSources = [];
    const seenFiles = new Set();
    for (const c of rankedDocs) {
      const fname = c.importBatch?.filename;
      if (fname && !seenFiles.has(fname)) {
        seenFiles.add(fname);
        fileSources.push({ type: 'file', name: fname });
      }
    }

    return {
      data: results,
      sources: [
        ...fileSources,
        ...rankedDocs.map((c) => ({ type: 'candidate', id: String(c._id), label: c.name })),
      ],
      hasData: results.length > 0,
    };
  }

  if (name === 'get_candidate') {
    if (!mongoose.isValidObjectId(args.candidateId)) {
      return { data: { error: 'Invalid candidateId format' }, sources: [], hasData: false };
    }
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

  if (name === 'propose_stage_change') {
    const { candidateId, newStage } = args;
    if (!mongoose.isValidObjectId(candidateId)) {
      return {
        data: { error: 'Invalid candidateId. Look up the candidate first to get their exact ID.' },
        sources: [],
        hasData: false,
      };
    }
    if (!STAGES.includes(newStage)) {
      return {
        data: { error: `Invalid stage "${newStage}". Allowed: ${STAGES.join(', ')}` },
        sources: [],
        hasData: false,
      };
    }

    const candidate = await Candidate.findById(candidateId);
    if (!candidate) {
      return {
        data: { error: 'Candidate not found' },
        sources: [],
        hasData: false,
      };
    }

    const action = await PendingAction.create({
      type: 'stage_change',
      candidate: candidate._id,
      proposedChange: { stage: newStage },
      status: 'pending',
      requestedBy: userRole,
    });

    const pendingAction = {
      id: String(action._id),
      type: action.type,
      candidateId: String(candidate._id),
      candidateName: candidate.name,
      currentStage: candidate.stage,
      proposedStage: newStage,
      status: action.status,
    };

    return {
      data: pendingAction,
      sources: [{ type: 'candidate', id: String(candidate._id), label: candidate.name }],
      hasData: true,
      pendingAction,
    };
  }

  return {
    data: { error: `Unknown tool: ${name}` },
    sources: [],
    hasData: false,
  };
}

module.exports = { toolDefinitions, runTool };
