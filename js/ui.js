/* ============================================================
   ui.js — меню, инвентарь, кейсы, настройки, результаты
   ============================================================ */
(function (global) {
  'use strict';

  const UI = {
    screen: 'menu',
    invFilter: 'all',
    invSort: 'rarity',
    selectedUid: null,
    currentCase: null,
    rouletteBusy: false,
  };

  /* -------------------- Навигация -------------------- */

  const SCREENS = ['menuScreen', 'inventoryScreen', 'casesScreen', 'settingsScreen', 'statsScreen', 'resultsScreen', 'gameScreen'];

  UI.show = function (name) {
    UI.screen = name;
    SCREENS.forEach(id => {
      const el = U.el(id);
      if (el) el.classList.toggle('active', id === name + 'Screen');
    });
    document.body.classList.toggle('in-game', name === 'game');
    if (name === 'inventory') UI.renderInventory();
    if (name === 'cases') UI.renderCases();
    if (name === 'settings') UI.renderSettings();
    const back = U.el('btnBackToMatch');
    if (back) back.style.display = (name === 'settings' && global.Game && Game.running) ? 'block' : 'none';
    if (name === 'stats') UI.renderStats();
    if (name === 'menu') { UI.renderMenu(); Sound.startMusic(); }
    else if (name !== 'inventory' && name !== 'cases' && name !== 'settings' && name !== 'stats') Sound.stopMusic();
    UI.updateCredits();
  };

  UI.updateCredits = function () {
    U.qsa('.credits-value').forEach(el => { el.textContent = U.fmtMoney(Store.profile.credits); });
  };

  /* -------------------- Главное меню -------------------- */

  UI.renderMenu = function () {
    const p = Store.profile;
    U.el('menuPlayerName').textContent = p.name;
    U.el('menuStatKills').textContent = p.stats.kills;
    U.el('menuStatWave').textContent = p.stats.bestWave;
    U.el('menuStatItems').textContent = p.inventory.length;
    // превью экипировки
    ['ak47', 'knife', 'deagle'].forEach(w => {
      const cv = U.el('preview_' + w);
      if (!cv) return;
      const skin = Store.equippedSkin(w);
      const item = Store.profile.inventory.find(it => it.skinId === skin.id);
      drawWeaponCard(cv, w, skin, item ? item.float : 0.04);
      const label = U.el('previewName_' + w);
      if (label) {
        label.textContent = skin.stock ? Skins.weaponName(w) + ' | Заводская' : Skins.weaponName(w) + ' | ' + skin.name;
        label.style.color = Skins.rarity(skin.rarity).color;
      }
    });
  };

  function drawWeaponCard(cv, weaponId, skin, wear) {
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const w = cv.clientWidth || 220, h = cv.clientHeight || 90;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const rar = Skins.rarity(skin.rarity);
    const grd = g.createLinearGradient(0, h, w, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, hexA(rar.color, 0.22));
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    Weapons.drawIcon(g, weaponId, skin, wear, 6, 4, w - 12, h - 8);
  }

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* -------------------- Инвентарь -------------------- */

  UI.renderInventory = function () {
    const grid = U.el('invGrid');
    let items = Store.profile.inventory.slice();

    if (UI.invFilter !== 'all') {
      items = items.filter(it => Skins.get(it.skinId).weapon === UI.invFilter);
    }
    if (UI.invSort === 'rarity') {
      items.sort((a, b) => Skins.get(b.skinId).rarity - Skins.get(a.skinId).rarity || Skins.price(b) - Skins.price(a));
    } else if (UI.invSort === 'price') {
      items.sort((a, b) => Skins.price(b) - Skins.price(a));
    } else {
      items.sort((a, b) => b.acquired - a.acquired);
    }

    U.qsa('#invFilters .chip').forEach(c => c.classList.toggle('active', c.dataset.filter === UI.invFilter));
    U.qsa('#invSorts .chip').forEach(c => c.classList.toggle('active', c.dataset.sort === UI.invSort));

    const total = Store.profile.inventory.reduce((s, it) => s + Skins.price(it), 0);
    U.el('invTotal').textContent = U.fmtMoney(total);
    U.el('invCount').textContent = Store.profile.inventory.length;

    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">' +
        '<div class="empty-icon">📦</div>' +
        '<h3>Инвентарь пуст</h3>' +
        '<p>Открывайте кейсы, чтобы получить скины для AK-47, ножа и Desert Eagle.</p>' +
        '<button class="btn btn-accent" data-action="goto-cases">К кейсам</button>' +
        '</div>';
      U.qsa('[data-action="goto-cases"]', grid).forEach(b => U.on(b, 'click', () => UI.show('cases')));
      UI.renderItemDetail(null);
      return;
    }

    grid.innerHTML = '';
    items.forEach(item => {
      const skin = Skins.get(item.skinId);
      const rar = Skins.rarity(skin.rarity);
      const equipped = Store.profile.equipped[skin.weapon] === skin.id;
      const card = document.createElement('div');
      card.className = 'item-card' + (equipped ? ' equipped' : '') + (UI.selectedUid === item.uid ? ' selected' : '');
      card.style.setProperty('--rar', rar.color);
      card.dataset.uid = item.uid;
      card.innerHTML =
        '<div class="item-rar"></div>' +
        '<canvas class="item-canvas"></canvas>' +
        (equipped ? '<div class="item-badge">Экипировано</div>' : '') +
        (item.stattrak ? '<div class="item-st">StatTrak™</div>' : '') +
        '<div class="item-info">' +
          '<div class="item-name">' + U.escapeHtml(Skins.weaponName(skin.weapon)) + ' | ' + U.escapeHtml(skin.name) + '</div>' +
          '<div class="item-sub"><span>' + Skins.wearOf(item.float).short + '</span>' +
          '<span class="item-price">' + U.fmtMoney(Skins.price(item)) + '</span></div>' +
        '</div>';
      grid.appendChild(card);
      const cv = U.qs('.item-canvas', card);
      requestAnimationFrame(() => drawItemCanvas(cv, item));
      U.on(card, 'click', () => {
        UI.selectedUid = item.uid;
        Sound.play('uiClick');
        UI.renderInventory();
      });
    });

    const sel = Store.profile.inventory.find(it => it.uid === UI.selectedUid);
    UI.renderItemDetail(sel || null);
  };

  function drawItemCanvas(cv, item) {
    if (!cv) return;
    const skin = Skins.get(item.skinId);
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const w = cv.clientWidth || 180, h = cv.clientHeight || 110;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    Weapons.drawIcon(g, skin.weapon, skin, item.float, 6, 4, w - 12, h - 8);
  }

  UI.renderItemDetail = function (item) {
    const box = U.el('invDetail');
    if (!item) {
      box.innerHTML = '<div class="detail-empty">Выберите предмет</div>';
      return;
    }
    const skin = Skins.get(item.skinId);
    const rar = Skins.rarity(skin.rarity);
    const wear = Skins.wearOf(item.float);
    const equipped = Store.profile.equipped[skin.weapon] === skin.id;
    const price = Skins.price(item);

    box.innerHTML =
      '<div class="detail-head" style="--rar:' + rar.color + '">' +
        '<canvas id="detailCanvas" class="detail-canvas"></canvas>' +
      '</div>' +
      '<div class="detail-body">' +
        '<div class="detail-rar" style="color:' + rar.color + '">' + rar.name + '</div>' +
        '<h3>' + (item.stattrak ? '<span class="st-tag">StatTrak™</span> ' : '') +
          U.escapeHtml(Skins.weaponName(skin.weapon)) + ' | ' + U.escapeHtml(skin.name) + '</h3>' +
        '<div class="detail-row"><span>Износ</span><b>' + wear.name + ' (' + item.float.toFixed(3) + ')</b></div>' +
        '<div class="wear-bar"><div class="wear-dot" style="left:' + (item.float * 100) + '%"></div></div>' +
        '<div class="detail-row"><span>Оружие</span><b>' + Skins.weaponName(skin.weapon) + '</b></div>' +
        '<div class="detail-row"><span>Стоимость</span><b class="price">' + U.fmtMoney(price) + '</b></div>' +
        '<div class="detail-actions">' +
          '<button class="btn btn-accent" id="btnEquip"' + (equipped ? ' disabled' : '') + '>' +
            (equipped ? 'Экипировано' : 'Экипировать') + '</button>' +
          '<button class="btn btn-danger" id="btnSell">Продать за ' + U.fmtMoney(price) + '</button>' +
        '</div>' +
      '</div>';

    requestAnimationFrame(() => {
      const cv = U.el('detailCanvas');
      if (!cv) return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const w = cv.clientWidth || 320, h = cv.clientHeight || 200;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const g = cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      Weapons.drawIcon(g, skin.weapon, skin, item.float, 10, 8, w - 20, h - 16);
    });

    U.on(U.el('btnEquip'), 'click', () => {
      if (Store.equip(skin.id)) {
        Sound.play('buy');
        UI.renderInventory();
      }
    });
    U.on(U.el('btnSell'), 'click', () => {
      UI.confirm('Продать предмет?', Skins.fullName(item) + '<br>Вы получите <b>' + U.fmtMoney(price) + '</b>.', () => {
        Store.removeItem(item.uid);
        Store.addCredits(price);
        UI.selectedUid = null;
        Sound.play('buy');
        UI.updateCredits();
        UI.renderInventory();
      });
    });
  };

  /* -------------------- Кейсы -------------------- */

  UI.renderCases = function () {
    const list = U.el('casesList');
    list.innerHTML = '';
    Skins.CASES.forEach(cs => {
      const card = document.createElement('div');
      card.className = 'case-card';
      card.style.setProperty('--c', cs.color);
      const canAfford = Store.profile.credits >= cs.price;
      card.innerHTML =
        '<div class="case-art"><canvas class="case-canvas"></canvas></div>' +
        '<div class="case-body">' +
          '<h3>' + U.escapeHtml(cs.name) + '</h3>' +
          '<p>' + U.escapeHtml(cs.desc) + '</p>' +
          '<div class="case-odds">' + oddsHtml(cs) + '</div>' +
          '<button class="btn btn-accent case-open' + (canAfford ? '' : ' disabled') + '">' +
            'Открыть — ' + U.fmtMoney(cs.price) + '</button>' +
        '</div>';
      list.appendChild(card);

      const cv = U.qs('.case-canvas', card);
      requestAnimationFrame(() => drawCaseArt(cv, cs));

      U.on(U.qs('.case-open', card), 'click', () => {
        if (Store.profile.credits < cs.price) {
          Sound.play('error');
          UI.toast('Недостаточно кредитов. Заработайте их в матче.');
          return;
        }
        UI.openCase(cs);
      });
    });
  };

  function oddsHtml(cs) {
    return Object.keys(cs.odds).sort((a, b) => b - a).map(r => {
      const rar = Skins.rarity(parseInt(r, 10));
      return '<span class="odd" style="--r:' + rar.color + '">' + rar.name + ' ' + cs.odds[r] + '%</span>';
    }).join('');
  }

  function drawCaseArt(cv, cs) {
    if (!cv) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const w = cv.clientWidth || 160, h = cv.clientHeight || 120;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    // ящик
    const bx = w * 0.12, by = h * 0.28, bw = w * 0.76, bh = h * 0.58;
    const grd = g.createLinearGradient(bx, by, bx, by + bh);
    grd.addColorStop(0, '#4a4f57');
    grd.addColorStop(1, '#22262b');
    g.fillStyle = grd;
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = cs.color;
    g.globalAlpha = 0.85;
    g.fillRect(bx, by + bh * 0.42, bw, bh * 0.16);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 2;
    g.strokeRect(bx, by, bw, bh);
    // крышка
    g.fillStyle = '#565c66';
    g.beginPath();
    g.moveTo(bx - 4, by); g.lineTo(bx + bw + 4, by);
    g.lineTo(bx + bw - 6, by - h * 0.14); g.lineTo(bx + 6, by - h * 0.14);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
    // замок
    g.fillStyle = '#d8b23c';
    g.fillRect(w / 2 - 8, by + bh * 0.42, 16, bh * 0.2);
    // свечение
    const rg = g.createRadialGradient(w / 2, h * 0.62, 4, w / 2, h * 0.62, w * 0.55);
    rg.addColorStop(0, hexA(cs.color, 0.35));
    rg.addColorStop(1, hexA(cs.color, 0));
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  }

  /* ---- Открытие кейса: рулетка ---- */

  UI.openCase = function (cs) {
    if (UI.rouletteBusy) return;
    if (!Store.spend(cs.price)) { Sound.play('error'); return; }
    UI.updateCredits();
    UI.rouletteBusy = true;
    UI.currentCase = cs;
    Store.profile.stats.casesOpened++;
    Store.save();

    const winner = Skins.roll(cs);
    const modal = U.el('caseModal');
    modal.classList.add('show');
    U.el('caseModalTitle').textContent = cs.name;
    U.el('caseResult').classList.remove('show');
    U.el('caseResult').innerHTML = '';

    const track = U.el('rouletteTrack');
    const WIN_INDEX = 46;
    const items = [];
    for (let i = 0; i < 60; i++) {
      if (i === WIN_INDEX) items.push(winner);
      else {
        const pool = cs.pool.map(id => Skins.SKIN_BY_ID[id]).filter(Boolean);
        const s = U.pick(pool);
        items.push({ uid: U.uid(), skinId: s.id, float: U.gauss(0.25, 0.18), stattrak: Math.random() < 0.08 });
      }
    }

    track.innerHTML = '';
    items.forEach(it => {
      const skin = Skins.get(it.skinId);
      const rar = Skins.rarity(skin.rarity);
      const cell = document.createElement('div');
      cell.className = 'roul-cell';
      cell.style.setProperty('--rar', rar.color);
      cell.innerHTML = '<canvas class="roul-canvas"></canvas>' +
        '<div class="roul-name">' + U.escapeHtml(skin.name) + '</div>';
      track.appendChild(cell);
      const cv = U.qs('.roul-canvas', cell);
      requestAnimationFrame(() => {
        const dpr = Math.min(global.devicePixelRatio || 1, 2);
        const w = cv.clientWidth || 120, h = cv.clientHeight || 80;
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        Weapons.drawIcon(g, skin.weapon, skin, it.float, 3, 3, w - 6, h - 6);
      });
    });

    Sound.play('caseOpen');

    // анимация
    const viewport = U.el('rouletteViewport');
    const cellW = 140; // должно совпадать с CSS (.roul-cell width + gap)
    const vw = viewport.clientWidth;
    const jitter = U.rand(-38, 38);
    const target = WIN_INDEX * cellW + 64 - vw / 2 + jitter;   // 64 = половина ячейки
    const duration = 6200;
    const start = performance.now();
    let lastTickCell = -1;

    track.style.transition = 'none';
    track.style.transform = 'translateX(0px)';

    function frame(now) {
      const t = U.clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 4.2);
      const offset = target * eased;
      track.style.transform = 'translateX(' + (-offset) + 'px)';
      const cellIdx = Math.floor((offset + vw / 2) / cellW);
      if (cellIdx !== lastTickCell) { lastTickCell = cellIdx; Sound.play('caseTick'); }
      if (t < 1) requestAnimationFrame(frame);
      else finish();
    }

    function finish() {
      const skin = Skins.get(winner.skinId);
      const rar = Skins.rarity(skin.rarity);
      Sound.play('reveal', skin.rarity);
      Store.addItem(winner);
      UI.updateCredits();

      const res = U.el('caseResult');
      res.innerHTML =
        '<div class="result-card" style="--rar:' + rar.color + ';--glow:' + rar.glow + '">' +
          '<canvas id="resultCanvas"></canvas>' +
          '<div class="result-rar" style="color:' + rar.color + '">' + rar.name + '</div>' +
          '<h3>' + (winner.stattrak ? '<span class="st-tag">StatTrak™</span> ' : '') +
            U.escapeHtml(Skins.weaponName(skin.weapon)) + ' | ' + U.escapeHtml(skin.name) + '</h3>' +
          '<div class="result-wear">' + Skins.wearOf(winner.float).name + ' · ' + winner.float.toFixed(3) + '</div>' +
          '<div class="result-price">' + U.fmtMoney(Skins.price(winner)) + '</div>' +
          '<div class="result-actions">' +
            '<button class="btn" id="btnKeep">Забрать в инвентарь</button>' +
            '<button class="btn btn-danger" id="btnSellNow">Продать за ' + U.fmtMoney(Skins.price(winner)) + '</button>' +
            '<button class="btn btn-accent" id="btnAgain">Открыть ещё — ' + U.fmtMoney(UI.currentCase.price) + '</button>' +
          '</div>' +
        '</div>';
      res.classList.add('show');

      requestAnimationFrame(() => {
        const cv = U.el('resultCanvas');
        if (!cv) return;
        const dpr = Math.min(global.devicePixelRatio || 1, 2);
        const w = cv.clientWidth || 260, h = cv.clientHeight || 150;
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        Weapons.drawIcon(g, skin.weapon, skin, winner.float, 10, 8, w - 20, h - 16);
      });

      UI.rouletteBusy = false;

      U.on(U.el('btnKeep'), 'click', () => { Sound.play('uiClick'); UI.closeCase(); UI.show('inventory'); });
      U.on(U.el('btnSellNow'), 'click', () => {
        const price = Skins.price(winner);
        Store.removeItem(winner.uid);
        Store.addCredits(price);
        Sound.play('buy');
        UI.updateCredits();
        UI.toast('Продано за ' + U.fmtMoney(price));
        UI.closeCase();
      });
      U.on(U.el('btnAgain'), 'click', () => {
        if (Store.profile.credits < UI.currentCase.price) {
          Sound.play('error');
          UI.toast('Недостаточно кредитов.');
          return;
        }
        const c = UI.currentCase;
        UI.closeCase();
        setTimeout(() => UI.openCase(c), 120);
      });
    }

    requestAnimationFrame(frame);
  };

  UI.closeCase = function () {
    U.el('caseModal').classList.remove('show');
    UI.rouletteBusy = false;
    UI.renderCases();
    UI.updateCredits();
  };

  /* -------------------- Настройки -------------------- */

  UI.renderSettings = function () {
    const s = Store.settings();
    const set = (id, val) => { const el = U.el(id); if (el) el.value = val; };
    set('setSens', s.sensitivity);
    set('setFov', s.fov);
    set('setVolume', s.volume);
    set('setSfx', s.sfx);
    set('setMusic', s.music);
    set('setCrosshairSize', s.crosshairSize);
    set('setCrosshairColor', s.crosshairColor);
    U.el('setQuality').value = String(s.quality);
    U.el('setShowFps').checked = !!s.showFps;
    U.el('setInvertY').checked = !!s.invertY;
    U.el('setBob').checked = !!s.viewmodelBob;
    U.el('setName').value = Store.profile.name;
    UI.syncSettingLabels();
  };

  UI.syncSettingLabels = function () {
    const s = Store.settings();
    U.el('valSens').textContent = (+s.sensitivity).toFixed(2);
    U.el('valFov').textContent = Math.round(s.fov);
    U.el('valVolume').textContent = Math.round(s.volume * 100) + '%';
    U.el('valSfx').textContent = Math.round(s.sfx * 100) + '%';
    U.el('valMusic').textContent = Math.round(s.music * 100) + '%';
    U.el('valCrosshairSize').textContent = s.crosshairSize;
  };

  UI.bindSettings = function () {
    const s = () => Store.settings();
    const bind = (id, key, transform, after) => {
      const el = U.el(id);
      if (!el) return;
      const handler = () => {
        const v = el.type === 'checkbox' ? el.checked : (transform ? transform(el.value) : el.value);
        s()[key] = v;
        Store.save();
        UI.syncSettingLabels();
        if (after) after(v);
      };
      U.on(el, 'input', handler);
      U.on(el, 'change', handler);
    };
    bind('setSens', 'sensitivity', parseFloat);
    bind('setFov', 'fov', parseFloat, (v) => { if (Game.player) Game.player.fov = v; });
    bind('setVolume', 'volume', parseFloat, (v) => Sound.setVolume(v));
    bind('setSfx', 'sfx', parseFloat, (v) => Sound.setSfx(v));
    bind('setMusic', 'music', parseFloat, (v) => Sound.setMusic(v));
    bind('setCrosshairSize', 'crosshairSize', parseFloat);
    bind('setCrosshairColor', 'crosshairColor');
    bind('setShowFps', 'showFps');
    bind('setInvertY', 'invertY');
    bind('setBob', 'viewmodelBob');
    bind('setQuality', 'quality', (v) => parseInt(v, 10), (v) => Renderer.setQuality(v));

    U.on(U.el('setName'), 'change', () => {
      const v = U.el('setName').value.trim().slice(0, 18) || 'Игрок';
      Store.profile.name = v;
      Store.save();
    });

    U.on(U.el('btnResetProfile'), 'click', () => {
      UI.confirm('Сбросить профиль?', 'Инвентарь, кредиты и статистика будут удалены безвозвратно.', () => {
        Store.reset();
        UI.updateCredits();
        UI.renderSettings();
        UI.toast('Профиль сброшен');
      });
    });
  };

  /* -------------------- Статистика -------------------- */

  UI.renderStats = function () {
    const st = Store.profile.stats;
    const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
    const hsr = st.kills ? Math.round((st.headshots / st.kills) * 100) : 0;
    const kd = st.deaths ? (st.kills / st.deaths).toFixed(2) : st.kills.toFixed(2);
    const rows = [
      ['Убийств', st.kills],
      ['В голову', st.headshots + ' (' + hsr + '%)'],
      ['Смертей', st.deaths],
      ['K/D', kd],
      ['Точность', acc + '%'],
      ['Лучшая волна', st.bestWave],
      ['Всего волн', st.waves],
      ['Кейсов открыто', st.casesOpened],
      ['Время в игре', formatTime(st.playtime)],
      ['Предметов', Store.profile.inventory.length],
      ['Стоимость инвентаря', U.fmtMoney(Store.profile.inventory.reduce((a, it) => a + Skins.price(it), 0))],
    ];
    U.el('statsGrid').innerHTML = rows.map(r =>
      '<div class="stat-row"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
  };

  function formatTime(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? h + ' ч ' + m + ' мин' : m + ' мин';
  }

  /* -------------------- Результаты матча -------------------- */

  UI.showResults = function (r) {
    UI.show('results');
    U.el('resTitle').textContent = r.won ? 'ПОБЕДА' : 'МАТЧ ОКОНЧЕН';
    U.el('resTitle').className = 'res-title ' + (r.won ? 'win' : 'lose');
    U.el('resGrid').innerHTML = [
      ['Волна', r.wave],
      ['Убийств', r.kills],
      ['В голову', r.headshots],
      ['Точность', r.accuracy + '%'],
      ['Заработано', U.fmtMoney(r.credits)],
    ].map(x => '<div class="stat-row"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('');
    UI.updateCredits();
  };

  /* -------------------- Утилиты интерфейса -------------------- */

  UI.toast = function (msg) {
    const t = U.el('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(UI._toastT);
    UI._toastT = setTimeout(() => t.classList.remove('show'), 2600);
  };

  UI.confirm = function (title, html, onYes) {
    const m = U.el('confirmModal');
    U.el('confirmTitle').textContent = title;
    U.el('confirmText').innerHTML = html;
    m.classList.add('show');
    const yes = U.el('confirmYes'), no = U.el('confirmNo');
    const close = () => { m.classList.remove('show'); yes.onclick = null; no.onclick = null; };
    yes.onclick = () => { close(); onYes(); };
    no.onclick = () => { Sound.play('uiBack'); close(); };
  };

  global.UI = UI;
})(window);
