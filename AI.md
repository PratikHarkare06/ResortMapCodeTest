# AI Workflow — Resort Map Code Test

## Tools Used

- **Antigravity (Claude Sonnet 4.6 Thinking)** — primary coding agent, used for all file generation, design decisions, and iteration.

---

## Workflow

### Step 1 – Understanding the brief (1 prompt)
I opened the README and described the task to the AI: build a full-stack resort map cabana booking app in JS/Node with a RESTful API, tile-based map, in-memory booking state, and automated tests.

**Key prompt:**
> "Read the README, map.ascii, bookings.json and assets. Build the complete project: Express REST API backend, vanilla JS/CSS frontend rendering the ASCII map as tiles using the provided PNG assets, and a Jest test suite. Single run.sh entrypoint accepting --map and --bookings flags."

### Step 2 – Backend design (agent-driven)
The agent chose Express + minimist and structured the server around a `createApp(mapPath, bookingsPath)` factory so tests can create isolated app instances without port conflicts. The in-memory `cabanaState` object (keyed `row_col`) was the agent's suggestion — simple, zero-dependency, perfectly suited to the no-persistence requirement.

### Step 3 – Frontend design (agent-driven)
The agent designed a luxury dark-mode UI (Cormorant Garamond + Inter, gold accent palette, glassmorphism modal). Path tile orientation was handled by a `pathAsset()` function that checks the 4 cardinal neighbours and maps the connection pattern to the correct PNG asset + CSS rotation.

### Step 4 – Tests (agent-driven)
Two test suites were generated:
- `api.test.js` (node env, supertest) — 11 tests covering map shape, booking lifecycle, validation, conflicts, and map-state sync.
- `frontend.test.js` (jsdom env) — 15 tests covering `pathAsset` logic, DOM tile rendering, modal visibility, toast, and form validation.

### Step 5 – Iteration
Minor fixes applied in a second pass:
- Fixture map dimensions corrected (consistent column count).
- `run.sh` updated to use `realpath` for path resolution.
- `module.exports` guard (`require.main === module`) added to prevent the server binding a port during tests.

---

## Total prompts to working state: ~5

The agent handled all file creation autonomously. Human oversight was limited to reviewing outputs and issuing "Continue" prompts. No manual code edits were needed.

---

## What I kept simple / trade-offs

- **No auth** — as specified; room+name pair acts as identity.
- **In-memory state** — resets on server restart, as required.
- **No WebSockets** — map updates are local (optimistic UI update after successful POST); a refresh fetches latest state from the API.
- **Vanilla JS frontend** — zero build step, instant load, matches the "keep it simple" guidance.
- **No TypeScript** — adds complexity without benefit at this scale.
