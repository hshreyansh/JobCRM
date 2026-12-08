# JobCRM with Looker AI

**Live Demo:** https://jobcrm-looker-ai.onrender.com/

JobCRM replaces messy recruitment spreadsheets with a clean MERN CRUD app, fast bulk CSV cleaning, a source-citing AI assistant (**Looker AI**), and server-enforced safe actions.
<img width="1535" height="732" alt="image" src="https://github.com/user-attachments/assets/63795d75-d323-43fa-8b3b-deb8dd3e5b72" />

## Project Structure

```text
JobCRM/
├── client/                     # React + Vite frontend
│   ├── public/looker-icon.png  # Looker AI avatar icon
│   └── src/
│       ├── api/client.js       # Fetch wrapper attaching x-user-role
│       ├── components/         # ChatPanel (Looker AI), ConfirmModal
│       └── pages/              # LoginPage, CandidatesPage, JobsPage
├── server/                     # Express + Mongoose REST API
│   ├── src/
│   │   ├── config/             # env, db connection, shared constants
│   │   ├── middleware/         # parseRole, requireRecruiter, errorHandler
│   │   ├── models/             # Job, Candidate, Document, ImportBatch, PendingAction
│   │   ├── routes/             # jobs, candidates, documents, chat, actions
│   │   └── services/
│   │       ├── csvCleaner.js   # Notice/stage/email normalization & report
│   │       ├── documentSearch.js # Paragraph chunking & keyword RAG
│   │       ├── llm.js          # Thin fetch wrapper (25s timeout)
│   │       └── agent/          # tools.js, agentLoop.js, prompts.js
│   └── tests/                  # Jest + Supertest rule & CRUD tests
├── data/
│   ├── messy_candidates.csv    # Deliberately messy CSV for cleaning demo
│   ├── sample_100_candidates.csv # 100 diverse personas with role, phone & notes
│   └── company_policy.txt      # Sample recruitment policy for RAG
├── AGENTS.md                   # Looker AI tools, RAG & safety rules
├── render.yaml                 # Free Render Blueprint config
└── .env.example                # Environment variable template
```

## Prerequisites

- Node.js (v18+ recommended; uses built-in `fetch`)
- MongoDB (local `mongod` or MongoDB Atlas free M0 cluster)
- An OpenAI-compatible LLM API key supporting tool calling (e.g., Google AI Studio Gemini, Groq, or OpenAI)

## Setup & Run (Fresh Clone)

1. Copy `.env.example` to `.env` in the root directory and fill in your credentials:
   ```env
   PORT=5000
   MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/jobcrm?retryWrites=true&w=majority
   LLM_API_KEY=your_gemini_api_key
   LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
   LLM_MODEL=gemini-3.5-flash-lite
   ```
2. Install dependencies:
   ```bash
   npm install --prefix server
   npm install --prefix client
   ```
3. Seed sample jobs, candidates, and `data/company_policy.txt`:
   ```bash
   cd server && npm run seed
   ```
4. Start the backend and frontend in separate terminals:
   ```bash
   # Terminal 1
   cd server && npm run dev

   # Terminal 2
   cd client && npm run dev
   ```
   Open `http://localhost:5173`.

## Trying the App

1. **Two-Page Onboarding & URL Routes:**
   - `/` (Overview) → `/login` (Sign In as `Recruiter` or `Viewer`) → loading transition → `/candidates` and `/jobs` (with browser Back/Forward support).
2. **CRUD & Bulk CSV Cleaning (`/candidates`, `/jobs`):**
   - Create, edit, filter, change stages (`Applied`, `Screening`, `Interview`, `Offer`, `Hired`, `Rejected`), and delete with confirmation modals.
   - Upload `data/messy_candidates.csv` or `data/sample_100_candidates.csv` on the left 30% panel to inspect the cleaning report, track uploaded files, and delete an entire uploaded batch in one click.
3. **Looker AI & Policy RAG (Floating Bottom-Left Widget):**
   - Click the round **Looker AI** button, upload `data/company_policy.txt`, and ask `"Who can join soon?"` or `"What does our policy say about notice periods over 45 days?"`.
   - View **Verified Sources** (`CSV: ...`, `company_policy.txt (chunk N)`, and top-ranked candidates).
4. **Safe Actions & Role Enforcement:**
   - Ask `"Propose moving Aarav Mehta to Offer"`.
   - Switch role to **Viewer** and click **Confirm** → server returns `403 Permission denied` and leaves data unchanged.
   - Switch to **Recruiter** and click **Confirm** → candidate stage updates and the table refreshes.

## Running Tests

```bash
cd server
npm test
```

## Free Deployment (Render + MongoDB Atlas + Gemini)

Because `server/src/app.js` serves the built `client/dist` bundle automatically, you can deploy the entire full-stack app as **one free Render Web Service** using [render.yaml](file:///c:/Users/shrey/Desktop/JobCRM/render.yaml):

1. Push this repository to a **public GitHub repo** (`.env` and `node_modules/` are ignored by `.gitignore`).
2. Open **[Render Blueprints](https://dashboard.render.com/blueprints)** → **New Blueprint Instance** → select your repo.
3. Enter `MONGODB_URI` (ensure `0.0.0.0/0` is active in Atlas Network Access) and `LLM_API_KEY`.
4. Click **Apply** to deploy.

## Design Decisions

- **Keyword search over a vector database:** Policy documents are split into indexed paragraphs and scored via keyword overlap in `documentSearch.js`. For a single policy document, this is deterministic, requires no external vector store, and every line is easy to explain.
- **Server-enforced confirmation:** The agent has no direct write tool for `Candidate` or `Job` collections; `propose_stage_change` only creates a `PendingAction`, and `POST /api/actions/:id/confirm` re-checks `x-user-role` on the server.
- **Bulk CSV upsert:** `POST /api/candidates/import` uses a single `Candidate.bulkWrite` call instead of per-row queries, keeping 100-row imports under a second even over remote Atlas connections.

## Known Limits & Next Steps

- **Role header vs. JWT auth:** `x-user-role` demonstrates server-side authorization cleanly; production would replace it with JWT/session auth.
- **Keyword search:** Does not handle semantic synonyms; embeddings would be the next step for larger document corpora.
