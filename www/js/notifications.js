(function (global) {
  'use strict';

  const App = global.WebetuApp;
  const NOTIF_CHANNEL_ID = 'webetu_alerts';
  let notifChannelReady = false;

  function getLocalNotifPlugin() {
    return (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.LocalNotifications) || null;
  }

  function isIOS() {
    try { return !!(global.Capacitor && typeof global.Capacitor.getPlatform === 'function' && global.Capacitor.getPlatform() === 'ios'); }
    catch (_) { return false; }
  }

  function errToStr(err) {
    if (!err) return '';
    return String(err.message || err.errorMessage || err.code || err).slice(0, 180);
  }

  async function ensureNotifChannel() {
    const plug = getLocalNotifPlugin();
    if (!plug || notifChannelReady || isIOS() || typeof plug.createChannel !== 'function') return; // channels are Android-only
    try {
      await plug.createChannel({
        id: NOTIF_CHANNEL_ID,
        name: 'تنبيهات Progress Plus',
        description: 'تنبيهات الحصص، الحافلات، الامتحانات، النقاط، والكشوف',
        importance: 4,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#10B981'
      });
      notifChannelReady = true;
    } catch (err) {
      App.ui.lastNotifError = `channel: ${errToStr(err)}`;
    }
  }

  async function checkExactAlarmStatus() {
    const plug = getLocalNotifPlugin();
    if (!plug || isIOS() || typeof plug.checkExactNotificationSetting !== 'function') return 'unknown'; // exact alarms are Android-only
    try {
      const res = await plug.checkExactNotificationSetting();
      return String((res && res.exact_alarm) || 'unknown');
    } catch (_) {
      return 'unknown';
    }
  }

  async function ensureNotifPermission() {
    const plug = getLocalNotifPlugin();
    if (plug) {
      try {
        await ensureNotifChannel();
        const perm = await plug.checkPermissions();
        if (perm && perm.display === 'granted') return true;
        const req = await plug.requestPermissions();
        const granted = Boolean(req && req.display === 'granted');
        if (!granted) App.ui.lastNotifError = `permission: ${(req && req.display) || 'denied'}`;
        return granted;
      } catch (err) {
        App.ui.lastNotifError = `perm: ${errToStr(err)}`;
        return false;
      }
    }
    if (typeof Notification !== 'undefined') {
      if (Notification.permission === 'granted') return true;
      if (Notification.permission !== 'denied') {
        try { return (await Notification.requestPermission()) === 'granted'; } catch (_) {}
      }
    }
    return false;
  }

  function translateNotifText(value) {
    return (global.WebetuI18n && typeof global.WebetuI18n.translateText === 'function')
      ? global.WebetuI18n.translateText(String(value == null ? '' : value))
      : value;
  }

  async function safeSchedulePluginNotifs(plug, rawNotifications) {
    const notifications = (rawNotifications || []).map(n => {
      const copy = { ...n, title: translateNotifText(n.title), body: translateNotifText(n.body) };
      if (isIOS()) {
        // Android-only notification options; iOS ignores/rejects some of them.
        delete copy.channelId; delete copy.smallIcon; delete copy.iconColor;
        if (copy.schedule) { copy.schedule = { ...copy.schedule }; delete copy.schedule.allowWhileIdle; }
      }
      return copy;
    });
    try {
      await plug.schedule({ notifications });
      return true;
    } catch (err1) {
      try {
        const relaxed = notifications.map(n => {
          const sc = n.schedule ? { ...n.schedule } : undefined;
          if (sc) delete sc.allowWhileIdle;
          const copy = { ...n };
          if (sc) copy.schedule = sc;
          else delete copy.schedule;
          return copy;
        });
        await plug.schedule({ notifications: relaxed });
        App.ui.lastNotifError = '';
        return true;
      } catch (err2) {
        try {
          const basic = notifications.map(n => {
            const copy = { id: n.id, title: n.title, body: n.body, channelId: n.channelId };
            if (n.schedule && n.schedule.at) copy.schedule = { at: n.schedule.at };
            return copy;
          });
          await plug.schedule({ notifications: basic });
          App.ui.lastNotifError = '';
          return true;
        } catch (err3) {
          App.ui.lastNotifError = `schedule: ${errToStr(err3 || err2 || err1)}`;
          throw err3 || err2 || err1;
        }
      }
    }
  }

  async function fireInstantLocalNotif(title, body, { throwOnError = false } = {}) {
    if (!App.state.localNotifEnabled && !throwOnError) return false;
    const plug = getLocalNotifPlugin();
    if (plug) {
      const ok = await ensureNotifPermission();
      if (!ok) {
        if (throwOnError) throw new Error('إذن الإشعارات مرفوض — فعّله من إعدادات الهاتف');
        return false;
      }
      await ensureNotifChannel();
      const id = Math.floor(1000 + (Date.now() % 38000));
      const immediatePayload = [{
        id,
        title: String(title),
        body: String(body),
        channelId: NOTIF_CHANNEL_ID,
        smallIcon: 'ic_stat_webetu',
        iconColor: '#10B981'
      }];
      try {
        await safeSchedulePluginNotifs(plug, immediatePayload);
        App.ui.lastNotifError = '';
        return true;
      } catch (_) {
        try {
          const delayedPayload = [{ ...immediatePayload[0], schedule: { at: new Date(Date.now() + 1000) } }];
          await safeSchedulePluginNotifs(plug, delayedPayload);
          App.ui.lastNotifError = '';
          return true;
        } catch (err) {
          App.ui.lastNotifError = `instant: ${errToStr(err)}`;
          if (throwOnError) throw new Error(App.ui.lastNotifError);
          return false;
        }
      }
    }
    if (typeof Notification !== 'undefined') {
      const ok = await ensureNotifPermission();
      if (ok) {
        try { new Notification(String(title), { body: String(body) }); return true; } catch (_) {}
      }
    }
    if (throwOnError) throw new Error('التنبيهات المحلية تعمل داخل تطبيق Android المثبّت');
    return false;
  }

  async function fireDelayedTestNotif(delaySec = 10) {
    const plug = getLocalNotifPlugin();
    if (!plug) throw new Error('يعمل اختبار المنبه الخلفي داخل تطبيق Android المثبّت فقط');
    const ok = await ensureNotifPermission();
    if (!ok) throw new Error('إذن الإشعارات مرفوض — فعّله من إعدادات الهاتف');
    await ensureNotifChannel();
    const id = Math.floor(39000 + (Date.now() % 900));
    const fireAt = new Date(Date.now() + delaySec * 1000);
    await safeSchedulePluginNotifs(plug, [{
      id,
      title: 'اختبار التذكير المجدول — Progress Plus',
      body: 'المنبهات تعمل بنجاح حتى مع إغلاق التطبيق أو قفل الشاشة',
      channelId: NOTIF_CHANNEL_ID,
      smallIcon: 'ic_stat_webetu',
      iconColor: '#10B981',
      schedule: { at: fireAt, allowWhileIdle: true }
    }]);
    App.ui.lastNotifError = '';
    return true;
  }

  async function cancelManagedLocalNotifications() {
    const plug = getLocalNotifPlugin();
    if (!plug) { App.ui.scheduledNotifCount = 0; return; }
    try {
      const pending = await plug.getPending();
      if (pending && Array.isArray(pending.notifications) && pending.notifications.length) {
        const managed = pending.notifications.filter(n => n.id >= 40000 && n.id < 60000);
        if (managed.length) await plug.cancel({ notifications: managed.map(n => ({ id: n.id })) });
      }
    } catch (err) {
      App.ui.lastNotifError = `cancel: ${errToStr(err)}`;
    }
    App.ui.scheduledNotifCount = 0;
  }

  function parseExamDateTime(ex) {
    if (!ex) return null;
    const rawDate = ex.dateExamen ?? ex.date ?? '';
    let baseDate = null;
    if (typeof rawDate === 'number') {
      baseDate = new Date(rawDate);
    } else {
      const ds = String(rawDate).trim();
      const isoMatch = ds.match(/(\d{4})-(\d{2})-(\d{2})/);
      if (isoMatch) {
        baseDate = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 9, 0, 0);
      } else {
        const dmyMatch = ds.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (dmyMatch) {
          baseDate = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]), 9, 0, 0);
        } else {
          const parsed = new Date(ds);
          if (!Number.isNaN(parsed.getTime())) baseDate = parsed;
        }
      }
    }
    if (!baseDate || Number.isNaN(baseDate.getTime())) return null;
    const hm = App.parseMinutes(ex.heureDebut ?? ex.heure ?? '');
    if (hm !== null) {
      baseDate.setHours(Math.floor(hm / 60), hm % 60, 0, 0);
    }
    return baseDate;
  }

  async function scheduleLocalReminders() {
    const plug = getLocalNotifPlugin();
    if (!plug) return 0;
    try {
      await cancelManagedLocalNotifications();
      if (!App.state.localNotifEnabled) return 0;
      const ok = await ensureNotifPermission();
      if (!ok) return 0;
      await ensureNotifChannel();

      const nowMs = Date.now();
      const now = new Date(nowMs);
      const classItems = [];
      const busItems = [];
      const examItems = [];
      let nid = 40001;

      const classLeadMin = Math.max(5, Math.min(120, Number(App.state.classRemindBeforeMin || 15)));
      const leadLabel = classLeadMin === 60 ? 'ساعة' : `${classLeadMin} دقيقة`;

      for (let off = 0; off < 7 && classItems.length < 24; off++) {
        const d = new Date(now.getTime());
        d.setDate(d.getDate() + off);
        const classes = App.getAllClassesForDay(d.getDay());
        for (const c of classes) {
          if (classItems.length >= 24) break;
          const mins = App.parseMinutes(c.start);
          if (mins === null) continue;
          const fireAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(mins / 60), mins % 60, 0);
          fireAt.setMinutes(fireAt.getMinutes() - classLeadMin);
          if (fireAt.getTime() > nowMs + 30000) {
            classItems.push({
              id: nid++,
              title: `حصة بعد ${leadLabel}: ${c.title}`,
              body: `${c.start}${c.room ? ' • ' + c.room : ''}`,
              channelId: NOTIF_CHANNEL_ID,
              smallIcon: 'ic_stat_webetu',
              iconColor: '#10B981',
              schedule: { at: fireAt, allowWhileIdle: true }
            });
          }
        }
      }

      const favBuses = App.getAllBuses().filter(b => App.state.favBusIds.includes(String(b.id)));
      const perBusCandidates = favBuses.map(bus => {
        const arr = [];
        for (let off = 0; off <= 1; off++) {
          const d = new Date(now.getTime());
          d.setDate(d.getDate() + off);
          const sortedTimes = (bus.times || [])
            .map(t => ({ t, m: App.parseMinutes(t) }))
            .filter(x => x.m !== null)
            .sort((a, b) => a.m - b.m);
          for (const item of sortedTimes) {
            const fireAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(item.m / 60), item.m % 60, 0);
            fireAt.setMinutes(fireAt.getMinutes() - 10);
            if (fireAt.getTime() > nowMs + 30000) {
              arr.push({ bus, t: item.t, fireAt });
            }
          }
        }
        return arr;
      });
      for (let round = 0; round < 6 && busItems.length < 20; round++) {
        let added = false;
        for (const list of perBusCandidates) {
          if (busItems.length >= 20) break;
          if (list[round]) {
            const { bus, t, fireAt } = list[round];
            busItems.push({
              id: nid++,
              title: `الحافلة ${bus.code || ''} بعد 10 دقائق`,
              body: `${bus.name} • الانطلاق ${t}`,
              channelId: NOTIF_CHANNEL_ID,
              smallIcon: 'ic_stat_webetu',
              iconColor: '#10B981',
              schedule: { at: fireAt, allowWhileIdle: true }
            });
            added = true;
          }
        }
        if (!added) break;
      }

      const exams = (App.state.study && App.state.study.examSchedule) || [];
      for (const ex of exams) {
        if (examItems.length >= 12) break;
        const dt = parseExamDateTime(ex);
        if (!dt) continue;
        const name = ex.mcLibelleAr || ex.mcLibelleFr || ex.libelle || 'امتحان';
        const room = ex.salle || ex.refLieuDesignation || '';
        const hh = String(dt.getHours()).padStart(2, '0');
        const mm = String(dt.getMinutes()).padStart(2, '0');
        const dayBefore = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - 1, 19, 0, 0);
        if (dayBefore.getTime() > nowMs + 30000 && examItems.length < 12) {
          examItems.push({
            id: nid++,
            title: `امتحان غداً: ${name}`,
            body: `${hh}:${mm}${room ? ' • ' + room : ''}`,
            channelId: NOTIF_CHANNEL_ID,
            smallIcon: 'ic_stat_webetu',
            iconColor: '#10B981',
            schedule: { at: dayBefore, allowWhileIdle: true }
          });
        }
        const hourBefore = new Date(dt.getTime() - 3600000);
        if (hourBefore.getTime() > nowMs + 30000 && examItems.length < 12) {
          examItems.push({
            id: nid++,
            title: `امتحان بعد ساعة: ${name}`,
            body: `${hh}:${mm}${room ? ' • ' + room : ''}`,
            channelId: NOTIF_CHANNEL_ID,
            smallIcon: 'ic_stat_webetu',
            iconColor: '#10B981',
            schedule: { at: hourBefore, allowWhileIdle: true }
          });
        }
      }

      const toSchedule = [...classItems, ...busItems, ...examItems];
      if (toSchedule.length) {
        await safeSchedulePluginNotifs(plug, toSchedule);
      }

      let realCount = toSchedule.length;
      try {
        const pending = await plug.getPending();
        if (pending && Array.isArray(pending.notifications)) {
          realCount = pending.notifications.filter(n => n.id >= 40000 && n.id < 60000).length;
        }
      } catch (_) {}
      App.ui.scheduledNotifCount = realCount;
      App.ui.lastNotifError = '';
      return realCount;
    } catch (err) {
      App.ui.lastNotifError = `reminders: ${errToStr(err)}`;
      return 0;
    }
  }

  async function collectNotifDiagnostics() {
    const plug = getLocalNotifPlugin();
    let displayPerm = 'browser';
    let exactAlarm = 'unknown';
    let pendingCount = App.ui.scheduledNotifCount || 0;
    if (plug) {
      try {
        const p = await plug.checkPermissions();
        displayPerm = (p && p.display) || 'unknown';
      } catch (_) { displayPerm = 'error'; }
      exactAlarm = await checkExactAlarmStatus();
      try {
        const pend = await plug.getPending();
        if (pend && Array.isArray(pend.notifications)) {
          pendingCount = pend.notifications.filter(n => n.id >= 40000 && n.id < 60000).length;
          App.ui.scheduledNotifCount = pendingCount;
        }
      } catch (_) {}
    } else if (typeof Notification !== 'undefined') {
      displayPerm = Notification.permission || 'default';
    }
    const classTotal = [0, 1, 2, 3, 4, 5, 6].reduce((acc, d) => acc + App.getAllClassesForDay(d).length, 0);
    const favBusTotal = App.getAllBuses().filter(b => App.state.favBusIds.includes(String(b.id))).length;
    const examTotal = ((App.state.study && App.state.study.examSchedule) || []).length;
    App.ui.notifDiag = {
      isNative: Boolean(plug),
      displayPerm,
      exactAlarm,
      pendingCount,
      classTotal,
      favBusTotal,
      examTotal
    };
    return App.ui.notifDiag;
  }

  function updateNotifDot() {
    const unread = App.state.notifs.some(n => !n.read);
    ['notifDot', 'homeNotifDot'].forEach((id) => {
      const dot = App.$(id);
      if (dot) dot.classList.toggle('hidden', !unread);
    });
  }

  function pushNotif(title, body, { fireOs = true } = {}) {
    const now = App.getAlgeriaToday();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    App.state.notifs.unshift({
      id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      time: `${hh}:${mm}`,
      read: false
    });
    App.state.notifs = App.state.notifs.slice(0, 40);
    updateNotifDot();
    if (fireOs) fireInstantLocalNotif(title, body);
  }

  function emitGroupedChanges(changes, groupTitle) {
    if (!changes.length) return;
    if (changes.length <= 2) {
      changes.forEach(ch => pushNotif(ch.title, ch.body, { fireOs: true }));
    } else {
      changes.forEach(ch => pushNotif(ch.title, ch.body, { fireOs: false }));
      fireInstantLocalNotif(groupTitle, `تم رصد ${changes.length} تحديثات جديدة — افتح التطبيق للتفاصيل`);
    }
  }

  function detectNewGrades(newStudy) {
    const prev = App.state.gradeFingerprints || {};
    const hadPrev = Object.keys(prev).length > 0;
    const nextMap = {};
    const gradeChanges = [];

    const scan = (arr, prefix) => {
      (arr || []).forEach(item => {
        const id = item.id || item.mcId || item.rattachementMcId || item.mcLibelleAr || item.mcLibelleFr;
        const val = item.noteExamen ?? item.note ?? item.moyenne;
        if (id == null || val == null || val === '') return;
        const key = `${prefix}:${id}`;
        const strVal = String(val);
        nextMap[key] = strVal;
        if (hadPrev && prev[key] !== strVal) {
          const label = item.mcLibelleAr || item.mcLibelleFr || item.rattachementMcMcLibelleAr || 'مقياس';
          gradeChanges.push({
            title: prefix === 'ex' ? 'نقطة امتحان جديدة' : 'نقطة مراقبة مستمرة',
            body: `${label}: ${strVal}/20`
          });
        }
      });
    };
    scan(newStudy.exams, 'ex');
    scan(newStudy.cc, 'cc');
    App.state.gradeFingerprints = nextMap;
    emitGroupedChanges(gradeChanges, 'نقاط جديدة في PROGRES');

    const prevApp = App.state.appealFingerprints || {};
    const hadPrevApp = Object.keys(prevApp).length > 0;
    const nextApp = {};
    (newStudy.exams || []).forEach(item => {
      const id = item.id || item.mcId || item.rattachementMcId || item.mcLibelleAr;
      if (id == null) return;
      const st = item.recoursAccorde ? 'accepted' : ((item.recoursDemande || item.recoursEtat) ? 'pending' : 'none');
      const key = `ex:${id}`;
      nextApp[key] = st;
      if (hadPrevApp && prevApp[key] && prevApp[key] !== st && st === 'accepted') {
        pushNotif('تم قبول الطعن', `تمت مراجعة نقطة ${item.mcLibelleAr || item.mcLibelleFr || 'مقياس'}`);
      }
    });
    (newStudy.cc || []).forEach(item => {
      const id = item.id || item.mcId || item.rattachementMcId || item.mcLibelleAr;
      if (id == null) return;
      const st = item.recoursAccorde ? 'accepted' : ((item.recoursDemande || item.recoursEtat) ? 'pending' : 'none');
      const key = `cc:${id}`;
      nextApp[key] = st;
      if (hadPrevApp && prevApp[key] && prevApp[key] !== st && st === 'accepted') {
        pushNotif('تم قبول الطعن', `تمت مراجعة نقطة المراقبة: ${item.mcLibelleAr || item.mcLibelleFr || 'مقياس'}`);
      }
    });
    App.state.appealFingerprints = nextApp;

    const prevCh = App.state.changeFingerprints || {};
    const hadPrevCh = Object.keys(prevCh).length > 0;
    const nextCh = {};

    const bilanChanges = [];
    (newStudy.bilans || []).forEach(b => {
      const id = b.id || b.periodeId || b.periodeLibelleAr || b.periodeLibelleFr;
      if (id == null) return;
      const sig = `${b.moyenne ?? b.moyenneSn ?? ''}|${b.creditAcquis ?? b.credit ?? ''}|${b.typeDecisionLibelleAr ?? ''}`;
      const key = `bilan:${id}`;
      nextCh[key] = sig;
      if (hadPrevCh && prevCh[key] !== sig) {
        const lbl = b.periodeLibelleAr || b.periodeLibelleFr || 'سداسي';
        const moy = (b.moyenne ?? b.moyenneSn) != null ? ` • المعدل ${Number(b.moyenne ?? b.moyenneSn).toFixed(2)}` : '';
        bilanChanges.push({ title: 'تحديث كشف النقاط', body: `${lbl}${moy}` });
      }
    });
    if (newStudy.bilanAnnuel && (newStudy.bilanAnnuel.moyenne != null || newStudy.bilanAnnuel.moyenneGenerale != null)) {
      const ann = newStudy.bilanAnnuel;
      const sig = `${ann.moyenne ?? ann.moyenneGenerale ?? ''}|${ann.creditAcquis ?? ann.credit ?? ''}|${ann.typeDecisionLibelleAr ?? ''}`;
      nextCh['bilanAnn'] = sig;
      if (hadPrevCh && prevCh['bilanAnn'] !== sig) {
        const moy = Number(ann.moyenne ?? ann.moyenneGenerale).toFixed(2);
        bilanChanges.push({ title: 'صدور/تحديث الكشف السنوي', body: `المعدل ${moy} • ${ann.typeDecisionLibelleAr || ''}`.trim() });
      }
    }
    emitGroupedChanges(bilanChanges, 'تحديث في كشوف النقاط');

    const examSchedSig = JSON.stringify((newStudy.examSchedule || []).map(ex => [
      ex.mcLibelleAr || ex.mcLibelleFr || ex.libelle || '',
      String(ex.dateExamen || ex.date || '').slice(0, 10),
      String(ex.heureDebut || ex.heure || '').slice(0, 5),
      ex.salle || ex.refLieuDesignation || ''
    ]));
    nextCh['examSched'] = examSchedSig;
    if (hadPrevCh && prevCh['examSched'] !== examSchedSig && (newStudy.examSchedule || []).length) {
      pushNotif('تحديث روزنامة الامتحانات', `تم نشر أو تعديل ${newStudy.examSchedule.length} موعد امتحان`);
    }

    const ttSig = JSON.stringify((newStudy.timetable || []).map(t => [
      t.jourId ?? t.jourLibelleFr ?? '',
      t.plageHoraireHeureDebut || t.heureDebut || '',
      t.matiereAr || t.mcLibelleAr || t.matiere || '',
      t.refLieuDesignation || t.salle || ''
    ]));
    nextCh['tt'] = ttSig;
    if (hadPrevCh && prevCh['tt'] !== ttSig && (newStudy.timetable || []).length) {
      pushNotif('تحديث جدول الحصص', 'طرأ تغيير على توقيت الحصص الرسمي وتم تحديث التذكيرات');
    }

    const absSig = String((newStudy.absences || []).length);
    nextCh['absCount'] = absSig;
    if (hadPrevCh && Number(absSig) > Number(prevCh['absCount'] || 0)) {
      pushNotif('تسجيل غياب إداري جديد', `إجمالي الغيابات المسجلة: ${absSig}`);
    }
    const excSig = String((newStudy.exclusions || []).length);
    nextCh['excCount'] = excSig;
    if (hadPrevCh && Number(excSig) > Number(prevCh['excCount'] || 0)) {
      pushNotif('تنبيه إقصاء إداري', `تم تسجيل حالة إقصاء جديدة (${excSig})`);
    }

    const debtSig = String((newStudy.debts || []).length);
    nextCh['debtCount'] = debtSig;
    if (hadPrevCh && prevCh['debtCount'] !== undefined && prevCh['debtCount'] !== debtSig) {
      pushNotif('تحديث الديون الأكاديمية', `عدد المقاييس: ${debtSig}`);
    }
    if (newStudy.quitus) {
      const qSig = JSON.stringify(['sit_dep', 'sit_bf', 'sit_bc', 'sit_ru', 'sit_brs'].map(k => newStudy.quitus[k]));
      nextCh['quitus'] = qSig;
      if (hadPrevCh && prevCh['quitus'] !== undefined && prevCh['quitus'] !== qSig) {
        pushNotif('تحديث تبرئة الذمة (Quitus)', 'تم تغيير حالة إحدى مصالح تبرئة الذمة');
      }
    }

    App.state.changeFingerprints = nextCh;
  }

  Object.assign(App, {
    getLocalNotifPlugin,
    errToStr,
    ensureNotifPermission,
    fireInstantLocalNotif,
    fireDelayedTestNotif,
    cancelManagedLocalNotifications,
    scheduleLocalReminders,
    collectNotifDiagnostics,
    pushNotif,
    updateNotifDot,
    detectNewGrades
  });
})(window);
