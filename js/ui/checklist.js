// Вкладка «100%»: разделы → пункты с прогрессом, подпунктами, точками и кнопкой «Отметить пройденным»
import { h, spriteIcon, fmtNum, fmtMoney, pct } from '../util.js';

export function renderChecklist(app, panel) {
  const { store, progress, progressData } = app;
  const o = progress.overall();

  panel.innerHTML = '';
  const buildSummary = () => {
    const ov = progress.overall();
    return h('div.checklist-summary', null,
      h('div.checklist-big-pct', null, `${ov.official}%`),
      h('div', null,
        h('div.checklist-sub', null, `Выполнено пунктов: ${ov.completeItems} из ${ov.totalItems}`),
        h('div.checklist-hint', null, `Веса как в игре. С учётом частичного прогресса: ${ov.partial}%.`),
        h('div.checklist-hint', null, 'ⓘ — для пункта не хватает данных (координат или списка).')));
  };
  let summaryEl = buildSummary();
  panel.append(summaryEl);
  // Точечное обновление без перерисовки списка (см. app.patchActivePanel)
  panel._patchSummary = () => {
    const next = buildSummary();
    summaryEl.replaceWith(next);
    summaryEl = next;
    panel.querySelectorAll('.check-group-title[data-sec]').forEach((el) => {
      const sec = progressData.sections.find((x) => x.id === el.dataset.sec);
      const items = progressData.items.filter((it) => it.section === sec.id);
      el.textContent = `${sec.name} · ${sec.weight}% · ${items.filter((it) => progress.itemComplete(it)).length}/${items.length}`;
    });
  };

  // В каждом разделе пройденные пункты скрыты; кнопка внизу раздела показывает их.
  // Раскрытый пункт остаётся на месте, даже если его только что отметили.
  for (const sec of progressData.sections) {
    const items = progressData.items.filter((it) => it.section === sec.id);
    const doneItems = items.filter((it) => progress.itemComplete(it) && !app.expanded.has(it.id));
    const showSecDone = app.showDoneSections.has(sec.id);
    const visible = items.filter((it) => showSecDone || !doneItems.includes(it));
    const doneCount = items.filter((it) => progress.itemComplete(it)).length;
    panel.append(h('h3.check-group-title', { dataset: { sec: sec.id } }, `${sec.name} · ${sec.weight}% · ${doneCount}/${items.length}`));
    if (!visible.length) panel.append(h('p.list-footnote', null, 'Все пункты раздела пройдены 🎉'));
    visible.forEach((it) => panel.append(renderItem(app, it)));
    if (doneItems.length) {
      panel.append(h('button.show-done-btn', {
        type: 'button',
        onclick: () => {
          if (showSecDone) app.showDoneSections.delete(sec.id);
          else app.showDoneSections.add(sec.id);
          app.rerender();
        }
      }, showSecDone ? `Скрыть пройденные (${doneItems.length})` : `Показать пройденные (${doneItems.length})`));
    }
  }
}

function buildItemSummary(app, it) {
  const { progress } = app;
  const count = progress.itemCount(it);
  const complete = count >= it.target;
  const binary = it.manualComplete && !it.mapCategories?.length && !count;
  const goal = it.money ? fmtMoney(it.target) : `${fmtNum(it.target)}${it.total && it.total !== it.target ? ` из ${fmtNum(it.total)}` : ''}`;
  const countText = complete && it.manualComplete && !it.mapCategories?.length
    ? `Выполнено · ${goal}`
    : binary
      ? `Цель: ${goal}`
      : `${fmtNum(count)} / ${fmtNum(it.target)}${it.total && it.total !== it.target ? ` (из ${fmtNum(it.total)})` : ''}`;

  return h('summary.ci-head', null,
    h('div.ci-title-row', null,
      h('span.ci-check', { 'aria-hidden': 'true' }, complete ? '✓' : ''),
      h('span.ci-title', null, it.name),
      it.gap ? h('span.gap-badge', { title: 'Не хватает данных' }, 'ⓘ') : null,
      h('span.check-row-weight', null, `${it.weight}%`)),
    h('div.ci-progress', null,
      h('div.progress-track', null, h('div.progress-fill', { style: { '--progress-pct': `${pct(count, it.target)}%` } })),
      h('span.ci-count', null, countText))
  );
}

function renderItem(app, it) {
  const { progress } = app;
  const details = h('details.ci', {
    class: `ci${progress.itemComplete(it) ? ' is-done' : ''}`,
    dataset: { id: it.id },
    open: app.expanded.has(it.id)
  });
  const summary = buildItemSummary(app, it);
  details.append(summary);

  const body = h('div.ci-body');
  details.append(body);
  const fill = () => {
    body.innerHTML = '';
    fillItemBody(app, it, body);
  };
  if (details.open) fill();
  // Обновить заголовок, прогресс и кнопки пункта на месте, не трогая список точек
  details._patch = () => {
    // Только содержимое <summary> (замена элемента заставляет Safari прокручивать список)
    summary.replaceChildren(...buildItemSummary(app, it).childNodes);
    details.classList.toggle('is-done', progress.itemComplete(it));
    body._patch?.();
  };
  details.addEventListener('toggle', () => {
    if (details.open) {
      app.expanded.add(it.id);
      fill();
    } else {
      app.expanded.delete(it.id);
      body.innerHTML = '';
      // Свернули пройденный пункт — убрать его в «Показать пройденные»
      if (progress.itemComplete(it) && !app.showDoneSections.has(it.section)) app.rerender();
    }
  });
  return details;
}

function fillItemBody(app, it, body) {
  const { progress, store } = app;
  const showDone = store.settings.showCompleted;
  const b = progress.itemBreakdown(it);

  if (it.nameEn) body.append(h('div.ci-en', null, `В игре: ${it.nameEn}`));
  if (it.note) body.append(h('p.ci-note', null, it.note));
  if (it.gap) body.append(h('p.ci-gap', null, h('strong', null, 'ⓘ Нужна информация: '), it.gap));

  // Из чего сложился прогресс
  const parts = [];
  if (it.mapCategories?.length) parts.push(`точки на карте: ${fmtNum(b.markers)} из ${fmtNum(it.mapTotal)}`);
  if (it.entries?.length) parts.push(`отмечено: ${b.entries} из ${it.entries.length}`);
  if (b.custom) parts.push(`свои метки: ${b.custom}`);
  if (b.manualDone) parts.push('пункт отмечен пройденным');
  const breakdownEl = h('div.ci-breakdown', null, parts.join(' · '));
  breakdownEl.hidden = !(parts.length > 1 || b.manualDone);
  body.append(breakdownEl);

  // Пункт целиком: одна кнопка
  let doneBtn = null;
  const syncDoneBtn = () => {
    if (!doneBtn) return;
    const done = store.isDone(it.id);
    doneBtn.classList.toggle('is-found', done);
    doneBtn.textContent = done ? '✓ Пройдено — снять отметку' : 'Отметить пройденным';
  };
  if (it.manualComplete) {
    doneBtn = h('button.btn-primary.btn-done', {
      type: 'button',
      onclick: () => app.setDone(it.id, !store.isDone(it.id), undefined, { soft: true })
    });
    syncDoneBtn();
    body.append(doneBtn);
  }
  body._patch = () => {
    const nb = progress.itemBreakdown(it);
    const np = [];
    if (it.mapCategories?.length) np.push(`точки на карте: ${fmtNum(nb.markers)} из ${fmtNum(it.mapTotal)}`);
    if (it.entries?.length) np.push(`отмечено: ${nb.entries} из ${it.entries.length}`);
    if (nb.custom) np.push(`свои метки: ${nb.custom}`);
    if (nb.manualDone) np.push('пункт отмечен пройденным');
    breakdownEl.textContent = np.join(' · ');
    breakdownEl.hidden = !(np.length > 1 || nb.manualDone);
    syncDoneBtn();
  };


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
  const row = h('label.check-row', { class: `check-row${done ? ' is-done' : ''}` }, cb, h('span.check-row-text', null, title));
  // Строка остаётся на месте: меняем только её вид, список не перерисовывается
  cb.addEventListener('change', () => {
    row.classList.toggle('is-done', cb.checked);
    app.setDone(e.id, cb.checked, undefined, { soft: true });
  });
  return row;
}

function markerRow(app, m, isCustom = false) {
  const { store } = app;
  const done = store.isDone(m[0]);
  const cat = isCustom ? null : app.mapData.categories[m[1]];
  const cb = h('input', { type: 'checkbox', checked: done, 'aria-label': m[4] });
  const note = isCustom ? store.state.custom.find((c) => c.id === m[0])?.note : store.state.notes[m[0]];
  cb.addEventListener('change', () => {
    cb.closest('.check-row')?.classList.toggle('is-done', cb.checked);
    app.setDone(m[0], cb.checked, undefined, { soft: true });
  });
  return h('div.check-row', { class: `check-row check-row--marker${done ? ' is-done' : ''}` },
    cb,
    isCustom ? h('span.custom-dot', null, '✎') : spriteIcon(cat, 18),
    h('span.check-row-text', { onclick: () => app.openMarkerById(m[0]) },
      h('span.check-row-title', null, m[4]),
      note ? h('span.check-row-meta', null, note) : cat ? h('span.check-row-meta', null, cat.name) : null),
    h('button.check-jump-btn', { type: 'button', title: 'Показать на карте', onclick: () => app.openMarkerById(m[0]) }, '→'));
}
