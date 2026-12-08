const { connectDB, disconnectDB } = require('./config/db');
const Job = require('./models/Job');
const Candidate = require('./models/Candidate');
const Document = require('./models/Document');
const PendingAction = require('./models/PendingAction');

const sampleJobs = [
  {
    title: 'Agentic AI Full Stack Intern',
    department: 'Engineering',
    location: 'Remote',
    status: 'open',
  },
  {
    title: 'Backend Node.js Developer',
    department: 'Engineering',
    location: 'Bengaluru',
    status: 'open',
  },
  {
    title: 'Product Designer',
    department: 'Design',
    location: 'Mumbai',
    status: 'closed',
  },
];

async function seed() {
  await connectDB();

  await Promise.all([
    Job.deleteMany({}),
    Candidate.deleteMany({}),
    Document.deleteMany({}),
    PendingAction.deleteMany({}),
  ]);

  const jobs = await Job.insertMany(sampleJobs);
  const aiInternJob = jobs[0]._id;
  const backendJob = jobs[1]._id;

  await Candidate.insertMany([
    {
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.com',
      phone: '+91-9876543210',
      job: aiInternJob,
      stage: 'Interview',
      noticePeriodDays: 0,
      skills: ['React', 'Node.js', 'MongoDB', 'LLM APIs'],
      source: 'LinkedIn',
      notes: 'Available immediately; built a RAG prototype.',
    },
    {
      name: 'Priya Nair',
      email: 'priya.nair@example.com',
      phone: '+91-9822334455',
      job: aiInternJob,
      stage: 'Screening',
      noticePeriodDays: 14,
      skills: ['Python', 'React', 'Express', 'SQL'],
      source: 'Referral',
      notes: 'Strong backend fundamentals, 2 weeks notice.',
    },
    {
      name: 'Rohan Kulkarni',
      email: 'rohan.k@example.com',
      phone: '+91-9911223344',
      job: backendJob,
      stage: 'Offer',
      noticePeriodDays: 45,
      skills: ['Node.js', 'MongoDB', 'Docker', 'Jest'],
      source: 'Career Page',
      notes: '45-day notice period at current company.',
    },
    {
      name: 'Sneha Verma',
      email: 'sneha.verma@example.com',
      phone: '+91-9700112233',
      job: backendJob,
      stage: 'Applied',
      noticePeriodDays: 7,
      skills: ['JavaScript', 'Express', 'MongoDB'],
      source: 'Job Board',
      notes: 'Can join in 1 week.',
    },
  ]);

  console.log('Seeded 3 jobs and 4 candidates.');
  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
