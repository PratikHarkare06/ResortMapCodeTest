/* ─────────────────────────────────────────────────────────────────────────────
   app.js – Resort Map Frontend
   ───────────────────────────────────────────────────────────────────────────── */

const API = '';          // same-origin; set to 'http://localhost:3000' if needed
let mapData = null;      // cached /api/map response
let activeCabana = null; // { cabanaId, row, col }

// ── Boot ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  loadMap();
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('booking-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
});

// ── Load & render map ─────────────────────────────────────────────────────────
async function loadMap() {
  const statusEl = document.getElementById('map-status');
  try {
    const res = await fetch(`${API}/api/map`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    mapData = await res.json();
    statusEl.style.display = 'none';
    renderMap(mapData);
  } catch (err) {
    statusEl.textContent = `Failed to load map: ${err.message}`;
    statusEl.style.color = '#f08080';
  }
}

function renderMap(data) {
  const container = document.getElementById('resort-map');
  container.innerHTML = '';
  container.style.gridTemplateColumns = `repeat(${data.cols}, var(--tile))`;
  container.style.gridTemplateRows    = `repeat(${data.rows}, var(--tile))`;

  data.tiles.forEach((row) => {
    row.forEach((tile) => {
      container.appendChild(buildTile(tile, data.tiles));
    });
  });
}

function buildTile(tile, grid) {
  const el = document.createElement('div');
  el.dataset.row = tile.row;
  el.dataset.col = tile.col;

  switch (tile.type) {
    case '.':
      el.className = 'tile tile-empty';
      break;

    case '#': {
      el.className = 'tile tile-path';
      const { src, rotation } = pathAsset(tile.row, tile.col, grid);
      el.appendChild(makeImg(src, 'path', rotation));
      break;
    }

    case 'p':
      el.className = 'tile tile-pool';
      el.appendChild(makeImg('assets/pool.png', 'pool'));
      break;

    case 'c':
      el.className = 'tile tile-chalet';
      el.appendChild(makeImg('assets/houseChimney.png', 'chalet'));
      break;

    case 'W':
      if (tile.booked) {
        el.className = 'tile tile-cabana-booked';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', `Cabana ${tile.cabanaId} – booked`);
        el.appendChild(makeImg('assets/cabana.png', 'cabana'));
        const badge = document.createElement('span');
        badge.className = 'booked-badge';
        badge.textContent = 'BOOKED';
        el.appendChild(badge);
      } else {
        el.className = 'tile tile-cabana';
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-label', `Cabana ${tile.cabanaId} – available`);
        el.appendChild(makeImg('assets/cabana.png', 'cabana'));
      }
      el.addEventListener('click', () => onCabanaClick(tile));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') onCabanaClick(tile); });
      break;

    default:
      el.className = 'tile tile-empty';
  }
  return el;
}

function makeImg(src, alt, rotation = 0) {
  const img = document.createElement('img');
  img.src = src;
  img.alt = alt;
  if (rotation) img.style.transform = `rotate(${rotation}deg)`;
  return img;
}

// ── Path direction logic ───────────────────────────────────────────────────────
function pathAsset(row, col, grid) {
  const isPath = (r, c) => r >= 0 && r < grid.length && c >= 0 && c < grid[0].length && grid[r][c].type === '#';
  const N = isPath(row - 1, col);
  const S = isPath(row + 1, col);
  const E = isPath(row, col + 1);
  const W = isPath(row, col - 1);
  const count = [N, S, E, W].filter(Boolean).length;

  if (count >= 4) return { src: 'assets/arrowCrossing.png',    rotation: 0   };
  if (count === 3) {
    if (!N) return { src: 'assets/arrowSplit.png', rotation: 0   };  // S E W
    if (!S) return { src: 'assets/arrowSplit.png', rotation: 180 };  // N E W
    if (!E) return { src: 'assets/arrowSplit.png', rotation: 270 };  // N S W
              return { src: 'assets/arrowSplit.png', rotation: 90  };  // N S E
  }
  if (count === 2) {
    if (N && S) return { src: 'assets/arrowStraight.png',     rotation: 90  };
    if (E && W) return { src: 'assets/arrowStraight.png',     rotation: 0   };
    if (S && E) return { src: 'assets/arrowCornerSquare.png', rotation: 0   };
    if (S && W) return { src: 'assets/arrowCornerSquare.png', rotation: 90  };
    if (N && W) return { src: 'assets/arrowCornerSquare.png', rotation: 180 };
    if (N && E) return { src: 'assets/arrowCornerSquare.png', rotation: 270 };
  }
  if (count === 1) {
    if (S) return { src: 'assets/arrowEnd.png', rotation: 0   };
    if (N) return { src: 'assets/arrowEnd.png', rotation: 180 };
    if (E) return { src: 'assets/arrowEnd.png', rotation: 270 };
    if (W) return { src: 'assets/arrowEnd.png', rotation: 90  };
  }
  return { src: 'assets/arrowEnd.png', rotation: 0 };
}

// ── Cabana click ───────────────────────────────────────────────────────────────
function onCabanaClick(tile) {
  activeCabana = tile;
  if (tile.booked) {
    showUnavailableModal(tile);
  } else {
    showBookingModal(tile);
  }
}

// ── Modal helpers ──────────────────────────────────────────────────────────────
function openModal() {
  const modal = document.getElementById('booking-modal');
  modal.hidden = false;
  requestAnimationFrame(() => modal.querySelector('input, button')?.focus());
}

function closeModal() {
  document.getElementById('booking-modal').hidden = true;
  activeCabana = null;
}

function showBookingModal(tile) {
  document.getElementById('modal-content').innerHTML = `
    <p class="modal-title">Book Cabana</p>
    <p class="modal-subtitle">Cabana #${tile.cabanaId.replace('_', '-')} · Poolside</p>
    <form id="booking-form" novalidate>
      <div class="form-group">
        <label for="input-room">Room Number</label>
        <input id="input-room" type="text" placeholder="e.g. 101" autocomplete="off" />
      </div>
      <div class="form-group">
        <label for="input-name">Guest Name</label>
        <input id="input-name" type="text" placeholder="e.g. Alice Smith" autocomplete="off" />
      </div>
      <div id="form-error" class="form-error"></div>
      <button id="btn-book" class="btn-primary" type="submit">Reserve Cabana</button>
    </form>
  `;
  openModal();

  document.getElementById('booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await submitBooking(tile.cabanaId);
  });
}

function showUnavailableModal(tile) {
  const by = tile.bookedBy;
  document.getElementById('modal-content').innerHTML = `
    <div class="unavail-icon">🚫</div>
    <p class="modal-title">Cabana Unavailable</p>
    <p class="unavail-message">This cabana is already booked.</p>
    <p class="unavail-detail">${by ? `Reserved by Room ${by.room}` : 'Please choose another cabana.'}</p>
    <button class="btn-secondary" onclick="closeModal()">Back to Map</button>
  `;
  openModal();
}

function showConfirmModal(message) {
  document.getElementById('modal-content').innerHTML = `
    <div class="confirm-icon">🎉</div>
    <p class="modal-title">All Set!</p>
    <p class="confirm-message">${message}</p>
    <p class="confirm-detail">Your cabana awaits you by the pool.</p>
    <button class="btn-secondary" onclick="closeModal()">Back to Map</button>
  `;
}

// ── Booking submission ─────────────────────────────────────────────────────────
async function submitBooking(cabanaId) {
  const room      = document.getElementById('input-room')?.value.trim();
  const guestName = document.getElementById('input-name')?.value.trim();
  const errorEl   = document.getElementById('form-error');
  const btn       = document.getElementById('btn-book');

  errorEl.classList.remove('visible');

  if (!room || !guestName) {
    errorEl.textContent = 'Please enter both room number and guest name.';
    errorEl.classList.add('visible');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Booking…';

  try {
    const res = await fetch(`${API}/api/book`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cabanaId, room, guestName }),
    });
    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.error || 'Something went wrong.';
      errorEl.classList.add('visible');
      btn.disabled = false;
      btn.textContent = 'Reserve Cabana';
      return;
    }

    // Update local map data so tile re-renders as booked
    updateLocalTile(cabanaId, { room, guestName });
    refreshTile(cabanaId);
    showConfirmModal(data.message);
    showToast('✅ ' + data.message);
  } catch (err) {
    errorEl.textContent = 'Network error – please try again.';
    errorEl.classList.add('visible');
    btn.disabled = false;
    btn.textContent = 'Reserve Cabana';
  }
}

function updateLocalTile(cabanaId, bookedBy) {
  if (!mapData) return;
  mapData.tiles.forEach((row) => {
    row.forEach((tile) => {
      if (tile.cabanaId === cabanaId) {
        tile.booked   = true;
        tile.bookedBy = bookedBy;
      }
    });
  });
}

function refreshTile(cabanaId) {
  const [row, col] = cabanaId.split('_').map(Number);
  const tile = mapData?.tiles[row]?.[col];
  if (!tile) return;
  const container = document.getElementById('resort-map');
  const old = container.querySelector(`[data-row="${row}"][data-col="${col}"]`);
  if (old) old.replaceWith(buildTile(tile, mapData.tiles));
}

// ── Toast ──────────────────────────────────────────────────────────────────────
function showToast(msg, duration = 3500) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), duration);
}

// Expose for inline event handlers and tests
window.closeModal = closeModal;
window.loadMap    = loadMap;
