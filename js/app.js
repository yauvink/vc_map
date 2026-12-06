import { SpriteMarkerLayer } from './sprite-layer.js';
import { store } from './storage.js';
import { Progress } from './progress.js';
import { CATEGORY_HINTS } from '../data/category-hints.js';

// Быстрые наборы фильтров (только категории, нужные для 100% и трофеев)
const PRESETS = [
  { label: 'Ограбления', categories: ['29022', '29023', '29024', '29025', '29026', '29027', '29051', '29052', '29054', '29082'] },
  { label: 'Банды', categories: ['29133', '29134', '29135', '29136', '29137', '29138', '29139', '29140', '29141', '29083'] },
  { label: 'Коллекции', categories: ['29065', '29066', '29067', '29120', '29093', '29143', '29112', '29113', '29114'] },
  { label: 'Трюки', categories: ['29019', '29057', '29059', '29060'] },
  { label: 'Гонки и дроны', categories: ['29084', '29085', '29086', '29087', '29088', '29089', '29090', '29091', '29142'] },
  { label: 'Активности', categories: ['29011', '29015', '29013', '29017', '29028', '29061', '29099', '29030'] },
  { label: 'Транспорт', categories: ['29029', '29062', '29096', '29097', '29041'] }
];
import { renderChecklist } from './ui/checklist.js';
import { renderTrophies } from './ui/trophies.js';
import { renderCard } from './ui/card.js';
import { setupBackup, setupGaps, setupPwa } from './ui/dialogs.js';
import { escapeHtml, h, spriteIcon, fmtNum, uid } from './util.js';

const $ = (id) => document.getElementById(id);

const els = {
  drawer: $('sidebar-drawer'),
  scroller: document.querySelector('.Drawer-scroller'),
  sheet: $('sidebar-sheet'),
  drawerOpenBtn: $('drawer-open'),
  drawerCloseBtn: $('drawer-close'),
  mapStage: $('map-stage'),
  menuPct: $('menu-pct'),

  overallPct: $('overall-pct'),
  overallFill: $('overall-fill'),
  overallSub: $('overall-sub'),
  toggleShowCompleted: $('toggle-show-completed'),
  modeTabs: document.querySelectorAll('.mode-tab'),
  panels: { map: $('panel-map'), checklist: $('panel-checklist'), trophies: $('panel-trophies') },

  searchInput: $('marker-search'),
  searchClear: $('search-clear'),
  searchResults: $('search-results'),
  presetsRow: $('presets-row'),
  categoriesTree: $('categories-tree'),

  visibleCount: $('visible-count'),
  leftCount: $('left-count'),
  layerBtns: document.querySelectorAll('.layer-btn'),
  btnResetView: $('btn-reset-view'),
  btnAddPin: $('btn-add-pin'),
  addPinBanner: $('add-pin-banner'),
  focusBanner: $('focus-banner'),
  focusLabel: $('focus-label'),
  tooltip: $('map-tooltip'),
  card: $('marker-card'),
  toast: $('toast'),
  toastText: $('toast-text'),
  toastAction: $('toast-action'),

  customPinDialog: $('custom-pin-dialog'),
  customPinForm: $('custom-pin-form'),
  customPinName: $('custom-pin-name'),
  customPinItem: $('custom-pin-item'),
  customPinNote: $('custom-pin-note')
};

const CUSTOM_CAT = { id: '__custom__', name: 'Своя метка', icon: null };
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

// Центральный объект приложения — передаётся в UI-модули
const app = {
  store,
  progress: null,
  mapData: null,
  progressData: null,
  map: null,
  layer: null,
  tileLayer: null,
  drawer: null,
  focus: null, // { label, categories:Set, markers:Set|null, itemId }
  selected: null, // { marker, cat, isCustom }
  addPinMode: false,
  pendingPin: null,
  expanded: new Set(), // раскрытые пункты/трофеи в списках
  showDoneSections: new Set(), // разделы 100%, где показаны пройденные пункты
  activeCategories: new Set(),
  hints: CATEGORY_HINTS
};
window.vcApp = app; // для отладки из консоли

// ===== Шторка (из референса: сайдбар на десктопе ↔ свайп-шторка на мобильном) =====
function setupResponsiveDrawer() {
  const mobileMq = window.matchMedia('(max-width: 959px)');
  const { drawer, scroller, sheet, drawerOpenBtn, drawerCloseBtn, mapStage } = els;

  function syncDrawerMode(isMobile) {
    if (isMobile) {
      drawer.setAttribute('popover', 'manual');
      drawer.setAttribute('role', 'dialog');
    } else {
      if (drawer.matches(':popover-open')) drawer.hidePopover();
      drawer.removeAttribute('popover');
      drawer.removeAttribute('role');
      drawer.removeAttribute('aria-modal');
      mapStage.inert = false;
      drawerOpenBtn.setAttribute('aria-expanded', 'false');
    }
  }

  async function openDrawer() {
    if (!mobileMq.matches) return;
    drawer.showPopover();
    mapStage.inert = true;
    drawer.setAttribute('aria-modal', 'true');
    if (!CSS.supports('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  }

  function closeDrawer() {
    if (!mobileMq.matches || !drawer.hasAttribute('aria-modal')) return;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }

  function onDrawerOpened() {
    drawerOpenBtn.setAttribute('aria-expanded', 'true');
  }

  function onDrawerClosed() {
    if (!drawer.hasAttribute('aria-modal')) return;
    drawer.hidePopover();
    mapStage.inert = false;
    drawer.removeAttribute('aria-modal');
    drawerOpenBtn.setAttribute('aria-expanded', 'false');
  }

  const visibleThreshold = 1 / Math.max(window.innerWidth, 320);
  const observer = new IntersectionObserver(
    (entries) => {
      if (!mobileMq.matches) return;
      const entry = entries.at(-1);
      if (entry.intersectionRatio < visibleThreshold) onDrawerClosed();
      if (entry.intersectionRatio === 1) onDrawerOpened();
    },
    { root: drawer, threshold: [visibleThreshold, 1] }
  );
  observer.observe(sheet);

  if (!CSS.supports('animation-timeline: scroll()')) {
    scroller.addEventListener('scroll', () => {
      if (!mobileMq.matches || !sheet.offsetWidth) return;
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
      drawer.style.setProperty('--drawer-backdrop', ratio);
    });
  }

  drawerOpenBtn.addEventListener('click', openDrawer);
  drawerCloseBtn.addEventListener('click', closeDrawer);
  // Закрывать только по тапу на фон. composedPath() считается в момент клика, поэтому кнопка,
  // которую обработчик успел удалить из DOM при перерисовке списка, не считается «кликом мимо».
  drawer.addEventListener('click', (e) => {
    if (mobileMq.matches && !e.composedPath().includes(sheet)) closeDrawer();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (app.addPinMode) setAddPinMode(false);
    else if (mobileMq.matches && drawer.hasAttribute('aria-modal')) closeDrawer();
    else if (app.selected) app.closeCard();
  });

  mobileMq.addEventListener('change', (e) => syncDrawerMode(e.matches));
  syncDrawerMode(mobileMq.matches);

  return { openDrawer, closeDrawer, isMobile: () => mobileMq.matches };
}

// ===== Карта =====
function initMap() {
  const cfg = app.mapData.config;
  const last = store.settings.lastView;

  app.map = L.map('map', {
    center: last ? [last.lat, last.lng] : cfg.center,
    zoom: last ? last.zoom : cfg.zoom,
    minZoom: cfg.minZoom,
    maxZoom: cfg.maxZoom,
    zoomControl: false,
    attributionControl: false,
    maxBounds: cfg.maxBounds,
    maxBoundsViscosity: 0.75
  });
  L.control.zoom({ position: 'bottomleft' }).addTo(app.map);

  app.tileLayer = L.tileLayer(cfg.tiles[store.settings.tileStyle] || cfg.tiles.day, {
    minZoom: cfg.minZoom,
    maxZoom: cfg.maxZoom,
    // У mapgenie тайлы есть только до 16 уровня — дальше Leaflet растягивает их, а не грузит пустые
    maxNativeZoom: cfg.tilesMaxZoom || 16,
    noWrap: true,
    errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
  }).addTo(app.map);
  syncLayerButtons();

  app.layer = new SpriteMarkerLayer({
    atlasUrl: cfg.atlasUrl,
    isDone: (id) => app.progress.isEffectivelyDone(id),
    hasNote: () => false,
    onMarkerClick: (marker, cat, isCustom) => {
      if (!marker) return app.closeCard();
      app.selectMarker(marker, cat, isCustom, false);
    },
    onMarkerHover: (marker, cat, pt, done) => {
      if (!canHover.matches) return;
      if (!marker) {
        els.tooltip.hidden = true;
        return;
      }
      els.tooltip.innerHTML = `<div class="map-tooltip-cat">${escapeHtml(cat.name)}${done ? ' · ✓ выполнено' : ''}</div><div>${escapeHtml(marker[4])}</div>`;
      els.tooltip.style.left = `${pt.x}px`;
      els.tooltip.style.top = `${pt.y}px`;
      els.tooltip.hidden = false;
    },
    onMapClickAddPin: (latlng) => {
      app.pendingPin = latlng;
      setAddPinMode(false);
      openCustomPinDialog();
    }
  });
  app.layer.addTo(app.map);

  app.map.on('moveend', () => {
    const c = app.map.getCenter();
    store.setSetting('lastView', { lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5), zoom: app.map.getZoom() });
  });
}

function setTileStyle(style) {
  const cfg = app.mapData.config;
  store.setSetting('tileStyle', style);
  app.tileLayer.setUrl(cfg.tiles[style] || cfg.tiles.day);
  syncLayerButtons();
}

function syncLayerButtons() {
  const style = store.settings.tileStyle;
  els.layerBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.tiles === style));
  els.mapStage.classList.toggle('is-night', style === 'night');
}

function setAddPinMode(active) {
  app.addPinMode = active;
  els.btnAddPin.classList.toggle('is-active', active);
  els.btnAddPin.setAttribute('aria-pressed', String(active));
  els.addPinBanner.hidden = !active;
  if (app.layer) app.layer.setAddPinMode(active);
}

// Какие точки сейчас видны на карте
function getVisible() {
  const showDone = store.settings.showCompleted;
  const done = store.state.done;
  const isDone = (id) => app.progress.isEffectivelyDone(id);
  const f = app.focus;
  const out = [];
  for (const m of app.mapData.markers) {
    if (f) {
      if (!(f.markers?.has(m[0]) || f.categories?.has(m[1]))) continue;
    } else if (!app.activeCategories.has(m[1])) continue;
    if (!showDone && isDone(m[0])) continue;
    out.push(m);
  }
  const custom = store.state.custom.filter((c) => {
    if (!showDone && done[c.id]) return false;
    if (f) return f.itemId && c.itemId === f.itemId;
    return true;
  });
  return { markers: out, custom };
}

app.updateMap = function updateMap() {
  const { markers, custom } = getVisible();
  const done = store.state.done;
  const left = markers.filter((m) => !app.progress.isEffectivelyDone(m[0])).length + custom.filter((c) => !done[c.id]).length;
  els.visibleCount.textContent = fmtNum(markers.length + custom.length);
  els.leftCount.textContent = fmtNum(left);
  if (app.layer) {
    app.layer.setData({
      markers,
      customMarkers: custom,
      categories: app.mapData.categories,
      selectedId: app.selected?.marker[0] ?? null
    });
  }
};

// Показать на карте только набор точек (из чек-листа / трофеев)
app.focusOn = function focusOn({ label, categories = [], markers = [], itemId = null }) {
  app.focus = {
    label,
    categories: new Set(categories),
    markers: markers.length ? new Set(markers) : null,
    itemId
  };
  els.focusLabel.textContent = `Показано: ${label}`;
  els.focusBanner.hidden = false;
  app.updateMap();

  const pts = app.mapData.markers
    .filter((m) => app.focus.categories.has(m[1]) || app.focus.markers?.has(m[0]))
    .filter((m) => store.settings.showCompleted || !app.progress.isEffectivelyDone(m[0]))
    .map((m) => [m[2], m[3]]);
  store.state.custom.filter((c) => itemId && c.itemId === itemId).forEach((c) => pts.push([c.lat, c.lng]));
  if (pts.length === 1) app.map.flyTo(pts[0], Math.max(app.map.getZoom(), 14), { duration: 0.6 });
  else if (pts.length) app.map.flyToBounds(L.latLngBounds(pts).pad(0.15), { duration: 0.6, maxZoom: 14 });
  if (app.drawer.isMobile()) app.drawer.closeDrawer();
};

app.clearFocus = function clearFocus() {
  app.focus = null;
  els.focusBanner.hidden = true;
  app.updateMap();
};

// ===== Выбор точки =====
app.findMarker = function findMarker(id) {
  const c = store.state.custom.find((x) => x.id === id);
  if (c) return { marker: [c.id, '__custom__', c.lat, c.lng, c.name, '', ''], cat: CUSTOM_CAT, isCustom: true };
  const m = app.progress.markerById.get(id);
  if (!m) return null;
  return { marker: m, cat: app.mapData.categories[m[1]], isCustom: false };
};

app.selectMarker = function selectMarker(marker, cat, isCustom = false, flyTo = true) {
  // Если точка скрыта фильтром — включаем её категорию
  if (!isCustom && !app.focus && !app.activeCategories.has(marker[1])) {
    app.activeCategories.add(marker[1]);
    saveActiveCategories();
    syncCategoryButtons();
    app.updateMap();
  }
  app.selected = { marker, cat, isCustom };
  app.layer?.setSelected(marker[0]);
  if (flyTo && app.map) {
    app.map.flyTo([marker[2], marker[3]], Math.max(app.map.getZoom(), 14), { duration: 0.6 });
  }
  renderCard(app, els.card);
  els.card.hidden = false;
  history.replaceState(null, '', `#m=${marker[0]}`);
};

app.openMarkerById = function openMarkerById(id) {
  const found = app.findMarker(id);
  if (!found) return;
  app.selectMarker(found.marker, found.cat, found.isCustom, true);
  if (app.drawer.isMobile()) app.drawer.closeDrawer();
};

app.closeCard = function closeCard() {
  app.selected = null;
  els.card.hidden = true;
  app.layer?.setSelected(null);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
};

// ===== Тост с отменой =====
let toastTimer = null;
app.toast = function toast(text, undo, actionLabel = 'Отменить') {
  clearTimeout(toastTimer);
  els.toastText.textContent = text;
  els.toastAction.textContent = actionLabel;
  els.toastAction.hidden = !undo;
  els.toastAction.onclick = () => {
    undo?.();
    els.toast.hidden = true;
  };
  els.toast.hidden = false;
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, undo ? 6000 : 3000);
};

// Отметить/снять с тостом «Отменить»
// opts.soft — обновить списки на месте (галочки в списках), без полной перерисовки
app.setDone = function setDone(ids, value, label, opts) {
  const list = Array.isArray(ids) ? ids : [ids];
  if (!list.length) return;
  if (opts?.soft) app.softNext = true;
  const undo = store.setDone(list, value);
  const text = label || (value ? (list.length > 1 ? `Отмечено: ${list.length}` : 'Отмечено ✓') : list.length > 1 ? `Снято отметок: ${list.length}` : 'Отметка снята');
  app.toast(text, undo);
};

// ===== Свои метки =====
function openCustomPinDialog() {
  els.customPinName.value = '';
  els.customPinNote.value = '';
  fillItemSelect(els.customPinItem, '');
  els.customPinDialog.showModal();
  els.customPinName.focus();
}

app.fillItemSelect = fillItemSelect;
function fillItemSelect(select, value) {
  select.innerHTML = '';
  select.append(h('option', { value: '' }, '— не засчитывать —'));
  for (const sec of app.progressData.sections) {
    const og = h('optgroup', { label: sec.name });
    app.progressData.items
      .filter((it) => it.section === sec.id && !it.entries && !it.money)
      .forEach((it) => {
        const cur = app.progress.itemCount(it);
        og.append(h('option', { value: it.id }, `${it.gap ? 'ⓘ ' : ''}${it.name} (${fmtNum(cur)}/${fmtNum(it.target)})`));
      });
    if (og.children.length) select.append(og);
  }
  select.value = value || '';
}

// ===== Фильтры категорий =====
function saveActiveCategories() {
  store.setSetting('activeCategories', [...app.activeCategories]);
}

function applyCategoryList(ids) {
  app.activeCategories = new Set(ids);
  saveActiveCategories();
  if (app.focus) app.clearFocus();
  syncCategoryButtons();
  app.updateMap();
}

function allCategoryIds() {
  return Object.keys(app.mapData.categories);
}

function renderPresets() {
  els.presetsRow.innerHTML = '';
  const known = app.mapData.categories;
  PRESETS.forEach((preset) => {
    const cats = preset.categories.filter((id) => known[id]);
    if (!cats.length) return;
    els.presetsRow.append(h('button.preset-btn', { type: 'button', onclick: () => applyCategoryList(cats) }, preset.label));
  });
}

function renderCategoriesTree() {
  const { sections, groups, categories } = app.mapData;
  els.categoriesTree.innerHTML = '';
  sections.forEach((sec) => {
    const secGroups = groups.filter((g) => g.sectionId === sec.id);
    if (!secGroups.length) return;
    const block = h('div.section-block', null, h('h2.section-heading', null, sec.name));
    secGroups.forEach((group, idx) => {
      const details = h('details.group-details', { open: idx === 0 });
      const summary = h('summary', null,
        h('span.group-summary-title', null, group.name),
        h('span.group-summary-count', { dataset: { groupId: group.id } }, ''));
      const list = h('div.group-children');
      group.children.forEach((cid) => {
        const cat = categories[cid];
        if (!cat) return;
        const btn = h('button.cat-toggle', { type: 'button', dataset: { catId: cid }, title: cat.nameEn },
          spriteIcon(cat),
          h('span.cat-toggle-name', null, cat.name),
          h('span.cat-toggle-count', null, ''));
        btn.addEventListener('click', () => {
          if (app.focus) app.clearFocus();
          if (app.activeCategories.has(cid)) app.activeCategories.delete(cid);
          else app.activeCategories.add(cid);
          saveActiveCategories();
          syncCategoryButtons();
          app.updateMap();
        });
        list.append(btn);
      });
      details.append(summary, list);
      block.append(details);
    });
    els.categoriesTree.append(block);
  });
  syncCategoryButtons();
  updateCategoryCounts();
}

function syncCategoryButtons() {
  els.categoriesTree.querySelectorAll('.cat-toggle').forEach((btn) => {
    const on = app.activeCategories.has(btn.dataset.catId);
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

// Счётчики «выполнено/всего» у категорий и групп
function updateCategoryCounts() {
  const p = app.progress;
  els.categoriesTree.querySelectorAll('.cat-toggle').forEach((btn) => {
    const { done, total } = p.categoryStats(btn.dataset.catId);
    btn.querySelector('.cat-toggle-count').textContent = done ? `${done}/${total}` : String(total);
    btn.classList.toggle('is-complete', total > 0 && done === total);
  });
  app.mapData.groups.forEach((g) => {
    const el = els.categoriesTree.querySelector(`[data-group-id="${g.id}"]`);
    if (!el) return;
    let done = 0;
    let total = 0;
    g.children.forEach((c) => {
      const s = p.categoryStats(c);
      done += s.done;
      total += s.total;
    });
    el.textContent = done ? `${done}/${total}` : String(total);
  });
}

// ===== Поиск =====
function setupSearch() {
  let timer = null;
  const cats = app.mapData.categories;

  function run(q) {
    const query = q.trim().toLowerCase();
    els.searchClear.hidden = !query;
    els.searchResults.innerHTML = '';
    if (query.length < 2) {
      els.searchResults.hidden = true;
      return;
    }
    const notes = store.state.notes;
    const matches = [];
    store.state.custom.forEach((c) => {
      if (`${c.name} ${c.note || ''}`.toLowerCase().includes(query)) {
        matches.push({ m: [c.id, '__custom__', c.lat, c.lng, c.name], cat: CUSTOM_CAT, isCustom: true });
      }
    });
    for (const m of app.mapData.markers) {
      if (matches.length >= 50) break;
      const cat = cats[m[1]];
      const hay = `${m[4]} ${m[5]} ${cat.name} ${cat.nameEn} ${notes[m[0]] || ''}`.toLowerCase();
      if (hay.includes(query)) matches.push({ m, cat, isCustom: false });
    }
    if (!matches.length) {
      els.searchResults.append(h('div.search-item', null, h('span.search-item-cat', null, 'Ничего не найдено')));
    }
    matches.forEach(({ m, cat, isCustom }) => {
      const done = app.progress.isEffectivelyDone(m[0]);
      const btn = h('button.search-item', { type: 'button', class: `search-item${done ? ' is-done' : ''}` },
        isCustom ? h('span.custom-dot', null, '✎') : spriteIcon(cat),
        h('div.search-item-meta', null,
          h('div.search-item-name', null, `${done ? '✓ ' : ''}${m[4]}`),
          h('div.search-item-cat', null, cat.name)));
      btn.addEventListener('click', () => {
        if (app.focus) app.clearFocus();
        const found = app.findMarker(m[0]);
        app.selectMarker(found.marker, found.cat, found.isCustom, true);
        if (app.drawer.isMobile()) app.drawer.closeDrawer();
      });
      els.searchResults.append(btn);
    });
    els.searchResults.hidden = false;
  }

  els.searchInput.addEventListener('input', (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => run(e.target.value), 120);
  });
  els.searchClear.addEventListener('click', () => {
    els.searchInput.value = '';
    run('');
    els.searchInput.focus();
  });
}

// ===== Шапка: общий прогресс =====
function renderHeader() {
  const o = app.progress.overall();
  els.overallPct.textContent = `${o.official}%`;
  els.overallFill.style.setProperty('--progress-pct', `${Math.min(100, o.official)}%`);
  els.overallSub.textContent = `Пунктов ${o.completeItems}/${o.totalItems} · трофеев ${o.trophiesEarned}/${o.trophiesTotal}`;
  els.menuPct.textContent = `${o.official}%`;
}

// ===== Вкладки =====
function switchTab(tab) {
  store.setSetting('tab', tab);
  els.modeTabs.forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  Object.entries(els.panels).forEach(([key, panel]) => {
    panel.hidden = key !== tab;
    panel.classList.toggle('is-active', key === tab);
  });
  renderActivePanel();
}

function renderActivePanel() {
  const tab = store.settings.tab;
  const panel = els.panels[tab];
  if (!panel) return;
  const scroll = panel.scrollTop;
  if (tab === 'checklist') renderChecklist(app, panel);
  else if (tab === 'trophies') renderTrophies(app, panel);
  panel.scrollTop = scroll;
}

// Открыть пункт/трофей в меню (из карточки точки или из сноски)
app.reveal = function reveal(tab, id) {
  app.expanded.add(id);
  switchTab(tab);
  if (app.drawer.isMobile()) app.drawer.openDrawer();
  requestAnimationFrame(() => {
    const el = els.panels[tab].querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (el) {
      el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      el.classList.add('is-flash');
      setTimeout(() => el.classList.remove('is-flash'), 1400);
    }
  });
};

// Обновить прогресс в открытой вкладке, не пересоздавая списки: ничего не прыгает и не сортируется
function patchActivePanel() {
  const panel = els.panels[store.settings.tab];
  if (!panel) return;
  panel._patchSummary?.();
  panel.querySelectorAll('.ci, .tr').forEach((el) => el._patch?.());
}

app.rerender = function rerender() {
  renderActivePanel();
};

// Любое изменение прогресса → обновляем всё видимое
function onStoreChange() {
  renderHeader();
  updateCategoryCounts();
  app.updateMap();
  if (app.softNext) {
    app.softNext = false;
    patchActivePanel();
  } else {
    renderActivePanel();
  }
  if (app.selected) {
    // метку могли удалить
    if (app.selected.isCustom && !store.state.custom.find((c) => c.id === app.selected.marker[0])) app.closeCard();
    else renderCard(app, els.card);
  }
}

// ===== Старт =====
async function bootstrap() {
  app.drawer = setupResponsiveDrawer();
  $('app-version').textContent = `v${window.APP_VERSION || '?'}`;
  const prevVersion = store.settings.appVersion;
  if (window.APP_VERSION && prevVersion !== window.APP_VERSION) {
    store.setSetting('appVersion', window.APP_VERSION);
    if (prevVersion) setTimeout(() => app.toast(`Обновлено до v${window.APP_VERSION}`), 600);
  }

  const [mapData, progressData] = await Promise.all([
    fetch('data/map-data.json').then((r) => r.json()),
    fetch('data/progress-data.json').then((r) => r.json())
  ]);
  app.mapData = mapData;
  app.progressData = progressData;
  app.progress = new Progress(mapData, progressData, store);

  // Миграция v1.4: ручных счётчиков больше нет — пункт/трофей, где счётчик достиг цели, становится отмеченным
  const counters = store.state.counters;
  if (Object.keys(counters).length) {
    progressData.items.filter((it) => it.manualComplete).forEach((it) => {
      const c = Number(counters[it.id]) || 0;
      if (c && c + app.progress.itemCount(it) >= it.target) store.state.done[it.id] = store.state.done[it.id] || Date.now();
    });
    const trophyTargets = { 't.topFun': 14, 't.loneRider': 5, 't.strangers': 8, 't.supplyDemand': 16, 't.onTheSpot': 10, 't.treatYoSelf': 100000 };
    Object.entries(trophyTargets).forEach(([id, target]) => {
      if ((Number(counters[`trophy:${id}`]) || 0) >= target) store.state.trophiesManual[id] = store.state.trophiesManual[id] || Date.now();
    });
    store.state.counters = {};
    store.touch();
  }

  const saved = store.settings.activeCategories;
  // Сохранённый фильтр мог ссылаться на удалённые категории — оставляем только существующие
  const known = new Set(allCategoryIds());
  const restored = Array.isArray(saved) ? saved.filter((id) => known.has(id)) : [];
  app.activeCategories = new Set(restored.length ? restored : allCategoryIds());

  els.toggleShowCompleted.checked = store.settings.showCompleted;
  els.toggleShowCompleted.addEventListener('change', (e) => {
    store.setSetting('showCompleted', e.target.checked);
    app.updateMap();
    renderActivePanel();
  });

  renderPresets();
  renderCategoriesTree();
  renderHeader();
  initMap();
  app.updateMap();
  setupSearch();

  els.modeTabs.forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  switchTab(store.settings.tab || 'map');

  $('btn-show-all').addEventListener('click', () => applyCategoryList(allCategoryIds()));
  $('btn-hide-all').addEventListener('click', () => applyCategoryList([]));
  $('btn-focus-clear').addEventListener('click', () => app.clearFocus());
  $('btn-cancel-pin').addEventListener('click', () => setAddPinMode(false));
  els.btnAddPin.addEventListener('click', () => setAddPinMode(!app.addPinMode));
  els.btnResetView.addEventListener('click', () => app.map.flyTo([0.62, -0.66], 10, { duration: 0.7 }));
  els.layerBtns.forEach((b) => b.addEventListener('click', () => setTileStyle(b.dataset.tiles)));

  els.customPinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!app.pendingPin) return;
    const name = els.customPinName.value.trim();
    if (!name) return;
    const pin = {
      id: uid('c'),
      name,
      note: els.customPinNote.value.trim(),
      itemId: els.customPinItem.value || null,
      lat: Number(app.pendingPin.lat.toFixed(6)),
      lng: Number(app.pendingPin.lng.toFixed(6)),
      createdAt: new Date().toISOString()
    };
    app.pendingPin = null;
    store.addCustom(pin);
    els.customPinDialog.close();
    app.selectMarker([pin.id, '__custom__', pin.lat, pin.lng, pin.name, '', ''], CUSTOM_CAT, true, false);
  });

  setupGaps(app);
  setupBackup(app);
  setupPwa(app);

  store.subscribe((type, payload) => {
    if (type === 'error') {
      app.toast('Не удалось сохранить прогресс: хранилище переполнено или недоступно');
      return;
    }
    onStoreChange(type, payload);
  });
  if (store.loadError) app.toast('Сохранённые данные повреждены — сделана их копия, начат чистый прогресс');

  const hm = location.hash.match(/^#m=(.+)$/);
  if (hm) app.openMarkerById(decodeURIComponent(hm[1]));
}

bootstrap().catch((e) => {
  console.error(e);
  document.body.insertAdjacentHTML('beforeend', `<div class="fatal">Ошибка загрузки: ${escapeHtml(e.message)}</div>`);
});
