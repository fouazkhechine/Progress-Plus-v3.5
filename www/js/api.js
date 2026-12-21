(function (global) {
  'use strict';

  const WEBETU_BASE = 'https://api-webetu.mesrs.dz';
  const WEBETU_INFOS = `${WEBETU_BASE}/api/infos`;
  const DEFAULT_ONOU_BASE = 'https://gs-api.onou.dz/api';
  const DEFAULT_BUS_BASE = 'https://mybus.mesrs.dz/api';
  const HMAC_SECRET = 'pUzHUW2WX54uCzhO8JC2eQ6g1Ol21upw';
  const ALLOWED_HOSTS = ['.mesrs.dz', '.onou.dz'];

  function getAlgeriaToday() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 3600000);
  }

  function formatDateISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(d, n) {
    const copy = new Date(d.getTime());
    copy.setDate(copy.getDate() + n);
    return copy;
  }

  function isTrustedUrl(urlStr) {
    try {
      const parsed = new URL(urlStr);
      if (parsed.protocol !== 'https:') return false;
      if (parsed.username || parsed.password) return false;
      if (parsed.port && parsed.port !== '443') return false;
      const host = parsed.hostname.toLowerCase();
      return ALLOWED_HOSTS.some(d => host === d.slice(1) || host.endsWith(d));
    } catch (_) {
      return false;
    }
  }

  function ensureApiSuffix(url, fallback) {
    const clean = String(url || '').trim().replace(/\/+$/, '');
    if (!clean || !isTrustedUrl(clean)) return fallback;
    return clean.endsWith('/api') ? clean : `${clean}/api`;
  }

  function normalizeBase64Image(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim().replace(/^"|"$/g, '');
    if (trimmed.length < 40) return '';
    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return trimmed;
    if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed)) return `data:image/jpeg;base64,${trimmed}`;
    return '';
  }

  function extractTimeHHMM(val) {
    if (val === null || val === undefined) return null;
    const str = String(val).trim();
    const m = str.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (!m) return null;
    return `${m[1].padStart(2, '0')}:${m[2]}`;
  }

  function extractBusTimesFromStarts(starts) {
    if (!Array.isArray(starts)) return [];
    const seen = new Set();
    for (const entry of starts) {
      if (typeof entry === 'string') {
        const hhmm = extractTimeHHMM(entry);
        if (hhmm) seen.add(hhmm);
      } else if (entry && typeof entry === 'object') {
        const candidate =
          entry.time ??
          entry.start_time ??
          entry.startTime ??
          entry.heure ??
          entry.heure_depart ??
          entry.heureDepart ??
          entry.depart ??
          entry.departure ??
          entry.horaire ??
          entry.hour ??
          '';
        const hhmm = extractTimeHHMM(candidate);
        if (hhmm) seen.add(hhmm);
      }
    }
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  }

  function getNativeHttpPlugin() {
    return (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.CapacitorHttp) || null;
  }

  class WebetuAPI {
    constructor() {
      this.onouBase = DEFAULT_ONOU_BASE;
      this.busBase = DEFAULT_BUS_BASE;
    }

    signHeaders(bodyStr = '', authHeader = null) {
      const ts = Math.floor(Date.now() / 1000).toString();
      const nonce = global.WebetuCrypto.uuidv4();
      const sig = global.WebetuCrypto.hmacSha256Hex(HMAC_SECRET, `${ts}|${nonce}|${bodyStr}`);
      const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/plain, */*',
        'User-Agent': 'okhttp/4.12.0',
        'X-Timestamp': ts,
        'X-Nonce': nonce,
        'X-Signature': sig
      };
      if (authHeader) headers['authorization'] = authHeader;
      return headers;
    }

    async request(method, url, { params = null, payload = null, authHeader = null, sign = true } = {}) {
      if (!isTrustedUrl(url)) throw new Error('نطاق غير مصرح به');

      let finalUrl = url;
      if (params) {
        const qs = new URLSearchParams();
        Object.entries(params).forEach(([k, v]) => {
          if (v !== null && v !== undefined) qs.append(k, String(v));
        });
        const qStr = qs.toString();
        if (qStr) finalUrl += (finalUrl.includes('?') ? '&' : '?') + qStr;
      }

      const upperMethod = method.toUpperCase();
      const bodyStr = payload !== null ? JSON.stringify(payload) : '';
      const headers = sign
        ? this.signHeaders(bodyStr, authHeader)
        : { 'Accept': 'application/json, text/plain, */*', ...(authHeader ? { authorization: authHeader } : {}) };

      const nativeHttp = getNativeHttpPlugin();
      let status = 0;
      let parsed = null;
      let rawText = '';

      try {
        if (nativeHttp && typeof nativeHttp.request === 'function') {
          const reqOpts = { url: finalUrl, method: upperMethod, headers, connectTimeout: 20000, readTimeout: 20000 };
          if (payload !== null && upperMethod !== 'GET') reqOpts.data = bodyStr;
          const res = await nativeHttp.request(reqOpts);
          status = Number(res.status || 0);
          if (typeof res.data === 'string') {
            rawText = res.data;
            try { parsed = rawText ? JSON.parse(rawText) : null; } catch (_) { parsed = rawText; }
          } else {
            parsed = res.data;
            rawText = JSON.stringify(res.data ?? '');
          }
        } else {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctrl ? setTimeout(() => ctrl.abort(), 20000) : null;
          try {
            const opts = { method: upperMethod, headers, ...(ctrl ? { signal: ctrl.signal } : {}) };
            if (payload !== null && upperMethod !== 'GET') opts.body = bodyStr;
            const res = await fetch(finalUrl, opts);
            status = res.status;
            rawText = await res.text();
            try { parsed = rawText ? JSON.parse(rawText) : null; } catch (_) { parsed = rawText; }
          } finally {
            if (timer) clearTimeout(timer);
          }
        }
      } catch (err) {
        const detail = (err && (err.message || err.errorMessage)) ? String(err.message || err.errorMessage) : 'تعذّر الاتصال';
        throw new Error(`تعذّر الاتصال بالخادم: ${detail}`);
      }

      if (status < 200 || status >= 300) {
        if (status === 401 || status === 403) {
          const e = new Error('انتهت الجلسة أو بيانات الدخول غير صحيحة');
          e.status = status;
          throw e;
        }
        const msg = (parsed && typeof parsed === 'object' && (parsed.message || parsed.error)) ? (parsed.message || parsed.error) : rawText;
        const e = new Error(String(msg || `خطأ في الخادم (${status})`).slice(0, 120));
        e.status = status;
        throw e;
      }
      return parsed;
    }

    async fetchConfig() {
      try {
        const cfg = await this.request('GET', `${WEBETU_INFOS}/configuration`);
        if (cfg && cfg.urlApiOnou) this.onouBase = ensureApiSuffix(cfg.urlApiOnou, DEFAULT_ONOU_BASE);
        if (cfg && cfg.urlApiTrans) this.busBase = ensureApiSuffix(cfg.urlApiTrans, DEFAULT_BUS_BASE);
        return cfg || {};
      } catch (_) {
        this.onouBase = DEFAULT_ONOU_BASE;
        this.busBase = DEFAULT_BUS_BASE;
        return {};
      }
    }

    async login(username, password) {
      await this.fetchConfig();
      const data = await this.request('POST', `${WEBETU_BASE}/api/authentication/v1/`, {
        payload: { username: String(username).trim(), password: String(password) }
      });
      if (!data || !data.token || !data.uuid) throw new Error('رقم التسجيل أو كلمة المرور غير صحيحة');
      return { token: String(data.token), uuid: String(data.uuid), username: String(username).trim() };
    }

    async fetchAcademicProfile(token, uuid) {
      const safeUuid = encodeURIComponent(uuid);
      const annee = await this.request('GET', `${WEBETU_INFOS}/AnneeAcademiqueEncours`, { authHeader: token });
      const anneeId = annee && annee.id;
      if (!anneeId) throw new Error('تعذّر جلب السنة الجامعية');

      const [individu, diaSingle, diaList, hebList, rawPhoto] = await Promise.all([
        this.request('GET', `${WEBETU_INFOS}/bac/${safeUuid}/individu`, { authHeader: token }).catch(() => ({})),
        this.request('GET', `${WEBETU_INFOS}/bac/${safeUuid}/anneeAcademique/${encodeURIComponent(anneeId)}/dia`, { authHeader: token }).catch(() => null),
        this.request('GET', `${WEBETU_INFOS}/bac/${safeUuid}/dias`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/bac/${safeUuid}/demandesHebregement`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/image/${safeUuid}`, { authHeader: token }).catch(() => '')
      ]);

      let latest = null;
      if (Array.isArray(diaList) && diaList.length) {
        latest = [...diaList].sort((a, b) => Number((a && a.id) || 0) - Number((b && b.id) || 0)).pop();
      }
      const singleObj = Array.isArray(diaSingle) ? diaSingle[0] : diaSingle;
      const dia = { ...(latest || {}), ...(singleObj || {}) };
      if (!dia.uuid) dia.uuid = uuid;

      const diaId = dia.id;
      const etabId = dia.etablissementId;

      const [wilayaResp, transportResp, rawEtabLogo] = await Promise.all([
        diaId ? this.request('GET', `${WEBETU_INFOS}/wilayaInscription/${encodeURIComponent(diaId)}`, { authHeader: token }).catch(() => null) : null,
        diaId ? this.request('GET', `${WEBETU_INFOS}/demandeTransport/${safeUuid}/${encodeURIComponent(diaId)}`, { authHeader: token }).catch(() => null) : null,
        etabId ? this.request('GET', `${WEBETU_INFOS}/logoEtablissement/${encodeURIComponent(etabId)}`, { authHeader: token }).catch(() => '') : ''
      ]);

      let wilaya = null;
      if (wilayaResp !== null && wilayaResp !== undefined) {
        if (typeof wilayaResp === 'object') {
          wilaya = wilayaResp.id ?? wilayaResp.wilayaId ?? wilayaResp.refCodeWilaya ?? wilayaResp.code ?? null;
        } else {
          const wNum = Number(wilayaResp);
          wilaya = Number.isFinite(wNum) && String(wilayaResp).trim() !== '' ? wNum : String(wilayaResp).trim();
        }
      }
      const hebergements = Array.isArray(hebList) ? hebList : [];
      const hebergement = hebergements.find(x => x && x.idAnneeAcademique === anneeId)
        || [...hebergements].reverse().find(x => x && x.idResidance != null)
        || hebergements[hebergements.length - 1]
        || null;
      if (wilaya == null) {
        wilaya = dia.wilayaId ?? dia.refCodeWilaya ?? (hebergement && (hebergement.idWilaya ?? hebergement.wilayaId)) ?? null;
      }

      return {
        annee,
        individu: individu || {},
        dia,
        wilaya,
        residence: (hebergement && hebergement.idResidance != null) ? hebergement.idResidance : null,
        hebergement,
        hebergements,
        transport: Array.isArray(transportResp) ? transportResp[0] : transportResp,
        photoBase64: normalizeBase64Image(rawPhoto),
        etabLogoBase64: normalizeBase64Image(rawEtabLogo)
      };
    }

    async fetchStudyData(token, uuid, dia) {
      const diaId = dia && dia.id;
      if (!diaId) {
        return { cc: [], exams: [], coefficients: [], bilans: [], bilanAnnuel: null, timetable: [], examSchedule: [], groups: [], debts: [], absences: [], exclusions: [], conges: [], quitus: null };
      }
      const u = encodeURIComponent(uuid);
      const d = encodeURIComponent(diaId);
      const ofId = dia.ouvertureOffreFormationId || dia.offreFormationId;
      const nivId = dia.niveauId;

      const [cc, exams, coefficients, bilans, bilanAnnuel, timetable, examSchedule, groups, debts, absences, exclusions, conges, quitus] = await Promise.all([
        this.request('GET', `${WEBETU_INFOS}/controleContinue/dia/${d}/notesCC`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/planningSession/dia/${d}/noteExamens`, { authHeader: token }).catch(() => []),
        (ofId && nivId)
          ? this.request('GET', `${WEBETU_INFOS}/offreFormation/${encodeURIComponent(ofId)}/niveau/${encodeURIComponent(nivId)}/Coefficients`, { authHeader: token }).catch(() => [])
          : Promise.resolve([]),
        this.request('GET', `${WEBETU_INFOS}/bac/${u}/dias/${d}/periode/bilans`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/bac/${u}/dia/${d}/annuel/bilan`, { authHeader: token }).catch(() => null),
        this.request('GET', `${WEBETU_INFOS}/seanceEmploi/inscription/${d}`, { authHeader: token }).catch(() => []),
        (ofId && nivId)
          ? this.request('GET', `${WEBETU_INFOS}/Examens/${encodeURIComponent(ofId)}/niveau/${encodeURIComponent(nivId)}/examens`, { authHeader: token }).catch(() => [])
          : Promise.resolve([]),
        this.request('GET', `${WEBETU_INFOS}/dia/${d}/groups`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/dettes/${u}`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/bac/${u}/absences`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/bac/${u}/exclusions`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/bac/${u}/conges`, { authHeader: token }).catch(() => []),
        this.request('GET', `${WEBETU_INFOS}/bac/${u}/quitus`, { authHeader: token }).catch(() => null)
      ]);

      return {
        cc: Array.isArray(cc) ? cc : [],
        exams: Array.isArray(exams) ? exams : [],
        coefficients: Array.isArray(coefficients) ? coefficients : [],
        bilans: Array.isArray(bilans) ? bilans : [],
        bilanAnnuel: Array.isArray(bilanAnnuel) ? bilanAnnuel[0] : bilanAnnuel,
        timetable: Array.isArray(timetable) ? timetable : [],
        examSchedule: Array.isArray(examSchedule) ? examSchedule : [],
        groups: Array.isArray(groups) ? groups : [],
        debts: Array.isArray(debts) ? debts : [],
        absences: Array.isArray(absences) ? absences : [],
        exclusions: Array.isArray(exclusions) ? exclusions : [],
        conges: Array.isArray(conges) ? conges : [],
        quitus
      };
    }

    async submitGradeAppeal(token, { kind, diaId, mcId, motif }) {
      const baseSeg = kind === 'cc' ? 'noteCC' : 'noteExamens';
      const url = `${WEBETU_INFOS}/${baseSeg}/dia/${encodeURIComponent(diaId)}/${encodeURIComponent(mcId)}/recours/${encodeURIComponent(motif)}`;
      return this.request('POST', url, { authHeader: token });
    }

    buildOnouParams(uuid, wilaya, residence, progresToken) {
      const p = { uuid, token: progresToken };
      if (wilaya !== null && wilaya !== undefined && wilaya !== '') p.wilaya = wilaya;
      if (residence !== null && residence !== undefined && residence !== '') p.residence = residence;
      return p;
    }

    extractDepotsList(resp) {
      if (!resp) return [];
      if (Array.isArray(resp)) return resp;
      if (Array.isArray(resp.depots)) return resp.depots;
      if (resp.data && Array.isArray(resp.data.depots)) return resp.data.depots;
      if (Array.isArray(resp.data)) return resp.data;
      if (Array.isArray(resp.restaurants)) return resp.restaurants;
      return [];
    }

    extractReservationsList(resp) {
      if (!resp) return [];
      if (Array.isArray(resp)) return resp;
      if (Array.isArray(resp.data)) return resp.data;
      if (resp.data && Array.isArray(resp.data.reservations)) return resp.data.reservations;
      if (Array.isArray(resp.reservations)) return resp.reservations;
      return [];
    }

    async loginOnou(uuid, wilaya, residence, progresToken) {
      const payload = { uuid, wilaya: wilaya ?? null, residence: residence ?? null, token: progresToken };
      const resp = await this.request('POST', `${this.onouBase}/loginpwebetu`, { payload });
      const tok = resp && (resp.token || (resp.data && resp.data.token));
      if (!tok) throw new Error('تعذّر الاتصال بخدمة الإطعام');
      return String(tok);
    }

    async fetchDepots(uuid, wilaya, residence, progresToken, onouToken = null) {
      const params = this.buildOnouParams(uuid, wilaya, residence, progresToken);
      const tryTokens = [progresToken, onouToken].filter(Boolean);
      let lastErr = null;
      for (const tok of tryTokens) {
        try {
          const resp = await this.request('GET', `${this.onouBase}/getdepotres`, {
            params,
            authHeader: `Bearer ${tok}`
          });
          const list = this.extractDepotsList(resp);
          if (list.length) return list;
        } catch (err) {
          lastErr = err;
        }
      }
      if (lastErr) throw lastErr;
      return [];
    }

    async fetchReservations(uuid, wilaya, residence, progresToken, onouToken = null) {
      const params = this.buildOnouParams(uuid, wilaya, residence, progresToken);
      const tryTokens = [progresToken, onouToken].filter(Boolean);
      let lastErr = null;
      for (const tok of tryTokens) {
        try {
          const resp = await this.request('GET', `${this.onouBase}/meal-reservations/student`, {
            params,
            authHeader: `Bearer ${tok}`
          });
          return this.extractReservationsList(resp);
        } catch (err) {
          lastErr = err;
        }
      }
      if (lastErr) throw lastErr;
      return [];
    }

    async reserveMealBatch({ onouToken, uuid, wilaya, residence, progresToken, dates, menuType, depotId }) {
      const details = dates.map(d => JSON.stringify({
        date_reserve: d,
        menu_type: Number(menuType),
        idDepot: Number(depotId)
      }));
      return this.request('POST', `${this.onouBase}/reservemeal`, {
        payload: { uuid, wilaya: wilaya ?? null, residence: residence ?? null, token: progresToken, details },
        authHeader: `Bearer ${onouToken}`
      });
    }

    async deleteReservation({ id, onouToken, uuid, wilaya, residence, progresToken }) {
      return this.request('DELETE', `${this.onouBase}/reservemeal/${encodeURIComponent(id)}`, {
        payload: { uuid, wilaya: wilaya ?? null, residence: residence ?? null, token: progresToken },
        authHeader: `Bearer ${onouToken}`
      });
    }

    async searchBusLines(query) {
      const q = encodeURIComponent(String(query || '').trim());
      if (!q) return [];
      const resp = await this.request('GET', `${this.busBase}/searchlines/${q}`, { sign: false });
      return Array.isArray(resp) ? resp : ((resp && Array.isArray(resp.data)) ? resp.data : []);
    }

    async fetchBusStarts(lineId, page = 1) {
      const resp = await this.request('GET', `${this.busBase}/starts/${encodeURIComponent(lineId)}`, {
        params: { page },
        sign: false
      });
      return Array.isArray(resp) ? resp : ((resp && Array.isArray(resp.data)) ? resp.data : []);
    }

    async searchBusLinesWithTimes(query, maxHydrate = 12) {
      const lines = await this.searchBusLines(query);
      if (!lines.length) return [];
      const slice = lines.slice(0, maxHydrate);
      const hydrated = await Promise.all(slice.map(async (item) => {
        let times = extractBusTimesFromStarts(Array.isArray(item.times) ? item.times : []);
        if (!times.length && item && item.id != null) {
          try {
            const starts = await this.fetchBusStarts(item.id, 1);
            times = extractBusTimesFromStarts(starts);
          } catch (_) {
            times = [];
          }
        }
        return {
          id: `mybus_${item.id ?? Math.random().toString(36).slice(2)}`,
          code: item.code || `L${item.id || ''}`,
          name: item.name_ar || item.name_fr || `${item.origin || ''} - ${item.destination || ''}`.trim() || 'خط نقل',
          stops: [item.origin, item.destination].filter(Boolean),
          times,
          isCustom: false
        };
      }));
      return hydrated;
    }
  }

  global.WebetuAPI = WebetuAPI;
  global.AlgeriaDateUtils = { getAlgeriaToday, formatDateISO, addDays };
})(window);
