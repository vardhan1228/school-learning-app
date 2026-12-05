/* Vins Spark — shared demo interactions */
(function () {
  // Icons
  function icons() { if (window.lucide) window.lucide.createIcons(); }
  document.addEventListener('DOMContentLoaded', icons);

  // Section navigation (sidebar + any [data-go] link)
  function go(id) {
    const target = document.getElementById(id);
    if (!target) return;
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    target.classList.add('active');
    document.querySelectorAll('.nav a[data-go]').forEach(a => a.classList.toggle('active', a.dataset.go === id));
    const t = document.querySelector('[data-page-title]');
    const link = document.querySelector('.nav a[data-go="' + id + '"]');
    if (t && link) t.textContent = link.dataset.title || link.textContent.trim();
    document.body.classList.remove('nav-open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    history.replaceState(null, '', '#' + id);
  }
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); }
    if (e.target.closest('.menu-toggle')) document.body.classList.toggle('nav-open');
    if (e.target.closest('.overlay')) document.body.classList.remove('nav-open');

    // modals
    const open = e.target.closest('[data-modal]');
    if (open) { e.preventDefault(); document.getElementById(open.dataset.modal)?.classList.add('open'); }
    if (e.target.closest('[data-close]') || e.target.classList.contains('modal-backdrop')) {
      e.target.closest('.modal-backdrop')?.classList.remove('open');
    }

    // toast
    const tst = e.target.closest('[data-toast]');
    if (tst) toast(tst.dataset.toast);

    // tabs / chips groups (visual toggle)
    const tb = e.target.closest('.tabs button, .chip-group .chip, .mood-picker button');
    if (tb) { [...tb.parentElement.children].forEach(c => c.classList.remove('active')); tb.classList.add('active'); }

    // chat thread switch
    const th = e.target.closest('.thread');
    if (th) {
      th.parentElement.querySelectorAll('.thread').forEach(x => x.classList.remove('active'));
      th.classList.add('active');
      const name = document.querySelector('[data-chat-name]');
      if (name) name.textContent = th.querySelector('b').firstChild.textContent.trim();
    }
  });

  // Chat send
  document.addEventListener('submit', e => {
    const f = e.target.closest('.chat-input');
    if (!f) return;
    e.preventDefault();
    const inp = f.querySelector('input');
    if (!inp.value.trim()) return;
    const body = f.parentElement.querySelector('.chat-body');
    const m = document.createElement('div');
    m.className = 'msg out';
    const now = new Date();
    m.textContent = inp.value;
    const s = document.createElement('small');
    s.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Sent';
    m.appendChild(s);
    body.appendChild(m);
    body.scrollTop = body.scrollHeight;
    inp.value = '';
  });

  // Toast
  let tt;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.innerHTML = '<i data-lucide="check-circle-2"></i><span></span>';
      document.body.appendChild(el);
      icons();
    }
    el.querySelector('span').textContent = msg;
    el.classList.add('show');
    clearTimeout(tt);
    tt = setTimeout(() => el.classList.remove('show'), 2400);
  }
  window.toast = toast;

  // Open section from URL hash
  window.addEventListener('DOMContentLoaded', () => {
    const h = location.hash.slice(1);
    if (h && document.getElementById(h)?.classList.contains('section')) go(h);
  });
  window.goSection = go;

  // Profile pictures: <div class="avatar" data-avatar="Seed" data-style="adventurer">AB</div>
  // Initials stay visible if the image can't load (offline).
  function avatars(root) {
    (root || document).querySelectorAll('[data-avatar]:not([data-av-done])').forEach(el => {
      el.setAttribute('data-av-done', '1');
      const img = new Image();
      img.alt = '';
      img.src = 'https://api.dicebear.com/7.x/' + (el.dataset.style || 'adventurer') + '/svg?seed=' + encodeURIComponent(el.dataset.avatar);
      img.onload = () => { el.textContent = ''; el.appendChild(img); };
    });
  }
  window.applyAvatars = avatars;
  document.addEventListener('DOMContentLoaded', () => avatars());

  // Show one of several panels: <button data-show="id" data-group="g">, panels have data-panel="g"
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-show]');
    if (!b) return;
    document.querySelectorAll('[data-panel="' + b.dataset.group + '"]').forEach(p => p.style.display = p.id === b.dataset.show ? '' : 'none');
  });

  // Timetable builder. rows: [{t:'8:30',e:'9:10',c:['Maths|Mrs. Rao', ...]}, {t:'10:30',brk:'Recess'}]
  const SUBJ = { English:'bg-primary', Maths:'bg-sky', Science:'bg-mint', EVS:'bg-mint', 'Social St.':'bg-sun', Hindi:'bg-pink',
    Computer:'bg-coral', 'AI Lab':'bg-coral', Art:'bg-pink', PE:'bg-mint', Music:'bg-sun', Library:'bg-sky', 'Free play':'bg-sun', 'Free period':'' };
  window.renderTimetable = (el, rows, opts) => {
    opts = opts || {};
    const days = opts.days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    let h = '<div class="tt" style="grid-template-columns:90px repeat(' + days.length + ',minmax(130px,1fr))"><div></div>' +
      days.map((d, i) => '<div class="h"' + (i === opts.today ? ' style="color:var(--primary)"' : '') + '>' + d + (i === opts.today ? ' · Today' : '') + '</div>').join('');
    rows.forEach((r, ri) => {
      if (r.brk) { h += '<div class="t">' + (r.t || '') + '</div><div class="brk">' + r.brk + '</div>'; return; }
      h += '<div class="t">' + r.t + '<small>' + r.e + '</small></div>';
      r.c.forEach((c, di) => {
        const [sub, who] = c.split('|');
        const cls = SUBJ[sub] === undefined ? 'bg-primary' : SUBJ[sub];
        const now = opts.now && opts.now[0] === di && opts.now[1] === ri;
        h += '<div class="p ' + cls + (now ? ' now' : '') + '"' + (cls === '' ? ' style="background:var(--bg);color:var(--muted)"' : '') + '>' +
          sub + (who ? '<small>' + who + '</small>' : '') + (now ? '<small>● Now</small>' : '') + '</div>';
      });
    });
    el.innerHTML = h + '</div>';
  };

  // Academic year switcher (any <select class="year-sel">); first option = current year
  document.addEventListener('change', e => {
    const s = e.target.closest('.year-sel'); if (!s) return;
    document.querySelectorAll('.year-sel').forEach(x => x.selectedIndex = s.selectedIndex);
    let b = document.querySelector('.year-banner');
    if (s.selectedIndex === 0) { if (b) b.remove(); toast('Academic year ' + s.value + ' (current)'); return; }
    if (!b) { b = document.createElement('div'); b.className = 'year-banner'; const bar = document.querySelector('.topbar, .htop'); bar.parentNode.insertBefore(b, bar.nextSibling); }
    b.innerHTML = '<i data-lucide="archive"></i> Academic year ' + s.value + ' · archived, read-only <button class="btn btn-sm btn-ghost">Back to current</button>';
    b.querySelector('button').onclick = () => { document.querySelectorAll('.year-sel').forEach(x => x.selectedIndex = 0); b.remove(); };
    icons();
  });

  // ================= Shared school data (Cloudflare D1, through /api/school) =================
  // Admin and teachers write, parents read. The data lives in D1 (worker/school.ts); this keeps a
  // copy in memory so the pages can read it straight away, sends every change to the server, and
  // picks up other people's changes (other tabs at once, other users within ~20 s).
  // Students, leave and absences are the same records the learning app (/app) uses.
  const PAGE = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  // Pages that need someone signed in, and who may open them.
  const GUARD = { parent: ['parent'], teacher: ['teacher'], admin: ['admin'] };
  const homeOf = me => !me ? 'login.html' : me.role === 'parent' ? 'parent.html' : me.role === 'student' ? '/studio' : me.admin ? 'admin.html' : 'teacher.html';
  window.portalHome = homeOf;
  const now0 = new Date();
  const TODAY = new Date(now0.getFullYear(), now0.getMonth(), now0.getDate());
  const isoDay = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const COLS = ['alerts', 'exams', 'notes', 'subjects', 'leaves', 'absences', 'students'];
  let store = null, synced = null, extra = { me: null, teachers: [], classes: [] }, seq = 0, afterSync = [];

  function adopt(data) {
    store = {};
    COLS.forEach(c => store[c] = Array.isArray(data[c]) ? data[c] : []);
    store.acks = Array.isArray(data.acks) ? data.acks : [];
    extra = { me: data.me || null, teachers: data.teachers || [], classes: data.classes || [] };
    synced = {};
    COLS.forEach(c => { synced[c] = new Map(store[c].map(x => [String(x.id), JSON.stringify(x)])); });
    synced.acks = new Set(store.acks);
  }
  function emptyStore() { adopt({}); }
  function toLogin() { location.replace('login.html?next=' + encodeURIComponent(PAGE)); }

  // The first load is synchronous: every page's scripts read School.* as they run.
  function sload() {
    if (store) return store;
    try {
      const x = new XMLHttpRequest();
      x.open('GET', '/api/school', false);
      x.send();
      if (x.status === 401) { emptyStore(); if (GUARD[PAGE]) toLogin(); return store; }
      if (x.status !== 200) throw new Error('HTTP ' + x.status);
      adopt(JSON.parse(x.responseText));
    } catch (e) {
      console.error('School data could not load', e);
      emptyStore();
    }
    return store;
  }

  // Pages that need a signed-in user check it as soon as this file runs.
  if (GUARD[PAGE]) {
    sload();
    const me = extra.me;
    if (me) {
      const role = me.admin ? 'admin' : me.role;
      const ok = GUARD[PAGE].includes(role) || (role === 'admin' && GUARD[PAGE].includes('teacher'));
      if (!ok) location.replace(homeOf(me));
    }
  }

  // The top bar's chip shows who is really signed in.
  document.addEventListener('DOMContentLoaded', () => {
    const me = extra.me, chip = document.querySelector('.user-chip');
    if (!me || !chip || !me.name) return;
    const b = chip.querySelector('b'), sub = chip.querySelector('span'), av = chip.querySelector('.avatar');
    if (b) b.textContent = me.name;
    if (sub) sub.textContent = me.role === 'parent' ? 'Parent' + (me.kids && me.kids.length ? ' · ' + me.kids.map(k => k.name.split(' ')[0]).join(', ') : '') : me.admin ? 'School admin' : me.role === 'teacher' ? 'Teacher' : 'Student';
    if (av) {
      av.textContent = me.name.replace(/^(Ms|Mrs|Mr|Dr)\.?\s+/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
      av.removeAttribute('data-av-done');
      av.dataset.avatar = me.name;
      avatars(chip);
    }
  });

  // What changed since the last copy from the server, as the server's change list.
  function diff() {
    const changes = [];
    COLS.forEach(c => {
      const was = synced[c], seen = new Set();
      store[c].forEach(x => {
        if (!x || x.id === undefined) return;
        const id = String(x.id); seen.add(id);
        const j = JSON.stringify(x);
        if (was.get(id) !== j) { changes.push({ c, id, data: x }); was.set(id, j); }
      });
      [...was.keys()].forEach(id => { if (!seen.has(id)) { changes.push({ c, id, deleted: true }); was.delete(id); } });
    });
    store.acks.forEach(id => { if (!synced.acks.has(id)) { changes.push({ c: 'acks', id: String(id) }); synced.acks.add(id); } });
    return changes;
  }

  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('ls_school') : null;
  function changed() { if (window.onSchoolChange) window.onSchoolChange(); }
  // Replace the copy with the server's, and redraw only when something is different.
  function take(data) {
    const before = JSON.stringify(store) + JSON.stringify(extra);
    adopt(data);
    if (before !== JSON.stringify(store) + JSON.stringify(extra)) changed();
  }

  function spersist() {
    const changes = diff();
    changed();
    if (!changes.length) return;
    const my = ++seq;
    fetch('/api/school/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ changes }) })
      .then(r => { if (r.status === 401) { toLogin(); throw new Error('signed out'); } return r.json(); })
      .then(data => {
        if (data.rejected && data.rejected.length) {
          console.warn('Not saved:', data.rejected);
          toast('Not saved: ' + (String(data.rejected[0]).split(': ').slice(1).join(': ') || 'not allowed'));
        }
        if (my === seq) take(data);
        if (channel) channel.postMessage('changed');
        const run = afterSync; afterSync = []; run.forEach(fn => { try { fn(); } catch (x) { console.error(x); } });
      })
      .catch(e => { if (String(e.message) !== 'signed out') toast('Could not save · check your connection'); });
  }

  function refresh() {
    if (!store) return;
    const my = seq;
    fetch('/api/school').then(r => r.ok ? r.json() : null).then(data => { if (data && my === seq) take(data); }).catch(() => {});
  }
  if (channel) channel.onmessage = refresh;
  setInterval(() => { if (store && document.visibilityState === 'visible') refresh(); }, 20000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });

  // Sign out of the server session, not only the page.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href="login.html"], [data-logout]');
    if (!a || !GUARD[PAGE]) return;
    e.preventDefault();
    fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).finally(() => location.href = 'login.html');
  });

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.escHTML = esc;
  window.drawIcons = icons;
  const CLS = { all: 'All classes', nursery: 'Nursery', lkg: 'LKG', ukg: 'UKG · Sunflowers', g1: 'Grade 1', g2: 'Grade 2', g3: 'Grade 3-B', g4: 'Grade 4-A' };
  const ETYPE = { 'Term exam': 'bg-coral', 'Unit test': 'bg-primary', 'Class test': 'bg-sky', 'Spelling bee': 'bg-mint', 'Oral / activity': 'bg-mint', 'Activity-based': 'bg-mint' };
  const LEAVE_EDIT = {};
  const S = window.School = {
    CLS, ETYPE, TODAY,
    alerts: () => sload().alerts,
    exams: () => sload().exams.slice().sort((a, b) => a.date.localeCompare(b.date)),
    addAlert: a => { sload().alerts.unshift(Object.assign({ id: 'al' + Date.now(), posted: 'Just now' }, a)); spersist(); },
    removeAlert: id => { const d = sload(); d.alerts = d.alerts.filter(x => x.id !== id); spersist(); },
    addExam: e => { sload().exams.push(Object.assign({ id: 'ex' + Date.now() + Math.floor(Math.random() * 1000), fresh: true }, e)); spersist(); },
    removeExam: id => { const d = sload(); d.exams = d.exams.filter(x => x.id !== id); spersist(); },
    ack: id => { const d = sload(); if (!d.acks.includes(id)) d.acks.push(id); spersist(); },
    acked: id => sload().acks.includes(id),
    markSeen: () => { const d = sload(); d.exams.forEach(x => x.fresh = false); d.alerts.forEach(a => { if (!d.acks.includes(a.id)) d.acks.push(a.id); }); (d.notes || []).forEach(n => n.read = true); (d.subjects || []).forEach(x => x.fresh = false); (d.leaves || []).forEach(l => l.parentSeen = true); (d.absences || []).forEach(a => a.seen = true); spersist(); },
    NCAT: { handwriting: ['Handwriting', 'pen-line', 'bg-pink'], assignment: ['Assignment', 'notebook-pen', 'bg-primary'], behaviour: ['Behaviour', 'smile', 'bg-mint'],
            achievement: ['Achievement', 'trophy', 'bg-sun'], health: ['Health', 'heart-pulse', 'bg-danger'], general: ['General', 'message-square', 'bg-sky'] },
    notes: () => sload().notes,
    addNote: n => { sload().notes.unshift(Object.assign({ id: 'nt' + Date.now(), posted: 'Just now', read: false }, n)); spersist(); },
    noteRead: id => { const n = sload().notes.find(x => x.id === id); if (n) n.read = true; spersist(); },
    removeNote: id => { const d = sload(); d.notes = d.notes.filter(x => x.id !== id); spersist(); },
    SUBJ_STYLE: n => ({ 'English': ['📘', 'bg-primary', 'var(--primary)'], 'Maths': ['➗', 'bg-sky', 'var(--sky)'], 'Hindi': ['🔤', 'bg-pink', 'var(--pink)'],
      'EVS / Science': ['🔬', 'bg-mint', 'var(--mint)'], 'EVS': ['🌿', 'bg-mint', 'var(--mint)'], 'Social Studies': ['🌍', 'bg-sun', 'var(--sun)'],
      'Computer & AI': ['💻', 'bg-coral', 'var(--coral)'], 'Art & Craft': ['🎨', 'bg-pink', 'var(--pink)'] })[n] || ['📗', 'bg-primary', 'var(--primary)'],
    subjects: () => sload().subjects,
    prog: s => { const t = s.chapters.length, d = s.chapters.filter(c => c.st === 'done').length, cur = s.chapters.find(c => c.st === 'progress');
      return { total: t, done: d, pct: t ? Math.round(d / t * 100) : 0, current: cur ? cur.t : '' }; },
    setChapter: (id, i, st, by) => { const s = sload().subjects.find(x => x.id === id); if (!s || !s.chapters[i]) return; s.chapters[i].st = st; s.updated = 'Today'; s.updatedBy = by || s.teacher; s.fresh = true; spersist(); },
    addSubject: s => { sload().subjects.push(Object.assign({ id: 'sb' + Date.now(), updated: 'Today', fresh: true }, s)); spersist(); },
    removeSubject: id => { const d = sload(); d.subjects = d.subjects.filter(x => x.id !== id); spersist(); },
    setTeacher: (id, t) => { const s = sload().subjects.find(x => x.id === id); if (s) { s.teacher = t; spersist(); } },
    leaves: () => sload().leaves,
    addLeave: l => { sload().leaves.unshift(Object.assign({ id: 'lv' + Date.now(), posted: 'Just now', status: 'pending' }, l)); spersist(); },
    decideLeave: (id, status, by, remark) => { const l = sload().leaves.find(x => x.id === id); if (!l) return;
      if (l.status !== 'pending' && l.status !== status) (l.history = l.history || []).push({ status: l.status, by: l.decidedBy });
      Object.assign(l, { status, decidedBy: by, remark: remark || '', decided: 'Just now', parentSeen: false }); delete LEAVE_EDIT[id]; spersist(); },
    editLeave: (id, on) => { if (on) LEAVE_EDIT[id] = true; else delete LEAVE_EDIT[id]; if (window.onSchoolChange) window.onSchoolChange(); },
    cancelLeave: id => { const d = sload(); d.leaves = d.leaves.filter(x => x.id !== id); spersist(); },
    leaveDays: l => Math.round((new Date(l.to + 'T00:00:00') - new Date(l.from + 'T00:00:00')) / 86400000) + 1,
    leaveDates: l => S.fmt(l.from) + (l.to !== l.from ? ' – ' + S.fmt(l.to) : ''),
    leaveBadge: l => l.status === 'approved' ? '<span class="badge bg-mint">Approved</span>' : l.status === 'rejected' ? '<span class="badge bg-danger">Rejected</span>' : '<span class="badge bg-sun">Pending</span>',
    leaveRow: (l, by) => {
      const ini = l.student.split(' ').map(w => w[0]).join('').slice(0, 2), days = S.leaveDays(l);
      return '<tr><td><div class="cell-user"><div class="avatar sm av-' + (l.student.length % 6 + 1) + '" data-avatar="' + esc(l.student === 'Ryan Johnson' ? 'Ryan Johnson Kid' : l.student) + '">' + esc(ini) + '</div><div><b>' + esc(l.student) + '</b><span>' + esc(CLS[l.cls] || l.cls) + '</span></div></div></td>' +
        '<td><b>' + esc(S.leaveDates(l)) + '</b><div class="small muted">' + days + (days > 1 ? ' days' : ' day') + '</div></td>' +
        '<td><b>' + esc(l.reason) + '</b>' + (l.note ? '<div class="small muted" style="max-width:220px">' + esc(l.note) + '</div>' : '') + '</td>' +
        '<td class="small">' + esc(l.parent) + '<div class="muted">' + esc(l.posted) + '</div></td>' +
        '<td>' + S.leaveBadge(l) + (l.decidedBy ? '<div class="small muted mt-1">by ' + esc(l.decidedBy) + '</div>' : '') + '</td>' +
        '<td style="min-width:260px">' + ((l.status === 'pending' || LEAVE_EDIT[l.id])
          ? '<div class="row wrap" style="gap:6px"><input class="input" id="rm-' + esc(l.id) + '" placeholder="Remark (optional)" value="' + esc(LEAVE_EDIT[l.id] ? l.remark || '' : '') + '" style="padding:6px 9px;width:150px;font-size:12.5px">' +
            '<button class="btn btn-sm btn-mint" data-leave-act="approved" data-id="' + esc(l.id) + '" data-by="' + esc(by) + '"><i data-lucide="check"></i> Approve</button>' +
            '<button class="btn btn-sm btn-danger" data-leave-act="rejected" data-id="' + esc(l.id) + '" data-by="' + esc(by) + '"><i data-lucide="x"></i> Reject</button>' +
            (LEAVE_EDIT[l.id] ? '<button class="btn btn-sm btn-ghost" data-leave-edit="' + esc(l.id) + '" data-on="0">Cancel</button>' : '') + '</div>'
          : '<div class="row between" style="gap:8px"><span class="small muted">' + (l.remark ? '"' + esc(l.remark) + '"' : '—') + '</span>' +
            '<button class="btn btn-sm btn-ghost" data-leave-edit="' + esc(l.id) + '" data-on="1"><i data-lucide="pencil"></i> Edit</button></div>') +
          (l.history && l.history.length ? '<div class="small muted mt-1">Changed from ' + esc(l.history[l.history.length - 1].status) + ' (' + esc(l.history[l.history.length - 1].by) + ')</div>' : '') + '</td></tr>';
    },
    TODAY_ISO: isoDay(TODAY),
    absences: () => sload().absences,
    markAbsent: a => { const d = sload(); a = Object.assign({ date: S.TODAY_ISO }, a); d.absences = d.absences.filter(x => !(x.student === a.student && x.date === a.date));
      d.absences.unshift(Object.assign({ id: 'ab' + Date.now(), date: S.TODAY_ISO, seen: false,
        time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }, a)); spersist(); },
    clearAbsent: (student, date) => { const d = sload(); d.absences = d.absences.filter(x => !(x.student === student && x.date === (date || S.TODAY_ISO))); spersist(); },
    seeAbsence: id => { const a = sload().absences.find(x => x.id === id); if (a) a.seen = true; spersist(); },
    onLeave: (student, date) => sload().leaves.find(l => l.student === student && l.status === 'approved' && l.from <= date && l.to >= date),
    CLS_NAME: c => ({ nursery: 'Nursery', lkg: 'LKG', ukg: 'UKG · Sunflowers', g1: 'Grade 1', g2: 'Grade 2', g3: 'Grade 3', g4: 'Grade 4' })[c] || c,
    students: () => sload().students,
    getStudent: id => sload().students.find(s => s.id === id),
    studentByName: n => sload().students.find(s => (s.first + ' ' + s.last) === n),
    saveStudent: st => { const d = sload(); if (st.id) { const i = d.students.findIndex(x => x.id === st.id); if (i >= 0) d.students[i] = st; else d.students.push(st); }
      else { st.id = 'st' + Date.now(); d.students.unshift(st); } spersist(); return st; },
    nextAdm: () => { const yr = '2026', n = sload().students.filter(s => s.adm.indexOf('LS-' + yr + '-') === 0).map(s => +s.adm.slice(-4)); return 'LS-' + yr + '-' + String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0'); },
    nextRoll: (cls, sec) => String(sload().students.filter(s => s.cls === cls && s.section === sec).reduce((m, s) => Math.max(m, +s.roll || 0), 0) + 1),
    fullName: s => s.first + ' ' + s.last,
    maskAad: a => a ? 'XXXX XXXX ' + String(a).slice(-4) : '—',
    fmtAad: a => a ? String(a).replace(/(\d{4})(?=\d)/g, '$1 ') : '',
    fmtDate: iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—',
    age: dob => { const b = new Date(dob + 'T00:00:00'); let a = TODAY.getFullYear() - b.getFullYear(); if (TODAY < new Date(TODAY.getFullYear(), b.getMonth(), b.getDate())) a--; return a; },
    addrText: a => [a.line1, a.line2, a.city, a.district, a.state + ' ' + a.pin].filter(x => x && x.trim()).join(', '),
    reset: () => { store = null; synced = null; sload(); changed(); },
    // Who is signed in: { id, role, admin, name, login, className, kids: [{ id, name, cls, section, login }] }.
    me: () => (sload(), extra.me) || { role: '', name: '', kids: [] },
    kids: () => ((sload(), extra.me) || { kids: [] }).kids || [],
    teachers: () => (sload(), extra.teachers),
    classes: () => (sload(), extra.classes),
    refresh,
    // Runs once the next change has been saved on the server and the page has the server's copy.
    afterSync: fn => afterSync.push(fn),
    days: iso => Math.round((new Date(iso + 'T00:00:00') - TODAY) / 86400000),
    fmt: iso => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }),
    when: iso => { const n = S.days(iso); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? 'Done' : 'In ' + n + ' days'; },
    examRow: (e, del) => '<tr><td><b>' + esc(S.fmt(e.date)) + '</b><div class="small muted">' + esc(S.when(e.date)) + '</div></td>' +
      '<td>' + esc(CLS[e.cls] || e.cls) + '</td><td><b>' + esc(e.subject) + '</b></td>' +
      '<td><span class="badge plain ' + (ETYPE[e.type] || 'bg-primary') + '">' + esc(e.type) + '</span></td>' +
      '<td class="small">' + esc(e.syllabus) + '</td>' +
      '<td><span class="badge plain ' + (e.role === 'admin' ? 'bg-sun' : 'bg-primary') + '">' + esc(e.by) + '</span>' + (e.fresh ? ' <span class="badge bg-coral plain">New</span>' : '') + '</td>' +
      '<td style="text-align:right">' + (del ? '<button class="icon-btn" data-del-exam="' + esc(e.id) + '" title="Remove"><i data-lucide="trash-2"></i></button>' : '') + '</td></tr>'
  };
  document.addEventListener('click', e => {
    const de = e.target.closest('[data-del-exam]'); if (de) { S.removeExam(de.dataset.delExam); toast('Exam removed · parents updated'); }
    const le = e.target.closest('[data-leave-edit]'); if (le) { S.editLeave(le.dataset.leaveEdit, le.dataset.on === '1'); return; }
    const la = e.target.closest('[data-leave-act]');
    if (la) { const rm = document.getElementById('rm-' + la.dataset.id); S.decideLeave(la.dataset.id, la.dataset.leaveAct, la.dataset.by, rm ? rm.value.trim() : ''); toast('Leave ' + la.dataset.leaveAct + ' · parent notified'); }
    const da = e.target.closest('[data-del-alert]'); if (da) { S.removeAlert(da.dataset.delAlert); toast('Notice removed'); }
  });

  // Print one section (report cards)
  window.printSection = id => {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('print-me'));
    document.getElementById(id).classList.add('print-me');
    window.print();
  };
})();
