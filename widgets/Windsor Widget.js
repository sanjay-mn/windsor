// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: blue; icon-glyph: car;

// Windsor Widget: live charging and where your MG Windsor EV is parked.
// A personal widget for the free Scriptable app. It reads the secret gist that
// your car bridge (GitHub Actions) writes. Not made by or affiliated with MG.
//
// Widget parameter (long-press the widget, Edit Widget, Parameter):
//   charging   battery and live charging
//   parking    map of where the car is parked (Google with a key, else OpenStreetMap)
//   (empty)    small: charging, or parking when not plugged in; medium/large: both
//
// Sizes: small, medium, large, and Lock Screen circular, rectangular and inline.
// Run the script once in Scriptable to enter your gist ID.
// Optional, from its menu: the GitHub token from the app, so the widget can start the
// car bridge when its data is out of date (GitHub runs the bridge's own timer only a
// few times a day).

const BATTERY_KWH = 38;                 // Windsor EV Essence
const ID_KEY = 'windsor.gistId';
const OWNER_KEY = 'windsor.gistOwner';
const TOKEN_KEY = 'windsor.readToken';  // optional, only if GitHub rate-limits you
const APP_KEY = 'windsor.appUrl';       // optional link to your web app
const ASK_KEY = 'windsor.askToken';     // optional: lets the widget start the bridge when data is old
const REPO_KEY = 'windsor.repo';        // the bridge's repository, if not <gist owner>/windsor
const GKEY_KEY = 'windsor.googleKey';   // optional: draw the map from Google instead of OpenStreetMap
const STATUS_FILE = 'windsor-status.json';
const PHONE_FILE = 'windsor-parked.json';
const UA = 'WindsorWidget/1.0 (personal Scriptable widget)';

const C = {
  bg: new Color('#15171c'),
  ink: new Color('#f4f5f7'),
  sub: new Color('#9aa1ad'),
  faint: new Color('#6b7280'),
  accent: new Color('#74aef6'),
  ok: new Color('#5fd38d'),
  warn: new Color('#f5a03a'),
};

const local = FileManager.local();
const shared = (() => { try { return FileManager.iCloud(); } catch (e) { return local; } })();
const family = config.widgetFamily || 'medium';
const param = String(args.widgetParameter || '').trim().toLowerCase();

/* ------------------------------------------------------------ setup */

function idFrom(s) {
  const m = String(s || '').trim().match(/([0-9a-f]{20,40})(?:[/#?].*)?$/i);
  return m ? m[1] : null;
}

async function askText(title, message, placeholder, value) {
  const a = new Alert();
  a.title = title;
  a.message = message;
  a.addTextField(placeholder, value || '');
  a.addAction('Save');
  a.addCancelAction('Cancel');
  if ((await a.presentAlert()) === -1) return null;
  return a.textFieldValue(0).trim();
}

async function setGistId() {
  const v = await askText('Windsor widget', 'Paste your gist ID or link. It’s in the app under Account → Car connection.', 'Gist ID or link',
    Keychain.contains(ID_KEY) ? Keychain.get(ID_KEY) : '');
  if (v == null) return null;
  const id = idFrom(v);
  if (!id) throw new Error('That doesn’t look like a gist ID.');
  Keychain.set(ID_KEY, id);
  if (Keychain.contains(OWNER_KEY)) Keychain.remove(OWNER_KEY);
  return id;
}

/* ------------------------------------------------------------ data */

async function loadStatus(id) {
  const cachePath = local.joinPath(local.cacheDirectory(), 'windsor-status-cache.json');
  try {
    let data = null;
    // The raw file is small. The gist API returns the whole history too, so use it
    // only to learn the gist's owner, or when the raw file can't be read.
    const owner = Keychain.contains(OWNER_KEY) ? Keychain.get(OWNER_KEY).split(':') : null;
    if (owner && owner[0] === id) {
      try {
        const r = new Request(`https://gist.githubusercontent.com/${owner[1]}/${id}/raw/${STATUS_FILE}?t=${Date.now()}`);
        r.timeoutInterval = 15;
        r.headers = { 'User-Agent': UA };
        const json = await r.loadJSON();
        if (r.response.statusCode === 200 && json && json.status) data = json;
      } catch (e) { data = null; }
    }
    if (!data) {
      const r = new Request(`https://api.github.com/gists/${id}`);
      r.timeoutInterval = 20;
      r.headers = { Accept: 'application/vnd.github+json', 'User-Agent': UA };
      if (Keychain.contains(TOKEN_KEY)) r.headers.Authorization = 'Bearer ' + Keychain.get(TOKEN_KEY);
      const g = await r.loadJSON();
      if (r.response.statusCode === 404) throw new Error('No gist with that ID.');
      if (r.response.statusCode !== 200) throw new Error((g && g.message) || 'GitHub answered ' + r.response.statusCode);
      const f = g.files && g.files[STATUS_FILE];
      if (!f) throw new Error('The bridge hasn’t written to this gist yet.');
      data = f.truncated ? await new Request(f.raw_url).loadJSON() : JSON.parse(f.content);
      if (g.owner && g.owner.login) Keychain.set(OWNER_KEY, id + ':' + g.owner.login);
    }
    local.writeString(cachePath, JSON.stringify(data));
    return { data, fresh: true };
  } catch (e) {
    if (local.fileExists(cachePath)) return { data: JSON.parse(local.readString(cachePath)), fresh: false, error: e.message };
    throw e;
  }
}

function bridgeRepo() {
  if (Keychain.contains(REPO_KEY)) return Keychain.get(REPO_KEY);
  const owner = Keychain.contains(OWNER_KEY) ? Keychain.get(OWNER_KEY).split(':')[1] : null;
  return owner ? owner + '/windsor' : null;
}

// Start the car bridge when its report is older than its own interval (10 min while
// charging or driving, 30 min otherwise). The bridge still checks whether the car is
// due, so this never asks the car more often than its schedule intends.
async function askIfStale(data, v) {
  if (!Keychain.contains(ASK_KEY)) return false;
  const b = data.bridge || {}, now = Date.now() / 1000;
  if (b.loginBlockedUntil && b.loginBlockedUntil > now) return false;
  if (now - (b.lastAttemptAt || 0) < (v.charging || v.driving ? 10 : 30) * 60) return false;
  const path = local.joinPath(local.cacheDirectory(), 'windsor-asked.txt');
  if (local.fileExists(path) && now - (Number(local.readString(path)) || 0) < 8 * 60) return false;
  const repo = bridgeRepo();
  if (!repo) return false;
  local.writeString(path, String(now));
  try {
    const r = new Request(`https://api.github.com/repos/${repo}/actions/workflows/car-status.yml/dispatches`);
    r.method = 'POST';
    r.timeoutInterval = 15;
    r.headers = { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + Keychain.get(ASK_KEY), 'Content-Type': 'application/json', 'User-Agent': UA };
    r.body = JSON.stringify({ ref: 'main', inputs: { force: 'false' } });
    await r.load();
    return r.response.statusCode === 204;
  } catch (e) {
    return false;
  }
}

async function readPhoneParking() {
  try {
    const p = shared.joinPath(shared.documentsDirectory(), PHONE_FILE);
    if (!shared.fileExists(p)) return null;
    if (shared.isFileStoredIniCloud && shared.isFileStoredIniCloud(p) && !shared.isFileDownloaded(p)) await shared.downloadFileFromiCloud(p);
    const v = JSON.parse(shared.readString(p));
    return v && typeof v.lat === 'number' && typeof v.lon === 'number' ? v : null;
  } catch (e) { return null; }
}

function derive(d, phone) {
  const now = Date.now() / 1000;
  const s = d.status || {}, c = d.charge || null;
  const chargeNewer = c && c.soc != null && (!s.at || c.at >= s.at - 600);
  const soc = chargeNewer ? c.soc : (s.soc != null ? s.soc : c ? c.soc : null);
  const charging = !!(c && c.charging && now - c.at < 3 * 3600);
  const plugged = !!(c && c.pluggedIn && now - c.at < 3 * 3600);
  const finish = charging ? (c.finishAt || (c.remainingMin != null ? c.at + c.remainingMin * 60 : null)) : null;
  // MG doesn't send the charge limit, so estimate it from the time left and the power.
  const target = charging && c.remainingMin != null && c.powerKw
    ? Math.min(100, Math.round(((c.soc || 0) + c.remainingMin / 60 * c.powerKw * 0.92 / BATTERY_KWH * 100) / 5) * 5) : null;
  const updated = s.at || d.updatedAt || null;
  const driving = !!s.moving && now - (s.at || 0) < 20 * 60;

  let place = null;
  if (d.parked) place = { lat: d.parked.lat, lon: d.parked.lon, since: d.parked.since, address: d.parked.address, from: 'car' };
  else if (d.location) place = { lat: d.location.lat, lon: d.location.lon, since: d.location.at, from: 'car', lastKnown: true };
  const carSince = d.parked ? d.parked.since : d.location ? d.location.at : 0;
  if (phone && phone.at > (carSince || 0) + 60 && !(driving && (s.at || 0) > phone.at)) {
    place = { lat: phone.lat, lon: phone.lon, since: phone.at, address: phone.address, from: 'phone' };
  }
  return {
    soc: soc == null ? null : Math.round(soc),
    range: s.rangeKm != null ? s.rangeKm : c ? c.rangeKm : null,
    charging, plugged, power: c ? c.powerKw : null, finish, target, updated,
    stale: !updated || now - updated > 75 * 60,
    driving: driving && !(place && place.from === 'phone'), place, locked: s.locked,
  };
}

/* ------------------------------------------------------------ text */

const tf = new DateFormatter();
tf.useNoDateStyle();
tf.useShortTimeStyle();
const clock = t => tf.string(new Date(t * 1000));

function dur(sec) {
  const m = Math.max(0, Math.round(sec / 60));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 10) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} days`;
}
const ago = t => (t ? (Date.now() / 1000 - t < 90 ? 'just now' : dur(Date.now() / 1000 - t) + ' ago') : 'never');
const km = v => (v == null ? '—' : Math.round(v) + ' km');
const street = a => (a ? String(a).split(',')[0] : null);

function parkedTitle(v) {
  if (v.driving) return 'Driving';
  if (!v.place) return 'Location unknown';
  if (v.place.lastKnown) return 'Last seen';
  return 'Parked · ' + dur(Date.now() / 1000 - v.place.since);
}

function chargeLine(v) {
  if (v.charging) return `Charging${v.power ? ' · ' + (Math.round(v.power * 10) / 10) + ' kW' : ''}`;
  if (v.plugged) return 'Plugged in';
  return 'Windsor';
}

function mapsUrl(p) {
  return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`;
}

/* ------------------------------------------------------------ drawing */

function canvas(w, h) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  return ctx;
}

function roundRect(ctx, r, radius, color) {
  const p = new Path();
  p.addRoundedRect(r, radius, radius);
  ctx.addPath(p);
  ctx.setFillColor(color);
  ctx.fillPath();
}

function barImage(w, h, frac, targetFrac) {
  const ctx = canvas(w, h);
  roundRect(ctx, new Rect(0, 0, w, h), h / 2, new Color('#ffffff', 0.16));
  if (frac > 0) roundRect(ctx, new Rect(0, 0, Math.max(h, w * Math.min(1, frac)), h), h / 2, C.accent);
  if (targetFrac && targetFrac > frac) {
    ctx.setFillColor(new Color('#ffffff', 0.85));
    ctx.fillRect(new Rect(Math.min(w - 2, w * targetFrac - 1), 0, 2, h));
  }
  return ctx.getImage();
}

function ringImage(size, frac, charging, label) {
  const ctx = canvas(size, size);
  const cx = size / 2, cy = size / 2, r = size / 2 - 4, lw = 5.5;
  const arc = (from, to, color) => {
    ctx.setFillColor(color);
    const steps = Math.max(2, Math.ceil((to - from) * 160));
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI / 2 + (Math.PI / 4) + (from + (to - from) * i / steps) * (Math.PI * 1.5);
      ctx.fillEllipse(new Rect(cx + r * Math.cos(a) - lw / 2, cy + r * Math.sin(a) - lw / 2, lw, lw));
    }
  };
  arc(0, 1, new Color('#ffffff', 0.25));
  if (frac > 0) arc(0, Math.min(1, frac), Color.white());
  ctx.setTextAlignedCenter();
  ctx.setTextColor(Color.white());
  ctx.setFont(Font.semiboldRoundedSystemFont(size * 0.3));
  ctx.drawTextInRect(label, new Rect(0, cy - size * 0.22, size, size * 0.4));
  const sym = SFSymbol.named(charging ? 'bolt.fill' : 'car.fill');
  if (sym) {
    sym.applyFont(Font.systemFont(size * 0.17));
    const img = sym.image;
    const s = size * 0.2;
    ctx.drawImageInRect(img, new Rect(cx - s / 2, size - s - 3, s, s));
  }
  return ctx.getImage();
}

async function tile(z, x, y) {
  const n = 2 ** z;
  x = ((x % n) + n) % n;
  const dir = local.joinPath(local.cacheDirectory(), 'windsor-tiles');
  if (!local.fileExists(dir)) local.createDirectory(dir, true);
  const p = local.joinPath(dir, `${z}-${x}-${y}.png`);
  if (local.fileExists(p) && Date.now() - local.modificationDate(p).getTime() < 30 * 86400e3) return Image.fromFile(p);
  const r = new Request(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
  r.headers = { 'User-Agent': UA };
  r.timeoutInterval = 12;
  const img = await r.loadImage();
  local.writeImage(p, img);
  return img;
}

// A Google map picture (Maps Static API), dark, cached for 30 days per spot and size.
// The key is restricted to the web app's address, so send that address as the referrer.
async function googleMap(lat, lon, w, h) {
  const dir = local.joinPath(local.cacheDirectory(), 'windsor-gmaps');
  if (!local.fileExists(dir)) local.createDirectory(dir, true);
  const p = local.joinPath(dir, `${lat.toFixed(5)}_${lon.toFixed(5)}_${Math.round(w)}x${Math.round(h)}.png`);
  if (local.fileExists(p) && Date.now() - local.modificationDate(p).getTime() < 30 * 86400e3) return Image.fromFile(p);
  const style = [
    'element:geometry|color:0x1f242b', 'element:labels.text.fill|color:0x8b95a3', 'element:labels.text.stroke|color:0x15181d',
    'feature:poi|visibility:off', 'feature:transit|visibility:off', 'feature:road|element:geometry|color:0x2e3641',
    'feature:road.highway|element:geometry|color:0x3b4553', 'feature:road|element:labels.icon|visibility:off', 'feature:water|element:geometry|color:0x0f1a26',
  ].map(x => '&style=' + encodeURIComponent(x)).join('');
  const size = `${Math.min(640, Math.round(w))}x${Math.min(640, Math.round(h))}`;
  const r = new Request(`https://maps.googleapis.com/maps/api/staticmap?center=${lat.toFixed(6)},${lon.toFixed(6)}&zoom=16&size=${size}&scale=2&maptype=roadmap${style}&key=${encodeURIComponent(Keychain.get(GKEY_KEY))}`);
  const owner = Keychain.contains(OWNER_KEY) ? Keychain.get(OWNER_KEY).split(':')[1] : null;
  const site = Keychain.contains(APP_KEY) ? Keychain.get(APP_KEY) : owner ? `https://${owner}.github.io/windsor/` : '';
  r.headers = { 'User-Agent': UA, ...(site ? { Referer: site } : {}) };
  r.timeoutInterval = 12;
  const img = await r.loadImage();
  if (r.response.statusCode !== 200) throw new Error('Google answered ' + r.response.statusCode);
  local.writeImage(p, img);
  return img;
}

// A map of the spot with a pin: from Google when a key is set, otherwise from
// OpenStreetMap tiles (cached for 30 days).
async function mapImage(p, w, h, opts = {}) {
  const ctx = canvas(w, h);
  ctx.setFillColor(new Color('#2a3039'));
  ctx.fillRect(new Rect(0, 0, w, h));
  const z = 16, T = 170;
  const cy = h * (opts.pinY || 0.5);
  let google = false;
  if (p) {
    const n = 2 ** z, lat = p.lat * Math.PI / 180;
    const px = (p.lon + 180) / 360 * n * T;
    const py = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * n * T;
    let drew = 0;
    if (Keychain.contains(GKEY_KEY)) {
      try {
        // Centre the picture so the pin lands at cy. At zoom 16 one point of the picture is one
        // map pixel (256-pixel tiles), so move the centre down by (h/2 - cy) pixels.
        const n256 = 2 ** z * 256, cyPx = (py / T) * 256 + (h / 2 - cy);
        const cLat = Math.atan(Math.sinh(Math.PI * (1 - 2 * cyPx / n256))) * 180 / Math.PI;
        ctx.drawImageInRect(await googleMap(cLat, p.lon, w, h), new Rect(0, 0, w, h));
        google = true; drew = 1;
      } catch (e) { google = false; }
    }
    if (!google) {
      const left = px - w / 2, top = py - cy;
      for (let ty = Math.floor(top / T); ty <= Math.floor((top + h) / T); ty++) {
        for (let tx = Math.floor(left / T); tx <= Math.floor((left + w) / T); tx++) {
          try { ctx.drawImageInRect(await tile(z, tx, ty), new Rect(tx * T - left, ty * T - top, T, T)); drew++; } catch (e) { /* offline: plain map */ }
        }
      }
    }
    ctx.setFillColor(new Color('#0d0f13', drew ? (google ? 0.12 : 0.38) : 0));
    ctx.fillRect(new Rect(0, 0, w, h));
    if (opts.fade) {
      for (let i = 0; i < 24; i++) {
        ctx.setFillColor(new Color('#0d0f13', 0.04 + i * 0.025));
        ctx.fillRect(new Rect(0, h * 0.5 + i * h * 0.5 / 24, w, h * 0.5 / 24 + 1));
      }
    }
    // pin
    ctx.setFillColor(new Color('#74aef6', 0.25));
    ctx.fillEllipse(new Rect(w / 2 - 22, cy - 22, 44, 44));
    ctx.setFillColor(Color.white());
    ctx.fillEllipse(new Rect(w / 2 - 10, cy - 10, 20, 20));
    ctx.setFillColor(p.from === 'phone' ? C.ok : new Color('#1f5ef5'));
    ctx.fillEllipse(new Rect(w / 2 - 7, cy - 7, 14, 14));
    if (opts.credit && !google) { // Google's picture carries its own logo
      ctx.setFont(Font.systemFont(8));
      ctx.setTextColor(new Color('#ffffff', 0.7));
      ctx.setTextAlignedRight();
      ctx.drawTextInRect('© OpenStreetMap', new Rect(0, 4, w - 6, 12));
    }
  }
  return ctx.getImage();
}

/* ------------------------------------------------------------ widgets */

function text(stack, s, size, color, weight = 'regular') {
  const t = stack.addText(String(s));
  t.font = weight === 'bold' ? Font.boldRoundedSystemFont(size)
    : weight === 'semibold' ? Font.semiboldSystemFont(size)
    : weight === 'medium' ? Font.mediumSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  return t;
}

function symbol(stack, name, size, color) {
  const s = SFSymbol.named(name);
  if (!s) return null;
  s.applyFont(Font.semiboldSystemFont(size));
  const img = stack.addImage(s.image);
  img.imageSize = new Size(size + 2, size + 2);
  img.tintColor = color;
  return img;
}

function batteryBlock(stack, v, barWidth) {
  const head = stack.addStack();
  head.centerAlignContent();
  symbol(head, v.charging ? 'bolt.fill' : v.plugged ? 'powerplug.fill' : 'car.fill', 12, v.charging ? C.accent : C.sub);
  head.addSpacer(5);
  const h = text(head, chargeLine(v), 13, v.charging ? C.accent : C.sub, 'semibold');
  h.lineLimit = 1;
  h.minimumScaleFactor = 0.8;
  stack.addSpacer(4);
  const big = text(stack, v.soc == null ? '—' : v.soc + '%', 40, C.ink, 'bold');
  big.minimumScaleFactor = 0.7;
  big.lineLimit = 1;
  stack.addSpacer(6);
  stack.addImage(barImage(barWidth, 7, (v.soc || 0) / 100, v.target ? v.target / 100 : null)).imageSize = new Size(barWidth, 7);
  stack.addSpacer(6);
  if (v.charging && v.finish) {
    const l1 = text(stack, `${v.target ? '~' + v.target + '% ' : 'Full '}at ${clock(v.finish)}`, 12, C.sub, 'medium');
    l1.lineLimit = 1;
    l1.minimumScaleFactor = 0.8;
    if (v.finish * 1000 > Date.now()) {
      const row = stack.addStack();
      text(row, 'in ', 12, C.sub);
      const d = row.addDate(new Date(v.finish * 1000));
      d.applyTimerStyle();
      d.font = Font.mediumMonospacedSystemFont(12);
      d.textColor = C.ink;
      d.lineLimit = 1;
    }
  } else {
    text(stack, `${km(v.range)} range`, 12, C.sub, 'medium').lineLimit = 1;
  }
}

function footer(stack, v, fresh) {
  if (!v.stale && fresh) return;
  stack.addSpacer(2);
  const t = text(stack, fresh ? `Updated ${ago(v.updated)}` : `Offline · ${ago(v.updated)}`, 10, C.warn, 'medium');
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.8;
}

async function small(w, v, fresh, mode) {
  if (mode === 'parking') {
    w.setPadding(10, 12, 10, 12);
    w.backgroundImage = await mapImage(v.place, 170, 170, { pinY: 0.4, fade: true, credit: true });
    w.addSpacer();
    const t = text(w, parkedTitle(v), 14, C.ink, 'semibold');
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.75;
    const a = text(w, v.place ? street(v.place.address) || `${v.place.lat.toFixed(4)}, ${v.place.lon.toFixed(4)}` : 'Waiting for the car', 12, new Color('#c4c9d2'));
    a.lineLimit = 2;
    if (v.place && v.place.from === 'phone') text(w, 'From your iPhone', 10, C.ok, 'medium');
    else footer(w, v, fresh);
    if (v.place) w.url = mapsUrl(v.place);
    return;
  }
  w.setPadding(14, 14, 12, 14);
  batteryBlock(w, v, 128);
  w.addSpacer();
  footer(w, v, fresh);
}

async function medium(w, v, fresh) {
  w.setPadding(12, 14, 12, 12);
  const row = w.addStack();
  const left = row.addStack();
  left.layoutVertically();
  batteryBlock(left, v, 132);
  left.addSpacer();
  const pt = text(left, parkedTitle(v), 12, C.ink, 'semibold');
  pt.lineLimit = 1;
  pt.minimumScaleFactor = 0.8;
  const ad = text(left, v.place ? street(v.place.address) || 'Pinned on the map' : 'Waiting for the car', 11, C.sub);
  ad.lineLimit = 1;
  footer(left, v, fresh);
  row.addSpacer(10);
  const img = row.addImage(await mapImage(v.place, 150, 146, { credit: true }));
  img.imageSize = new Size(150, 146);
  img.cornerRadius = 16;
  if (v.place) img.url = mapsUrl(v.place);
}

async function large(w, v, fresh) {
  w.setPadding(14, 14, 14, 14);
  batteryBlock(w, v, 300);
  w.addSpacer(12);
  const img = w.addImage(await mapImage(v.place, 316, 170, { credit: true }));
  img.imageSize = new Size(316, 170);
  img.cornerRadius = 16;
  if (v.place) img.url = mapsUrl(v.place);
  w.addSpacer(8);
  text(w, parkedTitle(v), 14, C.ink, 'semibold').lineLimit = 1;
  const ad = text(w, v.place ? v.place.address || `${v.place.lat.toFixed(5)}, ${v.place.lon.toFixed(5)}` : 'Waiting for the car', 12, C.sub);
  ad.lineLimit = 2;
  if (v.place && v.place.from === 'phone') text(w, 'From your iPhone', 10, C.ok, 'medium');
  w.addSpacer();
  footer(w, v, fresh);
}

function lockCircular(w, v) {
  w.addImage(ringImage(72, (v.soc || 0) / 100, v.charging, v.soc == null ? '—' : String(v.soc))).imageSize = new Size(72, 72);
}

function lockRectangular(w, v, mode) {
  if (mode === 'parking' || (!mode && !v.charging && !v.plugged)) {
    const head = w.addStack();
    head.centerAlignContent();
    symbol(head, v.driving ? 'car.fill' : 'parkingsign.circle.fill', 12, C.ink);
    head.addSpacer(4);
    text(head, parkedTitle(v), 14, C.ink, 'semibold').lineLimit = 1;
    const a = text(w, v.place ? street(v.place.address) || 'Pinned on the map' : 'Waiting for the car', 13, C.ink);
    a.lineLimit = 1;
    text(w, `${v.soc == null ? '—' : v.soc + '%'} · ${km(v.range)}`, 12, C.sub).lineLimit = 1;
    if (v.place) w.url = mapsUrl(v.place);
    return;
  }
  const head = w.addStack();
  head.centerAlignContent();
  symbol(head, v.charging ? 'bolt.fill' : 'powerplug.fill', 12, C.ink);
  head.addSpacer(4);
  text(head, `${v.soc == null ? '—' : v.soc + '%'}${v.target ? ' → ~' + v.target + '%' : ''}`, 15, C.ink, 'bold').lineLimit = 1;
  if (v.charging && v.finish) {
    text(w, `Full at ${clock(v.finish)}`, 13, C.ink).lineLimit = 1;
    if (v.finish * 1000 > Date.now()) {
      const d = w.addDate(new Date(v.finish * 1000));
      d.applyTimerStyle();
      d.font = Font.mediumMonospacedSystemFont(12);
      d.textColor = C.sub;
    }
  } else {
    text(w, v.plugged ? 'Plugged in, not charging' : `${km(v.range)} range`, 13, C.ink).lineLimit = 1;
  }
}

function lockInline(w, v, mode) {
  let s;
  if (mode === 'parking') s = `${parkedTitle(v)}${v.place && v.place.address ? ' · ' + street(v.place.address) : ''}`;
  else if (v.charging) s = `⚡︎ ${v.soc}%${v.finish ? ' · full ' + clock(v.finish) : ''}`;
  else s = `Windsor ${v.soc == null ? '—' : v.soc + '%'} · ${km(v.range)}`;
  w.addText(s);
}

function message(w, title, body) {
  w.setPadding(14, 14, 14, 14);
  if (family.startsWith('accessory')) { w.addText(title); return; }
  text(w, title, 15, C.ink, 'semibold');
  w.addSpacer(4);
  text(w, body, 12, C.sub);
}

async function build(fam, mode) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  if (Keychain.contains(APP_KEY)) w.url = Keychain.get(APP_KEY);
  const id = Keychain.contains(ID_KEY) ? Keychain.get(ID_KEY) : null;
  if (!id) {
    message(w, 'Set up Windsor', 'Open Scriptable and run Windsor Widget to add your gist ID.');
    return w;
  }
  let res;
  try {
    res = await loadStatus(id);
  } catch (e) {
    message(w, 'Can’t reach your car', e.message);
    w.refreshAfterDate = new Date(Date.now() + 15 * 60e3);
    return w;
  }
  const v = derive(res.data, await readPhoneParking());
  const fresh = res.fresh;
  if (fam === 'small') await small(w, v, fresh, mode || (v.charging || v.plugged || !v.place ? 'charging' : 'parking'));
  else if (fam === 'medium') await medium(w, v, fresh);
  else if (fam === 'large' || fam === 'extraLarge') await large(w, v, fresh);
  else if (fam === 'accessoryCircular') lockCircular(w, v);
  else if (fam === 'accessoryRectangular') lockRectangular(w, v, mode);
  else lockInline(w, v, mode);

  // Refresh sooner while something is changing. iOS decides the exact time.
  let next = Date.now() + (v.charging || v.driving ? 5 : 15) * 60e3;
  if (v.finish && v.finish * 1000 > Date.now()) next = Math.min(next, v.finish * 1000 + 60e3);
  // The car answers about a minute after the bridge starts: look again soon after.
  if (config.runsInWidget || config.runsInAccessoryWidget) {
    if (res.fresh && await askIfStale(res.data, v)) next = Math.min(next, Date.now() + 3 * 60e3);
  }
  w.refreshAfterDate = new Date(next);
  return w;
}

/* ------------------------------------------------------------ run */

if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(await build(family, param));
} else {
  if (!Keychain.contains(ID_KEY)) {
    try { await setGistId(); } catch (e) { const a = new Alert(); a.title = 'Not saved'; a.message = e.message; a.addAction('OK'); await a.presentAlert(); }
  }
  const menu = new Alert();
  menu.title = 'Windsor widget';
  menu.message = Keychain.contains(ID_KEY) ? 'Preview a size, or change settings.' : 'Add your gist ID to start.';
  const items = [
    ['Preview small · charging', () => build('small', 'charging').then(w => w.presentSmall())],
    ['Preview small · parking', () => build('small', 'parking').then(w => w.presentSmall())],
    ['Preview medium', () => build('medium', '').then(w => w.presentMedium())],
    ['Preview large', () => build('large', '').then(w => w.presentLarge())],
    ['Change gist ID', () => setGistId()],
    ['Link to the web app (optional)', async () => {
      const v = await askText('Web app link', 'Tapping a charging widget opens this link. Leave it empty to remove it.', 'https://…', Keychain.contains(APP_KEY) ? Keychain.get(APP_KEY) : '');
      if (v == null) return;
      if (v) Keychain.set(APP_KEY, v); else if (Keychain.contains(APP_KEY)) Keychain.remove(APP_KEY);
    }],
    ['Google Maps key (optional)', async () => {
      const t = await askText('Google Maps key', 'Paste the key from the app (Account → Maps) to draw the map from Google. Leave empty to use OpenStreetMap.', 'AIza…', '');
      if (t == null) return;
      if (t) Keychain.set(GKEY_KEY, t); else if (Keychain.contains(GKEY_KEY)) Keychain.remove(GKEY_KEY);
    }],
    ['Ask the car when out of date (optional)', async () => {
      const t = await askText('Ask the car', 'Paste the GitHub token from the app (Account → Car connection). The widget then starts the car bridge when its data is out of date. Leave empty to turn this off.', 'github_pat_…', '');
      if (t == null) return;
      if (!t) { if (Keychain.contains(ASK_KEY)) Keychain.remove(ASK_KEY); return; }
      Keychain.set(ASK_KEY, t);
      const r = await askText('Repository', 'The GitHub repository the car bridge runs in.', 'your-name/windsor', bridgeRepo() || '');
      if (r) Keychain.set(REPO_KEY, r.replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, ''));
    }],
    ['GitHub token (optional)', async () => {
      const v = await askText('GitHub token', 'Only needed if GitHub limits how often the widget can read. A token with no scopes is enough. Leave empty to remove it.', 'Token', '');
      if (v == null) return;
      if (v) Keychain.set(TOKEN_KEY, v); else if (Keychain.contains(TOKEN_KEY)) Keychain.remove(TOKEN_KEY);
    }],
  ];
  for (const [label] of items) menu.addAction(label);
  menu.addCancelAction('Done');
  const pick = await menu.presentSheet();
  if (pick >= 0) {
    try { await items[pick][1](); } catch (e) { const a = new Alert(); a.title = 'Something went wrong'; a.message = e.message; a.addAction('OK'); await a.presentAlert(); }
  }
}
Script.complete();
