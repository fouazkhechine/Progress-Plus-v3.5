(function (global) {
  'use strict';

  const LEGACY_KEY = 'webetu_plus_v2_state';
  const STATE_KEY = 'webetu_plus_v3_state';
  const SESSION_KEY = 'webetu_plus_v3_session_enc';
  const IDB_NAME = 'webetu_keystore_db';
  const IDB_STORE = 'keys';
  const KEY_ID = 'session_aes_gcm_v1';

  let cachedCryptoKey = null;

  function getPrefsPlugin() {
    return (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.Preferences) || null;
  }

  function bytesToB64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function openKeyDb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IDB open failed'));
    });
  }

  async function getOrCreateAesKey() {
    if (cachedCryptoKey) return cachedCryptoKey;
    if (!global.crypto || !global.crypto.subtle) return null;
    try {
      const db = await openKeyDb();
      const existing = await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(KEY_ID);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (existing) {
        cachedCryptoKey = existing;
        return existing;
      }
      const key = await global.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false, // Non-extractable key stored only inside IndexedDB
        ['encrypt', 'decrypt']
      );
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const req = tx.objectStore(IDB_STORE).put(key, KEY_ID);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      cachedCryptoKey = key;
      return key;
    } catch (_) {
      return null;
    }
  }

  async function encryptSession(sessionObj) {
    if (!sessionObj) return '';
    const json = JSON.stringify(sessionObj);
    const key = await getOrCreateAesKey();
    if (!key) {
      return JSON.stringify({ v: 0, plain: sessionObj });
    }
    try {
      const iv = new Uint8Array(12);
      global.crypto.getRandomValues(iv);
      const data = new TextEncoder().encode(json);
      const ct = await global.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data);
      return JSON.stringify({
        v: 1,
        iv: bytesToB64(iv),
        ct: bytesToB64(new Uint8Array(ct))
      });
    } catch (_) {
      return JSON.stringify({ v: 0, plain: sessionObj });
    }
  }

  async function decryptSession(raw) {
    if (!raw) return null;
    try {
      const env = JSON.parse(raw);
      if (!env || typeof env !== 'object') return null;
      if (env.v === 0 && env.plain) return env.plain;
      if (env.v === 1 && env.iv && env.ct) {
        const key = await getOrCreateAesKey();
        if (!key) return null;
        const iv = b64ToBytes(env.iv);
        const ct = b64ToBytes(env.ct);
        const pt = await global.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
        return JSON.parse(new TextDecoder().decode(pt));
      }
    } catch (_) {}
    return null;
  }

  async function kvGet(key) {
    const prefs = getPrefsPlugin();
    if (prefs && typeof prefs.get === 'function') {
      try {
        const res = await prefs.get({ key });
        if (res && res.value !== null && res.value !== undefined) return res.value;
      } catch (_) {}
    }
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  async function kvSet(key, value) {
    try {
      if (value === null || value === undefined || value === '') localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (_) {}

    const prefs = getPrefsPlugin();
    if (prefs && typeof prefs.set === 'function') {
      try {
        if (value === null || value === undefined || value === '') {
          await prefs.remove({ key });
        } else {
          await prefs.set({ key, value });
        }
      } catch (_) {}
    }
  }

  async function kvRemove(key) {
    try { localStorage.removeItem(key); } catch (_) {}
    const prefs = getPrefsPlugin();
    if (prefs && typeof prefs.remove === 'function') {
      try { await prefs.remove({ key }); } catch (_) {}
    }
  }

  async function loadPersistedState(defaultStateFn) {
    const base = defaultStateFn();
    let parsed = null;
    let session = null;
    let migratedFromLegacy = false;

    const rawState = await kvGet(STATE_KEY);
    if (rawState) {
      try { parsed = JSON.parse(rawState); } catch (_) { parsed = null; }
      const rawSession = await kvGet(SESSION_KEY);
      if (rawSession) session = await decryptSession(rawSession);
    } else {
      // Seamless migration from legacy v2/v3.0 plaintext localStorage
      try {
        const legacyRaw = localStorage.getItem(LEGACY_KEY);
        if (legacyRaw) {
          const legacyParsed = JSON.parse(legacyRaw);
          parsed = legacyParsed;
          session = legacyParsed && legacyParsed.session ? legacyParsed.session : null;
          migratedFromLegacy = true;
        }
      } catch (_) {}
    }

    if (!parsed) return base;

    const merged = {
      ...base,
      ...parsed,
      session: session || null,
      study: { ...base.study, ...(parsed.study || {}) },
      autoMeals: {
        ...base.autoMeals,
        ...(parsed.autoMeals || {}),
        batchDays: Math.min(7, Math.max(1, Number((parsed.autoMeals && parsed.autoMeals.batchDays) || 7))),
        renewThreshold: Math.min(6, Math.max(0, Number((parsed.autoMeals && parsed.autoMeals.renewThreshold) ?? 1))),
        plan: { ...base.autoMeals.plan, ...((parsed.autoMeals && parsed.autoMeals.plan) || {}) }
      }
    };

    if (migratedFromLegacy) {
      await persistState(merged);
      try { localStorage.removeItem(LEGACY_KEY); } catch (_) {}
    }

    return merged;
  }

  let saveQueue = Promise.resolve();
  function persistState(stateObj) {
    const snapshot = { ...stateObj };
    const sess = snapshot.session ? { ...snapshot.session } : null;
    delete snapshot.session; // Never store session plaintext in general state blob

    saveQueue = saveQueue.then(async () => {
      try {
        await kvSet(STATE_KEY, JSON.stringify(snapshot));
        if (sess) {
          const enc = await encryptSession(sess);
          await kvSet(SESSION_KEY, enc);
        } else {
          await kvRemove(SESSION_KEY);
        }
      } catch (_) {}
    });
    return saveQueue;
  }

  async function clearSessionOnly() {
    await kvRemove(SESSION_KEY);
    try { localStorage.removeItem(LEGACY_KEY); } catch (_) {}
  }

  global.WebetuStorage = {
    loadPersistedState,
    persistState,
    clearSessionOnly
  };
})(window);
