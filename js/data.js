/* Settings, the car feed (sample or live), formatting and derived figures. */
(function () {
  const W = (window.W = {});

  W.CAR = {
    model: 'Windsor EV', variant: 'Essence', batteryKWh: 38, araiKm: 332, acKw: 7.4,
    dcKw: 'about 45–50 kW', plugs: 'CCS2 (DC fast) and Type 2 (AC)', consumption: 14,
  };
  W.COLOURS = [
    { id: 'clay', name: 'Clay Beige', hex: '#b6a68b' },
    { id: 'turquoise', name: 'Turquoise Green', hex: '#5e7882' },
    { id: 'pearl', name: 'Pearl White', hex: '#e4e5e2' },
    { id: 'starburst', name: 'Starburst Black', hex: '#25272b' },
    { id: 'aurora', name: 'Aurora Silver', hex: '#a6aab0' },
    { id: 'glaze', name: 'Glaze Red', hex: '#8c2228' },
  ];

  const KEY = 'windsor.v1', FEEDKEY = 'windsor.feed.v1';
  const DEFAULTS = {
    v: 2, mode: 'sample', gistId: '', readToken: '',
    car: { name: 'My Windsor', colour: 'turquoise', photo: true, flip: false, topTurn: false },
    units: { pressure: 'psi', temp: 'C', distance: 'km', clock: '12' },
    theme: 'halo', haloLook: true, text: 'phone',
    price: 8, budget: null, homeKw: 7.4,
    refunds: [], imported: [], chargeEdits: {},
    maintenance: [], appointments: [], dealer: { name: '', phone: '', address: '', notes: '' },
    lease: null, business: { rate: 8, trips: [] },
    checks: { tyreDrop: true, tyreTarget: 2.48, lowSoc: 20, aux: true, unlocked: true },
    commands: { repo: '', token: '', on: false }, autoAsk: true, googleKey: '',
    climateAuto: { on: false, time: '08:10', days: [1, 2, 3, 4, 5] },
    rsa: '', homeLat: null, homeLon: null,
  };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.v === 1 && s.car && s.car.colour === 'clay') s.car.colour = 'turquoise'; // the old default
      if (s && !('haloLook' in s)) { s.theme = 'halo'; s.haloLook = true; } // move once to the new Halo look
      if (s && (s.v === 1 || s.v === 2)) return deepMerge(structuredClone(DEFAULTS), { ...s, v: 2 });
    } catch (e) { /* storage blocked or bad JSON: start fresh */ }
    return structuredClone(DEFAULTS);
  }
  function deepMerge(a, b) {
    for (const k in b) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) deepMerge(a[k], b[k]);
      else a[k] = b[k];
    }
    return a;
  }
  W.S = load();
  W.save = () => { try { localStorage.setItem(KEY, JSON.stringify(W.S)); } catch (e) { /* private mode */ } };
  W.resetAll = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(FEEDKEY); } catch (e) {} W.S = structuredClone(DEFAULTS); };
  W.paint = () => (W.COLOURS.find(c => c.id === W.S.car.colour) || W.COLOURS[0]).hex;

  /* ------------------------------------------------------------ formatting */
  const now = () => Date.now() / 1000;
  W.now = now;
  W.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (v, d = 0) => Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  W.nf = nf;
  W.km = (v, d = 0) => {
    if (v == null) return '—';
    return W.S.units.distance === 'mi' ? nf(v * 0.621371, d) + ' mi' : nf(v, d) + ' km';
  };
  W.kmNum = (v, d = 0) => v == null ? '—' : nf(W.S.units.distance === 'mi' ? v * 0.621371 : v, d);
  W.distUnit = () => W.S.units.distance === 'mi' ? 'mi' : 'km';
  W.temp = (c, unit = true) => {
    if (c == null) return '—';
    const f = W.S.units.temp === 'F';
    return nf(f ? c * 9 / 5 + 32 : c, 0) + (unit ? (f ? '°F' : '°C') : '°');
  };
  W.pressure = (bar, unit = true) => {
    if (bar == null) return '—';
    const u = W.S.units.pressure;
    const v = u === 'psi' ? nf(bar * 14.5038, 1) : u === 'kPa' ? nf(bar * 100, 0) : nf(bar, 2);
    return unit ? v + ' ' + u : v;
  };
  W.pUnit = () => W.S.units.pressure;
  W.money = (v, d) => v == null ? '—' : '₹' + nf(v, d ?? (Math.abs(v) < 100 ? 2 : 0));
  W.clock = t => new Date(t * 1000).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: W.S.units.clock === '12' }).replace(/\bam\b/, 'AM').replace(/\bpm\b/, 'PM');
  W.date = (t, opts) => new Date(t * 1000).toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'short', year: 'numeric' });
  W.ago = t => {
    if (!t) return 'never';
    const s = Math.max(0, now() - t);
    if (s < 60) return 'just now';
    if (s < 3600) { const m = Math.round(s / 60); return m + (m === 1 ? ' minute ago' : ' minutes ago'); }
    if (s < 86400) { const h = Math.round(s / 3600); return h + (h === 1 ? ' hour ago' : ' hours ago'); }
    const d = Math.round(s / 86400); return d + (d === 1 ? ' day ago' : ' days ago');
  };
  W.dur = s => {
    s = Math.max(0, Math.round(s / 60));
    const h = Math.floor(s / 60), m = s % 60;
    return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
  };
  // "3:38 PM and 7:40 PM", or "Mon 3:38 PM and Tue 2:16 AM" across days.
  W.between = (a, b) => {
    const wd = t => new Date(t * 1000).toLocaleDateString('en-IN', { weekday: 'short' }) + ' ';
    const same = W.dayKey(a) === W.dayKey(b);
    return `${same ? '' : wd(a)}${W.clock(a)} and ${same ? '' : wd(b)}${W.clock(b)}`;
  };
  // A trip's time is known when two readings were close together, or when the car's GPS
  // fix says when it stopped. Otherwise only the window between two readings is known.
  W.tripTime = t => {
    const seen = t.seen || t.end;
    if (t.end - t.start <= 45 * 60) return { known: true, at: t.end };
    if (seen - t.end > 120) return { known: true, at: t.end, stopped: true };
    return { known: false, at: t.end };
  };
  W.dayKey = t => { const d = new Date(t * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  W.dayLabel = t => {
    const k = W.dayKey(t), today = W.dayKey(now()), yest = W.dayKey(now() - 86400);
    if (k === today) return 'Today';
    if (k === yest) return 'Yesterday';
    return new Date(t * 1000).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  W.shortDay = t => {
    const k = W.dayKey(t);
    if (k === W.dayKey(now())) return 'Today';
    if (k === W.dayKey(now() - 86400)) return 'Yesterday';
    return W.date(t, { day: 'numeric', month: 'short' });
  };
  W.parseDay = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1).getTime() / 1000; };

  /* ------------------------------------------------------------ sample feed */
  function rng(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  function sampleFeed() {
    const r = rng(20241105), t0 = Math.floor(now());
    const day = 86400;
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const m0 = midnight.getTime() / 1000;
    const trips = [], charges = [], events = [], daily = [];
    let odo = 18642;
    // Walk back through 45 days of driving, newest first, then reverse.
    const tripsRev = [];
    for (let d = 0; d < 45; d++) {
      const base = m0 - d * day;
      const n = d === 0 ? 1 : 1 + Math.floor(r() * 2.4);
      const hours = [8.4, 18.6, 13.2].slice(0, n).sort((a, b) => b - a);
      for (const h of hours) {
        const start = base + (h + r() * 0.8) * 3600;
        if (start > t0 - 3 * 3600) continue;
        const km = Math.round((5 + r() * 26) * 10) / 10;
        const end = start + km / 26 * 3600;
        tripsRev.push({ start: Math.round(start), end: Math.round(end), km });
      }
    }
    tripsRev.sort((a, b) => b.start - a.start);
    // Odometer and battery along the way.
    let o = odo;
    for (const tr of tripsRev) { tr.odoEnd = o; o -= tr.km; }
    const first = o;
    trips.push(...tripsRev.reverse());
    // Battery: charge every 3-4 days at home to 80%, two fast charges on a highway weekend.
    let soc = 64, cursor = trips[0].start - 3600, nextCharge = cursor + 2 * day;
    const fastDays = [17, 31];
    for (let k = 0; k < trips.length; k++) {
      const tr = trips[k];
      while (nextCharge < tr.start && nextCharge < t0 - 6 * 3600) {
        const start = new Date(nextCharge * 1000); start.setHours(22, 20 + Math.floor(r() * 30), 0, 0);
        const st = start.getTime() / 1000;
        const from = Math.round(soc), to = 80;
        if (to > from + 5) {
          const kwh = Math.round((to - from) / 100 * 38 * 100) / 100;
          charges.push({ id: 'c' + st, start: st, end: st + kwh / 7.1 * 3600, fromSoc: from, toSoc: to, kwh, maxKw: 7.2, lat: 12.9352, lon: 77.6245 });
          events.push({ t: st, type: 'charge', text: `Charging started at ${from}%` }, { t: st + kwh / 7.1 * 3600, type: 'charge', text: `Charging stopped at ${to}%` });
          soc = to;
        }
        nextCharge += (3 + Math.round(r())) * day;
      }
      const dayAgo = Math.floor((t0 - tr.start) / day);
      tr.fromSoc = Math.round(soc);
      soc -= tr.km * 14 / 38;
      if (fastDays.includes(dayAgo) && !tr.fast) {
        const st = tr.end + 600, from = Math.round(soc), to = 82;
        const kwh = Math.round((to - from) / 100 * 38 * 100) / 100;
        charges.push({ id: 'c' + Math.round(st), start: Math.round(st), end: Math.round(st + 34 * 60), fromSoc: from, toSoc: to, kwh, maxKw: 44.6, lat: 12.84, lon: 77.66 });
        soc = to; tr.fast = true; delete tr.fast;
      }
      tr.toSoc = Math.round(Math.max(12, soc));
      soc = Math.max(12, soc);
      delete tr.odoEnd;
    }
    // The session happening now: plugged in at home since about 21:00.
    const startNow = t0 - 115 * 60;
    const fromNow = 32, socNow = 68;
    charges.push({ id: 'c' + startNow, start: startNow, end: t0 - 120, fromSoc: fromNow, toSoc: socNow, kwh: 13.68, maxKw: 7.2, open: true, lat: 12.9352, lon: 77.6245 });
    events.push({ t: startNow, type: 'charge', text: `Charging started at ${fromNow}%` });
    events.push({ t: t0 - 2 * day - 7200, type: 'tyre', text: 'Rear left tyre losing pressure' });
    events.push({ t: t0 - 8 * day - 3000, type: 'unlocked', text: 'Car left unlocked' });
    events.sort((a, b) => a.t - b.t);

    // Daily summary for 400 days: odometer and tyre ranges, rear left dropping lately.
    let dodo = first;
    const kmByDay = {};
    for (const tr of trips) kmByDay[W.dayKey(tr.start)] = (kmByDay[W.dayKey(tr.start)] || 0) + tr.km;
    const olderPerDay = 24;
    let back = odo;
    const days = [];
    for (let d = 0; d < 400; d++) {
      const t = m0 - d * day + 12 * 3600;
      const k = W.dayKey(t);
      days.push({ t, k, odo: Math.round(back) });
      back -= d < 45 ? (kmByDay[k] || 0) : olderPerDay + (r() - 0.5) * 14;
    }
    days.reverse();
    for (const dd of days) {
      const ago = Math.round((m0 - (dd.t - 12 * 3600)) / day);
      const season = 0.05 * Math.cos((new Date(dd.t * 1000).getMonth() - 0.5) / 12 * 2 * Math.PI) * -1;
      const wob = 0.03 * Math.sin(dd.t / day / 4.3);
      const base = 2.47 + season * 0.4 + wob;
      const tp = {};
      for (const [key, off] of [['fl', 0.01], ['fr', 0], ['rl', 0], ['rr', -0.01]]) {
        let v = base + off;
        if (key === 'rl' && ago <= 3) v -= [0.24, 0.17, 0.09, 0.03][ago];
        const lo = Math.round((v - 0.02 - r() * 0.02) * 100) / 100, hi = Math.round((v + 0.02 + r() * 0.02) * 100) / 100;
        tp[key] = [lo, hi];
      }
      daily.push({ d: dd.k, odo: dd.odo, tp });
    }
    dodo = daily[daily.length - 1].odo;

    const status = {
      schema: 1, sample: true, updatedAt: t0 - 120, nextPollMin: 10,
      car: { name: 'WINDSOR EV', model: 'Windsor EV', series: 'Essence', color: 'Clay Beige', vinTail: '0421' },
      status: {
        at: t0 - 120, locked: true,
        doors: { driver: false, passenger: false, rearLeft: false, rearRight: false, boot: false, bonnet: false },
        windows: { driver: false, passenger: false, rearLeft: false, rearRight: false, sunroof: null },
        lights: { side: false, dipped: false, main: false },
        climate: false, insideC: 24, outsideC: 27, soc: socNow, rangeKm: 211, odometerKm: dodo, aux12V: 12.7,
        tyresBar: { fl: 2.49, fr: 2.48, rl: 2.23, rr: 2.47 }, tyreMonitor: 0, handbrake: true,
        canBusActive: false, powerModeRaw: 0, moving: false, speedKmh: 0,
      },
      location: { lat: 12.9352, lon: 77.6245, at: t0 - 120, heading: 90, speedKmh: 0 },
      parked: { lat: 12.9352, lon: 77.6245, since: startNow - 900, address: '80 Feet Road, Koramangala, Bengaluru' },
      charge: {
        at: t0 - 120, charging: true, pluggedIn: true, soc: socNow, rangeKm: 211, powerKw: 7.1, voltage: 362.4,
        current: 19.6, energyKwh: 25.84, remainingMin: 38, finishAt: Math.floor((t0 - 120 + 38 * 60) / 60) * 60,
        startedAt: startNow, elapsedS: 115 * 60 - 120, typeCode: 2, phaseCode: 1, pile: null, supplier: null,
        sinceChargeKm: 0, sinceChargeKwh: 0, sessionKwh: 13.68, sessionFromSoc: fromNow,
      },
      bridge: { ok: true, lastOkAt: t0 - 120, lastAttemptAt: t0 - 120, error: null },
    };
    return { status, history: { schema: 1, trips, charges, events, daily } };
  }

  const SAMPLE_EXTRAS = {
    maintenance: [
      { id: 'm2', date: '2026-06-14', odo: 15020, what: 'Periodic service, cabin filter, brake check', cost: 3180, where: 'MG dealer' },
      { id: 'm1', date: '2025-11-02', odo: 5110, what: 'First service', cost: 0, where: 'MG dealer' },
    ],
    appointments: [{ id: 'a1', date: '2027-01-09', time: '10:30', what: '20,000 km service', where: 'MG dealer' }],
    lease: { start: '2025-03-15', months: 36, annualKm: 15000, excessPerKm: 6, startOdo: 12 },
    businessTrips: [
      { id: 'b2', date: '2026-12-02', km: 46.2, purpose: 'Client visit, Whitefield' },
      { id: 'b1', date: '2026-11-21', km: 31.5, purpose: 'Site survey, Hebbal' },
    ],
  };
  W.SAMPLE_EXTRAS = SAMPLE_EXTRAS;
  W.isSample = () => W.S.mode !== 'live';
  W.mine = name => {
    const own = name === 'businessTrips' ? W.S.business.trips : W.S[name];
    if (W.isSample() && (!own || (Array.isArray(own) && !own.length))) return { list: SAMPLE_EXTRAS[name], sample: true };
    return { list: own, sample: false };
  };

  /* ------------------------------------------------------------ live feed */
  W.feed = null; W.feedError = null; W.fetchedAt = 0;
  // The repository the bridge runs in: as typed in Car connection, or worked out from
  // where the app is served (https://<owner>.github.io/<repo>/).
  W.ghRepo = () => {
    const typed = String(W.S.commands.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
    if (typed) return typed;
    const owner = location.hostname.match(/^([\w-]+)\.github\.io$/i), name = location.pathname.split('/')[1];
    return owner && name ? `${owner[1]}/${name}` : '';
  };
  W.useGoogle = () => !!String(W.S.googleKey || '').trim() && !W.gmFailed;
  W.gistIdFrom = s => {
    s = String(s || '').trim();
    const m = s.match(/([0-9a-f]{20,40})(?:[/#?].*)?$/i);
    return m ? m[1] : s;
  };
  function cachedFeed() {
    try { return JSON.parse(localStorage.getItem(FEEDKEY) || 'null'); } catch (e) { return null; }
  }
  W.fetchLive = async function () {
    const id = W.gistIdFrom(W.S.gistId);
    if (!id) throw new Error('Add your gist ID in Account → Car connection.');
    const url = 'https://api.github.com/gists/' + encodeURIComponent(id);
    const get = withToken => fetch(url, { cache: 'no-store', headers: withToken
      ? { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + W.S.readToken.trim() }
      : { Accept: 'application/vnd.github+json' } });
    let res = await get(!!W.S.readToken.trim());
    W.readTokenRefused = false;
    // The gist can be read without a token. If GitHub turns the optional read token down,
    // read without it, and say so in Car connection.
    if (W.S.readToken.trim() && (res.status === 401 || res.status === 403)) {
      const plain = await get(false);
      if (plain.ok) { res = plain; W.readTokenRefused = true; }
    }
    if (res.status === 404) throw new Error('No gist with that ID. Check the ID in Car connection.');
    W.rateLimited = res.status === 403 || res.status === 429;
    if (W.rateLimited) throw new Error('GitHub is limiting requests. Wait a few minutes, or add a read token in Car connection.');
    if (res.status === 401) throw new Error('GitHub didn’t accept the read token. Clear it in Car connection.');
    if (!res.ok) throw new Error('GitHub answered ' + res.status + '.');
    const g = await res.json();
    const file = async name => {
      const f = g.files && g.files[name];
      if (!f) return null;
      let text = f.content;
      if (f.truncated && f.raw_url) text = await (await fetch(f.raw_url, { cache: 'no-store' })).text();
      try { return JSON.parse(text); } catch (e) { return null; }
    };
    const status = await file('windsor-status.json');
    if (!status) throw new Error('The gist has no windsor-status.json yet. Run the "Car status" workflow once.');
    const history = (await file('windsor-history.json')) || {};
    return { status, history };
  };
  W.refresh = async function () {
    if (W.isSample()) { W.feed = sampleFeed(); W.feedError = null; W.fetchedAt = now(); return; }
    if (!W.feed) W.feed = cachedFeed();
    try {
      W.feed = await W.fetchLive();
      W.feedError = null; W.fetchedAt = now();
      try { localStorage.setItem(FEEDKEY, JSON.stringify(W.feed)); } catch (e) {}
    } catch (e) {
      W.feedError = e.message || String(e);
    }
  };
  W.useSample = () => { W.feed = sampleFeed(); };

  /* ------------------------------------------------------------ derived */
  W.st = () => (W.feed && W.feed.status) || null;
  W.hist = () => (W.feed && W.feed.history) || {};
  W.car = () => (W.st() && W.st().status) || {};
  W.chg = () => (W.st() && W.st().charge) || null;
  W.updated = () => (W.st() && (W.st().status?.at || W.st().updatedAt)) || null;
  W.soc = () => {
    const c = W.chg(), s = W.car();
    if (c && c.soc != null && (!s.at || c.at >= s.at - 600)) return c.soc;
    return s.soc ?? (c && c.soc) ?? null;
  };
  W.range = () => W.car().rangeKm ?? (W.chg() && W.chg().rangeKm) ?? null;
  W.isCharging = () => { const c = W.chg(); return !!(c && c.charging && now() - c.at < 3 * 3600); };
  W.isPlugged = () => { const c = W.chg(); return !!(c && c.pluggedIn && now() - c.at < 3 * 3600); };
  W.targetSoc = () => {
    // MG doesn't send the charge limit; estimate it from the time left and the power.
    const c = W.chg(); if (!c || !c.charging || c.remainingMin == null || !c.powerKw) return null;
    const est = (c.soc || 0) + c.remainingMin / 60 * c.powerKw * 0.92 / W.CAR.batteryKWh * 100;
    return Math.min(100, Math.round(est / 5) * 5);
  };
  W.finishAt = () => {
    const c = W.chg(); if (!c || !c.charging) return null;
    return c.finishAt || (c.remainingMin != null ? c.at + c.remainingMin * 60 : null);
  };
  W.isStale = () => { const u = W.updated(); return !u || now() - u > 75 * 60; };

  W.consumption = () => {
    const c = W.chg();
    if (c && c.sinceChargeKm > 30 && c.sinceChargeKwh > 0) {
      const v = c.sinceChargeKwh / c.sinceChargeKm * 100;
      if (v > 8 && v < 30) return v;
    }
    return W.CAR.consumption;
  };

  W.tyreNames = { fl: 'Front left', fr: 'Front right', rl: 'Rear left', rr: 'Rear right' };
  W.tyreAnalysis = function () {
    const daily = (W.hist().daily || []).filter(d => d.tp && Object.keys(d.tp).length === 4);
    if (daily.length < 4) return { drops: {}, worst: null, latest: daily[daily.length - 1] || null };
    const mid = (d, k) => (d.tp[k][0] + d.tp[k][1]) / 2;
    const a = daily[daily.length - 4], b = daily[daily.length - 1];
    const keys = ['fl', 'fr', 'rl', 'rr'];
    const delta = Object.fromEntries(keys.map(k => [k, mid(b, k) - mid(a, k)]));
    const drops = {};
    let worst = null;
    for (const k of keys) {
      const others = keys.filter(x => x !== k).reduce((s, x) => s + delta[x], 0) / 3;
      const rel = delta[k] - others;
      if (rel <= -0.15) { drops[k] = -rel; if (!worst || -rel > drops[worst]) worst = k; }
    }
    return { drops, worst, latest: b };
  };

  W.leaseCalc = function (L) {
    if (!L || !L.start) return null;
    const start = W.parseDay(L.start), months = +L.months || 36;
    const endD = new Date(start * 1000); endD.setMonth(endD.getMonth() + months);
    const end = endD.getTime() / 1000;
    const odoNow = W.car().odometerKm;
    if (odoNow == null) return null;
    const used = Math.max(0, odoNow - (+L.startOdo || 0));
    const total = (+L.annualKm || 0) * months / 12;
    const frac = Math.min(1, Math.max(0.001, (now() - start) / (end - start)));
    const expected = total * frac;
    const projected = used / frac;
    const excessKm = Math.max(0, projected - total);
    return { start, end, used, total, expected, ahead: used - expected, projected, excessKm, excessCost: excessKm * (+L.excessPerKm || 0), frac };
  };

  W.chargeCost = function (c) {
    const e = W.S.chargeEdits[c.id] || {};
    if (e.cost != null && e.cost !== '') return +e.cost;
    if (W.chargeKind(c) === 'home') return c.kwh != null ? c.kwh * W.S.price : null;
    return null;
  };
  W.chargeKind = c => {
    const e = W.S.chargeEdits[c.id] || {};
    if (e.kind) return e.kind;
    return (c.maxKw || 0) > 11 ? 'fast' : 'home';
  };
  W.chargePlace = c => {
    const e = W.S.chargeEdits[c.id] || {};
    if (e.place) return e.place;
    return W.chargeKind(c) === 'home' ? 'Home charge' : 'Fast charge';
  };
  W.allCharges = function () {
    const live = (W.hist().charges || []).map(c => ({ ...c }));
    const imported = (W.S.imported || []).map(c => ({ ...c, imported: true }));
    return [...live, ...imported].sort((a, b) => b.start - a.start);
  };
  W.monthCharges = function (y, m) {
    const list = W.allCharges().filter(c => { const d = new Date(c.start * 1000); return d.getFullYear() === y && d.getMonth() === m; });
    let cost = 0, kwh = 0, unknown = 0;
    for (const c of list) { const v = W.chargeCost(c); if (v == null) unknown++; else cost += v; kwh += c.kwh || 0; }
    const refunds = (W.S.refunds || []).filter(r => { const d = new Date(W.parseDay(r.date) * 1000); return d.getFullYear() === y && d.getMonth() === m; }).reduce((s, r) => s + (+r.amount || 0), 0);
    return { list, cost, kwh, unknown, refunds };
  };

  W.activity = function () {
    const h = W.hist(), items = [];
    for (const t of h.trips || []) {
      const tt = W.tripTime(t);
      items.push({ kind: 'trip', t: t.end || t.start, data: t, title: 'Distance driven',
        detail: tt.known ? W.km(t.km, 1) : `${W.km(t.km, 1)} · between ${W.between(t.start, t.end)}`, time: tt.known ? null : '' });
    }
    // Charges are listed by when they started: the car reports that time itself.
    for (const c of W.allCharges()) {
      const live = c.open && W.isCharging();
      items.push({ kind: 'charge', t: c.start || c.end, data: c, title: live ? 'Charging now' : W.chargePlace(c), detail: `${c.fromSoc ?? '?'}% → ${c.toSoc ?? '?'}%` });
    }
    for (const e of h.events || []) if (e.type !== 'charge') items.push({ kind: 'alert', t: e.t, data: e, title: e.text, detail: 'Alert' });
    return items.sort((a, b) => b.t - a.t);
  };

  W.csv = rows => rows.map(r => r.map(v => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\n');
  W.parseCsv = text => {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim()));
  };
})();
