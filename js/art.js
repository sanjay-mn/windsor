/* Car artwork and custom icons, drawn for this app (not traced from any photo). */
(function () {
  const A = (window.ART = {});
  let uid = 0;

  function mix(hex, amt) {
    // amt > 0 lightens toward white, < 0 darkens toward black
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt > 0 ? 255 : 0, p = Math.abs(amt);
    r = Math.round(r + (t - r) * p); g = Math.round(g + (t - g) * p); b = Math.round(b + (t - b) * p);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  A.mix = mix;

  function wheel(cx, cy, id) {
    let spokes = '';
    for (let i = 0; i < 10; i++) {
      spokes += `<rect x="${cx - 2.6}" y="${cy - 31}" width="5.2" height="21" rx="2.4" fill="url(#rim${id})" transform="rotate(${i * 36 + 8} ${cx} ${cy})"/>`;
    }
    return `<g>
      <circle cx="${cx}" cy="${cy}" r="46" fill="#121316"/>
      <circle cx="${cx}" cy="${cy}" r="43" fill="none" stroke="#24272c" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="33" fill="#24272d"/>
      ${spokes}
      <circle cx="${cx}" cy="${cy}" r="33" fill="none" stroke="#9aa0a8" stroke-width="1.6"/>
      <circle cx="${cx}" cy="${cy}" r="10" fill="#8c929a"/>
      <circle cx="${cx}" cy="${cy}" r="4.5" fill="#2a2d33"/>
    </g>`;
  }

  /* Side view of a tall, short-nosed electric crossover, facing right. */
  A.carSide = function (paint, opts) {
    opts = opts || {};
    const id = ++uid;
    const hi = mix(paint, 0.38), mid = paint, lo = mix(paint, -0.42), edge = mix(paint, 0.6);
    const body = 'M70 224 C64 224 62 218 62 210 L62 176 C62 168 64 160 66 150 L70 112 C72 92 78 72 90 60 C96 54 104 52 116 51 L380 50 C398 50 410 54 420 62 L486 122 C494 128 520 134 556 140 C580 144 592 150 594 164 L596 190 C597 204 594 220 584 224 L529 224 A54 54 0 1 0 431 224 L201 224 A54 54 0 1 0 99 224 Z';
    const glass = 'M474 121 L415 66 C410 61 404 60 396 60 L124 61 C110 61 102 66 98 74 L89 106 C88 112 91 116 97 116 Z';
    const glow = opts.charging ? `<g class="charging-glow"><circle cx="80" cy="150" r="5" fill="#74aef6"/><circle cx="80" cy="150" r="14" fill="#74aef6" opacity=".25"/></g>` : '';
    return `<svg viewBox="0 0 640 280" role="img" aria-label="${opts.label || 'Your Windsor EV'}">
      <defs>
        <linearGradient id="bd${id}" x1="0" y1="50" x2="0" y2="224" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="${hi}"/><stop offset=".38" stop-color="${mid}"/><stop offset=".62" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/>
        </linearGradient>
        <linearGradient id="gl${id}" x1="0" y1="60" x2="0" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#3a4655"/><stop offset="1" stop-color="#0d1015"/>
        </linearGradient>
        <linearGradient id="rim${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e3e6ea"/><stop offset="1" stop-color="#8f959d"/>
        </linearGradient>
        <radialGradient id="sh${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <clipPath id="cl${id}"><path d="${body}"/></clipPath>
      </defs>
      <ellipse cx="328" cy="252" rx="300" ry="16" fill="url(#sh${id})"/>
      <circle cx="480" cy="206" r="53" fill="#0b0c0e"/><circle cx="150" cy="206" r="53" fill="#0b0c0e"/>
      <path d="${body}" fill="url(#bd${id})"/>
      <g clip-path="url(#cl${id})">
        <rect x="40" y="198" width="580" height="40" fill="#17191d" opacity=".92"/>
        <path d="M60 132 C200 126 420 126 600 150 L600 158 C420 136 200 136 60 142 Z" fill="${edge}" opacity=".28"/>
        <path d="M60 176 L600 186 L600 198 L60 198 Z" fill="#000" opacity=".16"/>
      </g>
      <path d="${glass}" fill="url(#gl${id})"/>
      <path d="M402 66 L446 110 L432 110 L392 68 Z" fill="#fff" opacity=".07"/>
      <path d="M300 61 L310 61 L311 118 L301 118 Z" fill="#090a0c"/>
      <path d="M168 61 L186 61 L192 117 L170 116 Z" fill="${mid}"/>
      <path d="M168 61 L186 61 L192 117 L170 116 Z" fill="#000" opacity=".18"/>
      <path d="M474 121 L418 68" stroke="#090a0c" stroke-width="7" stroke-linecap="round"/>
      <g fill="none" stroke="#000" stroke-opacity=".38" stroke-width="1.4">
        <path d="M466 124 L446 172 C442 182 438 190 432 198"/>
        <path d="M306 120 L304 198"/>
        <path d="M190 118 L198 156 C201 166 202 176 202 198"/>
      </g>
      <rect x="388" y="131" width="28" height="6" rx="3" fill="${mix(paint, 0.15)}" stroke="#000" stroke-opacity=".3"/>
      <rect x="250" y="131" width="28" height="6" rx="3" fill="${mix(paint, 0.15)}" stroke="#000" stroke-opacity=".3"/>
      <path d="M452 120 C450 109 461 104 474 106 L478 118 Z" fill="#101215"/>
      <path d="M566 144 C580 146 590 151 594 160" fill="none" stroke="#dff0ff" stroke-width="9" stroke-linecap="round" opacity=".22"/>
      <path d="M566 144 C580 146 590 151 594 160" fill="none" stroke="#eef7ff" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M578 174 L596 176 L596 186 L580 186 C576 186 575 176 578 174 Z" fill="#0f1114"/>
      <path d="M582 180 L594 180" stroke="#eef7ff" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M71 108 C68 118 66 126 65 134" fill="none" stroke="#e0313c" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M90 60 C104 52 116 51 130 51" fill="none" stroke="#101215" stroke-width="5" stroke-linecap="round"/>
      ${wheel(150, 206, id)}${wheel(480, 206, id)}
      ${glow}
    </svg>`;
  };

  /* Top-down view, front at the top. Right-hand drive: driver on the right. */
  A.carTop = function (paint, open) {
    open = open || {};
    const id = ++uid;
    const hi = mix(paint, 0.3), lo = mix(paint, -0.35);
    const o = (k, d) => open[k] ? `<path d="${d}" fill="none" stroke="#f5a03a" stroke-width="5" stroke-linecap="round"/>` : '';
    return `<svg viewBox="0 0 200 420" role="img" aria-label="Car seen from above">
      <defs>
        <linearGradient id="tb${id}" x1="0" x2="1"><stop offset="0" stop-color="${lo}"/><stop offset=".25" stop-color="${hi}"/><stop offset=".75" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
        <linearGradient id="tg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4757"/><stop offset="1" stop-color="#11151b"/></linearGradient>
      </defs>
      <ellipse cx="100" cy="214" rx="96" ry="200" fill="#000" opacity=".35"/>
      <rect x="4" y="128" width="20" height="12" rx="5" fill="#15181c"/><rect x="176" y="128" width="20" height="12" rx="5" fill="#15181c"/>
      <path d="M100 14 C142 14 170 22 176 50 L181 122 C183 200 183 300 179 378 C177 400 150 408 100 408 C50 408 23 400 21 378 C17 300 17 200 19 122 L24 50 C30 22 58 14 100 14 Z" fill="url(#tb${id})"/>
      <path d="M44 30 C70 22 130 22 156 30" stroke="#eef7ff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M48 398 C76 403 124 403 152 398" stroke="#e0313c" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M40 112 C70 102 130 102 160 112 L154 152 C120 146 80 146 46 152 Z" fill="url(#tg${id})"/>
      <rect x="48" y="158" width="104" height="168" rx="18" fill="url(#tg${id})"/>
      <path d="M58 172 L96 172 L60 300 Z" fill="#fff" opacity=".06"/>
      <path d="M48 336 C80 330 120 330 152 336 L148 366 C118 372 82 372 52 366 Z" fill="url(#tg${id})"/>
      <path d="M22 150 L28 150 L28 330 L22 330 Z M172 150 L178 150 L178 330 L172 330 Z" fill="#11151b"/>
      <path d="M19 236 H31 M169 236 H181" stroke="#000" stroke-opacity=".45" stroke-width="2"/>
      ${o('passenger', 'M20 152 L20 232')}${o('driver', 'M180 152 L180 232')}
      ${o('rearLeft', 'M20 240 L20 326')}${o('rearRight', 'M180 240 L180 326')}
      ${o('boot', 'M52 392 C84 398 116 398 148 392')}${o('bonnet', 'M42 98 C70 90 130 90 158 98')}
    </svg>`;
  };

  /* Icons not in the Lucide set. */
  A.icons = {
    tyre: '<path d="M7 4c-1.8 2.2-2.6 5-2.6 8s.8 5.8 2.6 8"/><path d="M17 4c1.8 2.2 2.6 5 2.6 8s-.8 5.8-2.6 8"/><path d="M7 20h10"/><path d="M9 18v2M11 18v2M13 18v2M15 18v2"/>',
    window: '<path d="M4 18V11.5L9.5 6H19a1 1 0 0 1 1 1v11Z" fill="currentColor" fill-opacity=".9"/>',
    headlight: '<path d="M13 5.5a6.5 6.5 0 0 1 0 13h-1.2v-13Z"/><path d="M3 8.5h5.5M3 11h6M3 13.5h6M3 16h5.5"/>',
    steering: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M3.4 10.6C6 10 8.5 10.8 10 12M20.6 10.6C18 10 15.5 10.8 14 12M12 14.2V21"/>',
    defrost: '<path d="M3 8c5-3.2 13-3.2 18 0l-2.4 8.5c-4.4-1.2-8.8-1.2-13.2 0Z"/><path d="M9 10.4c-.8.9.8 1.8 0 2.7M12 10.2c-.8.9.8 1.8 0 2.7M15 10.4c-.8.9.8 1.8 0 2.7"/>',
    door: '<path d="M6 3h11a1 1 0 0 1 1 1v17H6Z" fill="currentColor" fill-opacity=".9"/><circle cx="9" cy="12" r=".9" fill="var(--bg)" stroke="none"/>',
  };
})();
