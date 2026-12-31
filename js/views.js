/* Every screen of the app. Each returns HTML; values from the car feed are escaped. */
(function () {
  const { esc } = W;
  const V = (window.V = {});
  const UI = (window.UI = { cat: 'doors', tyre: null, span: 30, month: 0, filter: 'all', search: '', showSearch: false, limit: 40, trip: null });

  const I = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LUCIDE[n] || ART.icons[n] || ''}</svg>`;
  V.I = I;
  const chev = I('chevron-right', 'chev');
  const attrs = o => (o.go ? ` data-go="${o.go}"` : '') + (o.act ? ` data-act="${o.act}"` : '') + (o.arg != null ? ` data-arg="${esc(o.arg)}"` : '');
  function row(o) {
    const tag = o.go || o.act ? 'button' : 'div';
    const ic = o.icon ? (o.box ? `<span class="ib">${I(o.icon)}</span>` : I(o.icon, 'blue')) : '';
    return `<${tag} class="row${o.icon ? '' : ' noicon'}"${attrs(o)}>${ic}<span class="t"><b>${o.title}</b>${o.sub ? `<span>${o.sub}</span>` : ''}</span>${o.val != null ? `<span class="val">${o.val}</span>` : ''}${o.right || ''}${tag === 'button' && !o.noChev ? chev : ''}</${tag}>`;
  }
  V.row = row;
  const list = rows => `<div class="list">${rows.join('')}</div>`;
  const nav = (title, opts = {}) => `<header class="nav">${opts.noBack ? '' : `<button class="back" data-act="back" aria-label="Back">${I('chevron-left')}</button>`}<h1>${title}</h1>${opts.right ? `<div class="right">${opts.right}</div>` : ''}</header>`;
  const tile = (icon, v, l, extra = '') => `<div class="tile${extra.includes('flag') ? ' alert' : ''}">${icon}<div class="v num">${v}</div><div class="l">${l}</div>${extra}</div>`;
  const kv = (k, v) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`;
  const sampleBadge = () => W.isSample() ? ' <span class="badge">Sample</span>' : '';
  const yesno = (b, y = 'Open', n = 'Closed') => b == null ? 'Not reported' : b ? y : n;
  const toggle = (key, on, label) => `<label class="toggle" aria-label="${label}"><input type="checkbox" data-set="${key}" ${on ? 'checked' : ''}><span></span></label>`;
  /* The car: the owner's photo when they've added one, otherwise the drawing in their paint colour.
     `main` marks the one picture per screen that morphs between screens. */
  V.car = function (o = {}) {
    const st = W.car(), charging = o.status && W.isCharging(), moving = o.status && !!st.moving;
    if (PHOTO.url && W.S.car.photo) {
      return `<span class="photo${PHOTO.scene ? ' scene' : ''}${o.main ? ' vtcar' : ''}${o.arrive ? ' arrive' : ''}${charging ? ' charging' : ''}${W.S.car.flip ? ' flip' : ''}"${o.w ? ` style="width:${o.w}px"` : ''}><img src="${PHOTO.url}" alt="${esc(W.S.car.name)}" decoding="async"></span>`;
    }
    const svg = ART.carSide(W.paint(), { cls: [o.main && 'vtcar', o.arrive && 'arrive'].filter(Boolean).join(' '), charging, moving, label: esc(W.S.car.name) });
    return o.w ? svg.replace('<svg ', `<svg style="width:${o.w}px" `) : svg;
  };
  // The car from above: the owner's top-view photo when there is one, else the drawing.
  V.top = function (open) {
    if (PHOTO.top) return `<span class="topphoto${W.S.car.topTurn ? ' turn' : ''}"><img src="${PHOTO.top}" alt="${esc(W.S.car.name)} from above" decoding="async">${ART.carTopOpen(open)}</span>`;
    return ART.carTop(W.paint(), open);
  };
  const cnt = (k, v, text) => v == null || isNaN(v) ? (text ?? '—') : `<span data-count="${Math.round(v)}" data-k="${k}">${text ?? Math.round(v)}</span>`;
  V.cnt = cnt;
  const modelLine = () => `${W.CAR.model} ${W.CAR.variant} · ${W.CAR.batteryKWh} kWh`;
  V.modelLine = modelLine;

  /* ------------------------------------------------------------ map */
  function streets(seed) {
    let s = Math.abs(Math.floor(seed * 1e6)) % 2147483646 + 1;
    const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    let out = '';
    for (let i = 0; i < 7; i++) {
      const y1 = r() * 300, y2 = r() * 300;
      out += `<path d="M-20 ${y1} C 120 ${y1 + 30 * (r() - .5)}, 260 ${y2 + 40 * (r() - .5)}, 420 ${y2}" stroke="#39414c" stroke-width="${6 + r() * 10}" fill="none"/>`;
      const x1 = r() * 400, x2 = r() * 400;
      out += `<path d="M${x1} -20 C ${x1 + 30 * (r() - .5)} 100, ${x2} 200, ${x2} 320" stroke="#333a44" stroke-width="${3 + r() * 6}" fill="none"/>`;
    }
    out += `<ellipse cx="${60 + r() * 280}" cy="${40 + r() * 200}" rx="${30 + r() * 40}" ry="${20 + r() * 30}" fill="#2c3a34"/>`;
    return `<svg class="street" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><rect width="400" height="300" fill="#2a3039"/>${out}</svg>`;
  }
  V.map = function (p, opts = {}) {
    if (!p || p.lat == null) {
      return `<div class="map${opts.tall ? ' tall' : ''}">${streets(0.37)}<div class="center" style="position:absolute;inset:0;display:grid;place-items:center;color:#9aa1ad">${I('map-pin-off', 'lg')}</div>${opts.tools ? tools() : ''}<div class="fade"><b>Car position unavailable</b><span>The car hasn't sent a GPS fix yet</span></div></div>`;
    }
    const pin = `<svg class="pin" width="44" height="54" viewBox="0 0 44 54"><path d="M22 52C22 52 40 33 40 21A18 18 0 0 0 4 21c0 12 18 31 18 31Z" fill="#74aef6" stroke="#0d1b2e" stroke-width="2"/><circle cx="22" cy="21" r="7" fill="#0d1b2e"/></svg>`;
    // Google Maps, once a key is set: app.js puts a live Google map into this box after
    // each render, reusing the same map so each screen counts as one map load.
    if (W.useGoogle()) {
      const slot = opts.slot || (opts.tall ? 'location' : 'home');
      return `<div class="map g${opts.tall ? ' tall' : ''}${opts.caption ? ' has-cap' : ''}"${opts.go ? ` data-go="${opts.go}"` : ''} data-g="${slot}" data-lat="${p.lat}" data-lon="${p.lon}" data-live="${opts.tall ? 1 : 0}" data-from="${p.from || 'car'}">${streets(p.lat + p.lon)}<span class="pulse"></span>${pin}${opts.tools ? tools() : ''}${opts.caption || ''}</div>`;
    }
    const z = 16, n = 2 ** z;
    const x = (p.lon + 180) / 360 * n * 256;
    const lr = p.lat * Math.PI / 180;
    const y = (1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2 * n * 256;
    const tx = Math.floor(x / 256), ty = Math.floor(y / 256);
    let imgs = '';
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      imgs += `<img alt="" loading="lazy" decoding="async" style="opacity:0" src="https://tile.openstreetmap.org/${z}/${tx + dx}/${ty + dy}.png">`;
    }
    const left = -(x - (tx - 1) * 256), top = -(y - (ty - 1) * 256);
    return `<div class="map${opts.tall ? ' tall' : ''}"${opts.go ? ` data-go="${opts.go}"` : ''}>${streets(p.lat + p.lon)}<div class="tiles" style="left:calc(50% + ${left}px);top:calc(50% + ${top}px)">${imgs}</div><span class="pulse"></span>${pin}${opts.tools ? tools() : ''}<span class="credit">© OpenStreetMap</span>${opts.caption || ''}</div>`;
  };
  function tools() {
    return `<div class="tools"><button data-act="cmd" data-arg="find_car" aria-label="Flash lights and sound horn">${I('siren')}</button><button data-act="cmd" data-arg="find_car" aria-label="Sound horn">${I('megaphone')}</button></div>`;
  }
  V.parkedPoint = () => { const st = W.st() || {}; return st.parked || st.location || null; };
  V.parkedCaption = function () {
    const st = W.st() || {}, car = W.car();
    const p = st.parked;
    if (car.moving) return `<div class="fade"><b>Driving</b><span>${W.km(car.speedKmh)}/h · updated ${W.ago(W.updated())}</span></div>`;
    if (!p) return `<div class="fade"><b>Last known position</b><span>${st.location ? 'Updated ' + W.ago(st.location.at) : ''}</span></div>`;
    return `<div class="fade"><b>Parked · ${W.dur(W.now() - p.since)}</b><span>${esc(p.address || `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`)}</span></div>`;
  };

  /* ------------------------------------------------------------ home */
  V.home = function () {
    const car = W.car(), soc = W.soc();
    const status = W.isCharging() ? `${I('zap', 'sm')} Charging` : W.isPlugged() ? `${I('plug', 'sm')} Plugged in` : car.moving ? `${I('navigation', 'sm')} Driving` : `${I('circle-dot', 'sm')} Parked`;
    const ta = W.tyreAnalysis();
    const recent = (W.hist().events || []).filter(e => e.type !== 'charge' && e.type !== 'tyre' && W.now() - e.t < 86400 && W.S.checks[e.type === 'aux' ? 'aux' : 'unlocked'] !== false).slice(-1)[0];
    let alert = '';
    if (W.S.checks.tyreDrop && ta.worst) alert = `<button class="alertbar" data-go="tyres">${I('triangle-alert')}<span>${W.tyreNames[ta.worst]} tyre is losing pressure. Check it for a slow puncture.</span>${chev}</button>`;
    else if (recent) alert = `<button class="alertbar" data-go="activity">${I('triangle-alert')}<span>${esc(recent.text)} · ${W.ago(recent.t)}</span>${chev}</button>`;
    else if (soc != null && soc < W.S.checks.lowSoc && !W.isCharging()) alert = `<button class="alertbar" data-go="charging">${I('battery')}<span>Battery is at ${Math.round(soc)}%. Plan a charge soon.</span>${chev}</button>`;
    const lockLabel = car.locked === false ? 'Lock car' : 'Unlock car';
    const lockState = car.locked == null ? 'Not reported' : car.locked ? 'Locked' : 'Unlocked';
    const alerts = (W.hist().events || []).filter(e => e.type !== 'charge' && W.now() - e.t < 86400).length + (W.S.checks.tyreDrop && ta.worst ? 1 : 0);
    return `<div class="screen flush">
      <div class="brand"><img class="mark" src="icons/icon-192.png?v=20261231-1" alt=""><b>Halo</b><span style="flex:1"></span>
        <button class="roundb" data-go="activity" aria-label="Activity${alerts ? `, ${alerts} new` : ''}">${I('bell')}${alerts ? `<i class="dotn">${alerts}</i>` : ''}</button>
        <button class="roundb" data-go="account" aria-label="Account">${I('circle-user')}</button></div>
      <section class="hero">
        <div class="hero-top"><div><h1>${esc(W.S.car.name)}</h1><div class="sub">Updated · ${W.ago(W.updated())}</div></div><button class="pill" data-go="charging">${status}</button></div>
        <div class="carbox">${V.car({ main: true, status: true, arrive: V.firstHome })}</div>
        <div class="stats">
          <div><div class="lab">${I('battery-medium', 'sm')}Battery</div><div class="stat">${cnt('home-soc', soc)}<small>%</small></div></div>
          <div><div class="lab">${I('navigation', 'sm')}Range</div><div class="stat">${cnt('home-range', W.range() == null ? null : +String(W.kmNum(W.range())).replace(/,/g, ''), W.kmNum(W.range()))}<small>${W.distUnit()}</small></div></div>
          <div><div class="lab">${I('thermometer', 'sm')}Cabin</div><div class="stat">${car.insideC != null ? W.temp(car.insideC, false).replace('°', '') : '—'}<small>${W.S.units.temp === 'F' ? '°F' : '°C'}</small></div></div>
        </div>
      </section>
      ${alert}
      <div class="homegrid">
        <button class="tile climate" data-go="climate">
          <div style="display:flex;justify-content:space-between">${I('fan', 'lg blue')}${chev}</div>
          <div><div class="temp num">${car.insideC != null ? W.temp(car.insideC, false) : '—'}</div><div style="display:flex;justify-content:space-between;align-items:end"><div><b>Climate</b><div class="sub">${car.climate ? 'On' : car.climate === false ? 'Off' : 'Not reported'}</div></div>${I('snowflake', 'lg faint')}</div></div>
        </button>
        <button class="tile act" data-act="lock">${I(car.locked === false ? 'lock-open' : 'lock')}<span class="t"><b>${lockLabel}</b><span>${lockState}</span></span></button>
        <button class="tile act" data-act="keyless">${I('key-round')}<span class="t"><b>Keyless start</b><span>Bluetooth key</span></span></button>
      </div>
      ${V.map(V.parkedPoint(), { tools: true, go: 'location', caption: V.parkedCaption() })}
      ${list([row({ icon: 'route', title: 'Plan a trip', sub: 'Charging stops from your car’s range', go: 'trip' })])}
      ${list([row({ icon: 'wrench', title: 'Ownership folder', sub: 'Services, lease, business trips & dealer', go: 'ownership' })])}
      <p class="center faint small">${modelLine()}${W.isSample() ? ' · sample data' : ''}</p>
    </div>`;
  };

  /* ------------------------------------------------------------ climate */
  V.climate = function () {
    const car = W.car(), on = car.climate;
    const seat = w => `<div style="display:grid;justify-items:center;gap:calc(6 * var(--px))"><div style="width:${w * .55}px;height:calc(22 * var(--px));border-radius:calc(11 * var(--px));background:#4b5059"></div><div style="width:${w}px;height:calc(50 * var(--px));border-radius:calc(24 * var(--px));background:#3f444c;display:grid;place-items:center;color:#8fbcf7">${I('wind')}</div><div style="width:${w}px;height:calc(30 * var(--px));border-radius:calc(15 * var(--px));background:#474c55"></div></div>`;
    return `${nav('Climate')}<div class="screen">
      <div class="obs"><b>${esc(W.S.car.name)}</b><span class="sub">${on ? 'On' : on === false ? 'Off' : 'Not reported'}</span><span class="sub small">Updated · ${W.ago(W.updated())}</span></div>
      <div style="margin:0 auto;width:min(100%,calc(340 * var(--px)));border-radius:calc(56 * var(--px));padding:calc(26 * var(--px)) calc(22 * var(--px)) calc(30 * var(--px));background:linear-gradient(#253041,#191c22);border:1px solid var(--line);display:grid;gap:calc(24 * var(--px))">
        <div style="display:flex;justify-content:flex-end;padding-right:calc(44 * var(--px))">${I('steering', 'lg')}</div>
        <div style="display:flex;justify-content:space-around">${seat(104)}${seat(104)}</div>
        <div style="display:flex;justify-content:space-around">${seat(64)}${seat(64)}${seat(64)}</div>
      </div>
      <button class="linkrow" data-go="interior" style="justify-content:center;color:var(--ink)">${I('arrow-up-right', 'sm')} Cabin readings</button>
      <div class="card" style="display:grid;gap:calc(16 * var(--px));text-align:center">
        <div class="sub">Inside ${W.temp(car.insideC)} · Outside ${W.temp(car.outsideC)}</div>
        <button class="btn blue full" data-act="cmd" data-arg="${on ? 'climate_off' : 'climate_on'}">${I(on ? 'power' : 'snowflake')} ${on ? 'Turn climate off' : 'Start climate'}</button>
        <p class="note">MG’s service switches the air conditioning on or off. It runs at the temperature last set in the car.</p>
      </div>
      ${list([
        row({ icon: 'clock', title: 'Climate automation', sub: W.S.climateAuto.on ? `Weekdays at ${esc(W.S.climateAuto.time)}` : 'Start climate at a set time', act: 'climate-auto' }),
        row({ icon: 'thermometer', title: 'Cabin readings', sub: 'Inside and outside temperature', go: 'interior' }),
      ])}
      <p class="note center">Commands go through your GitHub bridge and take about a minute to reach the car.</p>
    </div>`;
  };

  /* ------------------------------------------------------------ trip planner */
  V.trip = function () {
    const soc = Math.round(W.soc() ?? 80);
    if (!UI.trip) UI.trip = { from: 'Home', to: '', km: 150, start: soc, reserve: 15, cons: Math.round(W.consumption() * 10) / 10 };
    const T = UI.trip;
    return `${nav('Trip planner')}<div class="screen">
      <div class="card form">
        <div class="field"><label for="t-from">From</label><input id="t-from" data-trip="from" value="${esc(T.from)}" placeholder="Choose a start"></div>
        <div class="field"><label for="t-to">To</label><input id="t-to" data-trip="to" value="${esc(T.to)}" placeholder="Choose a destination"></div>
        <div class="field"><label for="t-km">Distance by road (${W.distUnit()})</label><input id="t-km" type="number" inputmode="decimal" min="1" data-trip="km" value="${T.km}"></div>
        <div style="display:flex;gap:calc(16 * var(--px));flex-wrap:wrap">
          <button class="linkrow" data-act="trip-swap">${I('arrow-up-down', 'sm')} Reverse trip</button>
          <button class="linkrow" data-act="trip-round">${I('repeat', 'sm')} Round trip</button>
        </div>
      </div>
      <div class="card form">
        <div><div class="sub small">Charger types</div><b>CCS2 fast charging · Type 2 AC</b><div class="sub small">From ${W.CAR.model} ${W.CAR.variant}</div></div>
        <div class="field"><label for="t-start">Battery before you leave: <b id="t-start-v">${T.start}%</b></label><input id="t-start" type="range" min="10" max="100" step="1" data-trip="start" value="${T.start}"></div>
        <div class="field"><label for="t-res">Arrive at each stop with at least: <b id="t-res-v">${T.reserve}%</b></label><input id="t-res" type="range" min="5" max="40" step="1" data-trip="reserve" value="${T.reserve}"></div>
        <div class="field"><label for="t-cons">Energy use (kWh per 100 km)</label><input id="t-cons" type="number" step="0.1" min="8" max="30" data-trip="cons" value="${T.cons}"></div>
        <p class="note" style="margin:0">Your car’s saved reading is ${soc}% · ${W.ago(W.updated())}. Highway driving at 90–100 km/h usually uses more than town driving.</p>
      </div>
      <div id="trip-out">${V.tripOut()}</div>
    </div>`;
  };
  V.tripOut = function () {
    const T = UI.trip, B = W.CAR.batteryKWh;
    const km = W.S.units.distance === 'mi' ? (+T.km || 0) / 0.621371 : +T.km || 0;
    const cons = Math.max(5, +T.cons || W.CAR.consumption), reserve = +T.reserve, start = +T.start;
    if (!km) return `<p class="note">${I('map', 'sm')} Choose a destination and its distance. We’ll add suitable charging stops along the way.</p>`;
    const need = km * cons / 100;
    const pct = d => d * cons / 100 / B * 100, reach = soc => Math.max(0, (soc - reserve) / 100 * B / cons * 100);
    const stopTo = 80, legs = [];
    let pos = 0, soc = start;
    while (pos + reach(soc) < km && legs.length < 8) {
      pos += reach(soc);
      const to = Math.min(stopTo, Math.ceil((reserve + pct(km - pos) + 5) / 5) * 5);
      legs.push({ km: pos, from: Math.min(soc, reserve), to, min: Math.max(5, Math.round((to - Math.min(soc, reserve)) / 100 * B / 40 * 60 / 5) * 5) });
      soc = to;
    }
    const arrive = Math.round(soc - pct(km - pos));
    const mins = legs.reduce((t, l) => t + l.min, 0);
    const li = (cls, title, sub) => `<li class="${cls}"><span class="dot"></span><div><b>${title}</b><span class="sub">${sub}</span></div></li>`;
    const timeline = [
      li('', esc(T.from || 'Start'), `${W.kmNum(0)} ${W.distUnit()} · leave with ${start}%`),
      ...legs.map((l, i) => li('charge', l.km < 1 ? 'Charge before you leave' : `Stop ${i + 1} · DC fast charge`, `${l.km < 1 ? '' : `${W.kmNum(l.km)} ${W.distUnit()} · arrive with ${l.from}%, `}charge to ${l.to}% · about ${W.dur(l.min * 60)}`)),
      li('end', esc(T.to || 'Destination'), `${W.kmNum(km)} ${W.distUnit()} · arrive with about ${arrive}%`),
    ].join('');
    const verdict = legs.length ? `${legs.length} charging stop${legs.length > 1 ? 's' : ''} · about ${W.dur(mins * 60)} charging` : `No charging needed · arrive with about ${arrive}%`;
    return `<div class="card" style="display:grid;gap:calc(12 * var(--px))">
      <div class="h2" style="margin:0">${verdict}</div>
      <div class="sub small">${W.km(km)} uses about ${W.nf(need, 1)} kWh of your ${B} kWh battery.</div>
      <ol class="legs">${timeline}</ol>
      ${legs.length ? `<p class="note" style="margin:0">Stops are placed as late as your ${reserve}% reserve allows, and each charges only as far as you need, up to ${stopTo}%. Times assume a DC fast charger (${W.CAR.dcKw}). Look up chargers near each stop in your charging network’s app before you go.</p>` : ''}
    </div>`;
  };

  /* ------------------------------------------------------------ ownership */
  V.ownership = function () {
    return `${nav('Ownership folder')}<div class="screen">
      ${list([row({ icon: 'gauge', title: 'Lease kilometres', go: 'lease' }), row({ icon: 'briefcase', title: 'Business trips', go: 'business' })])}
      <div class="empty">${V.car({ main: true, w: 200 })}<b>${esc(W.S.car.name)}</b><span>${modelLine()}</span></div>
      ${list([
        row({ icon: 'file-text', title: 'Service records', go: 'maintenance' }),
        row({ icon: 'calendar', title: 'Service appointments', go: 'appointments' }),
        row({ icon: 'map-pin', title: 'Preferred MG dealer', go: 'dealer' }),
      ])}
    </div>`;
  };

  V.lease = function () {
    const sample = !W.S.lease && W.isSample();
    const L = W.S.lease || (sample ? W.SAMPLE_EXTRAS.lease : null);
    if (!L) return `${nav('Lease kilometres')}<div class="screen"><div class="card empty">${I('gauge', 'lg blue')}<b>No lease set up</b><span>Add your lease terms to see if you’re on track for your kilometre allowance.</span><button class="btn primary" data-act="lease-setup">Set up lease</button></div></div>`;
    const c = W.leaseCalc(L);
    const f = c ? Math.min(100, c.used / c.total * 100) : 0;
    const e = (k, label, val) => row({ title: label, val, act: 'lease-edit', arg: k });
    return `${nav('Lease kilometres')}<div class="screen">
      ${c ? `<div class="card">
        ${kv(`Kilometres used${sampleBadge()}`, W.km(c.used))}
        <div style="padding:calc(14 * var(--px)) 0"><div class="bar"><span style="width:${f}%"></span><i style="left:${Math.min(100, c.expected / c.total * 100)}%"></i></div></div>
        ${kv(c.ahead > 0 ? 'Ahead of allowance' : 'Within allowance by', W.km(Math.abs(c.ahead)))}
        ${kv('Projected end kilometres', W.km(c.projected))}
        ${kv('Likely excess cost', c.excessKm > 0 ? W.money(c.excessCost) : '₹0')}
        ${kv('Lease runs', `${W.date(c.start)} – ${W.date(c.end)}`)}
      </div>
      <p class="note">The marker shows where your allowance says you should be today. Uses the car’s latest odometer reading.</p>` : '<p class="note">Waiting for an odometer reading from the car.</p>'}
      ${list([
        e('start', 'Start date', W.date(W.parseDay(L.start))),
        e('months', 'Term (months)', L.months),
        e('annualKm', 'Annual allowance', W.km(L.annualKm)),
        row({ title: 'Total allowance', val: W.km(L.annualKm * L.months / 12) }),
        e('excessPerKm', 'Excess cost per km', W.money(L.excessPerKm, 2)),
        e('startOdo', 'Odometer at start', W.km(L.startOdo)),
      ])}
    </div>`;
  };

  function fyStart() { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return new Date(y, 3, 1).getTime() / 1000; }
  V.business = function () {
    const { list: trips, sample } = W.mine('businessTrips');
    const fy = fyStart();
    const inFy = trips.filter(t => W.parseDay(t.date) >= fy);
    const km = inFy.reduce((s, t) => s + (+t.km || 0), 0);
    return `${nav('Business trips')}<div class="screen">
      <div class="card"><div class="sub small">This financial year${sample ? ' <span class="badge">Sample</span>' : ''}</div>
        <div class="week" style="margin-top:calc(8 * var(--px))"><div><b class="num">${W.kmNum(km, 0)}<small> ${W.distUnit()}</small></b><span class="sub">Driven</span></div><div><b class="num">${inFy.length}</b><span class="sub">Trips</span></div><div><b class="num">${W.money(km * W.S.business.rate, 0)}</b><span class="sub">To claim</span></div></div>
      </div>
      ${list([row({ icon: 'banknote', title: 'Claim rate', val: W.money(W.S.business.rate, 2) + ' per km', act: 'biz-rate' })])}
      <button class="btn primary full" data-act="biz-add">${I('plus')} Add a business trip</button>
      ${trips.length ? list(trips.slice().sort((a, b) => W.parseDay(b.date) - W.parseDay(a.date)).map(t => row({ icon: 'briefcase', title: esc(t.purpose || 'Business trip'), sub: W.date(W.parseDay(t.date)), val: W.km(t.km, 1), act: sample ? null : 'biz-del', arg: t.id, noChev: true }))) : '<p class="note center">No business trips yet. You can also mark a drive from Activity.</p>'}
    </div>`;
  };

  function recordList(name, title, empty, fmt) {
    const { list: items, sample } = W.mine(name);
    return `${nav(title)}<div class="screen">
      <button class="btn primary full" data-act="rec-add" data-arg="${name}">${I('plus')} Add</button>
      ${items.length ? (sample ? '<p class="note">Sample entries. Add your own and these disappear.</p>' : '') + list(items.map(it => fmt(it, sample))) : `<div class="card empty">${I('notebook-pen', 'lg blue')}<b>Nothing here yet</b><span>${empty}</span></div>`}
    </div>`;
  }
  V.maintenance = () => recordList('maintenance', 'Service records', 'Keep each service with its date, odometer and cost.',
    (m, s) => row({ icon: 'wrench', title: esc(m.what), sub: `${W.date(W.parseDay(m.date))} · ${W.km(m.odo)} · ${esc(m.where || '')}`, val: m.cost ? W.money(+m.cost) : 'Free', act: s ? null : 'rec-del', arg: 'maintenance:' + m.id, noChev: true }));
  V.appointments = () => recordList('appointments', 'Service appointments', 'Add your next booking so it sits with your records.',
    (a, s) => row({ icon: 'calendar', title: esc(a.what), sub: `${W.date(W.parseDay(a.date), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${esc(a.time || '')} · ${esc(a.where || '')}`, act: s ? null : 'rec-del', arg: 'appointments:' + a.id, noChev: true }));
  V.dealer = function () {
    const d = W.S.dealer;
    const f = (k, l, t = 'text') => `<div class="field"><label for="d-${k}">${l}</label><input id="d-${k}" type="${t}" data-set="dealer.${k}" value="${esc(d[k])}"></div>`;
    return `${nav('Preferred MG dealer')}<div class="screen"><div class="card form">
      ${f('name', 'Dealer name')}${f('phone', 'Phone', 'tel')}${f('address', 'Address')}
      <div class="field"><label for="d-notes">Notes</label><textarea id="d-notes" data-set="dealer.notes" style="line-height:1.4">${esc(d.notes)}</textarea></div>
    </div>${d.phone ? `<a class="btn soft full" href="tel:${esc(d.phone.replace(/[^\d+]/g, ''))}">${I('phone')} Call ${esc(d.phone)}</a>` : ''}<p class="note">Saved on this phone as you type.</p></div>`;
  };

  /* ------------------------------------------------------------ vehicle */
  // A labelled chip beside the top view, joined to the car by a short line.
  const sideBlock = (icon, v, l, open) => `<div class="chip${open ? ' open' : ''}${v === 'Not reported' ? ' na' : ''}"><span>${l}</span><b>${v}</b></div>`;
  const warnIf = (b, text) => b ? `<span class="warn">${text}</span>` : text;
  V.vehicle = function () {
    const car = W.car(), d = car.doors || {}, w = car.windows || {}, tp = car.tyresBar || {}, lt = car.lights || {};
    const ta = W.tyreAnalysis();
    let left = '', right = '', section = '';
    if (UI.cat === 'doors') {
      left = sideBlock('door', yesno(d.passenger), 'Passenger', d.passenger) + sideBlock('door', yesno(d.rearLeft), 'Rear left', d.rearLeft);
      right = sideBlock('door', yesno(d.driver), 'Driver', d.driver) + sideBlock('door', yesno(d.rearRight), 'Rear right', d.rearRight);
      section = `<div class="h2">Doors & locks</div>${list([
        row({ icon: car.locked === false ? 'lock-open' : 'lock', title: 'Central locking', val: warnIf(car.locked === false, yesno(car.locked, 'Locked', 'Unlocked')) }),
        row({ icon: 'circle-dot', title: 'Parking brake', val: yesno(car.handbrake, 'On', 'Off') }),
        row({ icon: 'door', title: 'Boot', val: warnIf(d.boot, yesno(d.boot)) }),
        row({ icon: 'car-front', title: 'Bonnet', val: warnIf(d.bonnet, yesno(d.bonnet)) }),
      ])}`;
    } else if (UI.cat === 'windows') {
      left = sideBlock('window', yesno(w.passenger), 'Passenger', w.passenger) + sideBlock('window', yesno(w.rearLeft), 'Rear left', w.rearLeft);
      right = sideBlock('window', yesno(w.driver), 'Driver', w.driver) + sideBlock('window', yesno(w.rearRight), 'Rear right', w.rearRight);
      section = `<div class="h2">Windows & roof</div>${list([
        row({ icon: 'sun', title: 'Roof blind', val: warnIf(w.sunroof, yesno(w.sunroof)) }),
      ])}<p class="note">MG reports each window only as open or closed, not how far.</p>`;
    } else if (UI.cat === 'tyres') {
      const tb = k => sideBlock('tyre', W.pressure(tp[k]), W.tyreNames[k], ta.drops[k]);
      left = tb('fl') + tb('rl'); right = tb('fr') + tb('rr');
      const dropping = ['fl', 'fr', 'rl', 'rr'].filter(k => ta.drops[k]).map(k => W.tyreNames[k].toLowerCase());
      section = `<div class="h2">Tyres</div>${list([
        row({ icon: dropping.length ? 'triangle-alert' : 'tyre', title: dropping.length ? 'Pressure dropping' : 'Pressures look steady', sub: dropping.length ? 'Check the ' + dropping.join(' and ') + ' tyre' + (dropping.length > 1 ? 's' : '') : 'Compared with the last few days' }),
        row({ icon: 'chart-line', title: 'Tyre pressure history', sub: 'Daily lowest and highest, up to a year', go: 'tyres' }),
        row({ icon: 'gauge', title: 'Tyre monitor', val: car.tyreMonitor == null ? 'Not reported' : car.tyreMonitor === 0 ? 'No warning' : warnIf(true, 'Warning ' + esc(car.tyreMonitor)) }),
      ])}`;
    } else if (UI.cat === 'lights') {
      section = `<div class="h2">Lights</div>${list([
        row({ icon: 'headlight', title: 'Side lights', val: yesno(lt.side, 'On', 'Off') }),
        row({ icon: 'headlight', title: 'Dipped beam', val: yesno(lt.dipped, 'On', 'Off') }),
        row({ icon: 'headlight', title: 'Main beam', val: yesno(lt.main, 'On', 'Off') }),
      ])}`;
    }
    const open = UI.cat === 'doors' ? d : UI.cat === 'windows' ? w : {};
    const cats = [['doors', 'door', 'Doors'], ['windows', 'window', 'Windows'], ['tyres', 'tyre', 'Tyres'], ['lights', 'headlight', 'Lights'], ['interior', 'steering', 'Interior']];
    return `${nav('Vehicle', { noBack: true })}<div class="screen">
      <div class="seg"><button class="on">Status</button><button data-go="ownership">Ownership folder</button></div>
      <div class="obs"><b>${W.CAR.model} ${W.CAR.variant}</b><span class="sub">Observed · ${W.ago(W.updated())}</span></div>
      <div class="topview${UI.cat === 'tyres' ? ' tyres' : ''}"><div class="side">${left}</div><div>${V.top(open)}</div><div class="side">${right}</div></div>
      ${PHOTO.top ? '' : `<button class="pill usephoto" data-act="photo-pick" data-arg="top">${I('image-plus', 'sm')} Use your photo of the car from above</button>`}
      <div class="cats">${cats.map(([k, ic, l]) => `<button class="${UI.cat === k ? 'on' : ''}" ${k === 'interior' ? 'data-go="interior"' : `data-act="cat" data-arg="${k}"`}>${I(ic)}${l}</button>`).join('')}</div>
      ${section}
      <div class="h2">More about the car</div>
      ${list([
        row({ icon: 'clipboard-list', title: 'Readings', sub: 'Battery, 12 V, temperatures, odometer', go: 'readings' }),
        row({ icon: 'battery-charging', title: 'Charging', go: 'charge-info' }),
        row({ icon: 'map', title: 'Vehicle location', go: 'location' }),
        row({ icon: 'car', title: 'Vehicle & equipment', go: 'equipment' }),
        row({ icon: 'file-search', title: 'All reported data', go: 'all-data' }),
      ])}
    </div>`;
  };

  V.readings = function () {
    const car = W.car(), c = W.chg() || {};
    const eff = c.sinceChargeKm > 30 && c.sinceChargeKwh ? c.sinceChargeKwh / c.sinceChargeKm * 100 : null;
    return `${nav('Readings')}<div class="screen">
      <div class="grid2">
        ${tile(I('battery-medium', 'blue'), W.soc() != null ? Math.round(W.soc()) + ' %' : '—', 'Battery charge')}
        ${tile(I('battery', 'blue'), car.aux12V != null ? W.nf(car.aux12V, 1) + ' V' : '—', '12 V battery')}
        ${tile(I('gauge', 'blue'), W.km(car.odometerKm), 'Odometer')}
        ${tile(I('route', 'blue'), c.sinceChargeKm != null ? W.km(c.sinceChargeKm) : 'Not reported', 'Since last charge')}
        ${tile(I('navigation', 'blue'), W.km(W.range()), 'Range')}
        ${tile(I('power', 'blue'), car.canBusActive == null ? 'Not reported' : car.canBusActive ? 'Awake' : 'Asleep', 'Car systems')}
      </div>
      <p class="note">Battery charge is the energy stored now, not battery health. MG’s service does not report battery health.</p>
      <div class="card" style="padding:calc(8 * var(--px)) calc(20 * var(--px))">
        ${kv('Energy in battery', c.energyKwh != null ? W.nf(c.energyKwh, 1) + ' kWh' : 'Not reported')}
        ${kv('Used since last charge', c.sinceChargeKwh != null ? W.nf(c.sinceChargeKwh, 1) + ' kWh' : 'Not reported')}
        ${kv('Energy use', eff ? W.nf(eff, 1) + ' kWh/100 km' : 'Needs 30 km since a charge')}
        ${kv('Power mode code', car.powerModeRaw ?? 'Not reported')}
        ${kv('Speed', car.speedKmh != null ? W.km(car.speedKmh) + '/h' : 'Not reported')}
      </div>
    </div>`;
  };

  V['charge-info'] = function () {
    const c = W.chg();
    if (!c) return `${nav('Charging')}<div class="screen"><div class="card empty">${I('plug-zap', 'lg blue')}<b>No charging data yet</b><span>MG sends charging details once the car has been plugged in.</span></div></div>`;
    const fin = W.finishAt(), tgt = W.targetSoc();
    const state = W.isCharging() ? 'Charging' : c.pluggedIn ? 'Plugged in' : c.pluggedIn === false ? 'Not plugged in' : 'Not charging';
    return `${nav('Charging')}<div class="screen">
      <div class="grid2">
        ${tile(I('zap', 'blue'), state, 'State')}
        ${tile(I('plug-zap', 'blue'), W.nf(c.powerKw || 0, 1) + ' kW', 'Power')}
        ${tile(I('target', 'blue'), tgt ? '~' + tgt + ' %' : '—', 'Estimated full at')}
        ${tile(I('clock', 'blue'), c.remainingMin != null && W.isCharging() ? W.dur(c.remainingMin * 60) : '—', 'Remaining')}
        ${fin ? tile(I('calendar-clock', 'blue'), (W.dayKey(fin) !== W.dayKey(W.now()) ? 'tomorrow ' : '') + W.clock(fin), 'Finishes') : ''}
        ${tile(I('battery-charging', 'blue'), c.sessionKwh != null ? W.nf(c.sessionKwh, 1) + ' kWh' : '—', 'Added this session')}
      </div>
      <div class="sub small" style="margin:0 calc(4 * var(--px))">Charging received · ${W.ago(c.at)}</div>
      <div class="card" style="padding:calc(8 * var(--px)) calc(20 * var(--px))">
        ${kv('Voltage', c.voltage != null ? W.nf(c.voltage, 1) + ' V' : 'Not reported')}
        ${kv('Current', c.current != null ? W.nf(c.current, 1) + ' A' : 'Not reported')}
        ${kv('Energy in battery', c.energyKwh != null ? W.nf(c.energyKwh, 1) + ' kWh' : 'Not reported')}
        ${kv('Session started', c.startedAt ? W.shortDay(c.startedAt) + ' ' + W.clock(c.startedAt) : 'Not reported')}
        ${kv('Charge type code', c.typeCode ?? 'Not reported')}
        ${kv('Supply phase code', c.phaseCode ?? 'Not reported')}
        ${kv('Charge point', esc(c.pile || 'Not reported'))}
        ${kv('Charge point operator', esc(c.supplier || 'Not reported'))}
      </div>
      <p class="note">Codes are kept as MG reports them. “Estimated full at” is worked out from the time left and the power, because MG doesn’t send the charge limit. Nothing is changed from this screen.</p>
    </div>`;
  };

  V.interior = function () {
    const car = W.car();
    const seat = '<div class="seat"><div class="hr"></div><div class="bk"></div><div class="cu"></div></div>';
    return `${nav('Interior')}<div class="screen">
      <div class="obs"><b>${W.CAR.model} ${W.CAR.variant}</b><span class="sub">Observed · ${W.ago(W.updated())}</span></div>
      <div class="seats"><div style="display:flex;gap:calc(22 * var(--px))"><div style="width:calc(130 * var(--px))"></div><div style="width:calc(130 * var(--px));display:grid;place-items:center">${I('steering', 'lg wheel')}</div></div>
        <div class="front">${seat}${seat}</div><div class="rear">${seat}${seat}${seat}</div></div>
      <div class="card"><div class="h2 center" style="margin:0 0 calc(10 * var(--px))">Cabin readings</div>
        ${kv('Inside', W.temp(car.insideC))}${kv('Outside', W.temp(car.outsideC))}${kv('Climate', yesno(car.climate, 'On', 'Off'))}
      </div>
    </div>`;
  };

  V.tyres = function () {
    const ta = W.tyreAnalysis(), latest = ta.latest;
    if (!UI.tyre) UI.tyre = ta.worst || 'fl';
    if (!latest) return `${nav('Tyre pressure')}<div class="screen"><div class="card empty">${I('tyre', 'lg blue')}<b>No tyre history yet</b><span>The bridge saves the lowest and highest pressure for each day.</span></div></div>`;
    const day = W.parseDay(latest.d);
    const card = k => {
      const [lo, hi] = latest.tp[k], drop = ta.drops[k];
      return `<button class="tile${drop ? ' alert' : ''}" data-act="tyre" data-arg="${k}">${I(drop ? 'triangle-alert' : 'tyre', drop ? 'warn' : 'blue')}<div class="v num">${W.pressure(lo, false)}–${W.pressure(hi, false)} <span class="sub small">${W.pUnit()}</span></div><div class="l">${W.tyreNames[k]}</div><div class="l">${W.date(day)}</div>${drop ? '<span class="flag">Dropping</span>' : ''}</button>`;
    };
    const warn = ta.worst ? `<div class="alertbar">${I('triangle-alert')}<span>${W.tyreNames[ta.worst]} has dropped ${W.pressure(ta.drops[ta.worst])} against the other tyres in 3 days. Check it for a slow puncture.</span></div>` : `<div class="okbar">${I('circle-check', 'okc')}<span>All four tyres are holding pressure.</span></div>`;
    return `${nav('Tyre pressure')}<div class="screen">
      ${warn}
      <div class="grid2">${card('fl')}${card('fr')}${card('rl')}${card('rr')}</div>
      <div class="card" style="display:grid;gap:calc(14 * var(--px))">
        <div class="field"><label for="tyre-pick" class="sr">Tyre</label><select id="tyre-pick" data-act-change="tyre">${Object.entries(W.tyreNames).map(([k, n]) => `<option value="${k}" ${UI.tyre === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="seg">${[[30, '30 days'], [90, '90 days'], [365, '1 year']].map(([n, l]) => `<button class="${UI.span === n ? 'on' : ''}" data-act="span" data-arg="${n}">${l}</button>`).join('')}</div>
        <div class="fig"><svg id="tyre-chart"></svg></div>
        <div class="legend"><span><i style="background:var(--accent)"></i>${W.tyreNames[UI.tyre]}</span><span><i style="background:var(--sub)"></i>Other tyres’ average</span><span><i style="background:var(--ok)"></i>Your target</span></div>
      </div>
      <p class="note">${I('info', 'sm')} From saved readings: each day shows the lowest and highest pressure reported. Your target is ${W.pressure(W.S.checks.tyreTarget)} (change it in Account → Readings & alerts). Check the label on the driver’s door frame for the right figure.</p>
    </div>`;
  };
  V.drawTyreChart = function () {
    const s = document.getElementById('tyre-chart');
    if (!s) return;
    const W_ = s.clientWidth, H = s.clientHeight;
    if (!W_ || !H) return;
    const daily = (W.hist().daily || []).filter(d => d.tp && d.tp[UI.tyre]).slice(-UI.span);
    if (daily.length < 2) { s.innerHTML = ''; return; }
    const k = UI.tyre, others = ['fl', 'fr', 'rl', 'rr'].filter(x => x !== k);
    const conv = v => W.S.units.pressure === 'psi' ? v * 14.5038 : W.S.units.pressure === 'kPa' ? v * 100 : v;
    const lo = daily.map(d => conv(d.tp[k][0])), hi = daily.map(d => conv(d.tp[k][1]));
    const avg = daily.map(d => conv(others.reduce((sum, o) => sum + (d.tp[o] ? (d.tp[o][0] + d.tp[o][1]) / 2 : 0), 0) / others.length));
    const target = conv(W.S.checks.tyreTarget);
    let min = Math.min(...lo, ...avg), max = Math.max(...hi, ...avg, target);
    const pad = (max - min) * 0.15 || 0.1; min -= pad; max += pad;
    const step = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].find(st => (max - min) / st <= 4) || 10;
    const mL = 6, mR = 44, mT = 12, mB = 28;
    const X = i => mL + i / (daily.length - 1) * (W_ - mL - mR);
    const Y = v => mT + (1 - (v - min) / (max - min)) * (H - mT - mB);
    let g = '';
    for (let v = Math.ceil(min / step) * step; v <= max; v += step) {
      g += `<line x1="${mL}" x2="${W_ - mR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${W_ - mR + 6}" y="${Y(v) + 4}">${v.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}</text>`;
    }
    const nT = W_ < 520 ? 3 : 4;
    for (let j = 0; j <= nT; j++) {
      const i = Math.round(j / nT * (daily.length - 1));
      const t = W.parseDay(daily[i].d);
      g += `<line x1="${X(i)}" x2="${X(i)}" y1="${mT}" y2="${H - mB}" stroke="var(--line)" stroke-dasharray="2 4"/><text x="${X(i)}" y="${H - 8}" text-anchor="${j === 0 ? 'start' : j === nT ? 'end' : 'middle'}">${W.date(t, { day: 'numeric', month: 'short' })}</text>`;
    }
    const band = lo.map((v, i) => `${X(i)},${Y(hi[i])}`).join(' ') + ' ' + lo.map((v, i) => `${X(i)},${Y(v)}`).reverse().join(' ');
    const line = arr => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
    const mid = lo.map((v, i) => (v + hi[i]) / 2);
    s.innerHTML = `${g}
      <line x1="${mL}" x2="${W_ - mR}" y1="${Y(target)}" y2="${Y(target)}" stroke="var(--ok)" stroke-width="1.5" stroke-dasharray="6 5" opacity=".8"/>
      <path d="${line(avg)}" fill="none" stroke="var(--sub)" stroke-width="2" stroke-dasharray="5 4"/>
      <polygon points="${band}" fill="var(--accent)" opacity=".28"/>
      <path class="draw" pathLength="1" d="${line(mid)}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="${W_ - mR + 6}" y="${mT - 2}" style="font-size:12px">${W.pUnit()}</text>`;
  };

  V.equipment = function () {
    const rows = [
      ['Model', 'MG Windsor EV Essence'], ['Battery', '38 kWh, lithium iron phosphate'], ['Range (ARAI)', '332 km'],
      ['Motor', '100 kW (134 bhp), 200 Nm, front-wheel drive'], ['Home charging', 'AC up to 7.4 kW'],
      ['Fast charging', 'DC, ' + W.CAR.dcKw + ' (published figures vary)'], ['Charging inlet', W.CAR.plugs],
      ['Length × width × height', '4,295 × 1,850 × 1,677 mm'], ['Wheelbase', '2,700 mm'], ['Ground clearance', '186 mm'],
      ['Boot', '604 litres'], ['Tyres', '215/55 R18'], ['Seats', '5, rear seats recline up to 135°'],
      ['Steering', 'Right-hand drive'],
    ];
    const car = (W.st() || {}).car || {};
    return `${nav('Vehicle & equipment')}<div class="screen">
      <div class="carbox">${V.car({ main: true })}</div>
      <div class="card" style="padding:calc(8 * var(--px)) calc(20 * var(--px))">${rows.map(([k, v]) => kv(k, v)).join('')}${car.vinTail ? kv('VIN ends', esc(car.vinTail)) : ''}${car.color ? kv('Colour (from MG)', esc(car.color)) : ''}</div>
      <p class="note">Published figures for the 38 kWh Essence. Check your brochure or RC if anything differs.</p>
    </div>`;
  };

  V['all-data'] = function () {
    const st = W.st();
    if (!st) return `${nav('All reported data')}<div class="screen"><p class="note">No data yet.</p></div>`;
    const flat = [];
    const walk = (o, p) => {
      for (const [k, v] of Object.entries(o || {})) {
        const key = p ? p + '.' + k : k;
        if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, key);
        else flat.push([key, Array.isArray(v) ? JSON.stringify(v) : v]);
      }
    };
    walk(st, '');
    const fmt = (k, v) => v == null ? 'Not reported' : (/(^|\.)at$|At$|since$|^updatedAt/.test(k) && typeof v === 'number' && v > 1e9) ? W.date(v) + ' ' + W.clock(v) : String(v);
    return `${nav('All reported data')}<div class="screen"><div class="card" style="padding:calc(8 * var(--px)) calc(16 * var(--px));font-size:calc(13 * var(--px))">${flat.map(([k, v]) => `<div class="kv" style="font-size:calc(13 * var(--px))"><span style="overflow-wrap:anywhere">${esc(k)}</span><span style="overflow-wrap:anywhere">${esc(fmt(k, v))}</span></div>`).join('')}</div>
      <p class="note">Everything the bridge last wrote, as received.</p></div>`;
  };

  V.location = function () {
    const p = V.parkedPoint(), st = W.st() || {};
    const links = p ? `<div class="btnrow"><a class="btn soft" href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}" target="_blank" rel="noopener">${I('map')} Google Maps</a><a class="btn soft" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=walking" target="_blank" rel="noopener">${I('navigation')} Walk to car</a></div>` : '';
    return `${nav('Vehicle location')}<div class="screen">
      ${V.map(p, { tall: true })}
      <div class="card" style="padding:calc(8 * var(--px)) calc(20 * var(--px))">
        ${kv('Status', W.car().moving ? 'Driving' : st.parked ? 'Parked' : 'Last known')}
        ${st.parked ? kv('Parked for', W.dur(W.now() - st.parked.since)) : ''}
        ${p && p.address ? kv('Address', esc(p.address)) : ''}
        ${p ? kv('Coordinates', `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`) : ''}
        ${st.location ? kv('GPS fix', W.ago(st.location.at)) : kv('GPS fix', 'None yet')}
      </div>
      ${links}
      ${p ? `<button class="btn ghost full" data-act="copy" data-arg="${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}">${I('copy')} Copy coordinates</button>` : ''}
      <p class="note">The car’s own GPS, read by your bridge. Your parking widget also saves your phone’s location when CarPlay disconnects, as a backup.</p>
    </div>`;
  };

  /* ------------------------------------------------------------ charging tab */
  function chargeRow(c) {
    const kind = W.chargeKind(c), cost = W.chargeCost(c), live = c.open && W.isCharging();
    return row({ icon: kind === 'home' ? 'house' : 'zap', box: true, title: live ? 'Charging now' : esc(W.chargePlace(c)), sub: `${W.shortDay(c.start)} · ${c.fromSoc ?? '?'}% → ${c.toSoc ?? '?'}%${c.kwh ? ' · ' + W.nf(c.kwh, 1) + ' kWh' : ''}`, val: cost != null ? W.money(cost) : 'No cost yet', act: 'charge-edit', arg: c.id, noChev: true });
  }
  function monthOf(offset) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return d; }
  function monthCard(link) {
    const d = monthOf(UI.month), m = W.monthCharges(d.getFullYear(), d.getMonth());
    const name = d.toLocaleDateString('en-IN', { month: 'long', year: UI.month < -10 ? 'numeric' : undefined });
    const budget = W.S.budget;
    return `<div class="card" style="display:grid;gap:calc(10 * var(--px))">
      <div style="display:flex;align-items:center;gap:calc(10 * var(--px))"><b style="font-size:calc(20 * var(--px))">${name}</b>${sampleBadge()}<span style="flex:1"></span><button class="back" style="width:calc(44 * var(--px));height:calc(44 * var(--px))" data-act="month" data-arg="-1" aria-label="Previous month">${I('chevron-left')}</button><button class="back" style="width:calc(44 * var(--px));height:calc(44 * var(--px))" data-act="month" data-arg="1" aria-label="Next month" ${UI.month >= 0 ? 'disabled style="opacity:.4;width:calc(44 * var(--px));height:calc(44 * var(--px))"' : ''}>${I('chevron-right')}</button></div>
      <div class="big-title num" style="margin:calc(4 * var(--px)) 0 0">${m.list.length} charge${m.list.length === 1 ? '' : 's'}</div>
      <div class="sub">${m.cost ? W.money(m.cost) + ' · ' : ''}${W.nf(m.kwh, 1)} kWh added${m.refunds ? ' · ' + W.money(m.refunds) + ' refunded' : ''}</div>
      ${m.unknown ? `<div class="sub small">${m.unknown} charge${m.unknown > 1 ? 's have' : ' has'} no cost yet. Tap a charge to add what you paid.</div>` : ''}
      ${budget ? `<div class="bar"><span style="width:${Math.min(100, m.cost / budget * 100)}%;${m.cost > budget ? 'background:var(--warn)' : ''}"></span></div><div class="sub small">${W.money(m.cost)} of ${W.money(budget)} budget</div>` : ''}
      ${link ? `<div style="border-top:1px solid var(--line);padding-top:calc(10 * var(--px));text-align:right"><button class="linkrow" style="display:inline-flex" data-go="charges">View breakdown ${I('chevron-right', 'sm')}</button></div>` : ''}
    </div>`;
  }
  V.charging = function () {
    const c = W.chg(), soc = W.soc(), tgt = W.targetSoc(), fin = W.finishAt();
    let line;
    if (W.isCharging()) line = `<b class="blue">Charging now</b> <span class="sub">· ${W.nf(c.powerKw || 0, 1)} kW</span><div class="sub small">${fin ? `Finishes about ${W.dayKey(fin) !== W.dayKey(W.now()) ? 'tomorrow ' : ''}${W.clock(fin)} (${W.dur(c.remainingMin * 60)})` : 'Time left not reported'}</div>`;
    else if (W.isPlugged()) line = `<b>Plugged in</b><div class="sub small">Not charging · ${W.ago(c.at)}</div>`;
    else {
      const last = W.allCharges()[0];
      line = `<b>Not plugged in</b><div class="sub small">${last ? `Last charge ${W.shortDay(last.start)} · ${last.fromSoc ?? '?'}% → ${last.toSoc ?? '?'}%` : 'No charges recorded yet'}</div>`;
    }
    const charges = W.allCharges();
    const hc = W.isCharging() || W.isPlugged() ? `<div class="card" style="display:grid;gap:calc(8 * var(--px))">
        <div style="display:flex;align-items:center;gap:calc(12 * var(--px))">${I((c.maxKw || c.powerKw || 0) > 11 ? 'zap' : 'house', 'blue')}<b style="font-size:calc(17 * var(--px))">${(c.powerKw || 0) > 11 ? 'Fast charger' : 'Home charger'}</b></div>
        <div style="display:flex;gap:calc(32 * var(--px))"><div><b class="num" style="font-size:calc(17 * var(--px))">${W.nf(c.powerKw || 0, 1)} kW</b><div class="sub small">Power</div></div><div><b class="num" style="font-size:calc(17 * var(--px))">${c.sessionKwh != null ? W.nf(c.sessionKwh, 1) + ' kWh' : '—'}</b><div class="sub small">Added this session</div></div><div><b class="num" style="font-size:calc(17 * var(--px))">${c.sessionKwh != null ? W.money(c.sessionKwh * W.S.price) : '—'}</b><div class="sub small">At home price</div></div></div>
      </div>` : '';
    return `<div class="screen">
      <div class="big-title">Charging</div>
      <div class="chg-hero"><div><div class="pct">${cnt('chg-soc', soc)}<small>%</small></div><div class="sub" style="display:flex;gap:calc(10 * var(--px));align-items:center">Battery ${sampleBadge()}</div></div><div class="chg-car">${V.car({ main: true, status: true })}</div></div>
      <div><div class="bar${W.isCharging() ? ' live' : ''}"><span style="width:${soc || 0}%"></span>${tgt ? `<i style="left:${tgt}%"></i>` : ''}</div>${tgt ? `<div class="sub small" style="position:relative;height:calc(20 * var(--px))"><span style="position:absolute;left:${tgt}%;transform:translateX(-50%)">~${tgt}%</span></div>` : ''}</div>
      <div style="display:flex;gap:calc(14 * var(--px));align-items:flex-start">${I('zap', 'blue')}<div>${line}</div></div>
      <button class="btn primary full" data-go="charge-info">${I('battery-charging')} Charging details</button>
      ${hc}
      ${monthCard(true)}
      <div style="display:flex;justify-content:space-between;align-items:center;margin:calc(4 * var(--px)) calc(4 * var(--px)) calc(-6 * var(--px))"><b style="font-size:calc(17 * var(--px))">Charges</b><button class="linkrow" data-go="charges">See all ${I('chevron-right', 'sm')}</button></div>
      ${charges.length ? list(charges.slice(0, 3).map(chargeRow)) : '<p class="note">No charges yet.</p>'}
      ${list([row({ icon: 'settings-2', box: true, title: 'Charging tools', sub: 'Electricity price, budget, import and export', go: 'tools' })])}
    </div>`;
  };
  V.charges = function () {
    const d = monthOf(UI.month), m = W.monthCharges(d.getFullYear(), d.getMonth());
    return `${nav('Charges')}<div class="screen">${monthCard(false)}
      ${m.list.length ? list(m.list.map(chargeRow)) : '<p class="note center">No charges this month.</p>'}
      <p class="note">Home charges are costed at ${W.money(W.S.price, 2)} per kWh added to the battery. Tap a charge to name the place or enter what you paid.</p></div>`;
  };
  V.tools = function () {
    const refunds = (W.S.refunds || []).reduce((s, r) => s + (+r.amount || 0), 0);
    return `${nav('Charging tools')}<div class="screen">
      <div class="h3">Money & records</div>
      ${list([
        row({ icon: 'banknote', box: true, title: 'Home electricity price', sub: `${W.money(W.S.price, 2)} per kWh`, act: 'edit-num', arg: 'price' }),
        row({ icon: 'circle-gauge', box: true, title: 'Monthly budget', sub: W.S.budget ? W.money(W.S.budget) : 'Not set', act: 'edit-num', arg: 'budget' }),
        row({ icon: 'rotate-ccw', box: true, title: 'Refunds and income', sub: refunds ? W.money(refunds) + ' in total' : 'None yet', go: 'refunds' }),
        row({ icon: 'download', box: true, title: 'Import charges from a file', sub: 'CSV from another app or a spreadsheet', act: 'import' }),
        row({ icon: 'chart-column', box: true, title: 'Charging insights', sub: 'Trends and monthly budget', go: 'insights' }),
      ])}
      <div class="h3">Your car & charger</div>
      ${list([
        row({ icon: 'battery', box: true, title: 'Battery size', sub: `${W.CAR.batteryKWh} kWh · ${W.CAR.model} ${W.CAR.variant}` }),
        row({ icon: 'plug', box: true, title: 'Home charger', sub: `${W.nf(W.S.homeKw, 1)} kW AC wall box`, act: 'edit-num', arg: 'homeKw' }),
      ])}
      ${list([row({ icon: 'share', box: true, title: 'Export expenses', sub: 'Charges as CSV for a spreadsheet', act: 'export' })])}
      <input type="file" id="import-file" accept=".csv,text/csv" hidden>
      <p class="note">Import columns: date, start %, end %, kWh, cost, place. A header row is fine.</p>
    </div>`;
  };
  V.refunds = function () {
    const r = (W.S.refunds || []).slice().sort((a, b) => W.parseDay(b.date) - W.parseDay(a.date));
    return `${nav('Refunds and income')}<div class="screen">
      <button class="btn primary full" data-act="refund-add">${I('plus')} Add refund or income</button>
      ${r.length ? list(r.map(x => row({ icon: 'rotate-ccw', title: esc(x.note || 'Refund'), sub: W.date(W.parseDay(x.date)), val: W.money(+x.amount), act: 'refund-del', arg: x.id, noChev: true }))) : '<div class="card empty"><b>None yet</b><span>Add office reimbursements or charger refunds. They’re taken off that month’s cost.</span></div>'}
    </div>`;
  };
  V.insights = function () {
    const months = [];
    for (let i = -5; i <= 0; i++) { const d = monthOf(i); months.push({ d, ...W.monthCharges(d.getFullYear(), d.getMonth()) }); }
    const maxC = Math.max(1, ...months.map(m => m.cost), W.S.budget || 0);
    const all = W.allCharges();
    const home = all.filter(c => W.chargeKind(c) === 'home').length;
    const avgKwh = all.length ? all.reduce((s, c) => s + (c.kwh || 0), 0) / all.length : 0;
    const thisM = months[5];
    const monthKm = (W.hist().trips || []).filter(t => { const d = new Date(t.start * 1000); return d.getMonth() === thisM.d.getMonth() && d.getFullYear() === thisM.d.getFullYear(); }).reduce((s, t) => s + t.km, 0);
    const perKm = monthKm ? thisM.cost / monthKm : null;
    return `${nav('Charging insights')}<div class="screen">
      <div class="h2" style="margin-top:calc(4 * var(--px))">${W.money(thisM.cost)} on charging this month${perKm ? `, about ${W.money(perKm, 2)} per km` : ''}</div>
      <div class="card bars">
        ${months.map(m => `<div class="brow"><span class="sub">${m.d.toLocaleDateString('en-IN', { month: 'short' })}</span><div class="bar"><span style="width:${m.cost / maxC * 100}%"></span>${W.S.budget ? `<i style="left:${W.S.budget / maxC * 100}%"></i>` : ''}</div><span class="num nowrap">${W.money(m.cost, 0)}</span></div>`).join('')}
        <p class="note" style="margin:calc(10 * var(--px)) 0 0">${W.S.budget ? 'The marker is your monthly budget. ' : ''}Costs use your home price, plus what you entered for fast charges.</p>
      </div>
      <div class="grid2">
        ${tile(I('battery-charging', 'blue'), W.nf(avgKwh, 1) + ' kWh', 'Average per charge')}
        ${tile(I('house', 'blue'), all.length ? Math.round(home / all.length * 100) + ' %' : '—', 'Charges at home')}
        ${tile(I('gauge', 'blue'), W.nf(W.consumption(), 1), 'kWh per 100 km')}
        ${tile(I('zap', 'blue'), String(all.length - home), 'Fast charges')}
      </div>
    </div>`;
  };

  /* ------------------------------------------------------------ activity */
  V.activity = function () {
    const items = W.activity();
    const weekAgo = W.now() - 7 * 86400;
    const wk = items.filter(i => i.t >= weekAgo);
    const kmWeek = wk.filter(i => i.kind === 'trip').reduce((s, i) => s + i.data.km, 0);
    const f = UI.filter, q = UI.search.trim().toLowerCase();
    const shown = items.filter(i => (f === 'all' || (f === 'journeys' && i.kind === 'trip') || (f === 'charges' && i.kind === 'charge') || (f === 'alerts' && i.kind === 'alert')) && (!q || (i.title + ' ' + i.detail + ' ' + W.dayLabel(i.t)).toLowerCase().includes(q)));
    const groups = [];
    for (const it of shown.slice(0, UI.limit)) {
      const lab = W.dayLabel(it.t);
      if (!groups.length || groups[groups.length - 1].lab !== lab) groups.push({ lab, items: [] });
      groups[groups.length - 1].items.push(it);
    }
    const icon = { trip: 'arrow-right', charge: 'zap', alert: 'bell' };
    const rows = g => g.items.map(i => `<button class="row" data-act="activity-item" data-arg="${i.kind}:${i.data.id || i.data.start || i.t}"><span class="ib" style="width:calc(40 * var(--px));height:calc(40 * var(--px));border-radius:50%">${I(icon[i.kind], 'sm')}</span><span class="t"><b>${esc(i.title)}</b><span>${esc(i.detail)}</span></span><span class="val">${i.time ?? W.clock(i.t)}</span></button>`).join('');
    const head = `<header class="nav" style="grid-template-columns:1fr auto auto;gap:calc(10 * var(--px))"><h1 style="grid-column:1;text-align:left;font-size:calc(20 * var(--px))">${UI.showSearch ? 'Activity' : ''}</h1><button class="back" data-act="search-toggle" aria-label="Search">${I('search')}</button><button class="pill" data-act="export-activity" style="min-height:calc(48 * var(--px))">${I('share', 'sm')} Export</button></header>`;
    return `${head}<div class="screen">
      ${UI.showSearch ? `<div class="search">${I('search', 'faint')}<input id="act-search" data-act-input="search" placeholder="Search activity" value="${esc(UI.search)}" autocomplete="off"></div>` : '<div class="big-title" style="margin-top:0">Activity</div>'}
      <div class="chips">${[['all', 'All'], ['journeys', 'Journeys'], ['charges', 'Charges'], ['alerts', 'Alerts']].map(([k, l]) => `<button class="${f === k ? 'on' : ''}" data-act="filter" data-arg="${k}">${l}</button>`).join('')}</div>
      <div class="card"><b>This week</b><div class="week" style="margin-top:calc(10 * var(--px))">
        <div><b class="num">${cnt('act-km', +String(W.kmNum(kmWeek)).replace(/,/g, ''), W.kmNum(kmWeek))}<small> ${W.distUnit()}</small></b><span class="sub">Driven</span></div>
        <div><b class="num">${wk.filter(i => i.kind === 'charge').length}</b><span class="sub">Charge${wk.filter(i => i.kind === 'charge').length === 1 ? '' : 's'}</span></div>
        <div><b class="num">${wk.filter(i => i.kind === 'alert').length}</b><span class="sub">Alert${wk.filter(i => i.kind === 'alert').length === 1 ? '' : 's'}</span></div>
      </div></div>
      ${groups.map(g => `<div class="day-label">${g.lab}</div><div class="list">${rows(g)}</div>`).join('') || '<p class="note center">Nothing matches.</p>'}
      ${shown.length > UI.limit ? '<button class="btn ghost full" data-act="more">Show more</button>' : ''}
    </div>`;
  };

  /* ------------------------------------------------------------ account */
  V.account = function () {
    const st = W.st() || {}, b = st.bridge || {};
    const conn = W.isSample() ? 'Sample data' : W.feedError ? 'Connection problem' : b.ok === false ? 'Car didn’t answer' : 'Live · ' + W.ago(W.updated());
    const dotc = W.isSample() ? 'off' : W.feedError || b.ok === false || W.isStale() ? 'stale' : '';
    const sections = [
      ['Your car', [
        row({ icon: 'palette', title: 'Car appearance', go: 'appearance' }),
        row({ icon: 'gauge', title: 'Readings & alerts', go: 'checks' }),
        row({ icon: 'car-front', title: 'Vehicle & equipment', go: 'equipment' }),
      ]],
      ['Connection', [
        row({ icon: 'link', title: 'Car connection', val: W.isSample() ? 'Sample' : 'Live', go: 'connection' }),
        row({ icon: 'key-round', title: 'Remote commands', val: W.S.commands.on ? 'On' : 'Off', go: 'commands' }),
      ]],
      ['Preferences', [
        row({ icon: 'contrast', title: 'Theme and text size', go: 'appearance' }),
        row({ icon: 'globe', title: 'Units & region', go: 'units' }),
        row({ icon: 'map', title: 'Maps', val: W.useGoogle() ? 'Google' : 'OpenStreetMap', go: 'maps' }),
        row({ icon: 'layout-grid', title: 'iPhone widgets', sub: 'Live charging and where you parked', go: 'widgets' }),
      ]],
      ['Privacy & help', [
        row({ icon: 'hand', title: 'Privacy & your data', go: 'privacy' }),
        row({ icon: 'info', title: 'About this app', go: 'about' }),
      ]],
    ];
    return `${nav('Account', { noBack: true })}<div class="screen">
      <button class="card tight acct-car" data-go="connection" style="text-align:left;width:100%"><span class="art">${V.car({ main: true })}</span><span class="t" style="flex:1;display:grid;gap:calc(4 * var(--px))"><b style="font-size:calc(17 * var(--px))">${esc(W.S.car.name)}</b><span class="sub small">${W.CAR.model} ${W.CAR.variant}</span><span class="sub small"><span class="dot ${dotc}" style="display:inline-block;width:calc(9 * var(--px));height:calc(9 * var(--px));border-radius:50%;margin-right:calc(6 * var(--px));background:${dotc === 'off' ? 'var(--faint)' : dotc === 'stale' ? 'var(--warn)' : 'var(--ok)'}"></span>${conn}</span></span>${chev}</button>
      <div class="search">${I('search', 'faint')}<input id="acct-search" data-act-input="acct-search" placeholder="Search settings and features" autocomplete="off"></div>
      <div class="quick">
        <button data-go="roadside">${I('car')}Roadside help</button>
        <button data-go="appointments">${I('wrench')}MG service</button>
        <button data-go="widgets">${I('layout-grid')}Widgets</button>
        <button data-go="tools">${I('plug-zap')}Home charger</button>
      </div>
      ${sections.map(([h, rows]) => `<div class="acct-sec"><div class="h3">${h}</div>${list(rows)}</div>`).join('')}
      <p class="center faint small">Halo for ${W.CAR.model} · not made by MG</p>
    </div>`;
  };

  V.appearance = function () {
    const c = W.S.car, has = !!PHOTO.url;
    return `${nav('Appearance')}<div class="screen">
      <div class="carbox">${V.car({ main: true })}</div>
      <div class="card form">
        <div class="field"><label>Home picture</label>
          <div class="seg"><button class="${!(has && c.photo) ? 'on' : ''}" data-act="photo-use" data-arg="0">Drawing</button><button class="${has && c.photo ? 'on' : ''}" data-act="photo-use" data-arg="1">Your photo</button></div>
        </div>
        <div class="btnrow">
          <button class="btn soft" data-act="photo-pick" data-arg="hero">${I('image-plus')} ${has ? 'Change' : 'Choose photo'}</button>
          ${has ? `<button class="btn ghost" data-act="photo-flip">${I('flip-horizontal-2')} Flip</button>` : ''}
        </div>
        ${has ? `<button class="linkrow" style="display:inline-flex;min-height:calc(32 * var(--px));color:var(--warn)" data-act="photo-remove" data-arg="hero">Remove Home picture</button>` : ''}
      </div>
      <div class="card form">
        <div class="field"><label>Top view (Vehicle screen)</label>
          <div class="toppick">${PHOTO.top ? `<span class="topphoto${c.topTurn ? ' turn' : ''}"><img src="${PHOTO.top}" alt=""></span>` : ART.carTop(W.paint(), {})}<span class="sub small">${PHOTO.top ? 'Your top-view photo. The front of the car should be at the top.' : 'The drawing, until you add a photo of the car from above, front at the top.'}</span></div>
        </div>
        <div class="btnrow">
          <button class="btn soft" data-act="photo-pick" data-arg="top">${I('image-plus')} ${PHOTO.top ? 'Change' : 'Choose photo'}</button>
          ${PHOTO.top ? `<button class="btn ghost" data-act="top-turn">${I('rotate-ccw')} Turn around</button>` : ''}
        </div>
        ${PHOTO.top ? `<button class="linkrow" style="display:inline-flex;min-height:calc(32 * var(--px));color:var(--warn)" data-act="photo-remove" data-arg="top">Remove top view</button>` : ''}
        <p class="note" style="margin:0">Photos stay on this phone and are never uploaded. A cut-out, or a car on a plain light background, shows as a floating car. A photo with scenery, such as a road or a studio, shows as a picture card.</p>
      </div>
      <div class="card form">
        <div class="field"><label for="car-name">Car name</label><input id="car-name" data-set="car.name" value="${esc(c.name)}" maxlength="24"></div>
        <div class="field"><label>Paint</label><div class="swatches">${W.COLOURS.map(x => `<button class="${x.id === c.colour ? 'on' : ''}" style="background:${x.hex}" data-act="colour" data-arg="${x.id}" aria-label="${x.name}"></button>`).join('')}</div><div class="sub small">${W.COLOURS.find(x => x.id === c.colour)?.name || ''} · used for the drawing and the top view</div></div>
      </div>
      <div class="card form"><div class="field"><label>App appearance</label><div class="seg">${[['halo', 'Halo'], ['dark', 'Dark'], ['light', 'Light'], ['system', 'Auto']].map(([k, l]) => `<button class="${W.S.theme === k ? 'on' : ''}" data-act="theme" data-arg="${k}">${l}</button>`).join('')}</div><div class="sub small">Halo is the soft green glass look. Auto follows your iPhone’s light or dark mode.</div></div>
        <div class="field" id="text-size"><label>Text size</label><div class="seg">${[['phone', 'Phone'], ['85', '85%'], ['70', '70%'], ['50', '50%']].map(([k, l]) => `<button class="${W.S.text === k ? 'on' : ''}" data-act="text" data-arg="${k}">${l}</button>`).join('')}</div><div class="sub small">Phone uses the text size set on your iPhone in Settings → Display & Brightness → Text Size. The percentages are of that size.</div></div></div>
    </div>`;
  };

  V.maps = function () {
    const k = W.S.googleKey.trim();
    const state = W.gmFailed ? `<span class="warn">Google didn’t accept this key, so the maps use OpenStreetMap. Check the key and its website restriction.</span>`
      : k ? 'Maps in the app use Google.' : 'Maps use OpenStreetMap until you add a key.';
    return `${nav('Maps')}<div class="screen">
      <div class="card form">
        <div style="display:flex;align-items:center;gap:calc(10 * var(--px))">${I('map', 'blue')}<b>Google Maps</b>${k && !W.gmFailed ? '<span style="flex:1"></span><span class="badge">On</span>' : ''}</div>
        <div class="field"><label for="g-key">Google Maps key</label><input id="g-key" type="password" data-set="googleKey" value="${esc(W.S.googleKey)}" placeholder="AIza…" autocomplete="off" autocapitalize="off"><div class="sub small">${state}</div></div>
        <p class="note" style="margin:0">Google’s maps are free at a personal app’s use, but Google asks for a billing account (a card) on your Google Cloud project. The key stays only in this app.</p>
      </div>
      <div class="card"><b>Get a key (about 10 minutes)</b>
        <ol class="steps" style="margin-top:calc(10 * var(--px))">
          <li>Open <a href="https://console.cloud.google.com/google/maps-apis/start" target="_blank" rel="noopener">console.cloud.google.com</a> and create a project, for example <b>halo</b>.</li>
          <li>Add a billing account when it asks.</li>
          <li>Enable <b>Maps JavaScript API</b>, and <b>Maps Static API</b> for the widget.</li>
          <li>In <b>Keys & credentials</b>, create an API key. Under <b>Application restrictions</b> choose <b>Websites</b> and add <b>${esc(location.origin)}/*</b>. Under <b>API restrictions</b> choose those two APIs.</li>
          <li>Copy the key and paste it above.</li>
        </ol>
        <p class="note" style="margin:calc(10 * var(--px)) 0 0">For the widget, open Windsor Widget in Scriptable, choose <b>Google Maps key</b> and paste the same key.</p>
      </div>
    </div>`;
  };
  V.units = function () {
    const seg = (key, opts) => `<div class="seg">${opts.map(([k, l]) => `<button class="${W.S.units[key] === k ? 'on' : ''}" data-act="unit" data-arg="${key}:${k}">${l}</button>`).join('')}</div>`;
    return `${nav('Units & region')}<div class="screen"><div class="card form">
      <div class="field"><label>Tyre pressure</label>${seg('pressure', [['psi', 'psi'], ['bar', 'bar'], ['kPa', 'kPa']])}</div>
      <div class="field"><label>Temperature</label>${seg('temp', [['C', '°C'], ['F', '°F']])}</div>
      <div class="field"><label>Distance</label>${seg('distance', [['km', 'Kilometres'], ['mi', 'Miles']])}</div>
      <div class="field"><label>Clock</label>${seg('clock', [['12', '12-hour'], ['24', '24-hour']])}</div>
    </div><p class="note">Money is in rupees. Times use this phone’s time zone.</p></div>`;
  };
  V.checks = function () {
    const c = W.S.checks;
    return `${nav('Readings & alerts')}<div class="screen">
      ${list([
        row({ icon: 'tyre', title: 'Tyre losing pressure', sub: 'One tyre drops against the others over 3 days', right: toggle('checks.tyreDrop', c.tyreDrop, 'Tyre alert') }),
        row({ icon: 'target', title: 'Target tyre pressure', val: W.pressure(c.tyreTarget), act: 'edit-num', arg: 'tyreTarget' }),
        row({ icon: 'battery', title: 'Low battery', val: c.lowSoc + '%', act: 'edit-num', arg: 'lowSoc' }),
        row({ icon: 'battery-medium', title: '12 V battery low', right: toggle('checks.aux', c.aux, '12 V alert') }),
        row({ icon: 'lock-open', title: 'Car left unlocked', right: toggle('checks.unlocked', c.unlocked, 'Unlocked alert') }),
      ])}
      <p class="note">Alerts show on Home and in Activity. Your bridge records them each time it reads the car.</p>
    </div>`;
  };
  V.connection = function () {
    const st = W.st() || {}, b = st.bridge || {};
    const live = !W.isSample();
    return `${nav('Car connection')}<div class="screen">
      <div class="seg"><button class="${!live ? 'on' : ''}" data-act="mode" data-arg="sample">Sample data</button><button class="${live ? 'on' : ''}" data-act="mode" data-arg="live">My car</button></div>
      <div class="card form">
        <div class="field"><label for="gist">Status gist ID</label><input id="gist" data-set="gistId" value="${esc(W.S.gistId)}" placeholder="e.g. 4f1c…9ab2 or the gist’s link" autocomplete="off" autocapitalize="off"></div>
        ${W.S.readToken || W.readTokenRefused || W.rateLimited ? `<div class="field"><label for="rtok">Read token (rarely needed)</label><input id="rtok" type="password" data-set="readToken" value="${esc(W.S.readToken)}" placeholder="Leave empty" autocomplete="off" autocapitalize="off">${W.readTokenRefused ? '<div class="sub small warn">GitHub didn’t accept this token for reading, so the app reads without it. Clear this field: the GitHub token for asking the car goes in the next card.</div>' : '<div class="sub small">Only needed if GitHub says it is limiting requests. Leave it empty otherwise.</div>'}</div>` : ''}
        <button class="btn primary full" data-act="test-conn">${I('refresh-cw')} Connect and refresh</button>
        <p class="note" style="margin:0">Keep your gist link and GitHub token in your iPhone’s Passwords app or Notes. Removing Halo from the Home Screen deletes everything it saved, so you’ll need them to set it up again.</p>
      </div>
      ${live ? V.askCard() : ''}
      ${live ? `<div class="card" style="padding:calc(8 * var(--px)) calc(20 * var(--px))">
        ${kv('App fetched', W.fetchedAt ? W.ago(W.fetchedAt) : 'not yet')}
        ${kv('Car last answered', b.lastOkAt ? W.ago(b.lastOkAt) : 'never')}
        ${kv('Bridge last tried', b.lastAttemptAt ? W.ago(b.lastAttemptAt) : 'never')}
        ${kv('Next check', st.nextPollMin ? 'within about ' + st.nextPollMin + ' min' : '—')}
        ${W.feedError ? `<div class="kv"><span class="warn">${esc(W.feedError)}</span></div>` : ''}
        ${b.error ? `<div class="kv"><span class="warn">${esc(b.error)}</span></div>` : ''}
      </div>` : ''}
      <div class="card"><b>How the connection works</b>
        <ol class="steps" style="margin-top:calc(10 * var(--px))">
          <li>A GitHub Actions job in your <b>windsor</b> repository signs in to MG iSMART India with your phone number and password, kept as repository secrets.</li>
          <li>It’s set to read the car every 10 minutes while charging or driving, every 30 minutes when parked and hourly at night, but GitHub often runs it only a few times a day. With a GitHub token, the app starts it itself whenever you need fresh data.</li>
          <li>It writes the result to a secret gist. This app and your widgets read that gist.</li>
        </ol>
        <p class="note" style="margin:calc(10 * var(--px)) 0 0">MG allows one sign-in per account, so the bridge and MG’s own app sign each other out. Step-by-step setup is in README.md in the repository.</p>
      </div>
    </div>`;
  };
  // Ask the car for fresh data: the GitHub token that lets the app start the bridge.
  V.askCard = function () {
    const c = W.S.commands, has = !!c.token, repo = W.ghRepo();
    return `<div class="card form" id="ask">
      <div style="display:flex;align-items:center;gap:calc(10 * var(--px))">${I('refresh-cw', 'blue')}<b>Ask the car for fresh data</b>${has && repo ? '<span style="flex:1"></span><span class="badge">On</span>' : ''}</div>
      <p class="note" style="margin:0">GitHub runs the bridge’s own timer only a few times a day. With a GitHub token, the app starts the bridge itself when you open the app with old data, swipe down or tap Refresh. The car answers in about a minute.</p>
      <div class="field"><label for="c-tok">GitHub token</label><input id="c-tok" type="password" data-set="commands.token" value="${esc(c.token)}" placeholder="github_pat_…" autocomplete="off" autocapitalize="off"></div>
      <div class="field"><label for="c-repo">Repository</label><input id="c-repo" data-set="commands.repo" value="${esc(c.repo)}" placeholder="${esc(repo || 'your-name/windsor')}" autocomplete="off" autocapitalize="off">${repo && !c.repo ? `<div class="sub small">Found from this app’s address. Leave it empty to keep ${esc(repo)}.</div>` : ''}</div>
      ${list([row({ title: 'Ask when I open the app', sub: 'Only when the car’s report is old', right: toggle('autoAsk', W.S.autoAsk, 'Ask when I open the app') })])}
      ${has ? '' : `<div><b>Make the token (about 2 minutes)</b>
        <ol class="steps" style="margin-top:calc(8 * var(--px))">
          <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens/new</a>.</li>
          <li>Name it <b>windsor app</b> and set Expiration to 1 year.</li>
          <li>Repository access: <b>Only select repositories</b>, then choose <b>${esc(repo ? repo.split('/')[1] : 'windsor')}</b>.</li>
          <li>Permissions → Repository permissions → <b>Actions: Read and write</b>.</li>
          <li>Tap <b>Generate token</b>, copy it and paste it above.</li>
        </ol></div>`}
      <p class="note" style="margin:0">The same token sends Remote commands, so anyone with this phone and token could unlock the car once commands are on. It’s kept only in this app.</p>
    </div>`;
  };
  V.commands = function () {
    const c = W.S.commands;
    return `${nav('Remote commands')}<div class="screen">
      ${list([row({ icon: 'key-round', title: 'Send commands from this app', right: toggle('commands.on', c.on, 'Commands') })])}
      ${c.token ? `<p class="note">Commands use the GitHub token in Car connection, for ${esc(W.ghRepo() || 'your repository')}.</p>` : `<div class="card" style="display:grid;gap:calc(10 * var(--px))"><b>Add the GitHub token first</b><span class="sub">Commands use the same token as “Ask the car for fresh data”.</span><button class="btn soft full" data-go="connection">Open Car connection</button></div>`}
      <div class="card"><b>What you can send</b><ol class="steps" style="margin-top:calc(10 * var(--px))"><li>Lock and unlock</li><li>Start and stop climate</li><li>Find my car (flash lights and sound horn)</li></ol>
        <p class="note" style="margin:calc(10 * var(--px)) 0 0">Each command starts the “Car command” workflow, which signs in with your control PIN (the MG_PIN secret). It reaches the car in about a minute. Anyone with this phone and token could unlock the car, so keep the token only here.</p></div>
    </div>`;
  };
  V.widgets = function () {
    const soc = Math.round(W.soc() ?? 0), c = W.chg() || {}, fin = W.finishAt(), p = (W.st() || {}).parked;
    const prev = `<div class="wprev">
      <div class="w"><div class="k">${I('zap', 'sm')} ${W.isCharging() ? 'Charging · ' + W.nf(c.powerKw || 0, 1) + ' kW' : 'Battery'}</div><div><div class="bigp">${soc}%</div><div class="wbar" style="margin-top:calc(8 * var(--px))"><span style="width:${soc}%"></span></div></div><div class="s">${W.isCharging() && fin ? `Full ~${W.clock(fin)} · ${W.dur((c.remainingMin || 0) * 60)}` : W.km(W.range()) + ' range'}</div></div>
      <div class="w" style="padding:0">${V.map(V.parkedPoint(), { slot: 'w1' }).replace('class="map"', 'class="map" style="height:100%;border:0;border-radius:0"')}<div style="position:absolute;inset:auto 0 0 0;padding:calc(10 * var(--px)) calc(12 * var(--px));background:linear-gradient(transparent,rgba(0,0,0,.85))"><div class="k" style="color:#fff">${I('map-pin', 'sm')} Parked${p ? ' · ' + W.dur(W.now() - p.since) : ''}</div><div class="s">${esc(p && p.address ? p.address.split(',')[0] : 'Location')}</div></div></div>
      <div class="w med"><div class="half"><div class="k">${I('zap', 'sm')} ${esc(W.S.car.name)}</div><div class="bigp">${soc}%</div><div class="s">${W.isCharging() && fin ? 'Full ~' + W.clock(fin) : W.km(W.range())}</div></div><div class="half" style="padding:0">${V.map(V.parkedPoint(), { slot: 'w2' }).replace('class="map"', 'class="map" style="height:100%;border:0;border-radius:0"')}</div></div>
    </div>
    <div class="lockw" style="background:#0e1116;padding:calc(16 * var(--px));border-radius:calc(24 * var(--px));color:#fff"><div class="circ">${soc}%</div><div class="rect">⚡ ${soc}% → ~${W.targetSoc() || 80}%<br>${p ? 'Parked ' + W.dur(W.now() - p.since) : ''}</div><span class="s">Lock Screen</span></div>`;
    return `${nav('iPhone widgets')}<div class="screen">
      <p class="note">Home Screen and Lock Screen widgets come from the free <b>Scriptable</b> app. They read the same gist as this app and update every few minutes when iOS allows.</p>
      ${prev}
      <div class="card"><b>Set up</b><ol class="steps" style="margin-top:calc(10 * var(--px))">
        <li>Install <b>Scriptable</b> from the App Store.</li>
        <li>In Scriptable, tap +, paste the widget script, and name it <b>Windsor Widget</b>. <button class="linkrow" style="display:inline-flex;min-height:calc(36 * var(--px))" data-act="copy-script" data-arg="Windsor Widget.js">${I('copy', 'sm')} Copy script</button></li>
        <li>Run it once. It asks for your gist ID${W.S.gistId ? ` (<button class="linkrow" style="display:inline-flex;min-height:calc(32 * var(--px));font-size:inherit" data-act="copy-gist">${I('copy', 'sm')} copy yours</button>)` : ''} and remembers it.</li>
        <li>Home Screen: long-press, tap Edit → Add Widget → <b>Scriptable</b>. Pick small, medium or large, then long-press the new widget → Edit Widget → Script: <b>Windsor Widget</b>.</li>
        <li>Parameter: <b>charging</b> for battery and live charging, <b>parking</b> for the map, or leave it empty. Empty shows both on medium and large, and on small switches to the map when the car isn’t plugged in.</li>
        <li>Lock Screen: long-press the Lock Screen → Customise → Lock Screen → add a Scriptable widget (round, rectangular or the line above the clock) and choose <b>Windsor Widget</b> the same way.</li>
        <li>Parking backup: add the <b>Windsor Park</b> script as well. <button class="linkrow" style="display:inline-flex;min-height:calc(36 * var(--px))" data-act="copy-script" data-arg="Windsor Park.js">${I('copy', 'sm')} Copy script</button> Run it once to allow location. Then in Shortcuts → Automation → New → <b>CarPlay</b> → Disconnects → Run Immediately, add Scriptable’s “Run Script” and choose Windsor Park. No CarPlay? Use <b>Bluetooth</b> → your car instead.</li>
      </ol></div>
      <div class="card"><b>What you’ll see</b><ul class="steps" style="margin-top:calc(10 * var(--px))">
        <li>While charging: battery %, power, the estimated level it will stop at, the finish time and a live countdown.</li>
        <li>Parked: a map with a pin, how long it has been there and the street. Tap it to open Apple Maps.</li>
        <li>A green pin means the spot came from your iPhone because it’s newer than the car’s last report.</li>
        <li>“Updated 2 h ago” in orange means the car hasn’t reported for over 75 minutes.</li>
      </ul></div>
      <p class="note">iOS decides how often widgets refresh: the script asks for every 5 minutes while charging or driving and every 15 minutes otherwise, and the car itself is read every 10 minutes while charging. The countdown ticks live in between. Live Activities on the Lock Screen and Dynamic Island need a native app built in Xcode.</p>
    </div>`;
  };
  V.roadside = function () {
    return `${nav('Roadside help')}<div class="screen">
      <div class="card" style="display:grid;gap:calc(12 * var(--px))"><b style="font-size:calc(17 * var(--px))">Emergency: 112</b><span class="sub">Police, fire and ambulance anywhere in India.</span><a class="btn danger full" href="tel:112">${I('phone')} Call 112</a></div>
      <div class="card form"><div class="field"><label for="rsa">MG roadside assistance number</label><input id="rsa" type="tel" data-set="rsa" value="${esc(W.S.rsa)}" placeholder="From your owner’s manual or MG app"></div>
        ${W.S.rsa ? `<a class="btn soft full" href="tel:${esc(W.S.rsa.replace(/[^\d+]/g, ''))}">${I('phone')} Call ${esc(W.S.rsa)}</a>` : ''}</div>
      ${W.S.dealer.phone ? `<div class="card"><b>${esc(W.S.dealer.name || 'Your dealer')}</b><div class="sub">${esc(W.S.dealer.phone)}</div></div>` : ''}
      <p class="note">When you call, have your location ready: Home → Vehicle location shows it.</p>
    </div>`;
  };
  V.privacy = function () {
    return `${nav('Privacy & your data')}<div class="screen">
      <div class="card"><ol class="steps">
        <li>Your settings, records and costs stay on this phone, in this browser.</li>
        <li>Car data lives in your secret gist. Anyone with its link can read it, so don’t share the link.</li>
        <li>Maps come from Google once you add a key, or otherwise from OpenStreetMap. Either sees the area shown on the map.</li>
      </ol></div>
      <button class="btn soft full" data-act="backup">${I('copy')} Copy a backup of my data</button>
      <button class="btn ghost full" data-act="restore">${I('upload')} Restore from a backup</button>
      <button class="btn danger full" data-act="wipe">${I('trash-2')} Delete all data on this phone</button>
    </div>`;
  };
  V.about = function () {
    return `${nav('About')}<div class="screen">
      <div class="empty"><img src="icons/icon-192.png?v=20261231-1" alt="" width="88" height="88" style="width:calc(88 * var(--px));height:auto;border-radius:22%;box-shadow:var(--shadow);margin:0 auto calc(6 * var(--px))"><b>Halo</b><span>A personal companion app for ${esc(W.S.car.name)}, an ${W.CAR.model} ${W.CAR.variant}.</span></div>
      <div class="card" style="padding:calc(8 * var(--px)) calc(20 * var(--px))">
        ${kv('Version', '1.1')}
        ${kv('Car service', 'MG iSMART India, via your bridge')}
        ${kv('Icons', 'Lucide (ISC licence)')}
        ${kv('Maps', '© OpenStreetMap contributors')}
        ${kv('MG client', 'mg-ismart-india-client (MIT)')}
      </div>
      <p class="note">Halo is not made by, endorsed by or connected with MG Motor or JSW MG Motor India. It uses MG’s unofficial interface, which can change without notice.</p>
    </div>`;
  };
})();
