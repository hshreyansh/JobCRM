const Candidate = require('../../models/Candidate');
const { STAGES } = require('../../config/constants');

const toolDefinitions = [
  {
    type: 'function',
    function: {
      name: 'search_candidates',
      description:
        'Search candidates in the database by stage, skill, or maximum notice period in days.',
      parameters: {
        type: 'object',
        properties: {
          stage: {
            type: 'string',
            enum: STAGES,
            description: 'Optional hiring stage filter',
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
];

async function runTool(name, args = {}) {
  if (name === 'search_candidates') {
    const filter = {};
    if (args.stage && STAGES.includes(args.stage)) {
      filter.stage = args.stage;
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

    const sources = docs.map((c) => ({
      type: 'candidate',
      id: String(c._id),
      label: c.name,
    }));

    return {
      data: results,
      sources,
      hasData: results.length > 0,
    };
  }

  return {
    data: { error: `Unknown tool: ${name}` },
    sources: [],
    hasData: false,
  };
}

module.exports = { toolDefinitions, runTool };
