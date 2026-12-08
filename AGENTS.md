# AGENTS.md — Looker AI Architecture & Safety Rules

This document describes how **Looker AI** (the agentic assistant in JobCRM) is structured and how its safety guarantees are enforced in code.

## Agent Loop (`server/src/services/agent/agentLoop.js`)

1. **Greeting fast-path:** Simple greetings (`hi`, `hello`, `hey`, `thanks`) return a friendly Looker AI welcome without unnecessary tool calls.
2. **Tool-calling loop (up to 5 steps):** Sends the user question and JSON tool schemas to `llm.js` (`chatCompletion` over built-in `fetch` with a 25s `AbortController` timeout).
3. **Code-enforced fallback:** If the model finishes without calling any tool, or if all tool calls return `hasData: false`, the server overrides the output with a fixed fallback message and `sources: []` instead of letting the model improvise.
4. **Source deduplication & verification:** Every tool returns structured `sources` (`file`, `document` + `chunk`, `job`, `candidate`). These are collected in code—never trusted from model prose.

## Available Tools (`server/src/services/agent/tools.js`)

### Read Tools
- `search_candidates` — filters by `stage`, `jobId`, `skill`, `role`, or `maxNoticeDays`; re-ranks matches by role/skill relevance, active stage, and notice period; returns top 10 candidates plus CSV `file` and `candidate` sources.
- `get_candidate` — fetches a single candidate by validated ObjectId.
- `list_jobs` — lists `open` or `closed` jobs.
- `search_policy_document` — chunks uploaded `.txt` files (`documentSearch.js`) and scores chunks by keyword overlap, returning `{ type: 'document', name, chunk }` sources.

### Write-Related Tool (Human-in-the-Loop)
- `propose_stage_change` — validates `candidateId` and `newStage`, **never modifies `Candidate`**, and creates a `PendingAction` (`status: 'pending'`) returned to the UI.

## Server-Enforced Permissions (`server/src/middleware/role.js`)

- Every request carries `x-user-role` (`Recruiter` or `Viewer`, defaulting to `Viewer`).
- `POST /api/actions/:id/confirm` and `POST /api/actions/:id/reject` run `requireRecruiter` on the server at confirmation time. A `Viewer` receives `403 Permission denied` and database records remain untouched.
