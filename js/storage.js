/* ============================================================
   storage.js — профиль игрока в localStorage
   ============================================================ */
(function (global) {
  'use strict';

  const KEY = 'vexvisuals_mirage_profile_v1';

  const DEFAULT_PROFILE = () => ({
    version: 1,
    name: 'Игрок',
    credits: 1500,
    inventory: [],
    equipped: { ak47: 'ak_default', knife: 'kn_default', deagle: 'de_default' },
    stats: { kills: 0, headshots: 0, deaths: 0, waves: 0, bestWave: 0, shots: 0, hits: 0, casesOpened: 0, playtime: 0 },
    settings: {
      sensitivity: 1.0,
      fov: 75,
      quality: 1,        // 0 низкое, 1 среднее, 2 высокое
      volume: 0.6,
      sfx: 1.0,
      music: 0.35,
      crosshairColor: '#39ff88',
      crosshairSize: 8,
      showFps: false,
      invertY: false,
      viewmodelBob: true,
    },
  });

  const Store = {
    profile: null,

    load() {
      let p = null;
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) p = JSON.parse(raw);
      } catch (e) { p = null; }
      const def = DEFAULT_PROFILE();
      if (!p || typeof p !== 'object') p = def;
      // мягкая миграция: добираем недостающие поля
      p.credits = typeof p.credits === 'number' ? p.credits : def.credits;
      p.name = p.name || def.name;
      p.inventory = Array.isArray(p.inventory) ? p.inventory : [];
      p.equipped = Object.assign({}, def.equipped, p.equipped || {});
      p.stats = Object.assign({}, def.stats, p.stats || {});
      p.settings = Object.assign({}, def.settings, p.settings || {});
      // чистим предметы с неизвестными скинами
      p.inventory = p.inventory.filter(it => it && global.Skins.SKIN_BY_ID[it.skinId]);
      // экипированные скины должны существовать и быть в инвентаре (или стоковыми)
      Object.keys(p.equipped).forEach(w => {
        const sid = p.equipped[w];
        const skin = global.Skins.SKIN_BY_ID[sid];
        const owned = skin && (skin.stock || p.inventory.some(it => it.skinId === sid));
        if (!owned) p.equipped[w] = def.equipped[w];
      });
      Store.profile = p;
      return p;
    },

    save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(Store.profile));
        return true;
      } catch (e) {
        console.warn('Не удалось сохранить профиль:', e);
        return false;
      }
    },

    reset() {
      Store.profile = DEFAULT_PROFILE();
      Store.save();
      return Store.profile;
    },

    addCredits(n) {
      Store.profile.credits = Math.max(0, Math.round(Store.profile.credits + n));
      Store.save();
    },

    spend(n) {
      if (Store.profile.credits < n) return false;
      Store.profile.credits -= n;
      Store.save();
      return true;
    },

    addItem(item) {
      Store.profile.inventory.unshift(item);
      Store.save();
      return item;
    },

    removeItem(uid) {
      const i = Store.profile.inventory.findIndex(it => it.uid === uid);
      if (i < 0) return null;
      const [it] = Store.profile.inventory.splice(i, 1);
      // если продали экипированное — возвращаем сток
      const skin = global.Skins.get(it.skinId);
      if (Store.profile.equipped[skin.weapon] === it.skinId &&
          !Store.profile.inventory.some(x => x.skinId === it.skinId)) {
        Store.profile.equipped[skin.weapon] = { ak47: 'ak_default', knife: 'kn_default', deagle: 'de_default' }[skin.weapon];
      }
      Store.save();
      return it;
    },

    equip(skinId) {
      const skin = global.Skins.get(skinId);
      if (!skin) return false;
      const owned = skin.stock || Store.profile.inventory.some(it => it.skinId === skinId);
      if (!owned) return false;
      Store.profile.equipped[skin.weapon] = skinId;
      Store.save();
      return true;
    },

    equippedSkin(weapon) {
      return global.Skins.get(Store.profile.equipped[weapon]);
    },

    settings() { return Store.profile.settings; },
  };

  global.Store = Store;
})(window);
