// Вкладка «Трофеи»: 55 трофеев PS5 с автопрогрессом от карты и чек-листа
import { h, fmtNum, fmtMoney, pct } from '../util.js';
import { entryRow } from './checklist.js';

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
  const earned = [...states.values()].filter((s) => s.earned).length;

  panel.innerHTML = '';
  const byGrade = GRADES.map((g) => {
    const list = progressData.trophies.filter((t) => t.grade === g.id);
    const e = list.filter((t) => states.get(t.id).earned).length;
    return h('span.grade-stat', { class: `grade-stat grade-${g.id}` }, h('span.grade-dot'), `${e}/${list.length}`);
  });
  panel.append(
    h('div.checklist-summary', null,
      h('div.checklist-big-pct', null, `${earned}/${progressData.trophies.length}`),
      h('div', null,
        h('div.checklist-sub', null, 'Трофеи PS5'),
        h('div.grade-stats', null, byGrade)))
  );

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
  const spoiler = t.hidden && store.settings.hideSpoilers && !st.earned;
  const numeric = st.target !== null && st.target > 1;
  const fmt = st.money ? fmtMoney : fmtNum;

  const details = h('details.tr', {
    class: `tr grade-${t.grade}${st.earned ? ' is-done' : ''}`,
    dataset: { id: t.id },
    open: app.expanded.has(t.id)
  });
  const nameEl = h('span.tr-name', { class: `tr-name${spoiler ? ' spoiler' : ''}` }, t.name);
  const descEl = h('span.tr-desc', { class: `tr-desc${spoiler ? ' spoiler' : ''}` }, t.desc);
  details.append(h('summary.tr-head', null,
    h('span.tr-cup', { 'aria-hidden': 'true' }, st.earned ? '✓' : '🏆'),
    h('div.tr-main', null,
      h('div.tr-title-row', null, nameEl, t.hidden ? h('span.tr-tag', null, 'скрытый') : null, t.gap ? h('span.gap-badge', { title: 'Не хватает данных' }, 'ⓘ') : null),
      descEl,
      numeric
        ? h('div.ci-progress', null,
          h('div.progress-track', null, h('div.progress-fill', { style: { '--progress-pct': `${pct(st.cur, st.target)}%` } })),
          h('span.ci-count', null, `${fmt(st.cur)} / ${fmt(st.target)}`))
        : null)
  ));

  const body = h('div.ci-body');
  details.append(body);
  const fill = () => {
    body.innerHTML = '';
    if (spoiler) {
      nameEl.classList.remove('spoiler');
      descEl.classList.remove('spoiler');
    }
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
        onclick: () => app.focusOn({ label: t.name, categories: targets.categories, markers: targets.markers, itemId: p.type === 'item' ? p.item : null })
      }, '🗺 Показать на карте'));
    }
    // Ручная отметка — всегда доступна (на случай, если трофей получен, а данные неполные)
    const cb = h('input', { type: 'checkbox', checked: st.manual });
    cb.addEventListener('change', () => store.setTrophyManual(t.id, cb.checked));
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
