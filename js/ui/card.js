// Карточка выбранной точки на карте
import { h, spriteIcon, fmtNum, debounce } from '../util.js';

const saveNote = debounce((store, id, text) => store.setNote(id, text), 400);

const GRADE_LABEL = { platinum: 'Платина', gold: 'Золото', silver: 'Серебро', bronze: 'Бронза' };

export function renderCard(app, root) {
  const { store, progress } = app;
  const { marker, cat, isCustom } = app.selected;
  const id = marker[0];
  const done = store.isDone(id);
  const custom = isCustom ? store.state.custom.find((c) => c.id === id) : null;
  if (isCustom && !custom) return;

  // Сохраняем фокус/набор в заметке при перерисовке
  const activeId = document.activeElement?.id;
  const activeVal = document.activeElement?.value;

  root.innerHTML = '';

  const icon = isCustom
    ? h('div.custom-pin-icon', { 'aria-hidden': 'true' }, '✎')
    : spriteIcon(cat, 38);
  if (!isCustom) icon.classList.add('marker-card-icon');

  root.append(
    h('div.marker-card-header', null,
      icon,
      h('div.marker-card-titles', null,
        h('div.marker-card-cat', null, cat.name),
        h('h2.marker-card-name', null, marker[4]),
        !isCustom && marker[5] && marker[5] !== marker[4] ? h('div.marker-card-en', null, marker[5]) : null),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Закрыть', onclick: () => app.closeCard() },
        h('span', { html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 6 6 18M6 6l12 12"/></svg>' })))
  );

  // Главная кнопка
  const doneBtn = h('button.btn-primary.btn-done', {
    type: 'button',
    class: `btn-primary btn-done${done ? ' is-found' : ''}`,
    onclick: () => app.setDone(id, !done)
  }, done ? '✓ Выполнено — снять отметку' : 'Отметить выполненным');
  root.append(h('div.marker-card-actions.marker-card-actions--main', null, doneBtn));
  if (done && !store.settings.showCompleted) {
    root.append(h('p.card-muted', null, 'Точка скрыта с карты, потому что выключено «Показывать выполненные».'));
  }

  // Подсказка по категории
  const hint = !isCustom ? app.hints[marker[1]] : '';
  if (hint) root.append(h('p.marker-card-hint', null, hint));

  // Во что засчитывается
  const links = h('div.card-links');
  if (!isCustom) {
    const { items, related, trophies } = progress.markerLinks(marker);
    items.forEach((it) => links.append(itemChip(app, it, true)));
    related.forEach((it) => links.append(itemChip(app, it, false)));
    trophies.forEach((t) => {
      const st = progress.trophyState(t);
      const hiddenName = t.hidden && store.settings.hideSpoilers && !st.earned;
      links.append(h('button.link-chip.link-chip--trophy', {
        type: 'button',
        class: `link-chip link-chip--trophy grade-${t.grade}${st.earned ? ' is-earned' : ''}`,
        onclick: () => app.reveal('trophies', t.id)
      }, `🏆 ${hiddenName ? 'Скрытый трофей' : t.name}${st.target > 1 ? ` · ${fmtNum(st.cur)}/${fmtNum(st.target)}` : ''}`));
    });
    if (!items.length && !related.length && !trophies.length) {
      links.append(h('span.card-muted', null, 'Не влияет на 100% и трофеи (утилита).'));
    }
  } else {
    const sel = h('select.select', { 'aria-label': 'Засчитывать в пункт' });
    app.fillItemSelect(sel, custom.itemId);
    sel.addEventListener('change', () => store.updateCustom(id, { itemId: sel.value || null }));
    links.append(h('label.field-label', null, h('span', null, 'Засчитывать в пункт 100%'), sel));
    const it = custom.itemId && progress.itemById.get(custom.itemId);
    if (it) links.append(itemChip(app, it, true));
  }
  root.append(h('div.card-section', null, h('div.card-section-title', null, 'Засчитывается в'), links));

  // Заметка
  const noteVal = isCustom ? custom.note || '' : store.state.notes[id] || '';
  const ta = h('textarea.note-input', { id: 'card-note', rows: 2, maxlength: 500, placeholder: 'Заметка к точке (видна только вам)…' });
  ta.value = activeId === 'card-note' ? activeVal : noteVal;
  ta.addEventListener('input', () => {
    if (isCustom) {
      custom.note = ta.value.trim();
      store.touch();
    } else saveNote(store, id, ta.value);
  });
  ta.addEventListener('blur', () => {
    if (!isCustom) saveNote.flush(store, id, ta.value);
    app.layer?.redraw();
  });
  root.append(h('div.card-section', null, h('div.card-section-title', null, 'Заметка'), ta));

  // Нижние действия
  const actions = h('div.marker-card-actions');
  actions.append(h('button.btn-secondary', {
    type: 'button',
    onclick: async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(location.href);
        btn.textContent = 'Скопировано!';
        setTimeout(() => { btn.textContent = 'Ссылка на точку'; }, 1500);
      } catch {
        prompt('Ссылка на точку:', location.href);
      }
    }
  }, 'Ссылка на точку'));
  if (isCustom) {
    actions.append(h('button.btn-secondary', {
      type: 'button',
      onclick: () => {
        const name = prompt('Название метки', custom.name);
        if (name && name.trim()) store.updateCustom(id, { name: name.trim() });
      }
    }, 'Переименовать'));
    actions.append(h('button.btn-danger', {
      type: 'button',
      onclick: () => {
        const undo = store.removeCustom(id);
        app.closeCard();
        app.toast('Метка удалена', undo);
      }
    }, 'Удалить метку'));
  }
  root.append(actions);
  root.append(h('div.marker-card-meta', null, `Координаты: ${marker[2].toFixed(4)}, ${marker[3].toFixed(4)}`));
}

function itemChip(app, it, counted) {
  const cur = app.progress.itemCount(it);
  const complete = cur >= it.target;
  return h('button.link-chip', {
    type: 'button',
    class: `link-chip${complete ? ' is-earned' : ''}${counted ? '' : ' is-related'}`,
    title: counted ? 'Точка засчитывается в этот пункт' : 'Связанная точка (не засчитывается автоматически)',
    onclick: () => app.reveal('checklist', it.id)
  }, `${counted ? '' : '↗ '}${it.name} · ${fmtNum(cur)}/${fmtNum(it.target)}`);
}

export { GRADE_LABEL };
