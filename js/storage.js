// Локальное хранилище прогресса (localStorage), версионированное, с экспортом/импортом JSON.
// Формат:
// {
//   schema: 1, updatedAt,
//   done:     { [markerId | entryId | customId]: timestamp }  — выполнено (= скрыто, если «показывать выполненные» выкл.)
//   counters: { [itemId | 'trophy:'+trophyId]: number }       — ручные счётчики
//   trophiesManual: { [trophyId]: timestamp }                 — трофей отмечен вручную
//   custom:   [{ id, name, note, lat, lng, itemId, createdAt }] — свои метки
//   notes:    { [markerId]: string }                          — заметки к точкам
//   settings: { activeCategories, showCompleted, tileStyle, lastView, tab, hideSpoilers, trophyFilter, lastExportAt }
// }

import { debounce } from './util.js';

export const STORAGE_KEY = 'vcmap.state.v1';
const SCHEMA = 1;

function defaults() {
  return {
    schema: SCHEMA,
    updatedAt: null,
    done: {},
    counters: {},
    trophiesManual: {},
    custom: [],
    notes: {},
    settings: {
      activeCategories: null,
      showCompleted: true,
      tileStyle: 'day',
      lastView: null,
      tab: 'map',
      hideSpoilers: false,
      trophyFilter: 'all',
      lastExportAt: null
    }
  };
}

function normalize(raw) {
  const base = defaults();
  if (!raw || typeof raw !== 'object') return base;
  // Миграции по raw.schema — когда появится schema 2, добавить шаги здесь.
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  return {
    schema: SCHEMA,
    updatedAt: raw.updatedAt || null,
    done: obj(raw.done),
    counters: obj(raw.counters),
    trophiesManual: obj(raw.trophiesManual),
    custom: Array.isArray(raw.custom) ? raw.custom.filter((c) => c && c.id && Number.isFinite(c.lat)) : [],
    notes: obj(raw.notes),
    settings: { ...base.settings, ...obj(raw.settings) }
  };
}

class Store {
  constructor() {
    this.listeners = new Set();
    this.loadError = null;
    this.state = this._load();
    this._persist = debounce(() => this._write(), 250);
    window.addEventListener('pagehide', () => this._persist.flush());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this._persist.flush();
    });
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : defaults();
    } catch (e) {
      // Не затираем повреждённые данные: сохраняем копию рядом
      this.loadError = e;
      try {
        const broken = localStorage.getItem(STORAGE_KEY);
        if (broken) localStorage.setItem(`${STORAGE_KEY}.broken.${Date.now()}`, broken);
      } catch { /* ignore */ }
      return defaults();
    }
  }

  _write() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      this.emit('error', e);
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(type, payload) {
    this.listeners.forEach((fn) => fn(type, payload));
  }

  // Любое изменение прогресса проходит через commit
  commit(type = 'change', payload) {
    this.state.updatedAt = new Date().toISOString();
    this._persist();
    this.emit(type, payload);
  }

  // Настройки (без события «прогресс изменился»)
  setSetting(key, value) {
    this.state.settings[key] = value;
    this._persist();
  }

  // Сохранить без события (для правок, которые не меняют прогресс)
  touch() {
    this._persist();
  }

  get settings() {
    return this.state.settings;
  }

  isDone(id) {
    return Boolean(this.state.done[id]);
  }

  // Отметить/снять несколько id сразу. Возвращает функцию отмены.
  setDone(ids, value) {
    const list = Array.isArray(ids) ? ids : [ids];
    const prev = {};
    list.forEach((id) => {
      prev[id] = this.state.done[id];
      if (value) this.state.done[id] = this.state.done[id] || Date.now();
      else delete this.state.done[id];
    });
    this.commit('done', list);
    return () => {
      Object.entries(prev).forEach(([id, v]) => {
        if (v) this.state.done[id] = v;
        else delete this.state.done[id];
      });
      this.commit('done', list);
    };
  }

  toggleDone(id) {
    return this.setDone(id, !this.isDone(id));
  }

  getCounter(key) {
    return Number(this.state.counters[key]) || 0;
  }

  setCounter(key, value) {
    const v = Math.max(0, Math.round(Number(value) || 0));
    if (v) this.state.counters[key] = v;
    else delete this.state.counters[key];
    this.commit('counter', key);
  }

  setTrophyManual(id, value) {
    if (value) this.state.trophiesManual[id] = Date.now();
    else delete this.state.trophiesManual[id];
    this.commit('trophy', id);
  }

  setNote(id, text) {
    const t = String(text || '').trim();
    if (t) this.state.notes[id] = t;
    else delete this.state.notes[id];
    this._persist();
  }

  addCustom(pin) {
    this.state.custom.push(pin);
    this.commit('custom', pin.id);
  }

  updateCustom(id, patch) {
    const pin = this.state.custom.find((c) => c.id === id);
    if (!pin) return;
    Object.assign(pin, patch);
    this.commit('custom', id);
  }

  removeCustom(id) {
    const idx = this.state.custom.findIndex((c) => c.id === id);
    if (idx < 0) return null;
    const [pin] = this.state.custom.splice(idx, 1);
    const wasDone = this.state.done[id];
    delete this.state.done[id];
    this.commit('custom', id);
    return () => {
      this.state.custom.splice(idx, 0, pin);
      if (wasDone) this.state.done[id] = wasDone;
      this.commit('custom', id);
    };
  }

  // ===== Бэкап =====
  exportJson() {
    this._persist.flush();
    this.state.settings.lastExportAt = new Date().toISOString();
    this._write();
    return JSON.stringify({ app: 'vc-map', exportedAt: new Date().toISOString(), data: this.state }, null, 1);
  }

  importJson(text, mode = 'merge') {
    const parsed = JSON.parse(text);
    const incoming = normalize(parsed?.data ?? parsed);
    if (mode === 'replace') {
      incoming.settings = { ...incoming.settings, lastExportAt: this.state.settings.lastExportAt };
      this.state = incoming;
    } else {
      const s = this.state;
      Object.entries(incoming.done).forEach(([k, v]) => { s.done[k] = s.done[k] || v; });
      Object.entries(incoming.counters).forEach(([k, v]) => { s.counters[k] = Math.max(s.counters[k] || 0, v); });
      Object.entries(incoming.trophiesManual).forEach(([k, v]) => { s.trophiesManual[k] = s.trophiesManual[k] || v; });
      Object.entries(incoming.notes).forEach(([k, v]) => { if (!s.notes[k]) s.notes[k] = v; });
      const ids = new Set(s.custom.map((c) => c.id));
      incoming.custom.forEach((c) => { if (!ids.has(c.id)) s.custom.push(c); });
    }
    this.commit('import');
  }

  reset() {
    const keepSettings = { ...this.state.settings };
    this.state = defaults();
    this.state.settings = { ...this.state.settings, tileStyle: keepSettings.tileStyle, lastView: keepSettings.lastView };
    this.commit('import');
  }

  hasProgress() {
    const s = this.state;
    return Object.keys(s.done).length + Object.keys(s.counters).length + Object.keys(s.trophiesManual).length + s.custom.length > 0;
  }
}

export const store = new Store();

// Просим браузер не вытеснять хранилище (iOS/Safari особенно)
if (navigator.storage?.persist) {
  navigator.storage.persisted?.().then((p) => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {});
}
