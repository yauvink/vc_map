#!/usr/bin/env node
// Сборка данных приложения:
//   tools/source/ref-map-data.json   (снимок leonida-gilt)  ─┐
//   tools/source/progress.source.mjs (выжимка gtabase)     ─┴→ data/map-data.json + data/progress-data.json
// Запуск: node tools/build-data.mjs   (флаг --check — только проверка, без записи)

import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS, ITEMS, TROPHIES } from './source/progress.source.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_ONLY = process.argv.includes('--check');
const ref = JSON.parse(readFileSync(join(ROOT, 'tools/source/ref-map-data.json'), 'utf8'));

const errors = [];
const warn = [];
const cats = ref.categories;
const markersById = new Map(ref.markers.map((m) => [m[0], m]));
const countByCat = {};
for (const m of ref.markers) countByCat[m[1]] = (countByCat[m[1]] || 0) + 1;

// ---- 1. Какие категории участвуют в прогрессе ----
const progressCats = new Set();
const relatedCats = new Set();
const useCat = (id, where, set) => {
  if (!cats[id]) errors.push(`${where}: нет категории ${id}`);
  set.add(id);
};

const entryIds = new Set();
const itemIds = new Set(ITEMS.map((i) => i.id));
for (const it of ITEMS) {
  (it.mapCategories || []).forEach((c) => useCat(c, it.id, progressCats));
  (it.relatedCategories || []).forEach((c) => useCat(c, it.id, relatedCats));
  (it.entries || []).forEach((e) => {
    if (entryIds.has(e.id)) errors.push(`дубликат entry ${e.id}`);
    entryIds.add(e.id);
  });
  if (!SECTIONS.find((s) => s.id === it.section)) errors.push(`${it.id}: нет раздела ${it.section}`);
}
for (const t of TROPHIES) {
  const p = t.progress || {};
  (t.relatedCategories || []).forEach((c) => useCat(c, t.id, relatedCats));
  (p.categories || []).forEach((c) => useCat(c, t.id, progressCats));
  (t.markers || []).concat(p.markers || []).forEach((mid) => {
    const m = markersById.get(mid);
    if (!m) errors.push(`${t.id}: нет точки ${mid}`);
    else relatedCats.add(m[1]);
  });
  if (p.type === 'entry' && !entryIds.has(p.entry)) errors.push(`${t.id}: нет entry ${p.entry}`);
  if (p.type === 'item' && !itemIds.has(p.item)) errors.push(`${t.id}: нет пункта ${p.item}`);
  (p.entries || []).forEach((e) => entryIds.add(e.id));
}

// Вес разделов
const weightSum = ITEMS.reduce((a, i) => a + i.weight, 0);
if (weightSum !== 100) errors.push(`сумма весов пунктов = ${weightSum}, а должна быть 100`);
for (const s of SECTIONS) {
  const w = ITEMS.filter((i) => i.section === s.id).reduce((a, i) => a + i.weight, 0);
  if (w !== s.weight) errors.push(`раздел ${s.id}: вес пунктов ${w} ≠ ${s.weight}`);
}
const grades = TROPHIES.reduce((a, t) => ((a[t.grade] = (a[t.grade] || 0) + 1), a), {});
if (TROPHIES.length !== 55) errors.push(`трофеев ${TROPHIES.length}, ожидалось 55`);
if (grades.platinum !== 1 || grades.gold !== 2 || grades.silver !== 6 || grades.bronze !== 46) {
  errors.push(`распределение трофеев ${JSON.stringify(grades)} ≠ 1/2/6/46`);
}

// ---- 2. Карта: группы «прогресс» и «утилиты» ----
const tracked = new Set([...progressCats, ...relatedCats]);
const sections = [...ref.sections, { id: 'util', name: 'Утилиты (без прогресса)' }];
const groups = [];
for (const g of ref.groups) {
  const main = g.children.filter((c) => tracked.has(c));
  const util = g.children.filter((c) => !tracked.has(c));
  if (main.length) groups.push({ ...g, children: main });
  if (util.length) groups.push({ ...g, id: `u${g.id}`, sectionId: 'util', children: util });
}
const outCats = {};
for (const [id, c] of Object.entries(cats)) {
  outCats[id] = {
    id, groupId: c.groupId, name: c.name, nameEn: c.nameEn, icon: c.icon,
    count: countByCat[id] || 0,
    utility: !tracked.has(id),
    counted: progressCats.has(id)
  };
}

const mapData = {
  version: new Date().toISOString().slice(0, 10),
  config: {
    ...ref.config,
    center: [0.435, -0.655],
    zoom: 12,
    maxBounds: [[0.12, -1.18], [1.24, -0.2]]
  },
  sections,
  groups,
  categories: outCats,
  markers: ref.markers
};

// ---- 3. Прогресс ----
const gaps = [];
const items = ITEMS.map((it) => {
  const mapTotal = (it.mapCategories || []).reduce((a, c) => a + (countByCat[c] || 0), 0);
  const out = { ...it, mapTotal };
  if (it.gap) gaps.push({ kind: 'item', id: it.id, name: it.name, text: it.gap });
  if (mapTotal && !it.counter && mapTotal < it.target) {
    warn.push(`${it.id}: на карте ${mapTotal} < цели ${it.target}, а ручного счётчика нет`);
  }
  return out;
});
const trophies = TROPHIES.map((t) => {
  if (t.gap) gaps.push({ kind: 'trophy', id: t.id, name: t.name, text: t.gap });
  return { hidden: false, ...t };
});

const progressData = { version: mapData.version, sections: SECTIONS, items, trophies, gaps };

// ---- 4. Отчёт ----
console.log('Категорий: прогресс', progressCats.size, '· связанные', relatedCats.size, '· утилиты',
  Object.values(outCats).filter((c) => c.utility).length);
console.log('Точек всего:', ref.markers.length);
console.log('\nПункт чек-листа                         на карте / цель / всего');
for (const it of items) {
  const flag = it.gap ? '  ⚠ нужна инфа' : '';
  console.log(`  ${it.id.padEnd(22)} ${String(it.mapTotal || '-').padStart(5)} / ${String(it.target).padStart(6)} / ${String(it.total ?? '-').padStart(4)}${flag}`);
}
console.log(`\nТрофеев: ${trophies.length} ${JSON.stringify(grades)}; пробелов в данных: ${gaps.length}`);
warn.forEach((w) => console.log('WARN', w));
if (errors.length) {
  errors.forEach((e) => console.error('ERROR', e));
  process.exit(1);
}

if (!CHECK_ONLY) {
  writeFileSync(join(ROOT, 'data/map-data.json'), JSON.stringify(mapData));
  writeFileSync(join(ROOT, 'data/progress-data.json'), JSON.stringify(progressData, null, 1));
  copyFileSync(join(ROOT, 'tools/source/ref-category-hints.js'), join(ROOT, 'data/category-hints.js'));

  // Markdown-отчёт о пробелах для README
  const md = ['# Пробелы в данных', '', 'Сгенерировано `tools/build-data.mjs`. То же самое видно в приложении: меню → «Нужна информация».', ''];
  md.push('## Пункты 100%', '');
  gaps.filter((g) => g.kind === 'item').forEach((g) => md.push(`- **${g.name}** — ${g.text}`));
  md.push('', '## Трофеи', '');
  gaps.filter((g) => g.kind === 'trophy').forEach((g) => md.push(`- **${g.name}** — ${g.text}`));
  writeFileSync(join(ROOT, 'DATA_GAPS.md'), md.join('\n') + '\n');
  console.log('\nЗаписано: data/map-data.json, data/progress-data.json, data/category-hints.js, DATA_GAPS.md');
}
