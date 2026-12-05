/* Vins Spark — simulated GPS bus tracking (demo)
   BusMap.mount(el, { routes: [...], height, onTick(routeId, info) })
   A route: { id, label, color, d: 'M x y L ...', stops: [{ n: 'Name', p: 0..1, mine }], start: 0..1, dur: seconds for the full trip, tripMin }
*/
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 800, H = 420, XS = [80, 260, 470, 700], YS = [80, 140, 260, 360], ROAD = 20;
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };

  function drawBase(svg) {
    el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' }, svg);
    const edges = v => { const a = [0, ...v.map(c => [c - ROAD / 2, c + ROAD / 2]).flat(), v === XS ? W : H]; const out = []; for (let i = 0; i < a.length; i += 2) out.push([a[i], a[i + 1]]); return out; };
    const bx = edges(XS), by = edges(YS);
    const parks = ['1-2', '3-3', '0-4'], water = ['4-0'];
    bx.forEach((x, i) => by.forEach((y, j) => {
      const key = i + '-' + j, w = x[1] - x[0], h = y[1] - y[0];
      if (w <= 0 || h <= 0) return;
      const fill = parks.includes(key) ? '#dcf3e3' : water.includes(key) ? '#dbeafe' : '#eef1f6';
      el('rect', { x: x[0] + 2, y: y[0] + 2, width: w - 4, height: h - 4, rx: 8, fill }, svg);
      if (fill === '#eef1f6' && w > 60 && h > 50) {               // little buildings
        for (let k = 0; k < Math.min(3, Math.floor(w / 60)); k++)
          el('rect', { x: x[0] + 12 + k * 52, y: y[0] + 12, width: 38, height: Math.min(26, h - 24), rx: 4, fill: '#e3e8f0' }, svg);
      }
      if (parks.includes(key)) el('text', { x: x[0] + w / 2, y: y[0] + h / 2 + 4, 'text-anchor': 'middle', 'font-size': 16 }, svg).textContent = '🌳';
    }));
    const lab = (x, y, t, rot) => { const n = el('text', { x, y, 'font-size': 9.5, fill: '#9aa1b5', 'font-weight': 600, 'text-anchor': 'middle', transform: rot ? 'rotate(-90 ' + x + ' ' + y + ')' : '' }, svg); n.textContent = t; };
    lab(380, 77, 'NORTH ROAD'); lab(600, 137, 'PARK STREET'); lab(370, 257, 'LIBRARY ROAD'); lab(170, 357, 'MAPLE AVENUE');
    lab(83, 200, 'WEST LANE', true); lab(263, 310, 'OAK STREET', true); lab(703, 250, 'GREEN VALLEY RD', true);
  }

  function mount(host, opts) {
    host.innerHTML = '';
    const svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'busmap', preserveAspectRatio: 'xMidYMid slice' });
    svg.style.height = (opts.height || 420) + 'px';
    host.appendChild(svg);
    drawBase(svg);

    // school
    const school = el('g', { transform: 'translate(470 140)' }, svg);
    el('rect', { x: -17, y: -17, width: 34, height: 34, rx: 9, fill: '#1d1f33' }, school);
    el('text', { x: 0, y: 6, 'text-anchor': 'middle', 'font-size': 17 }, school).textContent = '🏫';

    const state = {};
    opts.routes.forEach(r => {
      el('path', { d: r.d, fill: 'none', stroke: r.color, 'stroke-opacity': .22, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
      const done = el('path', { d: r.d, fill: 'none', stroke: r.color, 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
      const len = done.getTotalLength();
      done.setAttribute('stroke-dasharray', len);
      r.stops.forEach(s => {
        const pt = done.getPointAtLength(s.p * len);
        if (s.p === 0) return;
        const g = el('g', { transform: 'translate(' + pt.x + ' ' + pt.y + ')' }, svg);
        if (s.mine) {
          el('circle', { r: 15, fill: '#fff', stroke: r.color, 'stroke-width': 3 }, g);
          el('text', { x: 0, y: 5, 'text-anchor': 'middle', 'font-size': 14 }, g).textContent = '🏠';
        } else el('circle', { r: 6, fill: '#fff', stroke: r.color, 'stroke-width': 3 }, g);
        if (opts.labels !== false) {
          const t = el('text', { x: 0, y: s.mine ? -22 : -12, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#1d1f33', 'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 4 }, g);
          t.textContent = s.n;
        }
      });
      const bus = el('g', {}, svg);
      el('circle', { r: 16, fill: r.color, opacity: .25, class: 'bus-pulse' }, bus);
      el('circle', { r: 15, fill: r.color, stroke: '#fff', 'stroke-width': 3 }, bus);
      el('text', { x: 0, y: 5, 'text-anchor': 'middle', 'font-size': 14 }, bus).textContent = '🚌';
      if (r.label) {
        const tag = el('g', { transform: 'translate(0 26)' }, bus);
        el('rect', { x: -16, y: -8, width: 32, height: 16, rx: 8, fill: '#1d1f33' }, tag);
        el('text', { x: 0, y: 4, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 800, fill: '#fff' }, tag).textContent = r.label;
      }
      state[r.id] = { r, done, len, bus, t: r.start || 0, pauseUntil: 0, passed: new Set(r.stops.filter(s => s.p <= (r.start || 0)).map(s => s.n)) };
    });

    let last = performance.now(), lastTick = 0, raf;
    function frame(now) {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      Object.values(state).forEach(s => {
        if (s.t < 1 && now > s.pauseUntil) {
          s.t = Math.min(1, s.t + dt / s.r.dur);
          s.r.stops.forEach(st => { if (!s.passed.has(st.n) && s.t >= st.p) { s.passed.add(st.n); s.pauseUntil = now + 1600; s.t = st.p; if (opts.onStop) opts.onStop(s.r.id, st); } });
        }
        const pt = s.done.getPointAtLength(s.t * s.len);
        s.bus.setAttribute('transform', 'translate(' + pt.x + ' ' + pt.y + ')');
        s.done.setAttribute('stroke-dashoffset', s.len * (1 - s.t));
      });
      if (opts.onTick && now - lastTick > 250) {
        lastTick = now;
        Object.values(state).forEach(s => {
          const next = s.r.stops.find(st => st.p > s.t + 1e-6);
          const moving = s.t < 1 && now > s.pauseUntil;
          opts.onTick(s.r.id, {
            t: s.t, next, moving, done: s.t >= 1,
            speed: moving ? 22 + Math.round(Math.random() * 12) : 0,
            minsTo: p => Math.max(0, Math.round((p - s.t) * (s.r.tripMin || 30))),
            clock: mins => { const d = new Date(2026, 11, 4, 14, 10 + Math.round(mins)); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); },
            elapsed: s.t * (s.r.tripMin || 30)
          });
        });
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return {
      replay(id, t) { const s = state[id]; s.t = t || 0; s.passed = new Set(s.r.stops.filter(x => x.p <= s.t).map(x => x.n)); s.pauseUntil = 0; },
      stop() { cancelAnimationFrame(raf); }
    };
  }

  // Shared route geometry (school at 470,140)
  window.BUS_ROUTES = {
    r4: { id: 'r4', label: '4', color: '#6e0dbf', d: 'M 470 140 L 470 260 L 260 260 L 260 360 L 80 360', tripMin: 30,
          stops: [{ n: 'School', p: 0 }, { n: 'Park Street', p: 0.197 }, { n: 'City Library', p: 0.541 }, { n: 'Maple Avenue', p: 0.705, mine: true }, { n: 'Green Valley', p: 1 }] },
    r2: { id: 'r2', label: '2', color: '#22b8a0', d: 'M 470 140 L 700 140 L 700 360', tripMin: 22,
          stops: [{ n: 'School', p: 0 }, { n: 'East Gate', p: 0.511 }, { n: 'River View', p: 1 }] },
    r6: { id: 'r6', label: '6', color: '#ff7a6b', d: 'M 470 140 L 470 80 L 80 80 L 80 260', tripMin: 28,
          stops: [{ n: 'School', p: 0 }, { n: 'North Road', p: 0.45 }, { n: 'West Lane', p: 1 }] }
  };
  window.BusMap = { mount };
})();
