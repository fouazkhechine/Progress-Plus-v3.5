(function (global) {
  'use strict';

  const App = global.WebetuApp;

  function renderStudy() {
    if (App.ui.studyTab === 'grades') renderGrades();
    else if (App.ui.studyTab === 'bilan') renderBilans();
    else if (App.ui.studyTab === 'timetable') renderTimetable();
    else if (App.ui.studyTab === 'status') renderStatus();
  }

  function renderGrades() {
    const { $, escapeHtml, ICONS, ui, state } = App;
    document.querySelectorAll('[data-grade-kind]').forEach(b => b.classList.toggle('active', b.dataset.gradeKind === ui.gradeKind));
    const list = ui.gradeKind === 'exams' ? (state.study.exams || []) : (state.study.cc || []);
    const box = $('gradesList');
    if (!list.length) {
      box.innerHTML = `<div class="card empty-state">لا توجد نقاط متوفرة حالياً</div>`;
      return;
    }

    box.innerHTML = list.map((g, idx) => {
      const title = g.mcLibelleAr || g.rattachementMcMcLibelleAr || g.mcLibelleFr || g.rattachementMcMcLibelleFr || 'مقياس';
      const rawNote = ui.gradeKind === 'exams' ? (g.noteExamen ?? g.note) : (g.note ?? g.noteCC);
      const num = (rawNote !== null && rawNote !== undefined && rawNote !== '') ? Number(rawNote) : null;
      const gradeCls = num === null ? 'grade-na' : (num >= 10 ? 'grade-pass' : 'grade-fail');
      const gradeTxt = num === null ? '—' : num.toFixed(2);
      const coef = g.rattachementMcCoefficient ?? g.coefficient ?? '';
      const subParts = [];
      if (g.apCode) subParts.push(g.apCode);
      if (coef !== '') subParts.push(`معامل ${coef}`);

      const mcId = g.mcId ?? g.rattachementMcId ?? g.id ?? idx;
      const appealed = Boolean(g.recoursDemande || g.recoursEtat);
      const accepted = Boolean(g.recoursAccorde);
      const canAppeal = g.autorisationDemandeRecours !== false && !appealed;

      let appealHtml = '';
      if (accepted) {
        appealHtml = `<span class="tag tag-ok">طعن مقبول</span>`;
      } else if (appealed) {
        appealHtml = `<span class="tag tag-warn">قيد المراجعة</span>`;
      } else if (canAppeal) {
        appealHtml = `<button type="button" class="btn btn-soft btn-xs" data-action="open-appeal" data-kind="${ui.gradeKind}" data-mc-id="${escapeHtml(mcId)}" data-title="${escapeHtml(title)}">${ICONS.appeal}<span>طعن</span></button>`;
      }

      return `<div class="card" style="padding:12px 14px">
        <div class="hero-row">
          <div style="min-width:0;flex:1">
            <div class="bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(title)}</div>
            <div class="hero-row" style="justify-content:flex-start;gap:8px;margin-top:4px">
              ${subParts.length ? `<span class="xs muted">${escapeHtml(subParts.join(' • '))}</span>` : ''}
              ${appealHtml}
            </div>
          </div>
          <div class="grade-pill ${gradeCls}">${gradeTxt}</div>
        </div>
      </div>`;
    }).join('');
  }

  function renderBilans() {
    const { $, escapeHtml, state } = App;
    const cards = [];
    const ann = state.study.bilanAnnuel;
    if (ann && (ann.moyenne != null || ann.moyenneGenerale != null)) {
      const m = Number(ann.moyenne ?? ann.moyenneGenerale);
      const dec = ann.typeDecisionLibelleAr || ann.typeDecisionLibelleFr || (m >= 10 ? 'ناجح' : 'راسب');
      cards.push(`<div class="card">
        <div class="hero-row">
          <div>
            <span class="hero-badge">الكشف السنوي</span>
            <div class="hero-title">${escapeHtml(dec)}</div>
            <div class="hero-sub">الرصيد: ${escapeHtml(ann.creditAcquis ?? ann.credit ?? '—')}</div>
          </div>
          <div class="grade-pill ${m >= 10 ? 'grade-pass' : 'grade-fail'}" style="font-size:15px;padding:8px 12px">${m.toFixed(2)}</div>
        </div>
      </div>`);
    }

    (state.study.bilans || []).forEach(b => {
      const m = Number(b.moyenne ?? b.moyenneSn ?? 0);
      const title = b.periodeLibelleAr || b.periodeLibelleFr || 'السداسي';
      const credits = b.creditAcquis ?? b.credit ?? '—';
      cards.push(`<div class="card">
        <div class="hero-row">
          <div>
            <div class="bold">${escapeHtml(title)}</div>
            <div class="xs muted">الرصيد المكتسب: ${escapeHtml(credits)}</div>
          </div>
          <div class="grade-pill ${m >= 10 ? 'grade-pass' : 'grade-fail'}">${m.toFixed(2)}</div>
        </div>
      </div>`);
    });

    $('bilanContainer').innerHTML = cards.length ? cards.join('') : `<div class="card empty-state">لا يوجد كشف نقاط منشور بعد</div>`;

    const debts = state.study.debts || [];
    $('debtsCard').innerHTML = `
      <div class="section-head">
        <h3>الديون الأكاديمية</h3>
        <span class="tag ${debts.length ? 'tag-danger' : 'tag-ok'}">${debts.length ? debts.length : 'لا توجد ديون'}</span>
      </div>
      ${debts.length ? `<div class="stack">${debts.map(d => {
        const name = d.mcLibelleAr || d.mcLibelleFr || d.libelle || 'مقياس';
        const note = d.moyenne ?? d.note ?? '—';
        return `<div class="row-item">
          <div>
            <div class="bold sm">${escapeHtml(name)}</div>
            <div class="xs muted">${escapeHtml(d.anneeAcademiqueCode || d.periodeLibelleAr || '')}</div>
          </div>
          <span class="grade-pill grade-fail">${escapeHtml(note)}</span>
        </div>`;
      }).join('')}</div>` : ''}
    `;
  }

  function renderTimetable() {
    const { $, escapeHtml, ICONS, DAYS_AR, DAYS_SHORT, ui, state } = App;
    document.querySelectorAll('[data-tt-mode]').forEach(b => b.classList.toggle('active', b.dataset.ttMode === ui.ttMode));
    $('ttClassesWrap').classList.toggle('hidden', ui.ttMode !== 'classes');
    $('ttExamsWrap').classList.toggle('hidden', ui.ttMode !== 'exams');
    $('btnAddClass').classList.toggle('hidden', ui.ttMode !== 'classes');
    $('btnExportTT').classList.toggle('hidden', ui.ttMode !== 'classes');

    if (ui.ttMode === 'classes') {
      $('ttDayStrip').innerHTML = DAYS_SHORT.map((lbl, idx) => {
        const count = App.getAllClassesForDay(idx).length;
        return `<button type="button" class="week-day ${ui.ttDay === idx ? 'active' : ''}" data-tt-day="${idx}">
          <span>${lbl}</span>
          <div class="week-dots">${count ? '<span class="week-dot"></span>' : ''}</div>
        </button>`;
      }).join('');

      const list = App.getAllClassesForDay(ui.ttDay);
      $('ttDayList').innerHTML = list.length ? list.map(c => {
        const aKey = App.getAbsenceKey(c);
        const absCount = Math.max(0, Math.min(3, Number((state.personalAbsences && state.personalAbsences[aKey]) || 0)));
        const clsState = absCount >= 3 ? 'danger' : (absCount === 2 ? 'warn' : '');
        const dotCls = absCount >= 3 ? 'on-danger' : (absCount === 2 ? 'on-warn' : 'on');
        const absLabel = absCount >= 3 ? 'خطر إقصاء' : `غياب ${absCount}/3`;
        const dotsHtml = [1, 2, 3].map(i => `<span class="abs-dot ${i <= absCount ? dotCls : ''}"></span>`).join('');

        return `<div class="card" style="padding:12px 14px">
          <div class="hero-row">
            <div style="min-width:0;flex:1">
              <div class="bold">${escapeHtml(c.title)}</div>
              <div class="xs muted" style="margin-top:2px">
                ${escapeHtml([c.type, c.room].filter(Boolean).join(' • ') || DAYS_AR[c.day])}
              </div>
              <div style="margin-top:7px">
                <button type="button" class="abs-tracker ${clsState}" data-action="cycle-absence" data-abs-key="${escapeHtml(aKey)}">
                  <span class="abs-dots">${dotsHtml}</span>
                  <span class="abs-txt">${absLabel}</span>
                </button>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="time-pill" style="padding:5px 9px;font-size:11.5px">${escapeHtml(c.start)}</span>
              ${c.isCustom ? `<button type="button" class="btn btn-danger-soft btn-xs" data-action="del-class" data-id="${escapeHtml(c.id)}">${ICONS.trash}</button>` : ''}
            </div>
          </div>
        </div>`;
      }).join('') : `<div class="card empty-state">لا توجد حصص يوم ${DAYS_AR[ui.ttDay]}</div>`;
    } else {
      const exams = state.study.examSchedule || [];
      $('ttExamsWrap').innerHTML = exams.length ? exams.map(ex => {
        const name = ex.mcLibelleAr || ex.mcLibelleFr || ex.libelle || 'امتحان';
        const date = String(ex.dateExamen || ex.date || '').slice(0, 10);
        const time = String(ex.heureDebut || ex.heure || '').slice(0, 5);
        const room = ex.salle || ex.refLieuDesignation || '';
        return `<div class="card" style="padding:12px 14px">
          <div class="hero-row">
            <div>
              <div class="bold">${escapeHtml(name)}</div>
              <div class="xs muted">${escapeHtml([date, room].filter(Boolean).join(' • '))}</div>
            </div>
            ${time ? `<div class="time-pill">${escapeHtml(time)}</div>` : ''}
          </div>
        </div>`;
      }).join('') : `<div class="card empty-state">روزنامة الامتحانات غير منشورة بعد</div>`;
    }
  }

  function exportTimetableLockscreen() {
    const { DAYS_AR, formatDateISO, getAlgeriaToday, showToast, openSheet, ui } = App;
    const W = 1080, H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) { showToast('تعذّر إنشاء الصورة', 'danger'); return; }

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#070B12');
    bgGrad.addColorStop(0.55, '#0D1526');
    bgGrad.addColorStop(1, '#09121F');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.82, H * 0.12, 10, W * 0.82, H * 0.12, 420);
    glow.addColorStop(0, 'rgba(16, 185, 129, 0.18)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const drawRoundedRect = (x, y, w, h, r, fill) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    const info = App.getStudentDisplay();
    const tr = (value) => (global.WebetuI18n ? global.WebetuI18n.translateText(value) : value);
    ctx.direction = (App.state.language === 'fr' || App.state.language === 'en') ? 'ltr' : 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#10B981';
    ctx.font = '800 32px Cairo, sans-serif';
    ctx.fillText(tr('جدول الحصص الأسبوعي'), W - 76, 405);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 24px Cairo, sans-serif';
    ctx.fillText(`${info.displayFull || info.fullAr} • ${info.year}`, W - 76, 448);

    const activeDays = [0, 1, 2, 3, 4, 5, 6].filter(d => App.getAllClassesForDay(d).length > 0);
    let y = 495;

    if (!activeDays.length) {
      drawRoundedRect(72, y, W - 144, 150, 28, '#131B2B');
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.font = '700 32px Cairo, sans-serif';
      ctx.fillText(tr('لا توجد حصص مسجلة بعد'), W / 2, y + 86);
    } else {
      for (const d of activeDays) {
        const classes = App.getAllClassesForDay(d);
        const blockH = 74 + classes.length * 88 + 18;
        if (y + blockH > H - 100) break;

        drawRoundedRect(64, y, W - 128, blockH, 28, '#131B2B');
        drawRoundedRect(W - 246, y + 20, 154, 42, 21, 'rgba(16, 185, 129, 0.16)');
        ctx.fillStyle = '#10B981';
        ctx.textAlign = 'center';
        ctx.font = '900 24px Cairo, sans-serif';
        ctx.fillText(tr(DAYS_AR[d]), W - 169, y + 49);

        let cy = y + 82;
        for (const c of classes) {
          drawRoundedRect(88, cy, W - 176, 74, 18, '#1A253A');
          drawRoundedRect(104, cy + 14, 138, 46, 14, 'rgba(56, 189, 248, 0.15)');
          ctx.fillStyle = '#38BDF8';
          ctx.textAlign = 'center';
          ctx.font = '900 24px Cairo, sans-serif';
          ctx.fillText(String(c.start || ''), 173, cy + 45);

          ctx.textAlign = 'right';
          ctx.fillStyle = '#F1F5F9';
          ctx.font = '900 26px Cairo, sans-serif';
          ctx.fillText(String(c.title || '').slice(0, 34), W - 110, cy + 34);

          ctx.fillStyle = '#94A3B8';
          ctx.font = '700 20px Cairo, sans-serif';
          const meta = [c.type, c.room].filter(Boolean).join(' • ');
          if (meta) ctx.fillText(meta.slice(0, 38), W - 110, cy + 62);

          cy += 88;
        }
        y += blockH + 22;
      }
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#475569';
    ctx.font = '800 22px Cairo, sans-serif';
    ctx.fillText('Progress Plus', W / 2, H - 48);

    const fileName = `progress-timetable-${formatDateISO(getAlgeriaToday())}.png`;
    const dataUrl = canvas.toDataURL('image/png');
    ui.lastExportDataUrl = dataUrl;
    ui.lastExportFileName = fileName;
    openSheet(`
      <div class="sheet-title">صورة شاشة القفل</div>
      <img class="tt-export-preview" src="${dataUrl}" alt="" />
      <div class="btn-row">
        <button type="button" class="btn btn-primary" data-action="save-lockscreen-img">حفظ أو مشاركة</button>
        <button type="button" class="btn btn-soft" data-action="close-sheet">إغلاق</button>
      </div>
    `);
  }

  async function saveLockscreenImage() {
    const { ui, showToast } = App;
    if (!ui.lastExportDataUrl) return;
    const fileName = ui.lastExportFileName || 'progress-timetable.png';
    const base64Data = ui.lastExportDataUrl.replace(/^data:image\/png;base64,/, '');

    // 1. Native Android Capacitor Filesystem + Share (reliable in Android WebView)
    const plugins = (global.Capacitor && global.Capacitor.Plugins) || {};
    if (plugins.Filesystem && typeof plugins.Filesystem.writeFile === 'function') {
      try {
        const writeRes = await plugins.Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: 'CACHE'
        });
        const fileUri = writeRes && writeRes.uri;
        if (fileUri && plugins.Share && typeof plugins.Share.share === 'function') {
          await plugins.Share.share({
            title: (global.WebetuI18n ? global.WebetuI18n.translateText('جدول الحصص الأسبوعي — Progress Plus') : 'جدول الحصص الأسبوعي — Progress Plus'),
            text: (global.WebetuI18n ? global.WebetuI18n.translateText('جدول الحصص لشاشة القفل') : 'جدول الحصص لشاشة القفل'),
            files: [fileUri],
            dialogTitle: (global.WebetuI18n ? global.WebetuI18n.translateText('حفظ أو مشاركة جدول الحصص') : 'حفظ أو مشاركة جدول الحصص')
          });
          showToast('تم تجهيز الصورة للمشاركة أو الحفظ', 'ok');
          return;
        }
        // If Share plugin is unavailable, save directly into Documents
        await plugins.Filesystem.writeFile({
          path: `Progress-Plus/${fileName}`,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true
        });
        showToast('تم حفظ الصورة في مجلد المستندات (Progress-Plus)', 'ok');
        return;
      } catch (err) {
        const msg = String((err && err.message) || '');
        if (/cancel/i.test(msg)) return;
      }
    }

    // 2. Web Share API fallback
    try {
      const res = await fetch(ui.lastExportDataUrl);
      const blob = await res.blob();
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: (global.WebetuI18n ? global.WebetuI18n.translateText('جدول الحصص الأسبوعي') : 'جدول الحصص الأسبوعي') });
        showToast('تمت مشاركة الصورة بنجاح', 'ok');
        return;
      }
    } catch (_) {}

    // 3. Browser download fallback
    const a = document.createElement('a');
    a.href = ui.lastExportDataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('تم حفظ جدول الحصص كصورة لشاشة القفل', 'ok');
  }

  function renderStatus() {
    const { $, escapeHtml, state } = App;
    const groups = state.study.groups || [];
    $('statusGroupsCard').innerHTML = `
      <div class="section-head">
        <h3>الأفواج والفروع</h3>
        <span class="tag">${groups.length}</span>
      </div>
      ${groups.length ? `<div class="stack">${groups.map(g => `
        <div class="row-item">
          <div>
            <div class="bold sm">${escapeHtml(g.nomGroupePedagogique || g.groupe || 'فوج')}</div>
            <div class="xs muted">${escapeHtml(g.periodeLibelleLongAr || g.periodeLibelleLongLt || '')}</div>
          </div>
          ${g.nomSection ? `<span class="tag tag-blue">${escapeHtml(g.nomSection)}</span>` : ''}
        </div>
      `).join('')}</div>` : `<div class="xs muted">غير متوفر حالياً</div>`}
    `;

    const q = state.study.quitus;
    const qItems = [
      { k: 'sit_dep', lbl: 'القسم' },
      { k: 'sit_bf', lbl: 'مكتبة الكلية' },
      { k: 'sit_bc', lbl: 'المكتبة المركزية' },
      { k: 'sit_ru', lbl: 'الإقامة الجامعية' },
      { k: 'sit_brs', lbl: 'المنحة' }
    ];
    $('statusQuitusCard').innerHTML = `
      <div class="section-head">
        <h3>تبرئة الذمة (Quitus)</h3>
        <span class="tag ${q ? 'tag-ok' : ''}">${q ? 'محدّث' : '—'}</span>
      </div>
      ${q ? `<div class="stack">${qItems.map(it => {
        const ok = q[it.k] === true || q[it.k] === 1 || String(q[it.k]).toLowerCase() === 'oui';
        const hasKey = q[it.k] !== undefined && q[it.k] !== null;
        return `<div class="row-item">
          <span class="sm">${it.lbl}</span>
          <span class="tag ${!hasKey ? '' : (ok ? 'tag-ok' : 'tag-warn')}">${!hasKey ? '—' : (ok ? 'مُبرّأ' : 'قيد التسوية')}</span>
        </div>`;
      }).join('')}</div>` : `<div class="xs muted">لا توجد بيانات تبرئة ذمة</div>`}
    `;

    const abs = state.study.absences || [];
    const exc = state.study.exclusions || [];
    const cng = state.study.conges || [];
    const total = abs.length + exc.length + cng.length;
    $('statusAdminCard').innerHTML = `
      <div class="section-head">
        <h3>السجل الإداري</h3>
        <span class="tag ${total ? 'tag-warn' : 'tag-ok'}">${total ? `${total} سجل` : 'سجل نظيف'}</span>
      </div>
      ${total ? `<div class="stack">
        ${abs.map(a => `<div class="row-item"><span class="sm">غياب • ${escapeHtml(a.mcLibelleAr || a.matiere || '')}</span><span class="xs muted ltr">${escapeHtml(String(a.dateAbsence || '').slice(0, 10))}</span></div>`).join('')}
        ${exc.map(e => `<div class="row-item"><span class="sm">إقصاء • ${escapeHtml(e.mcLibelleAr || '')}</span><span class="tag tag-danger">مقصى</span></div>`).join('')}
        ${cng.map(c => `<div class="row-item"><span class="sm">عطلة أكاديمية</span><span class="tag tag-blue">${escapeHtml(c.anneeAcademiqueCode || '')}</span></div>`).join('')}
      </div>` : ''}
    `;
  }

  // ====== GPA & Retake Simulator ======
  function buildOfficialSimRows() {
    const exams = App.state.study.exams || [];
    const ccs = App.state.study.cc || [];
    const coefs = App.state.study.coefficients || [];

    const findCoefObj = (labelAr, labelFr) => coefs.find(c =>
      (labelAr && c.mcLibelleAr && c.mcLibelleAr.trim() === labelAr.trim()) ||
      (labelFr && c.mcLibelleFr && c.mcLibelleFr.trim() === labelFr.trim())
    );

    const findCc = (mcId, labelAr) => ccs.find(c =>
      (mcId != null && String(c.mcId ?? c.rattachementMcId) === String(mcId)) ||
      (labelAr && (c.mcLibelleAr === labelAr || c.rattachementMcMcLibelleAr === labelAr))
    );

    if (exams.length) {
      return exams.map(ex => {
        const nameAr = ex.mcLibelleAr || ex.rattachementMcMcLibelleAr || ex.mcLibelleFr || 'مقياس';
        const nameFr = ex.mcLibelleFr || '';
        const ccItem = findCc(ex.mcId ?? ex.rattachementMcId, nameAr);
        const cf = findCoefObj(nameAr, nameFr);
        let wEx = cf && cf.coefficientExamen != null ? Number(cf.coefficientExamen) : (ccItem ? 0.6 : 1);
        let wCc = cf && cf.coefficientControleContinu != null ? Number(cf.coefficientControleContinu) : (ccItem ? 0.4 : 0);
        if (wEx + wCc <= 0) { wEx = 1; wCc = 0; }
        else { const s = wEx + wCc; wEx = wEx / s; wCc = wCc / s; }
        return {
          name: nameAr,
          coef: Number(ex.rattachementMcCoefficient ?? ex.coefficient ?? 1) || 1,
          exam: ex.noteExamen != null ? Number(ex.noteExamen) : 10,
          cc: ccItem && (ccItem.note ?? ccItem.noteCC) != null ? Number(ccItem.note ?? ccItem.noteCC) : 10,
          wEx,
          wCc
        };
      });
    }
    return [
      { name: 'مقياس 1', coef: 3, exam: 12, cc: 14, wEx: 0.6, wCc: 0.4 },
      { name: 'مقياس 2', coef: 2, exam: 7.5, cc: 11, wEx: 0.6, wCc: 0.4 }
    ];
  }

  function computeSimStats() {
    let weightedSum = 0;
    let totalCoef = 0;
    const retakeCandidates = [];

    App.ui.gpaRows.forEach((r, idx) => {
      const c = Math.max(0.5, Number(r.coef) || 1);
      const ex = Math.min(20, Math.max(0, Number(r.exam) || 0));
      const cc = Math.min(20, Math.max(0, Number(r.cc) || 0));
      const modMark = ex * r.wEx + cc * r.wCc;
      weightedSum += modMark * c;
      totalCoef += c;
      if (modMark < 10) {
        const neededModExam = r.wEx > 0 ? Math.max(0, (10 - cc * r.wCc) / r.wEx) : 10;
        retakeCandidates.push({ idx, name: r.name, coef: c, modMark, wEx: r.wEx, wCc: r.wCc, cc, neededModExam });
      }
    });

    const avg = totalCoef ? (weightedSum / totalCoef) : 0;
    const deficitPoints = Math.max(0, 10 * totalCoef - weightedSum);

    let neededRetakeExam = null;
    if (avg < 10 && retakeCandidates.length) {
      const fixedSum = weightedSum - retakeCandidates.reduce((acc, m) => acc + (m.modMark * m.coef), 0);
      const ccRetakeSum = retakeCandidates.reduce((acc, m) => acc + (m.cc * m.wCc * m.coef), 0);
      const exRetakeWeight = retakeCandidates.reduce((acc, m) => acc + (m.wEx * m.coef), 0);
      if (exRetakeWeight > 0) {
        neededRetakeExam = Math.max(0, (10 * totalCoef - fixedSum - ccRetakeSum) / exRetakeWeight);
      }
    }

    return { avg, totalCoef, deficitPoints, retakeCandidates, neededRetakeExam };
  }

  function renderSimSummaryHtml(stats) {
    if (stats.avg >= 10) {
      return `<div class="sim-banner pass"><span>ناجح في السداسي بدون استدراك</span><span class="ltr">${stats.avg.toFixed(2)} / 20</span></div>`;
    }
    if (stats.neededRetakeExam !== null && stats.neededRetakeExam <= 20) {
      return `<div class="sim-banner need"><span>معدل الاستدراك المطلوب للنجاح (${stats.retakeCandidates.length} مقياس)</span><span class="ltr">${stats.neededRetakeExam.toFixed(2)} / 20</span></div>`;
    }
    return `<div class="sim-banner hard"><span>تحتاج ${stats.deficitPoints.toFixed(2)} نقطة معامَل لبلوغ 10.00</span><span class="ltr">${stats.avg.toFixed(2)} / 20</span></div>`;
  }

  function openGpaCalcSheet() {
    const { escapeHtml, ICONS, openSheet, ui } = App;
    ui.gpaRows = buildOfficialSimRows();
    const stats = computeSimStats();
    openSheet(`
      <div class="sheet-title">
        <span>محاكي الاستدراك والنجاح</span>
        <span id="calcResultPill" class="grade-pill ${stats.avg >= 10 ? 'grade-pass' : 'grade-fail'}">${stats.avg.toFixed(2)}</span>
      </div>
      <div id="simSummaryBox" class="sim-summary">${renderSimSummaryHtml(stats)}</div>
      <div id="calcRowsWrap" class="stack" style="margin-bottom:12px">
        ${ui.gpaRows.map((r, i) => {
          const modMark = (Number(r.exam) || 0) * r.wEx + (Number(r.cc) || 0) * r.wCc;
          const pctLabel = `${Math.round(r.wEx * 100)}/${Math.round(r.wCc * 100)}`;
          return `<div class="sim-mod">
            <div class="hero-row">
              <span class="bold sm" style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(r.name)}</span>
              <span class="tag ltr">${pctLabel}</span>
              <span id="simMod_${i}" class="grade-pill ${modMark >= 10 ? 'grade-pass' : 'grade-fail'}" style="min-width:44px;padding:2px 6px;font-size:11.5px">${modMark.toFixed(2)}</span>
            </div>
            <div class="sim-inputs">
              <div><span class="sim-mini-lbl">الامتحان</span><input class="sim-mini-inp ltr" type="number" step="0.25" min="0" max="20" value="${r.exam}" data-calc-idx="${i}" data-calc-field="exam" /></div>
              <div><span class="sim-mini-lbl">المراقبة CC</span><input class="sim-mini-inp ltr" type="number" step="0.25" min="0" max="20" value="${r.cc}" data-calc-idx="${i}" data-calc-field="cc" ${r.wCc === 0 ? 'disabled' : ''} /></div>
              <div><span class="sim-mini-lbl">المعامل</span><input class="sim-mini-inp ltr" type="number" step="0.5" min="1" max="10" value="${r.coef}" data-calc-idx="${i}" data-calc-field="coef" /></div>
            </div>
          </div>`;
        }).join('')}
      </div>
      <button type="button" class="btn btn-soft" style="width:100%" data-action="calc-add-row">${ICONS.plus}<span>إضافة مقياس</span></button>
    `);
  }

  function updateCalcResult() {
    const { $, ui } = App;
    const stats = computeSimStats();
    const pill = $('calcResultPill');
    if (pill) {
      pill.textContent = stats.avg.toFixed(2);
      pill.className = `grade-pill ${stats.avg >= 10 ? 'grade-pass' : 'grade-fail'}`;
    }
    const box = $('simSummaryBox');
    if (box) box.innerHTML = renderSimSummaryHtml(stats);
    ui.gpaRows.forEach((r, i) => {
      const mEl = $(`simMod_${i}`);
      if (mEl) {
        const modMark = (Number(r.exam) || 0) * r.wEx + (Number(r.cc) || 0) * r.wCc;
        mEl.textContent = modMark.toFixed(2);
        mEl.className = `grade-pill ${modMark >= 10 ? 'grade-pass' : 'grade-fail'}`;
      }
    });
  }

  Object.assign(App, {
    renderStudy,
    renderGrades,
    renderBilans,
    renderTimetable,
    exportTimetableLockscreen,
    saveLockscreenImage,
    renderStatus,
    openGpaCalcSheet,
    updateCalcResult
  });
})(window);
