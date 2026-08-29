/* ============================================================
   game.js — игрок, управление, стрельба, волны ботов, HUD
   ============================================================ */
(function (global) {
  'use strict';

  const Game = {
    running: false,
    paused: false,
    over: false,
    time: 0,
    lastTs: 0,
    fps: 0, fpsAcc: 0, fpsCount: 0,
    canvas: null, overlay: null, octx: null,
    enemies: [],
    effects: null,
    keys: {},
    mouse: { down: false, rdown: false },
    wave: 0,
    waveState: 'idle',     // idle | fighting | cleared
    waveTimer: 0,
    toSpawn: 0,
    spawnTimer: 0,
    killfeed: [],
    damageMarks: [],
    matchStats: null,
    hitMarker: 0,
    hitMarkerHead: 0,
    flash: 0,
    flashSeed: 0,
    screenShake: 0,
    announce: null,
  };

  /* -------------------- Игрок -------------------- */

  function Player() {
    this.reset();
  }

  Player.prototype.reset = function () {
    const sp = global.GameMap.playerSpawn;
    this.x = sp.x; this.y = sp.y;
    this.dir = sp.dir;
    this.pitch = 0;
    this.fov = Store.settings().fov;
    this.hp = 100; this.armor = 100; this.helmet = true;
    this.money = 0;
    this.dead = false;
    this.crouching = false;
    this.walking = false;
    this.moving = false;
    this.eyeH = 1.7;   // высота глаз в единицах карты
    this.speed = 3.4;
    this.bobPhase = 0;
    this.viewBobY = 0;
    this.stepDist = 0;

    this.weapons = {
      ak47: { ammo: 30, reserve: 90 },
      deagle: { ammo: 7, reserve: 35 },
      knife: { ammo: 0, reserve: 0 },
    };
    this.current = 'ak47';
    this.switching = 0;
    this.pendingSwitch = null;

    this.fireCd = 0;
    this.reloading = 0;
    this.reloadTotal = 0;
    this.shotIndex = 0;
    this.sprayDecay = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.aimOffX = 0;
    this.aimOffY = 0;
    this.ads = false;
    this.adsAmount = 0;

    // состояние модели оружия
    this.vm = { bobX: 0, bobY: 0, swayX: 0, swayY: 0, lowerY: 0, recoilX: 0, recoilY: 0, rot: 0 };
    this.lastDir = this.dir;
    this.knifeSwing = 0;
  };

  Player.prototype.weaponDef = function () { return Weapons.get(this.current); };
  Player.prototype.ammoState = function () { return this.weapons[this.current]; };

  Player.prototype.hurt = function (dmg, fromX, fromY) {
    if (this.dead) return;
    let d = dmg;
    if (this.armor > 0) {
      const absorbed = d * 0.5;
      this.armor = Math.max(0, this.armor - absorbed);
      d -= absorbed;
    }
    this.hp -= d;
    Game.screenShake = Math.min(14, Game.screenShake + d * 0.4);
    Game.damageMarks.push({
      angle: Math.atan2(fromY - this.y, fromX - this.x) - this.dir,
      life: 1.4,
    });
    Sound.play('hurt');
    if (this.hp <= 0) { this.hp = 0; this.dead = true; Game.onPlayerDeath(); }
    Game.updateHUD();
  };

  Player.prototype.heal = function (n) {
    this.hp = U.clamp(this.hp + n, 0, 100);
    Game.updateHUD();
  };

  /* -------------------- Инициализация -------------------- */

  Game.init = function (canvas, overlay) {
    Game.canvas = canvas;
    Game.overlay = overlay;
    Game.octx = overlay.getContext('2d');
    global.GameMap.build();
    Renderer.init(canvas);
    Game.effects = new global.Effects();
    Game.player = new Player();
    global.EnemyFrames.build();
    Game.bindInput();
    Game.resizeOverlay();
    global.addEventListener('resize', () => { Renderer.resize(); Game.resizeOverlay(); });
  };

  Game.resizeOverlay = function () {
    // оверлей рисуется каждый кадр — ограничиваем плотность пикселей
    const dpr = Math.min(global.devicePixelRatio || 1, 1.5);
    const w = Game.overlay.clientWidth || global.innerWidth;
    const h = Game.overlay.clientHeight || global.innerHeight;
    Game.overlay.width = Math.round(w * dpr);
    Game.overlay.height = Math.round(h * dpr);
    Game.octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Game.ow = w; Game.oh = h;
  };

  /* -------------------- Управление -------------------- */

  Game.bindInput = function () {
    const cv = Game.canvas;

    global.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') return;         // обрабатывается через pointerlockchange
      Game.keys[e.code] = true;
      if (!Game.running || Game.paused) return;
      if (['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ControlLeft','KeyR','Tab'].includes(e.code)) e.preventDefault();
      if (e.code === 'Digit1') Game.switchWeapon('ak47');
      if (e.code === 'Digit2') Game.switchWeapon('knife');
      if (e.code === 'Digit3') Game.switchWeapon('deagle');
      if (e.code === 'KeyQ') Game.switchWeapon(Game.player.current === 'ak47' ? 'knife' : 'ak47');
      if (e.code === 'KeyR') Game.startReload();
      if (e.code === 'KeyM') Game.toggleBigMap();
    });
    global.addEventListener('keyup', (e) => { Game.keys[e.code] = false; });

    U.on(cv, 'mousedown', (e) => {
      if (!Game.running || Game.paused) return;
      if (e.button === 0) { Game.mouse.down = true; Game.tryFire(true); }
      if (e.button === 2) { Game.mouse.rdown = true; Game.altAction(true); }
    });
    global.addEventListener('mouseup', (e) => {
      if (e.button === 0) Game.mouse.down = false;
      if (e.button === 2) { Game.mouse.rdown = false; Game.altAction(false); }
    });
    U.on(cv, 'contextmenu', (e) => e.preventDefault());
    U.on(Game.overlay, 'contextmenu', (e) => e.preventDefault());

    global.addEventListener('mousemove', (e) => {
      if (!Game.running || Game.paused || document.pointerLockElement === null) return;
      const s = Store.settings();
      const sens = 0.0022 * s.sensitivity * (Game.player.ads ? 0.6 : 1);
      Game.player.dir += e.movementX * sens;
      // движение мыши вверх (movementY < 0) должно поднимать взгляд,
      // а взгляд вверх — это рост pitch (горизонт опускается по экрану)
      const dy = -e.movementY * sens * 260 * (s.invertY ? -1 : 1);
      Game.player.pitch = U.clamp(Game.player.pitch + dy, -170, 170);
    });

    global.addEventListener('wheel', (e) => {
      if (!Game.running || Game.paused) return;
      const order = ['ak47', 'knife', 'deagle'];
      let i = order.indexOf(Game.player.current);
      i = (i + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
      Game.switchWeapon(order[i]);
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      if (!Game.running) return;
      if (document.pointerLockElement === null && !Game.over) Game.setPaused(true);
    });
  };

  Game.requestLock = function () {
    const cv = Game.canvas;
    if (cv.requestPointerLock) {
      const r = cv.requestPointerLock();
      if (r && typeof r.catch === 'function') r.catch(() => {});
    }
  };

  /* -------------------- Запуск матча -------------------- */

  Game.start = function () {
    Game.player.reset();
    Game.player.fov = Store.settings().fov;
    Game.enemies.length = 0;
    Game.effects.clear();
    Game.killfeed.length = 0;
    Game.damageMarks.length = 0;
    Game.wave = 0;
    Game.waveState = 'idle';
    Game.waveTimer = 2.0;
    Game.over = false;
    Game.paused = false;
    Game.running = true;
    Game.time = 0;
    Game.matchStats = { kills: 0, headshots: 0, shots: 0, hits: 0, earned: 0, waves: 0, start: Date.now() };
    Game.announce = { text: 'РАУНД НАЧАЛСЯ', sub: 'Карта: de_mirage', life: 2.5 };
    Sound.play('roundStart');
    Sound.stopMusic();
    Game.updateHUD();
    Game.lastTs = performance.now();
    Game.requestLock();
    requestAnimationFrame(Game.loop);
  };

  Game.stop = function () {
    Game.running = false;
    if (document.pointerLockElement) document.exitPointerLock();
  };

  Game.setPaused = function (v) {
    Game.paused = v;
    const menu = U.el('pauseMenu');
    if (v) {
      menu.classList.add('show');
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      menu.classList.remove('show');
      Game.requestLock();
      Game.lastTs = performance.now();
    }
  };

  /* -------------------- Волны -------------------- */

  Game.startWave = function () {
    Game.wave++;
    Game.waveState = 'fighting';
    const w = Game.wave;
    Game.toSpawn = Math.min(3 + w, 14);
    Game.spawnTimer = 0;
    Game.player.armor = Math.max(Game.player.armor, 100);
    Game.player.weapons.ak47.reserve = Weapons.get('ak47').reserveMax;
    Game.player.weapons.deagle.reserve = Weapons.get('deagle').reserveMax;
    Game.announce = { text: 'ВОЛНА ' + w, sub: Game.toSpawn + ' противников', life: 2.2 };
    Sound.play('roundStart');
    Game.updateHUD();
  };

  Game.waveParams = function () {
    const w = Game.wave;
    return {
      hp: 100 + Math.floor(w / 3) * 15,
      armor: w > 3 ? 50 : 0,
      accuracy: U.clamp(0.34 + w * 0.028, 0.3, 0.72),
      damage: U.clamp(9 + w * 1.15, 9, 25),
      speed: U.clamp(1.75 + w * 0.05, 1.75, 2.9),
      reactTime: U.clamp(0.6 - w * 0.03, 0.18, 0.6),
      maxAlive: Math.min(4 + Math.floor(w / 2), 9),
    };
  };

  Game.spawnEnemy = function () {
    const prm = Game.waveParams();
    const p = global.GameMap.randomSpawnAwayFrom(Game.player.x, Game.player.y, 14);
    const e = new global.Enemy(p.x, p.y, {
      team: Math.random() < 0.75 ? 'ct' : 't',
      hp: prm.hp, armor: prm.armor, accuracy: prm.accuracy,
      damage: prm.damage, speed: prm.speed, reactTime: prm.reactTime,
    });
    Game.enemies.push(e);
  };

  Game.aliveCount = function () {
    let n = 0;
    for (const e of Game.enemies) if (!e.dead) n++;
    return n;
  };

  /* -------------------- Стрельба -------------------- */

  Game.switchWeapon = function (id) {
    const p = Game.player;
    if (p.current === id || p.switching > 0 || p.dead) return;
    p.pendingSwitch = id;
    p.switching = 0.42;
    p.reloading = 0;
    Sound.play('boltPull');
  };

  Game.startReload = function () {
    const p = Game.player;
    const def = p.weaponDef();
    if (def.type === 'melee' || p.reloading > 0 || p.switching > 0 || p.dead) return;
    const st = p.ammoState();
    if (st.ammo >= def.magSize || st.reserve <= 0) return;
    p.reloading = def.reloadTime;
    p.reloadTotal = def.reloadTime;
    Sound.play('magOut');
    setTimeout(() => { if (Game.running) Sound.play('magIn'); }, def.reloadTime * 500);
    setTimeout(() => { if (Game.running) Sound.play('boltPull'); }, def.reloadTime * 850);
  };

  Game.altAction = function (down) {
    const p = Game.player;
    if (p.dead) return;
    if (p.current === 'knife') {
      if (down) Game.tryFire(true, true);
    } else {
      p.ads = down;
    }
  };

  Game.tryFire = function (pressed, alt) {
    const p = Game.player;
    if (p.dead || Game.paused || !Game.running) return;
    if (p.fireCd > 0 || p.switching > 0) return;
    const def = p.weaponDef();

    if (def.type === 'melee') {
      p.fireCd = alt ? def.altDelay : def.fireDelay;
      p.knifeSwing = alt ? 0.34 : 0.2;
      Sound.play('knifeSwing');
      Game.knifeAttack(alt);
      return;
    }

    if (p.reloading > 0) return;
    const st = p.ammoState();
    if (st.ammo <= 0) {
      Sound.play('empty');
      p.fireCd = 0.2;
      if (st.reserve > 0) Game.startReload();
      return;
    }

    st.ammo--;
    p.fireCd = def.fireDelay;
    Game.matchStats.shots++;
    Store.profile.stats.shots++;
    Sound.play(def.sound);
    Game.flash = 0.055;
    Game.flashSeed = Math.random();
    Game.screenShake = Math.min(10, Game.screenShake + def.recoilKick * 0.5);

    // Разброс + паттерн отдачи
    const pat = def.pattern[Math.min(p.shotIndex, def.pattern.length - 1)];
    p.shotIndex++;
    p.sprayDecay = 0.35;

    let spread = def.spreadBase;
    if (p.moving) spread += def.spreadMove * (p.walking ? 0.35 : 1);
    if (p.crouching) spread *= 0.6;
    if (p.ads) spread *= def.spreadAds;
    const rndA = Math.random() * Math.PI * 2;
    const rndR = Math.random() * spread;

    const degX = pat[0] * (p.ads ? 0.75 : 1) + Math.cos(rndA) * rndR;
    const degY = pat[1] * (p.ads ? 0.75 : 1) + Math.sin(rndA) * rndR;

    Game.hitscan(degX, degY, def);

    // визуальная отдача (камера и модель)
    p.recoilPitch += def.recoilKick * 0.55;
    p.recoilYaw += (Math.random() - 0.5) * def.recoilKick * 0.12;
    p.vm.recoilX += 5;
    p.vm.recoilY += 9;

    Game.updateHUD();
  };

  // Перевод углового смещения в экранные пиксели рендера.
  // По горизонтали масштаб задаётся полем зрения, по вертикали — высотой кадра.
  function degToPxX(deg) {
    const halfFov = Game.player.fov / 2;
    return (Renderer.W / 2) * (Math.tan(deg * Math.PI / 180) / Math.tan(halfFov * Math.PI / 180));
  }
  function degToPxY(deg) {
    return Renderer.H * Math.tan(deg * Math.PI / 180);
  }

  Game.hitscan = function (degX, degY, def) {
    const W = Renderer.W, H = Renderer.H;
    const p = Game.player;
    // Прицел закреплён в центре экрана, пули уходят от него по паттерну отдачи
    // (отрицательный degY = выше по экрану).
    const aimX = W / 2 + degToPxX(degX);
    const aimYpx = H / 2 + degToPxY(degY);

    let best = null, bestD = Infinity;
    for (const e of Game.enemies) {
      if (e.dead || !e._screen) continue;
      const s = e._screen;
      if (aimX < s.x1 || aimX > s.x2 || aimYpx < s.y1 || aimYpx > s.y2) continue;
      if (s.d > def.range) continue;
      const col = U.clamp(Math.round(aimX), 0, W - 1);
      if (Renderer.zbuf && s.d > Renderer.zbuf[col]) continue;  // за стеной
      if (s.d < bestD) { bestD = s.d; best = e; }
    }

    if (!best) {
      // след пули в стену
      const ang = p.dir + degX * Math.PI / 180;
      Game.effects.bulletMiss(p.x, p.y, ang);
      return;
    }

    const s = best._screen;
    const rel = (aimYpx - s.y1) / Math.max(1, s.y2 - s.y1);
    const head = rel < 0.22;
    const legs = rel > 0.78;

    let dmg = def.damage;
    if (head) dmg *= def.headMult;
    else if (legs) dmg *= def.legMult;
    dmg *= Math.pow(def.falloff, Math.max(0, bestD - 8));

    Game.matchStats.hits++;
    Store.profile.stats.hits++;
    Game.effects.blood(best.x, best.y, head ? 16 : 9);

    const killed = best.takeDamage(dmg, p.x, p.y);
    Game.hitMarker = 0.25;
    Game.hitMarkerHead = head ? 1 : 0;
    Sound.play(head ? 'headshot' : 'hitMarker');
    if (killed) Game.onKill(best, def, head);
  };

  Game.knifeAttack = function (alt) {
    const p = Game.player;
    const def = Weapons.get('knife');
    let best = null, bestD = Infinity;
    for (const e of Game.enemies) {
      if (e.dead) continue;
      const d = U.dist(p.x, p.y, e.x, e.y);
      if (d > def.range) continue;
      const ang = Math.atan2(e.y - p.y, e.x - p.x);
      if (Math.abs(U.angleDiff(p.dir, ang)) > 0.7) continue;
      if (!global.GameMap.lineOfSight(p.x, p.y, e.x, e.y)) continue;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;

    // Удар в спину — смотрим, куда повёрнут бот
    const toPlayer = Math.atan2(p.y - best.y, p.x - best.x);
    const back = Math.abs(U.angleDiff(best.angle, toPlayer)) > 2.0;
    let dmg = back ? (alt ? def.altBackstab : def.backstab) : (alt ? def.altDamage : def.damage);

    Sound.play('knifeHit');
    Game.effects.blood(best.x, best.y, 14);
    Game.hitMarker = 0.25;
    Game.hitMarkerHead = back ? 1 : 0;
    Game.matchStats.hits++;
    const killed = best.takeDamage(dmg, p.x, p.y);
    if (killed) Game.onKill(best, def, back);
  };

  Game.onKill = function (enemy, def, head) {
    const p = Game.player;
    const reward = def.killReward + (head ? 100 : 0);
    p.money += reward;
    Game.matchStats.kills++;
    Game.matchStats.earned += reward;
    if (head) Game.matchStats.headshots++;
    Store.profile.stats.kills++;
    if (head) Store.profile.stats.headshots++;
    Sound.play('die');
    Game.killfeed.unshift({
      text: (Store.profile.name || 'Игрок') + '  ✖  Бот',
      weapon: def.name, head, life: 4.5,
    });
    if (Game.killfeed.length > 5) Game.killfeed.pop();
    Game.addFloat('+' + U.fmtMoney(reward), head ? '#ffd54a' : '#4bd964');
    Game.updateHUD();
  };

  Game.floats = [];
  Game.addFloat = function (text, color) {
    Game.floats.push({ text, color, life: 1.2, y: 0 });
    if (Game.floats.length > 6) Game.floats.shift();
  };

  Game.onPlayerDeath = function () {
    Store.profile.stats.deaths++;
    Game.over = true;
    Sound.play('roundLose');
    setTimeout(() => Game.endMatch(false), 1600);
  };

  // Досрочный выход в меню: награда начисляется, экран результатов не показываем
  Game.leaveMatch = function () {
    if (!Game.running) return;
    Game.running = false;
    Game.paused = false;
    U.el('pauseMenu').classList.remove('show');
    if (document.pointerLockElement) document.exitPointerLock();
    const st = Game.matchStats;
    if (st) {
      Store.addCredits(Math.round(st.earned));
      Store.profile.stats.waves += Game.wave;
      Store.profile.stats.bestWave = Math.max(Store.profile.stats.bestWave, Math.max(0, Game.wave - 1));
      Store.profile.stats.playtime += Math.round((Date.now() - st.start) / 1000);
      Store.save();
    }
    global.UI.updateCredits();
  };

  Game.endMatch = function (won) {
    Game.running = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const st = Game.matchStats;
    st.waves = Game.wave;
    const credits = Math.round(st.earned);
    Store.addCredits(credits);
    Store.profile.stats.waves += Game.wave;
    Store.profile.stats.bestWave = Math.max(Store.profile.stats.bestWave, Game.wave - (won ? 0 : 1));
    Store.profile.stats.playtime += Math.round((Date.now() - st.start) / 1000);
    Store.save();
    global.UI.showResults({
      won,
      wave: Game.wave,
      kills: st.kills,
      headshots: st.headshots,
      accuracy: st.shots ? Math.round((st.hits / st.shots) * 100) : 0,
      credits,
    });
  };

  /* -------------------- Обновление -------------------- */

  Game.update = function (dt) {
    const p = Game.player;
    const s = Store.settings();

    if (!p.dead) {
      // --- движение ---
      p.crouching = !!Game.keys['ControlLeft'] || !!Game.keys['KeyC'];
      p.walking = !!Game.keys['ShiftLeft'];
      let mx = 0, my = 0;
      if (Game.keys['KeyW']) my += 1;
      if (Game.keys['KeyS']) my -= 1;
      if (Game.keys['KeyD']) mx += 1;
      if (Game.keys['KeyA']) mx -= 1;

      const len = Math.hypot(mx, my);
      p.moving = len > 0;
      if (len > 0) { mx /= len; my /= len; }

      const def = p.weaponDef();
      let speed = p.speed * def.moveMult;
      if (p.crouching) speed *= 0.52;
      else if (p.walking) speed *= 0.55;
      if (p.ads) speed *= def.adsMult;
      if (p.reloading > 0) speed *= 0.92;

      const fx = Math.cos(p.dir), fy = Math.sin(p.dir);
      const rx = -fy, ry = fx;
      const vx = (fx * my + rx * mx) * speed;
      const vy = (fy * my + ry * mx) * speed;

      const M = global.GameMap;
      const r = 0.24;
      const nx = p.x + vx * dt, ny = p.y + vy * dt;
      if (!M.isSolid(nx + Math.sign(vx) * r, p.y)) p.x = nx;
      if (!M.isSolid(p.x, ny + Math.sign(vy) * r)) p.y = ny;

      // шаги
      if (p.moving) {
        p.stepDist += Math.hypot(vx, vy) * dt;
        const stride = p.walking ? 1.5 : 1.1;
        if (p.stepDist > stride) {
          p.stepDist = 0;
          Sound.play('step', !p.walking && !p.crouching);
        }
      }

      // высота глаз (присед)
      p.eyeH = U.approach(p.eyeH, p.crouching ? 1.05 : 1.7, 12, dt);

      // покачивание
      if (s.viewmodelBob && p.moving) {
        p.bobPhase += dt * (p.walking ? 6 : 11) * (p.crouching ? 0.6 : 1);
      } else {
        p.bobPhase = U.approach(p.bobPhase % (Math.PI * 2), 0, 6, dt);
      }
      const bobAmp = p.moving ? (p.walking ? 2.5 : 6) : 0;
      p.viewBobY = Math.sin(p.bobPhase * 2) * bobAmp * 0.35;

      // --- перезарядка / смена оружия ---
      if (p.switching > 0) {
        p.switching -= dt;
        const half = 0.21;
        if (p.pendingSwitch && p.switching <= half) {
          p.current = p.pendingSwitch;
          p.pendingSwitch = null;
          p.shotIndex = 0;
          Game.updateHUD();
        }
        if (p.switching <= 0) p.switching = 0;
      }

      if (p.reloading > 0) {
        p.reloading -= dt;
        if (p.reloading <= 0) {
          p.reloading = 0;
          const st = p.ammoState();
          const d2 = p.weaponDef();
          const need = d2.magSize - st.ammo;
          const take = Math.min(need, st.reserve);
          st.ammo += take; st.reserve -= take;
          p.shotIndex = 0;
          Game.updateHUD();
        }
      }

      // --- авто-огонь ---
      if (p.fireCd > 0) p.fireCd -= dt;
      const def2 = p.weaponDef();
      if (Game.mouse.down && def2.auto && p.fireCd <= 0) Game.tryFire(false);
      if (Game.mouse.down && !def2.auto && def2.type === 'melee' && p.fireCd <= 0) Game.tryFire(false);

      // --- восстановление отдачи ---
      if (!Game.mouse.down || p.fireCd <= 0) {
        p.sprayDecay -= dt;
        if (p.sprayDecay <= 0 && p.shotIndex > 0) {
          p.shotIndex = Math.max(0, p.shotIndex - Math.ceil(dt * 22));
        }
      }
      p.recoilPitch = U.approach(p.recoilPitch, 0, 9, dt);
      p.recoilYaw = U.approach(p.recoilYaw, 0, 9, dt);

      // прицеливание
      p.adsAmount = U.approach(p.adsAmount, p.ads ? 1 : 0, 14, dt);
      const targetFov = s.fov - p.adsAmount * (p.current === 'deagle' ? 18 : 22);
      p.fov = U.approach(p.fov, targetFov, 14, dt);

      if (p.knifeSwing > 0) p.knifeSwing -= dt;

      // модель оружия: покачивание и инерция
      const vmBobX = Math.sin(p.bobPhase) * bobAmp * 1.6;
      const vmBobY = Math.abs(Math.cos(p.bobPhase)) * bobAmp * 1.1;
      p.vm.bobX = U.approach(p.vm.bobX, vmBobX, 14, dt);
      p.vm.bobY = U.approach(p.vm.bobY, vmBobY, 14, dt);
      const dirDelta = U.angleDiff(p.lastDir, p.dir);
      p.lastDir = p.dir;
      p.vm.swayX = U.approach(p.vm.swayX, U.clamp(-dirDelta * 320, -34, 34), 9, dt);
      p.vm.swayY = U.approach(p.vm.swayY, U.clamp(p.pitch * 0.06, -14, 14) + (p.crouching ? 8 : 0), 9, dt);
      p.vm.recoilX = U.approach(p.vm.recoilX, 0, 13, dt);
      p.vm.recoilY = U.approach(p.vm.recoilY, 0, 13, dt);

      let lower = 0;
      if (p.switching > 0) lower = (1 - Math.abs(p.switching - 0.21) / 0.21) * 130;
      if (p.reloading > 0) {
        const t = 1 - p.reloading / p.reloadTotal;
        lower = Math.sin(t * Math.PI) * 90;
        p.vm.rot = Math.sin(t * Math.PI) * 0.35;
      } else if (p.knifeSwing > 0) {
        p.vm.rot = -Math.sin((1 - p.knifeSwing / 0.2) * Math.PI) * 0.9;
        lower = -Math.sin((1 - p.knifeSwing / 0.2) * Math.PI) * 40;
      } else {
        p.vm.rot = U.approach(p.vm.rot, 0, 12, dt);
      }
      p.vm.lowerY = U.approach(p.vm.lowerY, lower + p.adsAmount * -6, 16, dt);
    }

    // --- враги ---
    for (const e of Game.enemies) e.update(dt, Game);
    // уборка трупов
    for (let i = Game.enemies.length - 1; i >= 0; i--) {
      if (Game.enemies[i].dead && Game.enemies[i].deadTimer > 20) Game.enemies.splice(i, 1);
    }

    Game.effects.update(dt);

    // --- волны ---
    if (!p.dead) {
      if (Game.waveState === 'idle') {
        Game.waveTimer -= dt;
        if (Game.waveTimer <= 0) Game.startWave();
      } else if (Game.waveState === 'fighting') {
        const prm = Game.waveParams();
        Game.spawnTimer -= dt;
        if (Game.toSpawn > 0 && Game.aliveCount() < prm.maxAlive && Game.spawnTimer <= 0) {
          Game.spawnEnemy();
          Game.toSpawn--;
          Game.spawnTimer = U.rand(0.6, 1.6);
        }
        if (Game.toSpawn === 0 && Game.aliveCount() === 0) {
          Game.waveState = 'cleared';
          Game.waveTimer = 4.0;
          const bonus = 500 + Game.wave * 150;
          p.money += bonus;
          Game.matchStats.earned += bonus;
          p.heal(25);
          Game.announce = { text: 'ВОЛНА ' + Game.wave + ' ЗАЧИЩЕНА', sub: 'Бонус ' + U.fmtMoney(bonus), life: 3 };
          Sound.play('roundWin');
          Game.updateHUD();
        }
      } else if (Game.waveState === 'cleared') {
        Game.waveTimer -= dt;
        if (Game.waveTimer <= 0) Game.startWave();
      }
    }

    // --- таймеры HUD ---
    if (Game.hitMarker > 0) Game.hitMarker -= dt;
    if (Game.flash > 0) Game.flash -= dt;
    if (Game.screenShake > 0) Game.screenShake = Math.max(0, Game.screenShake - dt * 26);
    if (Game.announce) { Game.announce.life -= dt; if (Game.announce.life <= 0) Game.announce = null; }
    for (let i = Game.killfeed.length - 1; i >= 0; i--) {
      Game.killfeed[i].life -= dt;
      if (Game.killfeed[i].life <= 0) Game.killfeed.splice(i, 1);
    }
    for (let i = Game.damageMarks.length - 1; i >= 0; i--) {
      Game.damageMarks[i].life -= dt;
      if (Game.damageMarks[i].life <= 0) Game.damageMarks.splice(i, 1);
    }
    for (let i = Game.floats.length - 1; i >= 0; i--) {
      Game.floats[i].life -= dt;
      Game.floats[i].y += dt * 34;
      if (Game.floats[i].life <= 0) Game.floats.splice(i, 1);
    }

    Game.time += dt;
  };

  /* -------------------- Отрисовка оверлея -------------------- */

  Game.drawOverlay = function () {
    const g = Game.octx;
    const W = Game.ow, H = Game.oh;
    const p = Game.player;
    const s = Store.settings();
    g.clearRect(0, 0, W, H);

    // модель оружия
    if (!p.dead) {
      const skin = Store.equippedSkin(p.current);
      const item = Game.equippedItem(p.current);
      const wear = item ? item.float : 0.05;
      const st = {
        bobX: p.vm.bobX, bobY: p.vm.bobY,
        swayX: p.vm.swayX, swayY: p.vm.swayY,
        recoilX: p.vm.recoilX, recoilY: p.vm.recoilY,
        lowerY: p.vm.lowerY, rot: p.vm.rot,
      };
      Weapons.drawViewmodel(g, p.current, skin, wear, W, H, st);

      // вспышка выстрела
      if (Game.flash > 0 && p.current !== 'knife') {
        const mp = Weapons.muzzlePoint(p.current, W, H, st);
        Weapons.drawMuzzleFlash(g, mp.x, mp.y, 34 * (Game.flash / 0.055), Game.flashSeed);
        g.save();
        g.globalAlpha = Game.flash * 4;
        const rg = g.createRadialGradient(mp.x, mp.y, 10, mp.x, mp.y, W * 0.5);
        rg.addColorStop(0, 'rgba(255,220,150,0.28)');
        rg.addColorStop(1, 'rgba(255,180,80,0)');
        g.fillStyle = rg;
        g.fillRect(0, 0, W, H);
        g.restore();
      }
    }

    // прицел
    if (!p.dead && p.adsAmount < 0.8) {
      const def = p.weaponDef();
      let spread = 0;
      if (def.type !== 'melee') {
        spread = def.spreadBase * 2;
        if (p.moving) spread += def.spreadMove * (p.walking ? 0.35 : 1) * 2.4;
        if (p.crouching) spread *= 0.6;
        spread += Math.min(p.shotIndex, 12) * 1.6;
      }
      Renderer.drawCrosshair(g, W, H, W / 2, H / 2, spread,
        s.crosshairColor, s.crosshairSize, Game.hitMarker > 0 ? (Game.hitMarkerHead ? 1 : 0.3) : 0);
    }

    // прицельная марка при ADS
    if (p.adsAmount > 0.05 && p.current !== 'knife') {
      g.save();
      g.globalAlpha = p.adsAmount * 0.85;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.lineWidth = 2;
      const hy = H / 2;
      g.beginPath(); g.moveTo(W / 2 - 60, hy); g.lineTo(W / 2 - 8, hy);
      g.moveTo(W / 2 + 8, hy); g.lineTo(W / 2 + 60, hy);
      g.moveTo(W / 2, hy - 60); g.lineTo(W / 2, hy - 8);
      g.stroke();
      g.restore();
    }

    // мини-карта
    const mmSize = Math.min(200, Math.max(130, W * 0.15));
    Renderer.drawMinimap(g, Game, 18, 18, mmSize, Game.bigMap ? 44 : 20);

    // указатели урона
    Game.damageMarks.forEach(d => {
      g.save();
      g.translate(W / 2, H / 2);
      g.rotate(d.angle + Math.PI / 2);
      g.globalAlpha = U.clamp(d.life, 0, 1) * 0.85;
      g.fillStyle = '#ff3b30';
      g.beginPath();
      g.moveTo(0, -H * 0.19);
      g.lineTo(-16, -H * 0.19 + 22);
      g.lineTo(16, -H * 0.19 + 22);
      g.closePath();
      g.fill();
      g.restore();
    });

    // всплывающие награды
    g.save();
    g.font = '600 20px Rajdhani, sans-serif';
    g.textAlign = 'center';
    Game.floats.forEach((f, i) => {
      g.globalAlpha = U.clamp(f.life, 0, 1);
      g.fillStyle = f.color;
      g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 4;
      g.fillText(f.text, W / 2 + 110, H / 2 - 40 - f.y - i * 4);
    });
    g.restore();

    // объявление волны
    if (Game.announce) {
      const a = U.clamp(Game.announce.life, 0, 1);
      g.save();
      g.globalAlpha = a;
      g.textAlign = 'center';
      g.fillStyle = '#ffcc4a';
      g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 8;
      g.font = '700 40px Rajdhani, sans-serif';
      g.fillText(Game.announce.text, W / 2, H * 0.26);
      g.font = '500 20px Rajdhani, sans-serif';
      g.fillStyle = '#e8e2d4';
      g.fillText(Game.announce.sub, W / 2, H * 0.26 + 30);
      g.restore();
    }

    // урон/низкое здоровье — виньетка
    const hurtAmt = 1 - U.clamp(p.hp / 100, 0, 1);
    const dmgRecent = Game.damageMarks.length ? U.clamp(Game.damageMarks[Game.damageMarks.length - 1].life / 1.4, 0, 1) : 0;
    const vig = Math.max(hurtAmt * 0.7, dmgRecent * 0.55);
    if (vig > 0.02) {
      const rg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.22, W / 2, H / 2, Math.max(W, H) * 0.72);
      rg.addColorStop(0, 'rgba(160,0,0,0)');
      rg.addColorStop(1, 'rgba(150,0,0,' + vig.toFixed(3) + ')');
      g.fillStyle = rg;
      g.fillRect(0, 0, W, H);
    }

    if (p.dead) {
      g.fillStyle = 'rgba(20,0,0,0.55)';
      g.fillRect(0, 0, W, H);
      g.save();
      g.textAlign = 'center';
      g.fillStyle = '#ff4b4b';
      g.font = '700 54px Rajdhani, sans-serif';
      g.fillText('ВЫ УБИТЫ', W / 2, H / 2);
      g.restore();
    }
  };

  Game.equippedItem = function (weapon) {
    const skinId = Store.profile.equipped[weapon];
    return Store.profile.inventory.find(it => it.skinId === skinId) || null;
  };

  Game.toggleBigMap = function () { Game.bigMap = !Game.bigMap; };

  /* -------------------- HUD (DOM) -------------------- */

  Game.updateHUD = function () {
    const p = Game.player;
    if (!p) return;
    const def = p.weaponDef();
    const st = p.ammoState();
    U.el('hudHp').textContent = Math.ceil(p.hp);
    U.el('hudArmor').textContent = Math.ceil(p.armor);
    U.el('hudMoney').textContent = U.fmtMoney(p.money);
    U.el('hudWave').textContent = Game.wave;
    U.el('hudKills').textContent = Game.matchStats ? Game.matchStats.kills : 0;
    U.el('hudEnemies').textContent = Game.aliveCount() + (Game.toSpawn > 0 ? ' (+' + Game.toSpawn + ')' : '');
    U.el('hudWeapon').textContent = def.name;
    const skin = Store.equippedSkin(p.current);
    U.el('hudSkin').textContent = skin && !skin.stock ? skin.name : '';
    if (def.type === 'melee') {
      U.el('hudAmmo').innerHTML = '<span class="ammo-main">—</span>';
    } else {
      U.el('hudAmmo').innerHTML = '<span class="ammo-main' + (st.ammo <= def.magSize * 0.2 ? ' low' : '') + '">' +
        st.ammo + '</span><span class="ammo-res">/ ' + st.reserve + '</span>';
    }
    const hpBar = U.el('hudHpBar');
    if (hpBar) hpBar.style.width = U.clamp(p.hp, 0, 100) + '%';
    const arBar = U.el('hudArmorBar');
    if (arBar) arBar.style.width = U.clamp(p.armor, 0, 100) + '%';
    U.el('hudZone').textContent = global.GameMap.zoneNameAt(p.x, p.y);

    // килфид
    const kf = U.el('killfeed');
    kf.innerHTML = Game.killfeed.map(k =>
      '<div class="kf-row"><span class="kf-me">' + U.escapeHtml(Store.profile.name || 'Игрок') + '</span>' +
      '<span class="kf-w">' + U.escapeHtml(k.weapon) + (k.head ? ' ⌖' : '') + '</span>' +
      '<span class="kf-them">Бот</span></div>'
    ).join('');
  };

  /* -------------------- Цикл -------------------- */

  Game.loop = function (ts) {
    if (!Game.running) return;
    let dt = (ts - Game.lastTs) / 1000;
    Game.lastTs = ts;
    if (dt > 0.1) dt = 0.1;

    if (!Game.paused) {
      Game.update(dt);
      // применяем визуальную отдачу к камере
      const p = Game.player;
      const shake = Game.screenShake;
      const shx = (Math.random() - 0.5) * shake * 0.5;
      const shy = (Math.random() - 0.5) * shake * 0.5;
      const savedPitch = p.pitch, savedDir = p.dir;
      p.pitch += p.recoilPitch * 2.6 + shy;
      p.dir += p.recoilYaw * 0.01 + shx * 0.0006;
      Renderer.render(Game);
      p.pitch = savedPitch; p.dir = savedDir;
      Game.drawOverlay();

      // FPS
      Game.fpsAcc += dt; Game.fpsCount++;
      if (Game.fpsAcc > 0.5) {
        Game.fps = Math.round(Game.fpsCount / Game.fpsAcc);
        Game.fpsAcc = 0; Game.fpsCount = 0;
        const el = U.el('fpsCounter');
        if (el) { el.textContent = Game.fps + ' FPS'; el.style.display = Store.settings().showFps ? 'block' : 'none'; }
      }
      Game.hudTimer = (Game.hudTimer || 0) + dt;
      if (Game.hudTimer > 0.12) { Game.hudTimer = 0; Game.updateHUD(); }
    }

    requestAnimationFrame(Game.loop);
  };

  global.Game = Game;
})(window);
