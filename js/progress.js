// Вычисление прогресса: пункты 100%, трофеи, категории карты.
// Ничего не хранит — всё считается из store.state + справочников.

export class Progress {
  constructor(mapData, progressData, store) {
    this.map = mapData;
    this.data = progressData;
    this.store = store;

    this.itemById = new Map(progressData.items.map((i) => [i.id, i]));
    this.trophyById = new Map(progressData.trophies.map((t) => [t.id, t]));
    this.markerById = new Map(mapData.markers.map((m) => [m[0], m]));

    this.markersByCat = new Map();
    for (const m of mapData.markers) {
      if (!this.markersByCat.has(m[1])) this.markersByCat.set(m[1], []);
      this.markersByCat.get(m[1]).push(m);
    }

    // Категория → пункты, в которые засчитываются её точки
    this.itemsByCat = new Map();
    for (const it of progressData.items) {
      for (const c of it.mapCategories || []) {
        if (!this.itemsByCat.has(c)) this.itemsByCat.set(c, []);
        this.itemsByCat.get(c).push(it);
      }
    }
    // Пункт → трофеи, зависящие от него
    this.trophiesByItem = new Map();
    this.trophiesByCat = new Map();
    this.trophiesByMarker = new Map();
    const push = (map, k, v) => { if (!map.has(k)) map.set(k, []); if (!map.get(k).includes(v)) map.get(k).push(v); };
    for (const t of progressData.trophies) {
      const p = t.progress;
      if (p.type === 'item') push(this.trophiesByItem, p.item, t);
      (p.categories || []).forEach((c) => push(this.trophiesByCat, c, t));
      (t.relatedCategories || []).forEach((c) => push(this.trophiesByCat, c, t));
      (p.markers || []).concat(t.markers || []).forEach((m) => push(this.trophiesByMarker, m, t));
    }
    // Плоский список «подпунктов» с галочками (миссии, видеоигры, подпункты трофеев)
    this.entryOwner = new Map();
    progressData.items.forEach((it) => (it.entries || []).forEach((e) => this.entryOwner.set(e.id, it)));

    this._cache = null;
    this._auto = null;
    store.subscribe(() => { this._cache = null; this._auto = null; });
  }

  get s() {
    return this.store.state;
  }

  isDone(id) {
    return Boolean(this.s.done[id]);
  }

  // ===== Категории =====
  categoryStats(catId) {
    const list = this.markersByCat.get(catId) || [];
    let done = 0;
    for (const m of list) if (this.s.done[m[0]]) done++;
    return { done, total: list.length };
  }

  markersOfCategories(cats) {
    return (cats || []).flatMap((c) => this.markersByCat.get(c) || []);
  }

  // ===== Пункты чек-листа =====
  itemBreakdown(item) {
    const done = this.s.done;
    let markers = 0;
    for (const c of item.mapCategories || []) {
      for (const m of this.markersByCat.get(c) || []) if (done[m[0]]) markers++;
    }
    let entries = 0;
    for (const e of item.entries || []) if (done[e.id]) entries++;
    let custom = 0;
    for (const c of this.s.custom) if (c.itemId === item.id && done[c.id]) custom++;
    const base = markers + entries + custom;
    // «Отметить пройденным» засчитывает пункт целиком
    const manualDone = Boolean(item.manualComplete && done[item.id]);
    return { markers, entries, custom, manualDone, total: manualDone ? Math.max(base, item.target) : base };
  }

  itemCount(item) {
    return this.itemBreakdown(item).total;
  }

  itemComplete(item) {
    return this.itemCount(item) >= item.target;
  }

  // ===== Общий процент (веса как в игре / gtabase) =====
  overall() {
    if (this._cache) return this._cache;
    let official = 0;
    let partial = 0;
    let completeItems = 0;
    for (const it of this.data.items) {
      const ratio = Math.min(1, this.itemCount(it) / it.target);
      partial += it.weight * ratio;
      if (it.proportional) official += it.weight * ratio;
      else if (ratio >= 1) official += it.weight;
      if (ratio >= 1) completeItems++;
    }
    const trophies = this.data.trophies.map((t) => this.trophyState(t, true));
    const earned = trophies.filter((t) => t.earned).length;
    this._cache = {
      official: Math.round(official * 10) / 10,
      partial: Math.round(partial * 10) / 10,
      completeItems,
      totalItems: this.data.items.length,
      trophiesEarned: earned,
      trophiesTotal: this.data.trophies.length
    };
    return this._cache;
  }

  // ===== Трофеи =====
  // Возвращает { earned, auto, manual, cur, target, money }
  trophyState(t, skipPlatinum = false) {
    const p = t.progress;
    const manual = Boolean(this.s.trophiesManual[t.id]);
    let cur = null;
    let target = null;
    let money = false;
    switch (p.type) {
      case 'entry':
        cur = this.isDone(p.entry) ? 1 : 0; target = 1; break;
      case 'item': {
        const it = this.itemById.get(p.item);
        const need = p.target ?? it?.target ?? 1;
        // Пункт без точек на карте: прогресс «да/нет»
        if (it?.manualComplete && !it.mapCategories?.length) {
          if (need <= it.target) { cur = this.itemComplete(it) ? 1 : 0; target = 1; }
          break; // трофею нужно больше, чем пункту — отмечается вручную
        }
        cur = it ? this.itemCount(it) : 0; target = need;
        break;
      }
      case 'categories':
        cur = this.markersOfCategories(p.categories).filter((m) => this.isDone(m[0])).length;
        target = p.target; break;
      case 'eachCategory':
        cur = p.categories.filter((c) => this.categoryStats(c).done > 0).length;
        target = p.categories.length; break;
      case 'markers':
        cur = p.markers.filter((id) => this.isDone(id)).length; target = p.markers.length; break;
      case 'list':
        cur = p.entries.filter((e) => this.isDone(e.id)).length; target = p.entries.length; break;
      case 'percent100': {
        const items = this.data.items;
        cur = items.filter((it) => this.itemComplete(it)).length; target = items.length; break;
      }
      case 'allTrophies': {
        if (skipPlatinum) { cur = 0; target = 1; break; }
        const others = this.data.trophies.filter((x) => x.id !== t.id);
        cur = others.filter((x) => this.trophyState(x).earned).length; target = others.length; break;
      }
      default:
        break;
    }
    const auto = target !== null && p.type !== 'manual' && cur >= target;
    return { earned: auto || manual, auto, manual, cur, target, money };
  }

  // Точки, которые стоит показать на карте для трофея
  trophyMapTargets(t) {
    const p = t.progress;
    const cats = new Set([...(t.relatedCategories || []), ...(p.categories || [])]);
    if (p.type === 'item') {
      const it = this.itemById.get(p.item);
      (it?.mapCategories || []).forEach((c) => cats.add(c));
      (it?.relatedCategories || []).forEach((c) => cats.add(c));
    }
    const markers = new Set([...(t.markers || []), ...(p.markers || [])]);
    return { categories: [...cats], markers: [...markers] };
  }

  // Точка закрыта автоматически: все пункты 100% и трофеи, с которыми она связана, уже выполнены
  // (например, Pay 'n' Spray, когда закрыты «Сбыт транспорта» и «Всегда под рукой»).
  // На прогресс это не влияет — только на отображение точки.
  isAutoDone(markerId) {
    if (!this._auto) this._auto = { markers: new Map(), items: new Map(), trophies: new Map() };
    const c = this._auto;
    if (c.markers.has(markerId)) return c.markers.get(markerId);
    const m = this.markerById.get(markerId);
    let res = false;
    if (m) {
      const { items, related, trophies } = this.markerLinks(m);
      const itemDone = (it) => {
        if (!c.items.has(it.id)) c.items.set(it.id, this.itemComplete(it));
        return c.items.get(it.id);
      };
      const trophyDone = (t) => {
        if (!c.trophies.has(t.id)) c.trophies.set(t.id, this.trophyState(t).earned);
        return c.trophies.get(t.id);
      };
      const all = [...items, ...related];
      res = (all.length + trophies.length > 0) && all.every(itemDone) && trophies.every(trophyDone);
    }
    c.markers.set(markerId, res);
    return res;
  }

  // Выполнена вручную или закрыта автоматически
  isEffectivelyDone(id) {
    return Boolean(this.s.done[id]) || this.isAutoDone(id);
  }

  // Во что засчитывается точка (для карточки)
  markerLinks(marker) {
    const items = this.itemsByCat.get(marker[1]) || [];
    const trophies = new Set();
    items.forEach((it) => (this.trophiesByItem.get(it.id) || []).forEach((t) => trophies.add(t)));
    (this.trophiesByCat.get(marker[1]) || []).forEach((t) => trophies.add(t));
    (this.trophiesByMarker.get(marker[0]) || []).forEach((t) => trophies.add(t));
    const related = this.data.items.filter((it) => (it.relatedCategories || []).includes(marker[1]));
    return { items, related, trophies: [...trophies] };
  }
}
