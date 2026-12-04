// Диалоги: «Нужна информация», бэкап/настройки, установка PWA + service worker
import { h } from '../util.js';

const $ = (id) => document.getElementById(id);

// ===== Сноска «Нужна информация» =====
export function setupGaps(app) {
  const gaps = app.progressData.gaps;
  $('gaps-count').textContent = String(gaps.length);
  const dialog = $('gaps-dialog');
  const list = $('gaps-list');

  function render() {
    list.innerHTML = '';
    const groups = [
      { kind: 'item', title: 'Пункты 100%', tab: 'checklist' },
      { kind: 'trophy', title: 'Трофеи', tab: 'trophies' }
    ];
    groups.forEach((g) => {
      const rows = gaps.filter((x) => x.kind === g.kind);
      if (!rows.length) return;
      list.append(h('h3.check-group-title', null, `${g.title} (${rows.length})`));
      rows.forEach((gap) => {
        let name = gap.name;
        if (g.kind === 'trophy') {
          const t = app.progress.trophyById.get(gap.id);
          if (t?.hidden && app.store.settings.hideSpoilers && !app.progress.trophyState(t).earned) name = `${t.name} (скрытый)`;
        }
        list.append(h('button.gap-row', {
          type: 'button',
          onclick: () => { dialog.close(); app.reveal(g.tab, gap.id); }
        }, h('span.gap-row-name', null, `ⓘ ${name}`), h('span.gap-row-text', null, gap.text)));
      });
    });
  }

  $('btn-gaps').addEventListener('click', () => {
    render();
    dialog.showModal();
  });
}

// ===== Бэкап и настройки =====
export function setupBackup(app) {
  const { store } = app;
  const dialog = $('backup-dialog');
  const dot = $('backup-dot');

  function updateDot() {
    const last = store.settings.lastExportAt;
    const stale = !last || Date.now() - new Date(last).getTime() > 14 * 864e5;
    dot.hidden = !(stale && store.hasProgress());
  }
  updateDot();
  store.subscribe(updateDot);

  $('btn-backup').addEventListener('click', () => {
    const last = store.settings.lastExportAt;
    $('backup-last').textContent = last
      ? `Последний бэкап: ${new Date(last).toLocaleString('ru-RU', { day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' })}`
      : 'Бэкап ещё не сохранялся.';
    $('toggle-spoilers').checked = store.settings.hideSpoilers;
    dialog.showModal();
  });

  $('toggle-spoilers').addEventListener('change', (e) => {
    store.setSetting('hideSpoilers', e.target.checked);
    app.rerender();
  });

  $('btn-export').addEventListener('click', async () => {
    const json = store.exportJson();
    const name = `vcmap-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([json], name, { type: 'application/json' });
    updateDot();
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'VC Map — бэкап прогресса' });
        app.toast('Бэкап готов');
        return;
      }
    } catch (e) {
      if (e?.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(file);
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    app.toast('Бэкап сохранён');
  });

  $('import-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const replace = $('import-replace').checked;
    if (replace && !confirm('Заменить текущий прогресс данными из файла?')) return;
    try {
      store.importJson(await f.text(), replace ? 'replace' : 'merge');
      app.activeCategories = new Set(store.settings.activeCategories || app.activeCategories);
      dialog.close();
      app.toast(replace ? 'Прогресс загружен из бэкапа' : 'Бэкап объединён с текущим прогрессом');
    } catch (err) {
      alert(`Не удалось прочитать файл: ${err.message}`);
    }
  });

  $('btn-reset').addEventListener('click', () => {
    if (!confirm('Сбросить ВЕСЬ прогресс, свои метки и заметки? Сначала лучше сохранить бэкап.')) return;
    if (!confirm('Точно? Это действие нельзя отменить.')) return;
    store.reset();
    dialog.close();
    app.toast('Прогресс сброшен');
  });
}

// ===== PWA =====
export function setupPwa(app) {
  const btn = $('btn-install-pwa');
  let deferred = null;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (standalone) btn.hidden = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    btn.hidden = true;
  });
  btn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
    } else {
      $('pwa-dialog').showModal();
    }
  });

  if (!('serviceWorker' in navigator)) return;
  if (!window.isSecureContext) {
    console.info('Service worker недоступен: страница открыта не по HTTPS/localhost — офлайн-режим выключен.');
    return;
  }
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const offerUpdate = (worker) => {
      app.toast('Доступна новая версия приложения', () => worker.postMessage('skipWaiting'), 'Обновить');
    };
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
      });
    });
    // Проверять обновления при возвращении в приложение
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}
