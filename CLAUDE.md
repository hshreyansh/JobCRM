# CLAUDE.md

Project instructions for the coding agent. Read this fully before writing any code, and re-read the "Non-negotiable rules" section whenever a decision feels ambiguous.

## Project

A small recruitment tool built as an application task for the DEFITEX "Agentic AI Full Stack Developer Intern" role. Recruiters currently track candidates in messy spreadsheets. This app replaces that, and adds an AI assistant on top.

The product has three parts:

1. **CRUD app** for jobs and candidates. Create, view, update, and move candidates through hiring stages. Load a deliberately messy CSV and clean it on purpose.
2. **AI chatbot** that answers questions like "who can join soon?" from live database data and an uploaded policy document. It names its sources and says "I don't know" when it has no answer.
3. **Safe actions.** The chatbot can propose simple updates, but nothing changes until the user approves, and the server enforces what the user is allowed to do.

The reviewers judge understanding more than volume. The brief says "small and understood beats large and borrowed". Every choice should be easy for the owner to explain in plain words.

## Stack

- **MongoDB** (Mongoose) for storage
- **Express + Node.js** for the REST API
- **React** (Vite) for the frontend
- **LLM API** behind one thin wrapper module, so the provider is configurable through environment variables. The provider must support tool calling.
- **Tests:** Jest + Supertest on the backend. Frontend tests are optional and lower priority.
- **Git:** frequent, small commits with meaningful messages.

Do not add libraries that are not needed. If a dependency can be replaced with a short piece of code the owner can read, prefer the code.

## Non-negotiable rules

These are the behaviors the project is judged on. They must be enforced in code, not only in prompts.

1. **The agent never writes data directly.** Its only write-related tool creates a pending action record. Nothing in the candidate or job collections changes from an agent tool call.
2. **Confirmation executes the change.** A separate confirm endpoint applies the pending action. It re-checks the user's role at that moment, not when the proposal was made.
3. **Permissions are enforced on the server.** The frontend may hide buttons, but the backend is the authority. A denied action must return a clear error and leave data untouched.
4. **Answers carry sources.** Every answer built from data or documents returns structured source references (candidate IDs, job IDs, document name and chunk). Sources come from tool results, not from text the model writes.
5. **"I don't know" is a code path.** If retrieval returns nothing relevant, or no tool returns usable data, the server returns a fixed "I don't know" style response instead of letting the model improvise.
6. **No invented data.** The agent may only state facts that appear in tool results for the current question.

## Suggested structure

```
/
├── CLAUDE.md
├── README.md
├── server/
│   ├── src/
│   │   ├── config/          # env, db connection
│   │   ├── models/          # Job, Candidate, Document, PendingAction
│   │   ├── routes/          # jobs, candidates, documents, chat, actions
│   │   ├── controllers/
│   │   ├── middleware/      # role check, error handler
│   │   ├── services/
│   │   │   ├── csvCleaner.js
│   │   │   ├── documentSearch.js
│   │   │   ├── llm.js       # provider wrapper
│   │   │   └── agent/       # tools, agent loop, prompts
│   │   └── app.js
│   ├── tests/
│   └── package.json
├── client/
│   ├── src/
│   │   ├── pages/           # Jobs, Candidates, Chat
│   │   ├── components/
│   │   ├── api/
│   │   └── App.jsx
│   └── package.json
└── data/
    ├── messy_candidates.csv
    └── company_policy.txt
```

Keep files focused. If a file is hard to explain, it is probably doing too much.

## Data model

Keep schemas small. Add fields only when a feature needs them.

- **Job:** title, department, location, status (open or closed), createdAt
- **Candidate:** name, email (unique), phone, job (reference), stage, noticePeriodDays (number), skills (array), source, notes, createdAt, updatedAt
- **Document:** name, chunks (array of text with an index)
- **PendingAction:** type, target candidate, proposed change, status (pending, confirmed, rejected), requestedBy role, createdAt, resolvedAt

**Stages** are a fixed list defined once and shared by the backend validation and the frontend: Applied, Screening, Interview, Offer, Hired, Rejected. Reject any value outside this list.

## Messy CSV and cleaning

The cleaning step must look deliberate, so it needs to be visible and explainable.

- Write `data/messy_candidates.csv` by hand with realistic problems: duplicate emails, mixed date formats, inconsistent stage names ("Interview", "interviewing", "INTERVIEW"), missing fields, extra whitespace, odd casing, and notice periods written in different ways ("immediate", "2 weeks", "30 days", "1 month").
- `csvCleaner.js` normalizes each problem class with a small, readable rule.
- Convert notice period into a number of days. The question "who can join soon?" depends on this field, so treat it as the most important cleaning rule.
- Produce a **cleaning report**: for each changed or dropped row, record what was wrong and what was done. Show this report in the UI after import and describe it in the README.
- Handle duplicates by a stated rule (for example, keep the most complete record per email) and log the choice.

## Agent design

Keep the agent loop simple and readable: send the question and tool definitions, run any tool calls the model requests, feed results back, and return the final answer together with collected sources.

**Read tools** (narrow and predictable):

- search candidates by filters (stage, job, skill, maximum notice period)
- get one candidate by ID
- list or get jobs
- search the policy document

**Write-related tool:**

- propose a candidate stage change. It only creates a PendingAction and returns its ID.

**Document search:** split the uploaded policy text into chunks and use plain keyword scoring. No vector database. It is easier to explain, and one document does not need more. Return the chunk index and document name as the source.

**Response shape** from the chat endpoint:

```json
{
  "answer": "text",
  "sources": [
    { "type": "candidate", "id": "..." },
    { "type": "document", "name": "...", "chunk": 0 }
  ],
  "pendingAction": null
}
```

When a pending action exists, the response includes it so the UI can show Confirm and Reject controls.

**System prompt guidance:** tell the model to use tools for facts, to answer only from tool results, to say it does not know when tools return nothing useful, and to propose rather than perform changes. Treat the prompt as a helper. The rules above are enforced by code.

## Roles and permissions

Full authentication is out of scope. Use a simple role switcher in the UI that sends the active role with each request (for example through a header). The backend middleware reads it and applies the permission check.

- **Recruiter:** can create and update candidates and jobs, and confirm actions.
- **Viewer:** read-only. Can chat, but any confirm attempt is denied.

This is enough to demonstrate a real denial. Document in the README that real authentication would replace the role header in production.

## Build order

Build bottom-up, and keep the app runnable after every step. Commit after each step that works.

1. Repo skeleton, environment config, README stub with run steps
2. Models, database connection, seed script
3. Messy CSV, cleaner, import endpoint, cleaning report
4. Jobs and candidates CRUD, stage movement, plain React pages
5. LLM wrapper and a thin end-to-end agent with one read tool answering one question
6. Remaining read tools and document upload with keyword search and sources
7. "I don't know" path enforced in code
8. Pending actions, confirm and reject endpoints, role checks, chat UI for proposals
9. Tests for the core rules
10. README finish, final cleanup, public repo

Reason for the thin agent in step five: tool calling is the most likely source of late surprises, so it should be proven early.

## Tests

Test the rules, not everything. At minimum:

- A proposed change does not alter data until confirmed
- A viewer is denied on confirm, and data stays unchanged
- The CSV cleaner handles each deliberate problem class
- The chat endpoint returns the "I don't know" response when retrieval finds nothing
- Answers that use data include sources

## Git practice

- Commit small and often, one logical change per commit
- Clear messages in plain language, for example `Add csv cleaner with notice period normalization`
- Never commit `.env`, API keys, or `node_modules`. Provide `.env.example`.

## README requirements

The README is part of the submission. It must include:

- What the app does, in a few sentences
- Run steps that work from a fresh clone (install, environment variables, seed, start server and client)
- How to try the three features, including a sample question for the chatbot
- Design decisions in plain words, including why keyword search was chosen over a vector database and why confirmation is enforced on the server
- Known limits and what would come next

## Working style for the agent

- Explain what you are about to do and why, in plain language, before large changes.
- Prefer simple, readable code over clever code. The owner must be able to explain every line.
- Do not generate large amounts of code in one pass. Build in the order above and check that each step runs.
- Do not add features that are not in this file. If something seems useful, mention it and wait.
- When a decision has trade-offs, state them briefly and pick the simpler option unless told otherwise.
- Keep UI plain and functional. Styling is not part of the evaluation.

## Out of scope

Vector databases, streaming responses, real login and sessions, complex styling, and deployment. Deployment is only worth attempting if every item above is finished and stable.
