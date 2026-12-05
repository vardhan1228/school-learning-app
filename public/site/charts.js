/* Vins Spark — tiny SVG chart kit (columns + line), no dependencies.
   Charts.columns(el, { labels, values, name, compare: { values, name }, unit, max, ticks, notes, height, title })
   Charts.line(el,    { labels, values, name, unit, min, max, ticks, height, title })
   Spec: one hue for a single series (emphasis gray for comparison), bars <= 24px with 4px rounded
   data-ends square at the baseline, 2px lines, 8px end-dots with a 2px surface ring, hairline grid,
   text in text tokens, hover tooltip on every mark. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const ACCENT = '#6e0dbf', CONTEXT = '#c3c7d6', GRID = '#eceef4';
  const mk = (t, a, p) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); if (p) p.appendChild(n); return n; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let tip;
  function tipShow(html, e) {
    if (!tip) { tip = document.createElement('div'); tip.className = 'chart-tip'; document.body.appendChild(tip); }
    tip.innerHTML = html; tip.style.display = 'block';
    const r = tip.getBoundingClientRect();
    let left = e.clientX + 14, top = e.clientY - r.height - 12;
    if (left + r.width > innerWidth - 8) left = e.clientX - r.width - 14;
    if (top < 8) top = e.clientY + 16;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  const tipHide = () => { if (tip) tip.style.display = 'none'; };

  function wrap(t) {
    if (t.length <= 11) return [t];
    const a = [], b = [];
    t.split(' ').forEach(w => { if (!b.length && (a.concat(w).join(' ').length <= 11 || !a.length)) a.push(w); else b.push(w); });
    return [a.join(' '), b.join(' ')].filter(Boolean);
  }
  function bar(x, y, w, h) {
    if (h <= 0) return '';
    const r = Math.min(4, h, w / 2);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }
  function grid(svg, m, W, ph, min, max, ticks, unit) {
    ticks.forEach(v => {
      const y = m.t + ph * (1 - (v - min) / (max - min));
      mk('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: GRID, 'stroke-width': 1 }, svg);
      mk('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end', class: 'ch-tick' }, svg).textContent = v + (unit || '');
    });
  }
  const fmt = (o, v) => o.fmt ? o.fmt(v) : v + (o.unit || '');

  // Draw at the container's real width so text stays 11-12px; redraw when the width changes (or a hidden tab is shown).
  function responsive(el, draw) {
    if (!el) return;
    let last = 0;
    const run = () => { const w = Math.round(el.clientWidth); if (w > 0 && w !== last) { const first = !last; last = w; draw(w); if (!first) { const sv = el.querySelector('svg'); if (sv) sv.classList.add('ch-static'); } } };
    if (el._ro) el._ro.disconnect();
    if (window.ResizeObserver) { el._ro = new ResizeObserver(() => requestAnimationFrame(run)); el._ro.observe(el); }
    run();
    if (!last) { /* hidden now: ResizeObserver will draw when it becomes visible */ }
  }

  function columns(el, o) { responsive(el, w => drawColumns(el, o, w)); }
  function line(el, o) { responsive(el, w => drawLine(el, o, w)); }

  function drawColumns(el, o, CW) {
    const W = Math.max(280, CW), H = o.height || 240, long = o.labels.some(l => l.length * 6.2 > (W - 50) / o.labels.length - 6);
    const m = { t: 24, r: 8, b: long ? 46 : 32, l: 42 };
    const max = o.max || 100, ticks = o.ticks || [0, 25, 50, 75, 100];
    el.innerHTML = ''; el.classList.add('chart');
    const svg = mk('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'ch-svg', role: 'img', 'aria-label': o.title || 'Column chart' }, el);
    const ph = H - m.t - m.b, base = m.t + ph, n = o.labels.length, band = (W - m.l - m.r) / n;
    grid(svg, m, W, ph, 0, max, ticks, o.unit);
    const series = [{ values: o.values, color: o.color || ACCENT, name: o.name }];
    if (o.compare) series.push({ values: o.compare.values, color: o.compare.color || CONTEXT, name: o.compare.name });
    const bw = Math.min(24, (band * 0.6 - (series.length - 1) * 2) / series.length);
    o.labels.forEach((lab, i) => {
      const cx = m.l + band * i + band / 2, gw = bw * series.length + (series.length - 1) * 2;
      series.forEach((s, k) => {
        const v = s.values[i], h = ph * Math.max(0, Math.min(v, max)) / max, x = cx - gw / 2 + k * (bw + 2), y = base - h;
        const p = mk('path', { d: bar(x, y, bw, h), fill: s.color, class: 'ch-bar' }, svg);
        p.style.animationDelay = (i * 45) + 'ms';
        if (k === 0 && o.valueLabels !== false) mk('text', { x: x + bw / 2, y: y - 7, 'text-anchor': 'middle', class: 'ch-val' }, svg).textContent = fmt(o, v);
      });
      (long ? wrap(lab) : [lab]).forEach((ln, j) => { mk('text', { x: cx, y: base + 17 + j * 13, 'text-anchor': 'middle', class: 'ch-lab' }, svg).textContent = ln; });
      const hit = mk('rect', { x: m.l + band * i, y: m.t, width: band, height: ph, fill: 'transparent', class: 'ch-hit' }, svg);
      hit.addEventListener('mousemove', e => {
        hit.setAttribute('fill', 'rgba(110,13,191,.05)');
        tipShow('<b>' + esc(lab) + '</b>' + series.map(s => '<div><i style="background:' + s.color + '"></i>' + (s.name ? esc(s.name) + ': ' : '') + '<b>' + esc(fmt(o, s.values[i])) + '</b></div>').join('') +
          (o.notes && o.notes[i] ? '<div class="tip-note">' + esc(o.notes[i]) + '</div>' : ''), e);
      });
      hit.addEventListener('mouseleave', () => { hit.setAttribute('fill', 'transparent'); tipHide(); });
    });
    if (series.length > 1) el.insertAdjacentHTML('beforeend', '<div class="ch-legend">' + series.map(s => '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + '</span>').join('') + '</div>');
  }

  function drawLine(el, o, CW) {
    const W = Math.max(280, CW), H = o.height || 220, m = { t: 24, r: 48, b: 30, l: 42 };
    const min = o.min || 0, max = o.max || 100, ticks = o.ticks || [0, 25, 50, 75, 100], color = o.color || ACCENT;
    el.innerHTML = ''; el.classList.add('chart');
    const svg = mk('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'ch-svg', role: 'img', 'aria-label': o.title || 'Line chart' }, el);
    const n = o.labels.length, pw = W - m.l - m.r, ph = H - m.t - m.b, base = m.t + ph;
    const X = i => m.l + pw * (n === 1 ? .5 : i / (n - 1)), Y = v => m.t + ph * (1 - (v - min) / (max - min));
    grid(svg, m, W, ph, min, max, ticks, o.unit);
    const pts = o.values.map((v, i) => X(i) + ',' + Y(v));
    mk('path', { d: 'M' + X(0) + ',' + base + 'L' + pts.join('L') + 'L' + X(n - 1) + ',' + base + 'Z', fill: color, 'fill-opacity': .1, class: 'ch-area' }, svg);
    mk('path', { d: 'M' + pts.join('L'), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'ch-line', pathLength: 1 }, svg);
    o.labels.forEach((l, i) => { mk('text', { x: X(i), y: base + 18, 'text-anchor': 'middle', class: 'ch-lab' }, svg).textContent = l; });
    const last = n - 1;
    mk('circle', { cx: X(last), cy: Y(o.values[last]), r: 5, fill: color, stroke: '#fff', 'stroke-width': 2 }, svg);
    mk('text', { x: X(last) + 10, y: Y(o.values[last]) + 4, class: 'ch-val' }, svg).textContent = fmt(o, o.values[last]);
    const cross = mk('line', { y1: m.t, y2: base, stroke: '#c9ccd8', 'stroke-width': 1, opacity: 0 }, svg);
    const dot = mk('circle', { r: 5, fill: color, stroke: '#fff', 'stroke-width': 2, opacity: 0 }, svg);
    const hit = mk('rect', { x: m.l, y: m.t, width: pw, height: ph, fill: 'transparent' }, svg);
    hit.addEventListener('mousemove', e => {
      const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width;
      const i = Math.max(0, Math.min(n - 1, Math.round((sx - m.l) / pw * (n - 1))));
      cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', 1);
      dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(o.values[i])); dot.setAttribute('opacity', 1);
      const d = i ? o.values[i] - o.values[i - 1] : 0;
      tipShow('<b>' + esc(o.labels[i]) + '</b><div><i style="background:' + color + '"></i>' + (o.name ? esc(o.name) + ': ' : '') + '<b>' + esc(fmt(o, o.values[i])) + '</b></div>' +
        (i ? '<div class="tip-note">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(d) + (o.unit || '') + ' vs ' + esc(o.labels[i - 1]) + '</div>' : ''), e);
    });
    hit.addEventListener('mouseleave', () => { cross.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); tipHide(); });
  }

  window.Charts = { columns, line, tip: tipShow, hideTip: tipHide };
})();
