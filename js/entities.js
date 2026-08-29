/* ============================================================
   entities.js — боты (спрайты + ИИ), частицы, декали
   ============================================================ */
(function (global) {
  'use strict';

  const SW = 96, SH = 128;   // размер кадра спрайта
  const frames = {};          // frames[team][pose] = canvas

  function C(w, h) { return global.Tex.makeCanvas(w, h); }

  const TEAM = {
    ct: { suit: '#4a5a72', vest: '#2f3b4d', skin: '#d2a077', helm: '#6b7b93', accent: '#9fc0e8', boots: '#20242b' },
    t:  { suit: '#8a7148', vest: '#5c4a2c', skin: '#c98d5e', helm: '#3a3226', accent: '#d9b26a', boots: '#2a231a' },
  };

  function drawSoldier(g, team, pose, t) {
    const c = TEAM[team];
    const cx = SW / 2;
    g.clearRect(0, 0, SW, SH);

    const walk = pose === 'walk0' ? 1 : pose === 'walk1' ? -1 : 0;
    const dead = pose === 'dead';

    if (dead) {
      // Лежащее тело
      g.save();
      g.translate(cx, SH - 18);
      g.rotate(-Math.PI / 2 * 0.92);
      g.scale(0.9, 0.9);
      g.translate(-cx, -(SH - 18));
      drawStanding(g, c, 0, false);
      g.restore();
      // лужа крови
      g.fillStyle = 'rgba(120,10,10,0.55)';
      g.beginPath();
      g.ellipse(cx, SH - 10, 34, 9, 0, 0, Math.PI * 2);
      g.fill();
      return;
    }

    drawStanding(g, c, walk, pose === 'shoot');
  }

  function drawStanding(g, c, walk, shooting) {
    const cx = SW / 2;

    // Ноги
    g.fillStyle = c.suit;
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 1.2;
    const legSpread = 7 + walk * 6;
    [[-1, legSpread], [1, -legSpread]].forEach(([s, off]) => {
      g.beginPath();
      g.moveTo(cx + s * 6 - 5, 76);
      g.lineTo(cx + s * 6 + 5, 76);
      g.lineTo(cx + s * 6 + 6 + off * 0.25, 116);
      g.lineTo(cx + s * 6 - 5 + off * 0.25, 116);
      g.closePath(); g.fill(); g.stroke();
      // ботинок
      g.fillStyle = c.boots;
      g.fillRect(cx + s * 6 - 7 + off * 0.25, 114, 15, 8);
      g.fillStyle = c.suit;
    });

    // Торс
    g.fillStyle = c.suit;
    g.beginPath();
    g.moveTo(cx - 17, 40); g.lineTo(cx + 17, 40);
    g.lineTo(cx + 15, 80); g.lineTo(cx - 15, 80);
    g.closePath(); g.fill(); g.stroke();

    // Бронежилет
    g.fillStyle = c.vest;
    g.beginPath();
    g.moveTo(cx - 15, 44); g.lineTo(cx + 15, 44);
    g.lineTo(cx + 13, 72); g.lineTo(cx - 13, 72);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(cx - 13, 56, 26, 3);
    // подсумки
    g.fillStyle = c.accent;
    g.globalAlpha = 0.5;
    g.fillRect(cx - 11, 60, 8, 7);
    g.fillRect(cx + 3, 60, 8, 7);
    g.globalAlpha = 1;

    // Руки + оружие
    const gunY = shooting ? 54 : 58;
    g.fillStyle = c.suit;
    g.beginPath();
    g.moveTo(cx - 17, 44); g.lineTo(cx - 24, 62); g.lineTo(cx - 14, 66); g.lineTo(cx - 9, 48);
    g.closePath(); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(cx + 17, 44); g.lineTo(cx + 26, 60); g.lineTo(cx + 16, 66); g.lineTo(cx + 9, 48);
    g.closePath(); g.fill(); g.stroke();

    // Винтовка поперёк корпуса
    g.save();
    g.translate(cx, gunY);
    g.rotate(shooting ? -0.06 : 0.05);
    g.fillStyle = '#2b2b2f';
    g.fillRect(-30, -3, 46, 6);
    g.fillStyle = '#4a3a26';
    g.fillRect(-4, -1, 16, 12);
    g.fillStyle = '#25252a';
    g.fillRect(-34, -2, 8, 4);
    g.fillRect(10, -6, 14, 5);
    g.restore();

    // Кисти
    g.fillStyle = c.skin;
    g.beginPath(); g.arc(cx - 20, 62, 5, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(cx + 12, gunY + 6, 5, 0, Math.PI * 2); g.fill(); g.stroke();

    // Голова
    g.fillStyle = c.skin;
    g.beginPath(); g.ellipse(cx, 28, 11, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // балаклава/каска
    g.fillStyle = c.helm;
    g.beginPath();
    g.ellipse(cx, 24, 12.5, 12, 0, Math.PI, 0);
    g.lineTo(cx + 12.5, 28); g.lineTo(cx - 12.5, 28);
    g.closePath(); g.fill(); g.stroke();
    // очки/глаза
    g.fillStyle = '#151a20';
    g.fillRect(cx - 9, 27, 18, 5);
    g.fillStyle = 'rgba(160,210,255,0.5)';
    g.fillRect(cx - 8, 28, 6, 2);
  }

  function buildFrames() {
    if (frames.ct) return;
    ['ct', 't'].forEach(team => {
      frames[team] = {};
      ['idle', 'walk0', 'walk1', 'shoot', 'dead'].forEach(pose => {
        const c = C(SW, SH);
        drawSoldier(c.getContext('2d'), team, pose);
        frames[team][pose] = c;
      });
    });
  }

  /* -------------------- Бот -------------------- */

  let nextId = 1;

  function Enemy(x, y, opts) {
    opts = opts || {};
    this.id = nextId++;
    this.x = x; this.y = y;
    this.angle = Math.random() * Math.PI * 2;
    this.team = opts.team || 'ct';
    this.hp = opts.hp || 100;
    this.maxHp = this.hp;
    this.armor = opts.armor || 0;
    this.speed = opts.speed || 1.9;
    this.state = 'idle';
    this.alertTimer = 0;
    this.fireTimer = U.rand(0.2, 0.8);
    this.burst = 0;
    this.reactTime = opts.reactTime !== undefined ? opts.reactTime : 0.35;
    this.accuracy = opts.accuracy !== undefined ? opts.accuracy : 0.55;
    this.damage = opts.damage || 14;
    this.pathTimer = 0;
    this.waypoint = null;
    this.lastSeen = null;
    this.dead = false;
    this.deadTimer = 0;
    this.animTime = Math.random() * 2;
    this.flinch = 0;
    this.shootFlash = 0;
    this.moving = false;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeTimer = 0;
    this.reward = opts.reward || 0;
    this.hurtSoundCd = 0;
  }

  Enemy.prototype.sprite = function () {
    buildFrames();
    const f = frames[this.team];
    if (this.dead) return f.dead;
    if (this.shootFlash > 0) return f.shoot;
    if (this.moving) return (Math.floor(this.animTime * 6) % 2) ? f.walk0 : f.walk1;
    return f.idle;
  };

  Enemy.prototype.takeDamage = function (dmg, fromX, fromY) {
    if (this.dead) return false;
    let d = dmg;
    if (this.armor > 0) {
      const absorbed = d * 0.4;
      this.armor = Math.max(0, this.armor - absorbed * 0.7);
      d -= absorbed;
    }
    this.hp -= d;
    this.flinch = 0.16;
    if (this.state === 'idle' || this.state === 'patrol') {
      this.state = 'chase';
      this.lastSeen = { x: fromX, y: fromY };
      this.alertTimer = 0.1;
    }
    if (this.hp <= 0) {
      this.dead = true;
      this.deadTimer = 0;
      return true;
    }
    return false;
  };

  Enemy.prototype.update = function (dt, game) {
    this.animTime += dt;
    if (this.flinch > 0) this.flinch -= dt;
    if (this.shootFlash > 0) this.shootFlash -= dt;
    if (this.hurtSoundCd > 0) this.hurtSoundCd -= dt;

    if (this.dead) { this.deadTimer += dt; return; }

    const p = game.player;
    const dist = U.dist(this.x, this.y, p.x, p.y);
    const sees = !p.dead && dist < 26 && global.GameMap.lineOfSight(this.x, this.y, p.x, p.y);

    if (sees) {
      this.lastSeen = { x: p.x, y: p.y };
      if (this.state === 'idle' || this.state === 'patrol' || this.state === 'search') {
        this.state = 'alert';
        this.alertTimer = this.reactTime;
      }
    }

    this.moving = false;

    switch (this.state) {
      case 'idle':
        this.angle += Math.sin(this.animTime * 0.7) * dt * 0.6;
        if (Math.random() < dt * 0.25) { this.state = 'patrol'; this.waypoint = null; }
        break;

      case 'patrol': {
        if (!this.waypoint || U.dist(this.x, this.y, this.waypoint.x, this.waypoint.y) < 0.6) {
          const s = U.pick(global.GameMap.enemySpawns);
          this.waypoint = { x: s.x, y: s.y };
          this.pathTimer = 0;
        }
        this.follow(dt, this.waypoint.x, this.waypoint.y, this.speed * 0.55);
        if (Math.random() < dt * 0.1) this.state = 'idle';
        break;
      }

      case 'alert':
        this.faceTo(p.x, p.y, dt, 7);
        this.alertTimer -= dt;
        if (this.alertTimer <= 0) this.state = sees ? 'attack' : 'chase';
        break;

      case 'attack': {
        if (!sees) { this.state = 'chase'; break; }
        this.faceTo(p.x, p.y, dt, 8);
        // держим дистанцию и подстреливаем
        this.strafeTimer -= dt;
        if (this.strafeTimer <= 0) {
          this.strafeTimer = U.rand(0.6, 1.6);
          this.strafeDir = Math.random() < 0.5 ? -1 : 1;
        }
        if (dist > 9) {
          this.follow(dt, p.x, p.y, this.speed * 0.8);
        } else if (dist < 3.5) {
          this.moveDir(dt, this.angle + Math.PI, this.speed * 0.6);
        } else {
          this.moveDir(dt, this.angle + Math.PI / 2 * this.strafeDir, this.speed * 0.55);
        }
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) this.shoot(game, dist);
        break;
      }

      case 'chase': {
        const tgt = this.lastSeen || { x: p.x, y: p.y };
        this.follow(dt, tgt.x, tgt.y, this.speed);
        if (sees) this.state = 'attack';
        else if (U.dist(this.x, this.y, tgt.x, tgt.y) < 1.0) { this.state = 'search'; this.alertTimer = 3; }
        break;
      }

      case 'search':
        this.alertTimer -= dt;
        this.angle += dt * 1.4;
        if (this.alertTimer <= 0) this.state = 'patrol';
        if (sees) this.state = 'attack';
        break;
    }
  };

  Enemy.prototype.faceTo = function (tx, ty, dt, rate) {
    const want = Math.atan2(ty - this.y, tx - this.x);
    const d = U.angleDiff(this.angle, want);
    this.angle += d * Math.min(1, dt * rate);
  };

  Enemy.prototype.follow = function (dt, tx, ty, speed) {
    this.pathTimer -= dt;
    if (this.pathTimer <= 0 || !this.step) {
      this.pathTimer = 0.35;
      this.step = global.GameMap.findStep(this.x, this.y, tx, ty) || { x: tx, y: ty };
    }
    let sx = this.step.x, sy = this.step.y;
    if (U.dist(this.x, this.y, sx, sy) < 0.35) { this.pathTimer = 0; }
    this.faceTo(sx, sy, dt, 6);
    this.moveDir(dt, Math.atan2(sy - this.y, sx - this.x), speed);
  };

  Enemy.prototype.moveDir = function (dt, ang, speed) {
    const nx = this.x + Math.cos(ang) * speed * dt;
    const ny = this.y + Math.sin(ang) * speed * dt;
    const M = global.GameMap;
    const r = 0.28;
    if (!M.isSolid(nx + Math.sign(Math.cos(ang)) * r, this.y)) this.x = nx;
    if (!M.isSolid(this.x, ny + Math.sign(Math.sin(ang)) * r)) this.y = ny;
    this.moving = true;
  };

  Enemy.prototype.shoot = function (game, dist) {
    this.shootFlash = 0.09;
    this.burst--;
    if (this.burst <= 0) {
      this.burst = U.randInt(2, 4);
      this.fireTimer = U.rand(0.5, 1.2);
    } else {
      this.fireTimer = 0.11;
    }
    global.Sound.play('shootAK');
    game.effects.muzzle(this.x, this.y, this.angle);

    // Шанс попадания зависит от точности, дистанции и движения игрока
    let chance = this.accuracy * (1 - U.clamp((dist - 4) / 30, 0, 0.55));
    if (game.player.moving) chance *= 0.82;
    if (game.player.crouching) chance *= 0.9;
    if (Math.random() < chance) {
      const dmg = this.damage * U.rand(0.75, 1.25);
      game.player.hurt(dmg, this.x, this.y);
    } else {
      game.effects.bulletMiss(this.x, this.y, this.angle);
    }
  };

  /* -------------------- Эффекты -------------------- */

  function Effects() {
    this.parts = [];
    this.tracers = [];
  }

  Effects.prototype.blood = function (x, y, n) {
    for (let i = 0; i < (n || 10); i++) {
      this.parts.push({
        x, y, z: U.rand(0.3, 0.8),
        vx: U.rand(-1.4, 1.4), vy: U.rand(-1.4, 1.4), vz: U.rand(0.5, 2.2),
        life: U.rand(0.4, 0.9), max: 0.9, color: '#b2160f', size: U.rand(2, 5),
      });
    }
  };

  Effects.prototype.sparks = function (x, y, n) {
    for (let i = 0; i < (n || 6); i++) {
      this.parts.push({
        x, y, z: U.rand(0.3, 0.9),
        vx: U.rand(-1, 1), vy: U.rand(-1, 1), vz: U.rand(0.5, 1.8),
        life: U.rand(0.15, 0.35), max: 0.35, color: '#ffd27a', size: U.rand(1, 3),
      });
    }
  };

  Effects.prototype.dust = function (x, y) {
    for (let i = 0; i < 5; i++) {
      this.parts.push({
        x, y, z: U.rand(0.4, 0.9),
        vx: U.rand(-0.4, 0.4), vy: U.rand(-0.4, 0.4), vz: U.rand(0.2, 0.8),
        life: U.rand(0.3, 0.7), max: 0.7, color: '#cdb99a', size: U.rand(3, 7),
      });
    }
  };

  Effects.prototype.muzzle = function (x, y, ang) {
    this.parts.push({
      x: x + Math.cos(ang) * 0.4, y: y + Math.sin(ang) * 0.4, z: 0.55,
      vx: 0, vy: 0, vz: 0, life: 0.06, max: 0.06, color: '#ffe08a', size: 9,
    });
  };

  Effects.prototype.bulletMiss = function (x, y, ang) {
    const M = global.GameMap;
    let tx = x, ty = y;
    for (let i = 0; i < 120; i++) {
      tx += Math.cos(ang) * 0.25; ty += Math.sin(ang) * 0.25;
      if (M.isSolid(tx, ty)) break;
    }
    this.sparks(tx, ty, 3);
  };

  Effects.prototype.update = function (dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.z += p.vz * dt; p.vz -= 4.5 * dt;
      if (p.z < 0.03) { p.z = 0.03; p.vz = 0; p.vx *= 0.7; p.vy *= 0.7; }
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }
  };

  Effects.prototype.clear = function () { this.parts.length = 0; this.tracers.length = 0; };

  // Кэш затемнённых вариантов спрайта (туман по дистанции)
  const fogCache = new Map();
  function fogged(canvas, level) {
    let arr = fogCache.get(canvas);
    if (!arr) { arr = []; fogCache.set(canvas, arr); }
    if (arr[level]) return arr[level];
    const c = C(canvas.width, canvas.height);
    const g = c.getContext('2d');
    g.drawImage(canvas, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(107,92,66,' + (level * 0.12).toFixed(2) + ')';
    g.fillRect(0, 0, c.width, c.height);
    arr[level] = c;
    return c;
  }

  global.Enemy = Enemy;
  global.Effects = Effects;
  global.EnemyFrames = { build: buildFrames, get: () => frames, fogged, SW, SH };
})(window);
