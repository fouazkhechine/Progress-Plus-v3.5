(function (global) {
  'use strict';

  const App = global.WebetuApp;

  const MONTHS_AR = [
    'جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان',
    'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const I = {
    study: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
    grades: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    time: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    exams: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/></svg>',
    record: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    food: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    bus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M16 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>',
    code: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/><line x1="14.5" y1="4" x2="9.5" y2="20"/></svg>',
    clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    pin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    status: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/></svg>',
    book: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>'
  };

  function getGreeting(hour) {
    if (hour >= 5 && hour < 12) return 'صباح الخير';
    if (hour >= 12 && hour < 18) return 'مساء الخير';
    return 'طاب مساؤك';
  }

  function formatClassCountdown(nextClass, now) {
    if (!nextClass) return '';
    const startMin = App.parseMinutes(nextClass.start);
    const endMin = App.parseMinutes(nextClass.end);
    if (nextClass.dayOffset !== 0 || startMin === null) return nextClass.dayLabel;

    const curMin = now.getHours() * 60 + now.getMinutes();
    if (endMin !== null && curMin >= startMin && curMin < endMin) return 'جارية الآن';
    const diff = startMin - curMin;
    if (diff <= 0) return 'الآن';
    if (diff < 60) return `بعد ${diff} د`;
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return m ? `بعد ${h} سا ${m} د` : `بعد ${h} سا`;
  }

  function renderTopbarAvatar() {
    const photo = App.state.profile && App.state.profile.photoBase64;
    ['btnAccount', 'homeAvatarBtn'].forEach((id) => {
      const btn = App.$(id);
      if (!btn) return;
      if (App.isSafeImg(photo)) {
        btn.innerHTML = `<img src="${photo}" alt="" />`;
      } else {
        btn.textContent = App.getStudentDisplay().initial;
      }
    });
  }

  function getCreditsCount() {
    const ann = App.state.study && App.state.study.bilanAnnuel;
    const bilans = (App.state.study && App.state.study.bilans) || [];
    const latest = bilans[bilans.length - 1] || ann;
    if (!latest) return null;
    const c = latest.creditAcquis ?? latest.credit;
    return (c !== null && c !== undefined && c !== '') ? c : null;
  }

  function renderHome() {
    const { $, escapeHtml, DAYS_AR, getAlgeriaToday, formatDateISO } = App;
    const now = getAlgeriaToday();
    const info = App.getStudentDisplay();
    const gpa = App.getLatestGpa();
    const credits = getCreditsCount();
    const dateReadable = `${DAYS_AR[now.getDay()]} ${now.getDate()} ${MONTHS_AR[now.getMonth()]}`;

    // Design home header: greeting + university
    const greetEl = $('homeGreeting');
    if (greetEl) greetEl.textContent = `${getGreeting(now.getHours())}، ${info.displayFirst || info.first}`;
    const uniEl = $('homeUniversity');
    if (uniEl) uniEl.textContent = info.displayEtab || info.etabAr;

    // 1. WebEtu-PROGRES Signature Campus Hero Card
    const heroEl = $('homeHero');
    if (heroEl) {
      const semLabel = (gpa && gpa.label) ? gpa.label : `${getGreeting(now.getHours())}، ${info.displayFirst || info.first}`;
      const scoreHtml = gpa
        ? `<div class="wp-hero-score ltr"><b>${gpa.val.toFixed(2)}</b> / 20</div>`
        : `<div class="wp-hero-score ltr"><b>—</b> / 20</div>`;
      const creditsText = credits !== null ? `${escapeHtml(credits)} رصيداً` : escapeHtml(dateReadable);

      heroEl.innerHTML = `
        <button type="button" class="wp-hero" data-nav="study" data-study-sub="bilan">
          <div class="wp-hero-top">
            <span class="wp-hero-sem">${I.study}<span>${escapeHtml(semLabel)}</span></span>
            <small class="wp-hero-lbl">${gpa ? 'المعدل العام' : escapeHtml(info.displayEtab || info.etabAr)}</small>
            ${scoreHtml}
          </div>
          <div class="wp-stats">
            <span>${I.status}<span>مسجل</span></span>
            <span>${I.book}<span>${creditsText}</span></span>
            <span class="ltr">${escapeHtml(info.year)}</span>
          </div>
        </button>
      `;
    }

    // 2. 3x2 Quick Access Grid (exact WebEtu-PROGRES pastel icon tiles)
    const quickEl = $('homeQuickGrid');
    if (quickEl) {
      quickEl.innerHTML = `
        <button type="button" class="wp-box wp-quick-btn" data-nav="study" data-study-sub="grades">
          <span class="wp-tile grades">${I.grades}</span>
          <span>علاماتي</span>
        </button>
        <button type="button" class="wp-box wp-quick-btn" data-nav="study" data-study-sub="timetable">
          <span class="wp-tile time">${I.time}</span>
          <span>التوقيت</span>
        </button>
        <button type="button" class="wp-box wp-quick-btn" data-nav="cards">
          <span class="wp-tile exams">${I.exams}</span>
          <span>بطاقاتي</span>
        </button>
        <button type="button" class="wp-box wp-quick-btn" data-nav="study" data-study-sub="bilan">
          <span class="wp-tile record">${I.record}</span>
          <span>كشف النقاط</span>
        </button>
        <button type="button" class="wp-box wp-quick-btn" data-nav="meals">
          <span class="wp-tile food">${I.food}</span>
          <span>الإطعام</span>
        </button>
        <button type="button" class="wp-box wp-quick-btn" data-nav="transport">
          <span class="wp-tile bus">${I.bus}</span>
          <span>النقل</span>
        </button>
      `;
    }

    // 3. Next Class Card (with start-edge blue stripe)
    const nextClass = App.getNextClassInfo();
    const clsEl = $('homeNextClass');
    if (clsEl) {
      if (nextClass) {
        const countdown = formatClassCountdown(nextClass, now);
        const timeRange = nextClass.end ? `${nextClass.start} – ${nextClass.end}` : nextClass.start;
        clsEl.innerHTML = `
          <span class="wp-tile grades">${I.code}</span>
          <div class="wp-grow">
            <strong>${escapeHtml(nextClass.title)}</strong>
            <small class="wp-meta">
              ${I.clock}<bdi>${escapeHtml(timeRange)}</bdi>
              ${nextClass.room ? `${I.pin}<span>${escapeHtml(nextClass.room)}</span>` : ''}
            </small>
          </div>
          <span class="wp-badge wp-badge-blue">${escapeHtml(countdown)}</span>
        `;
      } else {
        clsEl.innerHTML = `
          <span class="wp-tile grades">${I.code}</span>
          <div class="wp-grow">
            <strong>لا توجد حصص مسجلة</strong>
            <small>اضغط لإضافة حصصك اليومية</small>
          </div>
          <span class="wp-badge wp-badge-blue">إضافة</span>
        `;
      }
    }

    // 4. Next Saved Bus Card
    const nextBus = App.getNextSavedBus();
    const busEl = $('homeNextBus');
    if (busEl) {
      if (nextBus) {
        const diff = nextBus.dep.diffMin;
        const etaText = nextBus.dep.tomorrow
          ? 'غداً'
          : (diff === 0 ? 'الآن' : (diff < 60 ? `بعد ${diff} د` : `بعد ${Math.floor(diff / 60)} سا`));
        busEl.innerHTML = `
          <span class="wp-tile bus">${I.bus}</span>
          <div class="wp-grow">
            <strong>${escapeHtml(nextBus.bus.name)}</strong>
            <small>${escapeHtml(nextBus.bus.code || 'BUS')} · الانطلاق ${escapeHtml(nextBus.dep.time)}</small>
          </div>
          <span class="wp-badge wp-badge-blue">${escapeHtml(etaText)}</span>
        `;
      } else {
        busEl.innerHTML = `
          <span class="wp-tile bus">${I.bus}</span>
          <div class="wp-grow">
            <strong>الحافلة القادمة</strong>
            <small>احفظ خطك المفضل لمتابعة أوقات الانطلاق</small>
          </div>
          <span class="wp-badge wp-badge-blue">تصفح</span>
        `;
      }
    }

    // 5. Meals Summary Card (7 Days!)
    const todayISO = formatDateISO(now);
    const upcoming = (App.state.reservations || []).filter(r => String(r.date_reserve || r.date || '').slice(0, 10) >= todayISO);
    const uniqueDays = Math.min(7, new Set(upcoming.map(r => String(r.date_reserve || r.date || '').slice(0, 10))).size);
    const mealsEl = $('homeMealsStat');
    if (mealsEl) {
      const autoOn = Boolean(App.state.autoMeals && App.state.autoMeals.enabled);
      mealsEl.innerHTML = `
        <div class="wp-line">
          <span class="wp-tile food">${I.food}</span>
          <div class="wp-grow">
            <strong>الإطعام (${uniqueDays}/7 أيام)</strong>
            <small>${autoOn ? 'الحجز التلقائي مفعّل في الخلفية' : 'حجز يدوي حتى 7 أيام دفعة واحدة'}</small>
          </div>
          <span class="wp-badge ${uniqueDays > 0 ? '' : 'wp-badge-blue'}">${uniqueDays > 0 ? `${upcoming.length} وجبة` : 'احجز الآن'}</span>
        </div>
        <div class="wp-meal-cta">الحجز الأسبوعي (7 أيام)</div>
      `;
    }
  }

  Object.assign(App, { renderTopbarAvatar, renderHome });
})(window);
