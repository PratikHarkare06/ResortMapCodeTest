# Azure Palms Resort — Cabana Booking

An interactive poolside cabana booking webapp for luxury resorts. Guests browse a tile-based resort map, see real-time cabana availability, and book in a single step.

![Resort Map Screenshot](screenshot.png)

---

## Quick Start

```bash
npm install
./run.sh
# → http://localhost:3000
```

### Custom map / bookings files

```bash
./run.sh --map /path/to/map.ascii --bookings /path/to/bookings.json
./run.sh --map /path/to/map.ascii --bookings /path/to/bookings.json --port 8080
```

`run.sh` accepts `--map`, `--bookings`, and `--port` (default `3000`).

---

## Running Tests

```bash
npm test
```

Runs two suites in parallel via Jest:

| Suite | Environment | What it covers |
|-------|-------------|----------------|
| `tests/api.test.js` | Node + Supertest | Map shape, booking lifecycle, validation, conflict handling, map-state sync |
| `tests/frontend.test.js` | jsdom | Path-tile direction logic, DOM rendering, modal visibility, toast, form validation |

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Backend | Node.js 18+ · Express 4 · minimist |
| Frontend | Vanilla HTML/CSS/JS (no build step) |
| Tests | Jest 29 · Supertest · jsdom |

---

## REST API

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/map` | Full tile grid with live cabana status |
| `POST` | `/api/book` | Book a cabana (`cabanaId`, `room`, `guestName`) |
| `GET` | `/api/cabanas` | Array of all cabana states |

### POST /api/book — request body

```json
{ "cabanaId": "11_3", "room": "101", "guestName": "Alice Smith" }
```

### Response codes

| Code | Meaning |
|------|---------|
| 200 | Booked successfully |
| 400 | Missing fields or invalid cabana |
| 401 | Room/name do not match records |
| 409 | Cabana already booked |

---

## Map Legend

| Character | Tile |
|-----------|------|
| `W` | Cabana (bookable) |
| `p` | Pool |
| `#` | Path |
| `c` | Chalet |
| `.` | Empty space |

---

## Design Decisions & Trade-offs

**Backend factory pattern** — `createApp(mapPath, bookingsPath)` returns a fresh Express app and in-memory state. This keeps tests fully isolated (no shared singleton) and avoids port conflicts.

**In-memory cabana state** — A plain `{ [id]: { booked, bookedBy } }` object keyed by `row_col`. Zero dependencies, instant reads/writes, resets on restart — exactly what the spec asks for.

**Optimistic UI update** — After a successful `POST /api/book`, the frontend mutates its local copy of the map data and re-renders only the affected tile. No full reload needed; a page refresh will re-fetch fresh state from the API.

**Path tile orientation** — The `pathAsset()` function checks the four cardinal neighbours of each `#` tile and maps the connection pattern (straight / corner / T-split / crossing / dead-end) to the correct PNG asset + a CSS `rotate()`. No extra tiles or spritesheet needed.

**No build step** — The frontend is plain HTML + CSS + ES2020 JS. This eliminates toolchain complexity and means the server just needs `express.static`.

**No auth** — As specified; room number + guest name is treated as sufficient identity.

**No persistent storage** — In-memory state is cleared on restart, per the spec.
