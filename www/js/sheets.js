(function (global) {
  'use strict';

  const App = global.WebetuApp;

  const CLASS_REMIND_OPTIONS = [
    { val: 5, label: '5 د' },
    { val: 10, label: '10 د' },
    { val: 15, label: '15 د' },
    { val: 30, label: '30 د' },
    { val: 60, label: 'ساعة' }
  ];

  const SHEET_ICONS = {
    update: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    logout: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>'
  };

  async function refreshNotifDiagUI() {
    const diag = await App.collectNotifDiagnostics();
    const box = App.$('notifDiagBox');
    if (!box) return;
    const permCls = diag.displayPerm === 'granted' ? 'tag-ok' : (diag.displayPerm === 'denied' ? 'tag-danger' : 'tag-warn');
    const permTxt = diag.displayPerm === 'granted' ? 'مسموح' : (diag.displayPerm === 'denied' ? 'مرفوض' : (diag.isNative ? 'غير محدد' : 'متصفح'));
    const exactKnown = diag.exactAlarm !== 'unknown';
    const exactOk = diag.exactAlarm === 'granted';
    box.innerHTML = `
      <div class="settings-row">
        <span class="xs muted">إذن الإشعارات</span>
        <span class="tag ${permCls}">${permTxt}</span>
      </div>
      ${exactKnown && !exactOk ? `
        <div class="settings-divider"></div>
        <div class="settings-row">
          <span class="xs muted">المنبهات الدقيقة (Android 14)</span>
          <button type="button" class="btn btn-danger-soft btn-xs" data-action="open-exact-alarm">تفعيل الآن</button>
        </div>
      ` : ''}
    `;
  }

  function openAccountSheet() {
    const { escapeHtml, isSafeImg, ICONS, state, openSheet } = App;
    const info = App.getStudentDisplay();
    const photo = state.profile && state.profile.photoBase64;
    const avatarHtml = isSafeImg(photo)
      ? `<img src="${photo}" alt="" />`
      : `<span>${escapeHtml(info.initial)}</span>`;

    const accents = [
      { id: 'emerald', hex: '#10B981' },
      { id: 'sky', hex: '#145ad5' },
      { id: 'violet', hex: '#8B5CF6' },
      { id: 'amber', hex: '#F59E0B' },
      { id: 'rose', hex: '#F43F5E' }
    ];
    const remindMin = Number(state.classRemindBeforeMin || 15);
    const notifOn = Boolean(state.localNotifEnabled);

    openSheet(`
      <div class="settings-profile">
        <div class="settings-avatar">${avatarHtml}</div>
        <div class="settings-profile-info">
          <div class="settings-name">${escapeHtml(info.displayFull || info.fullAr)}</div>
          <div class="settings-etab">${escapeHtml(info.displayEtab || info.etabAr)}</div>
          ${info.matricule ? `<span class="settings-matricule ltr">${escapeHtml(info.matricule)}</span>` : ''}
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-sec-title">اللغة</div>
        <div class="settings-group">
          <div class="seg seg-subtle lang-seg" data-no-i18n>
            <button type="button" class="seg-btn ${(state.language || 'ar') === 'ar' ? 'active' : ''}" data-action="set-language" data-val="ar">العربية</button>
            <button type="button" class="seg-btn ${(state.language || 'ar') === 'fr' ? 'active' : ''}" data-action="set-language" data-val="fr">Français</button>
            <button type="button" class="seg-btn ${(state.language || 'ar') === 'en' ? 'active' : ''}" data-action="set-language" data-val="en">English</button>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-sec-title">المظهر</div>
        <div class="settings-group">
          <div class="settings-row">
            <span class="sm bold">الوضع</span>
            <div class="seg seg-subtle" style="width:216px;max-width:64vw">
              <button type="button" class="seg-btn ${state.theme === 'light' ? 'active' : ''}" data-action="set-theme" data-val="light">فاتح</button>
              <button type="button" class="seg-btn ${state.theme === 'dark' ? 'active' : ''}" data-action="set-theme" data-val="dark">داكن</button>
              <button type="button" class="seg-btn ${(state.theme || 'system') === 'system' ? 'active' : ''}" data-action="set-theme" data-val="system">حسب النظام</button>
            </div>
          </div>
          <div class="settings-divider"></div>
          <div class="settings-row">
            <span class="sm bold">اللون الرئيسي</span>
            <div class="swatches">
              ${accents.map(a => `<button type="button" class="swatch ${state.accent === a.id ? 'active' : ''}" style="background:${a.hex}" data-action="set-accent" data-val="${a.id}" aria-label="${a.id}"></button>`).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-sec-title">الإشعارات</div>
        <div class="settings-group">
          <div class="settings-row">
            <div>
              <div class="sm bold">تنبيهات الهاتف</div>
              <div class="xs muted">تعمل في الخلفية للنقاط، الامتحانات، الحصص والإطعام</div>
            </div>
            <label class="switch">
              <input id="localNotifToggle" type="checkbox" ${notifOn ? 'checked' : ''} />
              <span class="switch-track"></span>
            </label>
          </div>
          <div class="settings-divider"></div>
          <div id="classRemindRow" class="settings-col ${notifOn ? '' : 'is-dimmed'}">
            <div class="settings-row-tight">
              <span class="sm bold">تذكير قبل بداية الحصة</span>
              <span class="xs muted">${remindMin === 60 ? 'قبل ساعة' : `قبل ${remindMin} دقيقة`}</span>
            </div>
            <div class="remind-pills">
              ${CLASS_REMIND_OPTIONS.map(o => `
                <button type="button" class="remind-pill ${remindMin === o.val ? 'active' : ''}" data-action="set-class-remind" data-val="${o.val}" ${notifOn ? '' : 'disabled'}>${o.label}</button>
              `).join('')}
            </div>
          </div>
          <div class="settings-divider"></div>
          <div id="notifDiagBox">
            <div class="settings-row"><span class="xs muted">إذن الإشعارات</span><span class="tag">جاري الفحص...</span></div>
          </div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-sec-title">الدعم والمعلومات</div>
        <div class="settings-group">
          <button type="button" class="settings-row settings-row-btn" data-action="check-app-update">
            <span class="settings-ico-wrap settings-ico-blue">${SHEET_ICONS.update}</span>
            <span class="settings-row-copy">
              <span class="sm bold">التحقق من التحديثات</span>
              <span class="xs muted ltr">الإصدار الحالي v${escapeHtml(App.APP_VERSION)}</span>
            </span>
            <span class="muted">${ICONS.chevronLeft}</span>
          </button>
          <div class="settings-divider"></div>
          <button type="button" class="settings-row settings-row-btn" data-action="open-policy">
            <span class="settings-ico-wrap settings-ico-amber">${ICONS.shield}</span>
            <span class="settings-row-copy">
              <span class="sm bold">سياسة التطبيق وإخلاء المسؤولية</span>
              <span class="xs muted">تطبيق مستقل (طرف ثالث)</span>
            </span>
            <span class="muted">${ICONS.chevronLeft}</span>
          </button>
        </div>
      </div>

      <button type="button" class="btn btn-danger-soft settings-logout-btn" data-action="logout">
        ${SHEET_ICONS.logout}<span>تسجيل الخروج</span>
      </button>
      <div class="settings-version ltr">Progress Plus v${escapeHtml(App.APP_VERSION)} · by Fouaz</div>
    `);
    refreshNotifDiagUI();
  }


  // ====== Account view (design profile page, real data) ======
  const ACCOUNT_ICONS = {
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/><circle cx="8" cy="14" r="2"/><path d="M14 12h4M14 16h4"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4.5"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>',
    status: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    chevron: '<svg class="account-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>'
  };

  function renderAccount() {
    const { $, escapeHtml, isSafeImg, ICONS, state } = App;
    const box = $('accountContent');
    if (!box) return;
    const info = App.getStudentDisplay();
    const photo = state.profile && state.profile.photoBase64;
    const avatarHtml = isSafeImg(photo)
      ? `<img src="${photo}" alt="" />`
      : `<span>${escapeHtml(info.initial)}</span>`;
    const accents = [
      { id: 'sky', hex: '#145ad5' },
      { id: 'emerald', hex: '#10B981' },
      { id: 'violet', hex: '#7750e9' },
      { id: 'amber', hex: '#e87a0c' },
      { id: 'rose', hex: '#ea5262' }
    ];
    const lang = state.language || 'ar';
    const theme = state.theme || 'system';

    box.innerHTML = `
      <section class="card account-profile">
        <div class="account-avatar">${avatarHtml}</div>
        <h1 class="account-name">${escapeHtml(info.displayFull || info.fullAr)}</h1>
        ${info.matricule ? `<div class="account-matricule ltr">${escapeHtml(info.matricule)}</div>` : ''}
        <div class="account-etab">${escapeHtml(info.displayEtab || info.etabAr)}</div>
      </section>

      <section class="card account-rows">
        <button type="button" class="account-row" data-nav="cards">
          <span class="wp-tile exams">${ACCOUNT_ICONS.card}</span>
          <span class="account-row-label">بطاقة الطالب</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
        <button type="button" class="account-row" data-action="open-account-info">
          <span class="wp-tile grades">${ACCOUNT_ICONS.info}</span>
          <span class="account-row-label">معلومات الحساب</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
        <button type="button" class="account-row" data-nav="study" data-study-sub="status">
          <span class="wp-tile record">${ACCOUNT_ICONS.status}</span>
          <span class="account-row-label">الوضعية الدراسية</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
      </section>

      <div class="wp-heading"><h2>الإعدادات</h2></div>
      <section class="card account-settings">
        <div class="account-setting">
          <div class="sm bold">اللغة</div>
          <div class="seg seg-subtle lang-seg" data-no-i18n>
            <button type="button" class="seg-btn ${lang === 'ar' ? 'active' : ''}" data-action="set-language" data-val="ar">العربية</button>
            <button type="button" class="seg-btn ${lang === 'fr' ? 'active' : ''}" data-action="set-language" data-val="fr">Français</button>
            <button type="button" class="seg-btn ${lang === 'en' ? 'active' : ''}" data-action="set-language" data-val="en">English</button>
          </div>
        </div>
        <div class="settings-divider"></div>
        <div class="account-setting">
          <div class="sm bold">المظهر</div>
          <div class="seg seg-subtle">
            <button type="button" class="seg-btn ${theme === 'light' ? 'active' : ''}" data-action="set-theme" data-val="light">فاتح</button>
            <button type="button" class="seg-btn ${theme === 'dark' ? 'active' : ''}" data-action="set-theme" data-val="dark">داكن</button>
            <button type="button" class="seg-btn ${theme === 'system' ? 'active' : ''}" data-action="set-theme" data-val="system">حسب النظام</button>
          </div>
        </div>
        <div class="settings-divider"></div>
        <div class="settings-row">
          <span class="sm bold">اللون الرئيسي</span>
          <div class="swatches">
            ${accents.map(a => `<button type="button" class="swatch ${state.accent === a.id ? 'active' : ''}" style="background:${a.hex}" data-action="set-accent" data-val="${a.id}" aria-label="${a.id}"></button>`).join('')}
          </div>
        </div>
      </section>

      <section class="card account-rows">
        <button type="button" class="account-row" data-action="open-account">
          <span class="wp-tile time">${ACCOUNT_ICONS.bell}</span>
          <span class="account-row-label">تفضيلات الإشعارات</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
        <button type="button" class="account-row" data-action="open-policy">
          <span class="wp-tile record">${ICONS.shield}</span>
          <span class="account-row-label">الأمان</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
        <button type="button" class="account-row" data-action="check-app-update">
          <span class="wp-tile grades">${SHEET_ICONS.update}</span>
          <span class="account-row-label">التحقق من التحديثات</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
        <button type="button" class="account-row account-row-danger" data-action="logout">
          <span class="wp-tile food">${SHEET_ICONS.logout}</span>
          <span class="account-row-label">تسجيل الخروج</span>
          ${ACCOUNT_ICONS.chevron}
        </button>
      </section>
      <div class="settings-version ltr">Progress Plus v${escapeHtml(App.APP_VERSION)} · by Fouaz</div>
    `;
    if (global.WebetuI18n) global.WebetuI18n.scan(box);
  }

  function openAccountInfoSheet() {
    const { escapeHtml, openSheet } = App;
    const info = App.getStudentDisplay();
    const rows = [
      ['الاسم', info.displayFull || info.fullAr],
      ['رقم التسجيل', info.matricule || '—'],
      ['الجامعة', info.displayEtab || info.etabAr],
      ['الميدان', info.domaine],
      ['الفرع', info.filiere],
      ['المستوى', info.niveau || '—'],
      ['السنة الجامعية', info.year],
      ['تاريخ ومكان الميلاد', [String(info.birth || '').split(' ')[0], info.birthPlace].filter(Boolean).join('  ')]
    ];
    openSheet(`
      <div class="sheet-title">معلومات الحساب</div>
      <div class="stack">
        ${rows.map(([k, v]) => `
          <div class="row-item">
            <span class="xs muted">${escapeHtml(k)}</span>
            <span class="bold sm" style="text-align:end">${escapeHtml(v)}</span>
          </div>`).join('')}
      </div>
    `);
  }

  function openPolicySheet(requireAccept = false) {
    const { ICONS, openSheet, ui } = App;
    ui.sheetLocked = Boolean(requireAccept);
    openSheet(`
      <div class="sheet-title">
        <span>سياسة التطبيق وإخلاء المسؤولية</span>
        <span class="tag tag-warn">طرف ثالث</span>
      </div>
      <div class="policy-banner">
        <span style="flex-shrink:0;margin-top:1px">${ICONS.shield}</span>
        <div class="policy-banner-txt">
          تطبيق Progress Plus مطوّر بشكل مستقل من قبل طرف ثالث، وليس تطبيقاً رسمياً ولا يتبع بأي شكل لوزارة التعليم العالي والبحث العلمي (MESRS) أو الديوان الوطني للخدمات الجامعية (ONOU).
        </div>
      </div>
      <div class="stack" style="margin-bottom:16px">
        <div class="policy-item">
          <div class="policy-item-head">${ICONS.info}<span>طبيعة التطبيق</span></div>
          <div class="policy-item-body">
            يُعد هذا التطبيق واجهة بديلة مساعدة لتسهيل وصول الطالب إلى خدماته الجامعية اليومية، ولا يمثّل أي جهة حكومية أو رسمية.
          </div>
        </div>
        <div class="policy-item">
          <div class="policy-item-head">${ICONS.lock}<span>الخصوصية وأمان البيانات</span></div>
          <div class="policy-item-body">
            يتصل التطبيق مباشرة وعبر اتصال مشفّر (HTTPS) بالخوادم الرسمية المعتمدة فقط (*.mesrs.dz و *.onou.dz). لا يتم إرسال أو جمع كلمة المرور أو بياناتك الشخصية على أي خادم خارجي، وتُحفظ الجلسة مشفّرة محلياً على جهازك فقط.
          </div>
        </div>
        <div class="policy-item">
          <div class="policy-item-head">${ICONS.appeal}<span>إخلاء المسؤولية</span></div>
          <div class="policy-item-body">
            تبقى المعلومات والنتائج والقرارات المنشورة عبر المنصة الرسمية والمصالح الجامعية هي المرجع المعتمد وحده. استخدامك للتطبيق يعني تفهّمك وموافقتك على هذه السياسة.
          </div>
        </div>
      </div>
      <button type="button" class="btn btn-primary" data-action="accept-policy">${requireAccept ? 'أفهم وأوافق' : 'موافق'}</button>
    `);
  }

  function openNotifsSheet() {
    const { escapeHtml, state, openSheet } = App;
    state.notifs.forEach(n => { n.read = true; });
    App.saveState();
    App.updateNotifDot();
    openSheet(`
      <div class="sheet-title">
        <span>الإشعارات</span>
        ${state.notifs.length ? `<button type="button" class="btn btn-soft btn-xs" data-action="clear-notifs">مسح</button>` : ''}
      </div>
      ${state.notifs.length ? `<div class="stack">${state.notifs.map(n => `
        <div class="row-item" style="align-items:flex-start">
          <div>
            <div class="bold sm">${escapeHtml(n.title)}</div>
            <div class="xs muted">${escapeHtml(n.body)}</div>
          </div>
          <span class="xs muted ltr">${escapeHtml(n.time)}</span>
        </div>
      `).join('')}</div>` : `<div class="empty-state">لا توجد إشعارات جديدة</div>`}
    `);
  }

  function openAppealSheet(kind, mcId, title) {
    const { escapeHtml, ICONS, openSheet, ui } = App;
    ui.appealTarget = { kind, mcId, title, motif: 1 };
    openSheet(`
      <div class="sheet-title">تقديم طعن</div>
      <div class="row-item" style="margin-bottom:12px">
        <span class="bold sm">${escapeHtml(title)}</span>
        <span class="tag">${kind === 'cc' ? 'مراقبة مستمرة' : 'امتحان'}</span>
      </div>
      <div class="stack" style="margin-bottom:16px">
        <button type="button" class="motif-option selected" data-appeal-motif="1"><span>خطأ في رصد النقطة</span><span>${ICONS.check}</span></button>
        <button type="button" class="motif-option" data-appeal-motif="2"><span>غياب النقطة</span><span></span></button>
      </div>
      <button id="btnSubmitAppeal" type="button" class="btn btn-primary" data-action="submit-appeal">إرسال الطعن</button>
    `);
  }

  function openAddClassSheet() {
    const { DAYS_AR, openSheet, ui } = App;
    openSheet(`
      <div class="sheet-title">إضافة حصة</div>
      <form id="addClassForm" class="stack">
        <div class="field"><label>اسم المقياس</label><input id="clsTitle" class="input" required /></div>
        <div class="bento-2">
          <div class="field">
            <label>اليوم</label>
            <select id="clsDay" class="select">${DAYS_AR.map((d, i) => `<option value="${i}" ${i === ui.ttDay ? 'selected' : ''}>${d}</option>`).join('')}</select>
          </div>
          <div class="field">
            <label>النوع</label>
            <select id="clsType" class="select"><option value="محاضرة">محاضرة</option><option value="TD">TD</option><option value="TP">TP</option></select>
          </div>
        </div>
        <div class="bento-2">
          <div class="field"><label>البداية</label><input id="clsStart" class="input ltr" type="time" value="08:30" required /></div>
          <div class="field"><label>القاعة</label><input id="clsRoom" class="input" /></div>
        </div>
        <button type="submit" class="btn btn-primary">حفظ</button>
      </form>
    `);
  }

  function openAddBusSheet() {
    App.openSheet(`
      <div class="sheet-title">إضافة خط نقل</div>
      <form id="addBusForm" class="stack">
        <div class="bento-2">
          <div class="field"><label>الرمز</label><input id="busCode" class="input ltr" required /></div>
          <div class="field"><label>اسم الخط</label><input id="busName" class="input" required /></div>
        </div>
        <div class="field"><label>المحطات (مفصولة بفاصلة)</label><input id="busStops" class="input" /></div>
        <div class="field"><label>الأوقات (مثال: 07:30, 08:15)</label><input id="busTimes" class="input ltr" required /></div>
        <button type="submit" class="btn btn-primary">حفظ</button>
      </form>
    `);
  }

  Object.assign(App, {
    refreshNotifDiagUI,
    renderAccount,
    openAccountInfoSheet,
    openAccountSheet,
    openPolicySheet,
    openNotifsSheet,
    openAppealSheet,
    openAddClassSheet,
    openAddBusSheet
  });
})(window);
