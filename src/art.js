// Every picture in the game, drawn as SVG in code (original art, no image files to load).
// CM.ART[key] = { w, h, svg, ox, oy }: ox, oy = the point the picture hangs from / turns around.
// Characters are drawn as separate parts (head, body, arms, legs...) and animated in rig.js.
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const ART = {};
  let defs = [], n = 0;
  const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  /** Mixes colour a towards b by t (0..1). */
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dark = (c, t = 0.25) => mix(c, '#4a1f3d', t), lite = (c, t = 0.35) => mix(c, '#fffbe8', t);
  const stops = (cs) => cs.map((c, i) => `<stop offset="${i / (cs.length - 1)}" stop-color="${c}"/>`).join('');
  /** Vertical / horizontal gradient and a ball-like radial one (light from the top left). */
  const V = (...cs) => { defs.push(`<linearGradient id="g${++n}" x1="0" y1="0" x2="0" y2="1">${stops(cs)}</linearGradient>`); return `url(#g${n})`; };
  const H = (...cs) => { defs.push(`<linearGradient id="g${++n}" x1="0" y1="0" x2="1" y2="0">${stops(cs)}</linearGradient>`); return `url(#g${n})`; };
  const R = (...cs) => { defs.push(`<radialGradient id="g${++n}" cx=".36" cy=".28" r=".82">${stops(cs)}</radialGradient>`); return `url(#g${n})`; };
  const soft = (c, o = 1) => { defs.push(`<radialGradient id="g${++n}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`); return `url(#g${n})`; };
  const clip = (d) => { defs.push(`<clipPath id="g${++n}"><path d="${d}"/></clipPath>`); return `clip-path="url(#g${n})"`; };
  const add = (key, w, h, body, ox = w / 2, oy = h) => {
    ART[key] = { w, h, ox, oy, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs.join('')}</defs>${body}</svg>` };
    defs = [];
  };
  const st = (c, w = 2.6) => `stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const el = (x, y, rx, ry, f, s = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${s}/>`;
  const rr = (x, y, w, h, r, f, s = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${s}/>`;
  const pa = (d, f = 'none', s = '') => `<path d="${d}" fill="${f}" ${s}/>`;
  const ln = (d, c, w = 2.6, o = 1) => `<path d="${d}" fill="none" ${st(c, w)} opacity="${o}"/>`;

  // ================================================================ characters
  const WHO = CM.WHO = {
    owner: { fur: '#fff1dc', line: '#8a4f3d', inner: '#ff9fb2', iris: '#2f9c8c', ears: 'cat', patch: '#f5a14e', shirt: '#ffffff', cloth: '#22b09c', tail: 'chain', top: 128 },
    helper: { fur: '#cdd3e2', line: '#565d7c', inner: '#ffb1c0', iris: '#d08a1e', ears: 'cat', shirt: '#ffffff', cloth: '#f0843c', tail: 'chain', cap: '#3fb55e', pace: 9.5, top: 140 },
    cashier: { fur: '#c79a7b', line: '#664334', inner: '#ffb7b0', iris: '#4a78c9', ears: 'cat', shirt: '#ffffff', cloth: '#8463d8', tail: 'chain', cap: '#8463d8', pace: 9.5, top: 140 },
    farmer: { fur: '#f5b06a', line: '#7d4526', inner: '#ffc2b0', iris: '#3f9a52', ears: 'cat', shirt: '#ffffff', cloth: '#3f7fd0', tail: 'chain', cap: '#3f7fd0', pace: 9.5, top: 140 },
    milker: { fur: '#7d7688', line: '#39324a', inner: '#ffb1c0', iris: '#e0a020', ears: 'cat', shirt: '#ffffff', cloth: '#e8505b', tail: 'chain', cap: '#e8505b', pace: 9.5, top: 140 },
    icer: { fur: '#fff3f5', line: '#8a5568', inner: '#ffb1c0', iris: '#4a9ad0', ears: 'cat', shirt: '#ffffff', cloth: '#f2719f', tail: 'chain', cap: '#f2719f', pace: 9.5, top: 140 },
    naughty: { fur: '#6a6280', line: '#2b2438', inner: '#ffb1c0', iris: '#e8b400', ears: 'cat', mask: '#241d31', bandit: true, shirt: '#ffffff', cloth: '#2f2840', tail: 'chain', pace: 13, top: 124 },
    bunny: { fur: '#f1e9fb', line: '#7b6596', inner: '#ffb1c8', iris: '#8a5bd0', ears: 'bunny', shirt: '#a883f0', stripe: '#d9c7ff', tail: 'puff', top: 158 },
    bear: { fur: '#c98a56', line: '#6d3f2a', inner: '#f0bf90', iris: '#6b3a22', ears: 'round', muzzle: '#f6dab6', shirt: '#ffcf4d', stripe: '#fff1b5', tail: 'puff', top: 132 },
    fox: { fur: '#ff8d47', line: '#8b3d25', inner: '#5b3038', iris: '#3e7a3a', ears: 'cat', muzzle: '#fff4e4', cheeks: '#fff4e4', shirt: '#4a86ee', stripe: '#bcd6ff', tail: 'fox', top: 136 },
    panda: { fur: '#fffdf9', line: '#4a4257', limb: '#56506a', inner: '#56506a', iris: '#2c2638', ears: 'round', mask: '#56506a', shirt: '#ff7d9d', stripe: '#ffd3de', tail: 'puff', top: 132 },
    puppy: { fur: '#f8dcab', line: '#855a37', inner: '#a96d42', iris: '#5a3a22', ears: 'floppy', muzzle: '#fffaf0', shirt: '#5fc765', stripe: '#d3f6c9', tail: 'dog', top: 124 },
  };

  const HEAD = 'M21 82 C18 58 38 45 65 45 C92 45 112 58 109 82 C110 104 92 120 65 120 C38 120 20 104 21 82 Z';
  function head(o, view, mood) {
    const back = view === 'back', side = view === 'side', L = st(o.line, 2.8), fx = side ? 11 : 0;
    const fur = R(lite(o.fur, 0.5), o.fur, dark(o.fur, 0.13));
    let s = '';
    if (o.ears === 'cat') {
      s += pa('M27 70 C21 48 22 28 28 21 C33 18 50 32 58 47 Z', fur, L) + pa('M103 70 C109 48 108 28 102 21 C97 18 80 32 72 47 Z', o.patch && !back ? R(lite(o.patch), o.patch) : fur, L);
      if (!back) s += pa('M33 56 C29 44 30 35 32 31 C38 33 45 41 49 48 Z', V(dark(o.inner, 0.12), o.inner)) + pa('M97 56 C101 44 100 35 98 31 C92 33 85 41 81 48 Z', V(dark(o.inner, 0.12), o.inner))
        + ln('M36 54 L37 44 M42 51 L41 44 M94 54 L93 44 M88 51 L89 44', lite(o.fur, 0.7), 3);
    } else if (o.ears === 'bunny') {
      for (const m of [1, -1]) s += `<g transform="translate(65 0) scale(${m} 1) rotate(9 18 50)">` + pa('M8 54 C2 30 6 4 18 4 C30 4 34 30 28 54 Z', fur, L) + (back ? '' : pa('M13 50 C9 32 12 13 18 13 C24 13 27 32 23 50 Z', V(dark(o.inner, 0.1), o.inner))) + '</g>';
    } else if (o.ears === 'round') {
      for (const x of [34, 96]) s += el(x, 50, 14, 14, o.mask ? R(lite(o.mask, 0.2), o.mask) : fur, L) + (back || o.mask ? '' : el(x, 51, 7.5, 7.5, o.inner));
    }
    s += pa(HEAD, fur, L);
    s += `<g ${clip(HEAD)}>`;
    s += el(65, 128, 52, 20, dark(o.fur, 0.35), 'opacity=".22"') + el(50, 58, 34, 17, soft('#ffffff', 0.5));   // chin shadow, shine
    if (o.patch) s += back ? pa('M65 40 C96 40 116 56 112 78 C98 84 74 74 65 40 Z', o.patch) + pa('M20 92 C34 84 46 92 44 124 L16 124 Z', '#6b4a45') : pa('M70 40 C98 40 116 58 111 84 C100 84 78 74 70 40 Z', V(lite(o.patch, 0.2), o.patch));
    if (o.patch && !back) s += ln('M59 48 V56 M65 47 V58 M53 49 V55', '#e9c49a', 3.4);
    if (o.cheeks && !back) s += pa(`M12 86 C30 74 50 78 ${65 + fx} 94 C80 78 100 74 118 86 L112 126 H18 Z`, o.cheeks);
    s += '</g>';
    if (o.ears === 'floppy') for (const m of [1, -1]) s += `<g transform="translate(65 0) scale(${m} 1)">` + pa('M24 49 C44 43 54 62 50 86 C48 98 37 98 34 84 C32 70 30 62 24 49 Z', R(lite(o.inner, 0.25), o.inner, dark(o.inner, 0.2)), L) + '</g>';
    if (back) return s + (o === WHO.owner ? bow(o) : o.cap ? cap(o.cap, true) : '');
    // face
    if (o.bandit) s += `<g ${clip(HEAD)}>` + pa('M10 76 C34 66 50 78 65 78 C80 78 96 66 120 76 L120 96 C98 104 80 100 65 95 C50 100 32 104 10 96 Z', o.mask) + '</g>' + ln(`M${38 + fx} 70 L${54 + fx} 76 M${92 + fx} 70 L${76 + fx} 76`, '#2b2438', 4);
    if (o.muzzle) s += el(65 + fx, 100, 16, 11.5, R('#ffffff', o.muzzle));
    const ex = side ? [54, 87] : [46, 84], sc = side ? [1, 0.84] : [1, 1];
    ex.forEach((x, i) => {
      const m = i ? 1 : -1;
      if (o.mask) s += `<ellipse cx="${x}" cy="87" rx="${13.5 * sc[i]}" ry="14.5" fill="${o.mask}" transform="rotate(${-22 * m} ${x} 87)"/>`;
      const ink = o.mask ? '#fff' : '#4a2a35';
      if (mood === 'blink') s += ln(`M${x - 7} 86 Q${x} 91 ${x + 7} 86`, ink, 3);
      else if (mood === 'happy') s += ln(`M${x - 7} 89 Q${x} 78 ${x + 7} 89`, ink, 3.6);
      else {
        s += `<g transform="translate(${x} 86) scale(${sc[i]} 1)">` + (o.mask ? el(0, 0, 9, 10.5, '#fff') : '') + el(0, 0, o.mask ? 7.4 : 8, o.mask ? 9 : 10.5, '#35202b') + el(0, 4, 5.8, 5.6, o.iris) + el(0, 0.5, 4, 5, '#231219') + el(2.6, -4.4, 3.1, 3.4, '#fff') + el(-2.8, 4.4, 1.7, 1.7, '#fff', 'opacity=".85"') + '</g>';
        if (o === WHO.owner) s += ln(`M${x + 6 * m} 78 L${x + 11 * m} 74 M${x + 8 * m} 82 L${x + 12.5 * m} 80`, '#4a2a35', 2.3);
      }
    });
    s += el(35 + fx * 0.7, 99, 10, 6.5, soft('#ff6f8d', 0.75)) + el(95 + fx * 0.5, 99, 10, 6.5, soft('#ff6f8d', 0.75));
    const X = 65 + fx;
    s += pa(`M${X - 4.5} 94 Q${X} 91.5 ${X + 4.5} 94 Q${X + 3} 99 ${X} 99.5 Q${X - 3} 99 ${X - 4.5} 94 Z`, V('#ff8aa0', '#e4506f'));
    if (mood === 'happy') s += pa(`M${X - 8} 102 Q${X} 105 ${X + 8} 102 Q${X + 6} 113 ${X} 113 Q${X - 6} 113 ${X - 8} 102 Z`, '#a63a52', st(o.line, 2)) + el(X, 110.5, 4, 2.3, '#ff8fa3');
    else s += ln(`M${X} 99.500 V101.500 M${X - 7} 102 Q${X - 4} 106.500 ${X} 102 Q${X + 4} 106.500 ${X + 7} 102`, '#7a3b45', 2.2);
    if (o === WHO.owner) s += ln('M27 94 L10 91 M27 100 L11 103 M103 94 L120 91 M103 100 L119 103', '#b98a70', 1.8) + bow(o);
    if (o.cap) s += ln('M27 94 L10 91 M27 100 L11 103 M103 94 L120 91 M103 100 L119 103', '#8d93ab', 1.8) + cap(o.cap, false, side ? 7 : 0);
    return s;
  }
  /** Work cap between the ears, with a paw badge and a visor in front. */
  const cap = (c, back, x = 0) => pa('M39 53 C38 31 50 24 65 24 C80 24 92 31 91 53 C76 46 54 46 39 53 Z', R(lite(c, 0.5), c, dark(c, 0.2)), st(dark(c, 0.55), 2.6)) + el(65, 24, 4, 3, lite(c, 0.3), st(dark(c, 0.55), 1.8))
    + (back ? pa('M54 49 Q65 38 76 49', dark(c, 0.35), st(dark(c, 0.55), 2)) : ln('M52 47 C52 37 56 29 63 26 M78 47 C78 37 74 29 67 26', dark(c, 0.3), 1.6, 0.7) + `<g transform="translate(${x} 0)">` + pa('M36 54 C46 43 84 43 94 54 C96 62 82 58 65 58 C48 58 34 62 36 54 Z', V(lite(c, 0.25), dark(c, 0.12)), st(dark(c, 0.55), 2.6)) + '</g>');
  const bow = () => pa('M37 48 C24 34 13 38 14 50 C15 62 27 62 37 52 Z', R('#ff9db0', '#ff4d6d', '#cf2f55'), st('#8f2445', 2.4)) + pa('M37 48 C44 32 58 32 58 44 C58 56 47 58 37 52 Z', R('#ff9db0', '#ff4d6d', '#cf2f55'), st('#8f2445', 2.4)) + el(37, 50, 5.6, 6, R('#ffc0cc', '#ff5d7a'), st('#8f2445', 2.2));

  const BODY = 'M21 10 C13 26 8 44 12 53 C18 62 52 62 58 53 C62 44 57 26 49 10 C42 5 28 5 21 10 Z';
  function body(o, view) {
    const L = st(o.line), c = o.shirt, own = !!o.cloth;
    let s = pa(BODY, R(lite(o.fur, 0.4), o.fur, dark(o.fur, 0.12)), L) + `<g ${clip(BODY)}>`;
    if (o.bandit) {   // a striped burglar shirt
      s += rr(0, 0, 70, 70, 0, V('#ffffff', '#e4e1ee')); for (const y of [9, 23, 37, 51]) s += rr(0, y, 70, 7, 0, o.cloth);
    } else if (own) {
      s += rr(0, 0, 70, 34, 0, V('#ffffff', '#e6eef2')) + pa('M6 30 H64 V70 H6 Z', V(lite(o.cloth, 0.2), o.cloth, dark(o.cloth, 0.2)));
      if (view === 'back') s += ln('M22 4 L42 32 M48 4 L28 32', o.cloth, 6) + pa('M35 32 C22 24 18 36 34 35 C50 36 48 24 35 32 Z', lite(o.cloth, 0.5), st(dark(o.cloth, 0.45), 1.8)) + ln('M33 35 L28 48 M37 35 L42 48', lite(o.cloth, 0.5), 4);
      else { const x = view === 'side' ? 5 : 0; s += ln('M22 4 L25 26 M48 4 L45 26', o.cloth, 6) + rr(20 + x, 19, 30, 30, 7, V(lite(o.cloth, 0.3), o.cloth)) + rr(25 + x, 34, 20, 15, 5, lite(o.cloth, 0.55)) + `<path d="M${35 + x} 46 c-7 -5 -6 -10 -3 -10 c2 0 3 1.500 3 2.500 c0 -1 1 -2.500 3 -2.500 c3 0 4 5 -3 10z" fill="#ff4d6d"/>`; }
      s += ln('M10 53 q4 5 8.500 0 q4 5 8.500 0 q4 5 8.500 0 q4 5 8.500 0 q4 5 8.500 0 q4 5 8.500 0', '#ffffff', 2.6, 0.9);
    } else s += rr(0, 0, 70, 52, 0, V(lite(c, 0.2), c, dark(c, 0.16))) + rr(0, 26, 70, 7, 0, o.stripe) + rr(0, 39, 70, 7, 0, o.stripe) + (view === 'back' ? '' : pa('M24 4 Q35 17 46 4 Z', o.fur));
    s += el(60, 36, 12, 32, dark(c === '#ffffff' ? o.cloth : c, 0.6), 'opacity=".16"') + el(35, 6, 26, 9, '#4a1f3d', 'opacity=".2"') + '</g>' + pa(BODY, 'none', L);
    return s;
  }
  for (const k in WHO) {
    const o = WHO[k], L = st(o.line), limb = o.limb || o.fur, f = () => R(lite(limb, 0.35), limb, dark(limb, 0.14)), sleeve = () => V(lite(o.shirt, 0.15), dark(o.shirt, o.shirt === '#ffffff' ? 0.06 : 0.12));
    for (const v of ['front', 'side', 'back']) {
      for (const m of v === 'back' ? [''] : ['', '_blink', '_happy']) add(`${k}_head_${v}${m}`, 130, 130, head(o, v, m.slice(1)), 65, 114);
      add(`${k}_body_${v}`, 70, 66, body(o, v), 35, 58);
    }
    // arm hanging down, long arm holding something on the head (right side), straight arm for reaching
    add(`${k}_arm`, 24, 42, pa('M6 8 C5 20 4 26 5 32 C7 40 17 40 19 32 C20 26 19 20 18 8 Z', f(), L) + pa('M4.500 9 C5 1 19 1 19.500 9 L20 20 Q12 24 4 20 Z', sleeve(), L), 12, 8);
    add(`${k}_reach`, 24, 74, pa('M6 66 C5 40 5 22 5 14 C6 3 18 3 19 14 C19 22 19 40 18 66 Z', f(), L) + ln('M9.500 9 V13 M14.500 9 V13', o.line, 1.8, 0.7) + pa('M4 48 Q12 44 20 48 L19.500 66 C19 73 5 73 4.500 66 Z', sleeve(), L), 12, 64);
    if (o.cloth) add(`${k}_hold`, 56, 104, pa('M4 88 C24 80 34 54 29 22 C27 8 41 5 44 17 C52 54 40 90 13 100 Z', f(), L) + pa('M4 88 C14 85 21 77 25 68 L38 76 C33 89 24 96 13 100 C5 102 0 92 4 88 Z', sleeve(), L), 9, 94);
    add(`${k}_leg`, 26, 30, pa('M7 3 C6 12 5 16 4 21 C3 29 23 29 22 21 C21 16 20 12 19 3 Z', f(), L) + ln('M10 24 V26.500 M15.500 24 V26.500', o.line, 1.8, 0.6), 13, 5);
    add(`${k}_legside`, 32, 30, pa('M7 3 C6 12 5 16 5 21 C5 28 28 29 28 22 C28 17 21 16 19 13 V3 Z', f(), L) + ln('M22 23 V26 M17 24 V26.500', o.line, 1.8, 0.6), 13, 5);
    if (o.tail === 'puff') add(`${k}_tail`, 26, 26, el(13, 13, 10, 10, R('#ffffff', o.fur), L), 13, 13);
    if (o.tail === 'dog') add(`${k}_tail`, 34, 50, pa('M8 44 C2 28 6 8 20 5 C31 5 28 16 22 22 C18 30 19 38 18 45 Z', f(), L), 13, 44);
    if (o.tail === 'fox') add(`${k}_tail`, 52, 66, pa('M12 60 C-2 42 6 14 34 4 C48 18 52 46 26 62 C20 65 15 64 12 60 Z', f(), L) + pa('M34 4 C44 14 48 26 45 36 C38 30 34 34 30 26 C24 28 20 22 17 17 C22 10 28 6 34 4 Z', '#fff4e4', L), 18, 60);
  }
  // cat tail: a chain of balls (outline ball + fur ball), bent in rig.js
  for (const [k, line, fur, tip] of [['owner', WHO.owner.line, '#fbe6cb', '#f5a14e'], ['helper', WHO.helper.line, '#c3cadb', '#ffffff'], ['cashier', WHO.cashier.line, '#c0916f', '#fff1dc'], ['farmer', WHO.farmer.line, '#eda35a', '#fff1dc'], ['milker', WHO.milker.line, '#746d80', '#ffffff'], ['icer', WHO.icer.line, '#f7e4e8', '#f7a3b8'], ['naughty', WHO.naughty.line, '#625a78', '#ffffff']]) {
    add(k + '_tail_line', 24, 24, el(12, 12, 11, 11, line), 12, 12);
    add(k + '_tail_fur', 24, 24, el(12, 12, 11, 11, fur), 12, 12);
    add(k + '_tail_tip', 24, 24, el(12, 12, 11, 11, tip), 12, 12);
  }
  // tray on the owner's head, shopping basket for customers
  const wov = '#d79a55';
  add('tray', 96, 26, pa('M6 8 Q48 18 90 8 L82 20 Q48 27 14 20 Z', V(lite(wov, 0.3), wov, dark(wov, 0.2)), st('#7d4a2a')) + ln('M20 13 L24 21 M34 15 L36 23 M48 16 V24 M62 15 L60 23 M76 13 L72 21', '#a86a35', 2.2) + el(48, 8, 42, 5.5, V('#a86a35', '#c98a48'), st('#7d4a2a')), 48, 18);
  add('basket_back', 52, 46, ln('M8 24 C8 -2 44 -2 44 24', '#7d4a2a', 6.5) + ln('M8 24 C8 -2 44 -2 44 24', '#e3ab68', 2.6) + el(26, 25, 20, 5.5, '#8a552c', st('#7d4a2a')), 26, 6);
  add('basket_front', 52, 46, pa('M5 24 Q26 33 47 24 L41 41 Q26 46 11 41 Z', V(lite(wov, 0.25), wov, dark(wov, 0.2)), st('#7d4a2a')) + ln('M10 33 Q26 41 42 33 M17 28 L19 42 M26 30 V44 M35 28 L33 42', '#a86a35', 2), 26, 6);

  // ================================================================ apples
  // two round shoulders with a dip for the stem, narrower at the foot, one leaf
  const apple = (a, l, blush) => { const SHAPE = 'M20 12 C16 7.500 4 7.500 3 19.500 C2.500 28 9 37.500 14.500 37.500 C17 37.500 18 36.300 20 36.300 C22 36.300 23 37.500 25.500 37.500 C31 37.500 37.500 28 37 19.500 C36 7.500 24 7.500 20 12 Z';
    return pa(SHAPE, R(lite(a, 0.42), a, dark(a, 0.3)), st(l, 2.2)) + (blush ? `<g ${clip(SHAPE)}>` + el(30, 24, 13, 14, soft(blush, 0.85)) + '</g>' + pa(SHAPE, 'none', st(l, 2.2)) : '')
      + pa('M13.500 13.200 Q20 17.500 26.500 13.200 Q20 15 13.500 13.200 Z', dark(a, 0.4), 'opacity=".55"') + ln('M20 14 C19.600 9.500 20.500 6 23 2.800', '#5f3822', 3.4) + ln('M20 14 C19.600 9.500 20.500 6 23 2.800', '#99643c', 1.5)
      + pa('M21.500 8 C23 2.500 30 1 35 3.500 C32 9 26 10.500 21.500 8 Z', V('#93d95f', '#3f9a45'), st('#2f6b33', 1.6)) + `<ellipse cx="10" cy="18.500" rx="4.600" ry="2.900" fill="#fff" opacity=".8" transform="rotate(-55 10 18.500)"/>`; };
  add('apple', 40, 40, apple('#e3263a', '#7d1730'), 20, 20);
  add('apple_mid', 40, 40, apple('#e8d04f', '#8a5a24', '#f0603a'), 20, 20);
  add('apple_green', 40, 40, apple('#a9d653', '#54802b'), 20, 20);

  const potato = (c, l) => pa('M9 13 C15 5 27 5 33 12 C39 19 37 31 28 34 C20 37 8 35 4 27 C2 22 5 17 9 13 Z', R(lite(c, 0.5), c, dark(c, 0.3)), st(l, 2.2)) + el(14, 16, 5, 3, '#fff', 'opacity=".5" transform="rotate(-30 14 16)"') + ln('M22 13 q2.500 1.500 5 0 M13 25 q2.500 1.600 5 0 M27 24 q2 1.400 4 0', dark(c, 0.45), 1.7, 0.75) + [[20, 20], [31, 18], [23, 30], [9, 21]].map(([x, y]) => el(x, y, 0.9, 0.8, dark(c, 0.45))).join('');
  add('potato', 40, 40, potato('#dba55c', '#7d4f28'), 20, 20);
  const bottle = () => pa('M15 9 H25 V14 C25 17 31 18 31 24 V35 Q31 38 28 38 H12 Q9 38 9 35 V24 C9 18 15 17 15 14 Z', H('#ffffff', '#ffffff', '#dbe8f7'), st('#5d7aa3', 2.2)) + rr(13.5, 3, 13, 7, 2.5, V('#6fb2f5', '#3c80d6'), st('#2c5591', 2)) + rr(10.2, 24, 19.6, 8.5, 0, '#6fb2f5') + pa('M20 25.500 C22.500 28 23 29.500 20 31 C17 29.500 17.500 28 20 25.500 Z', '#fff') + ln('M13.500 21 V34', '#ffffff', 2.2, 0.8);
  add('milk', 40, 40, bottle(), 20, 20);
  const cone = () => pa('M11 20 L20 38.500 L29 20 Z', V('#f9cf8a', '#d9944a'), st('#8a5426', 2)) + ln('M15 21 L23 32 M20 21 L25.500 28 M25 21 L17 32 M20 21 L14.500 28', '#b8742f', 1.2, 0.8)
    + pa('M7.500 19 C5.500 9 12 3.500 20 3.500 C28 3.500 34.500 9 32.500 19 C31.500 23.500 28.500 20.500 26.500 23 C24.500 25.500 22.500 21.500 20 24 C17.500 26.500 16 21.500 13.500 23 C10.500 24.500 8.500 23 7.500 19 Z', R('#ffffff', '#ffe3e8', '#f7a3b8'), st('#a8405e', 2)) + el(13, 11, 4, 2.6, '#fff', 'opacity=".9" transform="rotate(-35 13 11)"')
    + pa('M22 7 C21 1.500 31 -0.500 32.500 6.500 C33 11 26 13.500 22 7 Z', R('#ff8a90', '#e3263a', '#b3182f'), st('#7d1730', 1.5)) + ln('M27.500 3.500 C27.500 1.500 28.500 1 30 0.800', '#3f9a45', 1.8) + [[17, 15], [24, 17], [12, 18]].map(([x, y]) => el(x, y, 1.3, 1, '#e3263a')).join('');
  add('icecream', 40, 40, cone(), 20, 20);
  add('dirt', 14, 12, el(7, 6, 5.6, 4.4, R('#a8734f', '#6a4230'), st('#4a2a1c', 1.4)), 7, 6);

  // ================================================================ plants
  /** Leafy crown: round clumps from dark (back) to light (top), covered with small leaves. */
  function crown(blobs, seed, pal, leaves, leafSize = 1) {
    const r = rnd(seed), [line, deep, mid, light, top] = pal;
    let s = blobs.map(([x, y, q]) => el(x, y, q + 2.8, q + 2.8, line)).join('') + blobs.map(([x, y, q]) => el(x, y, q, q, V(mid, deep))).join('');
    s += blobs.map(([x, y, q]) => el(x - q * 0.12, y - q * 0.2, q * 0.76, q * 0.7, V(light, mid), 'opacity=".9"')).join('') + blobs.map(([x, y, q]) => el(x - q * 0.24, y - q * 0.42, q * 0.42, q * 0.3, top, 'opacity=".55"')).join('');
    const y0 = Math.min(...blobs.map((b) => b[1] - b[2])), y1 = Math.max(...blobs.map((b) => b[1] + b[2]));
    for (let i = 0; i < leaves; i++) {
      const b = blobs[Math.floor(r() * blobs.length)], a = r() * 6.283, d = Math.sqrt(r()) * b[2] * 0.95, x = b[0] + Math.cos(a) * d, y = b[1] + Math.sin(a) * d, k = (y - y0) / (y1 - y0) + (r() - 0.5) * 0.35;
      const c = k < 0.25 ? top : k < 0.5 ? light : k < 0.78 ? mid : deep, z = (5.5 + r() * 3) * leafSize;
      s += `<path d="M0 0 Q${z * 0.6} ${-z * 0.75} ${z * 1.7} 0 Q${z * 0.6} ${z * 0.75} 0 0Z" fill="${c}" stroke="${k < 0.5 ? mid : line}" stroke-width=".8" stroke-opacity=".35" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(a * 57.3 * 0.35 + 60 * (r() - 0.5) + (x < 85 ? 160 : 20)).toFixed(0)})"/>`;
    }
    return s;
  }
  const GREEN = ['#1f5a35', '#2f8a45', '#48ad50', '#74cb5c', '#b5e67a'];
  const bark = (d) => pa(d, H('#b98052', '#94603c', '#6d432c'), st('#573222'));
  add('tree', 180, 200,
    bark('M80 190 C84 168 82 150 74 128 L104 128 C97 150 98 168 104 190 C98 194 86 194 80 190 Z') + ln('M88 184 C90 166 88 152 85 138 M96 180 C93 166 95 152 97 140', '#573222', 1.8, 0.5)
    + crown([[48, 104, 30], [90, 112, 32], [132, 104, 30], [36, 72, 26], [144, 72, 26], [66, 74, 34], [114, 74, 34], [62, 42, 25], [118, 42, 25], [90, 36, 29]], 7, GREEN, 120, 1.15)
    + [[64, 30], [128, 58], [30, 84], [104, 128], [148, 92]].map(([x, y]) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 3.6}" rx="2.700" ry="3.900" fill="#fff4f6" stroke="#f3a3ba" stroke-width=".8" transform="rotate(${a} ${x} ${y})"/>`).join('') + el(x, y, 1.8, 1.8, '#f09a2a')).join(''), 90, 190);
  // potato plant: low, leafy, with white-violet flowers (the potatoes lie in the soil in front)
  add('potato_plant', 170, 120, ln('M85 112 C84 90 60 76 44 66 M85 112 C86 88 84 60 86 42 M85 112 C88 90 112 78 128 66', '#3f8f42', 6)
    + crown([[38, 74, 23], [132, 74, 23], [64, 82, 23], [106, 82, 23], [58, 52, 23], [112, 52, 23], [85, 40, 25], [85, 66, 25]], 17, ['#2b5d2c', '#3f8a3a', '#5dab45', '#8cca58', '#c6ea84'], 84, 1.35)
    + [[52, 40], [88, 24], [122, 48], [84, 62], [34, 66]].map(([x, y]) => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x}" cy="${y - 4.6}" rx="3.200" ry="4.600" fill="#fbf4ff" stroke="#a98ad0" stroke-width="1" transform="rotate(${a} ${x} ${y})"/>`).join('') + el(x, y, 2.4, 2.4, '#ffc02e')).join(''), 85, 112);
  add('leaf', 16, 12, pa('M1 6 Q7 -1 15 6 Q7 13 1 6 Z', '#74cb5c', st('#2f8a45', 1.4)), 8, 6);
  const clods = (seed, k, x, y, w, h) => { const r = rnd(seed); let s = ''; for (let i = 0; i < k; i++) { const a = r() * 6.283, d = Math.sqrt(r()); s += el(x + Math.cos(a) * d * w, y + Math.sin(a) * d * h, 2 + r() * 3.4, 1.4 + r() * 1.8, r() > 0.5 ? '#5f3a2a' : '#b27c58'); } return s; };
  add('soil', 160, 90, el(80, 50, 76, 36, '#4a2a1c', 'opacity=".35"') + el(80, 47, 71, 34, V('#a06d4b', '#6a4230'), st('#54301f')) + el(80, 41, 60, 24, R('#a8734f', '#875539')) + ln('M34 44 Q80 24 126 44 M40 53 Q80 36 120 53 M54 61 Q80 50 106 61', '#6d432e', 3.4, 0.65) + clods(5, 34, 80, 44, 58, 24), 80, 82);
  // the long wooden bed a farm's plants stand in
  const logs = (y) => { let s = ''; for (let i = 0; i < 10; i++) s += rr(12 + i * 74.9, y, 73, 14, 7, V('#d9a565', '#9c6535'), st('#5f3822', 2.4)) + el(18 + i * 74.9, y + 7, 4, 5, '#f0cf9c', st('#5f3822', 1.4)); return s; };
  add('garden', 773, 200, el(386, 189, 380, 10, '#4a1f3d', 'opacity=".25"') + rr(14, 14, 745, 168, 16, V('#a3724f', '#8a5a3d')) + [44, 72, 100, 128, 156].map((y) => ln(`M30 ${y} H743`, '#7a4c33', 6, 0.5) + ln(`M30 ${y - 5} H743`, '#b98660', 3, 0.5)).join('') + clods(13, 140, 386, 98, 350, 74) + logs(6) + rr(8, 10, 14, 176, 7, H('#d9a565', '#9c6535'), st('#5f3822', 2.4)) + rr(751, 10, 14, 176, 7, H('#d9a565', '#9c6535'), st('#5f3822', 2.4)) + logs(174), 386.5, 200);
  // ================================================================ shop
  const plank = (x, y, w, h, seed) => { const r = rnd(seed); let s = rr(x, y, w, h, 3, V('#e9b87a', '#cc9354'), st('#7a4a2b', 2)); for (let i = 0; i < 3; i++) { const a = x + 6 + r() * w * 0.6; s += ln(`M${a.toFixed(1)} ${(y + 4 + r() * (h - 8)).toFixed(1)} h${(10 + r() * w * 0.25).toFixed(1)}`, '#a9713f', 1.3, 0.7); } return s; };
  const scallops = (x, y, w, k, top, h, a, b) => {   // striped awning with a shaded lower edge
    let s = ''; const q = w / k;
    for (let i = 0; i < k; i++) { const c = i % 2 ? b : a, x0 = x + i * q; s += pa(`M${x0} ${y} H${x0 + q} V${y + h} A${q / 2} ${q * 0.42} 0 0 1 ${x0} ${y + h} Z`, V(lite(c, 0.35), c, dark(c, 0.16)), st(top, 2.4)); }
    return s + `<rect x="${x}" y="${y}" width="${w}" height="7" fill="#fff" opacity=".35"/>`;
  };
  /** Market stall: a, b = awning colour and its outline, icon = picture on the sign. */
  const stall = (key, a, b, icon) => add(key, 260, 262,
    el(130, 250, 122, 9, '#4a1f3d', 'opacity=".22"')
    + rr(26, 60, 11, 120, 3, H('#d9a565', '#9c6535'), st('#6d4427')) + rr(223, 60, 11, 120, 3, H('#d9a565', '#9c6535'), st('#6d4427'))
    + pa('M34 134 H226 L245 212 H15 Z', V('#d49a5b', '#e9b87a'), st('#6d4427', 3)) + pa('M44 141 H216 L232 205 H28 Z', V('#5f3822', '#8a5532')) + ln('M39.500 163 H220.500 M34 184 H226', '#b87c48', 5) + ln('M39.500 160.500 H220.500 M34 181.500 H226', '#e0a868', 1.8)
    + plank(14, 208, 232, 21, 3) + plank(14, 229, 232, 20, 9)
    + scallops(18, 207, 224, 14, b, 11, a, '#fff6ea')
    + scallops(12, 30, 236, 8, b, 36, a, '#fff6ea') + pa('M22 12 H238 L248 32 H12 Z', V(lite(a, 0.4), dark(a, 0.06)), st(b)) + ln('M52 13 L45 31 M112 13 L109 31 M148 13 L151 31 M208 13 L215 31', '#fff6ea', 7, 0.85)
    + el(130, 34, 31, 29, R('#fffdf5', '#ffe9c6'), st('#7a4a2b', 3.2)) + `<g transform="translate(107 10) scale(1.150)">${icon}</g>`, 130, 250);
  stall('stand_apple', '#f0453f', '#8f2a3e', apple('#e3263a', '#7d1730'));
// the potato table: a low slanted tray with a sign board behind it
  add('stand_potato', 260, 262, el(130, 250, 124, 9, '#4a1f3d', 'opacity=".22"')
    + rr(38, 200, 16, 50, 4, H('#b06a3c', '#8a4c2a'), st('#5f3822')) + rr(206, 200, 16, 50, 4, H('#b06a3c', '#8a4c2a'), st('#5f3822'))
    + rr(74, 96, 10, 46, 3, H('#b06a3c', '#8a4c2a'), st('#5f3822', 2.2)) + rr(176, 96, 10, 46, 3, H('#b06a3c', '#8a4c2a'), st('#5f3822', 2.2))
    + pa('M66 50 Q130 36 196 50 L192 118 Q130 110 70 118 Z', V('#ffc65a', '#ee9a2c'), st('#7a4213', 3.2)) + pa('M75 58 Q130 46 187 58 L184 109 Q130 102 78 109 Z', 'none', 'stroke="#fff3d6" stroke-width="2.4" stroke-dasharray="7 6" opacity=".9"') + `<g transform="translate(103 53) scale(1.350)">${potato('#dba55c', '#7d4f28')}</g>`
    + pa('M30 128 H230 L252 216 H8 Z', V('#e09a5e', '#c67a42'), st('#5f3822', 3.4)) + pa('M43 138 H217 L235 206 H25 Z', V('#5a3524', '#80502f'), st('#5f3822', 2)) + ln('M37 162 H223 M31 184 H229', '#a8683c', 4)
    + rr(4, 208, 252, 24, 6, V('#eda768', '#bd713c'), st('#5f3822', 3)) + ln('M16 214 H244', '#ffd3a0', 2.4, 0.8) + ln('M60 224 h34 M150 222 h46', '#8a4c2a', 1.6, 0.7), 130, 250);
  // the milk bar: a cool blue counter with a milk sign on two posts
  add('stand_milk', 260, 262, el(130, 250, 124, 9, '#4a1f3d', 'opacity=".22"') + rr(82, 88, 9, 54, 3, H('#f4f9ff', '#a9bfd8'), st('#4d6480', 2.2)) + rr(169, 88, 9, 54, 3, H('#f4f9ff', '#a9bfd8'), st('#4d6480', 2.2))
    + rr(76, 30, 108, 74, 34, V('#8cc6ff', '#4a90e2'), st('#2c5591', 3.2)) + rr(83, 37, 94, 60, 28, 'none', 'stroke="#ffffff" stroke-width="2.6" opacity=".85"') + `<g transform="translate(104 41) scale(1.300)">${bottle()}</g>`
    + pa('M28 128 Q28 124 34 124 H226 Q232 124 233 128 L250 212 H10 Z', V('#ffffff', '#cfe2f5'), st('#4d6480', 3.4)) + pa('M43 137 H217 L234 205 H26 Z', V('#3f6d9e', '#79aad8'), st('#4d6480', 2)) + ln('M37 162 H223 M31 184 H229', '#d8ebfb', 4.500)
    + rr(8, 206, 244, 42, 12, V('#ffffff', '#cddff1'), st('#4d6480', 3)) + pa('M10 222 q15 -11 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V238 Q250 246 242 246 H18 Q10 246 10 238 Z', '#7db9f5') + ln('M20 212 H240', '#ffffff', 2.4), 130, 250);
  // the ice cream freezer: low, mint and pink, no sign on posts (it stands below other things)
  add('stand_icecream', 260, 150, el(130, 138, 124, 9, '#4a1f3d', 'opacity=".22"') + pa('M28 16 Q28 12 34 12 H226 Q232 12 233 16 L250 100 H10 Z', V('#ffffff', '#ffe0e8'), st('#8c3f5c', 3.4)) + pa('M43 25 H217 L234 93 H26 Z', V('#58a89c', '#9fe0d2'), st('#8c3f5c', 2)) + ln('M37 50 H223 M31 72 H229', '#e6fff8', 4.500)
    + rr(8, 94, 244, 42, 12, V('#d2f7ea', '#8fd8c4'), st('#3f7d6e', 3)) + Array.from({ length: 8 }, (_, i) => pa(`M${11 + i * 29.750} 97 h29.750 v11 a14.875 13 0 0 1 -29.750 0 Z`, i % 2 ? '#ffffff' : '#ff8fab', st('#8c3f5c', 1.8))).join('')
    + `<circle cx="130" cy="114" r="20" fill="#fffdf6" ${st('#8c3f5c', 2.6)}/><g transform="translate(114 97) scale(0.800)">${cone()}</g>`, 130, 138);
  // the machine: a glass jar for apples, one for milk, a window with the cone, a tray for what is ready
  {
    const L = st('#8c3f5c', 3), jar = (x) => rr(x + 4, 14, 62, 11, 5, V('#ffffff', '#c9d5e6'), L) + rr(x, 23, 70, 72, 13, 'rgba(236,248,255,.92)', L) + ln(`M${x + 9} 36 V80`, '#ffffff', 4, 0.9);
    add('machine', 270, 230, el(130, 220, 122, 9, '#4a1f3d', 'opacity=".22"') + jar(28) + jar(110) + pa('M184 170 H252 Q260 170 260 178 V190 H184 Z', V('#ffffff', '#d5dfec'), L) + rr(238, 188, 12, 30, 3, V('#dbe5f1', '#a9b9cd'), L)
      + rr(14, 92, 180, 124, 16, V('#ffc4d3', '#f589a5'), L) + rr(21, 99, 166, 14, 7, '#ffffff', 'opacity=".35"') + rr(28, 108, 152, 22, 8, '#5a3350', st('#8c3f5c', 2)) + rr(58, 138, 92, 70, 12, V('#fff6ea', '#ffe3cf'), L) + rr(92, 138, 24, 13, 4, V('#dbe5f1', '#93a6bd'), st('#5b6b80', 2))
      + `<g transform="translate(82 154) scale(1.100)">${cone()}</g>` + `<circle cx="38" cy="156" r="7" fill="#8fe39b" ${st('#3f7d6e', 2)}/><circle cx="38" cy="178" r="7" fill="#ffd45c" ${st('#8a5a12', 2)}/>` + rr(164, 148, 14, 40, 6, V('#ffffff', '#d5dfec'), st('#8c3f5c', 2)) + `<circle cx="171" cy="157" r="8" fill="#e8405f" ${st('#8f2445', 2)}/>` + rr(26, 212, 22, 8, 3, '#6b525b') + rr(160, 212, 22, 8, 3, '#6b525b'), 130, 220);
    add('wrench', 40, 40, pa('M27 4 C20 3 15 9 17 16 L5 28 C2 31 3 35 6 36.500 C8 38 11 37 13 35 L24.500 23.500 C32 25 38 19 36 12 L30 18 L23.500 16.500 L22 10 Z', V('#dbe5f1', '#8fa3bb'), st('#45566d', 2.6)) + `<circle cx="8.500" cy="32" r="1.800" fill="#45566d"/>`, 20, 20);
  }
  const paw = (x, y, k, c) => `<g fill="${c}" transform="translate(${x} ${y}) scale(${k})"><path d="M0 -2 C9 -2 14 7 11 12 C8 16 4 13 0 13 C-4 13 -8 16 -11 12 C-14 7 -9 -2 0 -2 Z"/><ellipse cx="-14" cy="-4" rx="4.500" ry="6" transform="rotate(-24 -14 -4)"/><ellipse cx="-5.500" cy="-11" rx="4.600" ry="6.400"/><ellipse cx="5.500" cy="-11" rx="4.600" ry="6.400"/><ellipse cx="14" cy="-4" rx="4.500" ry="6" transform="rotate(24 14 -4)"/></g>`;
  add('counter', 220, 172,
    el(110, 160, 104, 9, '#4a1f3d', 'opacity=".22"') + rr(16, 78, 188, 80, 9, V('#5cc3cf', '#2f8fa6'), st('#205a70', 3))
    + [16, 78.6, 141.2].map((x) => rr(x + 8, 96, 47, 52, 6, V('#7ad5dc', '#46a9ba'), st('#2a7a90', 2))).join('') + paw(110, 121, 1.25, '#fff7e6') + rr(16, 150, 188, 9, 3, '#24697e')
    + pa('M20 48 H200 L213 82 Q213 90 206 90 H14 Q7 90 7 82 Z', V('#fff6e4', '#f0d3a6'), st('#7a4a2b', 3)) + pa('M8 82 Q110 86 212 82 Q213 90 206 90 H14 Q7 90 8 82 Z', '#cf9f68') + pa('M30 54 H122 L125 77 H24 Z', V('#4c4a5c', '#6f6d84'), st('#383547')) + ln('M47 55 L42 76 M65 55 L62 76 M84 55 V76 M103 55 L105 76', '#5b596e', 2.4)
    + pa('M144 50 H198 L204 78 H140 Z', V('#ff9ab0', '#e0557a'), st('#8f2a4e', 2.8)) + pa('M148 18 H192 L195 50 H146 Z', V('#ffb7c6', '#ee6f90'), st('#8f2a4e', 2.8)) + rr(153, 24, 35, 16, 4, V('#1f5a50', '#2f8a72'), st('#5e2340', 2)) + `<text x="170" y="37" text-anchor="middle" font-family="monospace" font-weight="700" font-size="12" fill="#a8ffcf">$$$</text>`
    + [0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => rr(149 + c * 12 - r * 0.8 + c * r * 0.5, 55 + r * 7, 8, 4.6, 1.6, c === 3 ? '#8ff0b5' : '#fff')).join('')).join(''), 110, 160);
  // shop front
  const win = (x, k) => {
    let s = rr(x, 164, 156, 84, 8, '#fffaf0', st('#7a4a2b', 3)) + rr(x + 8, 172, 140, 68, 4, V('#ffe7b0', '#ffc986'));
    s += rr(x + 8, 200, 140, 5, 0, '#b87c48') + rr(x + 8, 232, 140, 8, 0, '#b87c48');
    for (let i = 0; i < 6; i++) s += k ? rr(x + 15 + i * 22, 182 + (i % 2) * 4, 13, 18 - (i % 2) * 4, 3, ['#ff7d7d', '#6cc7d8', '#ffd15c'][i % 3], st('#7a4a2b', 1.4)) + el(x + 22 + i * 22, 224, 8, 8, ['#f7a03a', '#8bcf55', '#f2574a'][i % 3], st('#7a4a2b', 1.4)) : rr(x + 14 + i * 22, 212, 15, 20, 4, ['#8bcf55', '#ffd15c', '#a883f0'][i % 3], st('#7a4a2b', 1.4)) + el(x + 22 + i * 22, 192, 8, 8, ['#f2574a', '#ffd15c', '#8bcf55'][i % 3], st('#7a4a2b', 1.4));
    return s + pa(`M${x + 14} 240 L${x + 52} 172 H${x + 78} L${x + 40} 240 Z M${x + 92} 240 L${x + 130} 172 H${x + 140} L${x + 102} 240 Z`, '#fff', 'opacity=".35"') + rr(x + 75, 172, 6, 68, 0, '#fffaf0', st('#c9a27a', 1)) + rr(x - 6, 246, 168, 9, 3, V('#fffaf0', '#e5cba6'), st('#7a4a2b', 2.2));
  };
    add('front', 1640, 420, '<g transform="translate(310 0)">' +
    rr(-310, 262, 1640, 20, 0, V('#c98a58', '#a5663d'), st('#7a4a2b', 2.4)) + rr(-310, 132, 1640, 44, 0, V('#6d3a3a', '#6d3a3a00'), 'opacity=".3"') + rr(-310, 283, 1640, 120, 0, V('#7a4a2b', '#7a4a2b00'), 'opacity=".28"') + win(-142, 0) + win(1006, 0) + win(50, 1) + win(242, 0) + win(622, 0) + win(814, 1)
    + rr(434, 158, 152, 122, 10, V('#f7ead6', '#e2c8a2'), st('#7a4a2b', 3)) + rr(446, 168, 62, 112, 6, V('#3bb3a4', '#23857d'), st('#1d5d5a', 2.4)) + rr(512, 168, 62, 112, 6, V('#3bb3a4', '#23857d'), st('#1d5d5a', 2.4)) + rr(454, 178, 46, 56, 6, V('#d6f7ff', '#9adbe8'), st('#1d5d5a', 2)) + rr(520, 178, 46, 56, 6, V('#d6f7ff', '#9adbe8'), st('#1d5d5a', 2)) + pa('M458 230 L480 180 H492 L470 230 Z M524 230 L546 180 H558 L536 230 Z', '#fff', 'opacity=".5"') + el(503, 252, 3.6, 3.6, '#ffd15c', st('#7a4a2b', 1.6)) + el(517, 252, 3.6, 3.6, '#ffd15c', st('#7a4a2b', 1.6))
    + ln('M477 196 L491 188 L505 196', '#7a4a2b', 1.6) + rr(466, 196, 50, 20, 5, V('#ff6f86', '#e23d5e'), st('#8f2445', 2)) + '<text x="491" y="211" text-anchor="middle" font-family="CatFont, sans-serif" font-weight="600" font-size="14" fill="#fff">OPEN</text>'
    + scallops(-318, 92, 1656, 36, '#8f2a3e', 40, '#ff5f6d', '#fff6ea') + pa('M-320 70 H1340 V94 H-320 Z', V('#ff9a94', '#ee4b5d'), st('#8f2a3e', 3))
    + pa('M398 44 C392 20 396 4 402 2 C410 2 432 18 442 32 Z', R('#fffaf0', '#fff1dc'), st('#8a4f3d', 3.4)) + pa('M622 44 C628 20 624 4 618 2 C610 2 588 18 578 32 Z', R('#ffc27a', '#f5a14e'), st('#8a4f3d', 3.4)) + pa('M405 32 C403 20 404 13 406 11 C412 14 420 21 425 28 Z M615 32 C617 20 616 13 614 11 C608 14 600 21 595 28 Z', '#ff9fb2')
    + rr(368, 26, 284, 80, 30, V('#fffdf6', '#ffe3b8'), st('#8a4f3d', 4)) + rr(377, 34, 266, 64, 24, 'none', 'stroke="#f5a14e" stroke-width="2.500" stroke-dasharray="1 8" stroke-linecap="round"')
    + '<text x="510" y="84" text-anchor="middle" font-family="CatFont, Trebuchet MS, sans-serif" font-weight="700" font-size="49" fill="#ff4d6d" stroke="#8f2445" stroke-width="8" paint-order="stroke" stroke-linejoin="round" letter-spacing="1">CAT MART</text><text x="510" y="82" text-anchor="middle" font-family="CatFont, Trebuchet MS, sans-serif" font-weight="700" font-size="49" fill="#ff6f88" letter-spacing="1">CAT MART</text></g>', 820, 290);
  let tiles = '<rect width="256" height="256" fill="#e3bf9a"/>';
  const tr = rnd(9);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const c = (x + y) % 2 ? '#f6dcc0' : '#fff3e2'; tiles += rr(x * 64 + 1.2, y * 64 + 1.2, 61.6, 61.6, 4, mix(c, '#e9b98f', tr() * 0.1)) + ln(`M${x * 64 + 5} ${y * 64 + 58} V${y * 64 + 5} H${x * 64 + 58}`, '#ffffff', 1.7, 0.65); }
  add('floor', 256, 256, tiles);
  let wall = '<rect width="256" height="256" fill="#ffe6c2"/>'; const wr = rnd(12);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 6; x++) if (wr() < 0.5) { const c = wr() < 0.5 ? '#ffd9ad' : '#fbcf9f', a = x * 42.667 + (y % 2) * 21.333 + 2; for (const k of [0, -256]) wall += rr(a + k, y * 16 + 2, 38, 12, 3, c, 'opacity=".75"'); }
  add('wall', 256, 256, wall);
  // the wooden planter for the apple trees
  add('mat', 170, 60, rr(6, 6, 158, 46, 8, V('#ff8a9c', '#e4536f'), st('#8f2445')) + rr(14, 13, 142, 32, 5, 'none', 'stroke="#ffe0e6" stroke-width="2.500" stroke-dasharray="6 5"') + paw(85, 31, 0.8, '#fff0f3'), 85, 30);

  // ================================================================ cow
  {
    const L = st('#5a4048', 3), hide = () => R('#ffffff', '#fffaf4', '#e9dcd8'), spot = '#5b4650', BELLY = 'M36 78 C34 44 62 34 104 34 C146 34 170 46 168 82 C168 112 146 122 102 122 C58 122 38 112 36 78 Z';
    const leg = (x) => pa(`M${x} 104 V138 Q${x} 143 ${x + 5} 143 H${x + 15} Q${x + 20} 143 ${x + 20} 138 V104 Z`, H('#fffaf4', '#e6d8d4'), L) + pa(`M${x} 132 H${x + 20} V138 Q${x + 20} 143 ${x + 15} 143 H${x + 5} Q${x} 143 ${x} 138 Z`, '#6b525b', L);
    add('cow_body', 200, 150, leg(66) + leg(136) + el(128, 118, 19, 12, R('#ffd0d8', '#f59db0'), L) + ln('M121 127 v5 M133 127 v5', '#d9748c', 5) + leg(48) + leg(150) + pa(BELLY, hide(), L)
      + `<g ${clip(BELLY)}>` + pa('M112 28 C100 52 118 74 142 66 C160 60 160 40 150 26 Z', spot) + pa('M60 100 C78 88 100 98 98 116 L92 130 H54 Z', spot) + el(172, 94, 18, 14, spot) + el(102, 126, 70, 16, '#5a4048', 'opacity=".14"') + '</g>' + pa(BELLY, 'none', L), 100, 142);
    add('cow_tail', 30, 70, ln('M8 6 C20 14 22 30 18 46', '#5a4048', 8) + ln('M8 6 C20 14 22 30 18 46', '#fffaf4', 3.6) + pa('M18 42 C28 48 28 60 18 66 C10 60 9 50 18 42 Z', spot, L), 8, 6);
    const FACE = 'M24 50 C22 26 38 16 60 16 C82 16 98 26 96 50 C95 74 84 92 60 92 C36 92 25 74 24 50 Z';
    for (const m of ['', '_blink', '_happy']) add('cow_head' + m, 120, 106, pa('M36 22 C24 20 20 10 23 3 C30 8 38 9 44 17 Z', V('#fff3d2', '#dfbe88'), L) + pa('M84 22 C96 20 100 10 97 3 C90 8 82 9 76 17 Z', V('#fff3d2', '#dfbe88'), L)
      + pa('M28 34 C14 24 4 30 4 38 C6 50 20 50 29 45 Z', hide(), L) + pa('M92 34 C106 24 116 30 116 38 C114 50 100 50 91 45 Z', spot, L) + el(15, 38, 6, 4.5, '#ffb7c4') + pa(FACE, hide(), L)
      + `<g ${clip(FACE)}>` + pa('M66 10 C60 34 68 60 86 60 C100 60 104 30 98 14 Z', spot) + '</g>'
      + el(60, 76, 31, 20, R('#ffe0e4', '#ffbac6', '#f093a6'), L) + el(48, 73, 3.6, 5, '#b85a72') + el(72, 73, 3.6, 5, '#b85a72') + ln(m === '_happy' ? 'M50 84 Q60 93 70 84' : 'M53 86 Q60 90 67 86', '#b85a72', 2.8)
      + [[42, '#5a4048'], [78, '#ffffff']].map(([x, c]) => (m === '_blink' ? ln(`M${x - 7} 48 Q${x} 53 ${x + 7} 48`, c, 3.2) : m === '_happy' ? ln(`M${x - 7} 51 Q${x} 41 ${x + 7} 51`, c, 3.4) : (c === '#ffffff' ? el(x, 48, 9.5, 11.5, '#fff') : '') + el(x, 48, 7.4, 9.6, '#35202b') + el(x, 51.5, 5, 4.6, '#7a4a33') + el(x + 2.4, 44, 2.9, 3.2, '#fff') + el(x - 2.6, 52, 1.5, 1.5, '#fff'))).join('')
      + el(31, 61, 6, 4, soft('#ff6f8d', 0.7)) + pa('M46 91 Q60 99 74 91 L73 97 Q60 104 47 97 Z', V('#ff6d86', '#d63f5e'), st('#8f2445', 2)) + el(60, 100, 6, 5, R('#fff0a8', '#ffc22e'), st('#8a5a12', 2)), 60, 60);
    add('straw', 420, 120, el(210, 60, 200, 52, R('#ffe9a8', '#f6d27c', '#e3b45a'), 'opacity=".95"') + (() => { const r = rnd(77); let s = ''; for (let i = 0; i < 90; i++) { const a = r() * 6.283, d = Math.sqrt(r()), x = 210 + Math.cos(a) * d * 192, y = 60 + Math.sin(a) * d * 48; s += ln(`M${x.toFixed(1)} ${y.toFixed(1)} l${(r() * 22 - 11).toFixed(1)} ${(r() * 9 - 4.5).toFixed(1)}`, r() > 0.5 ? '#fff2bf' : '#c8954a', 2.2, 0.8); } return s; })(), 210, 60);
    add('trough', 130, 70, el(65, 62, 58, 7, '#4a1f3d', 'opacity=".2"') + el(65, 24, 56, 15, V('#7a4c33', '#a06d4b'), st('#5f3822', 3)) + pa('M9 24 C12 34 34 40 65 40 C96 40 118 34 121 24 L112 56 Q110 62 102 62 H28 Q20 62 18 56 Z', V('#dc9c62', '#ae6c3d'), st('#5f3822', 3)) + ln('M16 42 Q65 56 114 42', '#7d4a28', 3, 0.7), 65, 60);
    add('pail', 110, 74, el(55, 66, 48, 7, '#4a1f3d', 'opacity=".2"') + el(55, 26, 46, 13, V('#8fa6bf', '#c9d8e8'), st('#4d6480', 3)) + pa('M9 26 C12 36 32 40 55 40 C78 40 98 36 101 26 L92 60 Q90 67 82 67 H28 Q20 67 18 60 Z', H('#dce8f4', '#a8bdd3', '#8aa2bc'), st('#4d6480', 3)) + ln('M17 48 Q55 60 93 48', '#6f88a5', 3, 0.7) + pa('M55 46 C61 53 62 57 55 60 C48 57 49 53 55 46 Z', '#fff', st('#4d6480', 1.6)), 55, 64);
  }

  // ================================================================ trash can: the lid is its own picture, it opens
  {
    const L = st('#3d5a50', 3), BIN = 'M12 20 H78 L71 90 Q70 96 63 96 H27 Q20 96 19 90 Z';
    add('trash', 90, 104, el(45, 95, 38, 7, '#4a1f3d', 'opacity=".22"') + pa(BIN, H('#a9d8c2', '#6fb59a', '#4d8f78'), L) + el(45, 20, 33, 8, V('#24403a', '#3d6358'), L)
      + ln('M27 36 L31 84 M63 36 L59 84', '#3d7a66', 3.4, 0.55) + `<circle cx="45" cy="60" r="15" fill="#fffdf6" ${st('#3d5a50', 2.4)}/>` + paw(45, 60, 0.72, '#4d8f78'), 45, 95);
    add('trash_lid', 90, 34, rr(36, 2, 18, 12, 5, V('#bfe6d4', '#6fb59a'), L) + pa('M7 26 C8 12 26 8 45 8 C64 8 82 12 83 26 Q83 31 77 31 H13 Q7 31 7 26 Z', H('#c4ead9', '#83c5ab', '#579a82'), L) + ln('M18 20 C24 14 34 13 44 13', '#ffffff', 3, 0.7), 83, 30);
  }

  // ================================================================ interface bits in the world
  add('shadow', 90, 34, el(45, 17, 44, 16, soft('#3a1c33', 0.55)), 45, 17);
  add('pad', 124, 84, el(62, 42, 56, 35, '#fff', 'opacity=".32"') + el(62, 42, 56, 35, 'none', 'stroke="#3a1c33" stroke-opacity=".25" stroke-width="9" stroke-dasharray="20 12.500" stroke-linecap="round" transform="translate(0 2)"') + el(62, 42, 56, 35, 'none', 'stroke="#fff" stroke-width="6" stroke-dasharray="20 12.500" stroke-linecap="round"'), 62, 42);
  add('servepad', 130, 86, el(65, 43, 60, 38, soft('#fff', 0.7)) + el(65, 43, 59, 37, '#22b09c', 'fill-opacity=".28" stroke="#22b09c" stroke-width="5"') + paw(65, 44, 1, '#ffffff'), 65, 43);
  add('tag', 124, 68, pa('M18 8 H108 Q120 8 120 20 V40 Q120 52 108 52 H72 L62 63 L52 52 H18 Q6 52 6 40 V20 Q6 8 18 8 Z', '#3a1c33', 'opacity=".22"') + pa('M16 4 H108 Q120 4 120 16 V36 Q120 48 108 48 H72 L62 59 L52 48 H16 Q4 48 4 36 V16 Q4 4 16 4 Z', V('#ffffff', '#ffeed2'), st('#7a4a2b', 2.8)), 62, 60);
  add('bubble', 104, 62, pa('M16 7 H90 Q102 7 102 19 V37 Q102 49 90 49 H61 L53 59 L45 49 H16 Q6 49 6 37 V19 Q6 7 16 7 Z', '#3a1c33', 'opacity=".2"') + pa('M16 3 H88 Q100 3 100 15 V34 Q100 46 88 46 H60 L52 56 L44 46 H16 Q4 46 4 34 V15 Q4 3 16 3 Z', V('#ffffff', '#f6f0ff'), st('#6b4a5e', 2.4)), 52, 56);
  add('till', 44, 40, pa('M8 18 H36 L40 36 H4 Z', V('#ff9ab0', '#e0557a'), st('#8f2a4e', 2.2)) + rr(11, 4, 22, 14, 3, V('#ffb7c6', '#ee6f90'), st('#8f2a4e', 2.2)) + rr(15, 7, 14, 7, 2, '#2f8a72') + ln('M12 24 H32 M11 30 H33', '#fff', 3) , 22, 20);
  add('cash', 48, 36, pa('M4 12 L44 12 V27 Q44 31 40 31 H8 Q4 31 4 27 Z', V('#4fae62', '#2b7a42'), st('#1f5a35', 2.2)) + ln('M7 25 H41', '#8fe39b', 1.4, 0.7) + rr(4, 4, 40, 19, 4, V('#a6f0a2', '#5fcb72'), st('#1f5a35', 2.2)) + el(24, 13.5, 6.5, 6, '#e4ffd9', st('#3f9e58', 1.4)) + ln('M24 10 V17 M21.500 12 Q24 9.500 26.500 12 M21.500 15 Q24 17.500 26.500 15', '#3f9e58', 1.5) + rr(20, 23, 8, 8, 0, '#fff2c9', 'opacity=".85"'), 24, 18);
  add('arrow', 60, 72, pa('M20 6 H40 V32 H54 L30 62 L6 32 H20 Z', '#3a1c33', 'opacity=".25" transform="translate(0 5)"') + pa('M20 6 H40 V32 H54 L30 62 L6 32 H20 Z', V('#ffe98a', '#ffb52e'), st('#8a4f1d', 3)) + ln('M25 11 V36', '#fff', 3, 0.7), 30, 62);
  add('heart', 40, 36, pa('M20 32 C2 20 2 5 12 5 C17 5 20 9 20 12 C20 9 23 5 28 5 C38 5 38 20 20 32 Z', R('#ffb3c1', '#ff4d6d', '#cf2f55'), st('#8f2445', 2.2)), 20, 18);
  add('spark', 32, 32, pa('M16 1 L20 12 L31 16 L20 20 L16 31 L12 20 L1 16 L12 12 Z', '#fff6c0', st('#ffb52e', 1.6)), 16, 16);
  add('puff', 28, 28, el(14, 14, 14, 14, soft('#fff8ea', 0.95)), 14, 14);
  CM.ART = ART;
})(globalThis.CM);
