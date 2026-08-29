/* ============================================================
   textures.js — процедурные текстуры (без внешних изображений)
   Стиль: песчаник Mirage, штукатурка, синие двери, ящики, металл.
   ============================================================ */
(function (global) {
  'use strict';

  const TS = 64; // размер текстуры
  const Tex = { size: TS, list: [], byName: {} };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function noiseOverlay(ctx, w, h, amount, alpha) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    if (alpha) {
      ctx.fillStyle = 'rgba(0,0,0,' + alpha + ')';
      ctx.fillRect(0, 0, w, h);
    }
  }

  function grunge(ctx, w, h, n, color) {
    ctx.save();
    for (let i = 0; i < n; i++) {
      const x = Math.random() * w, y = Math.random() * h;
      const r = 1 + Math.random() * 6;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.03 + Math.random() * 0.09;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- Генераторы ---------- */

  function texSandstone(base, mortar) {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.fillStyle = mortar; g.fillRect(0, 0, TS, TS);
    const bh = 8;
    for (let row = 0; row < TS / bh; row++) {
      const offset = (row % 2) * 8;
      for (let bx = -16; bx < TS; bx += 16) {
        const x = bx + offset, y = row * bh;
        const shade = 0.86 + Math.random() * 0.26;
        g.fillStyle = shadeColor(base, shade);
        g.fillRect(x + 1, y + 1, 14, bh - 2);
        // лёгкий блик сверху
        g.fillStyle = 'rgba(255,255,255,0.05)';
        g.fillRect(x + 1, y + 1, 14, 1);
        g.fillStyle = 'rgba(0,0,0,0.10)';
        g.fillRect(x + 1, y + bh - 2, 14, 1);
      }
    }
    grunge(g, TS, TS, 90, '#5a4630');
    noiseOverlay(g, TS, TS, 16);
    return c;
  }

  function texPlaster(base) {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, TS, TS);
    // пятна и потёртости
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(' + (Math.random() > 0.5 ? '255,255,255' : '90,70,50') + ',' + (0.03 + Math.random() * 0.07) + ')';
      const x = Math.random() * TS, y = Math.random() * TS;
      g.beginPath();
      g.ellipse(x, y, 3 + Math.random() * 12, 2 + Math.random() * 9, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // трещины
    g.strokeStyle = 'rgba(60,45,30,0.35)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      let x = Math.random() * TS, y = 0;
      g.beginPath(); g.moveTo(x, y);
      while (y < TS) { x += (Math.random() - 0.5) * 8; y += 6; g.lineTo(x, y); }
      g.stroke();
    }
    // цоколь снизу
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, TS - 7, TS, 7);
    noiseOverlay(g, TS, TS, 14);
    return c;
  }

  function texDoorBlue() {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.fillStyle = '#2f4f63'; g.fillRect(0, 0, TS, TS);
    g.fillStyle = '#3d6a86'; g.fillRect(3, 2, TS - 6, TS - 4);
    // филёнки
    g.fillStyle = '#33596f';
    g.fillRect(8, 7, TS - 16, 20);
    g.fillRect(8, 34, TS - 16, 22);
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
    g.strokeRect(8.5, 7.5, TS - 17, 19);
    g.strokeRect(8.5, 34.5, TS - 17, 21);
    // ручка
    g.fillStyle = '#c9a227';
    g.beginPath(); g.arc(TS - 12, 32, 2.4, 0, Math.PI * 2); g.fill();
    grunge(g, TS, TS, 50, '#12222c');
    noiseOverlay(g, TS, TS, 12);
    return c;
  }

  function texCrate() {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.fillStyle = '#7a5a33'; g.fillRect(0, 0, TS, TS);
    // доски
    for (let y = 0; y < TS; y += 16) {
      const sh = 0.85 + Math.random() * 0.3;
      g.fillStyle = shadeColor('#8a6636', sh);
      g.fillRect(1, y + 1, TS - 2, 14);
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.strokeRect(1.5, y + 1.5, TS - 3, 13);
    }
    // рама
    g.strokeStyle = '#5c421f'; g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, TS - 3, TS - 3);
    g.beginPath(); g.moveTo(2, 2); g.lineTo(TS - 2, TS - 2);
    g.moveTo(TS - 2, 2); g.lineTo(2, TS - 2);
    g.lineWidth = 2; g.strokeStyle = 'rgba(92,66,31,0.7)'; g.stroke();
    // гвозди
    g.fillStyle = '#3b2a14';
    [[5, 5], [TS - 6, 5], [5, TS - 6], [TS - 6, TS - 6]].forEach(p => {
      g.beginPath(); g.arc(p[0], p[1], 1.6, 0, Math.PI * 2); g.fill();
    });
    noiseOverlay(g, TS, TS, 18);
    return c;
  }

  function texMetal() {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, TS);
    grd.addColorStop(0, '#8d9298'); grd.addColorStop(0.5, '#6d7278'); grd.addColorStop(1, '#565b61');
    g.fillStyle = grd; g.fillRect(0, 0, TS, TS);
    for (let x = 0; x < TS; x += 8) {
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, 0, 2, TS);
      g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x + 4, 0, 2, TS);
    }
    // заклёпки
    g.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = 6; y < TS; y += 18) for (let x = 6; x < TS; x += 18) {
      g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill();
    }
    grunge(g, TS, TS, 40, '#3a2a1c');
    noiseOverlay(g, TS, TS, 10);
    return c;
  }

  function texArchWindow() {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.fillStyle = '#c2a077'; g.fillRect(0, 0, TS, TS);
    grunge(g, TS, TS, 60, '#6b5334');
    // арочное окно
    g.fillStyle = '#1b2733';
    g.beginPath();
    g.moveTo(16, 52); g.lineTo(16, 24);
    g.arc(32, 24, 16, Math.PI, 0);
    g.lineTo(48, 52); g.closePath(); g.fill();
    // решётка
    g.strokeStyle = '#8a7248'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(32, 10); g.lineTo(32, 52); g.stroke();
    g.beginPath(); g.moveTo(16, 34); g.lineTo(48, 34); g.stroke();
    // отражение
    g.fillStyle = 'rgba(150,190,220,0.18)';
    g.fillRect(18, 26, 12, 24);
    g.strokeStyle = '#a58a5c'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(15, 53); g.lineTo(15, 24); g.arc(32, 24, 17, Math.PI, 0); g.lineTo(49, 53);
    g.stroke();
    noiseOverlay(g, TS, TS, 12);
    return c;
  }

  function texTiles(base) {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, TS, TS);
    for (let y = 0; y < TS; y += 16) for (let x = 0; x < TS; x += 16) {
      g.fillStyle = shadeColor(base, 0.9 + Math.random() * 0.2);
      g.fillRect(x + 1, y + 1, 14, 14);
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      g.strokeRect(x + 1.5, y + 1.5, 13, 13);
    }
    grunge(g, TS, TS, 60, '#4a3a26');
    noiseOverlay(g, TS, TS, 12);
    return c;
  }

  function texGraffiti(baseCanvas, text, color) {
    const c = makeCanvas(TS, TS), g = c.getContext('2d');
    g.drawImage(baseCanvas, 0, 0);
    g.save();
    g.globalAlpha = 0.85;
    g.translate(TS / 2, TS / 2);
    g.rotate(-0.12);
    g.font = 'bold 15px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.strokeText(text, 0, 5);
    g.fillStyle = color;
    g.fillText(text, 0, 5);
    g.restore();
    return c;
  }

  function shadeColor(hex, mul) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
    r = Math.min(255, Math.round(r * mul));
    gg = Math.min(255, Math.round(gg * mul));
    b = Math.min(255, Math.round(b * mul));
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }
  Tex.shadeColor = shadeColor;

  /* ---------- Сборка набора ---------- */

  Tex.build = function () {
    if (Tex.list.length) return Tex;

    const sand = texSandstone('#c9a875', '#8a6f45');
    const sandDark = texSandstone('#a88b5e', '#6f593a');
    const plasterLight = texPlaster('#d9c39a');
    const plasterWarm = texPlaster('#c49b6b');

    const defs = [
      { name: 'sand', canvas: sand },
      { name: 'sandDark', canvas: sandDark },
      { name: 'plaster', canvas: plasterLight },
      { name: 'plasterWarm', canvas: plasterWarm },
      { name: 'door', canvas: texDoorBlue() },
      { name: 'crate', canvas: texCrate() },
      { name: 'metal', canvas: texMetal() },
      { name: 'window', canvas: texArchWindow() },
      { name: 'tiles', canvas: texTiles('#bda37c') },
      { name: 'graffitiA', canvas: texGraffiti(plasterLight, 'A SITE', '#e05b4b') },
      { name: 'graffitiB', canvas: texGraffiti(plasterLight, 'B SITE', '#4b9be0') },
      { name: 'graffitiMid', canvas: texGraffiti(plasterWarm, 'MID', '#e8c24b') },
      { name: 'graffitiVex', canvas: texGraffiti(sand, 'VEX', '#f0803c') },
    ];

    // id 0 зарезервирован под пустоту, поэтому текстуры начинаются с 1
    Tex.list = [null];
    defs.forEach((d, i) => {
      const rec = { id: i + 1, name: d.name, canvas: d.canvas, shaded: null };
      Tex.list.push(rec);
      Tex.byName[d.name] = rec;
    });

    // Предрасчёт затемнённых копий для боковых стен (быстрее, чем оверлей)
    for (let i = 1; i < Tex.list.length; i++) {
      const rec = Tex.list[i];
      const c = makeCanvas(TS, TS), g = c.getContext('2d');
      g.drawImage(rec.canvas, 0, 0);
      g.fillStyle = 'rgba(0,0,0,0.32)';
      g.fillRect(0, 0, TS, TS);
      rec.shaded = c;
    }

    // Текстура пола (используется рейкастингом пола)
    Tex.floorCanvas = texTiles('#a8895d');
    return Tex;
  };

  Tex.get = function (id) { return Tex.list[id] || Tex.list[1]; };
  Tex.idOf = function (name) { return (Tex.byName[name] || {}).id || 1; };
  Tex.makeCanvas = makeCanvas;

  global.Tex = Tex;
})(window);
