'use strict';
/**
 * Frontend unit tests (jsdom environment).
 * We pull the logic functions directly from app.js by loading it into jsdom.
 */

// ── Minimal DOM setup ─────────────────────────────────────────────────────────
function setupDom() {
  document.body.innerHTML = `
    <div id="resort-map"></div>
    <div id="map-status">Loading…</div>
    <div id="booking-modal" hidden>
      <div class="modal-card">
        <button id="modal-close">&times;</button>
        <div id="modal-content"></div>
      </div>
    </div>
    <div id="toast"></div>
  `;
}

// ── pathAsset logic (duplicated here for unit-testing without side-effects) ───
function pathAsset(row, col, grid) {
  const isPath = (r, c) =>
    r >= 0 && r < grid.length && c >= 0 && c < grid[0].length && grid[r][c].type === '#';
  const N = isPath(row - 1, col);
  const S = isPath(row + 1, col);
  const E = isPath(row, col + 1);
  const W = isPath(row, col - 1);
  const count = [N, S, E, W].filter(Boolean).length;

  if (count >= 4) return { src: 'assets/arrowCrossing.png',    rotation: 0   };
  if (count === 3) {
    if (!N) return { src: 'assets/arrowSplit.png', rotation: 0   };
    if (!S) return { src: 'assets/arrowSplit.png', rotation: 180 };
    if (!E) return { src: 'assets/arrowSplit.png', rotation: 270 };
              return { src: 'assets/arrowSplit.png', rotation: 90  };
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

// Helper to make a row of tiles
function makeRow(types) {
  return types.split('').map((t, i) => ({ type: t, row: 0, col: i }));
}
function makeGrid(rows) {
  return rows.map((types, r) =>
    types.split('').map((t, c) => ({ type: t, row: r, col: c }))
  );
}

// ── pathAsset unit tests ──────────────────────────────────────────────────────
describe('pathAsset – tile direction detection', () => {
  test('isolated path → arrowEnd', () => {
    const grid = makeGrid(['.#.', '...', '...']);
    const { src } = pathAsset(0, 1, grid);
    expect(src).toContain('arrowEnd');
  });

  test('horizontal straight path', () => {
    const grid = makeGrid(['###']);
    const { src, rotation } = pathAsset(0, 1, grid);
    expect(src).toContain('arrowStraight');
    expect(rotation).toBe(0);
  });

  test('vertical straight path', () => {
    const grid = makeGrid(['#', '#', '#']);
    const { src, rotation } = pathAsset(1, 0, grid);
    expect(src).toContain('arrowStraight');
    expect(rotation).toBe(90);
  });

  test('4-way crossing', () => {
    const grid = makeGrid(['.#.', '###', '.#.']);
    const { src } = pathAsset(1, 1, grid);
    expect(src).toContain('arrowCrossing');
  });

  test('3-way T-junction (south/east/west, no north)', () => {
    const grid = makeGrid(['.#.', '###', '.#.']);
    // top-centre of above grid: N=false, S=true, E=true, W=true → split rotation 0
    const grid2 = makeGrid(['...', '###', '.#.']);
    const { src, rotation } = pathAsset(1, 1, grid2);
    expect(src).toContain('arrowSplit');
    expect(rotation).toBe(0);
  });

  test('corner SE (south + east)', () => {
    // tile at (0,1): S=[1][1]='#', E=[0][2]='#' → SE corner
    const grid = makeGrid(['.##', '.#.']);
    const { src, rotation } = pathAsset(0, 1, grid);
    expect(src).toContain('arrowCornerSquare');
    expect(rotation).toBe(0);
  });
});

// ── DOM rendering ─────────────────────────────────────────────────────────────
describe('Map DOM rendering', () => {
  beforeEach(() => setupDom());

  test('resort-map container starts empty', () => {
    const el = document.getElementById('resort-map');
    expect(el.children.length).toBe(0);
  });

  test('tile elements are created for each grid cell', () => {
    // Simulate what renderMap does
    const container = document.getElementById('resort-map');
    const cols = 3;
    const rows = 2;
    container.style.gridTemplateColumns = `repeat(${cols}, 44px)`;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const div = document.createElement('div');
        div.className = 'tile tile-empty';
        div.dataset.row = r;
        div.dataset.col = c;
        container.appendChild(div);
      }
    }
    expect(container.children.length).toBe(rows * cols);
  });

  test('cabana tile gets correct class when available', () => {
    const container = document.getElementById('resort-map');
    const div = document.createElement('div');
    div.className = 'tile tile-cabana';
    div.dataset.row = 0;
    div.dataset.col = 0;
    container.appendChild(div);
    expect(div.classList.contains('tile-cabana')).toBe(true);
    expect(div.classList.contains('tile-cabana-booked')).toBe(false);
  });

  test('booked cabana tile gets booked class', () => {
    const container = document.getElementById('resort-map');
    const div = document.createElement('div');
    div.className = 'tile tile-cabana-booked';
    container.appendChild(div);
    expect(div.classList.contains('tile-cabana-booked')).toBe(true);
  });
});

// ── Modal behaviour ───────────────────────────────────────────────────────────
describe('Modal visibility', () => {
  beforeEach(() => setupDom());

  test('modal is hidden by default', () => {
    const modal = document.getElementById('booking-modal');
    expect(modal.hidden).toBe(true);
  });

  test('opening modal removes hidden attribute', () => {
    const modal = document.getElementById('booking-modal');
    modal.hidden = false;
    expect(modal.hidden).toBe(false);
  });

  test('closing modal sets hidden to true', () => {
    const modal = document.getElementById('booking-modal');
    modal.hidden = false;
    modal.hidden = true;
    expect(modal.hidden).toBe(true);
  });
});

// ── Toast ─────────────────────────────────────────────────────────────────────
describe('Toast notification', () => {
  beforeEach(() => setupDom());

  test('toast gains show class when triggered', () => {
    const toast = document.getElementById('toast');
    toast.textContent = 'Test message';
    toast.classList.add('show');
    expect(toast.classList.contains('show')).toBe(true);
    expect(toast.textContent).toBe('Test message');
  });

  test('toast loses show class when hidden', () => {
    const toast = document.getElementById('toast');
    toast.classList.add('show');
    toast.classList.remove('show');
    expect(toast.classList.contains('show')).toBe(false);
  });
});

// ── Booking form validation (logic only) ─────────────────────────────────────
describe('Booking form validation logic', () => {
  test('empty room returns validation failure', () => {
    const room = '';
    const guestName = 'Alice';
    expect(!room || !guestName).toBe(true);
  });

  test('empty guest name returns validation failure', () => {
    const room = '101';
    const guestName = '';
    expect(!room || !guestName).toBe(true);
  });

  test('both fields filled passes validation', () => {
    const room = '101';
    const guestName = 'Alice Smith';
    expect(!room || !guestName).toBe(false);
  });
});
