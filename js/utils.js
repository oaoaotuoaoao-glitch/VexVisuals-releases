/* ============================================================
   utils.js — общие утилиты
   ============================================================ */
(function (global) {
  'use strict';

  const U = {};

  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rand = (a, b) => a + Math.random() * (b - a);
  U.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  U.angleDiff = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  U.fmtMoney = (n) => '$' + Math.round(n).toLocaleString('ru-RU');

  // Взвешенный выбор: items = [{w: number, ...}]
  U.weighted = (items, key) => {
    key = key || 'w';
    let total = 0;
    for (const it of items) total += it[key];
    let r = Math.random() * total;
    for (const it of items) {
      r -= it[key];
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  };

  // Гауссово распределение (Box-Muller), обрезанное в [0,1]
  U.gauss = (mean, dev) => {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    const n = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    return U.clamp(mean + n * dev, 0, 1);
  };

  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  U.el = (id) => document.getElementById(id);
  U.qs = (sel, root) => (root || document).querySelector(sel);
  U.qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  U.on = (node, evt, fn, opts) => { if (node) node.addEventListener(evt, fn, opts); };

  // Простое сглаживание (для отдачи/анимаций)
  U.approach = (cur, target, rate, dt) => {
    const d = target - cur;
    return cur + d * (1 - Math.exp(-rate * dt));
  };

  U.escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  global.U = U;
})(window);
