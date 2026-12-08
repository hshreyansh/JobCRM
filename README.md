# JobCRM — Recruitment & Agentic AI Assistant

A small recruitment tool built for the DEFITEX Agentic AI Full Stack Developer Intern task. It replaces messy candidate spreadsheets with a clean CRUD app, deliberate CSV cleaning, a source-citing AI chatbot, and server-enforced safe actions.

## Prerequisites

- Node.js (v18+ recommended; uses built-in `fetch`)
- MongoDB (local `mongod` or MongoDB Atlas URI)
- An LLM API key supporting OpenAI-compatible tool calling (e.g. Groq or OpenAI)

## Setup & Run (Fresh Clone)

1. Copy `.env.example` to `.env` in the root (or `server/.env`) and fill in `MONGODB_URI` and `LLM_API_KEY`.
2. Install server dependencies:
   ```bash
   cd server
   npm install
   ```
3. Install client dependencies:
   ```bash
   cd client
   npm install
   ```
4. Seed sample data (after Step 2 is implemented):
   ```bash
   cd server
   npm run seed
   ```
5. Start the backend and frontend in separate terminals:
   ```bash
   # Terminal 1
   cd server && npm run dev

   # Terminal 2
   cd client && npm run dev
   ```
