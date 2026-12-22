(function (global) {
  'use strict';

  const App = (global.WebetuApp = global.WebetuApp || {});

  const ICONS = {
    starFilled: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 5.88 6.5.94-4.7 4.58 1.11 6.47L12 17.32l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.94L12 2.5z"/></svg>',
    starOutline: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M12 2.5l2.9 5.88 6.5.94-4.7 4.58 1.11 6.47L12 17.32l-5.81 3.05 1.11-6.47-4.7-4.58 6.5-.94L12 2.5z"/></svg>',
    check: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
    plus: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    trash: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
    qr: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v3h-3M14 20h6"/></svg>',
    appeal: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="12" x2="12" y2="16"/><circle cx="12" cy="18.5" r="0.5" fill="currentColor"/></svg>',
    shield: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    lock: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    info: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    chevronLeft: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>'
  };

  const APP_VERSION = '3.8.2';
  const POLICY_VERSION = '2.6';
  const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const DAYS_SHORT = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
  const MEALS = [
    { id: 1, name: 'فطور الصباح', short: 'فطور' },
    { id: 2, name: 'وجبة الغداء', short: 'غداء' },
    { id: 3, name: 'وجبة العشاء', short: 'عشاء' }
  ];
  const TAB_TITLES = {
    home: 'الرئيسية',
    cards: 'بطاقاتي',
    study: 'الدراسة',
    meals: 'الإطعام',
    transport: 'النقل',
    account: 'حسابي'
  };

  const api = new global.WebetuAPI();
  const { getAlgeriaToday, formatDateISO, addDays } = global.AlgeriaDateUtils;

  const QRGen = {
    toSvg(text, fgColor = '#000000', bgColor = '#FFFFFF') {
      return global.WebetuCrypto.renderQrSvg(text, fgColor, bgColor);
    }
  };

  function $(id) { return document.getElementById(id); }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isSafeImg(uri) {
    return typeof uri === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(uri);
  }

  let toastTimer = null;
  function showToast(msg, type = '') {
    const el = $('toast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'toast'; }, 2800);
  }

  function defaultWeeklyPlan() {
    const plan = {};
    for (let d = 0; d < 7; d++) {
      const isWork = d >= 0 && d <= 4;
      plan[d] = {
        1: { enabled: false, depotId: '' },
        2: { enabled: isWork, depotId: '' },
        3: { enabled: isWork, depotId: '' }
      };
    }
    return plan;
  }

  function defaultState() {
    return {
      theme: 'system',
      accent: 'sky',
      language: (global.WebetuI18n && global.WebetuI18n.storedLanguage()) || 'ar',
      session: null,
      profile: null,
      study: {
        cc: [], exams: [], coefficients: [], bilans: [], bilanAnnuel: null,
        timetable: [], examSchedule: [], groups: [], debts: [],
        absences: [], exclusions: [], conges: [], quitus: null
      },
      depots: [],
      reservations: [],
      customClasses: [],
      customBuses: [],
      apiBuses: [],
      favBusIds: [],
      notifs: [],
      gradeFingerprints: {},
      appealFingerprints: {},
      changeFingerprints: {},
      personalAbsences: {},
      localNotifEnabled: true,
      classRemindBeforeMin: 15,
      policyAcceptedVersion: '',
      forcedUpdate: null,
      dismissedUpdateVersion: '',
      autoMeals: {
        enabled: false,
        batchDays: 7,
        renewThreshold: 1,
        lastAutoDate: '',
        plan: defaultWeeklyPlan()
      }
    };
  }

  App.state = defaultState();

  function saveState() {
    return global.WebetuStorage.persistState(App.state);
  }

  const ui = {
    activeTab: 'home',
    studyTab: 'grades',
    gradeKind: 'exams',
    ttMode: 'classes',
    ttDay: getAlgeriaToday().getDay(),
    mealMode: 'manual',
    manualDays: [1],
    depotsLoading: false,
    depotsError: '',
    scheduledNotifCount: 0,
    lastNotifError: '',
    notifDiag: null,
    manualSelection: { 1: { enabled: false, depotId: '' }, 2: { enabled: true, depotId: '' }, 3: { enabled: true, depotId: '' } },
    autoEditDay: getAlgeriaToday().getDay(),
    busFilter: 'all',
    busQuery: '',
    busSearching: false,
    cardFlipped: false,
    syncInFlight: false,
    lastSyncAt: 0,
    pendingConfirm: null,
    sheetLocked: false,
    forceUpdateActive: false,
    updateDownloadUrl: '',
    appealTarget: null,
    gpaRows: [],
    lastExportDataUrl: '',
    lastExportFileName: ''
  };

  const systemThemeQuery = typeof matchMedia !== 'undefined'
    ? matchMedia('(prefers-color-scheme: dark)') : null;
  let systemThemeListenerBound = false;

  function resolvedTheme() {
    const pref = App.state.theme || 'system';
    if (pref === 'system') return (systemThemeQuery && systemThemeQuery.matches) ? 'dark' : 'light';
    return pref === 'dark' ? 'dark' : 'light';
  }

  function applyTheme() {
    const resolved = resolvedTheme();
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-pref', App.state.theme || 'system');
    document.documentElement.setAttribute('data-accent', App.state.accent || 'sky');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#000000' : '#f4f7fc');
    if (systemThemeQuery && !systemThemeListenerBound) {
      systemThemeListenerBound = true;
      const onChange = () => { if ((App.state.theme || 'system') === 'system') applyTheme(); };
      if (typeof systemThemeQuery.addEventListener === 'function') systemThemeQuery.addEventListener('change', onChange);
      else if (typeof systemThemeQuery.addListener === 'function') systemThemeQuery.addListener(onChange);
    }
  }

  function openSheet(html) {
    $('sheetContent').innerHTML = `<div class="sheet-handle"></div>${html}`;
    $('sheetBackdrop').classList.remove('hidden');
    if (global.WebetuI18n) global.WebetuI18n.scan($('sheetContent'));
  }

  function closeSheet(force = false) {
    if (ui.sheetLocked && !force) return;
    ui.sheetLocked = false;
    $('sheetBackdrop').classList.add('hidden');
    $('sheetContent').innerHTML = '';
    if (ui.pendingConfirm) {
      const fn = ui.pendingConfirm;
      ui.pendingConfirm = null;
      fn(false);
    }
  }

  function askConfirm({ title, body, confirmLabel = 'تأكيد', danger = false }) {
    return new Promise((resolve) => {
      ui.pendingConfirm = resolve;
      openSheet(`
        <div class="sheet-title">${escapeHtml(title)}</div>
        <p class="muted sm" style="margin-bottom:16px">${escapeHtml(body)}</p>
        <div class="hero-row">
          <button type="button" class="btn btn-soft" style="flex:1" data-action="confirm-no">إلغاء</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" style="flex:1" data-action="confirm-yes">${escapeHtml(confirmLabel)}</button>
        </div>
      `);
    });
  }

  // ====== Core Data Helpers ======
  function getStudentDisplay() {
    const ind = (App.state.profile && App.state.profile.individu) || {};
    const dia = (App.state.profile && App.state.profile.dia) || {};
    const nomAr = ind.nomArabe || dia.individuNomArabe || '';
    const prenomAr = ind.prenomArabe || dia.individuPrenomArabe || '';
    const nomFr = ind.nomLatin || dia.individuNomLatin || '';
    const prenomFr = ind.prenomLatin || dia.individuPrenomLatin || '';
    const fullAr = `${nomAr} ${prenomAr}`.trim();
    const fullFr = `${nomFr} ${prenomFr}`.trim();
    const first = prenomAr || prenomFr || 'طالب';
    const lang = (App.state && App.state.language) || 'ar';
    const preferLatin = lang === 'fr' || lang === 'en';
    const displayFirst = preferLatin ? (prenomFr || prenomAr || 'طالب') : first;
    const displayFull = preferLatin
      ? (`${nomFr} ${prenomFr}`.trim() || fullAr || 'طالب جامعي')
      : (fullAr || fullFr || 'طالب جامعي');
    const displayEtab = preferLatin
      ? (dia.llEtablissementLatin || dia.llEtablissementArabe || 'الجامعة')
      : (dia.llEtablissementArabe || 'الجامعة');
    return {
      displayFirst,
      displayFull,
      displayEtab,
      nomAr: nomAr || nomFr || '—',
      prenomAr: prenomAr || prenomFr || '—',
      nomFr,
      prenomFr,
      fullAr: fullAr || fullFr || 'طالب جامعي',
      fullFr: fullFr || fullAr,
      first,
      initial: displayFirst.charAt(0) || 'ط',
      birth: ind.dateNaissance || dia.individuDateNaissance || '—',
      birthPlace: ind.lieuNaissanceArabe || dia.individuLieuNaissanceArabe || '',
      etabAr: dia.llEtablissementArabe || 'الجامعة',
      etabFr: dia.llEtablissementLatin || '',
      domaine: dia.ofLlDomaineArabe || dia.ofLlDomaine || '—',
      filiere: dia.ofLlFiliereArabe || dia.ofLlFiliere || '—',
      specialite: dia.ofLlSpecialiteArabe || dia.ofLlSpecialite || '',
      niveau: dia.niveauLibelleLongAr || dia.niveauLibelleLongLt || '',
      year: (App.state.profile && App.state.profile.annee && App.state.profile.annee.code) || dia.anneeAcademiqueCode || '2025/2026',
      matricule: dia.numeroInscription || (App.state.session && App.state.session.username) || ''
    };
  }

  function getDepotIdVal(d) {
    if (!d || typeof d !== 'object') return '';
    const v = d.id ?? d.idDepot ?? d.depot_id ?? d.code;
    return (v !== null && v !== undefined) ? String(v) : '';
  }

  function formatDepotLabel(d, fallbackId = '') {
    if (!d || typeof d !== 'object') return fallbackId ? `مطعم #${fallbackId}` : 'مطعم جامعي';
    const lang = (App.state && App.state.language) || 'ar';
    const arName = d.nameAR || d.nameAr || d.nomAr || d.depot_ar || d.libelleAr || d.designationAr;
    const frName = d.nameFR || d.nameFr || d.nomFr || d.depot_fr || d.nom || d.libelle || d.designation || d.name;
    return String(
      (lang === 'ar' ? (arName || frName) : (frName || arName)) ||
      (fallbackId ? `مطعم #${fallbackId}` : 'مطعم جامعي')
    ).trim();
  }

  function getDefaultDepotId() {
    return (App.state.depots && App.state.depots[0]) ? getDepotIdVal(App.state.depots[0]) : '';
  }

  function getDepotName(depotId) {
    const idStr = String(depotId || '');
    const found = (App.state.depots || []).find(d => getDepotIdVal(d) === idStr);
    return found ? formatDepotLabel(found, idStr) : (idStr ? `مطعم #${idStr}` : 'مطعم جامعي');
  }

  function getReservationMealId(r) {
    if (!r) return 0;
    const direct = Number(r.menu_type ?? r.mealId ?? r.type_repas ?? 0);
    if (direct === 1 || direct === 2 || direct === 3) return direct;
    const lbl = `${r.mealtype_fr || ''} ${r.mealtype_ar || ''} ${r.mealLabel || ''}`.toLowerCase();
    if (lbl.includes('petit') || lbl.includes('فطور')) return 1;
    if (lbl.includes('déjeuner') || lbl.includes('dejeuner') || lbl.includes('غداء')) return 2;
    if (lbl.includes('dîner') || lbl.includes('diner') || lbl.includes('عشاء')) return 3;
    return 0;
  }

  function getReservationDepotName(r) {
    if (!r) return 'مطعم جامعي';
    const lang = (App.state && App.state.language) || 'ar';
    return String((lang === 'ar'
      ? (r.depot_ar || r.depot_fr)
      : (r.depot_fr || r.depot_ar)) || r.restoName || r.depot_name || getDepotName(r.idDepot ?? r.restoId)).trim();
  }

  function parseMinutes(hhmm) {
    const m = String(hhmm || '').match(/(\d{1,2}):(\d{2})/);
    return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : null;
  }

  function normalizeOfficialClass(item) {
    const dayMap = {
      'dimanche': 0, 'lundi': 1, 'mardi': 2, 'mercredi': 3, 'jeudi': 4, 'vendredi': 5, 'samedi': 6,
      'sunday': 0, 'monday': 1, 'tuesday': 2, 'wednesday': 3, 'thursday': 4, 'friday': 5, 'saturday': 6,
      'الأحد': 0, 'الاحد': 0, 'الإثنين': 1, 'الاثنين': 1, 'الثلاثاء': 2, 'الأربعاء': 3, 'الاربعاء': 3, 'الخميس': 4, 'الجمعة': 5, 'السبت': 6
    };
    let day = NaN;
    if (item.jourId !== null && item.jourId !== undefined && String(item.jourId).trim() !== '') {
      const jn = Number(item.jourId);
      if (jn >= 1 && jn <= 7) day = jn - 1;
      else if (jn === 0) day = 0;
    } else if (item.day !== null && item.day !== undefined && String(item.day).trim() !== '') {
      const dn = Number(item.day);
      if (dn >= 0 && dn <= 6) day = dn;
    }
    if (Number.isNaN(day) || day < 0 || day > 6) {
      const frKey = String(item.jourLibelleFr || '').trim().toLowerCase();
      const arKey = String(item.jourLibelleAr || '').trim();
      day = dayMap[frKey] ?? dayMap[arKey] ?? 0;
    }
    const rawStart = String(item.plageHoraireHeureDebut || item.heureDebut || '08:30').trim();
    const rawEnd = String(item.plageHoraireHeureFin || item.heureFin || '10:00').trim();
    return {
      id: `off_${item.id || `${day}_${rawStart}`}`,
      day,
      title: (((App.state && App.state.language) === 'fr' || (App.state && App.state.language) === 'en')
        ? (item.matiereFr || item.mcLibelleFr || item.matiereAr || item.mcLibelleAr)
        : (item.matiereAr || item.mcLibelleAr || item.matiere || item.matiereFr)) || item.apLibelleAr || item.ap || item.apCode || 'حصة',
      start: rawStart.slice(0, 5),
      end: rawEnd.slice(0, 5),
      room: item.refLieuDesignation || item.salle || item.location || '',
      type: item.ap || item.apCode || item.type || '',
      remind: false,
      isCustom: false
    };
  }

  function getAllClassesForDay(dayIdx) {
    const official = (App.state.study.timetable || []).map(normalizeOfficialClass).filter(c => c.day === dayIdx);
    const custom = (App.state.customClasses || []).filter(c => Number(c.day) === dayIdx).map(c => ({ ...c, isCustom: true }));
    return [...official, ...custom].sort((a, b) => (parseMinutes(a.start) ?? 0) - (parseMinutes(b.start) ?? 0));
  }

  function getNextClassInfo() {
    const now = getAlgeriaToday();
    const curDay = now.getDay();
    const curMin = now.getHours() * 60 + now.getMinutes();

    for (let offset = 0; offset < 7; offset++) {
      const d = (curDay + offset) % 7;
      const list = getAllClassesForDay(d);
      for (const c of list) {
        const sm = parseMinutes(c.start);
        if (offset > 0 || (sm !== null && sm >= curMin)) {
          return { ...c, dayOffset: offset, dayLabel: offset === 0 ? 'اليوم' : (offset === 1 ? 'غداً' : DAYS_AR[d]) };
        }
      }
    }
    return null;
  }

  function getAllBuses() {
    const merged = new Map();
    [...(App.state.customBuses || []), ...(App.state.apiBuses || [])].forEach(b => {
      if (b && b.id) merged.set(String(b.id), b);
    });
    return Array.from(merged.values());
  }

  function getNextBusDeparture(bus) {
    const now = getAlgeriaToday();
    const curMin = now.getHours() * 60 + now.getMinutes();
    const times = (bus.times || []).map(t => ({ t, m: parseMinutes(t) })).filter(x => x.m !== null).sort((a, b) => a.m - b.m);
    if (!times.length) return null;
    const upcoming = times.find(x => x.m >= curMin);
    if (upcoming) return { time: upcoming.t, diffMin: upcoming.m - curMin };
    return { time: times[0].t, diffMin: (1440 - curMin) + times[0].m, tomorrow: true };
  }

  function getNextSavedBus() {
    const favs = getAllBuses().filter(b => App.state.favBusIds.includes(String(b.id)));
    if (!favs.length) return null;
    let best = null;
    for (const b of favs) {
      const dep = getNextBusDeparture(b);
      if (!dep) continue;
      if (!best || dep.diffMin < best.dep.diffMin) best = { bus: b, dep };
    }
    return best;
  }

  function getLatestGpa() {
    const ann = App.state.study.bilanAnnuel;
    const bilans = App.state.study.bilans || [];
    const latest = bilans[bilans.length - 1] || ann;
    if (!latest) return null;
    const val = Number(latest.moyenne ?? latest.moyenneGenerale ?? latest.moyenneSn);
    const lang = (App.state && App.state.language) || 'ar';
    const label = lang === 'ar'
      ? (latest.periodeLibelleAr || latest.periodeLibelleFr)
      : (latest.periodeLibelleFr || latest.periodeLibelleAr);
    return Number.isFinite(val) ? { val, label: label || 'المعدل' } : null;
  }

  function getAbsenceKey(c) {
    return `${String(c.title || '').trim()}__${String(c.type || '').trim()}`;
  }

  Object.assign(App, {
    APP_VERSION,
    ICONS,
    POLICY_VERSION,
    DAYS_AR,
    DAYS_SHORT,
    MEALS,
    TAB_TITLES,
    api,
    getAlgeriaToday,
    formatDateISO,
    addDays,
    QRGen,
    $,
    escapeHtml,
    isSafeImg,
    showToast,
    defaultWeeklyPlan,
    defaultState,
    saveState,
    ui,
    applyTheme,
    openSheet,
    closeSheet,
    askConfirm,
    getStudentDisplay,
    getDepotIdVal,
    formatDepotLabel,
    getDefaultDepotId,
    getDepotName,
    getReservationMealId,
    getReservationDepotName,
    parseMinutes,
    normalizeOfficialClass,
    getAllClassesForDay,
    getNextClassInfo,
    getAllBuses,
    getNextBusDeparture,
    getNextSavedBus,
    getLatestGpa,
    getAbsenceKey
  });
})(window);
