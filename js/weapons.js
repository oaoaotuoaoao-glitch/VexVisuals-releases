/* ============================================================
   weapons.js — характеристики оружия + процедурная отрисовка
   моделей (вид от первого лица) и иконок со скинами.
   ============================================================ */
(function (global) {
  'use strict';

  /* -------------------- Характеристики -------------------- */

  const WEAPONS = {
    ak47: {
      id: 'ak47', name: 'AK-47', slot: 1, type: 'rifle', auto: true,
      damage: 36, headMult: 4.0, legMult: 0.75, armorPen: 0.775,
      fireDelay: 0.0995,          // ~600 выстрелов/мин
      magSize: 30, reserveMax: 120, reloadTime: 2.45,
      range: 45, falloff: 0.985,  // урон падает с дистанцией
      moveMult: 0.92, adsMult: 0.55,
      spreadBase: 0.25, spreadMove: 2.6, spreadAir: 6, spreadAds: 0.4,
      recoilKick: 2.6, killReward: 300,
      sound: 'shootAK',
      pattern: [
        [0, 0], [0.05, -1.15], [0.12, -2.25], [0.2, -3.25], [0.1, -4.1], [-0.35, -4.9],
        [-0.95, -5.5], [-1.65, -6.0], [-2.4, -6.3], [-3.1, -6.5], [-3.6, -6.62], [-3.62, -6.66],
        [-3.2, -6.55], [-2.4, -6.45], [-1.3, -6.35], [-0.1, -6.32], [1.2, -6.35], [2.4, -6.45],
        [3.3, -6.55], [3.8, -6.62], [3.72, -6.7], [3.1, -6.8], [2.1, -6.9], [0.9, -7.0],
        [-0.3, -7.1], [-1.4, -7.2], [-2.2, -7.3], [-2.6, -7.4], [-2.5, -7.5], [-2.0, -7.6],
      ],
    },
    deagle: {
      id: 'deagle', name: 'Desert Eagle', slot: 3, type: 'pistol', auto: false,
      damage: 63, headMult: 4.0, legMult: 0.75, armorPen: 0.62,
      fireDelay: 0.225,
      magSize: 7, reserveMax: 35, reloadTime: 2.2,
      range: 40, falloff: 0.99,
      moveMult: 1.0, adsMult: 0.6,
      spreadBase: 0.35, spreadMove: 3.4, spreadAir: 8, spreadAds: 0.5,
      recoilKick: 5.5, killReward: 300,
      sound: 'shootDeagle',
      pattern: [
        [0, 0], [0.2, -2.6], [-0.6, -4.4], [1.1, -5.6], [-1.4, -6.4], [1.6, -7.0], [-1.8, -7.4],
      ],
    },
    knife: {
      id: 'knife', name: 'Нож', slot: 2, type: 'melee', auto: false,
      damage: 55, backstab: 180, headMult: 1.0,
      fireDelay: 0.42, altDelay: 1.0, altDamage: 90, altBackstab: 210,
      magSize: 0, reserveMax: 0, reloadTime: 0,
      range: 1.9, moveMult: 1.12, adsMult: 1,
      killReward: 1500,
      sound: 'knifeSwing',
      pattern: [[0, 0]],
    },
  };

  const ORDER = ['ak47', 'knife', 'deagle'];

  /* -------------------- Текстуры скинов -------------------- */

  const skinCache = {};

  function skinTexture(skin, wearFloat) {
    const bucket = Math.min(4, Math.floor((wearFloat || 0) * 5));
    const key = skin.id + '_' + bucket;
    if (skinCache[key]) return skinCache[key];

    const w = 256, h = 128;
    const c = global.Tex.makeCanvas(w, h);
    const g = c.getContext('2d');
    const col = skin.colors;

    g.fillStyle = col.base;
    g.fillRect(0, 0, w, h);

    switch (skin.pattern) {
      case 'stripes': {
        g.save();
        g.translate(-h, 0);
        for (let x = 0; x < w + h * 2; x += 26) {
          g.fillStyle = col.accent;
          g.globalAlpha = 0.9;
          g.beginPath();
          g.moveTo(x, 0); g.lineTo(x + 12, 0); g.lineTo(x + 12 + h, h); g.lineTo(x + h, h);
          g.closePath(); g.fill();
          g.fillStyle = 'rgba(0,0,0,0.35)';
          g.globalAlpha = 0.5;
          g.fillRect(x + 13, 0, 4, h);
        }
        g.restore();
        break;
      }
      case 'camo': {
        for (let i = 0; i < 90; i++) {
          g.fillStyle = i % 3 === 0 ? col.accent : (i % 3 === 1 ? shade(col.base, 0.7) : shade(col.base, 1.25));
          g.globalAlpha = 0.85;
          const x = Math.random() * w, y = Math.random() * h;
          g.beginPath();
          g.ellipse(x, y, 8 + Math.random() * 26, 6 + Math.random() * 16, Math.random() * 3.14, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'digital': {
        const px = 8;
        for (let y = 0; y < h; y += px) for (let x = 0; x < w; x += px) {
          const r = Math.random();
          g.fillStyle = r < 0.3 ? col.accent : r < 0.6 ? shade(col.base, 0.75) : shade(col.base, 1.15);
          g.fillRect(x, y, px, px);
        }
        break;
      }
      case 'fade': {
        const grd = g.createLinearGradient(0, 0, w, h);
        grd.addColorStop(0, col.base);
        grd.addColorStop(0.5, col.accent);
        grd.addColorStop(1, col.metal);
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        break;
      }
      case 'hydro': {
        g.strokeStyle = col.accent;
        g.lineWidth = 3;
        for (let i = 0; i < 26; i++) {
          g.globalAlpha = 0.35 + Math.random() * 0.5;
          g.beginPath();
          const x0 = Math.random() * w, y0 = Math.random() * h;
          g.moveTo(x0, y0);
          g.bezierCurveTo(x0 + 60 - Math.random() * 120, y0 - 50, x0 + 90 - Math.random() * 60, y0 + 60, x0 + 120 - Math.random() * 200, y0 + 20);
          g.stroke();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'marble': {
        const grd = g.createLinearGradient(0, 0, w, h);
        grd.addColorStop(0, col.base);
        grd.addColorStop(0.45, col.accent);
        grd.addColorStop(1, col.metal);
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 60; i++) {
          g.globalAlpha = 0.18 + Math.random() * 0.3;
          g.fillStyle = i % 2 ? col.accent : col.metal;
          const x = Math.random() * w, y = Math.random() * h;
          g.beginPath();
          g.ellipse(x, y, 10 + Math.random() * 45, 4 + Math.random() * 14, Math.random() * 3.14, 0, Math.PI * 2);
          g.fill();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'doppler': {
        const grd = g.createRadialGradient(w * 0.35, h * 0.4, 5, w * 0.5, h * 0.5, w * 0.7);
        grd.addColorStop(0, col.metal);
        grd.addColorStop(0.4, col.accent);
        grd.addColorStop(1, col.base);
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 40; i++) {
          g.globalAlpha = 0.25;
          g.strokeStyle = i % 2 ? col.metal : col.accent;
          g.lineWidth = 2 + Math.random() * 5;
          g.beginPath();
          const x0 = Math.random() * w, y0 = Math.random() * h;
          g.arc(x0, y0, 10 + Math.random() * 40, Math.random() * 6, Math.random() * 6);
          g.stroke();
        }
        g.globalAlpha = 1;
        break;
      }
      case 'tiger': {
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, col.metal); grd.addColorStop(1, col.accent);
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
        g.fillStyle = '#14100a';
        for (let i = 0; i < 22; i++) {
          const x = Math.random() * w, yy = Math.random() * h;
          g.save(); g.translate(x, yy); g.rotate(-0.5 + Math.random());
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(14, -6, 34, -2);
          g.quadraticCurveTo(16, 4, 0, 6);
          g.closePath(); g.fill();
          g.restore();
        }
        break;
      }
      case 'web': {
        g.fillStyle = col.base; g.fillRect(0, 0, w, h);
        g.strokeStyle = col.accent; g.lineWidth = 1.4;
        for (let i = 0; i < 12; i++) {
          const cx = Math.random() * w, cy = Math.random() * h;
          for (let a = 0; a < 8; a++) {
            g.beginPath(); g.moveTo(cx, cy);
            const ang = (a / 8) * Math.PI * 2;
            g.lineTo(cx + Math.cos(ang) * 40, cy + Math.sin(ang) * 30);
            g.stroke();
          }
          for (let r = 8; r < 40; r += 10) {
            g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
          }
        }
        break;
      }
      default: { // solid
        const grd = g.createLinearGradient(0, 0, 0, h);
        grd.addColorStop(0, shade(col.base, 1.25));
        grd.addColorStop(0.5, col.base);
        grd.addColorStop(1, shade(col.base, 0.7));
        g.fillStyle = grd; g.fillRect(0, 0, w, h);
      }
    }

    // Износ: царапины и потёртости
    const wear = bucket / 4;
    if (wear > 0.01) {
      g.globalAlpha = 0.10 + wear * 0.4;
      g.strokeStyle = '#2a2a2a';
      for (let i = 0; i < 20 + wear * 90; i++) {
        g.lineWidth = Math.random() * 1.6;
        g.beginPath();
        const x = Math.random() * w, y = Math.random() * h;
        g.moveTo(x, y);
        g.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 14);
        g.stroke();
      }
      g.globalAlpha = 0.06 + wear * 0.22;
      g.fillStyle = '#3a2e22';
      for (let i = 0; i < 12 + wear * 40; i++) {
        g.beginPath();
        g.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 14, 2 + Math.random() * 8, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }

    skinCache[key] = c;
    return c;
  }

  function shade(hex, mul) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g2 = (n >> 8) & 255, b = n & 255;
    r = Math.min(255, Math.round(r * mul));
    g2 = Math.min(255, Math.round(g2 * mul));
    b = Math.min(255, Math.round(b * mul));
    return 'rgb(' + r + ',' + g2 + ',' + b + ')';
  }

  /* -------------------- Формы оружия --------------------
     Все фигуры рисуются в системе 0..100 x 0..100 и потом
     масштабируются под нужный прямоугольник.
     ------------------------------------------------------ */

  function paintPath(g, pathFn, tex, box, outline, dark) {
    g.save();
    g.beginPath();
    pathFn(g);
    g.clip();
    g.drawImage(tex, box[0], box[1], box[2], box[3]);
    // объём: свет сверху, тень снизу
    const grd = g.createLinearGradient(0, box[1], 0, box[1] + box[3]);
    grd.addColorStop(0, 'rgba(255,255,255,0.16)');
    grd.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    grd.addColorStop(1, 'rgba(0,0,0,0.34)');
    g.fillStyle = grd;
    g.fillRect(box[0] - 4, box[1] - 4, box[2] + 8, box[3] + 8);
    if (dark) {
      g.fillStyle = 'rgba(0,0,0,' + dark + ')';
      g.fillRect(box[0] - 4, box[1] - 4, box[2] + 8, box[3] + 8);
    }
    g.restore();
    if (outline !== false) {
      g.save();
      g.beginPath();
      pathFn(g);
      g.lineWidth = 1.1;
      g.strokeStyle = 'rgba(0,0,0,0.65)';
      g.stroke();
      g.restore();
    }
  }

  function metalFill(g, pathFn, color) {
    g.save();
    g.beginPath(); pathFn(g);
    const grd = g.createLinearGradient(0, 0, 0, 100);
    grd.addColorStop(0, shade(color, 1.35));
    grd.addColorStop(0.45, color);
    grd.addColorStop(1, shade(color, 0.6));
    g.fillStyle = grd; g.fill();
    g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.stroke();
    g.restore();
  }

  // AK-47, вид сбоку: дуло слева, приклад справа
  function drawAK(g, skin, wearFloat, opts) {
    const tex = skinTexture(skin, wearFloat);
    const col = skin.colors;
    const box = [8, 24, 96, 62];

    // Ствол и компенсатор
    metalFill(g, (c) => { c.rect(6, 45.5, 22, 3.6); }, col.metal);
    metalFill(g, (c) => { c.rect(0, 43.6, 7, 7); }, col.metal);
    // Газовая трубка
    metalFill(g, (c) => { c.rect(27, 40.5, 15, 3.6); }, col.metal);
    // Мушка
    metalFill(g, (c) => {
      c.moveTo(20.5, 45); c.lineTo(20.5, 40); c.lineTo(22, 37.5);
      c.lineTo(23.5, 40); c.lineTo(23.5, 45); c.closePath();
    }, col.metal);
    // Цевьё
    paintPath(g, (c) => {
      c.moveTo(25, 43.6); c.lineTo(45, 43.6); c.lineTo(45, 53);
      c.quadraticCurveTo(35, 56.5, 25, 52.5); c.closePath();
    }, tex, box);
    // Верхняя накладка
    paintPath(g, (c) => {
      c.moveTo(28, 40.2); c.lineTo(42, 40.2); c.lineTo(41, 36.8); c.lineTo(29, 36.8); c.closePath();
    }, tex, box);
    // Ствольная коробка (чуть темнее, чтобы отделялась от дерева)
    paintPath(g, (c) => {
      c.moveTo(44, 39.5); c.lineTo(67, 39.5); c.lineTo(67, 53); c.lineTo(44, 53); c.closePath();
    }, tex, box, true, 0.22);
    // Крышка ствольной коробки
    metalFill(g, (c) => { c.moveTo(46, 39.4); c.lineTo(67, 39.4); c.lineTo(66, 35.6); c.lineTo(47, 35.6); c.closePath(); }, col.metal);
    // Целик
    metalFill(g, (c) => { c.rect(46, 33, 4.5, 2.8); }, col.metal);
    // Затворная рукоятка
    metalFill(g, (c) => { c.rect(62, 36, 7, 2.6); }, col.metal);
    // Предохранитель
    metalFill(g, (c) => { c.rect(60, 41, 6, 2); }, col.metal);
    // Магазин (банан)
    paintPath(g, (c) => {
      c.moveTo(49, 53); c.lineTo(60, 53);
      c.quadraticCurveTo(63, 63, 59.5, 73);
      c.lineTo(50, 71.5);
      c.quadraticCurveTo(47.5, 62, 49, 53);
      c.closePath();
    }, tex, box);
    g.save();
    g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 0.7;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(48.6 + i * 0.6, 55 + i * 4.5);
      g.quadraticCurveTo(55, 57 + i * 4.6, 61 - i * 0.5, 55 + i * 4.4);
      g.stroke();
    }
    g.restore();
    // Спусковая скоба
    g.save();
    g.strokeStyle = shade(col.metal, 1.15); g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(60, 53.5); g.quadraticCurveTo(61.5, 60, 67, 59);
    g.stroke();
    g.restore();
    // Рукоять
    paintPath(g, (c) => {
      c.moveTo(63, 53); c.lineTo(70.5, 53); c.lineTo(73, 71); c.lineTo(66, 72.5); c.closePath();
    }, tex, box, true, 0.18);
    // Приклад
    paintPath(g, (c) => {
      c.moveTo(67, 41); c.lineTo(78, 43.5); c.lineTo(95, 50); c.lineTo(95, 58);
      c.lineTo(76, 55); c.lineTo(67, 53); c.closePath();
    }, tex, box);
    // Вырез приклада
    g.save();
    g.beginPath();
    g.moveTo(76, 49.5); g.lineTo(90, 53); g.lineTo(90, 55); g.lineTo(76, 53);
    g.closePath();
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fill();
    g.restore();
    // Затыльник
    metalFill(g, (c) => { c.moveTo(94, 49.5); c.lineTo(97, 50.5); c.lineTo(97, 58.5); c.lineTo(94, 58); c.closePath(); }, col.metal);

    if (opts && opts.hands) drawHandsAK(g, col);
  }

  function drawHandsAK(g, col) {
    const skinC = '#c98d5e', skinD = '#a06e46', sleeve = '#3c4a35';
    g.save();
    g.lineWidth = 0.9;
    // Левая рука на цевье (кисть ниже ствола, дерево видно сверху)
    g.fillStyle = sleeve;
    g.beginPath();
    g.moveTo(33, 58); g.lineTo(24, 82); g.lineTo(35, 87); g.lineTo(44, 62);
    g.closePath(); g.fill();
    g.fillStyle = skinC; g.strokeStyle = skinD;
    g.beginPath(); g.ellipse(38, 58.5, 7.2, 5.4, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(32, 55.5); g.quadraticCurveTo(38, 51.5, 45, 54);
    g.quadraticCurveTo(45, 59.5, 38.5, 60.5); g.closePath();
    g.fill(); g.stroke();
    // пальцы
    g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 0.7;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(35 + i * 3.2, 53.6); g.lineTo(34.4 + i * 3.2, 57.4);
      g.stroke();
    }
    g.strokeStyle = skinD; g.lineWidth = 0.9;
    // Правая рука на рукояти
    g.fillStyle = sleeve;
    g.beginPath();
    g.moveTo(68, 62); g.lineTo(86, 88); g.lineTo(99, 82); g.lineTo(80, 57);
    g.closePath(); g.fill();
    g.fillStyle = skinC; g.strokeStyle = skinD;
    g.beginPath(); g.ellipse(70, 65, 8, 6.5, 0.3, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(62, 56); g.quadraticCurveTo(68, 52.5, 73, 56.5);
    g.quadraticCurveTo(71.5, 61.5, 64, 61.5); g.closePath();
    g.fill(); g.stroke();
    // Большой палец
    g.beginPath(); g.ellipse(66, 57.5, 3.4, 2.2, -0.5, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }

  // Desert Eagle, вид сбоку
  function drawDeagle(g, skin, wearFloat, opts) {
    const tex = skinTexture(skin, wearFloat);
    const col = skin.colors;
    const box = [10, 20, 90, 70];
    // Затвор
    paintPath(g, (c) => {
      c.moveTo(14, 36); c.lineTo(66, 36); c.lineTo(66, 48); c.lineTo(14, 48); c.closePath();
    }, tex, box);
    // Ствол/компенсатор
    metalFill(g, (c) => { c.rect(10, 39, 8, 7); }, col.metal);
    // Мушка и целик
    metalFill(g, (c) => { c.rect(18, 33, 3, 3); }, col.metal);
    metalFill(g, (c) => { c.rect(60, 32, 5, 4); }, col.metal);
    // Рамка
    paintPath(g, (c) => {
      c.moveTo(30, 48); c.lineTo(66, 48); c.lineTo(70, 56); c.lineTo(36, 56); c.closePath();
    }, tex, box);
    // Рукоять
    paintPath(g, (c) => {
      c.moveTo(54, 52); c.lineTo(70, 54); c.lineTo(74, 82); c.lineTo(58, 82); c.closePath();
    }, tex, box);
    // Спусковая скоба
    g.save();
    g.strokeStyle = shade(col.metal, 1.1); g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(44, 54); g.quadraticCurveTo(46, 64, 56, 62); g.stroke();
    g.restore();
    // Курок
    metalFill(g, (c) => { c.moveTo(66, 40); c.lineTo(72, 42); c.lineTo(70, 48); c.lineTo(66, 46); c.closePath(); }, col.metal);

    if (opts && opts.hands) {
      const skinC = '#c98d5e', skinD = '#a06e46';
      g.save();
      g.fillStyle = skinC; g.strokeStyle = skinD; g.lineWidth = 1;
      g.beginPath(); g.ellipse(68, 74, 11, 9, 0.2, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(56, 68, 9, 7, -0.3, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#3c4a35';
      g.beginPath(); g.moveTo(64, 84); g.lineTo(84, 96); g.lineTo(100, 96); g.lineTo(80, 74); g.closePath(); g.fill();
      g.restore();
    }
  }

  // Нож: клинок влево-вверх, рукоять справа-внизу
  function drawKnife(g, skin, wearFloat, opts) {
    const tex = skinTexture(skin, wearFloat);
    const col = skin.colors;
    const box = [5, 5, 95, 90];
    // Клинок
    g.save();
    g.beginPath();
    g.moveTo(10, 30); g.lineTo(52, 46); g.lineTo(56, 54); g.lineTo(44, 56);
    g.quadraticCurveTo(24, 44, 10, 30);
    g.closePath();
    g.clip();
    g.drawImage(tex, box[0], box[1], box[2], box[3]);
    // блик на клинке
    const grd = g.createLinearGradient(10, 30, 56, 56);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.4, 'rgba(255,255,255,0.05)');
    grd.addColorStop(1, 'rgba(255,255,255,0.35)');
    g.fillStyle = grd; g.fillRect(0, 0, 100, 100);
    g.restore();
    g.save();
    g.beginPath();
    g.moveTo(10, 30); g.lineTo(52, 46); g.lineTo(56, 54); g.lineTo(44, 56);
    g.quadraticCurveTo(24, 44, 10, 30); g.closePath();
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
    g.restore();
    // Дол
    g.save();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(18, 34); g.lineTo(46, 48); g.stroke();
    g.restore();
    // Гарда
    metalFill(g, (c) => { c.moveTo(50, 42); c.lineTo(62, 48); c.lineTo(58, 60); c.lineTo(46, 54); c.closePath(); }, col.metal);
    // Рукоять
    g.save();
    g.beginPath();
    g.moveTo(56, 50); g.lineTo(86, 66); g.lineTo(80, 80); g.lineTo(50, 62);
    g.closePath();
    g.fillStyle = shade(col.base, 1.0); g.fill();
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
    // насечки
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(60 + i * 5, 52 + i * 2.6); g.lineTo(56 + i * 5, 64 + i * 2.6); g.stroke();
    }
    g.restore();
    // Навершие
    metalFill(g, (c) => { c.rect(82, 66, 8, 12); }, col.metal);

    if (opts && opts.hands) {
      const skinC = '#c98d5e', skinD = '#a06e46';
      g.save();
      g.fillStyle = skinC; g.strokeStyle = skinD; g.lineWidth = 1;
      g.beginPath(); g.ellipse(70, 72, 12, 9, 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#3c4a35';
      g.beginPath(); g.moveTo(74, 82); g.lineTo(92, 100); g.lineTo(102, 90); g.lineTo(84, 70); g.closePath(); g.fill();
      g.restore();
    }
  }

  const SHAPES = { ak47: drawAK, deagle: drawDeagle, knife: drawKnife };

  // Габариты моделей без рук: [x, y, ширина, высота] в локальных единицах
  const ICON_BOX = {
    ak47:   [0, 32, 97, 42],
    deagle: [10, 31, 65, 52],
    knife:  [8, 28, 84, 54],
  };

  // Готовая модель оружия в offscreen-канвасе — перерисовывается
  // только при смене оружия, скина, износа или разрешения.
  const vmCache = {};
  function vmCanvas(weaponId, skin, wearFloat, scale) {
    const key = weaponId + '|' + skin.id + '|' + Math.floor((wearFloat || 0) * 5) + '|' + Math.round(scale * 4);
    if (vmCache[key]) return vmCache[key];
    if (Object.keys(vmCache).length > 24) { for (const k in vmCache) delete vmCache[k]; }
    const size = Math.ceil(112 * scale);
    const c = global.Tex.makeCanvas(size, size);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    (SHAPES[weaponId] || drawAK)(g, skin, wearFloat, { hands: true });
    vmCache[key] = c;
    return c;
  }

  /* -------------------- Публичный API отрисовки -------------------- */

  const Weapons = {
    defs: WEAPONS,
    order: ORDER,
    get(id) { return WEAPONS[id]; },
    skinTexture,

    // Иконка для инвентаря/кейсов: модель вписывается в переданный прямоугольник
    drawIcon(ctx, weaponId, skin, wearFloat, x, y, w, h) {
      const fn = SHAPES[weaponId] || drawAK;
      const bb = ICON_BOX[weaponId] || ICON_BOX.ak47;
      const s = Math.min(w / bb[2], h / bb[3]) * 0.94;
      const dx = x + (w - bb[2] * s) / 2 - bb[0] * s;
      const dy = y + (h - bb[3] * s) / 2 - bb[1] * s;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(s, s);
      fn(ctx, skin, wearFloat, { hands: false });
      ctx.restore();
    },

    // Положение модели на экране (общее для отрисовки и вспышки)
    vmTransform(weaponId, W, H, st) {
      const isKnife = weaponId === 'knife';
      const scale = Math.min(W * 0.0046, H * 0.0080) * (isKnife ? 0.95 : 1);
      const ox = W * 0.47 - 2 * scale + st.bobX + st.recoilX + st.swayX;
      const oy = H * 1.02 - 82 * scale + st.bobY + st.recoilY + st.swayY + st.lowerY;
      return { ox, oy, scale };
    },

    // Модель от первого лица (кэшируется в offscreen-канвас)
    drawViewmodel(ctx, weaponId, skin, wearFloat, W, H, st) {
      const t = Weapons.vmTransform(weaponId, W, H, st);
      const img = vmCanvas(weaponId, skin, wearFloat, t.scale);
      ctx.save();
      ctx.translate(t.ox, t.oy);
      if (st.rot) { ctx.translate(70 * t.scale, 70 * t.scale); ctx.rotate(st.rot); ctx.translate(-70 * t.scale, -70 * t.scale); }
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    },

    // Точка вылета пули на экране (для вспышки)
    muzzlePoint(weaponId, W, H, st) {
      const t = Weapons.vmTransform(weaponId, W, H, st);
      const local = weaponId === 'deagle' ? [10, 42] : [2, 47];
      return { x: t.ox + local[0] * t.scale, y: t.oy + local[1] * t.scale };
    },

    drawMuzzleFlash(ctx, x, y, size, seed) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(seed * 6.28);
      const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.6);
      grd.addColorStop(0, 'rgba(255,255,220,0.95)');
      grd.addColorStop(0.35, 'rgba(255,190,60,0.65)');
      grd.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(0, 0, size * 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,190,0.9)';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 ? size * 0.35 : size * (0.9 + (seed * 3 % 1) * 0.5);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    },
  };

  global.Weapons = Weapons;
})(window);
