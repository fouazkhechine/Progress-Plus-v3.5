(function (global) {
  'use strict';

  const App = global.WebetuApp;
  const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes (saves battery & avoids server rate-limits)
  const VISIBILITY_SYNC_MIN_GAP_MS = 60 * 1000; // Minimum 60s between resume syncs

  function renderActiveView() {
    App.renderTopbarAvatar();
    App.updateNotifDot();
    const topbar = App.$('appTopbar');
    if (topbar) topbar.classList.toggle('hidden', App.ui.activeTab === 'home');
    if (App.ui.activeTab === 'home') App.renderHome();
    else if (App.ui.activeTab === 'cards') App.renderCards();
    else if (App.ui.activeTab === 'study') App.renderStudy();
    else if (App.ui.activeTab === 'meals') App.renderMeals();
    else if (App.ui.activeTab === 'transport') App.renderTransport();
    else if (App.ui.activeTab === 'account') App.renderAccount();
    if (global.WebetuI18n) global.WebetuI18n.scan(document.body);
  }

  function isSheetOpen() {
    const backdrop = App.$('sheetBackdrop');
    return Boolean(backdrop && !backdrop.classList.contains('hidden'));
  }

  function switchTab(tab) {
    if (!App.TAB_TITLES[tab]) return;
    App.ui.activeTab = tab;
    App.$('topbarTitle').textContent = App.TAB_TITLES[tab];
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${tab}`));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle(
      'active',
      b.dataset.nav === tab || (tab === 'cards' && b.dataset.nav === 'account')
    ));
    renderActiveView();
    if (tab === 'meals' && App.state.session && App.state.profile && !App.state.depots.length && !App.ui.depotsLoading) {
      App.syncMealsData({ silent: false });
    }
  }

  function switchStudyTab(sub) {
    App.ui.studyTab = sub;
    document.querySelectorAll('[data-study-tab]').forEach(b => b.classList.toggle('active', b.dataset.studyTab === sub));
    ['grades', 'bilan', 'timetable', 'status'].forEach(k => {
      App.$(`study-${k}`).classList.toggle('hidden', k !== sub);
    });
    App.renderStudy();
  }

  function setSyncSpinning(spinning) {
    const btn = App.$('btnSyncNow');
    if (btn) {
      btn.classList.toggle('is-spinning', Boolean(spinning));
      btn.disabled = Boolean(spinning);
    }
  }

  function getBackgroundSyncPlugin() {
    // BackgroundSync is an Android-only native plugin (WorkManager); no-op on iOS.
    try {
      if (global.Capacitor && typeof global.Capacitor.getPlatform === 'function' && global.Capacitor.getPlatform() === 'ios') return null;
    } catch (_) {}
    return (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.BackgroundSync) || null;
  }

  async function syncNativeBackgroundConfig() {
    const plug = getBackgroundSyncPlugin();
    if (!plug || typeof plug.configure !== 'function') return;
    const { state, api } = App;
    if (!state.session || !state.session.token) {
      try { await plug.clear(); } catch (_) {}
      return;
    }
    const prof = state.profile || {};
    const dia = prof.dia || {};
    const autoMealsPayload = {
      batchDays: Math.min(7, Math.max(1, Number((state.autoMeals && state.autoMeals.batchDays) || 7))),
      renewThreshold: Math.min(6, Math.max(0, Number((state.autoMeals && state.autoMeals.renewThreshold) ?? 1))),
      lastAutoDate: (state.autoMeals && state.autoMeals.lastAutoDate) || '',
      defaultDepotId: App.getDefaultDepotId(),
      plan: (state.autoMeals && state.autoMeals.plan) || {}
    };
    try {
      await plug.configure({
        token: String(state.session.token || ''),
        uuid: String(state.session.uuid || ''),
        diaId: dia.id != null ? String(dia.id) : '',
        ofId: (dia.ouvertureOffreFormationId || dia.offreFormationId) != null ? String(dia.ouvertureOffreFormationId || dia.offreFormationId) : '',
        nivId: dia.niveauId != null ? String(dia.niveauId) : '',
        wilaya: prof.wilaya != null ? String(prof.wilaya) : '',
        residence: prof.residence != null ? String(prof.residence) : '',
        onouToken: String(state.session.onouToken || ''),
        onouBase: String(api.onouBase || 'https://gs-api.onou.dz/api'),
        localNotifEnabled: Boolean(state.localNotifEnabled),
        autoMealsEnabled: Boolean(state.autoMeals && state.autoMeals.enabled),
        autoMealsJson: JSON.stringify(autoMealsPayload),
        gradeFingerprintsJson: JSON.stringify(state.gradeFingerprints || {}),
        appealFingerprintsJson: JSON.stringify(state.appealFingerprints || {}),
        changeFingerprintsJson: JSON.stringify(state.changeFingerprints || {})
      });
    } catch (_) {}
  }

  async function consumeNativeBackgroundUpdates() {
    const plug = getBackgroundSyncPlugin();
    if (!plug || typeof plug.consumePendingState !== 'function') return;
    try {
      const res = await plug.consumePendingState();
      if (!res) return;
      let changed = false;

      if (res.pendingNotifsJson) {
        const list = JSON.parse(res.pendingNotifsJson);
        if (Array.isArray(list) && list.length) {
          App.state.notifs = [...list.reverse(), ...(App.state.notifs || [])].slice(0, 40);
          App.updateNotifDot();
          changed = true;
        }
      }
      if (res.autoMealsJson) {
        const bgAuto = JSON.parse(res.autoMealsJson);
        if (bgAuto && bgAuto.lastAutoDate && bgAuto.lastAutoDate > String(App.state.autoMeals.lastAutoDate || '')) {
          App.state.autoMeals.lastAutoDate = bgAuto.lastAutoDate;
          changed = true;
        }
      }
      if (res.onouToken && App.state.session && !App.state.session.onouToken) {
        App.state.session.onouToken = res.onouToken;
        changed = true;
      }
      if (res.gradeFingerprintsJson) {
        const g = JSON.parse(res.gradeFingerprintsJson);
        if (g && Object.keys(g).length) {
          App.state.gradeFingerprints = { ...(App.state.gradeFingerprints || {}), ...g };
          changed = true;
        }
      }
      if (res.appealFingerprintsJson) {
        const a = JSON.parse(res.appealFingerprintsJson);
        if (a && Object.keys(a).length) {
          App.state.appealFingerprints = { ...(App.state.appealFingerprints || {}), ...a };
          changed = true;
        }
      }
      if (res.changeFingerprintsJson) {
        const c = JSON.parse(res.changeFingerprintsJson);
        if (c && Object.keys(c).length) {
          App.state.changeFingerprints = { ...(App.state.changeFingerprints || {}), ...c };
          changed = true;
        }
      }
      if (changed) App.saveState();
    } catch (_) {}
  }

  async function syncAllData({ silent = true, force = false } = {}) {
    const { state, ui, api, showToast } = App;
    if (!state.session || ui.syncInFlight) return;
    if (!force && ui.lastSyncAt && (Date.now() - ui.lastSyncAt) < VISIBILITY_SYNC_MIN_GAP_MS) return;

    ui.syncInFlight = true;
    setSyncSpinning(true);
    try {
      await consumeNativeBackgroundUpdates();
      await api.fetchConfig();
      const profile = await api.fetchAcademicProfile(state.session.token, state.session.uuid);
      state.profile = profile;

      const study = await api.fetchStudyData(state.session.token, state.session.uuid, profile.dia);
      App.detectNewGrades(study);
      state.study = study;
      ui.lastSyncAt = Date.now();

      App.saveState();
      renderActiveView();

      await App.syncMealsData({ silent: true });
      await App.scheduleLocalReminders();

      if (state.autoMeals.enabled) {
        await App.runAutoBooking(true);
      }
      await syncNativeBackgroundConfig();
      if (!silent) showToast('تم تحديث البيانات بنجاح', 'ok');
    } catch (err) {
      if (err && (err.status === 401 || err.status === 403)) {
        clearSensitiveUserData();
        showLoginScreen();
        showToast('انتهت الجلسة، يرجى إعادة الدخول', 'danger');
      } else if (!silent) {
        showToast(err.message || 'تعذّر تحديث البيانات', 'danger');
      }
    } finally {
      ui.syncInFlight = false;
      setSyncSpinning(false);
    }
  }

  function clearSensitiveUserData() {
    const empty = App.defaultState();
    const { state, ui, $ } = App;
    state.session = null;
    state.profile = null;
    state.study = empty.study;
    state.depots = [];
    state.reservations = [];
    state.notifs = [];
    state.gradeFingerprints = {};
    state.appealFingerprints = {};
    state.changeFingerprints = {};
    ui.lastNotifError = '';
    ui.notifDiag = null;
    ui.lastSyncAt = 0;
    state.personalAbsences = {};
    ui.cardFlipped = false;
    ui.appealTarget = null;
    ui.gpaRows = [];
    ui.lastExportDataUrl = '';
    const passEl = $('loginPass');
    if (passEl) passEl.value = '';
    App.closeFullscreenCard();
    App.closeSheet(true);
    App.cancelManagedLocalNotifications();
    const bgPlug = getBackgroundSyncPlugin();
    if (bgPlug && typeof bgPlug.clear === 'function') {
      try { bgPlug.clear(); } catch (_) {}
    }
    global.WebetuStorage.clearSessionOnly();
    App.saveState();
  }

  function showLoginScreen() {
    App.closeFullscreenCard();
    App.$('appShell').classList.add('hidden');
    App.$('loginView').classList.remove('hidden');
  }

  // ====== Login screen extras (WebEtu-Login design) ======
  const LOGIN_REMEMBER_KEY = 'progress_remembered_matricule';
  const LOGIN_EYE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
  const LOGIN_HIDE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
  const LOGIN_ARROW_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>';

  function setLoginError(msg) {
    const el = App.$('loginError');
    if (el) el.textContent = msg || '';
  }

  function updateLoginLangLabel(lang) {
    const el = App.$('loginLangLabel');
    if (el) el.textContent = lang === 'ar' ? 'Français' : 'العربية';
  }

  function initLoginExtras() {
    const userEl = App.$('loginUser');
    const remEl = App.$('loginRemember');
    let remembered = '';
    try { remembered = localStorage.getItem(LOGIN_REMEMBER_KEY) || ''; } catch (_) {}
    if (remembered && userEl && !userEl.value) userEl.value = remembered;
    if (remEl) remEl.checked = !!remembered;
    updateLoginLangLabel(App.state.language || 'ar');
  }

  function showAppShell() {
    App.$('loginView').classList.add('hidden');
    App.$('appShell').classList.remove('hidden');
    renderActiveView();
  }

  // ====== Event Delegation (100% CSP/XSS-Safe) ======
  document.addEventListener('click', async (e) => {
    const { $, ui, state, api, ICONS, MEALS, QRGen, escapeHtml, showToast, getAlgeriaToday, formatDateISO, addDays } = App;

    const navEl = e.target.closest('[data-nav]');
    if (navEl) {
      const target = navEl.dataset.nav;
      const sub = navEl.dataset.studySub;
      switchTab(target);
      if (target === 'study' && sub) switchStudyTab(sub);
      return;
    }

    const stBtn = e.target.closest('[data-study-tab]');
    if (stBtn) { switchStudyTab(stBtn.dataset.studyTab); return; }

    const gkBtn = e.target.closest('[data-grade-kind]');
    if (gkBtn) { ui.gradeKind = gkBtn.dataset.gradeKind; App.renderGrades(); return; }

    const ttmBtn = e.target.closest('[data-tt-mode]');
    if (ttmBtn) { ui.ttMode = ttmBtn.dataset.ttMode; App.renderTimetable(); return; }

    const ttdBtn = e.target.closest('[data-tt-day]');
    if (ttdBtn) { ui.ttDay = Number(ttdBtn.dataset.ttDay); App.renderTimetable(); return; }

    const mmBtn = e.target.closest('[data-meal-mode]');
    if (mmBtn) { ui.mealMode = mmBtn.dataset.mealMode; App.renderMeals(); return; }

    const mOffBtn = e.target.closest('[data-manual-off]');
    if (mOffBtn) {
      const off = Number(mOffBtn.dataset.manualOff);
      const cur = Array.isArray(ui.manualDays) ? [...ui.manualDays] : [1];
      const pos = cur.indexOf(off);
      if (pos >= 0) {
        if (cur.length > 1) cur.splice(pos, 1);
      } else {
        cur.push(off);
      }
      cur.sort((a, b) => a - b);
      ui.manualDays = cur.slice(0, 7);
      App.renderMeals();
      return;
    }

    const aDayBtn = e.target.closest('[data-auto-day]');
    if (aDayBtn) { ui.autoEditDay = Number(aDayBtn.dataset.autoDay); App.renderMeals(); return; }

    const bfBtn = e.target.closest('[data-bus-filter]');
    if (bfBtn) { ui.busFilter = bfBtn.dataset.busFilter; App.renderTransport(); return; }

    const motifBtn = e.target.closest('[data-appeal-motif]');
    if (motifBtn && ui.appealTarget) {
      ui.appealTarget.motif = Number(motifBtn.dataset.appealMotif);
      document.querySelectorAll('[data-appeal-motif]').forEach(b => {
        const sel = Number(b.dataset.appealMotif) === ui.appealTarget.motif;
        b.classList.toggle('selected', sel);
        b.lastElementChild.innerHTML = sel ? ICONS.check : '';
      });
      return;
    }

    const langDialog = $('loginLangDialog');
    if (langDialog && e.target === langDialog) { langDialog.close(); return; }

    const actEl = e.target.closest('[data-action]');
    if (!actEl) return;
    const action = actEl.dataset.action;

    if (action === 'open-login-language') {
      const dlg = $('loginLangDialog');
      if (dlg && typeof dlg.showModal === 'function' && !dlg.open) dlg.showModal();
      return;
    }

    if (action === 'close-login-language') {
      const dlg = $('loginLangDialog');
      if (dlg && dlg.open) dlg.close();
      return;
    }

    if (action === 'toggle-login-password') {
      const input = $('loginPass');
      if (input) {
        input.type = input.type === 'text' ? 'password' : 'text';
        actEl.setAttribute('aria-pressed', String(input.type === 'text'));
        actEl.innerHTML = input.type === 'text' ? LOGIN_HIDE_SVG : LOGIN_EYE_SVG;
      }
      return;
    }

    if (action === 'close-sheet-backdrop') {
      if (e.target === $('sheetBackdrop')) App.closeSheet();
      return;
    }

    if (action === 'confirm-yes' || action === 'confirm-no') {
      const fn = ui.pendingConfirm;
      ui.pendingConfirm = null;
      $('sheetBackdrop').classList.add('hidden');
      $('sheetContent').innerHTML = '';
      if (fn) fn(action === 'confirm-yes');
      return;
    }

    if (action === 'flip-card') {
      ui.cardFlipped = !ui.cardFlipped;
      $('officialCard3d').classList.toggle('is-flipped', ui.cardFlipped);
      return;
    }

    if (action === 'open-fs-card') {
      const vp = $('officialViewport');
      $('fsCardMount').appendChild(vp);
      $('fsCardOverlay').classList.remove('hidden');
      return;
    }

    if (action === 'close-fs-card') { App.closeFullscreenCard(); return; }
    if (action === 'close-sheet') { App.closeSheet(); return; }
    if (action === 'save-lockscreen-img') { await App.saveLockscreenImage(); return; }

    if (action === 'set-theme') {
      state.theme = actEl.dataset.val;
      App.saveState();
      App.applyTheme();
      if (isSheetOpen()) App.openAccountSheet();
      else renderActiveView();
      return;
    }

    if (action === 'set-accent') {
      state.accent = actEl.dataset.val;
      App.saveState();
      App.applyTheme();
      if (isSheetOpen()) App.openAccountSheet();
      else renderActiveView();
      return;
    }

    if (action === 'set-language') {
      const lang = actEl.dataset.val;
      state.language = lang;
      App.saveState();
      if (global.WebetuI18n) global.WebetuI18n.setLanguage(lang);
      const langDlg = $('loginLangDialog');
      if (langDlg && langDlg.open) langDlg.close();
      updateLoginLangLabel(lang);
      if (isSheetOpen()) App.openAccountSheet();
      else renderActiveView();
      return;
    }

    if (action === 'open-account-info') { App.openAccountInfoSheet(); return; }

    if (action === 'clear-notifs') {
      state.notifs = [];
      App.saveState();
      App.updateNotifDot();
      App.openNotifsSheet();
      return;
    }

    if (action === 'open-policy') {
      e.preventDefault();
      App.openPolicySheet(false);
      return;
    }

    if (action === 'accept-policy') {
      state.policyAcceptedVersion = App.POLICY_VERSION;
      App.saveState();
      const chk = $('loginPolicyCheck');
      if (chk) chk.checked = true;
      App.closeSheet(true);
      if (state.session && state.localNotifEnabled) {
        App.ensureNotifPermission().then(ok => { if (ok) App.scheduleLocalReminders(); });
      }
      return;
    }

    if (action === 'logout') {
      const ok = await App.askConfirm({ title: 'تسجيل الخروج', body: 'هل تريد تسجيل الخروج ومسح بيانات الجلسة من الجهاز؟', confirmLabel: 'خروج', danger: true });
      if (!ok) return;
      clearSensitiveUserData();
      showLoginScreen();
      return;
    }

    if (action === 'open-appeal') {
      App.openAppealSheet(actEl.dataset.kind, actEl.dataset.mcId, actEl.dataset.title);
      return;
    }

    if (action === 'submit-appeal' && ui.appealTarget) {
      const btn = $('btnSubmitAppeal');
      if (btn) btn.disabled = true;
      try {
        const diaId = state.profile && state.profile.dia && state.profile.dia.id;
        if (!diaId) throw new Error('بيانات التسجيل غير مكتملة');
        await api.submitGradeAppeal(state.session.token, {
          kind: ui.appealTarget.kind,
          diaId,
          mcId: ui.appealTarget.mcId,
          motif: ui.appealTarget.motif
        });
        const list = ui.appealTarget.kind === 'cc' ? state.study.cc : state.study.exams;
        const item = list.find(g => String(g.mcId ?? g.rattachementMcId ?? g.id) === String(ui.appealTarget.mcId));
        if (item) item.recoursDemande = true;
        App.saveState();
        App.closeSheet();
        App.renderGrades();
        showToast('تم إرسال الطعن بنجاح', 'ok');
      } catch (err) {
        showToast(err.message || 'تعذّر إرسال الطعن', 'danger');
        if (btn) btn.disabled = false;
      }
      return;
    }

    if (action === 'open-gpa-calc') { App.openGpaCalcSheet(); return; }

    if (action === 'calc-add-row') {
      ui.gpaRows.push({ name: `مقياس ${ui.gpaRows.length + 1}`, coef: 2, exam: 10, cc: 10, wEx: 0.6, wCc: 0.4 });
      const wrap = $('calcRowsWrap');
      if (wrap) {
        const i = ui.gpaRows.length - 1;
        const r = ui.gpaRows[i];
        const row = document.createElement('div');
        row.className = 'sim-mod';
        row.innerHTML = `
          <div class="hero-row">
            <span class="bold sm" style="flex:1">${escapeHtml(r.name)}</span>
            <span class="tag ltr">60/40</span>
            <span id="simMod_${i}" class="grade-pill grade-pass" style="min-width:44px;padding:2px 6px;font-size:11.5px">10.00</span>
          </div>
          <div class="sim-inputs">
            <div><span class="sim-mini-lbl">الامتحان</span><input class="sim-mini-inp ltr" type="number" step="0.25" min="0" max="20" value="10" data-calc-idx="${i}" data-calc-field="exam" /></div>
            <div><span class="sim-mini-lbl">المراقبة CC</span><input class="sim-mini-inp ltr" type="number" step="0.25" min="0" max="20" value="10" data-calc-idx="${i}" data-calc-field="cc" /></div>
            <div><span class="sim-mini-lbl">المعامل</span><input class="sim-mini-inp ltr" type="number" step="0.5" min="1" max="10" value="2" data-calc-idx="${i}" data-calc-field="coef" /></div>
          </div>`;
        wrap.appendChild(row);
        App.updateCalcResult();
      }
      return;
    }

    if (action === 'cycle-absence') {
      const key = actEl.dataset.absKey;
      if (!state.personalAbsences) state.personalAbsences = {};
      const cur = Number(state.personalAbsences[key] || 0);
      const next = (cur + 1) % 4;
      state.personalAbsences[key] = next;
      App.saveState();
      App.renderTimetable();
      if (next === 2) showToast('تنبيه: تبقّى لك غياب واحد فقط قبل الإقصاء', '');
      else if (next === 3) showToast('تحذير: بلغت 3 غيابات في هذا المقياس', 'danger');
      return;
    }

    if (action === 'export-lockscreen') { App.exportTimetableLockscreen(); return; }
    if (action === 'open-add-class') { App.openAddClassSheet(); return; }

    if (action === 'del-class') {
      state.customClasses = (state.customClasses || []).filter(c => String(c.id) !== String(actEl.dataset.id));
      App.saveState();
      App.scheduleLocalReminders();
      App.renderTimetable();
      return;
    }

    if (action === 'refresh-meals') { await App.syncMealsData({ silent: false }); return; }

    if (action === 'open-account') { App.openAccountSheet(); return; }

    if (action === 'set-class-remind') {
      const mins = Math.max(5, Math.min(120, Number(actEl.dataset.val) || 15));
      state.classRemindBeforeMin = mins;
      App.saveState();
      App.openAccountSheet();
      await App.scheduleLocalReminders();
      showToast(mins === 60 ? 'سيصلك التذكير قبل ساعة من الحصة' : `سيصلك التذكير قبل ${mins} دقيقة من الحصة`, 'ok');
      return;
    }

    if (action === 'check-app-update') {
      showToast('جاري التحقق من التحديثات...', '');
      await App.checkForAppUpdates({ manual: true });
      return;
    }

    if (action === 'recheck-app-update') {
      await App.checkForAppUpdates({ manual: true });
      return;
    }

    if (action === 'download-app-update') {
      App.openExternalDownload(ui.updateDownloadUrl);
      return;
    }

    if (action === 'dismiss-optional-update') {
      state.dismissedUpdateVersion = String(actEl.dataset.ver || '');
      App.saveState();
      App.closeSheet();
      return;
    }

    if (action === 'open-exact-alarm') {
      const plug = App.getLocalNotifPlugin();
      if (plug && typeof plug.changeExactNotificationSetting === 'function') {
        try {
          await plug.changeExactNotificationSetting();
          setTimeout(App.refreshNotifDiagUI, 800);
        } catch (err) {
          showToast(App.errToStr(err) || 'افتح إعدادات التطبيق ← المنبهات والتذكيرات', '');
        }
      } else {
        showToast('افتح إعدادات الهاتف ← التطبيقات ← Progress Plus ← المنبهات والتذكيرات', '');
      }
      return;
    }

    if (action === 'select-all-manual-days') {
      const all = [1, 2, 3, 4, 5, 6, 7];
      const cur = Array.isArray(ui.manualDays) ? ui.manualDays : [1];
      ui.manualDays = cur.length === 7 ? [1] : all;
      App.renderMeals();
      return;
    }

    if (action === 'book-manual') {
      if (!state.profile || (state.profile.wilaya == null && state.profile.residence == null)) {
        showToast('خدمة الإطعام غير متاحة لهذا الحساب', 'danger');
        return;
      }
      const btn = $('btnConfirmManualMeal');
      const offs = (Array.isArray(ui.manualDays) && ui.manualDays.length ? ui.manualDays : [1]).slice(0, 7);
      const today = getAlgeriaToday();
      const targetDates = offs.map(off => formatDateISO(addDays(today, off)));
      const defDepot = App.getDefaultDepotId();
      const selected = MEALS.filter(m => ui.manualSelection[m.id] && ui.manualSelection[m.id].enabled);
      if (!selected.length) { showToast('اختر وجبة واحدة على الأقل', 'danger'); return; }
      btn.disabled = true;
      try {
        for (const m of selected) {
          const depotId = ui.manualSelection[m.id].depotId || defDepot;
          if (!depotId) throw new Error('اختر المطعم أولاً أو اضغط على تحديث المطاعم');
          await App.withOnouRetry(onouToken => api.reserveMealBatch({
            onouToken,
            uuid: state.session.uuid,
            wilaya: state.profile.wilaya,
            residence: state.profile.residence ?? null,
            progresToken: state.session.token,
            dates: targetDates,
            menuType: m.id,
            depotId
          }));
        }
        state.reservations = await api.fetchReservations(
          state.session.uuid, state.profile.wilaya, state.profile.residence ?? null, state.session.token, state.session.onouToken
        );
        App.saveState();
        App.renderMeals();
        const dCount = targetDates.length;
        const dLabel = dCount === 1 ? 'يوم واحد' : (dCount === 2 ? 'يومان' : `${dCount} أيام`);
        showToast(`تم تأكيد الحجز (${dLabel})`, 'ok');
      } catch (err) {
        showToast(err.message || 'فشل الحجز', 'danger');
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (action === 'copy-day-work' || action === 'copy-day-all') {
      const src = JSON.parse(JSON.stringify(state.autoMeals.plan[ui.autoEditDay] || {}));
      const targets = action === 'copy-day-work' ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6];
      targets.forEach(d => { state.autoMeals.plan[d] = JSON.parse(JSON.stringify(src)); });
      App.saveState();
      syncNativeBackgroundConfig();
      App.renderMeals();
      showToast('تم نسخ البرنامج', 'ok');
      return;
    }

    if (action === 'run-auto-now') {
      const btn = $('btnRunAutoNow');
      btn.disabled = true;
      await App.runAutoBooking(false);
      btn.disabled = false;
      return;
    }

    if (action === 'show-meal-qr') {
      const code = `MEAL:${actEl.dataset.id}:${(state.session && state.session.uuid) || ''}`;
      App.openSheet(`
        <div class="sheet-title">${escapeHtml(actEl.dataset.label || 'تذكرة الوجبة')}</div>
        <div class="qr-modal-box">${QRGen.toSvg(code)}</div>
      `);
      return;
    }

    if (action === 'cancel-meal') {
      const id = actEl.dataset.id;
      const ok = await App.askConfirm({ title: 'إلغاء الحجز', body: 'هل تريد إلغاء حجز هذه الوجبة؟', confirmLabel: 'إلغاء الحجز', danger: true });
      if (!ok) return;
      try {
        await App.withOnouRetry(onouToken => api.deleteReservation({
          id,
          onouToken,
          uuid: state.session.uuid,
          wilaya: state.profile.wilaya,
          residence: state.profile.residence,
          progresToken: state.session.token
        }));
        state.reservations = (state.reservations || []).filter(r => String(r.id) !== String(id));
        App.saveState();
        App.renderMeals();
        showToast('تم إلغاء الحجز', 'ok');
      } catch (err) {
        showToast(err.message || 'تعذّر إلغاء الحجز', 'danger');
      }
      return;
    }

    if (action === 'search-bus') { await App.searchAndLoadBuses(); return; }
    if (action === 'open-add-bus') { App.openAddBusSheet(); return; }

    if (action === 'toggle-fav-bus') {
      const id = String(actEl.dataset.id);
      const idx = state.favBusIds.indexOf(id);
      if (idx >= 0) state.favBusIds.splice(idx, 1);
      else state.favBusIds.push(id);
      App.saveState();
      App.scheduleLocalReminders();
      App.renderTransport();
      return;
    }

    if (action === 'del-bus') {
      const id = String(actEl.dataset.id);
      state.customBuses = (state.customBuses || []).filter(b => String(b.id) !== id);
      state.favBusIds = state.favBusIds.filter(f => f !== id);
      App.saveState();
      App.scheduleLocalReminders();
      App.renderTransport();
      return;
    }
  });

  // Form submissions
  document.addEventListener('submit', async (e) => {
    const { $, ui, state, api, showToast } = App;

    if (e.target.id === 'loginForm') {
      e.preventDefault();
      const user = $('loginUser').value.trim();
      const pass = $('loginPass').value;
      setLoginError('');
      if (!user || !pass) { setLoginError('أدخل رقم التسجيل وكلمة المرور'); showToast('أدخل رقم التسجيل وكلمة المرور', 'danger'); return; }
      const policyChk = $('loginPolicyCheck');
      if (policyChk && !policyChk.checked) {
        setLoginError('يرجى الموافقة على سياسة التطبيق أولاً');
        showToast('يرجى الموافقة على سياسة التطبيق أولاً', 'danger');
        return;
      }
      const remChk = $('loginRemember');
      try {
        if (remChk && remChk.checked) localStorage.setItem(LOGIN_REMEMBER_KEY, user);
        else localStorage.removeItem(LOGIN_REMEMBER_KEY);
      } catch (_) {}
      state.policyAcceptedVersion = App.POLICY_VERSION;
      const btn = $('loginBtn');
      btn.disabled = true;
      btn.textContent = 'جاري الدخول...';
      try {
        const sess = await api.login(user, pass);
        $('loginPass').value = '';
        state.session = sess;
        App.saveState();
        showAppShell();
        await syncAllData({ silent: true, force: true });
      } catch (err) {
        setLoginError(err.message || 'فشل تسجيل الدخول');
        showToast(err.message || 'فشل تسجيل الدخول', 'danger');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>تسجيل الدخول</span><span class="login-arrow">' + LOGIN_ARROW_SVG + '</span>';
      }
      return;
    }

    if (e.target.id === 'addClassForm') {
      e.preventDefault();
      const title = $('clsTitle').value.trim();
      if (!title) return;
      state.customClasses.push({
        id: `cls_${Date.now()}`,
        title,
        day: Number($('clsDay').value),
        type: $('clsType').value,
        start: $('clsStart').value || '08:30',
        room: $('clsRoom').value.trim()
      });
      ui.ttDay = Number($('clsDay').value);
      App.saveState();
      App.scheduleLocalReminders();
      App.closeSheet();
      App.renderTimetable();
      showToast('تمت إضافة الحصة', 'ok');
      return;
    }

    if (e.target.id === 'addBusForm') {
      e.preventDefault();
      const code = $('busCode').value.trim();
      const name = $('busName').value.trim();
      if (!code || !name) return;
      const stops = $('busStops').value.split(/[،,]/).map(s => s.trim()).filter(Boolean);
      const times = $('busTimes').value.split(/[،,\s]+/).map(s => s.trim()).filter(t => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t));
      const newBus = { id: `cbus_${Date.now()}`, code, name, stops, times, isCustom: true };
      state.customBuses.unshift(newBus);
      state.favBusIds.push(newBus.id);
      App.saveState();
      App.scheduleLocalReminders();
      App.closeSheet();
      App.renderTransport();
      showToast('تمت إضافة الخط', 'ok');
    }
  });

  document.addEventListener('change', (e) => {
    const { ui, state, showToast } = App;
    const t = e.target;
    if (t.dataset.manualToggle) {
      const mId = Number(t.dataset.manualToggle);
      ui.manualSelection[mId] = { enabled: t.checked, depotId: (ui.manualSelection[mId] && ui.manualSelection[mId].depotId) || App.getDefaultDepotId() };
      App.renderMeals();
      return;
    }
    if (t.dataset.manualDepot) {
      const mId = Number(t.dataset.manualDepot);
      ui.manualSelection[mId] = { enabled: true, depotId: t.value };
      return;
    }
    if (t.id === 'localNotifToggle') {
      state.localNotifEnabled = t.checked;
      App.saveState();
      syncNativeBackgroundConfig();
      const remindRow = App.$('classRemindRow');
      if (remindRow) {
        remindRow.classList.toggle('is-dimmed', !t.checked);
        remindRow.querySelectorAll('.remind-pill').forEach(b => { b.disabled = !t.checked; });
      }
      if (t.checked) {
        App.ensureNotifPermission().then(ok => {
          App.scheduleLocalReminders().then(App.refreshNotifDiagUI);
          showToast(ok ? 'تم تفعيل تنبيهات الهاتف' : 'يرجى السماح بالإشعارات من إعدادات الهاتف', ok ? 'ok' : '');
        });
      } else {
        App.scheduleLocalReminders().then(App.refreshNotifDiagUI);
        showToast('تم إيقاف تنبيهات الهاتف', '');
      }
      return;
    }
    if (t.id === 'autoMealToggle') {
      state.autoMeals.enabled = t.checked;
      App.saveState();
      syncNativeBackgroundConfig();
      if (t.checked) App.runAutoBooking(true);
      return;
    }
    if (t.id === 'autoBatchDays') {
      state.autoMeals.batchDays = Math.min(7, Math.max(1, Number(t.value) || 7));
      App.saveState();
      syncNativeBackgroundConfig();
      return;
    }
    if (t.id === 'autoRenewThreshold') {
      state.autoMeals.renewThreshold = Math.min(6, Math.max(0, Number(t.value) || 0));
      App.saveState();
      syncNativeBackgroundConfig();
      return;
    }
    if (t.dataset.autoToggle) {
      const mId = Number(t.dataset.autoToggle);
      if (!state.autoMeals.plan[ui.autoEditDay]) state.autoMeals.plan[ui.autoEditDay] = {};
      state.autoMeals.plan[ui.autoEditDay][mId] = {
        enabled: t.checked,
        depotId: (state.autoMeals.plan[ui.autoEditDay][mId] && state.autoMeals.plan[ui.autoEditDay][mId].depotId) || App.getDefaultDepotId()
      };
      App.saveState();
      syncNativeBackgroundConfig();
      App.renderMeals();
      return;
    }
    if (t.dataset.autoDepot) {
      const mId = Number(t.dataset.autoDepot);
      if (!state.autoMeals.plan[ui.autoEditDay]) state.autoMeals.plan[ui.autoEditDay] = {};
      state.autoMeals.plan[ui.autoEditDay][mId] = { enabled: true, depotId: t.value };
      App.saveState();
      syncNativeBackgroundConfig();
      return;
    }
  });

  document.addEventListener('input', (e) => {
    const { ui } = App;
    const t = e.target;
    if (t.id === 'busSearchInput') {
      ui.busQuery = t.value;
      App.renderTransport();
      return;
    }
    if (t.dataset.calcIdx != null) {
      const idx = Number(t.dataset.calcIdx);
      const fld = t.dataset.calcField;
      if (ui.gpaRows[idx]) {
        ui.gpaRows[idx][fld] = Number(t.value);
        App.updateCalcResult();
      }
    }
  });

  App.$('btnSyncNow').addEventListener('click', () => { syncAllData({ silent: false, force: true }); });
  App.$('btnAccount').addEventListener('click', () => switchTab('account'));
  App.$('btnNotifs').addEventListener('click', App.openNotifsSheet);
  const btnHomeNotifs = App.$('btnHomeNotifs');
  if (btnHomeNotifs) btnHomeNotifs.addEventListener('click', App.openNotifsSheet);
  App.$('busSearchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      App.searchAndLoadBuses();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !App.ui.forceUpdateActive) {
      App.closeFullscreenCard();
      App.closeSheet();
    }
  });

  Object.assign(App, {
    renderActiveView,
    switchTab,
    switchStudyTab,
    syncAllData,
    syncNativeBackgroundConfig
  });

  // ====== Async Boot (Encrypted Storage + Update Check + Native Background Sync) ======
  async function init() {
    App.state = await global.WebetuStorage.loadPersistedState(App.defaultState);
    if (global.WebetuI18n) {
      const storedLang = global.WebetuI18n.storedLanguage();
      App.state.language = storedLang || App.state.language || 'ar';
      global.WebetuI18n.setLanguage(App.state.language);
    }
    App.applyTheme();
    initLoginExtras();
    const remEl = App.$('loginRemember');
    if (remEl) {
      remEl.addEventListener('change', () => {
        try {
          if (!remEl.checked) localStorage.removeItem(LOGIN_REMEMBER_KEY);
          else if (App.$('loginUser').value.trim()) localStorage.setItem(LOGIN_REMEMBER_KEY, App.$('loginUser').value.trim());
        } catch (_) {}
      });
    }
    ['loginUser', 'loginPass'].forEach(id => {
      const el = App.$(id);
      if (el) el.addEventListener('input', () => setLoginError(''));
    });

    if (App.state.session && App.state.session.token) {
      await consumeNativeBackgroundUpdates();
      showAppShell();
      syncNativeBackgroundConfig();
      syncAllData({ silent: true, force: true });
      if (App.state.policyAcceptedVersion !== App.POLICY_VERSION) {
        App.openPolicySheet(true);
      } else if (App.state.localNotifEnabled) {
        App.ensureNotifPermission().then(ok => { if (ok) App.scheduleLocalReminders(); });
      }
    } else {
      showLoginScreen();
      const chk = App.$('loginPolicyCheck');
      if (chk && App.state.policyAcceptedVersion === App.POLICY_VERSION) chk.checked = true;
    }

    // Check for forced or optional app updates
    if (typeof App.checkForAppUpdates === 'function') {
      App.checkForAppUpdates({ manual: false });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (App.state.session) syncAllData({ silent: true, force: false });
        if (typeof App.checkForAppUpdates === 'function') App.checkForAppUpdates({ manual: false });
      }
    });

    setInterval(() => {
      if (document.visibilityState === 'visible' && App.state.session) {
        syncAllData({ silent: true, force: true });
      }
    }, AUTO_SYNC_INTERVAL_MS);
  }

  init();
})(window);
