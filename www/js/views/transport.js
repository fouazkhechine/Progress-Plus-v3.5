(function (global) {
  'use strict';

  const App = global.WebetuApp;

  function renderTransport() {
    const { $, escapeHtml, ICONS, ui, state } = App;
    document.querySelectorAll('[data-bus-filter]').forEach(b => b.classList.toggle('active', b.dataset.busFilter === ui.busFilter));
    const q = ui.busQuery.trim().toLowerCase();
    let list = App.getAllBuses();
    if (ui.busFilter === 'fav') list = list.filter(b => state.favBusIds.includes(String(b.id)));
    if (q) {
      list = list.filter(b =>
        String(b.name || '').toLowerCase().includes(q) ||
        String(b.code || '').toLowerCase().includes(q) ||
        (b.stops || []).some(s => String(s).toLowerCase().includes(q))
      );
    }

    const box = $('busList');
    if (ui.busSearching) {
      box.innerHTML = `<div class="card empty-state">جاري البحث وجلب أوقات الانطلاق الرسمية...</div>`;
      return;
    }

    if (!list.length) {
      box.innerHTML = `<div class="card empty-state">${ui.busFilter === 'fav' ? 'لا توجد خطوط محفوظة بعد' : 'ابحث عن خط جامعي أو أضف خطك الخاص'}</div>`;
      return;
    }

    box.innerHTML = list.map(b => {
      const id = String(b.id);
      const isFav = state.favBusIds.includes(id);
      const next = App.getNextBusDeparture(b);
      const hasTimes = Array.isArray(b.times) && b.times.length > 0;
      return `<div class="card">
        <div class="hero-row">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1">
            <span class="tag tag-blue">${escapeHtml(b.code || 'BUS')}</span>
            <span class="bold" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(b.name)}</span>
          </div>
          <div style="display:flex;gap:6px">
            <button type="button" class="btn ${isFav ? 'btn-accent-soft' : 'btn-soft'} btn-xs" data-action="toggle-fav-bus" data-id="${escapeHtml(id)}">${isFav ? ICONS.starFilled : ICONS.starOutline}</button>
            ${b.isCustom ? `<button type="button" class="btn btn-danger-soft btn-xs" data-action="del-bus" data-id="${escapeHtml(id)}">${ICONS.trash}</button>` : ''}
          </div>
        </div>
        ${(b.stops && b.stops.length) ? `<div class="stops-list">${b.stops.map(s => `<div class="stop-row">${escapeHtml(s)}</div>`).join('')}</div>` : ''}
        ${hasTimes
          ? `<div class="times-wrap">${b.times.map(t => `<span class="bus-time ${next && next.time === t ? 'next' : ''}">${escapeHtml(t)}</span>`).join('')}</div>`
          : `<div class="xs muted" style="margin-top:8px">أوقات الانطلاق غير متوفرة من الخادم — يمكنك إضافة خطك يدوياً بأوقاتك</div>`
        }
      </div>`;
    }).join('');
  }

  async function searchAndLoadBuses() {
    const { $, ui, state, api, showToast } = App;
    ui.busQuery = $('busSearchInput').value.trim();
    if (ui.busQuery.length < 2) {
      renderTransport();
      return;
    }
    ui.busSearching = true;
    renderTransport();
    try {
      const found = await api.searchBusLinesWithTimes(ui.busQuery);
      if (Array.isArray(found) && found.length) {
        // Keep previously favorited API buses so user favorites are never lost on new searches
        const keptFavApi = (state.apiBuses || []).filter(b => state.favBusIds.includes(String(b.id)));
        const merged = new Map();
        keptFavApi.forEach(b => merged.set(String(b.id), b));
        found.forEach(b => merged.set(String(b.id), b));
        state.apiBuses = Array.from(merged.values());
        App.saveState();
      } else {
        showToast('لم يتم العثور على خطوط مطابقة', '');
      }
    } catch (err) {
      showToast((err && err.message) || 'تعذّر البحث في خطوط النقل', 'danger');
    } finally {
      ui.busSearching = false;
      renderTransport();
    }
  }

  Object.assign(App, { renderTransport, searchAndLoadBuses });
})(window);
