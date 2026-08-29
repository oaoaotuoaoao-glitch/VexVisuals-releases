/* ============================================================
   audio.js — синтезированный звук на WebAudio (без внешних файлов)
   ============================================================ */
(function (global) {
  'use strict';

  const Audio2 = {
    ctx: null,
    master: null,
    sfxGain: null,
    musicGain: null,
    enabled: true,
    noiseBuf: null,
    musicTimer: null,
    musicOn: false,
  };

  Audio2.init = function () {
    if (Audio2.ctx) return;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) { Audio2.enabled = false; return; }
    Audio2.ctx = new AC();
    Audio2.master = Audio2.ctx.createGain();
    Audio2.master.gain.value = 0.6;
    Audio2.master.connect(Audio2.ctx.destination);

    Audio2.sfxGain = Audio2.ctx.createGain();
    Audio2.sfxGain.gain.value = 1;
    Audio2.sfxGain.connect(Audio2.master);

    Audio2.musicGain = Audio2.ctx.createGain();
    Audio2.musicGain.gain.value = 0.35;
    Audio2.musicGain.connect(Audio2.master);

    // Буфер белого шума
    const len = Audio2.ctx.sampleRate * 2;
    const buf = Audio2.ctx.createBuffer(1, len, Audio2.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    Audio2.noiseBuf = buf;
  };

  Audio2.resume = function () {
    if (Audio2.ctx && Audio2.ctx.state === 'suspended') Audio2.ctx.resume();
  };

  Audio2.setVolume = function (v) {
    Audio2.init();
    if (Audio2.master) Audio2.master.gain.value = v;
  };
  Audio2.setSfx = function (v) { Audio2.init(); if (Audio2.sfxGain) Audio2.sfxGain.gain.value = v; };
  Audio2.setMusic = function (v) { Audio2.init(); if (Audio2.musicGain) Audio2.musicGain.gain.value = v; };

  function now() { return Audio2.ctx.currentTime; }

  function noise(dur, gainVal, filterType, freq, q, dest) {
    const ctx = Audio2.ctx;
    const src = ctx.createBufferSource();
    src.buffer = Audio2.noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType || 'lowpass';
    flt.frequency.value = freq || 1200;
    flt.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now());
    g.gain.exponentialRampToValueAtTime(0.0001, now() + dur);
    src.connect(flt); flt.connect(g); g.connect(dest || Audio2.sfxGain);
    src.start();
    src.stop(now() + dur + 0.02);
    return { src, flt, g };
  }

  function tone(freq, dur, type, gainVal, dest, glideTo) {
    const ctx = Audio2.ctx;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now());
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), now() + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now());
    g.gain.exponentialRampToValueAtTime(gainVal, now() + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now() + dur);
    osc.connect(g); g.connect(dest || Audio2.sfxGain);
    osc.start();
    osc.stop(now() + dur + 0.02);
    return osc;
  }

  const S = {};

  S.shootAK = function () {
    // Резкий щелчок + низкий "бум" + хвост
    noise(0.09, 0.9, 'bandpass', 1800, 0.8);
    noise(0.28, 0.35, 'lowpass', 700, 1);
    tone(120, 0.14, 'square', 0.35, null, 45);
    tone(2400, 0.03, 'triangle', 0.12, null, 800);
  };

  S.shootDeagle = function () {
    noise(0.12, 1.0, 'bandpass', 1100, 0.7);
    noise(0.4, 0.4, 'lowpass', 500, 1);
    tone(90, 0.2, 'square', 0.45, null, 35);
  };

  S.knifeSwing = function () { noise(0.16, 0.3, 'highpass', 2000, 0.6); };
  S.knifeHit = function () {
    noise(0.12, 0.6, 'bandpass', 900, 1.2);
    tone(220, 0.09, 'sawtooth', 0.25, null, 90);
  };

  S.reloadClick = function () {
    noise(0.05, 0.35, 'bandpass', 2600, 3);
    tone(700, 0.04, 'square', 0.08);
  };
  S.magOut = function () { noise(0.09, 0.3, 'bandpass', 1500, 2); tone(300, 0.07, 'square', 0.08, null, 180); };
  S.magIn = function () { noise(0.08, 0.4, 'bandpass', 900, 2); tone(180, 0.09, 'square', 0.1, null, 320); };
  S.boltPull = function () { noise(0.12, 0.35, 'bandpass', 3000, 2.5); };

  S.hitMarker = function () { tone(1500, 0.05, 'square', 0.16); tone(2200, 0.04, 'square', 0.1); };
  S.headshot = function () { tone(2000, 0.07, 'square', 0.2); tone(3000, 0.06, 'square', 0.12); noise(0.08, 0.25, 'bandpass', 3500, 2); };
  S.hurt = function () { noise(0.2, 0.5, 'lowpass', 500, 1); tone(140, 0.18, 'sawtooth', 0.2, null, 70); };
  S.die = function () { tone(200, 0.7, 'sawtooth', 0.3, null, 50); noise(0.6, 0.3, 'lowpass', 400, 1); };
  S.step = function (loud) {
    noise(0.07, loud ? 0.22 : 0.1, 'bandpass', 380 + Math.random() * 200, 1.4);
  };
  S.empty = function () { noise(0.04, 0.25, 'bandpass', 3200, 4); };

  S.uiHover = function () { tone(520, 0.04, 'sine', 0.05); };
  S.uiClick = function () { tone(760, 0.06, 'square', 0.07, null, 520); };
  S.uiBack = function () { tone(380, 0.08, 'square', 0.06, null, 240); };
  S.error = function () { tone(180, 0.16, 'square', 0.12, null, 110); };
  S.buy = function () { tone(660, 0.08, 'sine', 0.12); setTimeout(() => tone(880, 0.12, 'sine', 0.12), 70); };

  S.caseTick = function () { noise(0.03, 0.25, 'bandpass', 2600, 5); };
  S.caseOpen = function () { tone(300, 0.5, 'sine', 0.15, null, 900); noise(0.5, 0.15, 'highpass', 2000, 1); };
  S.reveal = function (rarityIdx) {
    const base = 300 + rarityIdx * 110;
    tone(base, 0.25, 'triangle', 0.18);
    setTimeout(() => tone(base * 1.5, 0.3, 'triangle', 0.16), 90);
    if (rarityIdx >= 5) setTimeout(() => tone(base * 2, 0.5, 'triangle', 0.18), 180);
  };
  S.roundStart = function () { tone(440, 0.18, 'square', 0.12); setTimeout(() => tone(660, 0.25, 'square', 0.12), 160); };
  S.roundWin = function () {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.15), i * 110));
  };
  S.roundLose = function () {
    [400, 330, 260, 200].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sawtooth', 0.13), i * 130));
  };

  Audio2.play = function (name, arg) {
    if (!Audio2.enabled) return;
    Audio2.init();
    if (!Audio2.ctx) return;
    if (Audio2.ctx.state === 'suspended') Audio2.ctx.resume();
    const fn = S[name];
    if (fn) { try { fn(arg); } catch (e) { /* игнорируем сбои аудио */ } }
  };

  // Простая фоновая петля для меню
  Audio2.startMusic = function () {
    if (Audio2.musicOn) return;
    Audio2.init();
    if (!Audio2.ctx) return;
    Audio2.musicOn = true;
    const scale = [220, 261.63, 293.66, 329.63, 392, 440];
    let i = 0;
    const step = () => {
      if (!Audio2.musicOn) return;
      const f = scale[i % scale.length];
      tone(f / 2, 1.6, 'sine', 0.05, Audio2.musicGain);
      if (i % 4 === 0) tone(f, 1.2, 'triangle', 0.03, Audio2.musicGain);
      i++;
      Audio2.musicTimer = setTimeout(step, 900);
    };
    step();
  };
  Audio2.stopMusic = function () {
    Audio2.musicOn = false;
    if (Audio2.musicTimer) clearTimeout(Audio2.musicTimer);
  };

  global.Sound = Audio2;
})(window);
