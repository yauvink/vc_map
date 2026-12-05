// Вкладка «100%»: разделы → пункты с прогрессом, подпунктами, точками и счётчиками
import { h, spriteIcon, fmtNum, fmtMoney, pct } from '../util.js';

export function renderChecklist(app, panel) {
  const { store, progress, progressData } = app;
  const showDone = store.settings.showCompleted;
  const o = progress.overall();

  panel.innerHTML = '';
  panel.append(
    h('div.checklist-summary', null,
      h('div.checklist-big-pct', null, `${o.official}%`),
      h('div', null,
        h('div.checklist-sub', null, `Выполнено пунктов: ${o.completeItems} из ${o.totalItems}`),
        h('div.checklist-hint', null, `Веса как в игре. С учётом частичного прогресса: ${o.partial}%.`),
        h('div.checklist-hint', null, 'ⓘ — для пункта не хватает данных (координат или списка).')))
  );

  let hiddenCount = 0;
  for (const sec of progressData.sections) {
    const items = progressData.items.filter((it) => it.section === sec.id);
    const visible = items.filter((it) => showDone || !progress.itemComplete(it) || app.expanded.has(it.id));
    hiddenCount += items.length - visible.length;
    if (!visible.length) continue;
    panel.append(h('h3.check-group-title', null, `${sec.name} · ${sec.weight}%`));
    visible.forEach((it) => panel.append(renderItem(app, it)));
  }
  if (hiddenCount) {
    panel.append(h('p.list-footnote', null, `Скрыто выполненных пунктов: ${hiddenCount}. Включите «Показывать выполненные» вверху, чтобы увидеть их.`));
  }
}

function renderItem(app, it) {
  const { progress, store } = app;
  const count = progress.itemCount(it);
  const complete = count >= it.target;
  const money = Boolean(it.manualComplete);
  const fmt = money ? fmtMoney : fmtNum;
  const countText = it.manualComplete
    ? (complete ? `Выполнено · ${fmtMoney(it.target)}` : `Цель: ${fmtMoney(it.target)}`)
    : `${fmt(count)} / ${fmt(it.target)}${it.total && it.total !== it.target ? ` (из ${fmtNum(it.total)})` : ''}`;

  const details = h('details.ci', {
    class: `ci${complete ? ' is-done' : ''}`,
    dataset: { id: it.id },
    open: app.expanded.has(it.id)
  });
  const summary = h('summary.ci-head', null,
    h('div.ci-title-row', null,
      h('span.ci-check', { 'aria-hidden': 'true' }, complete ? '✓' : ''),
      h('span.ci-title', null, it.name),
      it.gap ? h('span.gap-badge', { title: 'Не хватает данных' }, 'ⓘ') : null,
      h('span.check-row-weight', null, `${it.weight}%`)),
    h('div.ci-progress', null,
      h('div.progress-track', null, h('div.progress-fill', { style: { '--progress-pct': `${pct(count, it.target)}%` } })),
      h('span.ci-count', null, countText))
  );
  details.append(summary);

  const body = h('div.ci-body');
  details.append(body);
  const fill = () => {
    body.innerHTML = '';
    fillItemBody(app, it, body);
  };
  if (details.open) fill();
  details.addEventListener('toggle', () => {
    if (details.open) {
      app.expanded.add(it.id);
      fill();
    } else {
      app.expanded.delete(it.id);
      body.innerHTML = '';
    }
  });
  return details;
}

function fillItemBody(app, it, body) {
  const { progress, store } = app;
  const showDone = store.settings.showCompleted;
  const b = progress.itemBreakdown(it);
  const money = false;

  if (it.nameEn) body.append(h('div.ci-en', null, `В игре: ${it.nameEn}`));
  if (it.note) body.append(h('p.ci-note', null, it.note));
  if (it.gap) body.append(h('p.ci-gap', null, h('strong', null, 'ⓘ Нужна информация: '), it.gap));

  // Из чего сложился прогресс
  const parts = [];
  if (it.mapCategories?.length) parts.push(`точки на карте: ${fmtNum(b.markers)} из ${fmtNum(it.mapTotal)}`);
  if (it.entries?.length) parts.push(`отмечено: ${b.entries} из ${it.entries.length}`);
  if (b.custom) parts.push(`свои метки: ${b.custom}`);
  if (it.counter) parts.push(`вручную: ${money ? fmtMoney(b.manual) : fmtNum(b.manual)}`);
  if (parts.length > 1) body.append(h('div.ci-breakdown', null, parts.join(' · ')));

  // Пункт целиком: одна кнопка
  if (it.manualComplete) {
    const done = store.isDone(it.id);
    body.append(h('button.btn-primary.btn-done', {
      type: 'button',
      class: `btn-primary btn-done${done ? ' is-found' : ''}`,
      onclick: () => app.setDone(it.id, !done)
    }, done ? '✓ Пройдено — снять отметку' : 'Отметить пройденным'));
  }

  // Ручной счётчик
  if (it.counter) body.append(counterControl(app, it.id, money, it.mapCategories?.length ? 'Найдено вне карты' : 'Счётчик'));

  // Кнопки карты
  const cats = it.mapCategories || [];
  const rel = it.relatedCategories || [];
  const hasCustom = store.state.custom.some((c) => c.itemId === it.id);
  if (cats.length || rel.length || hasCustom) {
    const row = h('div.ci-actions');
    if (cats.length || hasCustom) {
      row.append(h('button.check-jump-btn', {
        type: 'button',
        onclick: () => app.focusOn({ label: it.name, categories: cats, itemId: it.id })
      }, '🗺 Показать на карте'));
    }
    if (rel.length) {
      const names = rel.map((c) => app.mapData.categories[c]?.name).filter(Boolean).join(', ');
      row.append(h('button.check-jump-btn', {
        type: 'button',
        title: names,
        onclick: () => app.focusOn({ label: `${it.name}: ${names}`, categories: rel, itemId: it.id })
      }, `↗ Связанные точки (${names})`));
    }
    if (cats.length) {
      const all = progress.markersOfCategories(cats);
      const notDone = all.filter((m) => !store.isDone(m[0])).map((m) => m[0]);
      const doneIds = all.filter((m) => store.isDone(m[0])).map((m) => m[0]);
      if (notDone.length) {
        row.append(h('button.check-jump-btn', {
          type: 'button',
          onclick: () => {
            if (confirm(`Отметить выполненными все ${notDone.length} точек «${it.name}»?`)) app.setDone(notDone, true);
          }
        }, 'Отметить все'));
      }
      if (doneIds.length) {
        row.append(h('button.check-jump-btn', {
          type: 'button',
          onclick: () => {
            if (confirm(`Снять отметку со всех ${doneIds.length} точек «${it.name}»?`)) app.setDone(doneIds, false);
          }
        }, 'Снять все'));
      }
    }
    body.append(row);
  }

  // Подпункты (миссии и т.п.)
  if (it.entries?.length) {
    let group = null;
    const list = h('div.ci-list');
    let hidden = 0;
    for (const e of it.entries) {
      const done = store.isDone(e.id);
      if (!showDone && done) { hidden++; continue; }
      if (e.group && e.group !== group) {
        group = e.group;
        const inGroup = it.entries.filter((x) => x.group === group);
        const g = inGroup.filter((x) => store.isDone(x.id)).length;
        list.append(h('div.ci-subgroup', null, `${group} · ${g}/${inGroup.length}`));
      }
      list.append(entryRow(app, e));
    }
    body.append(list);
    if (hidden) body.append(h('p.list-footnote', null, `Скрыто выполненных: ${hidden}`));
  }

  // Точки на карте списком
  if (cats.length) {
    const markers = progress.markersOfCategories(cats)
      .slice()
      .sort((a, b2) => Number(store.isDone(a[0])) - Number(store.isDone(b2[0])) || a[4].localeCompare(b2[4]));
    const list = h('div.ci-list');
    let hidden = 0;
    for (const m of markers) {
      const done = store.isDone(m[0]);
      if (!showDone && done) { hidden++; continue; }
      list.append(markerRow(app, m));
    }
    body.append(h('div.ci-subgroup', null, `Точки на карте (${markers.length})`), list);
    if (hidden) body.append(h('p.list-footnote', null, `Скрыто выполненных точек: ${hidden}`));
  }

  // Свои метки, привязанные к пункту
  const customs = store.state.custom.filter((c) => c.itemId === it.id);
  if (customs.length) {
    const list = h('div.ci-list');
    customs.forEach((c) => {
      if (!showDone && store.isDone(c.id)) return;
      list.append(markerRow(app, [c.id, '__custom__', c.lat, c.lng, c.name, '', ''], true));
    });
    body.append(h('div.ci-subgroup', null, `Свои метки (${customs.length})`), list);
  }
}

export function entryRow(app, e) {
  const { store } = app;
  const done = store.isDone(e.id);
  const spoiler = e.spoiler && store.settings.hideSpoilers && !done;
  const title = h('span.check-row-title', { class: `check-row-title${spoiler ? ' spoiler' : ''}`, title: spoiler ? 'Нажмите, чтобы показать' : '' },
    e.num ? `${e.num}. ${e.name}` : e.name);
  if (spoiler) title.addEventListener('click', (ev) => { ev.preventDefault(); title.classList.remove('spoiler'); }, { once: true });
  const cb = h('input', { type: 'checkbox', checked: done, 'aria-label': e.name });
  cb.addEventListener('change', () => app.setDone(e.id, cb.checked));
  return h('label.check-row', { class: `check-row${done ? ' is-done' : ''}` }, cb, h('span.check-row-text', null, title));
}

function markerRow(app, m, isCustom = false) {
  const { store } = app;
  const done = store.isDone(m[0]);
  const cat = isCustom ? null : app.mapData.categories[m[1]];
  const cb = h('input', { type: 'checkbox', checked: done, 'aria-label': m[4] });
  cb.addEventListener('change', () => app.setDone(m[0], cb.checked));
  const note = isCustom ? store.state.custom.find((c) => c.id === m[0])?.note : store.state.notes[m[0]];
  return h('div.check-row', { class: `check-row check-row--marker${done ? ' is-done' : ''}` },
    cb,
    isCustom ? h('span.custom-dot', null, '✎') : spriteIcon(cat, 18),
    h('span.check-row-text', { onclick: () => app.openMarkerById(m[0]) },
      h('span.check-row-title', null, m[4]),
      note ? h('span.check-row-meta', null, note) : cat ? h('span.check-row-meta', null, cat.name) : null),
    h('button.check-jump-btn', { type: 'button', title: 'Показать на карте', onclick: () => app.openMarkerById(m[0]) }, '→'));
}

export function counterControl(app, key, money, label) {
  const { store } = app;
  const val = store.getCounter(key);
  const wrap = h('div.counter');
  wrap.append(h('span.counter-label', null, label));
  if (money) {
    const input = h('input.counter-input', { type: 'number', min: 0, step: 1000, inputmode: 'numeric', value: String(val) });
    input.addEventListener('change', () => store.setCounter(key, input.value));
    const add = (n) => h('button.counter-btn', { type: 'button', onclick: () => store.setCounter(key, store.getCounter(key) + n) }, `+${fmtNum(n)}`);
    wrap.append(h('span.counter-money', null, '$', input), add(10000), add(50000));
  } else {
    const minus = h('button.counter-btn', { type: 'button', 'aria-label': 'Минус', disabled: val <= 0, onclick: () => store.setCounter(key, store.getCounter(key) - 1) }, '−');
    const input = h('input.counter-input.counter-input--short', { type: 'number', min: 0, inputmode: 'numeric', value: String(val) });
    input.addEventListener('change', () => store.setCounter(key, input.value));
    const plus = h('button.counter-btn', { type: 'button', 'aria-label': 'Плюс', onclick: () => store.setCounter(key, store.getCounter(key) + 1) }, '+');
    wrap.append(minus, input, plus);
  }
  return wrap;
}
