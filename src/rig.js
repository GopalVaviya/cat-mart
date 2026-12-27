// Jointed characters: head, body, arms, legs and tail are separate pictures, moved every frame.
// Local space: feet at 0,0, up is negative, side view looks right (the whole puppet is mirrored to look left).
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const sin = Math.sin, cos = Math.cos, PI = Math.PI, abs = Math.abs, RAD = PI / 180;
  const ease = (k, dt) => 1 - Math.exp(-dt * k);

  CM.Rig = class {
    constructor(scene, who, scale) {
      this.scene = scene; this.who = who; this.k = scale; this.def = CM.WHO[who];
      this.owner = !!this.def.cloth;   // shop cats (owner, helper) carry on the head and have a long tail; customers have a basket
      this.view = 'front'; this.want = 1; this.face = 1;     // want / face: -1 looks left, 1 right (face eases, so she turns instead of flipping)
      this.phase = 0; this.go = 0; this.idle = 0; this.t = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.happy = 0;
      this.lag = 0; this.lagV = 0; this.last = null; this.act = null; this.hand = 1; this.items = []; this.squash = 0; this.sleep = false; this.doze = 0;
      this.shadow = scene.pic('shadow', 0, 0).setDepth(2);
      const p = (key) => { const a = CM.ART[key]; return scene.pic(key, 0, 0).setOrigin(a.ox / a.w, a.oy / a.h); };
      const P = this.p = {};
      this.root = scene.add.container(0, 0);
      const W = who + '_';
      if (this.owner) { P.tail = []; for (const c of ['line', 'fur']) for (let i = 0; i < 14; i++) P.tail.push(p(W + (c === 'fur' && i > 10 ? 'tail_tip' : 'tail_' + c))); } else P.tail = [p(W + 'tail')];
      Object.assign(P, { legA: p(W + 'leg'), legB: p(W + 'leg'), armA: p(W + 'arm'), body: p(W + 'body_front'), armB: p(W + 'arm'), head: p(W + 'head_front'), reach: p(W + 'reach') });
      if (this.owner) Object.assign(P, { holdA: p(W + 'hold'), holdB: p(W + 'hold'), tray: p('tray') });
      else Object.assign(P, { back: p('basket_back'), basket: p('basket_front') });
      this.stack = scene.add.container(0, 0);
      this.order();
    }

    /** Drawing order inside the puppet, by view. */
    order() {
      const P = this.p, v = this.view, r = this.root;
      r.removeAll();
      const bag = this.owner ? [P.tray, this.stack] : [P.back, this.stack, P.basket];
      const hold = this.owner ? [P.holdA, P.holdB] : [];
      if (v === 'back') r.add([...(this.owner ? [] : bag), P.legA, P.legB, P.armA, P.armB, P.body, ...P.tail, ...hold, P.head, ...(this.owner ? bag : []), P.reach]);
      else if (v === 'side') r.add([P.armA, ...P.tail, P.legA, P.legB, P.body, ...(this.owner ? [] : bag), P.armB, ...hold, P.head, ...(this.owner ? bag : []), P.reach]);
      else r.add([...P.tail, P.legA, P.legB, P.body, P.armA, P.armB, ...hold, P.head, ...bag, P.reach]);
    }
    look(view, dir = 1) {
      if (view !== this.view) { this.view = view; this.squash = 1; this.order(); }
      this.want = view === 'side' ? (dir < 0 ? -1 : 1) : 1;
      if (view !== 'side' && this.face < 0) this.face = 0.4;
    }

    // ---- actions
    /** One paw reaches to a point in the world (picking fruit, taking from the stand). */
    reachTo(x, y, dur = 0.34) { this.hand = -this.hand; this.act = { type: 'reach', t: 0, dur, x, y }; }
    toss() { this.act = { type: 'toss', t: 0, dur: 0.2 }; }
    jump() { this.act = { type: 'jump', t: 0, dur: 0.75 }; this.happy = 1.4; }
    hop() { if (!this.act) this.act = { type: 'hop', t: 0, dur: 0.34 }; this.happy = 0.9; }

    /** o: {x, y, dx, dy}; list: pictures of the things held; busy: selling at the register; quick: steps faster (1 = normal). */
    update(o, list, dt, moving, busy = false, quick = 1) {
      const count = list.length;
      const P = this.p, k = this.k, W = this.who + '_', own = this.owner;
      dt = Math.min(dt, 0.05);
      if (moving) { if (abs(o.dx) > 0.38) this.look('side', o.dx); else this.look(o.dy < 0 ? 'back' : 'front'); }
      const vx = this.last && dt ? (o.x - this.last) / dt : 0; this.last = o.x;
      this.t += dt; this.idle = moving || this.act || busy ? 0 : this.idle + dt; this.happy -= dt;
      this.go += ((moving ? 1 : 0) - this.go) * ease(14, dt);
      this.face += (this.want - this.face) * ease(26, dt);
      this.squash *= 1 - ease(14, dt);
      this.phase += dt * quick * (this.def.pace || (own ? 15.5 : 11)) * Math.max(this.go, 0.02);
      if (own && this.idle > 1.4 && this.view !== 'front') this.look('front');

      this.doze += ((this.sleep ? 1 : 0) - this.doze) * ease(6, dt);
      if (this.sleep) { this.idle = 0; this.act = null; if (this.view !== 'front') this.look('front'); }
      const go = this.go, ph = this.phase, s = sin(ph), c = cos(ph), side = this.view === 'side', t = this.t;
      const breath = sin(t * 2.7) * (1 - go);
      let bob = abs(s) * 5 * go, sy = 1 + (abs(s) - 0.45) * 0.07 * go + breath * 0.012 - this.squash * 0.08, lean = side ? 7 * go : 0, headA = (side ? -5 : 0) * go + sin(ph - 0.6) * (side ? 2.5 : 3) * go, headY = 0;
      let armA = side ? s * 46 * go : 8 + s * 20 * go, armB = side ? -s * 46 * go : -8 + s * 20 * go;
      const sway = side ? 0 : s * 2.2 * go;

      if (this.doze > 0.01) { const z = this.doze; bob -= 13 * z; sy += (sin(t * 1.6) * 0.025 - 0.03) * z; headA += (15 + sin(t * 1.6) * 3) * z; headY += (5 + sin(t * 1.6) * 1.5) * z; }   // sits down, head nodding

      // ---- current action
      const a = this.act; let reach = 0, wave = 0, tip = 0, cheer = false;
      if (a) {
        a.t += dt; const q = Math.min(1, a.t / a.dur), w = sin(q * PI);
        if (a.type === 'reach' && a.y > o.y - 45) { reach = Math.min(1, w * 1.35); sy -= 0.13 * w; headY = 3 * w; }   // bends down to dig
        else if (a.type === 'reach') { reach = Math.min(1, w * 1.35); bob += 4 * w; sy += 0.07 * w; headA += Math.max(-7, Math.min(7, (a.x - o.x) * 0.2)) * (this.want < 0 ? -1 : 1) * w; }
        if (a.type === 'toss') { sy -= 0.05 * w; headY = 2 * w; tip = 9 * w; }
        if (a.type === 'hop') { bob += 13 * w; sy += 0.05 * w; }
        if (a.type === 'jump') {   // crouch, leap, land
          const u = q < 0.18 ? 0 : (q - 0.18) / 0.82;
          bob += abs(sin(u * PI * 2)) * (u < 0.5 ? 40 : 16); sy += q < 0.18 ? -0.16 * sin(q / 0.18 * PI) : 0.06 * w;
          cheer = !count && own;
        }
        if (q >= 1) this.act = null;
      }
      if (busy && !count) { armA = 58 + sin(t * 17) * 20; armB = -58 + sin(t * 17) * 20; headY = 1.5 + sin(t * 17) * 1; }
      if (this.idle > 1.6) headA += sin(t * 0.9) * 4;
      if (own && !count && this.idle > 4 && (this.idle - 4) % 7 < 1.5) { wave = 1; this.happy = Math.max(this.happy, 0.1); }   // waves at you when bored
      if (!own && !moving && !a) { headA += sin(t * 1.7) * 2; }

      // ---- place the parts
      const turn = (this.face < 0 ? -1 : 1) * Math.max(0.55, abs(this.face)), sx = 1 - (sy - 1) * 0.8 + this.squash * 0.1;
      this.root.setPosition(o.x, o.y).setScale(k * turn * sx, k * sy).setDepth(o.y).setAngle(0);
      this.shadow.setPosition(o.x, o.y).setScale(k * (0.86 - Math.min(0.3, bob * 0.008)) / CM.RES);
      const set = (i, x, y, ang = 0, fx = 1, fy = 1) => i.setPosition(x, y).setAngle(ang).setScale(fx / CM.RES, fy / CM.RES);
      const L = lean * RAD, at = (x, y) => ({ x: x * cos(L) - (y + 12) * sin(L) + sway, y: x * sin(L) + (y + 12) * cos(L) - 12 - bob });   // point on the leaning body

      if (side) {
        CM.tex(P.legA, W + 'legside'); CM.tex(P.legB, W + 'legside');
        const air = this.act && this.act.type !== 'reach' ? Math.max(0, bob) : 0;
        set(P.legA, 5, -21 - Math.max(0, c) * 6 * go - air, -s * 44 * go); set(P.legB, -5, -21 - Math.max(0, -c) * 6 * go - air, s * 44 * go);
      } else {
        CM.tex(P.legA, W + 'leg'); CM.tex(P.legB, W + 'leg');
        const air = Math.max(0, bob - abs(s) * 5 * go), u = Math.max(0, s) * go, v = Math.max(0, -s) * go;
        set(P.legA, -10, -21 - u * 9 - air, 0, 1, 1 - u * 0.12); set(P.legB, 10, -21 - v * 9 - air, 0, 1, 1 - v * 0.12);
      }
      const b = at(0, -12); CM.tex(P.body, W + 'body_' + this.view); set(P.body, b.x, b.y, lean + sway * 0.9);
      const h = at(side ? 2 : 0, -54); set(P.head, h.x + sway * 0.4, h.y + headY - breath * 0.8 + sin(ph * 2 - 0.9) * 1.6 * go, headA);
      this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 3.4;
      CM.tex(P.head, W + 'head_' + this.view + (this.view === 'back' ? '' : this.sleep ? '_blink' : this.happy > 0 ? '_happy' : this.blink < 0 ? '_blink' : ''));
      const sA = at(side ? 7 : -19, -48), sB = at(side ? -5 : 19, -48);
      set(P.armA, sA.x, sA.y, armA + lean); set(P.armB, sB.x, sB.y, armB + lean, side ? 1 : -1);

      // reaching / waving paw
      const tx = a ? (a.x - o.x) / (k * turn) : 0, useB = wave || (abs(tx) > 14 ? tx > 0 : this.hand > 0);   // the paw nearest to the target
      let holdA = own && !this.sleep && (count > 0 || cheer), holdB = holdA;
      P.reach.setVisible(reach > 0.02 || wave > 0);
      if (P.reach.visible) {
        const m = useB ? 1 : -1, from = at(m * 23, -46);
        if (reach) {   // the arm goes out beside the head, never across the face
          const lx = tx - from.x, ly = (a.y - o.y) / k - from.y, ang = Math.max(26, Math.min(150, m * Math.atan2(lx, -ly) / RAD));
          set(P.reach, from.x, from.y, m * ang, 1, Math.max(0.95, Math.min(1.35, Math.hypot(lx, ly) / 58)) * (0.45 + 0.55 * reach));
        } else set(P.reach, sB.x, sB.y, 38 + sin(t * 13) * 17, 1, 0.98);
        if (useB || wave) holdB = false; else holdA = false;
      }
      const full = own && !this.sleep && (count > 0 || cheer);
      P.armA.setVisible(!full && !(P.reach.visible && !useB && !wave));
      P.armB.setVisible(!full && !(P.reach.visible && (useB || wave)));

      // what she carries leans back when she runs and swings when she stops
      this.lagV += ((-vx * 0.03 - this.lag) * 130 - this.lagV * 12) * dt; this.lag += this.lagV * dt;
      const lag = Math.max(-14, Math.min(14, this.lag)) * (turn < 0 ? -1 : 1);
      while (this.items.length < count) { const i = this.scene.pic(list[this.items.length], 0, 0); i.age = this.ready ? 0 : 1; this.items.push(i); this.stack.add(i); }
      while (this.items.length > count) this.items.pop().destroy();
      this.items.forEach((it, i) => CM.tex(it, list[i]));
      this.ready = true;
      const pop = (i) => { i.age += dt; const u = Math.max(0, Math.min(1, (i.age - 0.22) / 0.16)); return u < 1 ? u * (1 + sin(u * PI) * 0.45) : 1; };   // appears when the flying one lands
      let high = this.def.top;
      if (own) {
        const T = { x: h.x + sway, y: h.y - 66 + headY };
        P.tray.setVisible(count > 0); P.holdA.setVisible(holdA); P.holdB.setVisible(holdB);
        set(P.tray, T.x, T.y, lag * 0.5 + tip * 0.4); const w = cheer ? sin(t * 24) * 7 : 0; set(P.holdA, h.x - 20, sA.y + 2, -w, -1, 0.99); set(P.holdB, h.x + 20, sB.y + 2, w, 1, 0.99);
        this.items.forEach((it, i) => {
          const row = Math.floor(i / 3), col = i % 3, z = pop(it) * 0.76;
          it.setPosition(T.x + (col - 1) * 24 + (row % 2 ? 5 : -5) + lag * row * 0.75, T.y - 17 - row * 19 + sin(ph * 2 - row * 0.5) * row * 0.7 * go).setScale(z / CM.RES).setAngle((i * 47) % 30 - 15 + lag);
        });
        if (count) high = 134 + Math.ceil(count / 3) * 19 + 8;
      } else {
        const g = side ? { x: b.x + 14, y: b.y - 17 } : { x: b.x + (this.view === 'back' ? 26 : 25), y: b.y - 18 }, sw = (side ? s * 9 : s * 5) * go + lag * 0.6;
        set(P.back, g.x, g.y, sw); set(P.basket, g.x, g.y, sw);
        this.stack.setPosition(g.x, g.y).setAngle(sw);
        this.items.forEach((it, i) => it.setPosition([-8, 8, 0, -1][i], [15, 15, 7, -2][i]).setScale(pop(it) * 0.5 / CM.RES).setAngle(i * 25 - 20));
      }

      // tail
      if (own) {
        const base = side ? { x: b.x - 15, y: b.y - 8 } : { x: b.x + (this.view === 'back' ? 0 : 13), y: b.y - 7 };
        let x = base.x, y = base.y, ang = (side ? -150 : this.view === 'back' ? 35 : 72) * RAD;   // 0 = up, clockwise
        const curl = side ? 1 : -1, wag = sin(t * (go > 0.5 ? 9 : 2.2)) * (0.1 + go * 0.06);
        for (let i = 0; i < 14; i++) {
          const r = 0.5 - i * 0.008; set(P.tail[i], x, y, 0, r + 0.2, r + 0.2); set(P.tail[i + 14], x, y, 0, r, r);
          ang += curl * (side ? 0.15 : 0.1) + wag * (0.6 + i * 0.14) + (i > 8 ? -curl * 0.24 : 0);
          x += sin(ang) * 4.1; y -= cos(ang) * 4.1;
        }
      } else {
        const tl = this.def.tail, w = tl === 'dog' ? sin(t * 14) * 16 : tl === 'fox' ? sin(t * 3 + ph) * 8 : 0;
        if (this.view === 'back') set(P.tail[0], b.x, b.y - (tl === 'puff' ? 13 : 8), w + (tl === 'puff' ? 0 : 14)); else if (side) set(P.tail[0], b.x - 20, b.y - 11, w - (tl === 'puff' ? 0 : 42), -1); else set(P.tail[0], b.x + 15, b.y - 8, w + (tl === 'puff' ? 0 : 42));
      }
      this.top = o.y - (high + bob) * k * sy;
      this.chest = { x: o.x, y: o.y - 40 * k };
      return ph;
    }
    destroy() { this.shadow.destroy(); this.root.destroy(true); this.items = []; if (this.bubble) this.bubble.destroy(); }
  };
})(globalThis.CM);
