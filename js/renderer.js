/* ============================================================
   renderer.js — рейкастинг-движок (стены, спрайты, небо, пол)
   ============================================================ */
(function (global) {
  'use strict';

  const TS = 64;
  const WALL_H = 2.6;          // высота стен в игровых единицах
  const PERSON_H = 1.85;       // рост бота

  const Renderer = {
    WALL_H, PERSON_H,
    floorData: null,
    frameData: null,
    canvas: null,
    ctx: null,
    W: 0, H: 0,
    zbuf: null,
    quality: 1,
    skyCanvas: null,
    lastCssW: 0, lastCssH: 0,

    init(canvas) {
      Renderer.canvas = canvas;
      Renderer.ctx = canvas.getContext('2d', { alpha: false });
      Renderer.ctx.imageSmoothingEnabled = false;
      Renderer.buildSky();
      Renderer.buildFloorData();
      Renderer.resize();
    },

    setQuality(q) { Renderer.quality = q; Renderer.resize(true); },

    resize(force) {
      const cw = Renderer.canvas.clientWidth || global.innerWidth;
      const ch = Renderer.canvas.clientHeight || global.innerHeight;
      if (!force && cw === Renderer.lastCssW && ch === Renderer.lastCssH) return;
      Renderer.lastCssW = cw; Renderer.lastCssH = ch;

      const scale = [0.5, 0.72, 1.0][Renderer.quality] || 0.72;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const W = Math.max(320, Math.round(cw * scale * (Renderer.quality === 2 ? dpr * 0.75 : 1)));
      const H = Math.max(200, Math.round(ch * scale * (Renderer.quality === 2 ? dpr * 0.75 : 1)));
      Renderer.canvas.width = W;
      Renderer.canvas.height = H;
      Renderer.W = W; Renderer.H = H;
      Renderer.zbuf = new Float32Array(W);
      Renderer.frameData = Renderer.ctx.createImageData(W, H);
      Renderer.ctx.imageSmoothingEnabled = false;
    },

    buildFloorData() {
      const c = global.Tex.floorCanvas;
      const g = c.getContext('2d');
      Renderer.floorData = g.getImageData(0, 0, c.width, c.height).data;
    },

    buildSky() {
      // Панорама неба на 360°, скроллится вместе с поворотом камеры
      const w = 1024, h = 256;
      const c = global.Tex.makeCanvas(w, h);
      const g = c.getContext('2d');
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#2a72b8');
      grd.addColorStop(0.55, '#7cb6de');
      grd.addColorStop(1, '#e8d6ae');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);

      // солнце
      const sunG = g.createRadialGradient(760, 60, 4, 760, 60, 90);
      sunG.addColorStop(0, 'rgba(255,250,210,0.95)');
      sunG.addColorStop(0.3, 'rgba(255,235,160,0.45)');
      sunG.addColorStop(1, 'rgba(255,220,140,0)');
      g.fillStyle = sunG;
      g.fillRect(660, -40, 200, 200);

      // облака
      for (let i = 0; i < 26; i++) {
        const x = Math.random() * w, y = 20 + Math.random() * 90;
        g.fillStyle = 'rgba(255,255,255,' + (0.12 + Math.random() * 0.3) + ')';
        for (let k = 0; k < 5; k++) {
          g.beginPath();
          g.ellipse(x + k * 16 - 32, y + Math.sin(k) * 5, 22 + Math.random() * 20, 9 + Math.random() * 8, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
      // силуэт города
      g.fillStyle = 'rgba(170,140,100,0.85)';
      let x = 0;
      while (x < w) {
        const bw = 20 + Math.random() * 60;
        const bh = 20 + Math.random() * 70;
        g.fillRect(x, h - 30 - bh, bw, bh + 30);
        // окна
        g.fillStyle = 'rgba(120,95,65,0.6)';
        for (let wy = h - 26 - bh; wy < h - 30; wy += 12) {
          for (let wx = x + 5; wx < x + bw - 6; wx += 12) g.fillRect(wx, wy, 5, 6);
        }
        g.fillStyle = 'rgba(170,140,100,0.85)';
        x += bw + Math.random() * 10;
      }
      Renderer.skyCanvas = c;
    },

    /* ---------------- Основной кадр ---------------- */
    render(game) {
      const ctx = Renderer.ctx;
      const W = Renderer.W, H = Renderer.H;
      const p = game.player;
      const M = global.GameMap;
      const zbuf = Renderer.zbuf;

      const fovScale = Math.tan((p.fov * Math.PI / 180) / 2);
      const dirX = Math.cos(p.dir), dirY = Math.sin(p.dir);
      const planeX = -dirY * fovScale, planeY = dirX * fovScale;

      const horizon = Math.round(H / 2 + p.pitch * (H / 400) + p.viewBobY);
      const eyeH = p.eyeH;                 // высота глаз в единицах карты

      /* --- Небо ---
         Панорама 360° с постоянным масштабом: она прокручивается вместе
         с поворотом и наклоном, но никогда не растягивается по вертикали. */
      const sky = Renderer.skyCanvas;
      const skyW = sky.width, skyIH = sky.height;
      const fovRad = p.fov * Math.PI / 180;
      // видимый кусок панорамы = доля от полного оборота
      const srcW = skyW * (fovRad / (Math.PI * 2));
      let sx = (((p.dir - fovRad / 2) / (Math.PI * 2)) * skyW) % skyW;
      if (sx < 0) sx += skyW;

      const skyDrawH = H * 1.35;              // фиксированная высота на экране
      const skyTop = horizon - skyDrawH;      // низ панорамы всегда на линии горизонта

      if (skyTop > 0) {                       // выше панорамы — ровное небо
        ctx.fillStyle = '#2a72b8';
        ctx.fillRect(0, 0, W, Math.ceil(skyTop));
      }
      const firstW = Math.min(srcW, skyW - sx);
      const firstPx = W * (firstW / srcW);
      ctx.drawImage(sky, sx, 0, firstW, skyIH, 0, skyTop, Math.ceil(firstPx), skyDrawH);
      if (firstW < srcW) {                    // хвост панорамы после «шва»
        const restW = srcW - firstW;
        ctx.drawImage(sky, 0, 0, restW, skyIH,
          Math.floor(firstPx), skyTop, Math.ceil(W - firstPx), skyDrawH);
      }

      /* --- Пол --- */
      const floorTop = Math.max(0, horizon + 1);
      if (floorTop < H) {
        if (Renderer.quality === 0 || !Renderer.floorData) {
          const fg = ctx.createLinearGradient(0, floorTop, 0, H);
          fg.addColorStop(0, '#9c8256');
          fg.addColorStop(0.25, '#8d764e');
          fg.addColorStop(1, '#5d4d33');
          ctx.fillStyle = fg;
          ctx.fillRect(0, floorTop, W, H - floorTop);
        } else {
          Renderer.castFloor(p, dirX, dirY, planeX, planeY, horizon, eyeH, floorTop);
        }
      }

      /* --- Стены (DDA) --- */
      const maxFog = 22;
      for (let x = 0; x < W; x++) {
        const cameraX = 2 * x / W - 1;
        const rayX = dirX + planeX * cameraX;
        const rayY = dirY + planeY * cameraX;

        let mapX = p.x | 0, mapY = p.y | 0;
        const deltaX = Math.abs(1 / (rayX || 1e-9));
        const deltaY = Math.abs(1 / (rayY || 1e-9));
        let stepX, stepY, sideDistX, sideDistY;

        if (rayX < 0) { stepX = -1; sideDistX = (p.x - mapX) * deltaX; }
        else { stepX = 1; sideDistX = (mapX + 1 - p.x) * deltaX; }
        if (rayY < 0) { stepY = -1; sideDistY = (p.y - mapY) * deltaY; }
        else { stepY = 1; sideDistY = (mapY + 1 - p.y) * deltaY; }

        let hit = 0, side = 0, tile = 0, guard = 0;
        while (hit === 0 && guard++ < 128) {
          if (sideDistX < sideDistY) { sideDistX += deltaX; mapX += stepX; side = 0; }
          else { sideDistY += deltaY; mapY += stepY; side = 1; }
          if (mapX < 0 || mapY < 0 || mapX >= M.W || mapY >= M.H) { hit = 1; tile = 1; break; }
          tile = M.grid[mapY * M.W + mapX];
          if (tile !== 0) hit = 1;
        }

        const perp = side === 0
          ? (sideDistX - deltaX)
          : (sideDistY - deltaY);
        const dist = Math.max(0.05, perp);
        zbuf[x] = dist;

        const lineH = (H * WALL_H) / dist;
        const drawStart = horizon - (WALL_H - eyeH) * H / dist;

        let wallX = side === 0 ? p.y + dist * rayY : p.x + dist * rayX;
        wallX -= Math.floor(wallX);
        let texX = (wallX * TS) | 0;
        if ((side === 0 && rayX < 0) || (side === 1 && rayY > 0)) texX = TS - texX - 1;
        texX = U.clamp(texX, 0, TS - 1);

        const rec = global.Tex.get(tile);
        const img = side === 1 ? rec.shaded : rec.canvas;
        ctx.drawImage(img, texX, 0, 1, TS, x, drawStart, 1, lineH);

        // туман по дистанции
        if (dist > 3) {
          const a = Math.min(0.72, (dist - 3) / maxFog);
          ctx.globalAlpha = a;
          ctx.fillStyle = '#6b5c42';
          ctx.fillRect(x, drawStart, 1, lineH);
          ctx.globalAlpha = 1;
        }
      }

      /* --- Спрайты --- */
      const sprites = [];
      for (const e of game.enemies) {
        if (e.dead && e.deadTimer > 12) continue;
        sprites.push({ kind: 'enemy', e, d: (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y) });
      }
      for (const pt of game.effects.parts) {
        sprites.push({ kind: 'part', p: pt, d: (pt.x - p.x) * (pt.x - p.x) + (pt.y - p.y) * (pt.y - p.y) });
      }
      sprites.sort((a, b) => b.d - a.d);

      const invDet = 1.0 / (planeX * dirY - dirX * planeY);
      for (const s of sprites) {
        const ox = (s.kind === 'enemy' ? s.e.x : s.p.x) - p.x;
        const oy = (s.kind === 'enemy' ? s.e.y : s.p.y) - p.y;
        const tX = invDet * (dirY * ox - dirX * oy);
        const tY = invDet * (-planeY * ox + planeX * oy);
        if (tY <= 0.12) continue;

        const screenX = Math.round((W / 2) * (1 + tX / tY));
        const lineH = H / tY;   // пикселей на одну игровую единицу на этой дистанции

        if (s.kind === 'enemy') {
          const e = s.e;
          const spriteWorldH = e.dead ? PERSON_H * 0.45 : PERSON_H;
          const spriteH = (H / tY) * spriteWorldH;
          const spriteW = spriteH * (global.EnemyFrames.SW / global.EnemyFrames.SH);
          const bottom = horizon + (H / tY) * eyeH;
          const top = bottom - spriteH;
          const startX = Math.round(screenX - spriteW / 2);
          const endX = Math.round(screenX + spriteW / 2);
          let img = e.sprite();
          if (tY > 4) {
            const lvl = U.clamp(Math.round(Math.min(0.72, (tY - 4) / 22) * 7), 0, 5);
            if (lvl > 0) img = global.EnemyFrames.fogged(img, lvl);
          }

          e._screen = { x1: startX, x2: endX, y1: top, y2: bottom, d: tY };

          // рисуем непрерывными отрезками, где спрайт не закрыт стеной
          let runStart = -1;
          for (let x = Math.max(0, startX); x <= Math.min(W - 1, endX) + 1; x++) {
            const visible = x <= Math.min(W - 1, endX) && tY < zbuf[x];
            if (visible && runStart < 0) runStart = x;
            if ((!visible || x === Math.min(W - 1, endX) + 1) && runStart >= 0) {
              const runEnd = x - 1;
              const u1 = (runStart - startX) / (endX - startX);
              const u2 = (runEnd + 1 - startX) / (endX - startX);
              const sxp = u1 * global.EnemyFrames.SW;
              const swp = Math.max(1, (u2 - u1) * global.EnemyFrames.SW);
              ctx.drawImage(img, sxp, 0, swp, global.EnemyFrames.SH,
                runStart, top, (runEnd - runStart + 1), spriteH);
              runStart = -1;
            }
          }

          // подсветка попадания
          if (e.flinch > 0 && !e.dead) {
            ctx.globalAlpha = U.clamp(e.flinch * 3, 0, 0.5);
            ctx.fillStyle = '#ff3b30';
            ctx.fillRect(Math.max(0, startX), top, Math.min(W, endX) - Math.max(0, startX), spriteH);
            ctx.globalAlpha = 1;
          }
          // полоска здоровья над врагом, если недалеко и видно
          if (!e.dead && tY < 16 && screenX >= 0 && screenX < W && tY < zbuf[U.clamp(screenX, 0, W - 1)]) {
            const bw = U.clamp(spriteW * 0.72, 14, 70), bh = U.clamp(spriteH * 0.022, 2, 5);
            const bx = screenX - bw / 2, by = top - bh * 3;
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            ctx.fillStyle = e.hp > 50 ? '#4bd964' : e.hp > 25 ? '#ffcc00' : '#ff3b30';
            ctx.fillRect(bx, by, bw * U.clamp(e.hp / e.maxHp, 0, 1), bh);
          }
        } else {
          const pt = s.p;
          const size = Math.max(1, (pt.size * lineH) / 60);
          const y = horizon + lineH * (eyeH - pt.z);
          const col = U.clamp(screenX, 0, W - 1);
          if (tY < zbuf[col]) {
            ctx.globalAlpha = U.clamp(pt.life / pt.max, 0, 1);
            ctx.fillStyle = pt.color;
            ctx.fillRect(screenX - size / 2, y - size / 2, size, size);
            ctx.globalAlpha = 1;
          }
        }
      }
    },

    /* ---------------- Текстурный пол ---------------- */
    castFloor(p, dirX, dirY, planeX, planeY, horizon, eyeH, floorTop) {
      const W = Renderer.W, H = Renderer.H;
      const data = Renderer.frameData.data;
      const tex = Renderer.floorData;
      const TW = global.Tex.floorCanvas.width, TH = global.Tex.floorCanvas.height;

      const rayX0 = dirX - planeX, rayY0 = dirY - planeY;
      const rayX1 = dirX + planeX, rayY1 = dirY + planeY;

      // цвет тумана (совпадает со стенами)
      const fogR = 0x6b, fogG = 0x5c, fogB = 0x42;

      for (let y = floorTop; y < H; y++) {
        const rowY = y - horizon;
        if (rowY <= 0) continue;
        const rowDist = (eyeH * H) / rowY;

        const stepX = rowDist * (rayX1 - rayX0) / W;
        const stepY = rowDist * (rayY1 - rayY0) / W;
        let fx = p.x + rowDist * rayX0;
        let fy = p.y + rowDist * rayY0;

        // затемнение вдаль
        let fog = rowDist > 3 ? Math.min(0.72, (rowDist - 3) / 22) : 0;
        const inv = 1 - fog;
        const fr = fogR * fog, fg2 = fogG * fog, fb = fogB * fog;

        let idx = (y * W) << 2;
        for (let x = 0; x < W; x++) {
          const tx = ((fx * TW) | 0) & (TW - 1);
          const ty = ((fy * TH) | 0) & (TH - 1);
          const ti = ((ty * TW + tx) << 2);
          data[idx]     = tex[ti] * inv + fr;
          data[idx + 1] = tex[ti + 1] * inv + fg2;
          data[idx + 2] = tex[ti + 2] * inv + fb;
          data[idx + 3] = 255;
          fx += stepX; fy += stepY;
          idx += 4;
        }
      }
      Renderer.ctx.putImageData(Renderer.frameData, 0, 0, 0, floorTop, W, H - floorTop);
    },

    /* ---------------- Мини-карта ---------------- */
    mapCache: null,
    MM_CELL: 8,

    buildMapCache() {
      const M = global.GameMap;
      const cell = Renderer.MM_CELL;
      const c = global.Tex.makeCanvas(M.W * cell, M.H * cell);
      const g = c.getContext('2d');
      g.fillStyle = '#0d1014';
      g.fillRect(0, 0, c.width, c.height);
      for (let y = 0; y < M.H; y++) {
        for (let x = 0; x < M.W; x++) {
          const t = M.grid[y * M.W + x];
          g.fillStyle = t === 0 ? '#2a3038' : '#59636f';
          g.fillRect(x * cell, y * cell, cell, cell);
        }
      }
      // подписи точек закладки
      g.font = 'bold ' + (cell * 2.4) + 'px Rajdhani, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(230,80,60,0.9)';
      M.sites.forEach(site => g.fillText(site.label, site.x * cell, site.y * cell));
      Renderer.mapCache = c;
    },


    drawMinimap(ctx, game, x, y, size, zoom) {
      const M = global.GameMap;
      const p = game.player;
      const cells = zoom || 22;
      const s = size / cells;
      if (!Renderer.mapCache) Renderer.buildMapCache();

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, size, size);
      ctx.clip();
      ctx.fillStyle = '#0d1014';
      ctx.fillRect(x, y, size, size);

      // статичная карта одним вызовом
      const cell = Renderer.MM_CELL;
      const half = cells / 2;
      const sx = (p.x - half) * cell, sy = (p.y - half) * cell;
      const sw = cells * cell;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(Renderer.mapCache, sx, sy, sw, sw, x, y, size, size);

      // враги
      game.enemies.forEach(e => {
        if (e.dead) return;
        if (U.dist(e.x, e.y, p.x, p.y) > 30) return;
        if (!M.lineOfSight(e.x, e.y, p.x, p.y)) return;
        const px = x + (e.x - p.x + half) * s;
        const py = y + (e.y - p.y + half) * s;
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath(); ctx.arc(px, py, Math.max(2, s * 0.35), 0, Math.PI * 2); ctx.fill();
      });

      // игрок и конус обзора
      const px = x + half * s, py = y + half * s;
      ctx.fillStyle = 'rgba(80,220,120,0.18)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, s * 6, p.dir - 0.6, p.dir + 0.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4bd964';
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(p.dir) * s * 0.9, py + Math.sin(p.dir) * s * 0.9);
      ctx.lineTo(px + Math.cos(p.dir + 2.5) * s * 0.7, py + Math.sin(p.dir + 2.5) * s * 0.7);
      ctx.lineTo(px + Math.cos(p.dir - 2.5) * s * 0.7, py + Math.sin(p.dir - 2.5) * s * 0.7);
      ctx.closePath(); ctx.fill();

      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    },

    /* ---------------- Прицел ---------------- */
    drawCrosshair(ctx, W, H, cx, cy, spreadPx, color, baseSize, hitMarker) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.lineCap = 'butt';
      const gap = 3 + spreadPx;
      const len = baseSize;
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 2;
      ctx.beginPath();
      ctx.moveTo(cx - gap - len, cy); ctx.lineTo(cx - gap, cy);
      ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + gap + len, cy);
      ctx.moveTo(cx, cy - gap - len); ctx.lineTo(cx, cy - gap);
      ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + gap + len);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(cx - 1, cy - 1, 2, 2);

      if (hitMarker > 0) {
        ctx.strokeStyle = hitMarker > 0.5 ? '#ff4b4b' : '#ffffff';
        ctx.globalAlpha = U.clamp(hitMarker * 4, 0, 1);
        ctx.lineWidth = 2.5;
        const g2 = 5, l2 = 9;
        ctx.beginPath();
        ctx.moveTo(cx - g2 - l2, cy - g2 - l2); ctx.lineTo(cx - g2, cy - g2);
        ctx.moveTo(cx + g2, cy + g2); ctx.lineTo(cx + g2 + l2, cy + g2 + l2);
        ctx.moveTo(cx + g2, cy - g2); ctx.lineTo(cx + g2 + l2, cy - g2 - l2);
        ctx.moveTo(cx - g2, cy + g2); ctx.lineTo(cx - g2 - l2, cy + g2 + l2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    },
  };

  global.Renderer = Renderer;
})(window);
