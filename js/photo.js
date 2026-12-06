/* The owner's own photo of the car: cut out a plain background, keep it on this phone. */
(function () {
  const P = (window.PHOTO = { url: null });
  const DB = 'windsor', STORE = 'files', KEYNAME = 'car-photo';

  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode), req = fn(t.objectStore(STORE));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  }
  function setBlob(blob) {
    if (P.url) URL.revokeObjectURL(P.url);
    P.url = blob ? URL.createObjectURL(blob) : null;
  }
  P.load = async () => { try { setBlob(await tx('readonly', s => s.get(KEYNAME)) || null); } catch (e) { setBlob(null); } };
  P.save = async blob => { await tx('readwrite', s => s.put(blob, KEYNAME)); setBlob(blob); };
  P.clear = async () => { try { await tx('readwrite', s => s.delete(KEYNAME)); } catch (e) {} setBlob(null); };

  /* Remove a plain, light background (a studio or showroom shot) and crop to the car.
     Returns { blob, cut } where cut says whether the background was removed. */
  P.process = async function (file, maxSide = 1400) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(bmp, 0, 0, w, h);
    const img = x.getImageData(0, 0, w, h), d = img.data;

    // The background colour: the median of the border pixels, if most of the border agrees.
    const border = [];
    for (let i = 0; i < w; i += 2) border.push(i, (h - 1) * w + i);
    for (let j = 0; j < h; j += 2) border.push(j * w, j * w + w - 1);
    // Already cut out (a PNG with a transparent background): just crop it.
    const clear = border.filter(p => d[p * 4 + 3] < 12).length / border.length;
    if (clear > 0.6) return crop(c, d, w, h);

    const med = ch => { const v = border.map(p => d[p * 4 + ch]).sort((a, b) => a - b); return v[v.length >> 1]; };
    const bg = [med(0), med(1), med(2)];
    const dist = p => Math.hypot(d[p * 4] - bg[0], d[p * 4 + 1] - bg[1], d[p * 4 + 2] - bg[2]);
    const plain = border.filter(p => dist(p) < 40).length / border.length;
    const bgLum = (bg[0] + bg[1] + bg[2]) / 3;
    if (plain < 0.7 || bgLum < 150) return { blob: await toBlob(c, 'image/jpeg'), cut: false };

    // Flood fill from the border through background and its soft grey shadow.
    const lum = p => (d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]) / 3;
    const sat = p => Math.max(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]) - Math.min(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
    const like = p => dist(p) < 34 || (sat(p) < 16 && lum(p) > bgLum - 62);
    const seen = new Uint8Array(w * h), q = new Int32Array(w * h);
    let head = 0, tail = 0;
    for (const p of border) if (!seen[p] && like(p)) { seen[p] = 1; q[tail++] = p; }
    for (let i = 0; i < w; i++) for (const p of [i, (h - 1) * w + i]) if (!seen[p] && like(p)) { seen[p] = 1; q[tail++] = p; }
    for (let j = 0; j < h; j++) for (const p of [j * w, j * w + w - 1]) if (!seen[p] && like(p)) { seen[p] = 1; q[tail++] = p; }
    while (head < tail) {
      const p = q[head++], px = p % w;
      const n = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const m of n) if (m >= 0 && m < w * h && !seen[m] && like(m)) { seen[m] = 1; q[tail++] = m; }
    }
    // Background becomes transparent; its greys become a soft black shadow.
    for (let p = 0; p < w * h; p++) {
      if (!seen[p]) continue;
      const a = Math.max(0, Math.min(1, (bgLum - lum(p)) / bgLum * 2.6));
      d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = 0;
      d[p * 4 + 3] = Math.round(a * 200);
    }
    // Soften the cut edge: car pixels touching the background lose a little opacity.
    for (let p = 0; p < w * h; p++) {
      if (seen[p]) continue;
      const px = p % w;
      const edge = (px > 0 && seen[p - 1]) || (px < w - 1 && seen[p + 1]) || (p >= w && seen[p - w]) || (p < w * h - w && seen[p + w]);
      if (edge) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * Math.min(1, dist(p) / 60 + 0.35));
    }
    x.putImageData(img, 0, 0);
    return crop(c, d, w, h);
  };

  // Crop to what's visible, with a little room.
  async function crop(c, d, w, h) {
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] > 24) { const px = p % w, py = (p / w) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
    if (x1 <= x0 || y1 <= y0) return { blob: await toBlob(c, 'image/jpeg'), cut: false };
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return { blob: await toBlob(o, 'image/png'), cut: true };
  }
  const toBlob = (c, type) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not save the photo'))), type, 0.9));
})();
