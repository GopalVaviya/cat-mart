// Draws the simulation (sim.js) with Phaser. No game rules here.
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const C = CM.CFG, RES = 2;   // pictures are drawn at 2x so they stay sharp
  const FONT = 'CatFont, "Trebuchet MS", sans-serif', INK = '#53304a';

  const BIG = new Set(['floor', 'wall', 'front', 'garden']), PAGE = {};   // PAGE: picture -> the atlas page it is on
  const PAGE_H = 4000;   // older phones cannot show textures above 4096
  CM.RES = RES;
  /** The outline of a box with round corners, 5 points per corner. Phaser's own fillRoundedRect makes hundreds: far too slow for bars that are drawn again in every frame. */
  const roundBox = (g, x, y, w, h, r) => {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    const pts = [];
    [[x + w - r, y + r], [x + w - r, y + h - r], [x + r, y + h - r], [x + r, y + r]].forEach(([cx, cy], q) => { for (let i = 0; i <= 4; i++) { const a = (q - 1 + i / 4) * Math.PI / 2; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); } });
    return g.fillPoints(pts, true);
  };
  /** Shows picture `key` on an existing image. */
  CM.tex = (img, key) => { if (img.key === key) return img; img.key = key; return BIG.has(key) ? img.setTexture(key) : img.setTexture(PAGE[key], key); };

  /** SVG text -> canvases. Small pictures are packed into atlas pages. */
  CM.loadArt = async function (fontCss) {
    const pics = await Promise.all(Object.entries(CM.ART).map(async ([key, a]) => {
      const svg = key === 'front' && fontCss ? a.svg.replace('<defs>', `<style>${fontCss}</style><defs>`) : a.svg;
      const img = new Image(), res = RES;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      try { await img.decode(); } catch (e) { throw new Error('picture ' + key + ' is broken'); }
      return { key, img, w: Math.ceil(a.w * res), h: Math.ceil(a.h * res) };
    }));
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const out = { big: {}, pages: [], frames: [] }, small = pics.filter((q) => !BIG.has(q.key)).sort((x, y) => y.h - x.h);
    let x = 2, y = 2, row = 0, page = 0;
    const heights = [];
    for (const q of small) {
      if (x + q.w + 4 > 2048) { x = 2; y += row + 4; row = 0; }
      if (y + q.h + 4 > PAGE_H) { page++; x = 2; y = 2; row = 0; }
      q.page = page; q.x = x; q.y = y; x += q.w + 4; row = Math.max(row, q.h); heights[page] = y + row + 4;
    }
    out.pages = heights.map((h) => canvas(2048, h));
    const g = out.pages.map((c) => c.getContext('2d'));
    for (const q of small) { g[q.page].drawImage(q.img, q.x, q.y, q.w, q.h); out.frames.push([q.key, q.page, q.x, q.y, q.w, q.h]); }
    for (const q of pics) if (BIG.has(q.key)) { const c = out.big[q.key] = canvas(q.w, q.h); c.getContext('2d').drawImage(q.img, 0, 0, q.w, q.h); }
    return out;
  };

  CM.Scene = class extends Phaser.Scene {
    constructor() { super('shop'); }
    init() {
      const T = CM.textures;
      for (const k in T.big) this.textures.addCanvas(k, T.big[k]);
      const pages = T.pages.map((c, i) => this.textures.addCanvas('atlas' + i, c));
      for (const [k, i, x, y, w, h] of T.frames) { PAGE[k] = 'atlas' + i; pages[i].add(k, 0, x, y, w, h); }
    }

    /** Picture hanging from its own anchor point (see art.js) at x, y. */
    pic(key, x, y, scale = 1) {
      const a = CM.ART[key], i = BIG.has(key) ? this.add.image(x, y, key) : this.add.image(x, y, PAGE[key], key);
      i.key = key;
      return i.setOrigin(a.ox / a.w, a.oy / a.h).setScale(scale / RES).setDepth(y);
    }
    text(x, y, t, size, color = INK) { return this.add.text(x, y, t, { fontFamily: FONT, fontSize: size + 'px', color }).setOrigin(0.5).setResolution(3); }

    create() {
      this.sim = CM.sim;
      this.actors = new Map();
      this.cam = null;
      // the store fills the whole screen: floor and wall go on far past the edges (made at half size and scaled up: Phaser makes a texture as big as each one)
      this.add.tileSprite(700, 290, 2500, 1500, 'floor').setOrigin(0.5, 0).setScale(2).setTileScale(76 / 256).setDepth(-20);
      this.add.tileSprite(700, 292, 2500, 1250, 'wall').setOrigin(0.5, 1).setScale(2).setTileScale(0.25).setDepth(-19);
      this.pic('front', 700, 292).setDepth(-5);
      this.pic('mat', 700, 316).setDepth(-4);
      // farms: bed, plots, plants, stand (a farm shows up when it opens)
      const Z = C.plot.size;
      this.farms = C.farms.map((f) => (f.animal ? this.makeBarn(f) : f.machine ? this.makeMixer(f) : {
        def: f, trees: [], items: [],
        bed: this.pic('garden', (f.plots[0].x + f.plots[f.plots.length - 1].x) / 2, f.plots[0].y + 100 * Z, Z).setDepth(-13),
        plots: f.plots.map((t) => this.pic('soil', t.x, t.y + 36 * Z, Z).setDepth(-3)),
        stand: this.pic('stand_' + f.id, f.stand.x, f.stand.y),
      }));
      this.counterImg = this.pic('counter', C.register.x, C.register.y);
      this.canSide = 1;
      this.can = this.pic('trash', C.trash.x, C.trash.y, 0.8).setDepth(C.trash.y);
      this.lid = this.pic('trash_lid', C.trash.x + 30, C.trash.y - 57, 0.8).setDepth(C.trash.y + 0.1);
      this.servePad = this.pic('servepad', C.register.serve.x, C.register.serve.y).setDepth(1);
      this.bills = [];
      this.pads = {};
      this.owner = new CM.Rig(this, 'owner', 0.88);
      this.workers = this.sim.workers.map((w) => new CM.Rig(this, w.def.id, 0.8));
      for (const a of this.workers) a.label = this.text(0, 0, '', 23).setStroke('#ffffff', 5).setDepth(4999);
      for (const a of this.workers) {
        a.bar = this.add.graphics().setDepth(4998);
        a.zzz = this.add.container(0, 0, [this.pic('bubble', 0, 0, 0.9), this.text(0, -29, 'Zzz', 24, '#6b5bd6')]).setDepth(4997).setVisible(false);
      }
      this.maxText = this.text(0, 0, 'MAX', 27, '#e8405f').setStroke('#ffffff', 6).setDepth(5000).setVisible(false);
      this.arrow = this.pic('arrow', 0, 0).setDepth(5001);
      this.pointer = this.pic('arrow', 0, 0, 0.6).setOrigin(0.5).setDepth(5001);
      this.resize();
      this.ready = true;
    }

    /** Called when the window changes size or the phone is turned. */
    resize() {
      const cam = this.cameras.main, w = this.scale.width, h = this.scale.height;
      cam.setSize(w, h);
      this.zoom = Math.max(Math.min(w, h) / 760, Math.max(w, h) / 1330);
      cam.setZoom(this.zoom);
      this.placeCamera(1);
    }
    placeCamera(k) {
      const cam = this.cameras.main, p = this.sim.player, W = C.world;
      const fit = (v, half, lo, hi) => (half * 2 >= hi - lo ? (lo + hi) / 2 : Math.max(lo + half, Math.min(hi - half, v)));
      const hw = cam.width / 2 / this.zoom, hh = cam.height / 2 / this.zoom, hud = (CM.Hud.height() * CM.dpr) / this.zoom;
      const to = { x: fit(p.x, hw, 0, W.w), y: fit(p.y - 40 - hud / 2, hh, 20 - hud, W.h) };
      if (!this.cam || k >= 1) this.cam = to;
      else { this.cam.x += (to.x - this.cam.x) * k; this.cam.y += (to.y - this.cam.y) * k; }
      cam.centerOn(this.cam.x, this.cam.y);
    }

    update(time, ms) {
      if (!this.ready) return;
      const sim = this.sim, dt = Math.min(ms / 1000, 0.1);
      if (!CM.paused) {
        sim.update(dt * CM.speed, CM.bot ? CM.bot(sim) : CM.Input.dir());
        for (const e of sim.drain()) this.on(e);
      }
      this.drawFarms(time, dt); this.drawCash(); this.drawPads(time); this.drawActors(dt); this.drawGoal(time);
      this.placeCamera(1 - Math.exp(-dt * 7));
      CM.Hud.update(sim);
    }

    /** Pictures and places for each crop: where the fruit sits (from the foot of the plant) and how it looks while growing. */
    addPlant(v, t) {
      const Z = C.plot.size, dug = v.def.id === 'potato';
      const img = this.pic(dug ? 'potato_plant' : 'tree', t.x, t.y + (dug ? 0 : 6), dug ? Z * 1.12 : Z).setDepth(t.y - 45 * Z);   // while picking she stands in front of the plant
      this.pic('shadow', t.x + 5, t.y + (dug ? 2 : 7), 1.7 * Z).setDepth(-2);
      const at = dug ? [[-34 * Z, 18 * Z], [36 * Z, 20 * Z]] : [[-42 * Z, -92 * Z], [2 * Z, -74 * Z], [44 * Z, -102 * Z]];
      const fruit = at.map(([x, y]) => ({ img: this.pic(v.def.id, t.x + x, t.y + y).setDepth(dug ? 1.5 : t.y - 44 * Z), x: t.x + x, y: t.y + y }));
      v.trees.push({ img, fruit, dug, shake: 0 });
    }

    // ------------------------------------------------------------ cow
    makeBarn(f) {
      const A = f.animal, stalls = f.plots.map((P) => {
        const dx = P.x - f.plots[0].x, T = { x: A.trough.x + dx, y: A.trough.y + P.y - f.plots[0].y }, B = { x: A.pail.x + dx, y: A.pail.y + P.y - f.plots[0].y };
        return {
          P, T, B, straw: this.pic('straw', P.x, P.y + 12, 0.8).setDepth(-13),
          trough: this.pic('trough', T.x, T.y - 18, 0.62).setDepth(T.y - 20), pail: this.pic('pail', B.x, B.y - 18, 0.6).setDepth(B.y - 20),
          food: [], milk: [], bar: this.add.graphics().setDepth(4998), count: this.text(B.x, B.y - 80, '', 20).setStroke('#ffffff', 5).setDepth(4990).setVisible(false),
          zzz: this.add.container(0, 0, [this.pic('bubble', 0, 0, 0.9), this.text(0, -29, 'Zzz', 24, '#6b5bd6')]).setDepth(4997).setVisible(false),
          want: this.add.container(0, 0, [this.pic('bubble', 0, 0, 0.72), this.pic('apple', 0, -23, 0.72)]).setDepth(4996).setVisible(false),
        };
      });
      return { def: f, trees: [], items: [], plots: [], stand: this.pic('stand_' + f.id, f.stand.x, f.stand.y), bed: stalls[0].straw, stalls };
    }
    /** Cow number n with her trough and bucket. A place shows up once the cow before it is bought. */
    drawBarn(f, farm, n, time, dt) {
      const v = farm.stalls[n], c = f.trees[n], open = this.sim.open(f) && n <= f.trees.length, A = f.def.animal;
      v.straw.setVisible(open).setAlpha(n && !c ? 0.55 : 1);
      v.trough.setVisible(open).setAlpha(c ? 1 : 0.35); v.pail.setVisible(open).setAlpha(c ? 1 : 0.35);
      if (!c) { if (open && !v.ghost) v.ghost = this.pic('cow_head', v.P.x - 92, v.P.y - 42, 0.62).setDepth(v.P.y); return; }
      if (v.ghost) { v.ghost.destroy(); v.ghost = null; }
      if (!v.cow) {
        v.cow = { t: 0, happy: 0, bite: 0, jump: 0, doze: 0, tail: this.pic('cow_tail', 0, 0), body: this.pic('cow_body', 0, 0), head: this.pic('cow_head', 0, 0), shadow: this.pic('shadow', c.x, c.y, 1.7).setDepth(-2) };
        farm.trees.push({ img: v.cow.body, cow: v.cow });
      }
      const w = v.cow, K = 0.78, set = (i, x, y, sx = 1, sy = 1, a = 0) => i.setPosition(x, y).setScale(sx * K / RES, sy * K / RES).setAngle(a);
      if (!CM.paused) { w.t += dt; w.happy -= dt; w.bite -= dt; w.jump = Math.max(0, w.jump - dt / 0.55); w.doze += ((c.asleep ? 1 : 0) - w.doze) * (1 - Math.exp(-dt * 6)); }
      const s = Math.sin, chew = c.busy ? 1 : 0, z = w.doze, up = s(w.jump * Math.PI) * 26, br = 1 + s(w.t * (z > 0.5 ? 1.5 : 2.4)) * (0.012 + z * 0.02) - z * 0.09;
      const eat = chew * (0.5 + 0.5 * s(w.t * 1.05 + 4.6)) > 0.62 ? 1 : 0; w.dip = (w.dip || 0) + (eat - (w.dip || 0)) * 0.08;   // lowers her head to the trough now and then
      set(w.tail, c.x + 50, c.y - 72 * br - up, 1, 1, s(w.t * 2.6) * 14 * (1 - z)).setDepth(c.y - 0.2);
      set(w.body, c.x, c.y - up, 2 - br, br).setDepth(c.y - 0.1);
      const hx = c.x - 46 - w.dip * 12, hy = c.y - 82 - up + z * 26 + w.dip * 24 + s(w.t * 2.4 - 0.6) * 1.6;
      set(w.head, hx, hy, 1, 1 + chew * s(w.t * 13) * 0.018, z * -9 + s(w.t * 1.1) * 3 * (1 - z)).setDepth(c.y + 0.1);
      CM.tex(w.head, 'cow_head' + (c.asleep ? '_blink' : w.happy > 0 ? '_happy' : w.t % 3.7 < 0.13 ? '_blink' : ''));
      // apples in the trough, milk in the bucket
      const fill = (list, n, key, P, size) => {
        while (list.length < n) { const i = list.length, img = this.pic(key, P.x + [0, -17, 17, -8, 9][i], P.y - 18 - [23, 22, 22, 30, 30][i], 0).setDepth(P.y - 20 + (i > 2 ? 0.05 : 0.1)); img.age = farm.seen ? 0 : 1; list.push(img); }
        while (list.length > n) list.pop().destroy();
        for (const i of list) { i.age += dt; i.setScale(size * Math.max(0, Math.min(1, (i.age - 0.2) / 0.18)) / RES); }
      };
      fill(v.food, c.feed, C.farms[A.eats].id, v.T, 0.62); fill(v.milk, c.milk, f.def.id, v.B, 0.74);
      const cap = this.sim.skill(c).bucket;
      v.count.setVisible(c.milk > 0).setText(c.milk >= cap ? 'MAX' : c.milk + '/' + cap).setColor(c.milk >= cap ? '#e8405f' : INK);
      this.drawStamina(Object.assign(v.o || (v.o = {}), { x: c.x - 40, energy: c.energy, asleep: c.asleep, hired: true, skill: this.sim.skill(c) }), Object.assign(v.a || (v.a = { bar: v.bar, zzz: v.zzz }), { top: hy - 50 }));
      v.want.setVisible(!c.asleep && !c.feed && c.milk < cap).setPosition(c.x - 44, hy - 66 + s(time / 300) * 3);
    }

    // ------------------------------------------------------------ ice cream machine
    makeMixer(f) {
      const P = f.plots[0], at = (x, y) => ({ x: P.x + (x - 130) * 0.9, y: P.y + (y - 220) * 0.9 }), a = at(63, 84), m = at(145, 84);   // x, y in its picture
      return {
        def: f, trees: [], items: [], plots: [], at, stand: this.pic('stand_' + f.id, f.stand.x, f.stand.y), bed: this.pic('machine', P.x, P.y, 0.9).setAlpha(0.32),
        parts: [], out: [], juice: this.add.graphics().setDepth(P.y + 0.1), bar: this.add.graphics().setDepth(4998), panel: this.add.graphics().setDepth(P.y + 0.1), smoke: 0,
        icon: this.pic('milk', m.x, m.y - 24, 0.8).setDepth(P.y + 0.2).setVisible(false),
        labels: { apples: this.text(a.x, a.y + 2, '', 19).setStroke('#ffffff', 5).setDepth(P.y + 0.3), milk: this.text(m.x, m.y + 2, '', 19).setStroke('#ffffff', 5).setDepth(P.y + 0.3) },
        zzz: this.add.container(0, 0, [this.pic('bubble', 0, 0, 0.9), this.pic('wrench', 0, -29, 0.85)]).setDepth(4997).setVisible(false),
      };
    }
    drawMixer(f, v, time, dt) {
      const m = f.trees[0], P = f.def.plots[0], img = v.bed, y = P.y, p = this.sim.player;
      if (!m) return;
      if (!v.trees.length) { v.trees.push({ img, machine: true }); v.icon.setVisible(true); }
      const can = this.sim.skill(m), hides = p.y < y - 20 && p.y > y - 200 && Math.abs(p.x - P.x) < 130, work = m.busy && !CM.paused;
      img.alpha += ((hides ? 0.5 : 1) - img.alpha) * 0.2;
      img.setTint(m.broken ? 0xc9bcc6 : 0xffffff).setPosition(P.x + (work ? Math.sin(time / 28) * 1.1 : 0), y);
      while (v.parts.length < m.apples) { const i = v.parts.length, q = v.at(63 + [-17, 2, 18, -8, 11][i], [74, 76, 73, 57, 56][i]), a = this.pic('apple', q.x, q.y, 0.62).setDepth(y + 0.1 + i * 0.01); v.parts.push(a); }
      while (v.parts.length > m.apples) v.parts.pop().destroy();
      const J = v.at(113, 92), h = 60 * 0.9 * Math.min(1, m.milk / can.milk), wave = work ? Math.sin(time / 90) * 1.5 : 0;
      v.juice.clear(); if (m.milk) roundBox(v.juice.fillStyle(0xffffff), J.x, J.y - h + wave, 64 * 0.9, h - wave, 6).fillStyle(0xcfe2f5).fillRect(J.x + 2, J.y - h + wave, 60 * 0.9, 3);
      for (const k of ['apples', 'milk']) { const s = m[k] + '/' + can[k], t = v.labels[k]; if (t.text !== s) t.setText(s).setColor(m[k] >= can[k] ? '#23803c' : INK); }
      while (v.out.length < m.made) { const i = v.out.length, q = v.at(204 + (i % 3) * 21 + (i > 2 ? 10 : 0), i > 2 ? 157 : 163); v.out.push(this.pic('icecream', q.x, q.y, 0.74).setDepth(y + 0.1 + (i > 2 ? 0 : 0.05))); }
      while (v.out.length > m.made) v.out.pop().destroy();
      // the display: how far this ice cream is, or how far the repair is
      const D = v.at(31, 111), k = m.broken ? m.fix / m.def.repair : m.t;
      v.panel.clear(); if (k > 0.03) roundBox(v.panel.fillStyle(m.broken ? 0xffb52e : 0x7ff0b0), D.x, D.y, 146 * 0.9 * Math.min(1, k), 16 * 0.9, 5);
      this.drawStamina(Object.assign(v.o || (v.o = {}), { x: P.x - 28, energy: m.energy, asleep: m.broken, hired: true, skill: { stamina: can.run } }), Object.assign(v.a || (v.a = { bar: v.bar, zzz: v.zzz }), { top: y - 188 }));
      if (m.broken && !CM.paused && (v.smoke -= dt) < 0) {
        v.smoke = 0.22; const i = this.pic('puff', P.x - 60 + Math.random() * 90, y - 110, 0.8).setOrigin(0.5).setTint(0x8a7f8c).setDepth(y + 1);
        this.tweens.add({ targets: i, y: i.y - 80, alpha: 0, scale: 1.5, duration: 900, onComplete: () => i.destroy() });
      }
    }

    drawFarms(time, dt) {
      const Z = C.plot.size, p = this.sim.player;
      this.sim.farms.forEach((f, n) => {
        const v = this.farms[n], open = this.sim.open(f), S = f.stand, D = f.def.stand;
        v.bed.setVisible(open); v.stand.setVisible(open);
        v.plots.forEach((q, i) => q.setVisible(open).setAlpha(i < f.trees.length ? 1 : i === f.trees.length ? 0.85 : 0.4));
        if (f.def.animal) v.stalls.forEach((_, i) => this.drawBarn(f, v, i, time, dt));
        if (f.def.machine) { this.drawMixer(f, v, time, dt); for (const t of Object.values(v.labels)) t.setVisible(f.trees.length > 0); }
        while (v.trees.length < f.trees.length) this.addPlant(v, f.trees[v.trees.length]);
        if (!f.def.animal && !f.def.machine) f.trees.forEach((t, i) => {
          const w = v.trees[i], hides = p.y < t.y - 45 * Z && p.y > t.y - 190 * Z && Math.abs(p.x - t.x) < 85 * Z;   // walking behind it: see-through
          w.shake *= 0.9;
          w.img.alpha += ((hides ? 0.45 : 1) - w.img.alpha) * 0.2;
          w.img.setAngle(Math.sin(time / 900 + i) * 0.7 + Math.sin(time / 40) * w.shake);
          t.slots.forEach((g, k) => {
            const q = w.fruit[k], ripe = g >= 1, size = (ripe ? 1.02 + Math.sin(time / 220 + k) * 0.04 : 0.2 + g * 0.72) * 1.27 * Z / RES;
            q.img.setVisible(g > 0.1).setScale(size);
            if (w.dug) q.img.setAngle(k * 40 - 30).setAlpha(ripe ? 1 : 0.35 + g * 0.4);   // comes up out of the soil
            else CM.tex(q.img, ripe ? 'apple' : g > 0.72 ? 'apple_mid' : 'apple_green').setPosition(q.x + w.img.angle * -1.4, q.y).setAngle(Math.sin(time / 500 + k * 2) * 4 + w.shake * Math.sin(time / 40) * 2);
          });
        });
        // stand and what lies on it
        const behind = S.owned && p.y < D.y - 70 && p.y > D.y - 240 && Math.abs(p.x - D.x) < 150;
        v.stand.alpha += ((!S.owned ? 0.32 : behind ? 0.55 : 1) - v.stand.alpha) * 0.2;
        while (v.items.length < S.stock) {
          const i = v.items.length, q = this.slot(n, i), img = this.pic(f.def.id, q.x, q.y, 0).setDepth(D.y + 0.1 + i * 0.01).setAngle((i * 53) % 36 - 18);
          img.age = v.seen ? 0 : 1; v.items.push(img);
        }
        v.seen = true;
        while (v.items.length > S.stock) v.items.pop().destroy();
        for (const i of v.items) if (i.age < 2) { i.age += dt; const u = Math.max(0, Math.min(1, (i.age - 0.22) / 0.2)); i.setScale(0.88 * u * (1 + Math.sin(u * Math.PI) * 0.4) / RES); }
      });
    }
    /** Place number i on the stand of farm n. */
    slot(n, i) { const row = Math.floor(i / 5), S = C.farms[n].stand; return { x: S.x + (i % 5 - 2) * (35 + row * 2.4), y: S.y - 98 + row * 21 }; }

    drawCash() {
      const n = Math.min(24, Math.ceil(this.sim.counterCash / 5));
      while (this.bills.length < n) {
        const i = this.bills.length, layer = Math.floor(i / 3);
        this.bills.push(this.pic('cash', C.register.x - 64 + (i % 3) * 29, C.register.y - 94 - layer * 7, 0.72).setDepth(C.register.y + 0.1 + i * 0.01));
      }
      while (this.bills.length > n) this.bills.pop().destroy();
    }

    drawPads(time) {
      const now = {};
      for (const p of this.sim.pads()) {
        now[p.id] = 1;
        let v = this.pads[p.id];
        if (!v) {
          const base = this.pic('pad', p.x, p.y).setDepth(1), tag = this.pic('tag', 0, 0), icon = this.pic('cash', 0, 0, 0.8), label = this.text(0, 0, '', 25);
          v = this.pads[p.id] = { base, tag, icon, label, lift: 0, all: [base, tag, icon, label] };
        }
        const near = Math.hypot(this.sim.player.x - p.x, this.sim.player.y - p.y) < 95;   // rises above her head when she steps on
        v.lift += ((near ? Math.max(0, p.y - this.owner.top - 24) || 100 : 0) - v.lift) * 0.18;
        const ty = p.y - (p.kind === 'tree' && C.farms[p.f].slots ? 26 : 38) - v.lift + Math.sin(time / 420) * 2.5;
        v.tag.setPosition(p.x, ty).setDepth(3000); v.icon.setPosition(p.x - 31, ty - 34).setDepth(3001); v.label.setPosition(p.x + 18, ty - 34).setDepth(3001);
        const left = this.sim.left(p), can = this.sim.cash >= left, on = this.sim.onPad === p.id;
        if (v.left !== left) { v.left = left; v.label.setText('$' + left); }
        v.label.setColor(can ? '#23803c' : INK);
        v.base.setScale((p.kind === 'tree' && C.farms[p.f].slots ? 1.25 * C.plot.size : 1) * (on ? 1.12 : 1 + (can ? Math.sin(time / 200) * 0.05 : 0)) / RES).setTint(can ? 0xeaffd9 : 0xffffff);
      }
      for (const id in this.pads) if (!now[id]) { this.pads[id].all.forEach((o) => o.destroy()); delete this.pads[id]; }
    }

    drawActors(dt) {
      const sim = this.sim, p = sim.player;
      const still = !p.moving, serving = still && sim.atRegister() && sim.timers.serve > 0;
      if (still && sim.atRegister()) this.owner.look('front');
      const before = Math.floor(this.owner.phase / Math.PI);
      this.owner.update(p, p.held.map((f) => C.farms[f].id), CM.paused ? 0 : dt, p.moving && !CM.paused, serving, sim.skill(p).speed / 320);
      if (p.moving && Math.floor(this.owner.phase / Math.PI) !== before) this.puff(p.x, p.y);
      this.stackText(this.maxText, p.carry, sim.carryCap, p.x, this.owner.top - 12);
      this.servePad.setAlpha(sim.atRegister() ? 1 : 0.75);
      const T = C.trash, near = p.carry && Math.hypot(p.x - T.x, p.y - T.y) < 105;   // the lid opens when she comes with something
      if (Math.abs(this.lid.angle) < 4) this.canSide = p.x > T.x ? -1 : 1;   // it opens away from her
      this.lid.angle += ((near || this.time.now < (this.canOpen || 0) ? 78 * this.canSide : 0) - this.lid.angle) * (1 - Math.exp(-dt * 14));
      const hit = Math.max(0, 1 - (this.time.now - (this.canHit || -1e9)) / 180) * 0.09, K = 0.8 / RES;   // a small squash for each thing
      this.can.setScale(K * (1 + hit), K * (1 - hit));
      this.lid.setPosition(T.x + 30 * this.canSide, T.y - 57 * (1 - hit)).setScale(K * this.canSide, K);
      sim.workers.forEach((w, i) => {
        const a = this.workers[i], here = w.hired || sim.wanted(w.def);   // before she is hired she waits beside her price
        a.root.setVisible(here); a.shadow.setVisible(here);
        a.sleep = w.asleep;
        if (w.ready && !w.moving) a.look('front');
        if (here) a.update(w, Array(w.carry).fill(C.farms[w.item].id), CM.paused ? 0 : dt, w.moving && !CM.paused, !!w.busy && !w.moving, sim.skill(w).speed / 150);
        this.stackText(a.label, w.carry, sim.skill(w).carry, w.x, a.top - 22);
        this.drawStamina(w, a);
      });
      this.drawNaughty(dt);
      for (const c of sim.customers) {
        let a = this.actors.get(c.id);
        if (!a) this.actors.set(c.id, a = new CM.Rig(this, c.kind, 0.78));
        if (!c.moving) { if (c.state === 'line' && sim.line[0] !== c) a.look('side', 1); else a.look('back'); }
        a.update(c, c.orders.flatMap((o) => Array(o.has).fill(C.farms[o.f].id)), CM.paused ? 0 : dt, c.moving && !CM.paused);
        this.bubble(a, c);
      }
    }
    /** The naughty cat: on the floor, or hopping up on a stand. */
    drawNaughty(dt) {
      const n = this.sim.naughty, v = this.bad;
      if (!n) { if (v) { v.rig.destroy(); v.alert.destroy(); this.bad = null; } return; }
      const b = v || (this.bad = { rig: new CM.Rig(this, 'naughty', 0.8), up: 0, at: { x: n.x, y: n.y }, alert: this.add.container(0, 0, [this.pic('bubble', 0, 0, 0.62), this.text(0, -21, '!', 32, '#e8405f')]).setDepth(4995) });
      const S = C.farms[n.f].stand, on = n.state === 'up', k = CM.paused ? 0 : dt;
      b.up = Math.max(0, Math.min(1, b.up + (on ? k : -k) / 0.3));
      if (on) b.at = { x: S.x + 62, y: S.y - 30 };
      const u = b.up, x = n.x + (b.at.x - n.x) * u, y = n.y + (b.at.y - n.y) * u - Math.sin(u * Math.PI) * 45;
      if (on && !b.rig.act) b.rig.look('front');
      b.rig.update({ x, y, dx: n.dx, dy: n.dy }, [], k, n.moving && !CM.paused);
      if (u > 0) b.rig.root.setDepth(Math.max(y, S.y + 1));
      b.rig.shadow.setVisible(u < 0.05);
      b.alert.setVisible(n.known && n.state !== 'out').setPosition(x, b.rig.top + 2 + Math.sin(this.time.now / 130) * 3);
    }
    /** Something lands on the floor and lies there for a while. */
    drop(key, from, to) {
      const i = this.pic(key, from.x, from.y, 0.88).setDepth(4000), o = { t: 0 };
      this.tweens.add({ targets: o, t: 1, duration: 520, onUpdate: () => { const t = o.t; i.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 90).setAngle(t * 400); },
        onComplete: () => { i.setDepth(1.6); this.puff(to.x, to.y); this.tweens.add({ targets: i, alpha: 0, delay: 5000, duration: 600, onComplete: () => i.destroy() }); } });
    }
    /** Stamina bar over a helper; a Zzz bubble while she sleeps, kept inside the screen so it is seen from far away. */
    drawStamina(w, a) {
      const k = Math.min(1, w.energy / (w.skill || this.sim.skill(w)).stamina), awake = w.hired && !w.asleep, x = w.x - 24, y = a.top - 8;
      a.bar.clear();
      if (awake) {
        roundBox(a.bar.fillStyle(0x53304a), x - 2, y - 2, 52, 11, 5); roundBox(a.bar.fillStyle(0xfffdf6), x, y, 48, 7, 3);
        if (k > 0.02) roundBox(a.bar.fillStyle(k > 0.5 ? 0x55c96b : k > 0.22 ? 0xffb52e : 0xf0453f), x, y, Math.max(6, 48 * k), 7, 3);
      }
      a.zzz.setVisible(w.asleep);
      if (w.asleep) {
        const v = this.cameras.main.worldView, hud = CM.Hud.height() * CM.dpr / this.zoom, t = this.time.now;
        if (a.label) a.label.setVisible(false);
        a.zzz.setPosition(Math.max(v.x + 55, Math.min(v.right - 55, w.x)), Math.max(v.y + hud + 70, Math.min(v.bottom - 12, a.top - 4))).setAngle(Math.sin(t / 500) * 4).setScale(1 + Math.sin(t / 350) * 0.05);
      }
    }
    /** Number over a cat's stack: 3/8, or MAX when no more fits. */
    stackText(t, n, cap, x, y) {
      const s = n >= cap ? 'MAX' : n + '/' + cap;
      if (t.text !== s) t.setText(s).setColor(n >= cap ? '#e8405f' : INK);
      t.setVisible(n > 0).setPosition(x, y);
    }
    bubble(a, c) {
      const o = c.orders[c.now], id = C.farms[o.f].id, buying = c.state === 'in' || c.state === 'shop';
      const key = c.state === 'line' ? 'till' : buying ? (o.has < o.want ? id + o.has + '/' + o.want : 'till') : '';
      if (!key) { if (a.bubble) { a.bubble.destroy(); a.bubble = null; } return; }
      if (!a.bubble || a.bubble.key !== key) {
        if (a.bubble) a.bubble.destroy();
        const bg = this.pic('bubble', 0, 0, 0.84), kids = [bg];
        if (key === 'till') { bg.setScale(0.62 / RES, 0.84 / RES); kids.push(this.pic('till', 0, -27, 0.78)); }
        else kids.push(this.pic(id, -20, -27, 0.66), this.text(14, -27, o.has + '/' + o.want, 19));
        a.bubble = this.add.container(0, 0, kids);
        a.bubble.key = key;
      }
      a.bubble.setPosition(c.x, a.top - 2).setDepth(2000 + c.y);
    }

    drawGoal(time) {
      const g = this.sim.goal(), p = this.sim.player, at = g.at;
      const near = !at || Math.hypot(at.x - p.x, at.y - p.y) < 60;
      this.arrow.setVisible(!near);
      this.pointer.setVisible(false);
      if (near) return;
      const lift = g.id === 'buyTree' || g.id === 'save' ? 112 : g.id === 'pick' || g.id === 'grow' ? 128 : g.id === 'buyStand' || g.id === 'hire' ? 112 : g.id === 'wake' || g.id === 'naughty' ? 165 : g.id === 'fix' ? 265 : g.id === 'load' ? 185 : g.id === 'stock' ? 40 : 50;
      this.arrow.setPosition(at.x, at.y - lift + Math.sin(time / 180) * 8);
      const v = this.cameras.main.worldView;
      if (at.x < v.x || at.x > v.right || at.y - 40 < v.y || at.y > v.bottom) {   // off screen: small arrow beside the cat
        const a = Math.atan2(at.y - p.y, at.x - p.x);
        this.pointer.setVisible(true).setPosition(p.x + Math.cos(a) * 85, p.y - 45 + Math.sin(a) * 85).setRotation(a - Math.PI / 2);
      }
    }

    // ------------------------------------------------------------ effects
    fly(key, from, to, scale = 0.7, delay = 0) {
      const i = this.pic(key, from.x, from.y, scale).setDepth(4000), spin = Math.random() * 300 - 150, mid = Math.min(from.y, to.y) - 50, o = { t: 0 };
      this.tweens.add({ targets: o, t: 1, duration: 260, delay, onUpdate: () => {
        const t = o.t, u = 1 - t;
        i.setPosition(from.x + (to.x - from.x) * t, u * u * from.y + 2 * u * t * mid + t * t * to.y).setAngle(spin * t);
      }, onComplete: () => i.destroy() });
    }
    puff(x, y) {
      const i = this.pic('puff', x + Math.random() * 10 - 5, y + 2, 0.6).setOrigin(0.5).setDepth(3);
      this.tweens.add({ targets: i, alpha: 0, scale: 0.7, y: y - 9, duration: 380, onComplete: () => i.destroy() });
    }
    /** Leaves fall from a tree, or soil is thrown up (up < 0) when digging. */
    bits(key, x, y, depth, up) {
      for (let k = 0; k < 4; k++) {
        const i = this.pic(key, x, y, 0.9).setDepth(depth).setAngle(Math.random() * 360), dx = Math.random() * 70 - 35, time = up ? 420 : 750 + Math.random() * 250;
        this.tweens.add({ targets: i, x: x + dx, angle: i.angle + 200, duration: time });
        if (up) this.tweens.add({ targets: i, y: y + up * (0.5 + Math.random() * 0.6), duration: time / 2, ease: 'Quad.out', yoyo: true, onComplete: () => i.destroy() });
        else { this.tweens.add({ targets: i, y: y + 35 + Math.random() * 20, duration: time, ease: 'Sine.in' }); this.tweens.add({ targets: i, alpha: 0, delay: time - 300, duration: 300, onComplete: () => i.destroy() }); }
      }
    }
    burst(x, y, key, n, r = 90) {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 6.283 + Math.random() * 0.5, i = this.pic(key, x, y, 0.8).setOrigin(0.5).setDepth(4500);
        this.tweens.add({ targets: i, x: x + Math.cos(a) * r * (0.6 + Math.random() * 0.5), y: y + Math.sin(a) * r * 0.8, alpha: 0, angle: 180, duration: 600, ease: 'Quad.out', onComplete: () => i.destroy() });
      }
    }
    float(x, y, t, color) {
      const i = this.text(x, y, t, 28, color).setStroke('#ffffff', 7).setDepth(4600);
      this.tweens.add({ targets: i, y: y - 55, alpha: 0, delay: 250, duration: 800, onComplete: () => i.destroy() });
    }
    pop(img) { const s = img.scaleX; img.setScale(0); this.tweens.add({ targets: img, scale: s, duration: 450, ease: 'Back.out' }); }

    on(e) {
      // the one who picks or stocks: the owner, or a helper (she works without sounds)
      const p = this.sim.player, who = e.w || p, cat = e.w ? this.workers[e.w.i] : this.owner, hand = { x: who.x, y: cat.top }, sfx = CM.Sound;
      if (e.type === 'pick') {
        const v = this.farms[e.f].trees[e.tree], f = v && v.fruit[e.slot], B = e.cow && e.cow.def.pail;
        if (e.machine) { const O = e.machine.def.output; cat.reachTo(O.x, O.y - 60); this.fly('icecream', { x: O.x, y: O.y - 60 }, hand, 0.9); }
        if (B) { cat.reachTo(B.x, B.y - 40); this.fly(C.farms[e.f].id, { x: B.x, y: B.y - 42 }, hand, 0.9); }
        if (f) {
          v.shake = v.dug ? 5 : 3;
          cat.reachTo(f.x, f.y);
          if (v.dug) this.bits('dirt', f.x, f.y, 3.5, -46); else this.bits('leaf', f.x, f.y, v.img.depth + 2, 0);
          this.fly(C.farms[e.f].id, f, hand, 0.9);
        }
        if (!e.w) sfx.play('pick', p.carry);
      }
      if (e.type === 'stock') { const S = C.farms[e.f].stand; if (!who.moving) cat.look(who.y > S.y - 10 ? 'back' : 'side', S.x - who.x); cat.toss(); this.fly(C.farms[e.f].id, hand, this.slot(e.f, e.index), 0.8); if (!e.w) sfx.play('stock', e.index); }
      const barn = e.cow && this.farms[e.cow.f].stalls[e.cow.i];
      if (e.type === 'feed') { const T = e.cow.def.trough; if (!who.moving) cat.look('side', T.x - who.x || 1); cat.toss(); this.fly(C.farms[e.f].id, hand, { x: T.x, y: T.y - 40 }, 0.8); if (!e.w) sfx.play('stock', e.cow.feed); }
      if (e.type === 'trash') { const T = C.trash; this.canOpen = this.time.now + 450; cat.look(who.y > T.y ? 'back' : who.y < T.rect.y ? 'front' : 'side', T.x - who.x || 1); cat.toss(); this.fly(C.farms[e.f].id, hand, { x: T.x, y: T.y - 56 }, 0.8); this.canHit = this.time.now; if (!e.w) sfx.play('trash'); }
      if (e.type === 'load') { const V = this.farms[e.machine.f], q = V.at(e.key === 'apples' ? 63 : 145, 20); if (!who.moving) cat.look('back'); cat.toss(); this.fly(C.farms[e.f].id, hand, q, 0.8); if (!e.w) sfx.play('stock', e.machine[e.key]); }
      if (e.type === 'iced') { const O = e.machine.def.output; this.fly('icecream', { x: e.machine.x - 22, y: e.machine.y - 45 }, { x: O.x, y: O.y - 60 }, 0.8); this.burst(O.x, O.y - 65, 'spark', 8, 55); sfx.play('milk'); }
      if (e.type === 'broke') { this.burst(e.machine.x - 20, e.machine.y - 100, 'puff', 10, 90); sfx.play('broke'); }
      if (e.type === 'fixed') { this.owner.hop(); this.burst(e.machine.x, e.machine.y - 90, 'spark', 14, 120); this.float(e.machine.x, e.machine.y - 200, 'Repaired!', '#23803c'); sfx.play('fixed'); }
      if (e.type === 'milk') { const c = e.cow, B = c.def.pail; barn.cow.happy = 0.9; this.fly('milk', { x: c.x + 10, y: c.y - 30 }, { x: B.x, y: B.y - 42 }, 0.8); this.burst(B.x, B.y - 50, 'spark', 6, 46); sfx.play('milk'); }
      if (e.type === 'take') { const a = this.actors.get(e.c.id), q = this.slot(e.f, e.index); if (a) a.reachTo(q.x, q.y); this.fly(C.farms[e.f].id, q, { x: e.c.x + 18, y: e.c.y - 32 }, 0.7); }
      if (e.type === 'pay') { if (this.time.now - (this.lastBill || 0) > 70) { this.lastBill = this.time.now; this.fly('cash', { x: p.x, y: p.y - 60 }, { x: e.pad.x, y: e.pad.y }); } sfx.play('pay'); }
      if (e.type === 'sale') {
        const h = this.pic('heart', e.c.x, e.c.y - 130).setOrigin(0.5).setDepth(4600);
        this.tweens.add({ targets: h, y: h.y - 50, alpha: 0, delay: 300, duration: 700, onComplete: () => h.destroy() });
        const buyer = this.actors.get(e.c.id); if (buyer) buyer.hop();
        this.fly('cash', { x: e.c.x, y: e.c.y - 60 }, { x: C.register.x - 40, y: C.register.y - 95 }); sfx.play('sale');
      }
      if (e.type === 'collect') {
        for (let k = 0; k < Math.min(6, Math.ceil(e.amount / 5)); k++) this.fly('cash', { x: C.register.x - 40, y: C.register.y - 95 }, { x: p.x, y: p.y - 60 }, 0.7, k * 45);
        this.float(p.x, this.owner.top - 20, '+$' + e.amount, '#23803c'); this.owner.hop(); sfx.play('collect'); CM.Hud.bump();
      }
      if (e.type === 'bought') {
        const v = this.farms[e.pad.f], S = v.def.stand;
        this.drawFarms(this.time.now, 0);
        const cow = e.pad.kind === 'tree' && v.trees[v.trees.length - 1].cow;
        if (cow) { cow.jump = 1; cow.happy = 1.5; this.burst(e.pad.x, e.pad.y - 60, 'spark', 16, 130); sfx.play('moo'); }
        else if (e.pad.kind === 'tree') { this.pop(v.trees[v.trees.length - 1].img); this.burst(e.pad.x, e.pad.y - 50, 'spark', 12); }
        else if (e.pad.kind === 'worker') { const a = this.workers[e.pad.w], w = this.sim.workers[e.pad.w]; a.look('front'); a.jump(); this.burst(w.x, w.y - 60, 'spark', 14, 120); CM.Hud.toast(w.def.name + ' hired!', { cashier: 'She sells, you collect the cash', milker: 'She feeds the cow and brings the milk', icer: 'She makes ice cream, you repair the machine' }[w.def.job] || `She picks ${v.def.crop} and fills the stand`); }
        else { v.stand.setAlpha(1); this.pop(v.stand); this.burst(S.x, S.y - 70, 'spark', 14, 130); }
        this.owner.look('front'); this.owner.jump(); sfx.play('bought'); CM.saveNow();
      }
      if (e.type === 'upgrade' && e.machine) { this.burst(e.machine.x, e.machine.y - 90, 'spark', 14, 130); this.float(e.machine.x, e.machine.y - 200, 'Level ' + e.level + '!', '#e8405f'); }
      else if (e.type === 'upgrade' && e.cow) for (const c of this.sim.cows) { const q = this.farms[c.f].stalls[c.i].cow; q.jump = 1; q.happy = 1.4; this.burst(c.x, c.y - 70, 'spark', 14, 130); this.float(c.x, c.y - 150, 'Level ' + e.level + '!', '#e8405f'); }
      else if (e.type === 'upgrade') { cat.look('front'); cat.jump(); this.burst(who.x, who.y - 60, 'spark', 14, 120); this.float(who.x, cat.top - 20, 'Level ' + e.level + '!', '#e8405f'); }
      if (e.type === 'sleep') sfx.play('sleep');
      if (e.type === 'wake' && e.cow) { this.owner.hop(); barn.cow.jump = 1; barn.cow.happy = 1; this.burst(e.cow.x, e.cow.y - 70, 'spark', 12, 110); sfx.play('moo'); }
      else if (e.type === 'wake') { this.owner.hop(); cat.look('front'); cat.jump(); this.burst(who.x, who.y - 60, 'spark', 12, 100); sfx.play('wake'); }
      if (e.type === 'naughty') { CM.Hud.toast('Naughty cat!', 'It throws things off your tables. Chase it away!'); sfx.play('naughty'); }
      if (e.type === 'throw') {
        const q = this.slot(e.f, e.index), S = C.farms[e.f].stand; if (this.bad) this.bad.rig.reachTo(q.x, q.y, 0.4);
        this.drop(C.farms[e.f].id, q, { x: S.x - 130 + Math.random() * 260, y: S.y + 45 + Math.random() * 75 }); sfx.play('throw');
      }
      if (e.type === 'chased') {
        const n = e.n; this.owner.hop(); this.burst(n.x, n.y - 60, 'puff', 10, 80); this.float(p.x, this.owner.top - 20, e.reward ? '+$' + e.reward : 'Shoo!', e.reward ? '#23803c' : '#e8405f'); sfx.play('shoo');
        if (e.reward) { CM.Hud.toast('You caught a naughty cat!', `It wanted to throw your things on the floor. +$${e.reward}`); sfx.play('collect'); CM.Hud.bump(); }
        else CM.Hud.toast('Well done!', n.thrown ? `The naughty cat threw ${n.thrown} ${n.thrown > 1 ? 'things' : 'thing'} on the floor` : 'You caught it before it did anything');
      }
      if (e.type === 'gone') { const a = this.actors.get(e.c.id); if (a) a.destroy(); this.actors.delete(e.c.id); }
      if (e.type === 'level') { CM.Hud.level(e.level, this.sim, e.f); this.burst(p.x, p.y - 60, 'spark', 18, 170); sfx.play('level'); }
    }
  };
})(globalThis.CM);
