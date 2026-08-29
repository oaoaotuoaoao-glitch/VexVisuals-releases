/* ============================================================
   main.js — точка входа, связывание интерфейса и игры
   ============================================================ */
(function (global) {
  'use strict';

  function boot() {
    Store.load();
    Tex.build();

    const canvas = U.el('game');
    const overlay = U.el('overlay');
    Game.init(canvas, overlay);
    Renderer.setQuality(Store.settings().quality);

    // Звук
    Sound.init();
    Sound.setVolume(Store.settings().volume);
    Sound.setSfx(Store.settings().sfx);
    Sound.setMusic(Store.settings().music);

    UI.bindSettings();
    wireNav();
    UI.show('menu');

    // первый клик разблокирует WebAudio в браузере
    const unlock = () => { Sound.resume(); Sound.startMusic(); document.removeEventListener('pointerdown', unlock); };
    document.addEventListener('pointerdown', unlock);

    U.el('loader').classList.add('hidden');
  }

  function wireNav() {
    // кнопки с data-goto переключают экраны
    U.qsa('[data-goto]').forEach(btn => {
      U.on(btn, 'click', () => {
        const target = btn.dataset.goto;
        Sound.play(target === 'menu' ? 'uiBack' : 'uiClick');
        // уход из активного матча — награда сохраняется
        if (Game.running && target !== 'settings' && target !== 'game') Game.leaveMatch();
        UI.show(target);
      });
      U.on(btn, 'mouseenter', () => Sound.play('uiHover'));
    });

    // Играть
    U.on(U.el('btnPlay'), 'click', () => {
      Sound.play('uiClick');
      UI.show('game');
      setTimeout(() => Game.start(), 60);
    });

    // Фильтры инвентаря
    U.qsa('#invFilters .chip').forEach(c => U.on(c, 'click', () => {
      UI.invFilter = c.dataset.filter;
      Sound.play('uiClick');
      UI.renderInventory();
    }));
    U.qsa('#invSorts .chip').forEach(c => U.on(c, 'click', () => {
      UI.invSort = c.dataset.sort;
      Sound.play('uiClick');
      UI.renderInventory();
    }));

    // Модалка кейса
    U.on(U.el('caseModalClose'), 'click', () => {
      if (UI.rouletteBusy) return;
      Sound.play('uiBack');
      UI.closeCase();
    });

    // Пауза
    U.on(U.el('btnResume'), 'click', () => { Sound.play('uiClick'); Game.setPaused(false); });
    U.on(U.el('btnPauseSettings'), 'click', () => {
      Sound.play('uiClick');
      U.el('pauseMenu').classList.remove('show');
      UI.show('settings');          // матч остаётся на паузе
    });
    U.on(U.el('btnBackToMatch'), 'click', () => {
      Sound.play('uiClick');
      UI.show('game');
      Game.setPaused(false);
    });
    U.on(U.el('btnQuitMatch'), 'click', () => {
      Sound.play('uiBack');
      U.el('pauseMenu').classList.remove('show');
      Game.endMatch(false);
    });

    // Результаты
    U.on(U.el('btnPlayAgain'), 'click', () => {
      Sound.play('uiClick');
      UI.show('game');
      setTimeout(() => Game.start(), 60);
    });

    // Возобновление указателя по клику в игре
    U.on(U.el('overlay'), 'click', () => {
      if (Game.running && Game.paused) Game.setPaused(false);
      else if (Game.running && !document.pointerLockElement) Game.requestLock();
    });

    // Esc
    global.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (U.el('caseModal').classList.contains('show') && !UI.rouletteBusy) { UI.closeCase(); return; }
      if (U.el('confirmModal').classList.contains('show')) { U.el('confirmModal').classList.remove('show'); return; }
      if (Game.running && UI.screen === 'settings') { UI.show('game'); Game.setPaused(false); return; }
      if (Game.running && UI.screen !== 'game') { Game.leaveMatch(); UI.show('menu'); return; }
      if (Game.running && !Game.paused) { Game.setPaused(true); return; }
      if (Game.running && Game.paused) { Game.setPaused(false); return; }
      if (UI.screen !== 'menu') UI.show('menu');
    });

    // Табло по Tab
    global.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && Game.running) { e.preventDefault(); U.el('scoreboard').classList.add('show'); updateScoreboard(); }
    });
    global.addEventListener('keyup', (e) => {
      if (e.code === 'Tab') U.el('scoreboard').classList.remove('show');
    });
  }

  function updateScoreboard() {
    const st = Game.matchStats || { kills: 0, headshots: 0, shots: 0, hits: 0, earned: 0 };
    const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
    U.el('sbRows').innerHTML =
      '<div class="sb-row header"><span>Игрок</span><span>Убийств</span><span>В голову</span><span>Точность</span><span>Деньги</span></div>' +
      '<div class="sb-row me"><span>' + U.escapeHtml(Store.profile.name) + '</span><span>' + st.kills +
      '</span><span>' + st.headshots + '</span><span>' + acc + '%</span><span>' + U.fmtMoney(Game.player.money) + '</span></div>' +
      '<div class="sb-row"><span>Боты (волна ' + Game.wave + ')</span><span>' + Store.profile.stats.deaths +
      '</span><span>—</span><span>—</span><span>—</span></div>';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
