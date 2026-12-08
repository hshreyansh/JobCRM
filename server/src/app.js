const fs = require('fs');
const path = require('path');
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

// Serve built React client in production if present
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

module.exports = app;
