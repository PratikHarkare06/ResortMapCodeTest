'use strict';

const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

// ---------------------------------------------------------------------------
// Map / bookings parsing
// ---------------------------------------------------------------------------

function parseMap(mapPath) {
  const content = fs.readFileSync(mapPath, 'utf8');
  return content
    .split('\n')
    .filter((l) => l.length > 0)
    .map((line) => line.split(''));
}

function parseGuests(bookingsPath) {
  return JSON.parse(fs.readFileSync(bookingsPath, 'utf8'));
}

// ---------------------------------------------------------------------------
// App factory – used directly by tests and by the entry-point below
// ---------------------------------------------------------------------------

function createApp(mapPath, bookingsPath) {
  const mapGrid = parseMap(mapPath);
  const guests = parseGuests(bookingsPath);

  // Build in-memory cabana state keyed by "row_col"
  const cabanaState = {};
  for (let row = 0; row < mapGrid.length; row++) {
    for (let col = 0; col < mapGrid[row].length; col++) {
      if (mapGrid[row][col] === 'W') {
        const id = `${row}_${col}`;
        cabanaState[id] = { id, row, col, booked: false, bookedBy: null };
      }
    }
  }

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));
  // Serve asset images directly under /assets
  app.use('/assets', express.static(path.join(__dirname, 'assets')));

  // GET /api/map ─ full tile grid + live cabana status
  app.get('/api/map', (_req, res) => {
    const tiles = mapGrid.map((row, ri) =>
      row.map((cell, ci) => {
        const tile = { type: cell, row: ri, col: ci };
        if (cell === 'W') {
          const c = cabanaState[`${ri}_${ci}`];
          tile.cabanaId = c.id;
          tile.booked = c.booked;
          tile.bookedBy = c.bookedBy;
        }
        return tile;
      })
    );
    res.json({ rows: mapGrid.length, cols: mapGrid[0].length, tiles });
  });

  // POST /api/book ─ validate guest and book a cabana
  app.post('/api/book', (req, res) => {
    const { cabanaId, room, guestName } = req.body || {};

    if (!cabanaId || !room || !guestName) {
      return res.status(400).json({ error: 'cabanaId, room and guestName are required' });
    }
    if (!cabanaState[cabanaId]) {
      return res.status(400).json({ error: 'Invalid cabana ID' });
    }
    if (cabanaState[cabanaId].booked) {
      return res.status(409).json({ error: 'This cabana is already booked' });
    }

    const guest = guests.find(
      (g) =>
        g.room === String(room) &&
        g.guestName.toLowerCase() === String(guestName).trim().toLowerCase()
    );
    if (!guest) {
      return res.status(401).json({ error: 'Room number and guest name do not match our records' });
    }

    cabanaState[cabanaId].booked = true;
    cabanaState[cabanaId].bookedBy = { room: guest.room, guestName: guest.guestName };

    res.json({
      success: true,
      cabanaId,
      message: `Cabana booked successfully for ${guest.guestName} (Room ${guest.room})`,
    });
  });

  // GET /api/cabanas ─ current state of all cabanas
  app.get('/api/cabanas', (_req, res) => {
    res.json(Object.values(cabanaState));
  });

  return { app, cabanaState, guests, mapGrid };
}

// ---------------------------------------------------------------------------
// Entry-point
// ---------------------------------------------------------------------------

if (require.main === module) {
  const minimist = require('minimist');
  const args = minimist(process.argv.slice(2), {
    default: {
      map: path.join(process.cwd(), 'map.ascii'),
      bookings: path.join(process.cwd(), 'bookings.json'),
      port: 3000,
    },
    alias: { m: 'map', b: 'bookings', p: 'port' },
  });

  const { app } = createApp(args.map, args.bookings);
  const port = Number(args.port);
  app.listen(port, () => {
    console.log(`\n🏖️  Azure Palms Resort Map`);
    console.log(`   → http://localhost:${port}\n`);
  });
}

module.exports = { createApp, parseMap, parseGuests };
