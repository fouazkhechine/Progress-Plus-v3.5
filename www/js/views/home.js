(function (global) {
  'use strict';

  const App = global.WebetuApp;

  const MONTHS_AR = [
    'جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان',
    'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const HOME_ICONS = {
    card: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2.5"/><line x1="2" y1="10" x2="22" y2="10"/></svg>',
    meal: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
    calc: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="15"/></svg>',
    grades: '<svg class="svg-ico sm-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
    book: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
    bus: '<svg class="svg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M16 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>'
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
    const btn = App.$('btnAccount');
    const photo = App.state.profile && App.state.profile.photoBase64;
    if (App.isSafeImg(photo)) {
      btn.innerHTML = `<img src="${photo}" alt="" />`;
    } else {
      btn.textContent = App.getStudentDisplay().initial;
    }
  }

  function animateSvgRings(container) {
    if (!container) return;
    const rings = container.querySelectorAll('[data-ring-target]');
    if (!rings.length) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        rings.forEach(el => {
          el.style.strokeDashoffset = el.dataset.ringTarget;
        });
      });
    });
  }

  function renderHome() {
    const { $, escapeHtml, isSafeImg, DAYS_AR, getAlgeriaToday, formatDateISO } = App;
    const now = getAlgeriaToday();
    const info = App.getStudentDisplay();
    const photo = App.state.profile && App.state.profile.photoBase64;
    const dateReadable = `${DAYS_AR[now.getDay()]} ${now.getDate()} ${MONTHS_AR[now.getMonth()]}`;

    // 1. Airy Borderless Greeting Header with Student Photo + Quick Pills
    const heroEl = $('homeHero');
    if (heroEl) {
      const avatarInner = isSafeImg(photo)
        ? `<img src="${photo}" alt="" />`
        : `<span>${escapeHtml(info.initial)}</span>`;

      heroEl.innerHTML = `
        <div class="home-header-row">
          <div class="home-identity">
            <button type="button" class="home-avatar" data-action="open-account" aria-label="حساب الطالب">${avatarInner}</button>
            <div class="home-header-copy">
              <div class="home-header-sub">${escapeHtml(getGreeting(now.getHours()))} • ${escapeHtml(dateReadable)}</div>
              <h1 class="home-header-name">${escapeHtml(info.first)}</h1>
            </div>
          </div>
          <span class="home-year-chip ltr">${escapeHtml(info.year)}</span>
        </div>
        <div class="quick-pills-row">
          <button type="button" class="quick-pill" data-nav="cards">
            ${HOME_ICONS.card}<span>بطاقاتي</span>
          </button>
          <button type="button" class="quick-pill" data-action="open-gpa-calc">
            ${HOME_ICONS.calc}<span>المحاكي</span>
          </button>
          <button type="button" class="quick-pill" data-nav="meals">
            ${HOME_ICONS.meal}<span>الإطعام</span>
          </button>
          <button type="button" class="quick-pill" data-nav="study" data-study-sub="grades">
            ${HOME_ICONS.grades}<span>النقاط</span>
          </button>
        </div>
      `;
    }

    // 2. Unified Agenda Card — Row 1: Next Class
    const nextClass = App.getNextClassInfo();
    if (nextClass) {
      const countdown = formatClassCountdown(nextClass, now);
      const isLiveNow = countdown === 'جارية الآن' || countdown === 'الآن';
      const meta = [nextClass.room || 'جدول الحصص', nextClass.type, countdown].filter(Boolean).join(' • ');
      $('homeNextClass').innerHTML = `
        <div class="agenda-ico agenda-ico-accent">${HOME_ICONS.book}</div>
        <div class="agenda-content">
          <div class="agenda-title">${escapeHtml(nextClass.title)}</div>
          <div class="agenda-sub ${isLiveNow ? 'is-live-txt' : ''}">${escapeHtml(meta)}</div>
        </div>
        <div class="agenda-time ltr num">${escapeHtml(nextClass.start)}</div>
      `;
    } else {
      $('homeNextClass').innerHTML = `
        <div class="agenda-ico agenda-ico-accent">${HOME_ICONS.book}</div>
        <div class="agenda-content">
          <div class="agenda-title">لا توجد حصص مسجلة</div>
          <div class="agenda-sub">اضغط لإضافة حصصك اليومية</div>
        </div>
        <span class="xs muted">إضافة</span>
      `;
    }

    // 2. Unified Agenda Card — Row 2: Next Saved Bus
    const nextBus = App.getNextSavedBus();
    if (nextBus) {
      const diff = nextBus.dep.diffMin;
      const pct = nextBus.dep.tomorrow ? 10 : Math.max(10, Math.min(100, Math.round((1 - Math.min(diff, 60) / 60) * 100)));
      const etaText = nextBus.dep.tomorrow
        ? 'أول رحلة غداً'
        : (diff === 0 ? 'الانطلاق الآن' : (diff < 60 ? `متبقي ${diff} د` : `بعد ${Math.floor(diff / 60)} سا ${diff % 60} د`));
      $('homeNextBus').innerHTML = `
        <div class="agenda-ico agenda-ico-blue">${HOME_ICONS.bus}</div>
        <div class="agenda-content">
          <div class="agenda-title">${escapeHtml(nextBus.bus.name)}</div>
          <div class="agenda-bus-meta">
            <span class="bus-code-txt">${escapeHtml(nextBus.bus.code || 'BUS')}</span>
            <span class="agenda-sub">${escapeHtml(etaText)}</span>
          </div>
          <div class="bus-progress-track agenda-progress">
            <div class="bus-progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="agenda-time agenda-time-blue ltr num">${escapeHtml(nextBus.dep.time)}</div>
      `;
    } else {
      $('homeNextBus').innerHTML = `
        <div class="agenda-ico agenda-ico-blue">${HOME_ICONS.bus}</div>
        <div class="agenda-content">
          <div class="agenda-title">الحافلة القادمة</div>
          <div class="agenda-sub">احفظ خطك المفضل لمتابعة الأوقات</div>
        </div>
        <span class="xs muted">تصفح</span>
      `;
    }

    // 3. Compact 2-Column Summary Row (GPA + Meals)
    const gpa = App.getLatestGpa();
    const radius = 21;
    const circ = 2 * Math.PI * radius;
    const gpaPct = gpa ? Math.max(0, Math.min(1, gpa.val / 20)) : 0;
    const gpaDashOff = circ * (1 - gpaPct);

    $('homeGpaCard').innerHTML = `
      <div class="mini-ring">
        <svg viewBox="0 0 52 52">
          <circle class="mini-ring-bg" cx="26" cy="26" r="${radius}"/>
          <circle class="mini-ring-fg" cx="26" cy="26" r="${radius}"
            stroke-dasharray="${circ.toFixed(1)}"
            stroke-dashoffset="${circ.toFixed(1)}"
            data-ring-target="${gpaDashOff.toFixed(1)}"/>
        </svg>
        <span class="mini-ring-val num">${gpa ? gpa.val.toFixed(2) : '—'}</span>
      </div>
      <div class="compact-metric-info">
        <div class="compact-metric-title">${escapeHtml(gpa ? gpa.label : 'المعدل')}</div>
        <div class="compact-metric-sub ${gpa ? (gpa.val >= 10 ? 'txt-accent' : 'txt-danger') : ''}">
          ${!gpa ? 'غير منشور' : (gpa.val >= 10 ? 'ناجح' : 'استدراك')}
        </div>
      </div>
    `;

    const todayISO = formatDateISO(now);
    const upcoming = (App.state.reservations || []).filter(r => String(r.date_reserve || '').slice(0, 10) >= todayISO);
    const uniqueDays = Math.min(7, new Set(upcoming.map(r => String(r.date_reserve || '').slice(0, 10))).size);
    const mealsPct = uniqueDays / 7;
    const mealsDashOff = circ * (1 - mealsPct);

    $('homeMealsStat').innerHTML = `
      <div class="mini-ring">
        <svg viewBox="0 0 52 52">
          <circle class="mini-ring-bg" cx="26" cy="26" r="${radius}"/>
          <circle class="mini-ring-fg mini-ring-amber" cx="26" cy="26" r="${radius}"
            stroke-dasharray="${circ.toFixed(1)}"
            stroke-dashoffset="${circ.toFixed(1)}"
            data-ring-target="${mealsDashOff.toFixed(1)}"/>
        </svg>
        <span class="mini-ring-val num">${uniqueDays}/7</span>
      </div>
      <div class="compact-metric-info">
        <div class="compact-metric-title">الإطعام</div>
        <div class="compact-metric-sub ${App.state.autoMeals.enabled ? 'txt-accent' : ''}">
          ${App.state.autoMeals.enabled ? 'تلقائي مفعّل' : 'حجز يدوي'}
        </div>
      </div>
    `;

    animateSvgRings($('view-home'));
  }

  Object.assign(App, { renderTopbarAvatar, renderHome });
})(window);
