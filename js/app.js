/* Routing, interaction, sheets, commands and the refresh loop. */
{
  const { esc } = W;
  const app = document.getElementById('app');
  const TABS = ['home', 'vehicle', 'charging', 'activity', 'account'];
  const PARENT = {
    climate: 'home', trip: 'home', ownership: 'home', lease: 'home', business: 'home', maintenance: 'home', appointments: 'home', dealer: 'home', location: 'home',
    readings: 'vehicle', 'charge-info': 'vehicle', interior: 'vehicle', tyres: 'vehicle', equipment: 'vehicle', 'all-data': 'vehicle',
    charges: 'charging', tools: 'charging', refunds: 'charging', insights: 'charging',
    appearance: 'account', units: 'account', maps: 'account', checks: 'account', connection: 'account', commands: 'account', widgets: 'account', roadside: 'account', privacy: 'account', about: 'account',
  };
  const TITLES = { home: 'Home', vehicle: 'Vehicle', charging: 'Charging', activity: 'Activity', account: 'Account' };
  const TAB_ICONS = { home: 'house', vehicle: 'car', charging: 'zap', activity: 'clock', account: 'circle-user' };
  let cur = 'home', stack = [], suppress = false, chartObs = null, enterT = 0, lastTap = { x: innerWidth / 2, y: 80 };
  const scrolls = {}, counts = {};
  const root = document.documentElement;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CAR_ROUTES = ['home', 'charging', 'account', 'appearance', 'ownership', 'equipment'];
  addEventListener('pointerdown', e => { lastTap = { x: e.clientX, y: e.clientY }; }, true);

  /* Animate a change of screen or state with the View Transitions API where the phone supports it.
     kind: fwd (deeper), back, tab (switch tabs), fade (same screen), theme (circular reveal). */
  function transition(kind, update, from) {
    const noCar = !(CAR_ROUTES.includes(from || cur) && CAR_ROUTES.includes(cur));
    if (!document.startViewTransition || calm() || document.hidden) { update(); return; }
    root.dataset.vt = kind;
    if (noCar) root.dataset.vtNocar = '';
    let t;
    try { t = document.startViewTransition(update); } catch (e) { delete root.dataset.vt; delete root.dataset.vtNocar; update(); return; }
    if (kind === 'theme') {
      const { x, y } = lastTap, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      t.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    }
    t.finished.finally(() => { if (root.dataset.vt === kind) { delete root.dataset.vt; delete root.dataset.vtNocar; } });
  }

  const tabEl = document.createElement('nav');
  tabEl.className = 'tabbar';
  tabEl.setAttribute('aria-label', 'Main');
  function syncTabs() {
    if (!tabEl.isConnected) {
      tabEl.innerHTML = '<span class="ind" aria-hidden="true"></span>' + TABS.map(k => `<button data-tab="${k}" aria-label="${TITLES[k]}">${V.I(TAB_ICONS[k])}<span>${TITLES[k]}</span></button>`).join('');
      document.body.appendChild(tabEl);
    }
    const t = tabOf(cur);
    tabEl.style.setProperty('--i', TABS.indexOf(t));
    for (const b of tabEl.querySelectorAll('button')) {
      const on = b.dataset.tab === t;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    }
  }

  const routeOk = r => TABS.includes(r) || r in PARENT;
  const tabOf = r => TABS.includes(r) ? r : PARENT[r] || 'home';

  function applyTheme() {
    let t = W.S.theme;
    if (t === 'system') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    document.documentElement.dataset.appTheme = t;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#e8eaee' : t === 'halo' ? '#8e998a' : '#1b1d22');
    applyText();
  }

  // Text size: 1rem is the iPhone's own body text size (Settings → Display & Brightness → Text Size),
  // times the percentage chosen in the app. The design is drawn for 17 pt, the iPhone's default.
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function phoneText() {
    if (!isIOS || !CSS.supports('font', '-apple-system-body')) return 17;
    const probe = document.createElement('span');
    probe.style.cssText = 'position: absolute; visibility: hidden; font-size: 17px; font: -apple-system-body';
    document.body.appendChild(probe);
    const px = parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    return px ? Math.min(Math.max(px, 12), 26) : 17; // the largest accessibility sizes would break the layout
  }
  function applyText() {
    const pct = W.S.text === 'phone' ? 100 : Number(W.S.text) || 100;
    const size = (phoneText() * pct / 100).toFixed(2) + 'px';
    if (root.style.fontSize !== size) root.style.fontSize = size;
  }

  // Re-render for background updates, but not under an open sheet or while typing.
  function quietRender() {
    if (!document.querySelector('.scrim') && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) render();
  }

  function banner() {
    if (W.isSample()) return `<div class="banner"><span><span class="dot off"></span>Sample data · no car connected</span><button data-act="exit-preview">Exit preview</button></div>`;
    const b = (W.st() || {}).bridge || {};
    if (W.feedError && !W.st()) return `<div class="banner"><span><span class="dot stale"></span>Can’t reach your car feed</span><button data-act="refresh">Retry</button></div>`;
    const cls = W.feedError || b.ok === false || W.isStale() ? 'stale' : '';
    if (asking) return `<div class="banner"><span><span class="dot asking"></span>Asking your car…</span><span class="sub small">about a minute</span></div>`;
    const text = W.feedError ? 'Offline · showing saved data' : b.ok === false ? 'Car didn’t answer last time' : 'Live · updated ' + W.ago(W.updated());
    return `<div class="banner"><span><span class="dot ${cls}"></span>${text}</span><button data-act="refresh">Refresh</button></div>`;
  }

  /* mode: quiet (same screen, no entrance), nav (new screen), tab (new tab: staggered), load (app start). */
  function render(mode = 'quiet') {
    applyTheme();
    if (!W.feed) W.useSample();
    root.style.setProperty('--paint', W.paint());
    const view = V[cur] || V.home;
    let html;
    try { html = view(); } catch (e) { console.error(e); html = `<div class="screen"><div class="card empty"><b>Something went wrong on this screen</b><span>${esc(e.message)}</span><button class="btn primary" data-tab="home">Go home</button></div></div>`; }
    if (cur === 'home') V.firstHome = false;
    app.innerHTML = banner() + html;
    syncTabs();
    const bh = app.querySelector('.banner')?.offsetHeight || 44;
    root.style.setProperty('--bh', bh + 'px');
    const enter = mode !== 'quiet' && !calm();
    app.classList.toggle('enter', enter);
    app.classList.toggle('stagger', enter && (mode === 'tab' || mode === 'load'));
    if (enter) {
      app.querySelectorAll('.screen > *').forEach((c, i) => c.style.setProperty('--i', Math.min(i, 9)));
      clearTimeout(enterT);
      enterT = setTimeout(() => app.classList.remove('enter', 'stagger'), 1500);
    }
    after(mode);
  }

  // Numbers count up the first time they appear, and glide when a new reading changes them.
  function countUp(mode) {
    for (const el of app.querySelectorAll('[data-count]')) {
      const k = el.dataset.k, to = +el.dataset.count;
      const from = k in counts ? counts[k] : mode === 'quiet' ? to : 0;
      counts[k] = to;
      if (from === to || calm()) continue;
      const fmt = n => Math.round(n).toLocaleString('en-IN'), t0 = performance.now(), dur = 950;
      el.textContent = fmt(from);
      const step = t => {
        const q = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - q, 4);
        el.textContent = fmt(from + (to - from) * e);
        if (q < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }

  /* ------------------------------------------------------------ Google Maps */
  // Loaded once, only when a key is set. Each map box (home, location, widget previews)
  // keeps one Google map for the whole visit, moved into the new box after a render, so
  // re-renders don't count as new map loads.
  const DARK_MAP = [
    { elementType: 'geometry', stylers: [{ color: '#1f242b' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#8b95a3' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#15181d' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2e3641' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3b4553' }] },
    { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0f1a26' }] },
    { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#1d2a26' }] },
  ];
  const HALO_MAP = [
    { elementType: 'geometry', stylers: [{ color: '#a9b3a4' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#4b574a' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#bcc5b7' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#d6ddd1' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#e4e9df' }] },
    { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#8ea1a1' }] },
  ];
  const LIGHT_MAP = [
    { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  ];
  const gmaps = {};
  let gmLoading = null, PinOverlay = null;
  function loadGoogle() {
    if (gmLoading) return gmLoading;
    gmLoading = new Promise((resolve, reject) => {
      window.__haloMapsReady = resolve;
      window.gm_authFailure = () => googleFailed(); // Google calls this when it turns the key down
      const sc = document.createElement('script');
      sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(W.S.googleKey.trim())}&v=weekly&loading=async&callback=__haloMapsReady`;
      sc.async = true;
      sc.onerror = () => { gmLoading = null; sc.remove(); reject(new Error('offline')); };
      document.head.appendChild(sc);
    });
    return gmLoading;
  }
  function googleFailed() {
    if (W.gmFailed) return;
    W.gmFailed = true;
    for (const k of Object.keys(gmaps)) { gmaps[k].el.remove(); delete gmaps[k]; }
    quietRender();
    toast('Google didn’t accept the Maps key, so the maps use OpenStreetMap. Check it in Account → Maps.');
  }
  async function mountMaps() {
    const boxes = [...app.querySelectorAll('.map[data-g]')];
    if (!boxes.length || !W.useGoogle()) return;
    try { await loadGoogle(); } catch (e) { return; } // offline: the drawn streets stay
    const { Map, OverlayView } = await google.maps.importLibrary('maps');
    if (!PinOverlay) {
      PinOverlay = class extends OverlayView {
        constructor(pos) { super(); this.pos = pos; this.div = document.createElement('div'); this.div.className = 'gpin'; }
        onAdd() { this.getPanes().overlayLayer.appendChild(this.div); }
        draw() {
          const pt = this.getProjection() && this.getProjection().fromLatLngToDivPixel(this.pos);
          if (pt) { this.div.style.left = pt.x + 'px'; this.div.style.top = pt.y + 'px'; }
        }
        onRemove() { this.div.remove(); }
        set(pos, html) { this.pos = pos; if (this.div.innerHTML !== html) this.div.innerHTML = html; this.draw(); }
      };
    }
    const look = root.dataset.appTheme, dark = look;
    const styleFor = t => t === 'light' ? LIGHT_MAP : t === 'halo' ? HALO_MAP : DARK_MAP;
    const bgFor = t => t === 'light' ? '#e8eaed' : t === 'halo' ? '#a9b3a4' : '#1f242b';
    for (const box of boxes) {
      if (!box.isConnected || W.gmFailed) continue;
      const slot = box.dataset.g, live = box.dataset.live === '1';
      const pos = { lat: +box.dataset.lat, lng: +box.dataset.lon };
      let m = gmaps[slot];
      if (!m) {
        const el = document.createElement('div');
        el.className = 'gm';
        const map = new Map(el, {
          center: pos, zoom: 16, disableDefaultUI: true, zoomControl: live, gestureHandling: live ? 'greedy' : 'none',
          keyboardShortcuts: false, clickableIcons: false, styles: styleFor(look), backgroundColor: bgFor(look),
        });
        const pin = new PinOverlay(pos);
        pin.setMap(map);
        m = gmaps[slot] = { el, map, pin, dark, at: '' };
      }
      box.prepend(m.el);
      box.classList.add('g-on');
      // Leave Google's logo and terms in view: the caption sits below the map, not over it.
      const cap = box.querySelector(':scope > .fade');
      m.el.style.bottom = cap ? cap.offsetHeight + 'px' : '0';
      if (m.dark !== dark) { m.map.setOptions({ styles: styleFor(look), backgroundColor: bgFor(look) }); m.dark = dark; }
      const at = pos.lat + ',' + pos.lng;
      if (m.at !== at) { m.map.setCenter(pos); m.at = at; }
      m.pin.set(pos, `<span class="gpulse"></span>${box.querySelector('.pin').outerHTML}`);
    }
  }

  function after(mode) {
    countUp(mode);
    mountMaps();
    for (const img of app.querySelectorAll('.tiles img')) {
      img.addEventListener('load', () => { img.style.opacity = 1; }, { once: true });
      img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true });
      if (img.complete && img.naturalWidth) img.style.opacity = 1;
    }
    if (chartObs) { chartObs.disconnect(); chartObs = null; }
    const chart = document.getElementById('tyre-chart');
    if (chart) { chartObs = new ResizeObserver(() => V.drawTyreChart()); chartObs.observe(chart); }
    if (UI.showSearch && cur === 'activity') {
      const s = document.getElementById('act-search');
      if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
    }
  }

  function show(route, kind, uaDone) {
    const from = cur;
    scrolls[from] = scrollY;
    cur = route;
    closeSheet(true);
    const update = () => { render(kind === 'tab' ? 'tab' : 'nav'); window.scrollTo(0, kind === 'back' ? scrolls[route] || 0 : 0); };
    if (uaDone) update(); else transition(kind, update, from);
  }
  function go(route, push = true, kind) {
    if (!routeOk(route)) route = 'home';
    if (push && cur !== route) stack.push(cur);
    if (location.hash.slice(1) !== route) { suppress = true; location.hash = route; }
    show(route, kind || (push ? 'fwd' : 'tab'));
  }
  function back() { go(stack.pop() || tabOf(cur), false, 'back'); }
  addEventListener('hashchange', e => {
    if (suppress) { suppress = false; return; }
    const r = location.hash.slice(1) || 'home';
    let kind = 'fwd';
    if (stack.length && stack[stack.length - 1] === r) { stack.pop(); kind = 'back'; }
    else if (TABS.includes(r)) { stack = []; kind = 'tab'; }
    // Safari's own swipe-back already animated it: don't animate twice.
    show(routeOk(r) ? r : 'home', kind, e.hasUAVisualTransition);
  });

  /* ------------------------------------------------------------ sheets */
  function closeSheet(instant) {
    for (const s of document.querySelectorAll('.scrim')) {
      if (instant || calm()) { s.remove(); continue; }
      if (s.classList.contains('out')) continue;
      s.classList.add('out');
      const sh = s.querySelector('.sheet');
      sh.style.transition = 'transform .28s cubic-bezier(.4,0,.6,1), opacity .2s';
      sh.style.transform = s.classList.contains('mid') ? 'scale(.94)' : 'translateY(105%)';
      if (s.classList.contains('mid')) sh.style.opacity = 0;
      setTimeout(() => s.remove(), 290);
    }
  }
  function sheet(html, mid) {
    closeSheet(true);
    const el = document.createElement('div');
    el.className = 'scrim' + (mid ? ' mid' : '');
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${mid ? '' : '<div class="grab"></div>'}${html}</div>`;
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) closeSheet(); });
    document.body.appendChild(el);
    if (!mid) dragToClose(el);
    setTimeout(() => el.querySelector('input:not([type=hidden]),textarea')?.focus(), 60);
    return el;
  }
  // Bottom sheets follow the finger down and close when flicked or pulled far enough.
  function dragToClose(scrim) {
    const sh = scrim.querySelector('.sheet');
    let y0 = null, dy = 0, t0 = 0;
    sh.addEventListener('touchstart', e => {
      if (sh.scrollTop > 0 || e.touches.length > 1 || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      y0 = e.touches[0].clientY; t0 = performance.now(); dy = 0;
    }, { passive: true });
    sh.addEventListener('touchmove', e => {
      if (y0 == null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      sh.style.transition = 'none';
      sh.style.transform = dy ? `translateY(${dy}px)` : '';
      scrim.style.setProperty('--dim', String(Math.max(0, 1 - dy / 500)));
    }, { passive: true });
    sh.addEventListener('touchend', () => {
      if (y0 == null) return;
      const fast = dy / Math.max(1, performance.now() - t0) > 0.6;
      y0 = null;
      sh.style.transition = '';
      if (dy > 130 || (fast && dy > 30)) closeSheet();
      else { sh.style.transform = ''; scrim.style.removeProperty('--dim'); }
    });
  }
  function confirmSheet(title, text, ok, onOk) {
    const el = sheet(`<h2>${title}</h2><p>${text}</p><div class="btnrow"><button class="btn ghost" data-close>Cancel</button><button class="btn soft" data-ok>${ok}</button></div>`, true);
    el.querySelector('[data-ok]').addEventListener('click', () => { closeSheet(); onOk(); });
  }
  function formSheet(title, fields, onSave, note) {
    const f = x => x.type === 'select'
      ? `<div class="field"><label for="f-${x.k}">${x.label}</label><select id="f-${x.k}" name="${x.k}">${x.options.map(([v, l]) => `<option value="${esc(v)}" ${String(x.value) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`
      : `<div class="field"><label for="f-${x.k}">${x.label}</label><input id="f-${x.k}" name="${x.k}" type="${x.type || 'text'}" ${x.step ? `step="${x.step}"` : ''} ${x.type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(x.value ?? '')}" ${x.req ? 'required' : ''} placeholder="${esc(x.ph || '')}"></div>`;
    const el = sheet(`<h2>${title}</h2>${note ? `<p>${note}</p>` : ''}<form class="form">${fields.map(f).join('')}<div class="btnrow"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" type="submit">Save</button></div></form>`);
    el.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target).entries());
      if (onSave(v) !== false) { W.save(); closeSheet(); render(); }
    });
  }
  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 3600);
  }
  async function copyText(text, label) {
    try { await navigator.clipboard.writeText(text); toast((label || 'Copied') + ' to the clipboard'); }
    catch (e) { sheet(`<h2>Copy this</h2><div class="field"><textarea readonly>${esc(text)}</textarea></div><button class="btn ghost full" data-close>Done</button>`); }
  }
  function textOut(title, text, file) {
    const el = sheet(`<h2>${title}</h2><div class="field"><textarea readonly>${esc(text)}</textarea></div><div class="btnrow"><button class="btn soft" data-copy>${V.I('copy')} Copy</button><button class="btn ghost" data-dl>${V.I('download')} Download</button></div>`);
    el.querySelector('[data-copy]').addEventListener('click', () => copyText(text));
    el.querySelector('[data-dl]').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
      a.download = file; document.body.appendChild(a); a.click(); a.remove();
    });
  }
  const uid = () => Math.random().toString(36).slice(2, 9);
  const today = () => W.dayKey(W.now());

  /* ------------------------------------------------------------ commands */
  const CMD = {
    lock: ['Lock', 'This locks the parked car’s doors.'],
    unlock: ['Unlock', 'This unlocks the parked car’s doors.'],
    climate_on: ['Start climate', 'This starts the air conditioning at the car’s last temperature.'],
    climate_off: ['Turn climate off', 'This stops cabin conditioning.'],
    find_car: ['Find my car', 'This flashes the lights and sounds the horn.'],
  };
  // Start one of the repository's workflows with the Remote commands token.
  async function ghDispatch(file, inputs) {
    const c = W.S.commands, repo = W.ghRepo();
    if (!repo) throw new Error('add your repository in Car connection');
    const headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + c.token.trim(), 'Content-Type': 'application/json' };
    const info = await fetch('https://api.github.com/repos/' + repo, { headers });
    if (!info.ok) throw new Error(info.status === 404 ? 'repository not found for this token' : 'GitHub answered ' + info.status);
    const ref = (await info.json()).default_branch || 'main';
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${file}/dispatches`, { method: 'POST', headers, body: JSON.stringify({ ref, inputs }) });
    if (res.status !== 204) throw new Error('GitHub answered ' + res.status);
    return { repo, headers };
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function finishedRun(ctx, file, sinceMs) {
    const until = Date.now() + 5 * 60000;
    await sleep(15000);
    while (Date.now() < until) {
      try {
        const r = await fetch(`https://api.github.com/repos/${ctx.repo}/actions/workflows/${file}/runs?event=workflow_dispatch&per_page=5`, { headers: ctx.headers, cache: 'no-store' });
        if (r.ok) {
          const run = ((await r.json()).workflow_runs || []).find(x => Date.parse(x.created_at) >= sinceMs - 20000);
          if (run && run.status === 'completed') return run;
        }
      } catch (e) { /* try again */ }
      await sleep(8000);
    }
    return null;
  }

  // Fresh data. GitHub runs the bridge's own timer only a few times a day, so with a GitHub
  // token (Car connection) the app starts the bridge itself: when it opens with old data
  // (auto), and on swipe-down or Refresh. Without a token it reads the latest report again.
  let asking = false;
  const ASKED = 'windsor.lastAsk';
  const canAsk = () => !W.isSample() && !!W.S.commands.token && !!W.ghRepo();
  async function refreshNow(auto = false) {
    if (W.isSample()) { if (!auto) { W.useSample(); quietRender(); toast('Sample data refreshed'); } return; }
    if (!canAsk()) {
      if (auto) return;
      await W.refresh(); quietRender();
      if (W.feedError) return toast(W.feedError);
      const age = W.now() - (W.updated() || 0);
      return toast(age > 600 ? `The car last reported ${W.ago(W.updated())}. Add a GitHub token in Account → Car connection to ask it right away.` : 'Updated ' + W.ago(W.updated()));
    }
    if (asking) return auto ? undefined : toast('Still asking your car…');
    const st = W.st() || {}, b = st.bridge || {};
    if (b.loginBlockedUntil && b.loginBlockedUntil > W.now()) return auto ? undefined : toast(`MG rejected the last sign-in, so the bridge waits until ${W.clock(b.loginBlockedUntil)}. Check the MG_PHONE and MG_PASSWORD secrets.`);
    const tried = b.lastAttemptAt ? W.now() - b.lastAttemptAt : Infinity;
    if (auto) {
      // On opening: only when the report is old, and not more than once every 5 minutes.
      const busy = W.isCharging() || (st.status || {}).moving;
      const lastAsk = +localStorage.getItem(ASKED) || 0;
      if (!W.S.autoAsk || tried < (busy ? 5 : 10) * 60 || Date.now() - lastAsk < 5 * 60000) return;
    } else if (tried < 60) { await W.refresh(); quietRender(); return toast('Updated ' + W.ago(W.updated())); }
    asking = true; quietRender();
    try {
      const since = Date.now();
      localStorage.setItem(ASKED, String(since));
      const ctx = await ghDispatch('car-status.yml', { force: 'true' });
      if (!auto) toast('Asking your car. This takes about a minute.');
      const run = await finishedRun(ctx, 'car-status.yml', since);
      await W.refresh();
      asking = false; quietRender();
      const nb = (W.st() || {}).bridge || {};
      if (!run) toast('GitHub is slow to start the bridge. The app updates when the car reports.');
      else if (nb.ok === false) toast(nb.error ? 'The car didn’t answer: ' + nb.error : 'The car didn’t answer.');
      else if (run.conclusion !== 'success') toast('The bridge run failed. Look at the latest Car status run on GitHub.');
      else if (!auto) toast('Updated just now');
    } catch (e) {
      asking = false; quietRender();
      toast('Couldn’t ask the car: ' + e.message + '.');
    }
  }

  function command(action) {
    const [label, what] = CMD[action];
    const car = W.car();
    const last = action.includes('lock') && car.locked != null ? `Last reported ${car.locked ? 'locked' : 'unlocked'} · ${W.ago(W.updated())}. ` : '';
    confirmSheet(`${label} ${esc(W.S.car.name)}?`, `${last}${what} It goes through your GitHub bridge, so it takes about a minute.`, label, async () => {
      if (W.isSample()) return toast('Sample data: nothing was sent to a car.');
      const c = W.S.commands;
      if (!c.on || !W.ghRepo() || !c.token) {
        const el = sheet(`<h2>Commands aren’t set up</h2><p>Add a GitHub token in Car connection, turn on Remote commands, and add the MG_PIN secret to the repository. The README explains each step.</p><button class="btn primary full" data-goto>Open Remote commands</button>`, true);
        el.querySelector('[data-goto]').addEventListener('click', () => { closeSheet(); go('commands'); });
        return;
      }
      try {
        await ghDispatch('car-command.yml', { action });
        toast(`${label} sent. The car usually responds within a minute or two.`);
        const sentAt = Date.now() / 1000;
        let tries = 0;
        const check = async () => {
          await W.refresh(); render();
          const done = (W.st() || {}).command;
          if (done && done.action === action && done.at >= sentAt - 30) return toast(done.message);
          if (++tries < 4) setTimeout(check, 45000);
        };
        setTimeout(check, 75000);
      } catch (e) { toast('Not sent: ' + e.message + '.'); }
    });
  }

  /* ------------------------------------------------------------ actions */
  const NUMS = {
    price: ['Home electricity price', '₹ per kWh', 0.01, () => W.S.price, v => { W.S.price = v; }],
    budget: ['Monthly budget', '₹ per month, empty for none', 1, () => W.S.budget, v => { W.S.budget = v || null; }],
    homeKw: ['Home charger power', 'kW', 0.1, () => W.S.homeKw, v => { W.S.homeKw = v; }],
    lowSoc: ['Low battery alert', '% battery', 1, () => W.S.checks.lowSoc, v => { W.S.checks.lowSoc = Math.min(60, Math.max(5, v)); }],
    tyreTarget: ['Target tyre pressure', () => W.S.units.pressure, 0.01, () => +W.pressure(W.S.checks.tyreTarget, false).replace(/,/g, ''), v => {
      const u = W.S.units.pressure; W.S.checks.tyreTarget = u === 'psi' ? v / 14.5038 : u === 'kPa' ? v / 100 : v;
    }],
  };
  const LEASE_FIELDS = { start: ['Start date', 'date'], months: ['Term (months)', 'number'], annualKm: ['Annual allowance (km)', 'number'], excessPerKm: ['Excess cost per km (₹)', 'number'], startOdo: ['Odometer at start (km)', 'number'] };

  const actions = {
    back,
    refresh: () => refreshNow(),
    'exit-preview': () => { if (W.S.gistId) { W.S.mode = 'live'; W.save(); W.feed = null; W.refresh().then(render); } else go('connection'); },
    mode: async m => { W.S.mode = m; W.save(); W.feed = null; await W.refresh(); render(); if (m === 'live' && W.feedError) toast(W.feedError); },
    'test-conn': async () => { W.S.mode = 'live'; W.S.gistId = W.gistIdFrom(W.S.gistId); W.save(); W.feed = null; toast('Connecting…'); await W.refresh(); render(); toast(W.feedError || (W.readTokenRefused ? 'Connected. GitHub didn’t accept the read token: clear it in Car connection.' : 'Connected. Showing your car.')); },
    cmd: a => command(a),
    lock: () => command(W.car().locked === false ? 'lock' : 'unlock'),
    keyless: () => sheet(`<div style="display:flex;justify-content:space-between;align-items:center"><span class="sub">${W.CAR.model} ${W.CAR.variant}</span><button class="btn ghost" data-close style="min-height:calc(40 * var(--px))">Done</button></div><h2 style="font-size:calc(28 * var(--px))">Keyless start</h2><p>Your Windsor’s Bluetooth digital key works in MG’s own app. A web app can’t act as a car key, so use MG’s app, or your key fob, to start the car.</p><div style="padding:calc(10 * var(--px)) calc(30 * var(--px))">${V.car()}</div>`),
    cat: c => transition('fade', () => { UI.cat = c; render(); }),
    tyre: k => { UI.tyre = k; render(); },
    span: n => transition('fade', () => { UI.span = +n; render(); }),
    month: d => transition('fade', () => { UI.month = Math.min(0, UI.month + +d); render(); }),
    filter: f => transition('fade', () => { UI.filter = f; UI.limit = 40; render(); }),
    more: () => { UI.limit += 60; render(); },
    'search-toggle': () => { UI.showSearch = !UI.showSearch; if (!UI.showSearch) UI.search = ''; render(); },
    colour: id => transition('fade', () => { W.S.car.colour = id; W.save(); render(); }),
    theme: t => { if (t !== W.S.theme) transition('theme', () => { W.S.theme = t; W.save(); render(); }); },
    text: t => { if (t !== W.S.text) transition('fade', () => { W.S.text = t; W.save(); render(); }); },
    'photo-pick': slot => { pickSlot = slot === 'top' ? 'top' : 'hero'; document.getElementById('photo-file')?.click(); },
    'photo-use': v => {
      if (v === '1' && !PHOTO.url) { pickSlot = 'hero'; return document.getElementById('photo-file')?.click(); }
      transition('fade', () => { W.S.car.photo = v === '1'; W.save(); render(); });
    },
    'photo-flip': () => transition('fade', () => { W.S.car.flip = !W.S.car.flip; W.save(); render(); }),
    'photo-remove': slot => confirmSheet(slot === 'top' ? 'Remove the top view?' : 'Remove your Home picture?', 'The app goes back to its drawing of your car.', 'Remove', async () => { await PHOTO.clear(slot === 'top' ? 'top' : 'hero'); transition('fade', () => render()); }),
    'top-turn': () => transition('fade', () => { W.S.car.topTurn = !W.S.car.topTurn; W.save(); render(); }),
    unit: kv => { const [k, v] = kv.split(':'); W.S.units[k] = v; W.save(); render(); },
    copy: t => copyText(t),
    'trip-swap': () => { const T = UI.trip; [T.from, T.to] = [T.to, T.from]; render(); },
    'trip-round': () => { const T = UI.trip; T.km = (+T.km || 0) * 2; T.to = (T.to || 'Destination') + ' and back'; render(); },
    'edit-num': key => {
      const [title, unit, step, get, set] = NUMS[key];
      formSheet(title, [{ k: 'v', label: typeof unit === 'function' ? unit() : unit, type: 'number', step, value: get() ?? '' }], v => { const n = v.v === '' ? null : +v.v; if (n != null && !(n >= 0)) return false; set(n); });
    },
    'lease-setup': () => { W.S.lease = { start: today(), months: 36, annualKm: 15000, excessPerKm: 6, startOdo: W.car().odometerKm || 0 }; W.save(); render(); },
    'lease-edit': k => {
      const L = W.S.lease || { ...W.SAMPLE_EXTRAS.lease };
      const [label, type] = LEASE_FIELDS[k];
      formSheet(label, [{ k: 'v', label, type, value: L[k], step: k === 'excessPerKm' ? 0.01 : 1, req: true }], v => { W.S.lease = { ...L, [k]: type === 'number' ? +v.v : v.v }; });
    },
    'biz-rate': () => formSheet('Claim rate', [{ k: 'v', label: '₹ per km', type: 'number', step: 0.01, value: W.S.business.rate }], v => { W.S.business.rate = +v.v || 0; }),
    'biz-add': (pre) => formSheet('Business trip', [
      { k: 'date', label: 'Date', type: 'date', value: pre?.date || today(), req: true },
      { k: 'km', label: 'Distance (km)', type: 'number', step: 0.1, value: pre?.km ?? '', req: true },
      { k: 'purpose', label: 'Purpose', value: '', ph: 'Client visit, site survey…' },
    ], v => { W.S.business.trips.push({ id: uid(), date: v.date, km: +v.km, purpose: v.purpose }); }),
    'biz-del': id => confirmSheet('Delete this trip?', 'It will be removed from your business log.', 'Delete', () => { W.S.business.trips = W.S.business.trips.filter(t => t.id !== id); W.save(); render(); }),
    'rec-add': name => {
      const f = name === 'maintenance'
        ? [{ k: 'date', label: 'Date', type: 'date', value: today(), req: true }, { k: 'odo', label: 'Odometer (km)', type: 'number', value: W.car().odometerKm ?? '' }, { k: 'what', label: 'Work done', req: true, ph: 'Periodic service' }, { k: 'cost', label: 'Cost (₹)', type: 'number', value: '' }, { k: 'where', label: 'Where', value: W.S.dealer.name || '' }]
        : [{ k: 'date', label: 'Date', type: 'date', value: today(), req: true }, { k: 'time', label: 'Time', type: 'time', value: '10:00' }, { k: 'what', label: 'What for', req: true, ph: 'Annual service' }, { k: 'where', label: 'Where', value: W.S.dealer.name || '' }];
      formSheet(name === 'maintenance' ? 'Service record' : 'Appointment', f, v => { W.S[name].push({ id: uid(), ...v }); });
    },
    'rec-del': arg => { const [name, id] = arg.split(':'); confirmSheet('Delete this entry?', 'This can’t be undone.', 'Delete', () => { W.S[name] = W.S[name].filter(x => x.id !== id); W.save(); render(); }); },
    'refund-add': () => formSheet('Refund or income', [{ k: 'date', label: 'Date', type: 'date', value: today(), req: true }, { k: 'amount', label: 'Amount (₹)', type: 'number', step: 0.01, req: true }, { k: 'note', label: 'Note', ph: 'Office reimbursement' }], v => { W.S.refunds.push({ id: uid(), ...v, amount: +v.amount }); }),
    'refund-del': id => confirmSheet('Delete this entry?', 'This can’t be undone.', 'Delete', () => { W.S.refunds = W.S.refunds.filter(r => r.id !== id); W.save(); render(); }),
    'charge-edit': id => {
      const c = W.allCharges().find(x => x.id === id); if (!c) return;
      const e = W.S.chargeEdits[id] || {};
      formSheet(`${W.shortDay(c.start)} · ${c.fromSoc ?? '?'}% → ${c.toSoc ?? '?'}%`, [
        { k: 'kind', label: 'Type', type: 'select', value: W.chargeKind(c), options: [['home', 'Home charge'], ['fast', 'Fast or public charge']] },
        { k: 'place', label: 'Place', value: e.place || '', ph: W.chargePlace(c) },
        { k: 'cost', label: 'What you paid (₹), empty to use your home price', type: 'number', step: 0.01, value: e.cost ?? '' },
      ], v => {
        W.S.chargeEdits[id] = { kind: v.kind, place: v.place.trim() || undefined, cost: v.cost === '' ? undefined : +v.cost };
      }, `${c.kwh ? W.nf(c.kwh, 1) + ' kWh added' : ''}${c.maxKw ? ' · up to ' + W.nf(c.maxKw, 1) + ' kW' : ''}`);
    },
    'activity-item': arg => {
      const [kind, key] = arg.split(':');
      if (kind === 'charge') return actions['charge-edit'](key);
      if (kind === 'trip') {
        const t = (W.hist().trips || []).find(x => String(x.start) === key); if (!t) return;
        const tt = W.tripTime(t);
        const when = tt.stopped ? `${W.dayLabel(t.end)}: parked at ${W.clock(t.end)}, set off after ${W.dayKey(t.start) === W.dayKey(t.end) ? '' : W.dayLabel(t.start) + ' '}${W.clock(t.start)}`
          : tt.known ? `${W.dayLabel(t.start)}, ${W.clock(t.start)} – ${W.clock(t.end)}` : `Between ${W.between(t.start, t.end)}`;
        const el = sheet(`<h2>Distance driven · ${W.km(t.km, 1)}</h2><p>${when}${t.fromSoc != null ? ` · battery ${t.fromSoc}% → ${t.toSoc}%` : ''}</p><p class="tiny">${tt.known && !tt.stopped ? 'From two readings of the car a few minutes apart.' : 'The bridge reads the car from time to time, and this drive happened between two readings. The more often the car is read (opening the app, or the widget’s Ask the car option), the closer the times get.'}</p><button class="btn soft full" data-biz>${V.I('briefcase')} Log as a business trip</button><button class="btn ghost full" data-close>Close</button>`);
        el.querySelector('[data-biz]').addEventListener('click', () => actions['biz-add']({ date: W.dayKey(t.start), km: t.km }));
        return;
      }
      const e = (W.hist().events || []).find(x => String(x.t) === key);
      if (e) sheet(`<h2>${esc(e.text)}</h2><p>${W.dayLabel(e.t)} at ${W.clock(e.t)}</p><button class="btn ghost full" data-close>Close</button>`, true);
    },
    'climate-auto': () => formSheet('Climate automation', [
      { k: 'on', label: 'Status', type: 'select', value: W.S.climateAuto.on ? '1' : '0', options: [['1', 'On'], ['0', 'Off']] },
      { k: 'time', label: 'Start at (weekdays)', type: 'time', value: W.S.climateAuto.time },
    ], v => { W.S.climateAuto.on = v.on === '1'; W.S.climateAuto.time = v.time; },
      'Saved here as your plan. To run it automatically, add a schedule to the “Car command” workflow (see README).'),
    import: () => { const f = document.getElementById('import-file'); f.value = ''; f.click(); },
    export: () => {
      const rows = [['date', 'time', 'place', 'type', 'start %', 'end %', 'kWh', 'cost ₹']];
      for (const c of W.allCharges()) { const cost = W.chargeCost(c); rows.push([W.dayKey(c.start), W.clock(c.start), W.chargePlace(c), W.chargeKind(c), c.fromSoc, c.toSoc, c.kwh?.toFixed(2), cost?.toFixed(2)]); }
      for (const r of W.S.refunds) rows.push([r.date, '', r.note || 'Refund', 'refund', '', '', '', (-r.amount).toFixed(2)]);
      textOut('Expenses', W.csv(rows), 'windsor-charging.csv');
    },
    'export-activity': () => {
      const rows = [['date', 'time', 'kind', 'title', 'detail']];
      for (const i of W.activity()) rows.push([W.dayKey(i.t), W.clock(i.t), i.kind, i.title, i.detail]);
      textOut('Activity', W.csv(rows), 'windsor-activity.csv');
    },
    'copy-gist': () => copyText(W.gistIdFrom(W.S.gistId), 'Gist ID copied'),
    'copy-script': async name => {
      try {
        const res = await fetch('widgets/' + encodeURIComponent(name), { cache: 'no-store' });
        if (!res.ok) throw new Error();
        copyText(await res.text(), 'Script copied');
      } catch (e) { toast('Couldn’t load the script. Copy it from the widgets folder in your repository.'); }
    },
    backup: () => { const s = structuredClone(W.S); s.readToken = ''; s.commands.token = ''; copyText(JSON.stringify(s), 'Backup copied'); },
    restore: () => {
      const el = sheet(`<h2>Restore a backup</h2><p>Paste a backup copied from this app. It replaces your settings and records on this phone.</p><div class="field"><textarea id="restore-text" placeholder="{&quot;v&quot;:1,…}"></textarea></div><div class="btnrow"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" data-ok>Restore</button></div>`);
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const s = JSON.parse(el.querySelector('#restore-text').value);
          if (!s || s.v !== 1) throw new Error();
          const keep = { readToken: W.S.readToken, token: W.S.commands.token };
          Object.assign(W.S, s); W.S.readToken = W.S.readToken || keep.readToken; W.S.commands.token = W.S.commands.token || keep.token;
          W.save(); closeSheet(); W.feed = null; W.refresh().then(render); toast('Backup restored');
        } catch (e) { toast('That doesn’t look like a backup from this app.'); }
      });
    },
    wipe: () => confirmSheet('Delete all data on this phone?', 'Settings, records, costs and tokens are removed. Your gist and repository are not touched.', 'Delete', () => { W.resetAll(); W.feed = null; W.refresh().then(() => go('home', false)); toast('Deleted'); }),
  };

  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      if (tab.dataset.tab === cur) { window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); return; }
      stack = []; go(tab.dataset.tab, false, 'tab'); return;
    }
    const el = e.target.closest('[data-act],[data-go]');
    if (!el || el.disabled) return;
    if (el.dataset.act) {
      const fn = actions[el.dataset.act];
      if (fn) { e.preventDefault(); fn(el.dataset.arg); }
    } else if (el.dataset.go) { closeSheet(); go(el.dataset.go); }
  });

  function setPath(path, value) {
    const keys = path.split('.'); let o = W.S;
    while (keys.length > 1) o = o[keys.shift()];
    o[keys[0]] = value; W.save();
  }
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.set && t.type !== 'checkbox') setPath(t.dataset.set, t.value);
    if (t.dataset.trip) {
      UI.trip[t.dataset.trip] = t.type === 'range' || t.type === 'number' ? +t.value : t.value;
      const lab = document.getElementById(t.id + '-v'); if (lab) lab.textContent = t.value + '%';
      document.getElementById('trip-out').innerHTML = V.tripOut();
    }
    if (t.dataset.actInput === 'search') { UI.search = t.value; render(); }
    if (t.dataset.actInput === 'acct-search') {
      const q = t.value.trim().toLowerCase();
      for (const sec of app.querySelectorAll('.acct-sec')) {
        let any = false;
        for (const r of sec.querySelectorAll('.row')) { const hit = !q || r.textContent.toLowerCase().includes(q); r.style.display = hit ? '' : 'none'; any ||= hit; }
        sec.style.display = any ? '' : 'none';
      }
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.set && t.type === 'checkbox') { setPath(t.dataset.set, t.checked); if (t.dataset.set === 'commands.on') render(); }
    if (t.dataset.set === 'googleKey') {
      // A new key needs a fresh load of Google's script.
      if (gmLoading) return location.reload();
      W.gmFailed = false; render();
      if (W.S.googleKey.trim()) toast('Loading Google Maps…');
    }
    if (t.dataset.set === 'commands.token' || t.dataset.set === 'commands.repo') { if (cur === 'connection' || cur === 'commands') render(); refreshNow(true); }
    if (t.dataset.actChange === 'tyre') { UI.tyre = t.value; render(); }
    if (t.id === 'import-file' && t.files[0]) importCsv(t.files[0]);
    if (t.id === 'photo-file' && t.files[0]) { usePhoto(t.files[0], pickSlot); t.value = ''; }
    if (t.dataset.set === 'car.name') render();
  });

  let pickSlot = 'hero';
  async function usePhoto(file, slot = 'hero') {
    toast('Preparing your photo…');
    try {
      const r = await PHOTO.process(file);
      await PHOTO.save(r.blob, slot);
      transition('fade', () => { if (slot === 'hero') W.S.car.photo = true; W.save(); render(); });
      const what = slot === 'top' ? 'Top view' : 'Home picture';
      toast(r.cut ? `${what} added` : `${what} added. It keeps its background, so it shows as a picture card.`);
    } catch (e) { toast('Couldn’t use that photo: ' + e.message); }
  }

  async function importCsv(file) {
    const rows = W.parseCsv(await file.text());
    let n = 0;
    for (const r of rows) {
      const [d, from, to, kwh, cost, place] = r.map(s => s.trim());
      let t;
      if (/^\d{4}-\d{2}-\d{2}/.test(d)) t = new Date(d.replace(' ', 'T')).getTime() / 1000;
      else if (/^\d{1,2}[/.-]\d{1,2}[/.-]\d{4}/.test(d)) { const [dd, mm, yy] = d.split(/[/.-]/).map(Number); t = new Date(yy, mm - 1, dd, 12).getTime() / 1000; }
      if (!t || isNaN(t)) continue;
      const id = 'i' + Math.round(t) + n;
      W.S.imported.push({ id, start: t, end: t, fromSoc: from === '' ? null : +from, toSoc: to === '' ? null : +to, kwh: kwh === '' ? null : +kwh, maxKw: 0 });
      W.S.chargeEdits[id] = { cost: cost === '' || cost == null ? undefined : +cost, place: place || 'Imported charge', kind: /home/i.test(place || '') ? 'home' : 'fast' };
      n++;
    }
    W.save(); render();
    toast(n ? `Imported ${n} charge${n > 1 ? 's' : ''}` : 'No rows with a date found. Use: date, start %, end %, kWh, cost, place.');
  }

  /* ------------------------------------------------------------ pull to refresh */
  const ptr = document.createElement('div');
  ptr.className = 'ptr';
  ptr.setAttribute('aria-hidden', 'true');
  ptr.innerHTML = V.I('refresh-cw');
  document.body.appendChild(ptr);

  // One file picker for every "Choose photo" button, wherever it is.
  const photoInput = document.createElement('input');
  Object.assign(photoInput, { type: 'file', id: 'photo-file', accept: 'image/*', hidden: true });
  document.body.appendChild(photoInput);
  let pull = null;
  addEventListener('touchstart', e => {
    if (scrollY > 0 || e.touches.length > 1 || !TABS.includes(cur) || document.querySelector('.scrim') || ptr.classList.contains('busy')) return;
    pull = { y0: e.touches[0].clientY, d: 0 };
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!pull) return;
    const d = e.touches[0].clientY - pull.y0;
    if (d <= 0 || scrollY > 0) { pull.d = 0; ptr.style.cssText = ''; return; }
    pull.d = d;
    const p = Math.min(1, d / 110);
    ptr.style.transition = 'none';
    ptr.style.opacity = p;
    ptr.style.transform = `translate(-50%, ${Math.min(70, d * 0.45)}px) rotate(${d * 2.2}deg) scale(${0.6 + p * 0.4})`;
    ptr.classList.toggle('ready', d >= 110);
  }, { passive: true });
  addEventListener('touchend', async () => {
    if (!pull) return;
    const ok = pull.d >= 110;
    pull = null;
    ptr.style.transition = '';
    if (!ok) { ptr.style.cssText = ''; ptr.classList.remove('ready'); return; }
    ptr.classList.add('busy');
    ptr.style.transform = 'translate(-50%, 44px)';
    const t0 = Date.now();
    const done = refreshNow();
    if (!canAsk()) await done; // asking the car takes a minute: the banner shows it, so let go now
    await sleep(Math.max(0, 700 - (Date.now() - t0)));
    ptr.classList.remove('busy', 'ready');
    ptr.style.cssText = '';
  });

  /* ------------------------------------------------------------ start */
  let lastFetch = 0;
  async function tick(force) {
    if (W.isSample() && !force) return;
    if (!force && Date.now() - lastFetch < 60000) return;
    lastFetch = Date.now();
    await W.refresh();
    quietRender();
  }
  document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible') { applyText(); await tick(); refreshNow(true); } });
  setInterval(() => { if (document.visibilityState === 'visible') tick(); }, 120000);
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (W.S.theme === 'system') render(); });

  cur = routeOk(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  V.firstHome = true;
  Promise.all([W.refresh(), PHOTO.load()]).then(() => { lastFetch = Date.now(); render('load'); refreshNow(true); });
}
