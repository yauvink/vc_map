export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function debounce(fn, ms) {
  let t = null;
  const wrapped = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  wrapped.flush = (...args) => {
    clearTimeout(t);
    fn(...args);
  };
  return wrapped;
}

// Мини-хелпер для создания DOM: h('div.cls', { onclick }, child1, 'text')
export function h(tag, props, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function spriteIcon(cat, size) {
  const el = h('span.sprite-icon', { 'aria-hidden': 'true' });
  if (cat?.icon) {
    el.style.setProperty('--sx', cat.icon.x);
    el.style.setProperty('--sy', cat.icon.y);
  }
  if (size) el.style.setProperty('--icon-size', `${size}px`);
  return el;
}

export const fmtNum = (n) => Number(n || 0).toLocaleString('ru-RU');
export const fmtMoney = (n) => `$${fmtNum(n)}`;
export const pct = (cur, target) => (target > 0 ? Math.min(100, (cur / target) * 100) : 0);
export const uid = (p = 'c') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
