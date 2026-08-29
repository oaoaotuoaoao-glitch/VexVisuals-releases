/* ============================================================
   skins.js — редкости, скины, кейсы, износ, цены
   ============================================================ */
(function (global) {
  'use strict';

  const RARITY = [
    { id: 0, name: 'Ширпотреб',      color: '#b0c3d9', glow: 'rgba(176,195,217,.6)', mult: 1 },
    { id: 1, name: 'Промышленное',   color: '#5e98d9', glow: 'rgba(94,152,217,.6)',  mult: 1.6 },
    { id: 2, name: 'Армейское',      color: '#4b69ff', glow: 'rgba(75,105,255,.6)',  mult: 2.6 },
    { id: 3, name: 'Запрещённое',    color: '#8847ff', glow: 'rgba(136,71,255,.6)',  mult: 5 },
    { id: 4, name: 'Засекреченное',  color: '#d32ce6', glow: 'rgba(211,44,230,.65)', mult: 11 },
    { id: 5, name: 'Тайное',         color: '#eb4b4b', glow: 'rgba(235,75,75,.7)',   mult: 26 },
    { id: 6, name: 'Особо редкое',   color: '#ffd700', glow: 'rgba(255,215,0,.75)',  mult: 70 },
  ];

  const WEAR = [
    { id: 'fn', name: 'Прямо с завода', short: 'FN', max: 0.07, mult: 1.55 },
    { id: 'mw', name: 'Немного поношенное', short: 'MW', max: 0.15, mult: 1.25 },
    { id: 'ft', name: 'После полевых испытаний', short: 'FT', max: 0.38, mult: 1.0 },
    { id: 'ww', name: 'Поношенное', short: 'WW', max: 0.45, mult: 0.8 },
    { id: 'bs', name: 'Закалённое в боях', short: 'BS', max: 1.01, mult: 0.62 },
  ];

  /* Скины.
     pattern: solid | stripes | camo | digital | fade | hydro | marble | doppler | tiger | web
     colors:  base (корпус), accent (акцент), metal (металл ствола/затвора) */
  const SKINS = [
    // --- AK-47 ---
    { id: 'ak_default', weapon: 'ak47', name: 'Заводская', rarity: 0, pattern: 'solid',
      colors: { base: '#5a4632', accent: '#4a3a28', metal: '#2b2b2e' }, price: 0, stock: true },
    { id: 'ak_sand', weapon: 'ak47', name: 'Пустынный камуфляж', rarity: 1, pattern: 'camo',
      colors: { base: '#c2a878', accent: '#8d7148', metal: '#3a3a3d' }, price: 55 },
    { id: 'ak_urban', weapon: 'ak47', name: 'Городской бетон', rarity: 1, pattern: 'digital',
      colors: { base: '#8e949c', accent: '#4c5158', metal: '#303235' }, price: 62 },
    { id: 'ak_cobalt', weapon: 'ak47', name: 'Кобальтовый штурм', rarity: 2, pattern: 'stripes',
      colors: { base: '#2b4d9e', accent: '#7fb2ff', metal: '#242629' }, price: 140 },
    { id: 'ak_forest', weapon: 'ak47', name: 'Лесной хищник', rarity: 2, pattern: 'camo',
      colors: { base: '#4a6236', accent: '#2c3a20', metal: '#2a2c2a' }, price: 155 },
    { id: 'ak_crimson', weapon: 'ak47', name: 'Багровый рассвет', rarity: 3, pattern: 'fade',
      colors: { base: '#a51f2e', accent: '#ff8a3d', metal: '#26262a' }, price: 340 },
    { id: 'ak_toxic', weapon: 'ak47', name: 'Токсичный след', rarity: 3, pattern: 'hydro',
      colors: { base: '#1d3325', accent: '#7cff4b', metal: '#1f2422' }, price: 380 },
    { id: 'ak_gold', weapon: 'ak47', name: 'Золотой канон', rarity: 4, pattern: 'solid',
      colors: { base: '#d4a02e', accent: '#fff3b0', metal: '#6b551f' }, price: 900 },
    { id: 'ak_neon', weapon: 'ak47', name: 'Неоновый пульс', rarity: 4, pattern: 'stripes',
      colors: { base: '#12121a', accent: '#00e5ff', metal: '#1b1b24' }, price: 980 },
    { id: 'ak_dragon', weapon: 'ak47', name: 'Дракон Миража', rarity: 5, pattern: 'marble',
      colors: { base: '#7a1f0d', accent: '#ffb02e', metal: '#241a14' }, price: 2400 },
    { id: 'ak_frost', weapon: 'ak47', name: 'Ледяной шторм', rarity: 5, pattern: 'marble',
      colors: { base: '#123a52', accent: '#9fe8ff', metal: '#1a2630' }, price: 2600 },
    { id: 'ak_vex', weapon: 'ak47', name: 'VEX Prime', rarity: 5, pattern: 'hydro',
      colors: { base: '#141418', accent: '#ff7a1a', metal: '#202028' }, price: 3100 },

    // --- Deagle ---
    { id: 'de_default', weapon: 'deagle', name: 'Заводской', rarity: 0, pattern: 'solid',
      colors: { base: '#3a3d42', accent: '#2b2e33', metal: '#4a4d52' }, price: 0, stock: true },
    { id: 'de_rust', weapon: 'deagle', name: 'Ржавый ветеран', rarity: 1, pattern: 'camo',
      colors: { base: '#7d5233', accent: '#3f2a19', metal: '#5a4632' }, price: 48 },
    { id: 'de_ocean', weapon: 'deagle', name: 'Океанская волна', rarity: 2, pattern: 'hydro',
      colors: { base: '#0f3a4d', accent: '#35d3e0', metal: '#173039' }, price: 130 },
    { id: 'de_sunset', weapon: 'deagle', name: 'Закат Миража', rarity: 3, pattern: 'fade',
      colors: { base: '#b8342a', accent: '#ffd24a', metal: '#2a2126' }, price: 310 },
    { id: 'de_royal', weapon: 'deagle', name: 'Королевский пурпур', rarity: 4, pattern: 'marble',
      colors: { base: '#3d1a6b', accent: '#c79bff', metal: '#241238' }, price: 860 },
    { id: 'de_blaze', weapon: 'deagle', name: 'Пламя', rarity: 5, pattern: 'fade',
      colors: { base: '#ff5a1a', accent: '#ffe14a', metal: '#2a1c14' }, price: 2300 },

    // --- Нож ---
    { id: 'kn_default', weapon: 'knife', name: 'Штык-нож', rarity: 0, pattern: 'solid',
      colors: { base: '#26282c', accent: '#9aa0a8', metal: '#b9c0c8' }, price: 0, stock: true },
    { id: 'kn_fade', weapon: 'knife', name: 'Градиент', rarity: 6, pattern: 'fade',
      colors: { base: '#2a2a2e', accent: '#ffcf3d', metal: '#ff5ea8' }, price: 4200 },
    { id: 'kn_doppler', weapon: 'knife', name: 'Доплер', rarity: 6, pattern: 'doppler',
      colors: { base: '#1a1a22', accent: '#7d5cff', metal: '#2ad9ff' }, price: 5200 },
    { id: 'kn_marble', weapon: 'knife', name: 'Мраморный градиент', rarity: 6, pattern: 'marble',
      colors: { base: '#20202a', accent: '#ff4d6d', metal: '#4dc3ff' }, price: 6100 },
    { id: 'kn_tiger', weapon: 'knife', name: 'Тигровый зуб', rarity: 6, pattern: 'tiger',
      colors: { base: '#2b2410', accent: '#ffc21a', metal: '#f2d98a' }, price: 5600 },
    { id: 'kn_web', weapon: 'knife', name: 'Багровая паутина', rarity: 6, pattern: 'web',
      colors: { base: '#2a0f12', accent: '#e02b3a', metal: '#d8c9c9' }, price: 4800 },
    { id: 'kn_damascus', weapon: 'knife', name: 'Дамасская сталь', rarity: 6, pattern: 'marble',
      colors: { base: '#1e2126', accent: '#c8ced6', metal: '#8e969f' }, price: 4500 },
  ];

  // фикс опечатки в цвете (страховка от неверного hex)
  SKINS.forEach(s => {
    ['base', 'accent', 'metal'].forEach(k => {
      if (!/^#[0-9a-fA-F]{6}$/.test(s.colors[k])) s.colors[k] = '#c8a12e';
    });
  });

  const SKIN_BY_ID = {};
  SKINS.forEach(s => { SKIN_BY_ID[s.id] = s; });

  const CASES = [
    {
      id: 'case_mirage', name: 'Кейс «Мираж»', price: 500,
      desc: 'Коллекция песчаного города. Базовые раскраски AK-47 и Deagle, редкий шанс на нож.',
      color: '#e0a33c',
      pool: ['ak_sand', 'ak_urban', 'de_rust', 'ak_cobalt', 'ak_forest', 'de_ocean',
             'ak_crimson', 'de_sunset', 'ak_toxic', 'ak_gold', 'de_royal', 'ak_dragon', 'de_blaze'],
      odds: { 1: 40, 2: 32, 3: 19, 4: 7, 5: 1.7, 6: 0.3 },
    },
    {
      id: 'case_desert', name: 'Кейс «Пустынная операция»', price: 1200,
      desc: 'Улучшенные шансы на «Засекреченное» и выше. Для тех, кто уже настрелял на банк.',
      color: '#4b9be0',
      pool: ['ak_urban', 'ak_cobalt', 'de_ocean', 'ak_forest', 'ak_crimson', 'ak_toxic',
             'de_sunset', 'ak_gold', 'ak_neon', 'de_royal', 'ak_dragon', 'ak_frost', 'ak_vex', 'de_blaze'],
      odds: { 2: 42, 3: 32, 4: 17, 5: 8, 6: 1 },
    },
    {
      id: 'case_knife', name: 'Кейс «Клинок»', price: 3000,
      desc: 'Пять процентов на нож. Остальное — топовые раскраски винтовки и пистолета.',
      color: '#eb4b4b',
      pool: ['ak_crimson', 'ak_toxic', 'de_sunset', 'ak_gold', 'ak_neon', 'de_royal',
             'ak_dragon', 'ak_frost', 'ak_vex', 'de_blaze',
             'kn_fade', 'kn_doppler', 'kn_marble', 'kn_tiger', 'kn_web', 'kn_damascus'],
      odds: { 3: 45, 4: 33, 5: 17, 6: 5 },
    },
  ];

  const Skins = {
    RARITY, WEAR, SKINS, CASES, SKIN_BY_ID,

    get(id) { return SKIN_BY_ID[id] || SKIN_BY_ID['ak_default']; },

    rarity(i) { return RARITY[U.clamp(i, 0, RARITY.length - 1)]; },

    wearOf(float) {
      for (const w of WEAR) if (float <= w.max) return w;
      return WEAR[WEAR.length - 1];
    },

    // Цена конкретного предмета инвентаря
    price(item) {
      const s = Skins.get(item.skinId);
      const w = Skins.wearOf(item.float);
      let p = (s.price || 10) * w.mult;
      if (item.stattrak) p *= 1.5;
      return Math.max(1, Math.round(p));
    },

    // Полное имя предмета
    fullName(item) {
      const s = Skins.get(item.skinId);
      const wname = Skins.wearOf(item.float).name;
      const st = item.stattrak ? 'StatTrak™ ' : '';
      return st + Skins.weaponName(s.weapon) + ' | ' + s.name + ' (' + wname + ')';
    },

    weaponName(w) {
      return { ak47: 'AK-47', knife: 'Нож', deagle: 'Desert Eagle' }[w] || w;
    },

    caseById(id) { return CASES.find(c => c.id === id); },

    // Розыгрыш предмета из кейса
    roll(caseDef) {
      // 1) редкость по шансам
      const entries = Object.keys(caseDef.odds).map(k => ({ r: parseInt(k, 10), w: caseDef.odds[k] }));
      let chosenR = U.weighted(entries).r;
      // 2) скин этой редкости из пула
      let pool = caseDef.pool.map(id => SKIN_BY_ID[id]).filter(s => s && s.rarity === chosenR);
      if (!pool.length) {
        // откат на ближайшую доступную редкость
        const all = caseDef.pool.map(id => SKIN_BY_ID[id]).filter(Boolean);
        all.sort((a, b) => Math.abs(a.rarity - chosenR) - Math.abs(b.rarity - chosenR));
        pool = [all[0]];
        chosenR = pool[0].rarity;
      }
      const skin = U.pick(pool);
      const float = U.gauss(0.22, 0.16);
      const stattrak = Math.random() < 0.1;
      return {
        uid: U.uid(),
        skinId: skin.id,
        float: Math.round(float * 1000) / 1000,
        stattrak,
        kills: 0,
        acquired: Date.now(),
        from: caseDef.id,
      };
    },

  };

  global.Skins = Skins;
})(window);
