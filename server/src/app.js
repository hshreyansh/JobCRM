const express = require('express');
const cors = require('cors');
const { parseRole } = require('./middleware/role');
const errorHandler = require('./middleware/errorHandler');
const jobRoutes = require('./routes/jobs');
const candidateRoutes = require('./routes/candidates');
const documentRoutes = require('./routes/documents');
const chatRoutes = require('./routes/chat');
const actionRoutes = require('./routes/actions');

const app = express();

app.use(cors());
app.use(express.json());
app.use(parseRole);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/jobs', jobRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/actions', actionRoutes);

app.use(errorHandler);

module.exports = app;
