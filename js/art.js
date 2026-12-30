/* Car artwork and custom icons, drawn for this app from the car's published dimensions. */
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

  /* 18-inch two-tone aero alloy: five pairs of silver spokes on a dark disc. */
  function wheel(cx, cy, id) {
    let spokes = '';
    for (let i = 0; i < 5; i++) for (const d of [-9.5, 9.5]) spokes += `<use href="#sp${id}" transform="rotate(${i * 72 + d + 18})"/>`;
    return `<g class="wheel" transform="translate(${cx} ${cy})"><g class="rot">
      <circle r="48.5" fill="#111215"/>
      <circle r="45.5" fill="none" stroke="#1d1f23" stroke-width="3"/>
      <circle r="33.5" fill="#23272d"/>
      <circle r="27" fill="#16191d"/>
      ${spokes}
      <circle r="33" fill="none" stroke="url(#rl${id})" stroke-width="2.4"/>
      <circle r="9.5" fill="#2b2f35"/><circle r="9.5" fill="none" stroke="#9ba2aa" stroke-width="1.2"/>
      <path d="M-3.2 -1.4h6.4M-3.2 1.4h6.4" stroke="#c9ced4" stroke-width="1.1"/>
    </g></g>`;
  }

  /* MG Windsor EV seen from the side, facing right. Drawn to its real proportions:
     4295 mm long, 1677 mm tall, 2700 mm wheelbase, 215/55 R18 tyres (1 px ≈ 7.2 mm). */
  A.carSide = function (paint, opts) {
    opts = opts || {};
    const id = ++uid;
    const hi = mix(paint, 0.42), up = mix(paint, 0.16), mid = paint, lo = mix(paint, -0.38), deep = mix(paint, -0.6);
    const body = 'M52 236 L74.4 236 A57 57 0 1 1 179.6 236 L451.4 236 A57 57 0 1 1 556.6 236 L598 236 C610 236 617 232 619 222 L622 198 C623 182 622 168 617 158 C614 151 609 147 602 144 C578 134 546 123 514 113 L421 43 C414 37 405 33 393 32 L108 31 C88 31 72 33 62 38 C57 41 54 44 53 48 C49 70 45 92 42 112 C39 134 37 162 37 192 C37 214 40 228 52 236 Z';
    const house = 'M514 113 L421 43 C414 37 405 33 393 32 L108 31 C88 31 72 33 62 38 C57 41 54 44 53 48 C50 66 47 86 45 104 L499 114 Z';
    const dlo = 'M497 113 L414 50 C410 46.5 405 45 398 45 L110 45 C96 45 88 49 84 56 L70 92 C68 99 71 104 78 104 Z';
    const cls = ['car', opts.cls, opts.charging && 'charging', opts.moving && 'moving'].filter(Boolean).join(' ');
    return `<svg class="${cls}" viewBox="0 0 640 280" role="img" aria-label="${opts.label || 'Your Windsor EV'}">
      <defs>
        <linearGradient id="bd${id}" x1="0" y1="31" x2="0" y2="238" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="${hi}"/><stop offset=".38" stop-color="${up}"/><stop offset=".47" stop-color="${hi}"/><stop offset=".53" stop-color="${mid}"/><stop offset=".8" stop-color="${lo}"/><stop offset="1" stop-color="${deep}"/>
        </linearGradient>
        <linearGradient id="sw${id}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".1"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="gl${id}" x1="0" y1="45" x2="0" y2="113" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#3c4958"/><stop offset=".55" stop-color="#1a212a"/><stop offset="1" stop-color="#0c0f13"/>
        </linearGradient>
        <linearGradient id="rf${id}" x1="0" y1="31" x2="0" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#4a5562"/><stop offset="1" stop-color="#101317"/>
        </linearGradient>
        <linearGradient id="rl${id}" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset="1" stop-color="#8b9199"/></linearGradient>
        <linearGradient id="sg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1f3f5"/><stop offset="1" stop-color="#9aa0a8"/></linearGradient>
        <path id="sp${id}" d="M-2.8 -9 L-5 -31.5 Q0 -33 5 -31.5 L2.8 -9 Z" fill="url(#sg${id})"/>
        <radialGradient id="sh${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset=".7" stop-color="#000" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <radialGradient id="cg${id}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#74aef6" stop-opacity=".55"/><stop offset="1" stop-color="#74aef6" stop-opacity="0"/></radialGradient>
        <clipPath id="cl${id}"><path d="${body}"/></clipPath>
      </defs>
      <ellipse class="glow" cx="330" cy="254" rx="290" ry="20" fill="url(#cg${id})"/>
      <ellipse cx="330" cy="258" rx="304" ry="11" fill="url(#sh${id})"/>
      <circle cx="127" cy="214" r="55" fill="#0a0b0d"/><circle cx="504" cy="214" r="55" fill="#0a0b0d"/>
      <path d="${body}" fill="url(#bd${id})"/>
      <g clip-path="url(#cl${id})">
        <rect x="0" y="0" width="640" height="280" fill="url(#sw${id})"/>
        <path d="M40 120 C200 124 400 128 610 150 L610 156 C400 136 200 132 40 128 Z" fill="#fff" opacity=".13"/>
        <rect x="150" y="226" width="330" height="14" fill="#15171b" opacity=".9"/>
        <path d="M596 236 C596 226 596 214 600 205 L630 205 L630 240 Z" fill="#111316"/>
        <path d="M30 214 L74 214 L72 240 L30 240 Z" fill="#14161a"/>
      </g>
      <path d="M74.4 236 A57 57 0 1 1 179.6 236" fill="none" stroke="#14161a" stroke-width="4.5"/>
      <path d="M451.4 236 A57 57 0 1 1 556.6 236" fill="none" stroke="#14161a" stroke-width="4.5"/>
      <path d="${house}" fill="#0e1013"/>
      <path d="M514 113 L421 43 C414 37 405 33 393 32 L108 31 C88 31 72 33 62 38" fill="none" stroke="url(#rf${id})" stroke-width="3" opacity=".9"/>
      <path d="${dlo}" fill="url(#gl${id})"/>
      <path d="M420 52 L470 92 L452 92 L404 52 Z M380 50 L400 50 L432 82 L418 82 Z" fill="#fff" opacity=".06"/>
      <path d="M478 112 L456 71" stroke="#0b0d10" stroke-width="3.2"/>
      <path d="M323 45 L332 45 L327 108 L318 108 Z" fill="#0b0d10"/>
      <path d="M168 45 L184 45 L194 104 L178 104 Z" fill="#0b0d10"/>
      <g fill="none" stroke="#000" stroke-opacity=".42" stroke-width="1.3">
        <path d="M488 116 L461 170 A63 63 0 0 0 443.6 232"/>
        <path d="M322 109 C321 150 321 200 322 232"/>
        <path d="M190 106 C192 150 192 200 189 232"/>
      </g>
      <path d="M446 213 C380 216.5 262 216.5 196 211" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.6" transform="translate(0 2)"/>
      <path d="M446 213 C380 216.5 262 216.5 196 211" fill="none" stroke="#d3d8dd" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="356" y="127" width="30" height="5.5" rx="2.75" fill="${mix(paint, -0.2)}" stroke="#000" stroke-opacity=".35"/>
      <rect x="212" y="125" width="28" height="5.5" rx="2.75" fill="${mix(paint, -0.2)}" stroke="#000" stroke-opacity=".35"/>
      <path d="M472 118 C466 107 472 99 487 99 C497 99 503 104 501 110 L497 116 Z" fill="${up}"/>
      <path d="M472 118 C470 112 472 108 478 106 L499 112 L497 116 Z" fill="#121418"/>
      <path d="M603 167 L620 169.5 C622.5 171 622.5 186 620 188 L605 187.5 C599 186 598 170 603 167 Z" fill="#0d0f12"/>
      <g class="lights">
        <path d="M588 139 C600 142 610 147 616 155" fill="none" stroke="#e6f4ff" stroke-width="9" stroke-linecap="round" opacity=".22"/>
        <path d="M588 139 C600 142 610 147 616 155" fill="none" stroke="#f4faff" stroke-width="3" stroke-linecap="round"/>
        <path d="M607 175.5 L618 177" stroke="#eaf6ff" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <path d="M601 233.5 C611 233 616 229.5 618 222" fill="none" stroke="#c9ced4" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M42 110 L66 113.5" stroke="#ff4d55" stroke-width="8" stroke-linecap="round" opacity=".22"/>
      <path d="M42 110 L66 113.5" stroke="#e2303b" stroke-width="3.6" stroke-linecap="round"/>
      ${wheel(127, 214, id)}${wheel(504, 214, id)}
    </svg>`;
  };

  /* Top-down view, front at the top. Right-hand drive: driver on the right. */
  /* The car from above, front at the top. The panoramic glass roof shows the cabin:
     dashboard with the steering wheel on the right (India), two front seats and the
     rear bench. Open doors, boot or bonnet are traced in orange. */
  A.carTop = function (paint, open) {
    open = open || {};
    const id = ++uid;
    const hi = mix(paint, 0.38), mid = mix(paint, 0.08), lo = mix(paint, -0.42);
    const o = (k, d) => open[k] ? `<path class="open" d="${d}" fill="none" stroke="#f5a03a" stroke-width="5" stroke-linecap="round"/>` : '';
    const seat = (x, y, w, h) => `<g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * 0.28}" fill="url(#ts${id})"/>
        <rect x="${x + w * 0.14}" y="${y + h * 0.2}" width="${w * 0.72}" height="${h * 0.58}" rx="${w * 0.2}" fill="#000" opacity=".1"/>
        <rect x="${x + w * 0.22}" y="${y - h * 0.2}" width="${w * 0.56}" height="${h * 0.26}" rx="${w * 0.13}" fill="url(#ts${id})"/>
      </g>`;
    return `<svg class="car-top" viewBox="0 0 200 420" role="img" aria-label="Car seen from above">
      <defs>
        <linearGradient id="tb${id}" x1="0" x2="1"><stop offset="0" stop-color="${lo}"/><stop offset=".16" stop-color="${mid}"/><stop offset=".42" stop-color="${hi}"/><stop offset=".58" stop-color="${hi}"/><stop offset=".84" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
        <linearGradient id="tn${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <linearGradient id="tg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#20303b" stop-opacity=".92"/><stop offset="1" stop-color="#0b1117" stop-opacity=".96"/></linearGradient>
        <linearGradient id="tr${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fd8ff" stop-opacity=".2"/><stop offset=".5" stop-color="#9fd8ff" stop-opacity=".04"/><stop offset="1" stop-color="#9fd8ff" stop-opacity=".12"/></linearGradient>
        <linearGradient id="ts${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcc3aa"/><stop offset="1" stop-color="#a1856f"/></linearGradient>
        <radialGradient id="tsh${id}" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="100" cy="212" rx="104" ry="214" fill="url(#tsh${id})"/>
      <!-- wheels -->
      <rect x="11" y="66" width="18" height="58" rx="7" fill="#0b0d10"/><rect x="171" y="66" width="18" height="58" rx="7" fill="#0b0d10"/>
      <rect x="11" y="300" width="18" height="58" rx="7" fill="#0b0d10"/><rect x="171" y="300" width="18" height="58" rx="7" fill="#0b0d10"/>
      <!-- mirrors -->
      <path d="M24 128 C14 126 6 130 5 137 C5 143 12 145 24 143 Z M176 128 C186 126 194 130 195 137 C195 143 188 145 176 143 Z" fill="${lo}"/>
      <!-- body -->
      <path d="M100 8 C146 8 170 16 177 40 C182 62 184 96 185 140 C186 220 186 300 183 372 C182 400 160 412 100 412 C40 412 18 400 17 372 C14 300 14 220 15 140 C16 96 18 62 23 40 C30 16 54 8 100 8 Z" fill="url(#tb${id})"/>
      <path d="M100 8 C146 8 170 16 177 40 C179 50 180 60 181 70 C150 60 50 60 19 70 C20 60 21 50 23 40 C30 16 54 8 100 8 Z" fill="url(#tn${id})"/>
      <!-- front light bar -->
      <path d="M34 22 C70 13 130 13 166 22" stroke="#e9fbff" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path d="M34 22 C70 13 130 13 166 22" stroke="#9ff3ea" stroke-width="7" stroke-opacity=".25" fill="none" stroke-linecap="round"/>
      <!-- windscreen -->
      <path d="M34 98 C64 82 136 82 166 98 L160 132 C122 124 78 124 40 132 Z" fill="url(#tg${id})"/>
      <!-- cabin under the glass roof -->
      <path d="M38 132 C76 125 124 125 162 132 L163 340 C124 334 76 334 37 340 Z" fill="#171a1f"/>
      <path d="M42 134 C78 128 122 128 158 134 L158 150 C122 145 78 145 42 150 Z" fill="#2a2e35"/>
      <circle cx="128" cy="150" r="11" fill="none" stroke="#3b414a" stroke-width="3.5"/><circle cx="128" cy="150" r="3" fill="#3b414a"/>
      <rect x="92" y="148" width="16" height="64" rx="5" fill="#23272d"/>
      ${seat(48, 170, 42, 50)}${seat(110, 170, 42, 50)}
      <rect x="44" y="262" width="112" height="52" rx="13" fill="url(#ts${id})"/>
      <path d="M81 266 V310 M119 266 V310" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
      <rect x="52" y="252" width="22" height="12" rx="5" fill="url(#ts${id})"/><rect x="89" y="252" width="22" height="12" rx="5" fill="url(#ts${id})"/><rect x="126" y="252" width="22" height="12" rx="5" fill="url(#ts${id})"/>
      <!-- tinted glass over the cabin, with a reflection -->
      <path d="M38 132 C76 125 124 125 162 132 L163 340 C124 334 76 334 37 340 Z" fill="#0c1620" opacity=".2"/>
      <path d="M38 132 C76 125 124 125 162 132 L163 340 C124 334 76 334 37 340 Z" fill="url(#tr${id})"/>
      <path d="M52 140 L84 136 L56 250 Z" fill="#fff" opacity=".06"/>
      <!-- pillars and roof edges -->
      <path d="M37 132 C36 200 36 280 37 340 M163 132 C164 200 164 280 163 340" stroke="${lo}" stroke-width="5" fill="none"/>
      <!-- rear window -->
      <path d="M40 346 C78 340 122 340 160 346 L154 374 C120 380 80 380 46 374 Z" fill="url(#tg${id})"/>
      <!-- door seams -->
      <path d="M17 236 H35 M165 236 H183 M16 150 H34 M166 150 H184 M16 330 H34 M166 330 H184" stroke="#000" stroke-opacity=".32" stroke-width="1.6"/>
      <!-- tail light bar -->
      <path d="M40 401 C78 408 122 408 160 401" stroke="#ff3b47" stroke-width="3.6" fill="none" stroke-linecap="round"/>
      ${o('passenger', 'M16 152 L16 234')}${o('driver', 'M184 152 L184 234')}
      ${o('rearLeft', 'M16 238 L16 328')}${o('rearRight', 'M184 238 L184 328')}
      ${o('boot', 'M44 388 C80 396 120 396 156 388')}${o('bonnet', 'M34 76 C64 66 136 66 166 76')}
    </svg>`;
  };

  /* The open doors, boot or bonnet alone, in the top view's frame (200 x 420, front at
     the top), to lay over the owner's own top-view photo. */
  A.carTopOpen = function (open) {
    open = open || {};
    const o = (k, d) => open[k] ? `<path d="${d}" fill="none" stroke="#f5a03a" stroke-width="5" stroke-linecap="round"/>` : '';
    return `<svg class="top-open" viewBox="0 0 200 420" preserveAspectRatio="none" aria-hidden="true">
      ${o('passenger', 'M10 152 L10 234')}${o('driver', 'M190 152 L190 234')}${o('rearLeft', 'M10 238 L10 328')}${o('rearRight', 'M190 238 L190 328')}
      ${o('boot', 'M44 404 C80 412 120 412 156 404')}${o('bonnet', 'M34 72 C64 62 136 62 166 72')}</svg>`;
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
