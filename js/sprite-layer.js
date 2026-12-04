// Высокопроизводительный Canvas-слой для Leaflet с нативной синхронизацией зума (zoomanim)
// Иконки намертво привязаны к координатам карты при любом зуме и перетаскивании
// (из leonida-gilt.vercel.app; добавлены состояния «выполнено» — серые иконки — и бейдж заметки)

export class SpriteMarkerLayer extends L.Layer {
  constructor(options = {}) {
    super(options);
    this.atlasImg = new Image();
    this.atlasLoaded = false;
    this.markers = [];
    this.customMarkers = [];
    this.categories = {};
    this.isDone = options.isDone || (() => false);
    this.hasNote = options.hasNote || (() => false);
    this.greyAtlas = null;
    this.selectedId = null;
    this.hoveredId = null;
    this.addPinMode = false;
    this.onMarkerClick = options.onMarkerClick || (() => {});
    this.onMarkerHover = options.onMarkerHover || (() => {});
    this.onMapClickAddPin = options.onMapClickAddPin || (() => {});

    this._padding = 0.25;
    this._drawnItems = [];
    this._raf = null;
    this._zoom = 12;
    this._center = null;
    this._topLeft = null;

    this.atlasImg.onload = () => {
      this.atlasLoaded = true;
      this.greyAtlas = this._makeGreyAtlas(this.atlasImg);
      this.redraw();
    };
    this.atlasImg.src = options.atlasUrl || 'assets/atlas.png';
  }

  onAdd(map) {
    this._map = map;
    this._canvas = L.DomUtil.create('canvas', 'leonida-sprite-canvas leaflet-zoom-animated');
    this._canvas.style.pointerEvents = 'none';
    this._ctx = this._canvas.getContext('2d');

    map.getPanes().overlayPane.appendChild(this._canvas);

    this._onAnimZoom = (e) => this._updateTransform(e.center, e.zoom);
    this._onZoom = () => this._updateTransform(map.getCenter(), map.getZoom());
    this._onReset = () => this._resetAndRender();
    this._onMouseMove = (e) => this._handlePointerMove(e);
    this._onClick = (e) => this._handleClick(e);

    map.on('zoomanim', this._onAnimZoom);
    map.on('zoom', this._onZoom);
    map.on('moveend zoomend viewreset resize', this._onReset);
    map.on('mousemove', this._onMouseMove);
    map.on('click', this._onClick);

    this._resetAndRender();
  }

  onRemove(map) {
    if (this._raf) cancelAnimationFrame(this._raf);
    map.off('zoomanim', this._onAnimZoom);
    map.off('zoom', this._onZoom);
    map.off('moveend zoomend viewreset resize', this._onReset);
    map.off('mousemove', this._onMouseMove);
    map.off('click', this._onClick);
    if (this._canvas && this._canvas.parentNode) {
      this._canvas.parentNode.removeChild(this._canvas);
    }
    this._map = null;
  }

  setData({ markers, customMarkers, categories, selectedId }) {
    if (markers !== undefined) this.markers = markers;
    if (customMarkers !== undefined) this.customMarkers = customMarkers;
    if (categories !== undefined) this.categories = categories;
    if (selectedId !== undefined) this.selectedId = selectedId;
    this.redraw();
  }

  // Серая полупрозрачная копия атласа — попиксельно (ctx.filter нет в старом Safari)
  _makeGreyAtlas(img) {
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const data = g.getImageData(0, 0, c.width, c.height);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const l = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        const v = 70 + l * 0.45;
        px[i] = v; px[i + 1] = v; px[i + 2] = v + 6;
        px[i + 3] = px[i + 3] * 0.78;
      }
      g.putImageData(data, 0, 0);
      return c;
    } catch {
      return null;
    }
  }

  setAddPinMode(active) {
    this.addPinMode = active;
    if (this._map) {
      this._map.getContainer().style.cursor = active ? 'crosshair' : '';
    }
  }

  setSelected(id) {
    if (this.selectedId !== id) {
      this.selectedId = id;
      this.redraw();
    }
  }

  redraw() {
    if (!this._map || this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = null;
      this._resetAndRender();
    });
  }

  _updateTransform(center, zoom) {
    if (!this._map || !this._canvas || !this._center) return;
    const scale = this._map.getZoomScale(zoom, this._zoom);
    const viewHalf = this._map.getSize().multiplyBy(0.5 + this._padding);
    const currentCenterPoint = this._map.project(this._center, zoom);
    const topLeftOffset = viewHalf
      .multiplyBy(-scale)
      .add(currentCenterPoint)
      .subtract(this._map._getNewPixelOrigin(center, zoom));

    L.DomUtil.setTransform(this._canvas, topLeftOffset, scale);
  }

  _getIconSize(zoom) {
    if (zoom <= 9) return 22;
    if (zoom <= 11) return 26;
    if (zoom <= 13) return 30;
    return 34;
  }

  _resetAndRender() {
    if (!this._map || !this._canvas) return;
    const map = this._map;
    const size = map.getSize();
    const padPx = size.multiplyBy(this._padding);
    const topLeft = map.containerPointToLayerPoint(padPx.multiplyBy(-1)).round();
    const canvasW = Math.round(size.x * (1 + this._padding * 2));
    const canvasH = Math.round(size.y * (1 + this._padding * 2));

    this._center = map.getCenter();
    this._zoom = map.getZoom();
    this._topLeft = topLeft;

    L.DomUtil.setPosition(this._canvas, topLeft);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(canvasW * dpr);
    const targetH = Math.round(canvasH * dpr);
    if (this._canvas.width !== targetW || this._canvas.height !== targetH) {
      this._canvas.width = targetW;
      this._canvas.height = targetH;
      this._canvas.style.width = `${canvasW}px`;
      this._canvas.style.height = `${canvasH}px`;
    }

    const ctx = this._ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasW, canvasH);

    if (!this.atlasLoaded) {
      this._drawnItems = [];
      return;
    }

    const baseSize = this._getIconSize(this._zoom);
    const half = baseSize / 2;
    const margin = baseSize + 10;
    const doneItems = [];
    const normalItems = [];

    let selectedItem = null;
    let hoveredItem = null;

    // 1. Официальные маркеры Леониды
    for (let i = 0; i < this.markers.length; i++) {
      const m = this.markers[i];
      const lp = map.latLngToLayerPoint([m[2], m[3]]);
      const x = lp.x - topLeft.x;
      const y = lp.y - topLeft.y;
      if (x < -margin || y < -margin || x > canvasW + margin || y > canvasH + margin) continue;

      const cat = this.categories[m[1]];
      if (!cat || !cat.icon) continue;

      const done = this.isDone(m[0]);
      const item = { m, cat, isCustom: false, x, y, lpX: lp.x, lpY: lp.y, half, done, note: this.hasNote(m[0]) };
      (done ? doneItems : normalItems).push(item);
    }

    // 2. Пользовательские метки
    for (let i = 0; i < this.customMarkers.length; i++) {
      const cm = this.customMarkers[i];
      const lp = map.latLngToLayerPoint([cm.lat, cm.lng]);
      const x = lp.x - topLeft.x;
      const y = lp.y - topLeft.y;
      if (x < -margin || y < -margin || x > canvasW + margin || y > canvasH + margin) continue;

      const syntheticMarker = [cm.id, '__custom__', cm.lat, cm.lng, cm.name, '', ''];
      const syntheticCat = { id: '__custom__', name: 'Своя метка', icon: null };
      const done = this.isDone(cm.id);
      const item = { m: syntheticMarker, cat: syntheticCat, isCustom: true, x, y, lpX: lp.x, lpY: lp.y, half, done, note: Boolean(cm.note) };
      (done ? doneItems : normalItems).push(item);
    }

    // Выполненные (серые) рисуем снизу, невыполненные — поверх
    const drawn = doneItems.concat(normalItems);
    for (const item of drawn) {
      const id = item.m[0];
      if (id === this.selectedId) { selectedItem = item; continue; }
      if (id === this.hoveredId) { hoveredItem = item; continue; }
      this._drawItem(ctx, item, item.done ? baseSize * 0.86 : baseSize, false, false);
    }

    if (hoveredItem) this._drawItem(ctx, hoveredItem, baseSize * 1.14, true, false);
    if (selectedItem) this._drawItem(ctx, selectedItem, baseSize * 1.24, false, true);

    this._drawnItems = drawn;
  }

  _drawItem(ctx, item, drawSize, isHovered, isSelected) {
    const { cat, isCustom, x, y, done, note } = item;
    const half = drawSize / 2;

    ctx.save();

    if (isSelected) {
      ctx.beginPath();
      ctx.arc(x, y, half + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 79, 139, 0.35)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ff4f8b';
      ctx.stroke();
    } else if (isHovered) {
      ctx.beginPath();
      ctx.arc(x, y, half + 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 212, 255, 0.28)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#00d4ff';
      ctx.stroke();
    }

    if (isCustom) {
      const r = half * 0.82;
      ctx.beginPath();
      ctx.roundRect(x - r, y - r, r * 2, r * 2, 7);
      ctx.fillStyle = done ? 'rgba(100, 116, 139, 0.7)' : '#ff4f8b';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(x - r * 0.52, y - r * 0.42, r * 1.04, r * 0.72, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 2, y + r * 0.28);
      ctx.lineTo(x - 5, y + r * 0.56);
      ctx.lineTo(x + 3, y + r * 0.28);
      ctx.fill();
    } else {
      const { x: sx, y: sy, w: sw, h: sh } = cat.icon;
      const src = done && this.greyAtlas ? this.greyAtlas : this.atlasImg;
      if (done && !this.greyAtlas) ctx.globalAlpha = 0.4;
      ctx.drawImage(src, sx, sy, sw, sh, x - half, y - half, drawSize, drawSize);
      ctx.globalAlpha = 1;
    }

    // Галочка на выполненных
    if (done) {
      const cx = x + half * 0.62;
      const cy = y - half * 0.62;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 2.8, cy + 0.2);
      ctx.lineTo(cx - 0.8, cy + 2.2);
      ctx.lineTo(cx + 3, cy - 2);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Бейдж заметки
    if (note) {
      const cx = x + half * 0.6;
      const cy = y + half * 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#00d4ff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
    }

    ctx.restore();
  }

  _hitTest(layerPoint) {
    for (let i = this._drawnItems.length - 1; i >= 0; i--) {
      const item = this._drawnItems[i];
      const dx = layerPoint.x - item.lpX;
      const dy = layerPoint.y - item.lpY;
      const r = item.half + 2;
      if (dx * dx + dy * dy <= r * r) {
        return item;
      }
    }
    return null;
  }

  _handlePointerMove(e) {
    if (this.addPinMode) {
      this.onMarkerHover(null, null, e.containerPoint);
      return;
    }
    const hit = this._hitTest(e.layerPoint);
    const nextId = hit ? hit.m[0] : null;
    if (nextId !== this.hoveredId) {
      this.hoveredId = nextId;
      this._map.getContainer().style.cursor = hit ? 'pointer' : '';
      this.redraw();
      this.onMarkerHover(hit ? hit.m : null, hit ? hit.cat : null, e.containerPoint, hit ? hit.done : false);
    } else if (hit) {
      this.onMarkerHover(hit.m, hit.cat, e.containerPoint, hit.done);
    }
  }

  _handleClick(e) {
    if (this.addPinMode) {
      L.DomEvent.stopPropagation(e);
      this.onMapClickAddPin(e.latlng);
      return;
    }
    const hit = this._hitTest(e.layerPoint);
    if (hit) {
      L.DomEvent.stopPropagation(e);
      this.onMarkerClick(hit.m, hit.cat, hit.isCustom);
    } else if (this.selectedId) {
      this.setSelected(null);
      this.onMarkerClick(null, null, false);
    }
  }
}
