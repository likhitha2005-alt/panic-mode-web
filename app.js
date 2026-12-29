(() => {
  'use strict';

  /* ---------- Constants ---------- */
  const STORAGE_KEY = 'panic-mode.tasks.v1';
  const MIN = 60 * 1000;
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  const LIMITS = { title: 80, description: 300 };
  const MAX_FUTURE = 5 * 365 * DAY;
  const PRIORITIES = {
    high: { label: 'High', weight: 3 },
    medium: { label: 'Medium', weight: 2 },
    low: { label: 'Low', weight: 1 },
  };
  const VIEWS = {
    dashboard: { title: 'Dashboard' },
    tasks: { title: 'Tasks' },
    focus: { title: 'Focus Mode' },
  };
  const QUOTES = [
    'Small steps, finished on time, beat big plans left undone.',
    'Deadlines aren’t walls — they’re finish lines.',
    'Start with the hardest thing. Everything after feels lighter.',
    'Progress over perfection. Ship the next piece.',
    'Calm is a skill. One task, one timer, one win.',
    'You don’t need more time — you need a clear next step.',
    'Future you is already grateful for what you do today.',
  ];

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-1"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7l10-5Z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    hourglass: '<path d="M5 22h14M5 2h14M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2"/>',
    circleCheck: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  };

  /* ---------- Helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const icon = (name, size = 18) =>
    `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = (n) => String(n).padStart(2, '0');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const uid = () =>
    (crypto.randomUUID && crypto.randomUUID()) || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

  const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const longDateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const fmtDeadline = (ms) => `${dateFmt.format(ms)} · ${timeFmt.format(ms)}`;

  function durationParts(ms) {
    const v = Math.max(0, ms);
    return {
      d: Math.floor(v / DAY),
      h: Math.floor((v % DAY) / HOUR),
      m: Math.floor((v % HOUR) / MIN),
      s: Math.floor((v % MIN) / 1000),
    };
  }
  function shortDuration(ms) {
    if (ms < MIN) return '<1m';
    const { d, h, m } = durationParts(ms);
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }
  function toLocalInput(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function parseLocalInput(value) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : null;
  }

  /* ---------- Storage ---------- */
  function isValidTask(t) {
    return (
      t && typeof t === 'object' &&
      typeof t.id === 'string' &&
      typeof t.title === 'string' && t.title.trim() &&
      PRIORITIES[t.priority] &&
      Number.isFinite(t.deadline)
    );
  }
  function normalizeTask(t) {
    return {
      id: t.id,
      title: t.title.slice(0, LIMITS.title),
      description: typeof t.description === 'string' ? t.description.slice(0, LIMITS.description) : '',
      priority: t.priority,
      deadline: t.deadline,
      completed: Boolean(t.completed),
      completedAt: Number.isFinite(t.completedAt) ? t.completedAt : null,
      createdAt: Number.isFinite(t.createdAt) ? t.createdAt : Math.min(Date.now(), t.deadline),
      updatedAt: Number.isFinite(t.updatedAt) ? t.updatedAt : Date.now(),
    };
  }
  function loadTasks() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.filter(isValidTask).map(normalizeTask) : [];
    } catch {
      return [];
    }
  }
  let storageWarned = false;
  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
    } catch {
      if (!storageWarned) {
        storageWarned = true;
        toast('Your browser blocked storage — changes will not survive a refresh.', 'error');
      }
    }
  }

  /* ---------- State ---------- */
  const state = {
    tasks: loadTasks(),
    view: 'dashboard',
    filter: 'all',
    sort: 'deadline',
    search: '',
    chartScope: 'active',
    editingId: null,
    deletingId: null,
  };
  const byId = (id) => state.tasks.find((t) => t.id === id);

  /* ---------- Domain logic ---------- */
  function statusOf(t, now) {
    if (t.completed) return 'completed';
    return t.deadline <= now ? 'overdue' : 'pending';
  }
  function urgencyOf(t, now) {
    if (statusOf(t, now) !== 'pending') return 'none';
    const left = t.deadline - now;
    if (left <= HOUR) return 'critical';
    if (left <= DAY) return 'urgent';
    return 'normal';
  }
  function elapsedPct(t, now) {
    const span = t.deadline - t.createdAt;
    if (span <= 0) return 100;
    return Math.min(100, Math.max(0, ((now - t.createdAt) / span) * 100));
  }
  function sortTasks(list, now, key = state.sort) {
    const rank = (t) => ({ overdue: 0, pending: 1, completed: 2 })[statusOf(t, now)];
    const byDeadline = (a, b) => a.deadline - b.deadline;
    const byPriority = (a, b) => PRIORITIES[b.priority].weight - PRIORITIES[a.priority].weight;
    const comparators = {
      deadline: (a, b) => rank(a) - rank(b) || byDeadline(a, b) || byPriority(a, b),
      priority: (a, b) => (rank(a) === 2) - (rank(b) === 2) || byPriority(a, b) || byDeadline(a, b),
      created: (a, b) => b.createdAt - a.createdAt,
    };
    return [...list].sort(comparators[key] || comparators.deadline);
  }
  function computeStats(now) {
    const s = {
      total: 0, pending: 0, completed: 0, overdue: 0,
      urgent: 0, critical: 0, soon: 0, dueWeek: 0, completedToday: 0,
      byPriority: { high: { total: 0, done: 0 }, medium: { total: 0, done: 0 }, low: { total: 0, done: 0 } },
    };
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    for (const t of state.tasks) {
      const st = statusOf(t, now);
      s.total++;
      s[st]++;
      s.byPriority[t.priority].total++;
      if (st === 'completed') {
        s.byPriority[t.priority].done++;
        if (t.completedAt >= startOfDay.getTime()) s.completedToday++;
      }
      if (st === 'pending') {
        const left = t.deadline - now;
        if (left <= HOUR) s.critical++;
        if (left <= DAY) s.urgent++;
        else if (left <= 3 * DAY) s.soon++;
        if (left <= 7 * DAY) s.dueWeek++;
      }
    }
    s.rate = s.total ? Math.round((s.completed / s.total) * 100) : 0;
    s.panic = Math.min(100, s.overdue * 25 + s.urgent * 15 + s.critical * 10 + s.soon * 5);
    return s;
  }
  function panicLevel(score) {
    if (score === 0) return { key: 'zen', label: 'Zen', desc: 'No pressure on the horizon.' };
    if (score < 35) return { key: 'calm', label: 'Calm', desc: 'A few things ahead — keep a steady pace.' };
    if (score < 70) return { key: 'alert', label: 'Alert', desc: 'Deadlines are closing in. Prioritize now.' };
    return { key: 'panic', label: 'Panic', desc: 'Red zone. Open Focus Mode and go one by one.' };
  }
  function alertTasks(now) {
    return sortTasks(
      state.tasks.filter((t) => !t.completed && t.deadline - now <= DAY),
      now,
      'deadline',
    );
  }

  /* ---------- Shared templates ---------- */
  function prioBadge(p) {
    return `<span class="badge prio-${p}"><span class="dot"></span>${PRIORITIES[p].label}</span>`;
  }
  function statusLabel(t, now) {
    const st = statusOf(t, now);
    if (st === 'completed') return '<span class="status status-completed">COMPLETED</span>';
    if (st === 'overdue') return '<span class="status status-overdue">OVERDUE</span>';
    const u = urgencyOf(t, now);
    if (u === 'critical') return '<span class="status status-critical">UNDER 1 HOUR</span>';
    if (u === 'urgent') return '<span class="status status-urgent">DUE SOON</span>';
    return '<span class="status status-pending">ON TRACK</span>';
  }
  function countdownHTML(t, now, withSeconds = false) {
    const st = statusOf(t, now);
    if (st === 'completed') {
      return `<span class="cd-note done">${icon('circleCheck', 18)}Completed${t.completedAt ? ` · ${fmtDeadline(t.completedAt)}` : ''}</span>`;
    }
    if (st === 'overdue') {
      return `<span class="cd-note overdue">${icon('alert', 18)}Overdue by ${shortDuration(now - t.deadline)}</span>`;
    }
    const p = durationParts(t.deadline - now);
    const segs = [[p.d, 'days'], [p.h, 'hrs'], [p.m, 'min']];
    if (withSeconds) segs.push([p.s, 'sec']);
    return segs.map(([v, label]) => `<span class="cd-seg"><b>${pad(v)}</b><small>${label}</small></span>`).join('');
  }
  function shortLabel(t, now) {
    const st = statusOf(t, now);
    if (st === 'completed') return 'Done';
    if (st === 'overdue') return `${shortDuration(now - t.deadline)} late`;
    return shortDuration(t.deadline - now);
  }
  function shortClass(t, now) {
    const st = statusOf(t, now);
    if (st === 'overdue') return 'is-overdue';
    const u = urgencyOf(t, now);
    return u === 'critical' ? 'is-critical' : u === 'urgent' ? 'is-urgent' : '';
  }
  function upcomingItem(t, now) {
    return `<li><button class="up-item" data-action="edit" data-id="${esc(t.id)}" aria-label="Edit ${esc(t.title)}">
      <span class="dot" style="--c: var(--${t.priority})"></span>
      <span class="up-main"><span class="up-title">${esc(t.title)}</span><span class="up-date">${fmtDeadline(t.deadline)}</span></span>
      <span class="up-count ${shortClass(t, now)}" data-short="${esc(t.id)}">${shortLabel(t, now)}</span>
    </button></li>`;
  }
  function emptyState({ title, text, actions = '', compact = false }) {
    return `<div class="empty ${compact ? 'compact' : ''}">
      <img src="./img/empty.png" alt="" width="240" height="240">
      <h3>${title}</h3>
      <p>${text}</p>
      ${actions ? `<div class="empty-actions">${actions}</div>` : ''}
    </div>`;
  }
  const newTaskBtn = (label = 'Create your first task') =>
    `<button class="btn btn-primary" data-action="new-task">${icon('plus', 16)}${label}</button>`;
  const samplesBtn = `<button class="btn btn-ghost" data-action="load-samples">${icon('layers', 16)}Load sample tasks</button>`;

  /* ---------- Dashboard ---------- */
  function greeting(now) {
    const h = new Date(now).getHours();
    if (h < 5) return 'Burning the midnight oil';
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 22) return 'Good evening';
    return 'Working late';
  }
  function motivation(s, now) {
    const quote = QUOTES[Math.floor(now / DAY) % QUOTES.length];
    if (s.total === 0) return { title: 'A clean slate. Let’s plan your first win.', sub: 'Add a task with a deadline and Panic Mode will keep the clock for you.' };
    if (s.overdue > 0) return { title: `${plural(s.overdue, 'task')} overdue — let’s recover.`, sub: 'Reschedule what’s realistic, then knock out the rest one at a time.' };
    if (s.pending === 0) return { title: 'Everything’s done. Seriously impressive.', sub: 'Take a breather — or line up what’s next.' };
    if (s.urgent > 0) return { title: `${plural(s.urgent, 'deadline')} in the next 24 hours.`, sub: quote };
    return { title: quote, sub: `${plural(s.pending, 'active task')} · ${s.rate}% complete overall.` };
  }
  function bannerHTML(s, now) {
    if (s.overdue > 0) {
      const oldest = sortTasks(state.tasks.filter((t) => statusOf(t, now) === 'overdue'), now, 'deadline')[0];
      return `<section class="banner is-danger" role="status">
        <span class="banner-icon">${icon('alert', 20)}</span>
        <p class="banner-text"><strong>${plural(s.overdue, 'task')} past deadline</strong><span>“${esc(oldest.title)}” is <b data-short="${esc(oldest.id)}">${shortLabel(oldest, now)}</b>.</span></p>
        <button class="btn btn-sm btn-ghost" data-action="filter" data-filter="overdue">Review overdue</button>
      </section>`;
    }
    if (s.urgent > 0) {
      const next = sortTasks(state.tasks.filter((t) => statusOf(t, now) === 'pending'), now, 'deadline')[0];
      return `<section class="banner" role="status">
        <span class="banner-icon">${icon('clock', 20)}</span>
        <p class="banner-text"><strong>Heads up — ${plural(s.urgent, 'deadline')} within 24 hours</strong><span>“${esc(next.title)}” is due in <b data-short="${esc(next.id)}">${shortLabel(next, now)}</b>.</span></p>
        <button class="btn btn-sm btn-ghost" data-action="goto" data-view="focus">${icon('target', 16)}Enter Focus Mode</button>
      </section>`;
    }
    return '';
  }
  function statCard({ label, value, sub, iconName, color, filter, i }) {
    return `<button class="card stat" style="--c: var(--${color}); --i: ${i}" data-action="filter" data-filter="${filter}" aria-label="${label}: ${value}. View tasks">
      <span class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon">${icon(iconName, 18)}</span></span>
      <span class="stat-value">${value}</span>
      <span class="stat-sub">${sub}</span>
    </button>`;
  }
  function donutSVG(counts, total) {
    const r = 15.9155;
    let offset = 25;
    let segments = '';
    for (const p of ['high', 'medium', 'low']) {
      const pct = total ? (counts[p] / total) * 100 : 0;
      if (pct > 0) {
        const gap = pct >= 100 ? 0 : 1.2;
        segments += `<circle cx="21" cy="21" r="${r}" fill="none" stroke="var(--${p})" stroke-width="4.5" stroke-dasharray="${Math.max(pct - gap, 0.5)} ${100 - pct + gap}" stroke-dashoffset="${offset}"/>`;
        offset -= pct;
      }
    }
    const label = total
      ? `Priority distribution: ${counts.high} high, ${counts.medium} medium, ${counts.low} low`
      : 'No tasks to chart yet';
    return `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="${label}">
      <circle cx="21" cy="21" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="4.5"/>${segments}
    </svg>`;
  }
  function chartCard() {
    const scope = state.chartScope;
    const counts = { high: 0, medium: 0, low: 0 };
    for (const t of state.tasks) if (scope === 'all' || !t.completed) counts[t.priority]++;
    const total = counts.high + counts.medium + counts.low;
    return `<section class="card chart-card">
      <div class="card-head">
        <h3 class="card-title">Priority mix</h3>
        <div class="mini-toggle" role="group" aria-label="Chart scope">
          <button data-action="chart-scope" data-scope="active" aria-pressed="${scope === 'active'}">Open</button>
          <button data-action="chart-scope" data-scope="all" aria-pressed="${scope === 'all'}">All</button>
        </div>
      </div>
      <div class="chart-body">
        <div class="donut-wrap">${donutSVG(counts, total)}
          <div class="donut-center"><strong>${total}</strong><span>${scope === 'all' ? 'total tasks' : 'open tasks'}</span></div>
        </div>
        <ul class="legend">
          ${['high', 'medium', 'low'].map((p) => `<li><span class="dot" style="--c: var(--${p})"></span><span>${PRIORITIES[p].label}</span><strong>${counts[p]}</strong><span class="muted">${total ? Math.round((counts[p] / total) * 100) : 0}%</span></li>`).join('')}
        </ul>
      </div>
    </section>`;
  }
  function renderDashboard(now) {
    const s = computeStats(now);
    const m = motivation(s, now);
    const level = panicLevel(s.panic);
    const upcoming = sortTasks(state.tasks.filter((t) => statusOf(t, now) === 'pending'), now, 'deadline').slice(0, 6);

    const prioRows = ['high', 'medium', 'low'].map((p) => {
      const b = s.byPriority[p];
      const pct = b.total ? (b.done / b.total) * 100 : 0;
      return `<div class="prio-row" style="--c: var(--${p})"><span><span class="dot"></span>${PRIORITIES[p].label}</span><span class="bar"><span style="width:${pct}%"></span></span><span>${b.done}/${b.total}</span></div>`;
    }).join('');

    let upcomingBody;
    if (s.total === 0) {
      upcomingBody = emptyState({ title: 'No deadlines yet', text: 'Your upcoming deadlines will line up here with live countdowns.', actions: newTaskBtn() + samplesBtn, compact: true });
    } else if (!upcoming.length) {
      upcomingBody = `<p class="muted">${s.overdue ? 'Nothing upcoming — but you have overdue tasks to clear.' : 'Nothing upcoming. Every open deadline is handled.'}</p>`;
    } else {
      upcomingBody = `<ul class="up-list">${upcoming.map((t) => upcomingItem(t, now)).join('')}</ul>`;
    }

    return `
      <section class="card hero">
        <div>
          <p class="eyebrow">${icon('bolt', 14)}${greeting(now)}</p>
          <h2>${esc(m.title)}</h2>
          <p>${esc(m.sub)}</p>
          <div class="hero-actions">
            ${newTaskBtn('New task')}
            <button class="btn btn-ghost" data-action="goto" data-view="focus">${icon('target', 16)}Focus Mode</button>
          </div>
        </div>
        <div class="panic-meter" data-level="${level.key}">
          <div class="meter-top"><span class="meter-label">Panic level</span><span class="muted">${s.panic}/100</span></div>
          <div class="meter-level">${level.label}</div>
          <div class="meter-track" role="meter" aria-label="Panic level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.panic}"><span class="meter-mask" style="width:${100 - s.panic}%"></span></div>
          <p class="meter-desc">${level.desc}</p>
        </div>
      </section>
      ${bannerHTML(s, now)}
      <section class="stats" aria-label="Task statistics">
        ${statCard({ label: 'Total tasks', value: s.total, sub: `${s.dueWeek} due this week`, iconName: 'layers', color: 'primary', filter: 'all', i: 0 })}
        ${statCard({ label: 'Pending', value: s.pending, sub: s.urgent ? `${s.urgent} due within 24h` : 'Nothing due within 24h', iconName: 'hourglass', color: 'medium', filter: 'pending', i: 1 })}
        ${statCard({ label: 'Completed', value: s.completed, sub: `${s.rate}% completion rate`, iconName: 'circleCheck', color: 'done', filter: 'completed', i: 2 })}
        ${statCard({ label: 'Overdue', value: s.overdue, sub: s.overdue ? 'Needs attention now' : 'All on track', iconName: 'alert', color: 'high', filter: 'overdue', i: 3 })}
      </section>
      <section class="dash-grid">
        <section class="card span-2">
          <div class="card-head"><h3 class="card-title">Completion progress</h3><span class="pill">${s.completed} of ${s.total} done</span></div>
          <div class="progress-row">
            <span class="progress-pct">${s.rate}<small>%</small></span>
            <div class="progress-track" role="progressbar" aria-label="Tasks completed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.rate}"><div class="progress-fill" style="width:${s.rate}%"></div></div>
          </div>
          <div class="facts">
            <div><strong>${s.completedToday}</strong><span>Completed today</span></div>
            <div><strong>${s.urgent}</strong><span>Due in 24 hours</span></div>
            <div><strong>${s.dueWeek}</strong><span>Due in 7 days</span></div>
          </div>
          <div class="prio-progress" aria-label="Completion by priority">${prioRows}</div>
        </section>
        ${chartCard()}
        <section class="card span-3">
          <div class="card-head"><h3 class="card-title">Upcoming deadlines</h3>${upcoming.length ? '<button class="link-btn" data-action="goto" data-view="tasks">View all tasks</button>' : ''}</div>
          ${upcomingBody}
        </section>
      </section>`;
  }

  /* ---------- Tasks ---------- */
  function taskCard(t, now, i) {
    const st = statusOf(t, now);
    const u = urgencyOf(t, now);
    const classes = ['task-card', `prio-${t.priority}`, `is-${st}`];
    if (u === 'urgent') classes.push('is-urgent');
    if (u === 'critical') classes.push('is-urgent', 'is-critical');
    const id = esc(t.id);
    const title = esc(t.title);
    return `<article class="${classes.join(' ')}" data-card="${id}" style="--i: ${Math.min(i, 12)}">
      <div class="task-top">${prioBadge(t.priority)}${statusLabel(t, now)}</div>
      <div class="task-body">
        <h3 class="task-title">${title}</h3>
        ${t.description ? `<p class="task-desc">${esc(t.description)}</p>` : ''}
      </div>
      <div class="countdown" role="timer" aria-label="Time remaining" data-countdown="${id}">${countdownHTML(t, now)}</div>
      <div class="task-foot">
        <div class="task-meta">${icon('calendar', 14)}<span>${fmtDeadline(t.deadline)}</span></div>
        ${st !== 'completed' ? `<div class="time-bar" title="Time used since created"><span data-timebar="${id}" style="width:${elapsedPct(t, now)}%"></span></div>` : ''}
      </div>
      <div class="task-actions">
        <button class="btn btn-sm ${st === 'completed' ? 'btn-ghost' : 'btn-complete'}" data-action="toggle" data-id="${id}">
          ${icon(st === 'completed' ? 'undo' : 'check', 16)}${st === 'completed' ? 'Reopen' : 'Mark complete'}
        </button>
        <button class="icon-btn icon-btn-sm" data-action="edit" data-id="${id}" aria-label="Edit ${title}" title="Edit">${icon('edit', 16)}</button>
        <button class="icon-btn icon-btn-sm danger" data-action="delete" data-id="${id}" aria-label="Delete ${title}" title="Delete">${icon('trash', 16)}</button>
      </div>
    </article>`;
  }
  function renderTasks(now) {
    const s = computeStats(now);
    const q = state.search.trim().toLowerCase();
    let list = state.tasks.filter((t) => state.filter === 'all' || statusOf(t, now) === state.filter);
    if (q) list = list.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
    list = sortTasks(list, now);

    const tabs = [['all', 'All tasks', s.total], ['pending', 'Pending', s.pending], ['completed', 'Completed', s.completed], ['overdue', 'Overdue', s.overdue]];
    const toolbar = `<section class="toolbar">
      <div class="tabs" role="group" aria-label="Filter tasks">
        ${tabs.map(([key, label, count]) => `<button class="tab" data-action="filter" data-filter="${key}" aria-pressed="${state.filter === key}">${label}<span class="tab-count">${count}</span></button>`).join('')}
      </div>
      <label class="sort">Sort by
        <select class="select" id="sortSelect">
          <option value="deadline" ${state.sort === 'deadline' ? 'selected' : ''}>Nearest deadline</option>
          <option value="priority" ${state.sort === 'priority' ? 'selected' : ''}>Priority (high first)</option>
          <option value="created" ${state.sort === 'created' ? 'selected' : ''}>Recently added</option>
        </select>
      </label>
    </section>`;
    const note = q
      ? `<p class="result-note">${plural(list.length, 'result')} for “${esc(state.search.trim())}” <button class="link-btn" data-action="clear-search">Clear search</button></p>`
      : '';

    let body;
    if (state.tasks.length === 0) {
      body = `<section class="card">${emptyState({ title: 'No deadlines yet', text: 'Add your first task with a deadline — Panic Mode will count it down and warn you before it’s too late.', actions: newTaskBtn() + samplesBtn })}</section>`;
    } else if (!list.length) {
      const messages = {
        overdue: ['Nothing overdue', 'You’re on top of every deadline. Keep it that way.'],
        completed: ['No completed tasks yet', 'Your first win is one click away.'],
        pending: ['No pending tasks', 'Everything is either done or overdue.'],
        all: ['No tasks', 'Add a task to get started.'],
      };
      const [title, text] = q ? [`No tasks match “${esc(state.search.trim())}”`, 'Try a different keyword or clear the search.'] : messages[state.filter];
      const action = q
        ? '<button class="btn btn-ghost" data-action="clear-search">Clear search</button>'
        : '<button class="btn btn-ghost" data-action="filter" data-filter="all">Show all tasks</button>';
      body = `<section class="card">${emptyState({ title, text, actions: action, compact: true })}</section>`;
    } else {
      body = `<section class="task-grid" aria-label="Tasks">${list.map((t, i) => taskCard(t, now, i)).join('')}</section>`;
    }
    return toolbar + note + body;
  }

  /* ---------- Focus ---------- */
  function renderFocus(now) {
    const queue = sortTasks(state.tasks.filter((t) => !t.completed), now, 'deadline');
    const t = queue[0];
    if (!t) {
      const content = state.tasks.length
        ? emptyState({ title: 'Nothing left to focus on', text: 'Every task is complete. Line up the next one when you’re ready.', actions: newTaskBtn('New task') })
        : emptyState({ title: 'Focus Mode is waiting', text: 'Add a task and this screen will spotlight your most urgent deadline with a live countdown.', actions: newTaskBtn() + samplesBtn });
      return `<section class="card">${content}</section>`;
    }
    const st = statusOf(t, now);
    const u = urgencyOf(t, now);
    const classes = ['card', 'focus-card', `prio-${t.priority}`];
    if (u === 'urgent' || u === 'critical') classes.push('is-urgent');
    if (u === 'critical') classes.push('is-critical');
    const id = esc(t.id);
    return `<section class="focus-wrap">
      <article class="${classes.join(' ')}">
        <div class="focus-top"><span class="eyebrow">${icon('target', 14)}Most urgent task</span><span style="display:flex;gap:8px">${prioBadge(t.priority)}${statusLabel(t, now)}</span></div>
        <h2>${esc(t.title)}</h2>
        ${t.description ? `<p class="focus-desc">${esc(t.description)}</p>` : ''}
        <div class="countdown focus-countdown" role="timer" aria-label="Time remaining" data-countdown="${id}" data-seconds="1">${countdownHTML(t, now, true)}</div>
        <div class="focus-meta">${icon('calendar', 16)}${st === 'overdue' ? 'Was due' : 'Due'} ${fmtDeadline(t.deadline)}</div>
        <div class="focus-actions">
          <button class="btn btn-primary" data-action="toggle" data-id="${id}">${icon('check', 16)}Mark complete</button>
          <button class="btn btn-ghost" data-action="edit" data-id="${id}">${icon('edit', 16)}${st === 'overdue' ? 'Reschedule' : 'Edit task'}</button>
        </div>
      </article>
      <aside class="card">
        <div class="card-head"><h3 class="card-title">Up next</h3><span class="pill">${plural(queue.length - 1, 'more')}</span></div>
        ${queue.length > 1 ? `<ul class="up-list">${queue.slice(1, 6).map((q) => upcomingItem(q, now)).join('')}</ul>` : '<p class="muted">This is your last open task. Finish strong.</p>'}
        <p class="focus-tip">Silence notifications, set a 25-minute timer, and work only on this task. When it’s done, the next one slides in automatically.</p>
      </aside>
    </section>`;
  }

  /* ---------- Rendering ---------- */
  const viewEl = $('#view');
  let lastSignature = '';
  let prevMeta = new Map();
  let animTimer;

  const metaKey = (t, now) => `${statusOf(t, now)}:${urgencyOf(t, now)}`;
  const signature = (now) => state.tasks.map((t) => `${t.id}:${metaKey(t, now)}`).join('|') + `|${new Date(now).toDateString()}`;

  function render({ animate = false } = {}) {
    const now = Date.now();
    const renderers = { dashboard: renderDashboard, tasks: renderTasks, focus: renderFocus };
    viewEl.innerHTML = renderers[state.view](now);
    if (animate) {
      viewEl.classList.remove('animate-in');
      void viewEl.offsetWidth;
      viewEl.classList.add('animate-in');
      clearTimeout(animTimer);
      animTimer = setTimeout(() => viewEl.classList.remove('animate-in'), 1400);
    }
    updateChrome(now);
    lastSignature = signature(now);
    prevMeta = new Map(state.tasks.map((t) => [t.id, metaKey(t, now)]));
  }

  function updateChrome(now) {
    const s = computeStats(now);
    $$('[data-view-link]').forEach((btn) => {
      const active = btn.dataset.view === state.view;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    $('#viewTitle').textContent = VIEWS[state.view].title;
    const subs = {
      dashboard: longDateFmt.format(now),
      tasks: `${plural(s.total, 'task')} · ${s.pending + s.overdue} open`,
      focus: 'One task. Full attention.',
    };
    $('#viewSub').textContent = subs[state.view];
    $('#navTaskCount').textContent = s.pending + s.overdue;

    const alerts = alertTasks(now);
    const badge = $('#bellBadge');
    badge.hidden = alerts.length === 0;
    badge.textContent = alerts.length > 9 ? '9+' : String(alerts.length);
    $('#bellBtn').setAttribute('aria-label', `Deadline alerts (${alerts.length})`);
    if (!$('#alertsPanel').hidden) renderAlerts(now);

    document.title = s.overdue ? `(${s.overdue}) Panic Mode – Smart Deadline Planner` : 'Panic Mode – Smart Deadline Planner';
  }

  function renderAlerts(now) {
    const items = alertTasks(now);
    $('#alertsPanel').innerHTML = `<div class="alerts-head"><span>Deadline alerts</span><span class="muted">${items.length}</span></div>` +
      (items.length
        ? items.map((t) => {
            const overdue = statusOf(t, now) === 'overdue';
            return `<button class="alert-item ${overdue ? 'is-overdue' : 'is-soon'}" data-action="reveal" data-id="${esc(t.id)}">
              <span class="ai-icon">${icon(overdue ? 'alert' : 'clock', 16)}</span>
              <span class="ai-body"><span class="ai-title">${esc(t.title)}</span><span class="ai-meta">${overdue ? `Overdue by ${shortDuration(now - t.deadline)}` : `Due in ${shortDuration(t.deadline - now)}`}</span></span>
            </button>`;
          }).join('')
        : '<p class="alert-empty">No deadlines in the next 24 hours. Breathe easy.</p>');
  }

  /* ---------- Live clock ---------- */
  function announceTransitions(now) {
    for (const t of state.tasks) {
      const prev = prevMeta.get(t.id);
      const cur = metaKey(t, now);
      if (!prev || prev === cur) continue;
      if (cur.startsWith('overdue') && prev.startsWith('pending')) toast(`“${t.title}” is now overdue.`, 'error');
      else if (cur === 'pending:critical' && prev !== 'pending:critical') toast(`Less than 1 hour left for “${t.title}”.`, 'warn');
      else if (cur === 'pending:urgent' && prev === 'pending:normal') toast(`“${t.title}” is due within 24 hours.`, 'warn');
    }
  }

  let tickCount = 0;
  function tick() {
    const now = Date.now();
    tickCount++;
    if (signature(now) !== lastSignature) {
      announceTransitions(now);
      render();
      return;
    }
    $$('[data-countdown]').forEach((el) => {
      const t = byId(el.dataset.countdown);
      if (t) el.innerHTML = countdownHTML(t, now, el.dataset.seconds === '1');
    });
    $$('[data-short]').forEach((el) => {
      const t = byId(el.dataset.short);
      if (t) el.textContent = shortLabel(t, now);
    });
    $$('[data-timebar]').forEach((el) => {
      const t = byId(el.dataset.timebar);
      if (t) el.style.width = `${elapsedPct(t, now)}%`;
    });
    if (tickCount % 30 === 0 && !$('#alertsPanel').hidden) renderAlerts(now);
  }

  /* ---------- Toasts ---------- */
  const TOAST_ICONS = { success: 'circleCheck', warn: 'clock', error: 'alert', info: 'info' };
  function toast(message, type = 'info', action) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<span class="toast-icon">${icon(TOAST_ICONS[type], 18)}</span><p></p>`;
    el.querySelector('p').textContent = message;
    if (action) {
      const btn = document.createElement('button');
      btn.className = 'link-btn';
      btn.textContent = action.label;
      btn.addEventListener('click', () => { action.onClick(); dismiss(); });
      el.appendChild(btn);
    }
    const close = document.createElement('button');
    close.className = 'icon-btn icon-btn-sm';
    close.style.cssText = 'width:28px;height:28px;border:0;background:none';
    close.setAttribute('aria-label', 'Dismiss');
    close.innerHTML = icon('x', 14);
    close.addEventListener('click', () => dismiss());
    el.appendChild(close);
    $('#toasts').appendChild(el);
    const timer = setTimeout(dismiss, action ? 6000 : 4000);
    function dismiss() {
      clearTimeout(timer);
      if (!el.isConnected || el.classList.contains('leaving')) return;
      el.classList.add('leaving');
      el.addEventListener('animationend', () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 400);
    }
    const all = $$('.toast');
    if (all.length > 4) all[0].remove();
  }

  /* ---------- Task dialog ---------- */
  const taskDialog = $('#taskDialog');
  const form = $('#taskForm');
  const fTitle = $('#fTitle');
  const fDesc = $('#fDesc');
  const fDeadline = $('#fDeadline');

  function defaultDeadline() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(17, 0, 0, 0);
    return d.getTime();
  }
  function updateCounters() {
    $('#cTitle').textContent = `${fTitle.value.length}/${LIMITS.title}`;
    $('#cDesc').textContent = `${fDesc.value.length}/${LIMITS.description}`;
  }
  function setError(field, input, message) {
    $(`#e${field}`).textContent = message || '';
    if (input) {
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }
  function clearErrors() {
    setError('Title', fTitle, '');
    setError('Desc', fDesc, '');
    setError('Priority', null, '');
    setError('Deadline', fDeadline, '');
  }
  function openTaskDialog(id) {
    const t = id ? byId(id) : null;
    if (id && !t) return;
    closeAlerts();
    state.editingId = t ? t.id : null;
    form.reset();
    clearErrors();
    $('#taskDialogTitle').textContent = t ? 'Edit task' : 'New task';
    $('#taskDialogSub').textContent = t ? 'Update details, priority, or reschedule.' : 'Give it a deadline — we’ll handle the countdown.';
    $('#submitBtn').textContent = t ? 'Save changes' : 'Create task';
    fTitle.value = t ? t.title : '';
    fDesc.value = t ? t.description : '';
    form.elements.priority.value = t ? t.priority : 'medium';
    fDeadline.value = toLocalInput(t ? t.deadline : defaultDeadline());
    fDeadline.min = toLocalInput(Date.now());
    updateCounters();
    taskDialog.showModal();
    fTitle.focus();
  }
  function quickDeadline(kind) {
    const now = new Date();
    const d = new Date(now);
    if (kind === '3h') return now.getTime() + 3 * HOUR;
    if (kind === 'tonight') {
      d.setHours(23, 59, 0, 0);
      if (d.getTime() - now.getTime() < 30 * MIN) d.setDate(d.getDate() + 1);
      return d.getTime();
    }
    if (kind === 'tomorrow') {
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return d.getTime();
    }
    if (kind === 'week') {
      d.setDate(d.getDate() + 7);
      d.setSeconds(0, 0);
      return d.getTime();
    }
    return defaultDeadline();
  }

  form.addEventListener('input', (e) => {
    if (e.target === fTitle || e.target === fDesc) updateCounters();
    if (e.target === fTitle && fTitle.value.trim()) setError('Title', fTitle, '');
    if (e.target === fDeadline) setError('Deadline', fDeadline, '');
  });
  form.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-quick]');
    if (!chip) return;
    fDeadline.value = toLocalInput(quickDeadline(chip.dataset.quick));
    setError('Deadline', fDeadline, '');
  });
  // The artifact frame is sandboxed without allow-forms, so native submit never fires.
  form.addEventListener('submit', (e) => { e.preventDefault(); saveTask(); });
  $('#submitBtn').addEventListener('click', saveTask);
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.nativeEvent?.isComposing || e.isComposing || e.keyCode === 229) return;
    if (e.target.tagName !== 'INPUT' || e.target.type === 'radio') return;
    e.preventDefault();
    saveTask();
  });
  function saveTask() {
    const now = Date.now();
    const editing = state.editingId ? byId(state.editingId) : null;
    const title = fTitle.value.trim().replace(/\s+/g, ' ');
    const description = fDesc.value.trim();
    const priority = form.elements.priority.value;
    const raw = fDeadline.value;
    const parsed = parseLocalInput(raw);
    const errors = {};

    if (!title) errors.Title = 'Give your task a title.';
    else if (title.length > LIMITS.title) errors.Title = `Keep the title under ${LIMITS.title} characters.`;
    if (description.length > LIMITS.description) errors.Desc = `Keep the description under ${LIMITS.description} characters.`;
    if (!PRIORITIES[priority]) errors.Priority = 'Choose a priority.';

    let deadline = parsed;
    if (parsed === null) {
      errors.Deadline = 'Pick a valid date and time.';
    } else {
      const unchanged = editing && toLocalInput(editing.deadline) === raw;
      if (unchanged) deadline = editing.deadline;
      if (deadline <= now && !unchanged && !(editing && editing.completed)) {
        errors.Deadline = 'That time has already passed — choose a future deadline.';
      } else if (deadline > now + MAX_FUTURE) {
        errors.Deadline = 'Keep deadlines within the next 5 years.';
      }
    }

    setError('Title', fTitle, errors.Title);
    setError('Desc', fDesc, errors.Desc);
    setError('Priority', null, errors.Priority);
    setError('Deadline', fDeadline, errors.Deadline);
    if (Object.keys(errors).length) {
      const first = { Title: fTitle, Desc: fDesc, Deadline: fDeadline }[Object.keys(errors)[0]];
      if (first) first.focus();
      return;
    }

    if (editing) {
      Object.assign(editing, { title, description, priority, deadline, updatedAt: now });
      if (editing.createdAt >= deadline) editing.createdAt = now;
      toast('Task updated.', 'success');
    } else {
      const task = { id: uid(), title, description, priority, deadline, completed: false, completedAt: null, createdAt: now, updatedAt: now };
      state.tasks.push(task);
      const left = deadline - now;
      toast(left <= DAY ? `Task created — due in ${shortDuration(left)}. It’s on your radar.` : 'Task created. The countdown has started.', left <= DAY ? 'warn' : 'success');
    }
    persist();
    taskDialog.close();
    render();
  }
  taskDialog.addEventListener('click', (e) => { if (e.target === taskDialog) taskDialog.close(); });
  taskDialog.addEventListener('close', () => { state.editingId = null; });

  /* ---------- Delete ---------- */
  const confirmDialog = $('#confirmDialog');
  function confirmDelete(id) {
    const t = byId(id);
    if (!t) return;
    state.deletingId = id;
    $('#confirmText').textContent = `“${t.title}” will be permanently removed from your planner.`;
    confirmDialog.returnValue = '';
    confirmDialog.showModal();
  }
  confirmDialog.addEventListener('click', (e) => {
    if (e.target === confirmDialog) return confirmDialog.close('cancel');
    const btn = e.target.closest('[data-confirm]');
    if (btn) confirmDialog.close(btn.dataset.confirm);
  });
  confirmDialog.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
  confirmDialog.addEventListener('close', () => {
    const id = state.deletingId;
    state.deletingId = null;
    if (confirmDialog.returnValue !== 'confirm' || !id) return;
    const index = state.tasks.findIndex((t) => t.id === id);
    if (index === -1) return;
    const [removed] = state.tasks.splice(index, 1);
    persist();
    render();
    toast(`Deleted “${removed.title}”.`, 'info', {
      label: 'Undo',
      onClick: () => {
        if (byId(removed.id)) return;
        state.tasks.splice(Math.min(index, state.tasks.length), 0, removed);
        persist();
        render();
      },
    });
  });

  /* ---------- Actions ---------- */
  function toggleComplete(id) {
    const t = byId(id);
    if (!t) return;
    const now = Date.now();
    t.completed = !t.completed;
    t.completedAt = t.completed ? now : null;
    t.updatedAt = now;
    persist();
    render();
    if (t.completed) {
      const card = $(`[data-card="${CSS.escape(id)}"]`);
      if (card) card.classList.add('just-done');
      const remaining = state.tasks.filter((x) => !x.completed).length;
      toast(remaining ? `Nice! “${t.title}” is done. ${plural(remaining, 'task')} to go.` : 'All tasks complete. Outstanding work!', 'success');
    } else {
      toast(`“${t.title}” reopened.`, t.deadline <= now ? 'warn' : 'info');
    }
  }
  function setView(view, { animate = true } = {}) {
    if (!VIEWS[view]) return;
    state.view = view;
    render({ animate });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function reveal(id) {
    closeAlerts();
    state.filter = 'all';
    state.search = '';
    $('#globalSearch').value = '';
    state.view = 'tasks';
    render();
    const card = $(`[data-card="${CSS.escape(id)}"]`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.classList.add('flash');
      setTimeout(() => card.classList.remove('flash'), 1900);
    }
  }
  function loadSamples() {
    const now = Date.now();
    const make = (title, description, priority, offset, completed = false) => ({
      id: uid(), title, description, priority,
      deadline: now + offset,
      completed, completedAt: completed ? now - HOUR : null,
      createdAt: now - 2 * DAY, updatedAt: now,
    });
    state.tasks.push(
      make('Submit physics lab report', 'Final write-up with error analysis and graphs. Upload as PDF to the course portal.', 'high', 5 * HOUR + 20 * MIN),
      make('Pitch deck review with Maya', 'Tighten the market slide and rehearse the three-minute version.', 'high', 26 * HOUR),
      make('Pay electricity bill', 'Pay before the late fee kicks in.', 'medium', 50 * MIN),
      make('Read chapters 4–5 for seminar', 'Take notes on the key arguments for Thursday’s discussion.', 'medium', 3 * DAY + 4 * HOUR),
      make('Renew library books', '', 'low', 6 * DAY),
      make('Draft newsletter intro', 'Two short paragraphs on the product update.', 'low', -3 * HOUR),
      make('Book dentist appointment', '', 'low', 2 * DAY, true),
    );
    persist();
    render({ animate: true });
    toast('Sample tasks added — edit or delete them anytime.', 'success');
  }

  /* ---------- Alerts panel ---------- */
  function toggleAlerts() {
    const panel = $('#alertsPanel');
    const open = panel.hidden;
    panel.hidden = !open;
    $('#bellBtn').setAttribute('aria-expanded', String(open));
    if (open) renderAlerts(Date.now());
  }
  function closeAlerts() {
    $('#alertsPanel').hidden = true;
    $('#bellBtn').setAttribute('aria-expanded', 'false');
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.bell-wrap')) closeAlerts();
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const { action, id } = el.dataset;
    switch (action) {
      case 'new-task': openTaskDialog(); break;
      case 'edit': openTaskDialog(id); break;
      case 'toggle': toggleComplete(id); break;
      case 'delete': confirmDelete(id); break;
      case 'goto': setView(el.dataset.view); break;
      case 'filter': {
        const changedView = state.view !== 'tasks';
        state.filter = el.dataset.filter;
        state.view = 'tasks';
        render({ animate: changedView });
        if (changedView) window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      }
      case 'clear-search':
        state.search = '';
        $('#globalSearch').value = '';
        render();
        break;
      case 'chart-scope': state.chartScope = el.dataset.scope; render(); break;
      case 'reveal': reveal(id); break;
      case 'toggle-alerts': toggleAlerts(); break;
      case 'close-dialog': taskDialog.close(); break;
      case 'load-samples': loadSamples(); break;
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'sortSelect') {
      state.sort = e.target.value;
      render();
    }
  });

  $('#globalSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    const changedView = state.view !== 'tasks';
    state.view = 'tasks';
    render({ animate: changedView });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAlerts();
    const typing = e.target.closest('input, textarea, select, [contenteditable="true"]');
    if (typing || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openTaskDialog(); }
    else if (e.key === '/') { e.preventDefault(); $('#globalSearch').focus(); }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) { state.tasks = loadTasks(); render(); }
  });

  /* ---------- Boot ---------- */
  $$('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 18); });
  render({ animate: true });
  setInterval(tick, 1000);
})();
