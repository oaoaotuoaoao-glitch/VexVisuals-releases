/* ============================================================
   map.js — карта de_mirage (по мотивам)
   Сетка 64x48. Зоны собираются из прямоугольников, стены
   генерируются автоматически по границам пола.
   ============================================================ */
(function (global) {
  'use strict';

  const W = 64, H = 48;

  // Зоны: [x1,y1,x2,y2] включительно, стены и подпись
  const ZONES = [
    { id: 'tspawn',  name: 'T Spawn',      rect: [46, 36, 61, 45], wall: 'sandDark',   accent: 'graffitiVex' },
    { id: 'tramp',   name: 'A Ramp',       rect: [30, 40, 46, 44], wall: 'sand',       accent: 'graffitiVex' },
    { id: 'amain',   name: 'A Main',       rect: [20, 41, 32, 43], wall: 'sand',       accent: null },
    { id: 'stairs',  name: 'Palace Stairs',rect: [25, 37, 30, 42], wall: 'plasterWarm',accent: null },
    { id: 'palace',  name: 'Palace',       rect: [16, 34, 26, 40], wall: 'plasterWarm',accent: 'window' },
    { id: 'asite',   name: 'A Site',       rect: [6, 28, 22, 40],  wall: 'plaster',    accent: 'graffitiA' },
    { id: 'aramp',   name: 'A Ramp (CT)',  rect: [2, 18, 8, 30],   wall: 'sandDark',   accent: null },
    { id: 'ctspawn', name: 'CT Spawn',     rect: [2, 6, 14, 18],   wall: 'tiles',      accent: 'door' },
    { id: 'ctmid',   name: 'CT Mid',       rect: [14, 8, 30, 12],  wall: 'plaster',    accent: null },
    { id: 'short',   name: 'A Short',      rect: [18, 20, 28, 29], wall: 'sand',       accent: 'window' },
    { id: 'conn',    name: 'Connector',    rect: [28, 24, 31, 28], wall: 'sand',       accent: 'door' },
    { id: 'mid',     name: 'Mid',          rect: [30, 10, 36, 36], wall: 'sand',       accent: 'graffitiMid' },
    { id: 'topmid',  name: 'Top Mid',      rect: [30, 6, 44, 12],  wall: 'plasterWarm',accent: 'window' },
    { id: 'window',  name: 'Window Room',  rect: [44, 4, 52, 12],  wall: 'window',     accent: 'window' },
    { id: 'bapts',   name: 'B Apartments', rect: [52, 10, 60, 22], wall: 'plaster',    accent: 'door' },
    { id: 'market',  name: 'Market',       rect: [37, 12, 44, 22], wall: 'plasterWarm',accent: 'door' },
    { id: 'bsite',   name: 'B Site',       rect: [42, 20, 56, 32], wall: 'plaster',    accent: 'graffitiB' },
    { id: 'under',   name: 'Underpass',    rect: [36, 30, 46, 36], wall: 'sandDark',   accent: null },
    { id: 'uplink',  name: 'Underpass',    rect: [44, 34, 48, 38], wall: 'sandDark',   accent: null },
  ];

  // Ящики / укрытия: [x1,y1,x2,y2, texName]
  const PROPS = [
    [16, 30, 18, 31, 'crate'],   // Triple stack
    [9, 33, 12, 36, 'crate'],    // Ticket booth
    [13, 28, 14, 29, 'crate'],
    [19, 37, 20, 38, 'crate'],
    [20, 36, 21, 36, 'metal'],   // Palace pillar
    [46, 24, 50, 27, 'metal'],   // Van (B site)
    [52, 26, 54, 28, 'crate'],
    [43, 22, 44, 23, 'crate'],
    [38, 16, 40, 18, 'crate'],   // Market
    [50, 40, 52, 42, 'crate'],   // T spawn
    [4, 14, 6, 16, 'crate'],     // CT spawn
    [31, 17, 32, 18, 'crate'],   // Mid cover
    [34, 31, 35, 32, 'crate'],
    [40, 33, 41, 34, 'crate'],
    [55, 14, 56, 16, 'crate'],   // Apts
    [23, 22, 24, 24, 'crate'],   // Short
  ];

  const Map2 = {
    W, H,
    grid: null,       // 0 = пол, >0 = id текстуры стены
    zoneGrid: null,   // индекс зоны для клеток пола (-1 = нет)
    zones: ZONES,
    sites: [
      { id: 'A', x: 14.5, y: 34.5, label: 'A' },
      { id: 'B', x: 49.5, y: 26.5, label: 'B' },
    ],
    playerSpawn: { x: 58.5, y: 43.0, dir: Math.PI },       // T Spawn, взгляд на запад вдоль A Ramp
    enemySpawns: [
      { x: 7.5, y: 11.5 }, { x: 11.5, y: 9.5 }, { x: 5.5, y: 22.5 },
      { x: 12.5, y: 32.5 }, { x: 19.5, y: 33.5 }, { x: 21.5, y: 25.5 },
      { x: 33.5, y: 14.5 }, { x: 33.5, y: 27.5 }, { x: 40.5, y: 9.5 },
      { x: 48.5, y: 8.5 }, { x: 55.5, y: 13.5 }, { x: 57.5, y: 19.5 },
      { x: 45.5, y: 22.5 }, { x: 51.5, y: 29.5 }, { x: 40.5, y: 17.5 },
      { x: 40.5, y: 33.5 }, { x: 26.5, y: 10.5 }, { x: 18.5, y: 22.5 },
    ],
  };

  function idx(x, y) { return y * W + x; }

  function carve(rect, zoneIndex) {
    const [x1, y1, x2, y2] = rect;
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        Map2.grid[idx(x, y)] = 0;
        Map2.zoneGrid[idx(x, y)] = zoneIndex;
      }
    }
  }

  Map2.build = function () {
    const T = global.Tex;
    T.build();

    Map2.grid = new Uint8Array(W * H).fill(T.idOf('sand'));
    Map2.zoneGrid = new Int8Array(W * H).fill(-1);

    // 1) вырезаем зоны
    ZONES.forEach((z, i) => carve(z.rect, i));

    // 2) двери в середине (Mid Doors) — стена поперёк mid с проходом
    for (let x = 30; x <= 36; x++) {
      if (x === 32 || x === 33) continue; // проход
      Map2.grid[idx(x, 23)] = T.idOf('door');
      Map2.zoneGrid[idx(x, 23)] = -1;
    }
    // косяк двери
    Map2.grid[idx(31, 23)] = T.idOf('door');
    Map2.grid[idx(34, 23)] = T.idOf('door');

    // 3) стены получают текстуру ближайшей зоны
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = idx(x, y);
        if (Map2.grid[i] === 0) continue;
        if (Map2.grid[i] === T.idOf('door')) continue;
        let zoneI = -1;
        for (const d of dirs) {
          const nx = x + d[0], ny = y + d[1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const ni = idx(nx, ny);
          if (Map2.grid[ni] === 0 && Map2.zoneGrid[ni] >= 0) { zoneI = Map2.zoneGrid[ni]; break; }
        }
        if (zoneI < 0) { Map2.grid[i] = T.idOf('sandDark'); continue; }
        const z = ZONES[zoneI];
        let texName = z.wall;
        if (z.accent && Math.random() < 0.10) texName = z.accent;
        Map2.grid[i] = T.idOf(texName);
      }
    }

    // 4) укрытия
    for (const p of PROPS) {
      const [x1, y1, x2, y2, tex] = p;
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
          Map2.grid[idx(x, y)] = T.idOf(tex);
          Map2.zoneGrid[idx(x, y)] = -1;
        }
      }
    }

    // 5) внешняя граница
    for (let x = 0; x < W; x++) { Map2.grid[idx(x, 0)] = T.idOf('sandDark'); Map2.grid[idx(x, H - 1)] = T.idOf('sandDark'); }
    for (let y = 0; y < H; y++) { Map2.grid[idx(0, y)] = T.idOf('sandDark'); Map2.grid[idx(W - 1, y)] = T.idOf('sandDark'); }

    // 6) валидируем точки спавна — сдвигаем на ближайший свободный тайл
    Map2.playerSpawn = fixSpawn(Map2.playerSpawn);
    Map2.enemySpawns = Map2.enemySpawns.map(fixSpawn).filter(Boolean);

    return Map2;
  };

  function fixSpawn(p) {
    if (!Map2.isSolid(p.x, p.y)) return p;
    for (let r = 1; r < 8; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = p.x + dx, ny = p.y + dy;
          if (nx > 1 && ny > 1 && nx < W - 1 && ny < H - 1 && !Map2.isSolid(nx, ny)) {
            return { x: nx, y: ny, dir: p.dir };
          }
        }
      }
    }
    return p;
  }

  Map2.at = function (x, y) {
    const xi = x | 0, yi = y | 0;
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 1;
    return Map2.grid[yi * W + xi];
  };

  Map2.isSolid = function (x, y) { return Map2.at(x, y) !== 0; };

  Map2.zoneNameAt = function (x, y) {
    const xi = x | 0, yi = y | 0;
    if (xi < 0 || yi < 0 || xi >= W || yi >= H) return '';
    const z = Map2.zoneGrid[yi * W + xi];
    return z >= 0 ? ZONES[z].name : '';
  };

  // Проверка прямой видимости между двумя точками (DDA по клеткам)
  Map2.lineOfSight = function (x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const steps = Math.ceil(Math.hypot(dx, dy) * 4);
    if (steps === 0) return true;
    const sx = dx / steps, sy = dy / steps;
    let x = x1, y = y1;
    for (let i = 0; i < steps; i++) {
      x += sx; y += sy;
      if (Map2.isSolid(x, y)) return false;
    }
    return true;
  };

  // Поиск пути: BFS по сетке, возвращает следующий шаг к цели
  const bfsQueue = new Int32Array(W * H);
  const bfsPrev = new Int32Array(W * H);
  Map2.findStep = function (fromX, fromY, toX, toY, maxNodes) {
    const start = ((fromY | 0) * W) + (fromX | 0);
    const goal = ((toY | 0) * W) + (toX | 0);
    if (start === goal) return { x: toX, y: toY };
    bfsPrev.fill(-1);
    let head = 0, tail = 0;
    bfsQueue[tail++] = start;
    bfsPrev[start] = start;
    const limit = maxNodes || 1400;
    let count = 0;
    const neigh = [1, -1, W, -W];
    while (head < tail && count < limit) {
      const cur = bfsQueue[head++];
      count++;
      if (cur === goal) break;
      const cx = cur % W, cy = (cur / W) | 0;
      for (let k = 0; k < 4; k++) {
        const n = cur + neigh[k];
        const nx = n % W, ny = (n / W) | 0;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
        if (bfsPrev[n] !== -1) continue;
        if (Map2.grid[n] !== 0) continue;
        bfsPrev[n] = cur;
        bfsQueue[tail++] = n;
      }
    }
    if (bfsPrev[goal] === -1) return null;
    // разматываем путь назад до первого шага
    let cur = goal;
    while (bfsPrev[cur] !== start && bfsPrev[cur] !== -1 && bfsPrev[cur] !== cur) cur = bfsPrev[cur];
    return { x: (cur % W) + 0.5, y: ((cur / W) | 0) + 0.5 };
  };

  Map2.randomSpawnAwayFrom = function (px, py, minDist) {
    const cands = Map2.enemySpawns.filter(s => U.dist(s.x, s.y, px, py) > (minDist || 12));
    const list = cands.length ? cands : Map2.enemySpawns;
    return U.pick(list);
  };

  global.GameMap = Map2;
})(window);
