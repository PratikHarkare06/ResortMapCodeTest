'use strict';

const path = require('path');
const request = require('supertest');
const { createApp } = require('../server');

const FIXTURES = {
  map: path.join(__dirname, 'fixtures', 'map.ascii'),
  bookings: path.join(__dirname, 'fixtures', 'bookings.json'),
};

let app, cabanaState;

beforeEach(() => {
  const result = createApp(FIXTURES.map, FIXTURES.bookings);
  app = result.app;
  cabanaState = result.cabanaState;
});

// ── GET /api/map ──────────────────────────────────────────────────────────────
describe('GET /api/map', () => {
  test('returns 200 with correct shape', async () => {
    const res = await request(app).get('/api/map');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('rows');
    expect(res.body).toHaveProperty('cols');
    expect(res.body).toHaveProperty('tiles');
    expect(Array.isArray(res.body.tiles)).toBe(true);
  });

  test('rows and cols match fixture dimensions', async () => {
    const res = await request(app).get('/api/map');
    // fixture map is 5 rows × 6 cols
    expect(res.body.rows).toBe(5);
    expect(res.body.cols).toBe(6);
  });

  test('cabana tiles include cabanaId, booked, bookedBy', async () => {
    const res = await request(app).get('/api/map');
    const allTiles = res.body.tiles.flat();
    const cabanas = allTiles.filter((t) => t.type === 'W');
    expect(cabanas.length).toBeGreaterThan(0);
    cabanas.forEach((c) => {
      expect(c).toHaveProperty('cabanaId');
      expect(c).toHaveProperty('booked', false);
      expect(c).toHaveProperty('bookedBy', null);
    });
  });

  test('non-cabana tiles do not have cabanaId', async () => {
    const res = await request(app).get('/api/map');
    const allTiles = res.body.tiles.flat();
    const nonCabana = allTiles.filter((t) => t.type !== 'W');
    nonCabana.forEach((t) => {
      expect(t.cabanaId).toBeUndefined();
    });
  });

  test('map reflects a cabana booked in-memory', async () => {
    // Manually book first cabana
    const id = Object.keys(cabanaState)[0];
    cabanaState[id].booked = true;
    cabanaState[id].bookedBy = { room: '101', guestName: 'Alice Smith' };

    const res = await request(app).get('/api/map');
    const allTiles = res.body.tiles.flat();
    const booked = allTiles.find((t) => t.cabanaId === id);
    expect(booked.booked).toBe(true);
    expect(booked.bookedBy.room).toBe('101');
  });
});

// ── GET /api/cabanas ──────────────────────────────────────────────────────────
describe('GET /api/cabanas', () => {
  test('returns array of cabana objects', async () => {
    const res = await request(app).get('/api/cabanas');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    res.body.forEach((c) => {
      expect(c).toHaveProperty('id');
      expect(c).toHaveProperty('booked');
    });
  });
});

// ── POST /api/book ────────────────────────────────────────────────────────────
describe('POST /api/book', () => {
  function firstCabanaId() {
    return Object.keys(cabanaState)[0];
  }

  test('books with valid guest and returns success', async () => {
    const id = firstCabanaId();
    const res = await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '101', guestName: 'Alice Smith' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.cabanaId).toBe(id);
    expect(res.body.message).toContain('Alice Smith');
  });

  test('marks cabana as booked after successful booking', async () => {
    const id = firstCabanaId();
    await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '101', guestName: 'Alice Smith' });
    expect(cabanaState[id].booked).toBe(true);
    expect(cabanaState[id].bookedBy.guestName).toBe('Alice Smith');
  });

  test('returns 401 for wrong guest name', async () => {
    const id = firstCabanaId();
    const res = await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '101', guestName: 'Wrong Name' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error');
  });

  test('returns 401 for wrong room number', async () => {
    const id = firstCabanaId();
    const res = await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '999', guestName: 'Alice Smith' });
    expect(res.status).toBe(401);
  });

  test('guest name match is case-insensitive', async () => {
    const id = firstCabanaId();
    const res = await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '101', guestName: 'alice smith' });
    expect(res.status).toBe(200);
  });

  test('returns 409 when cabana already booked', async () => {
    const id = firstCabanaId();
    await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '101', guestName: 'Alice Smith' });
    const res = await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '102', guestName: 'Bob Jones' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already booked/i);
  });

  test('returns 400 for unknown cabana ID', async () => {
    const res = await request(app)
      .post('/api/book')
      .send({ cabanaId: 'invalid_id', room: '101', guestName: 'Alice Smith' });
    expect(res.status).toBe(400);
  });

  test('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/api/book').send({ cabanaId: firstCabanaId() });
    expect(res.status).toBe(400);
  });

  test('multiple different cabanas can be booked independently', async () => {
    const ids = Object.keys(cabanaState);
    expect(ids.length).toBeGreaterThanOrEqual(2);

    const r1 = await request(app)
      .post('/api/book')
      .send({ cabanaId: ids[0], room: '101', guestName: 'Alice Smith' });
    const r2 = await request(app)
      .post('/api/book')
      .send({ cabanaId: ids[1], room: '102', guestName: 'Bob Jones' });

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(cabanaState[ids[0]].booked).toBe(true);
    expect(cabanaState[ids[1]].booked).toBe(true);
  });

  test('GET /api/map shows updated booked status after booking', async () => {
    const id = firstCabanaId();
    await request(app)
      .post('/api/book')
      .send({ cabanaId: id, room: '101', guestName: 'Alice Smith' });

    const mapRes = await request(app).get('/api/map');
    const allTiles = mapRes.body.tiles.flat();
    const tile = allTiles.find((t) => t.cabanaId === id);
    expect(tile.booked).toBe(true);
    expect(tile.bookedBy.guestName).toBe('Alice Smith');
  });
});
