// Вкладка «Трофеи»: 55 трофеев PS5 с автопрогрессом от карты и чек-листа
import { h, fmtNum, fmtMoney, pct } from '../util.js';
import { entryRow } from './checklist.js';

// Кубок, окрашенный целиком в цвет грейда (через currentColor), + зелёная галочка для полученных
const CUP_SVG = '<svg class="tr-cup-svg" viewBox="0 0 24 24"><path fill="currentColor" d="M6 2.5h12v1.8h3.2v3.1A4.3 4.3 0 0 1 17 11.7h-.3a5.6 5.6 0 0 1-3.5 3.2v2.6h3.3v4H7.5v-4h3.3v-2.6a5.6 5.6 0 0 1-3.5-3.2H7a4.3 4.3 0 0 1-4.2-4.3V4.3H6V2.5zm0 3.7H4.7v1.2a2.4 2.4 0 0 0 1.5 2.2A5.7 5.7 0 0 1 6 8.2v-2zm12 0v2c0 .6-.1 1.1-.2 1.4a2.4 2.4 0 0 0 1.5-2.2V6.2H18z"/><path fill="#fff" fill-opacity=".35" d="M8.2 4.3h2.2v4.8c0 1.2.4 2.2 1 3-1.9-.3-3.2-1.8-3.2-3.8v-4z"/></svg>';
const CHECK_BADGE = '<span class="tr-cup-check"><svg viewBox="0 0 12 12"><path d="M2.6 6.3l2.2 2.2 4.6-4.8" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';

const GRADES = [
  { id: 'platinum', label: 'Платина' },
  { id: 'gold', label: 'Золото' },
  { id: 'silver', label: 'Серебро' },
  { id: 'bronze', label: 'Бронза' }
];
const FILTERS = [
  { id: 'all', label: 'Все' },
  { id: 'todo', label: 'Не получены' },
  { id: 'map', label: 'С точками на карте' },
  { id: 'gap', label: 'ⓘ Нужна инфа' }
];

export function renderTrophies(app, panel) {
  const { store, progress, progressData } = app;
  const showDone = store.settings.showCompleted;
  const filter = store.settings.trophyFilter || 'all';

  const states = new Map(progressData.trophies.map((t) => [t.id, progress.trophyState(t)]));

  panel.innerHTML = '';
  const buildSummary = (st) => {
    const total = [...st.values()].filter((x) => x.earned).length;
    const byGrade = GRADES.map((g) => {
      const list = progressData.trophies.filter((t) => t.grade === g.id);
      const e = list.filter((t) => st.get(t.id).earned).length;
      return h('span.grade-stat', { class: `grade-stat grade-${g.id}` }, h('span.grade-dot'), `${e}/${list.length}`);
    });
    return h('div.checklist-summary', null,
      h('div.checklist-big-pct', null, `${total}/${progressData.trophies.length}`),
      h('div', null,
        h('div.checklist-sub', null, 'Трофеи PS5'),
        h('div.grade-stats', null, byGrade)));
  };
  let summaryEl = buildSummary(states);
  panel.append(summaryEl);
  panel._patchSummary = () => {
    const next = buildSummary(new Map(progressData.trophies.map((t) => [t.id, progress.trophyState(t)])));
    summaryEl.replaceWith(next);
    summaryEl = next;
  };

  const chips = h('div.presets-row.trophy-filters');
  FILTERS.forEach((f) => {
    chips.append(h('button.preset-btn', {
      type: 'button',
      class: `preset-btn${filter === f.id ? ' is-active' : ''}`,
      onclick: () => { store.setSetting('trophyFilter', f.id); app.rerender(); }
    }, f.label));
  });
  panel.append(chips);

  let hidden = 0;
  const list = h('div.trophy-list');
  // Полученные — в конец списка (порядок внутри групп сохраняется)
  const ordered = [...progressData.trophies].sort((a, b) => Number(states.get(a.id).earned) - Number(states.get(b.id).earned));
  for (const t of ordered) {
    const st = states.get(t.id);
    const targets = progress.trophyMapTargets(t);
    const onMap = targets.categories.length + targets.markers.length > 0;
    const keepOpen = app.expanded.has(t.id);
    if (!keepOpen) {
      if (!showDone && st.earned) { hidden++; continue; }
      if (filter === 'todo' && st.earned) continue;
      if (filter === 'map' && !onMap) continue;
      if (filter === 'gap' && !t.gap) continue;
    }
    list.append(renderTrophy(app, t, st, targets));
  }
  panel.append(list);
  if (hidden) panel.append(h('p.list-footnote', null, `Скрыто полученных трофеев: ${hidden}. Включите «Показывать выполненные» вверху, чтобы увидеть их.`));
}

function renderTrophy(app, t, st, targets) {
  const { store, progress } = app;
  const details = h('details.tr', {
    class: `tr grade-${t.grade}${st.earned ? ' is-done' : ''}`,
    dataset: { id: t.id },
    open: app.expanded.has(t.id)
  });
  let nameEl;
  let descEl;
  const buildHead = (state) => {
    const isSpoiler = t.hidden && store.settings.hideSpoilers && !state.earned && !details.open;
    const isNumeric = state.target !== null && state.target > 1;
    const f = state.money ? fmtMoney : fmtNum;
    nameEl = h('span.tr-name', { class: `tr-name${isSpoiler ? ' spoiler' : ''}` }, t.nameRu || t.name);
    descEl = h('span.tr-desc', { class: `tr-desc${isSpoiler ? ' spoiler' : ''}` }, t.desc);
    return h('summary.tr-head', null,
      h('span.tr-cup', { 'aria-hidden': 'true', html: CUP_SVG + (state.earned ? CHECK_BADGE : '') }),
      h('div.tr-main', null,
        h('div.tr-title-row', null, nameEl, t.hidden ? h('span.tr-tag', null, 'скрытый') : null, t.gap ? h('span.gap-badge', { title: 'Не хватает данных' }, 'ⓘ') : null),
        t.nameRu ? h('span.tr-name-en', { class: `tr-name-en${isSpoiler ? ' spoiler' : ''}` }, t.name) : null,
        descEl,
        isNumeric
          ? h('div.ci-progress', null,
            h('div.progress-track', null, h('div.progress-fill', { style: { '--progress-pct': `${pct(state.cur, state.target)}%` } })),
            h('span.ci-count', null, `${f(state.cur)} / ${f(state.target)}`))
          : null));
  };
  const head = buildHead(st);
  details.append(head);
  // Обновить иконку и прогресс на месте (без перерисовки и прыжка списка)
  details._patch = () => {
    const ns = progress.trophyState(t);
    // Меняем только содержимое <summary>: замена самого элемента заставляет Safari
    // прокручивать список к нажатой галочке
    head.replaceChildren(...buildHead(ns).childNodes);
    details.classList.toggle('is-done', ns.earned);
  };

  const body = h('div.ci-body');
  details.append(body);
  const fill = () => {
    body.innerHTML = '';
    details.querySelectorAll('.tr-head .spoiler').forEach((el) => el.classList.remove('spoiler'));
    if (t.tip) body.append(h('p.ci-note', null, t.tip));
    if (t.gap) body.append(h('p.ci-gap', null, h('strong', null, 'ⓘ Нужна информация: '), t.gap));

    const p = t.progress;
    if (p.type === 'item') {
      const it = progress.itemById.get(p.item);
      body.append(h('p.tr-auto', null, 'Считается автоматически из пункта ',
        h('button.link-chip', { type: 'button', onclick: () => app.reveal('checklist', it.id) }, it.name), '.'));
    } else if (p.type === 'entry') {
      const it = progress.entryOwner.get(p.entry);
      const e = it?.entries.find((x) => x.id === p.entry);
      if (e) body.append(h('p.tr-auto', null, 'Получается за миссию:'), entryRow(app, e));
    } else if (p.type === 'list') {
      const listEl = h('div.ci-list');
      p.entries.forEach((e) => listEl.append(entryRow(app, e)));
      body.append(listEl);
    } else if (p.type === 'eachCategory') {
      const listEl = h('div.ci-list');
      p.categories.forEach((c) => {
        const cat = app.mapData.categories[c];
        const s = progress.categoryStats(c);
        listEl.append(h('div.check-row', { class: `check-row${s.done ? ' is-done' : ''}` },
          h('span.ci-check', null, s.done ? '✓' : ''),
          h('span.check-row-text', { onclick: () => app.focusOn({ label: cat.name, categories: [c] }) },
            h('span.check-row-title', null, cat.name), h('span.check-row-meta', null, `ограблено точек: ${s.done}/${s.total}`))));
      });
      body.append(listEl);
    } else if (p.type === 'percent100') {
      body.append(h('p.tr-auto', null, `Готово пунктов 100%: ${st.cur} из ${st.target}.`));
    } else if (p.type === 'allTrophies') {
      body.append(h('p.tr-auto', null, `Получено остальных трофеев: ${st.cur} из ${st.target}.`));
    } else if (p.type === 'categories' || p.type === 'markers') {
      body.append(h('p.tr-auto', null, 'Считается автоматически по отмеченным точкам на карте.'));
    }

    const row = h('div.ci-actions');
    if (targets.categories.length || targets.markers.length) {
      row.append(h('button.check-jump-btn', {
        type: 'button',
        onclick: () => app.focusOn({ label: t.nameRu || t.name, categories: targets.categories, markers: targets.markers, itemId: p.type === 'item' ? p.item : null })
      }, '🗺 Показать на карте'));
    }
    // Ручная отметка — всегда доступна (на случай, если трофей получен, а данные неполные)
    const cb = h('input', { type: 'checkbox', checked: st.manual });
    cb.addEventListener('change', () => {
      app.softNext = true;
      store.setTrophyManual(t.id, cb.checked);
    });
    row.append(h('label.toggle-chip.toggle-chip--inline', null, cb,
      h('span', null, p.type === 'manual' ? 'Получен' : 'Получен (отметить вручную)')));
    body.append(row);
  };
  if (details.open) fill();
  details.addEventListener('toggle', () => {
    if (details.open) { app.expanded.add(t.id); fill(); }
    else { app.expanded.delete(t.id); body.innerHTML = ''; }
  });
  return details;
}
