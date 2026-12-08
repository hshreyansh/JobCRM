# JobCRM — Recruitment & Agentic AI Assistant

JobCRM replaces messy recruitment spreadsheets with a clean MERN CRUD app, deliberate CSV cleaning, a source-citing AI assistant, and server-enforced safe actions.

## Prerequisites

- Node.js (v18+ recommended; uses built-in `fetch`)
- MongoDB (local `mongod` or MongoDB Atlas URI)
- An OpenAI-compatible LLM API key supporting tool calling (e.g., Gemini via Google AI Studio, Groq, or OpenAI)

## Setup & Run (Fresh Clone)

1. Copy `.env.example` to `.env` in the root directory and fill in your credentials:
   - `MONGODB_URI` — MongoDB connection string
   - `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` — e.g. for Gemini:
     ```env
     LLM_API_KEY=your_gemini_api_key
     LLM_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
     LLM_MODEL=gemini-3.5-flash-lite
     ```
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
4. Seed sample jobs, candidates, and `data/company_policy.txt`:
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
   Open the Vite URL (usually `http://localhost:5173`).

## Trying the Three Features

1. **CRUD & Messy CSV Cleaning:**
   - Open the **Candidates** or **Jobs** tab to create, filter, and move candidates across fixed stages (`Applied`, `Screening`, `Interview`, `Offer`, `Hired`, `Rejected`).
   - Upload `data/messy_candidates.csv` (or `data/sample_100_candidates.csv`) under **Import & Clean CSV**.
   - Review the **Cleaning Report** showing normalized notice periods (`"immediate"` → `0`, `"2 weeks"` → `14`, `"1 month"` → `30`), fixed stage names, dropped invalid rows, and deduplicated emails.

2. **Source-Citing AI Chatbot (Left Panel):**
   - Upload `data/company_policy.txt` in the left panel (also seeded by default).
   - Ask a question such as:
     - `"Who can join soon?"`
     - `"What does our policy say about notice periods over 45 days?"`
   - Answers display structured **Sources** (candidate IDs/names, job IDs, or policy document name + chunk index).
   - Asking something not in the database or policy document (e.g. `"Who knows Rust?"` when none match) triggers the code-enforced fallback response.

3. **Safe Actions & Server-Enforced Roles:**
   - Ask the chatbot: `"Propose moving Aarav Mehta to Offer"`.
   - The agent creates a `PendingAction` record without modifying the candidate, and displays **Confirm** / **Reject** buttons in the left panel.
   - Switch the header role to **Viewer** and click **Confirm** — the server rejects the request (`403 Permission denied`) and leaves data unchanged.
   - Switch back to **Recruiter** and click **Confirm** — the server re-checks the role and updates the candidate's stage.

## Running Tests

```bash
cd server
npm test
```

## Design Decisions

- **Keyword search over a vector database:** Policy documents are split into small indexed paragraphs and scored using keyword overlap in `server/src/services/documentSearch.js`. For a single policy document, this avoids external vector infrastructure, is deterministic, and every line of retrieval logic is easy to inspect and explain.
- **Server-enforced confirmation and permissions:** The LLM agent has no direct write tool for `Candidate` or `Job` collections — it can only create a `PendingAction`. The separate `POST /api/actions/:id/confirm` endpoint re-checks `x-user-role` on the server at confirmation time, ensuring the backend remains the authority.
- **Code-enforced fallback:** Instead of relying only on prompt instructions, `agentLoop.js` checks whether any tool returned usable data and returns a fixed fallback message with empty sources when retrieval finds nothing.
- **Thin `fetch` LLM wrapper:** `server/src/services/llm.js` uses Node's built-in `fetch` against any OpenAI-compatible `/chat/completions` endpoint, keeping the provider swappable via `.env` without heavy SDK dependencies.

## Known Limits & Next Steps

- **Role header vs. real authentication:** The `x-user-role` header switcher demonstrates server-side authorization; production would replace it with JWT/session authentication.
- **Keyword search limitations:** Keyword scoring does not handle synonyms or semantic paraphrasing; adding embeddings would be the next step if the document corpus grows large.
- **Single-turn chat:** Each chat request is stateless; adding conversation history persistence would support multi-turn follow-ups.
