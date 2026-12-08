const path = require('path');
const dotenv = require('dotenv');

// Load from server/.env first, then fall back to root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

module.exports = {
  PORT: process.env.PORT || 5000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/jobcrm',
  LLM_API_KEY: process.env.LLM_API_KEY || '',
  LLM_BASE_URL: process.env.LLM_BASE_URL || 'https://api.groq.com/openai/v1',
  LLM_MODEL: process.env.LLM_MODEL || 'llama-3.3-70b-versatile',
};
