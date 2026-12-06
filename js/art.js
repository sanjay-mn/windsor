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
  A.carTop = function (paint, open) {
    open = open || {};
    const id = ++uid;
    const hi = mix(paint, 0.34), lo = mix(paint, -0.36);
    const o = (k, d) => open[k] ? `<path class="open" d="${d}" fill="none" stroke="#f5a03a" stroke-width="5" stroke-linecap="round"/>` : '';
    return `<svg class="car-top" viewBox="0 0 200 420" role="img" aria-label="Car seen from above">
      <defs>
        <linearGradient id="tb${id}" x1="0" x2="1"><stop offset="0" stop-color="${lo}"/><stop offset=".22" stop-color="${hi}"/><stop offset=".78" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
        <linearGradient id="tg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d4a5a"/><stop offset="1" stop-color="#0f1318"/></linearGradient>
      </defs>
      <ellipse cx="100" cy="214" rx="98" ry="204" fill="#000" opacity=".35"/>
      <path d="M2 110 C2 104 8 102 22 104 L24 118 C12 120 4 118 2 110 Z M198 110 C198 104 192 102 178 104 L176 118 C188 120 196 118 198 110 Z" fill="#14171b"/>
      <path d="M100 10 C142 10 168 18 175 42 L181 116 C183 200 183 300 180 380 C178 402 152 410 100 410 C48 410 22 402 20 380 C17 300 17 200 19 116 L25 42 C32 18 58 10 100 10 Z" fill="url(#tb${id})"/>
      <path d="M36 24 C72 15 128 15 164 24" stroke="#f1f8ff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M56 40 C80 36 120 36 144 40 M60 60 C84 57 116 57 140 60" stroke="#fff" stroke-opacity=".12" stroke-width="1.5" fill="none"/>
      <path d="M36 102 C68 90 132 90 164 102 L158 150 C122 143 78 143 42 150 Z" fill="url(#tg${id})"/>
      <path d="M40 150 C78 144 122 144 160 150 L160 346 C122 340 78 340 40 346 Z" fill="#0f1216"/>
      <rect x="48" y="158" width="104" height="176" rx="16" fill="url(#tg${id})"/>
      <path d="M60 170 L100 170 L62 300 Z" fill="#fff" opacity=".07"/>
      <path d="M46 350 C80 343 120 343 154 350 L150 374 C118 380 82 380 50 374 Z" fill="url(#tg${id})"/>
      <path d="M22 150 L28 150 L28 334 L22 334 Z M172 150 L178 150 L178 334 L172 334 Z" fill="#0f1216"/>
      <path d="M19 238 H31 M169 238 H181" stroke="#000" stroke-opacity=".45" stroke-width="2"/>
      <path d="M44 402 C80 408 120 408 156 402" stroke="#e2303b" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      ${o('passenger', 'M19 152 L19 234')}${o('driver', 'M181 152 L181 234')}
      ${o('rearLeft', 'M19 242 L19 330')}${o('rearRight', 'M181 242 L181 330')}
      ${o('boot', 'M50 394 C84 400 116 400 150 394')}${o('bonnet', 'M40 88 C70 80 130 80 160 88')}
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
