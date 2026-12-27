// Game rules only: no drawing, no browser. The scene draws this; the tests play it.
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const C = CM.CFG, F = C.farms;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const distRect = (p, r) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));
  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
  /** Saved stamina: whoever slept (or broke) goes on doing so after a reload. Older saves have none: full. */
  const rest = (d, full) => { const asleep = !!d.asleep; return { asleep, energy: asleep ? 0 : typeof d.energy === 'number' && Number.isFinite(d.energy) ? Math.max(0, Math.min(full, d.energy)) : full }; };
  const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);

  const MAX_LEVEL = 1 + sum(F, (f) => f.plots.length);

  /** The farm of each plant in the order the level links buy them. Fixed, so a new price never changes what a link opens. */
  const ORDER = [0, 0, 0, 1, 2, 0, 1, 2, 1, 1, 3];
  /** The state a player has when a level begins (used by ?le=N): N-1 plants in that order, with the stands they need and usual upgrades. */
  function levelState(level) {
    const n = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level) || 1));
    if (n === 1) return { cash: C.startCash, farms: [] };
    const farms = F.map(() => ({ trees: 0, stand: false, stock: 0 }));
    const workers = C.workers.map(() => ({ hired: false, carry: 0, level: 1 })), owner = { level: 1 };
    const train = (who, def, price) => { while (def.levels[who.level] && def.levels[who.level].price <= price) who.level++; };
    for (let k = 1; k < n; k++) {
      const i = ORDER[k - 1], next = { i, plot: F[i].plots[farms[i].trees] };
      if (k > 1) train(owner, C.player, next.plot.price / 2);
      C.workers.forEach((w, i) => { if (workers[i].hired) train(workers[i], w, next.plot.price / 2); if (farms[w.after.farm].stand && farms[w.after.farm].trees >= w.after.plants && w.price <= next.plot.price) workers[i].hired = true; });
      F.forEach((f, i) => { if (f.animal && farms[i].trees) train(farms[i].cow = farms[i].cow || { level: 1 }, f.animal, next.plot.price / 2); });
      farms[next.i].trees++;
      farms[next.i].stand = true;
    }
    return { cash: 0, farms, workers, owner, stats: n > 2 ? { picked: 20, stocked: 20, sold: 20, earned: 100, fed: farms[2] && farms[2].trees, milked: farms[2] && farms[2].trees, iced: farms[3] && farms[3].trees } : {} };
  }

  class Sim {
    constructor(saved = levelState(1), rng = Math.random) {
      const s = saved || {};
      this.rng = rng;
      this.events = [];
      this.time = 0;
      this.cash = int(s.cash, 0, 1e9);
      // saves made before potatoes existed kept one tree count and one stand
      const old = Array.isArray(s.farms) ? s.farms : [{ trees: s.trees, stand: s.stand, stock: s.stock }];
      this.cows = []; this.machines = [];
      this.farms = F.map((def, i) => ({ i, def, trees: [], stand: { owned: false, stock: 0 } }));
      for (const f of this.farms) {
        const d = old[f.i];
        if (!d || !this.open(f)) break;
        for (let k = int(d.trees, 0, f.def.plots.length); k > 0; k--) this.plant(f, 0.6);
        if (f.def.animal && f.trees[0]) {
          for (const c of f.trees) {   // one level for all cows
            const k = (c.i ? d.cow2 : d.cow) || {};
            c.level = int(d.cow && d.cow.level, 1, c.def.levels.length); Object.assign(c, rest(k, this.skill(c).stamina));
            c.feed = int(k.feed, 0, this.skill(c).bucket); c.milk = int(k.milk, 0, this.skill(c).bucket);
          }
        }
        if (f.def.machine && f.trees[0]) {
          const m = f.trees[0], k = d.machine || {};
          m.level = int(k.level, 1, m.def.levels.length); m.broken = !!k.broken; m.fix = m.broken ? int(k.fix * 100, 0, m.def.repair * 100) / 100 : 0; m.energy = rest({ asleep: m.broken, energy: k.energy }, this.skill(m).run).energy;
          for (const n of m.def.needs) m[n.key] = int(k[n.key], 0, this.skill(m)[n.key]);
          m.made = int(k.made, 0, this.skill(m).apples); m.mixing = !!k.mixing; m.t = m.mixing ? int(k.t * 100, 0, 99) / 100 : 0;
        }
        f.stand = { owned: !!d.stand, stock: d.stand ? int(d.stock, 0, C.stand.cap) : 0 };
      }
      this.workers = C.workers.map((def, i) => {
        const d = (Array.isArray(s.workers) && s.workers[i]) || {}, hired = !!d.hired && this.wanted(def);
        return { i, def, hired, level: hired ? int(d.level, 1, def.levels.length) : 1, carry: hired ? int(d.carry, 0, 99) : 0, item: def.job === 'icer' && d.item !== undefined ? int(d.item, 0, 3) : def.job === 'milker' && d.item === 0 ? 0 : def.farm, x: def.wait.x, y: def.wait.y, path: [], energy: 0, asleep: false, slept: 0, timer: 0, tree: null, drop: false, dx: 0, dy: 1, moving: false };
      });
      for (const w of this.workers) { Object.assign(w, rest((w.hired && s.workers[w.i]) || {}, this.skill(w).stamina)); if (w.asleep && w.def.post) { w.x = w.def.post.x; w.y = w.def.post.y; } }
      this.paid = {};
      for (const p of this.pads()) this.paid[p.id] = int(s.paid && s.paid[p.id], 0, p.price - 1);
      this.counterCash = int(s.counterCash, 0, 1e9);
      this.stats = { picked: 0, stocked: 0, sold: 0, earned: 0, woken: 0, fed: 0, milked: 0, iced: 0, fixed: 0, thrown: 0, chased: 0 };
      for (const k in this.stats) this.stats[k] = int(s.stats && s.stats[k], 0, 1e9);
      const held = Array.isArray(s.held) ? s.held.map((h) => int(h, 0, F.length - 1)) : Array(int(s.carry, 0, 99)).fill(0);
      // held = farm numbers of what she carries, bottom to top
      this.player = { x: C.player.x, y: C.player.y, def: C.player, level: int(s.owner && s.owner.level, 1, C.player.levels.length), held: held.slice(0, 20), get carry() { return this.held.length; }, dx: 0, dy: 1, moving: false };
      this.customers = [];
      this.spots = F.map((f) => f.stand.spots.map(() => null));
      this.line = [];
      this.nextId = 1;
      this.spawnIn = 1;
      this.naughty = null;   // the naughty cat while it is in the shop
      this.naughtyIn = Number.isFinite(s.naughtyIn) ? Math.max(1, Math.min(300, s.naughtyIn)) : this.nextVisit();
      this.timers = { trash: 0, stuck: 0, pick: 0, drop: 0, pad: 0, serve: 0 };
      this.onPad = null;
      this.payCarry = 0;
    }

    emit(type, data) { this.events.push(Object.assign({ type }, data)); }
    drain() { const e = this.events; this.events = []; return e; }

    get plants() { return sum(this.farms, (f) => f.trees.length); }
    /** 1 + plants that have a stand to sell from. */
    get level() { return 1 + sum(this.farms, (f) => (f.stand.owned ? f.trees.length : 0)); }
    /** What a cat (the owner or a helper) can do at her level: { speed, carry }. */
    skill(cat) { return cat.def.levels[cat.level - 1]; }
    get carryCap() { return this.skill(this.player).carry; }

    /** Upgrades can be bought once the shop sells: before that she needs her money for the first tree and stand. */
    get canUpgrade() { return this.level >= 2; }
    /** Everything in the upgrade panel. next = null at the highest level. */
    upgrades() {
      if (!this.canUpgrade) return [];
      return [['owner', this.player], ...this.workers.filter((w) => w.hired).map((w) => [w.def.id, w]), ...this.cows.slice(0, 1).map((c) => ['cow', c]), ...this.machines.map((m) => ['machine', m])].map(([id, cat]) => {
        const next = cat.def.levels[cat.level] || null;
        return { id, cat, level: cat.level, now: this.skill(cat), next, can: !!next && this.cash >= next.price };
      });
    }
    upgrade(id) {
      const u = this.upgrades().find((q) => q.id === id);
      if (!u || !u.can) return false;
      this.cash -= u.next.price;
      for (const cat of this.cows.includes(u.cat) ? this.cows : [u.cat]) {   // the cows go up together
        cat.level++;
        if (cat !== this.player) cat.energy += (u.next.stamina || u.next.run) - (u.now.stamina || u.now.run);
      }
      this.emit('upgrade', { id, machine: this.machines.includes(u.cat) ? u.cat : undefined, w: this.workers.includes(u.cat) ? u.cat : undefined, cow: this.cows.includes(u.cat) ? u.cat : undefined, level: u.cat.level });
      return true;
    }
    full(f) { return f.stand.owned && f.trees.length === f.def.plots.length; }
    /** Can this farm be bought from yet? */
    open(f) { if (f.i === 0) return true; const q = this.farms[f.i - 1]; return q.stand.owned && q.trees.length >= f.def.after && (!f.def.also || this.farms[f.def.also.farm].trees.length >= f.def.also.plants); }
    /** Can this helper be hired yet? */
    wanted(def) { const f = this.farms[def.after.farm]; return f.stand.owned && f.trees.length >= def.after.plants; }
    selling(f) { return f.stand.owned && f.trees.length > 0; }

    save() {
      // What customers still hold goes back on the stands, so closing the game never eats it (up to the stand's capacity).
      const back = F.map(() => 0);
      for (const c of this.customers) if (c.state !== 'out') for (const o of c.orders) back[o.f] += o.has;
      return {
        v: 1, cash: this.cash, held: [...this.player.held],
        farms: this.farms.map((f) => ({ trees: f.trees.length, stand: f.stand.owned, stock: Math.min(C.stand.cap, f.stand.stock + back[f.i]), cow: f.def.animal && f.trees[0] ? { level: f.trees[0].level, feed: f.trees[0].feed, milk: f.trees[0].milk, energy: f.trees[0].energy, asleep: f.trees[0].asleep } : undefined, cow2: f.def.animal && f.trees[1] ? { feed: f.trees[1].feed, milk: f.trees[1].milk, energy: f.trees[1].energy, asleep: f.trees[1].asleep } : undefined, machine: f.def.machine && f.trees[0] ? { level: f.trees[0].level, apples: f.trees[0].apples, milk: f.trees[0].milk, made: f.trees[0].made, mixing: f.trees[0].mixing, t: f.trees[0].t, broken: f.trees[0].broken, fix: f.trees[0].fix, energy: f.trees[0].energy } : undefined })),
        workers: this.workers.map((w) => ({ hired: w.hired, carry: w.carry, level: w.level, item: w.item, energy: w.energy, asleep: w.asleep })),
        owner: { level: this.player.level },
        naughtyIn: this.naughty ? 5 : Math.round(this.naughtyIn), counterCash: this.counterCash, paid: Object.assign({}, this.paid), stats: Object.assign({}, this.stats),
      };
    }

    plant(f, grown = 0) {
      const i = f.trees.length, P = f.def.plots[i], A = f.def.animal;
      if (A) {
        const dx = P.x - f.def.plots[0].x, dy = P.y - f.def.plots[0].y, move = (o) => Object.assign({}, o, { x: o.x + dx, y: o.y + dy }), level = this.cows.length ? this.cows[0].level : 1;
        const def = Object.assign({}, A, { trough: move(A.trough), pail: move(A.pail), rect: move(A.rect) });
        f.trees.push({ i, f: f.i, def, x: P.x, y: P.y, slots: [], level, feed: 0, milk: 0, t: 0, wait: 0, energy: A.levels[level - 1].stamina, asleep: false, slept: 0 }); this.cows.push(f.trees[i]); return;
      }
      const M = f.def.machine;
      if (M) { f.trees.push({ i, f: f.i, def: M, x: P.x, y: P.y, slots: [], level: 1, apples: 0, milk: 0, made: 0, t: 0, wait: 0, energy: M.levels[0].run, broken: false, fix: 0, busy: false, mixing: false }); this.machines.push(f.trees[i]); return; }
      f.trees.push({ i, f: f.i, x: P.x, y: P.y, slots: Array.from({ length: f.def.slots }, (_, k) => Math.max(0, grown - k * 0.25)) });
    }

    /**
     * What is for sale right now. After the first farm the stand comes before the plants: otherwise she could fill
     * her arms with something she cannot put down, and never earn the money for the stand.
     */
    pads() {
      const out = [];
      for (const f of this.farms) {
        if (!this.open(f)) break;
        const n = f.trees.length, P = f.def.plots[n], S = f.def.stand;
        if (P && (f.stand.owned || (f.i === 0 && n === 0))) out.push({ id: (f.i ? f.def.id : 'tree') + (n + 1), kind: 'tree', f: f.i, x: P.x, y: P.y, price: P.price });
        if (!f.stand.owned) out.push({ id: f.i ? f.def.id + 'Stand' : 'stand', kind: 'stand', f: f.i, x: S.pad.x, y: S.pad.y, price: S.price });
      }
      for (const w of this.workers) if (!w.hired && this.wanted(w.def)) out.push({ id: w.def.id, kind: 'worker', w: w.i, f: w.def.farm, x: w.def.pad.x, y: w.def.pad.y, price: w.def.price });
      return out;
    }
    left(pad) { return pad.price - (this.paid[pad.id] || 0); }
    /** What is still to pay. A stand counts together with its first plant, because alone it earns nothing. */
    cost(p) { return this.left(p) + (p.kind === 'stand' && !this.farms[p.f].trees.length ? F[p.f].plots[0].price : 0); }
    /** What to buy next: the cheapest. */
    next() { return this.pads().reduce((a, b) => (a && this.cost(a) <= this.cost(b) ? a : b), null); }

    solids() { return [C.register.rect, C.trash.rect, ...this.farms.filter((f) => f.stand.owned).map((f) => f.def.stand.rect), ...this.cows.map((c) => c.def.rect), ...this.machines.map((m) => m.def.rect)]; }

    update(dt, input = { x: 0, y: 0 }) {
      dt = Math.min(dt, 1);
      while (dt > 1e-9) { const s = Math.min(dt, 1 / 60); this.step(s, input); dt -= s; }
    }

    step(dt, input) {
      this.time += dt;
      this.movePlayer(dt, input);
      this.grow(dt);
      this.buy(dt);
      this.pick(dt);
      this.stock(dt);
      this.trash(dt);
      for (const w of this.workers) if (w.hired) { if (w.def.job === 'cashier') this.cashier(w, dt); else if (w.def.job === 'milker') this.milker(w, dt); else if (w.def.job === 'icer') this.icer(w, dt); else this.work(w, dt); }
      for (const c of this.cows) this.cow(c, dt);
      for (const m of this.machines) this.machine(m, dt);
      this.spawn(dt);
      for (const c of [...this.customers]) this.customer(c, dt);
      this.mischief(dt);
      this.serve(dt);
      this.collect();
    }

    // ------------------------------------------------------------ owner
    movePlayer(dt, input) {
      const p = this.player, len = Math.hypot(input.x, input.y);
      p.moving = len > 0.05;
      if (!p.moving) return;
      const k = Math.min(1, len) / len, W = C.walk, r = C.player.r, speed = this.skill(p).speed;
      p.dx = input.x / len; p.dy = input.y / len;
      const blocked = (x, y) => this.solids().some((s) => x > s.x - r && x < s.x + s.w + r && y > s.y - r / 2 && y < s.y + s.h + r / 2);
      const nx = Math.max(W.x0, Math.min(W.x1, p.x + input.x * k * speed * dt));
      const ny = Math.max(W.y0, Math.min(W.y1, p.y + input.y * k * speed * dt));
      const stuck = blocked(p.x, p.y);   // never trap her if something appears on top of her
      if (stuck || !blocked(nx, p.y)) p.x = nx;
      if (stuck || !blocked(p.x, ny)) p.y = ny;
    }

    buy(dt) {
      const pad = this.pads().find((q) => dist(this.player, q) < C.pad.r) || null;
      if ((pad && pad.id) !== this.onPad) { this.onPad = pad && pad.id; this.timers.pad = 0; this.payCarry = 0; }
      if (!pad) return;
      this.timers.pad += dt;
      if (this.timers.pad < C.pad.delay || this.cash <= 0) return;
      this.payCarry += pad.price / C.pad.payTime * dt;
      const pay = Math.min(Math.floor(this.payCarry), this.cash, this.left(pad));
      if (pay <= 0) return;
      this.payCarry -= pay;
      this.cash -= pay;
      this.paid[pad.id] = (this.paid[pad.id] || 0) + pay;
      this.emit('pay', { pad, amount: pay });
      if (this.left(pad) > 0) return;
      const before = this.level, f = this.farms[pad.f];
      delete this.paid[pad.id];
      if (pad.kind === 'tree') this.plant(f); else if (pad.kind === 'worker') this.workers[pad.w].hired = true; else f.stand.owned = true;
      this.emit('bought', { pad });
      if (this.level > before) this.emit('level', { level: this.level, f: pad.f });
    }

    grow(dt) {
      for (const f of this.farms) for (const t of f.trees) for (let i = 0; i < t.slots.length; i++) t.slots[i] = Math.min(1, t.slots[i] + dt / f.def.grow);
    }

    pick(dt) {
      this.timers.pick -= dt;
      const p = this.player;
      if (this.timers.pick > 0 || p.carry >= this.carryCap) return;
      const cow = this.cows.find((c) => c.milk > 0 && dist(p, c.def.pail) < c.def.reach);
      if (cow) {
        cow.milk--; p.held.push(cow.f); this.stats.milked++;
        this.timers.pick = C.plot.pickEvery;
        this.emit('pick', { f: cow.f, cow });
        return;
      }
      const mix = this.machines.find((m) => m.made > 0 && dist(p, m.def.output) < m.def.reach);
      if (mix) {
        mix.made--; p.held.push(mix.f); this.stats.iced++;
        this.timers.pick = C.plot.pickEvery;
        this.emit('pick', { f: mix.f, machine: mix });
        return;
      }
      const near = this.farms.flatMap((f) => f.trees).filter((t) => dist(p, t) < C.plot.reach).sort((a, b) => dist(p, a) - dist(p, b));
      for (const t of near) {
        const slot = t.slots.findIndex((g) => g >= 1);
        if (slot < 0) continue;
        t.slots[slot] = 0;
        p.held.push(t.f);
        this.stats.picked++;
        this.timers.pick = C.plot.pickEvery;
        this.emit('pick', { f: t.f, tree: t.i, slot });
        return;
      }
    }

    stock(dt) {
      this.timers.drop -= dt;
      const p = this.player;
      if (this.timers.drop > 0) return;
      for (const f of this.farms) {
        const S = f.stand, D = f.def.stand, at = p.held.lastIndexOf(f.i);
        if (!S.owned || at < 0 || S.stock >= C.stand.cap) continue;
        if (distRect(p, D.rect) > C.stand.reach && dist(p, D.pad) > C.pad.r) continue;   // beside the stand, or anywhere on its old pad
        p.held.splice(at, 1);
        S.stock++;
        this.stats.stocked++;
        this.timers.drop = C.stand.dropEvery;
        this.emit('stock', { f: f.i, index: S.stock - 1 });
        return;
      }
    }

    // ------------------------------------------------------------ trash can
    /** Is there a place for one thing of farm i: room on its stand, a hungry cow, or the machine? */
    fits(i) { const S = this.farms[i].stand; return (S.owned && S.stock < C.stand.cap) || this.cows.some((c) => c.def.eats === i && c.feed < this.skill(c).bucket) || this.machines.some((m) => m.def.needs.some((n) => n.farm === i && m[n.key] < this.skill(m)[n.key])); }
    trash(dt) {
      const p = this.player, T = this.timers;
      T.stuck = p.carry >= this.carryCap && !p.held.some((i) => this.fits(i)) ? T.stuck + dt : 0;
      if (!p.carry || p.moving || distRect(p, C.trash.rect) > C.trash.reach) { T.trash = 0; return; }
      T.trash += dt;
      if (T.trash < C.trash.delay) return;
      T.trash -= C.trash.every;
      const f = p.held.pop();
      this.stats.trashed = (this.stats.trashed || 0) + 1;
      this.emit('trash', { f });
    }

    // ------------------------------------------------------------ helper
    /** A helper or a cow falls asleep on the spot when the stamina is used up, until the owner walks up. True while asleep. */
    tired(w, dt, name = 'w') {
      if (!w.asleep) {
        w.energy -= dt;
        if (w.energy > 0) return false;
        w.energy = 0; w.asleep = true; w.slept = 0; w.moving = false;
        this.emit('sleep', { [name]: w });
      }
      w.slept += dt;
      if (w.slept < 1 || dist(this.player, w) > w.def.wakeReach) return true;
      w.asleep = false; w.energy = this.skill(w).stamina;
      this.stats.woken++;
      this.emit('wake', { [name]: w });
      return false;
    }
    /** True when she is at `to` and ready to work there; else she goes there, around everything solid. */
    goTo(w, to, there) {
      if (dist(w, to) <= 1) return w.timer <= 0;
      const end = w.path[w.path.length - 1];
      if (there || !end || end.x !== to.x || end.y !== to.y) w.path = this.route(w, to);
      return false;
    }
    /** Fill her arms at the trees, empty them at the stand, and again. */
    work(w, dt) {
      const f = this.farms[w.def.farm], S = f.stand, R = f.def.stand.rect, ripe = (t) => t.slots.some((g) => g >= 1), can = this.skill(w);
      if (this.tired(w, dt)) return;
      const there = this.walk(w, dt, can.speed);
      w.timer -= dt;
      if (!w.carry) w.drop = false;
      if (!w.drop) {
        if (!w.tree || !ripe(w.tree)) {   // the nearest ripe tree, but not the one the owner is picking from
          w.tree = f.trees.filter((t) => ripe(t) && dist(this.player, t) >= C.plot.reach).sort((a, b) => dist(w, a) - dist(w, b))[0] || null;
        }
        if (w.carry >= can.carry || (w.carry && !w.tree)) { w.drop = true; w.tree = null; }
      }
      const to = w.drop ? { x: w.def.side < 0 ? R.x - 32 : R.x + R.w + 32, y: R.y + R.h - 8 } : w.tree && { x: w.tree.x, y: w.tree.y + 12 };
      if (!to) { w.path = []; return; }
      if (!this.goTo(w, to, there)) return;
      if (w.drop) {
        if (S.stock >= C.stand.cap) return;   // full: she waits beside the stand
        w.carry--; S.stock++; this.stats.stocked++;
        w.timer = w.def.dropEvery;
        this.emit('stock', { f: f.i, index: S.stock - 1, w });
      } else {
        const slot = w.tree.slots.findIndex((g) => g >= 1);
        w.tree.slots[slot] = 0; w.carry++; this.stats.picked++;
        w.timer = w.def.pickEvery;
        this.emit('pick', { f: f.i, tree: w.tree.i, slot, w });
      }
    }

    // ------------------------------------------------------------ milker
    /** Apples to the cows, milk to the milk stand, a full stack each time. item = farm number of what she carries (only one kind at a time). */
    milker(w, dt) {
      const D = w.def, cows = this.cows, { bucket } = this.skill(cows[0]), cap = this.skill(w).carry, apples = this.farms[cows[0].def.eats], milk = this.farms[cows[0].f], first = milk.def.plots[0];
      if (this.tired(w, dt)) return;
      const there = this.walk(w, dt, this.skill(w).speed);
      w.timer -= dt;
      const near = (list, spot) => list.sort((a, b) => dist(w, spot(a)) - dist(w, spot(b)))[0] || null, at = (o) => (c) => ({ x: o.x + c.x - first.x, y: o.y + c.y - first.y }), feedAt = at(D.feedAt), milkAt = at(D.milkAt);
      const ripe = (t) => t.slots.some((g) => g >= 1), tree = () => near(apples.trees.filter((t) => ripe(t) && dist(this.player, t) >= C.plot.reach), (t) => t);
      const beside = (f, side) => { const R = f.def.stand.rect; return { x: side < 0 ? R.x - 32 : R.x + R.w + 32, y: R.y + R.h - 8 }; };
      const go = (to) => this.goTo(w, to, there);
      const put = (f) => { w.carry--; f.stand.stock++; this.stats.stocked++; w.timer = D.dropEvery; this.emit('stock', { f: f.i, index: f.stand.stock - 1, w }); };
      const last = cows[cows.length - 1], spare = (c) => Math.max(0, this.machines.length && c === last ? c.milk - D.reserve : c.milk);   // milk she may take
      const space = sum(cows, (c) => bucket - c.feed), ready = sum(cows, spare), room = milk.stand.owned && milk.stand.stock < (this.machines.length ? D.leave : C.stand.cap);
      if (!w.carry) {   // what next: milk or apples, when it is a full stack; less only when waiting brings no more
        w.drop = false; w.cow = null;
        const load = Math.min(cap, bucket), t = space >= load ? tree() : null, more = cows.some((c) => c.feed > 0 && c.milk < bucket);
        if (room && ready && (ready >= load || cows.some((c) => c.milk >= bucket && spare(c)) || (!t && !more))) { w.item = milk.i; w.tree = null; }
        else if (t) { w.item = apples.i; if (!w.tree || !ripe(w.tree)) w.tree = t; } else { w.path = []; w.tree = null; return; }
      }
      if (w.item === milk.i) {
        if (w.carry >= cap || (w.carry && !ready)) w.drop = true;
        if (w.drop) { if (go(beside(milk, D.side)) && milk.stand.stock < C.stand.cap) put(milk); return; }   // full: she waits beside the stand
        const c = near(cows.filter(spare), milkAt);
        if (go(milkAt(c))) { c.milk--; w.carry++; this.stats.milked++; w.timer = D.pickEvery; this.emit('pick', { f: milk.i, cow: c, w }); }
        return;
      }
      if (!w.drop) {
        if (!w.tree || !ripe(w.tree)) w.tree = tree();
        if (w.carry >= cap || (w.carry && (!w.tree || w.carry >= space))) { w.drop = true; w.tree = null; }
      }
      if (!w.drop) {
        if (!w.tree || !go({ x: w.tree.x, y: w.tree.y + 12 })) return;
        const slot = w.tree.slots.findIndex((g) => g >= 1);
        w.tree.slots[slot] = 0; w.carry++; this.stats.picked++; w.timer = D.pickEvery;
        this.emit('pick', { f: apples.i, tree: w.tree.i, slot, w });
      } else if (!space && cows.every((c) => c.milk >= bucket)) {   // the cows cannot take them (someone else fed them): apples go to the apple stand
        if (go(beside(apples, -1)) && apples.stand.stock < C.stand.cap) put(apples);
      } else {
        // one load goes to the hungriest cow; what does not fit goes to the other one
        if (!w.cow || w.cow.feed >= bucket) w.cow = [...cows].sort((a, b) => a.feed - b.feed || dist(w, feedAt(a)) - dist(w, feedAt(b)))[0];
        const c = w.cow;
        if (!go(feedAt(c)) || c.feed >= bucket) return;
        w.carry--; c.feed++; this.stats.fed++; w.timer = D.dropEvery;
        this.emit('feed', { f: apples.i, cow: c, w });
      }
    }

    // ------------------------------------------------------------ ice cream helper
    /** The shortest way from a to b around everything solid: a list of points to walk to. Cows get more room, they are wider than their feet. */
    route(a, b) {
      const cows = this.cows.map((c) => c.def.rect), box = (r, k) => { const wide = cows.includes(r) ? 62 : 0; return { x0: r.x - k - wide, x1: r.x + r.w + k + wide, y0: r.y - k, y1: r.y + r.h + k }; };
      const free = (p, q, list) => !list.some((r) => {
        let lo = 0, hi = 1;
        for (const [s, d, min, max] of [[p.x, q.x - p.x, r.x0, r.x1], [p.y, q.y - p.y, r.y0, r.y1]]) {
          if (Math.abs(d) < 1e-9) { if (s <= min || s >= max) return false; } else { const u = (min - s) / d, v = (max - s) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); }
        }
        return lo < hi;
      });
      const solid = this.solids(), walls = solid.map((r) => box(r, 3));
      if (free(a, b, walls)) return [b];
      const nodes = [{ x: a.x, y: a.y }, b, ...solid.flatMap((r) => { const q = box(r, 10); return [{ x: q.x0, y: q.y0 }, { x: q.x0, y: q.y1 }, { x: q.x1, y: q.y0 }, { x: q.x1, y: q.y1 }]; })];
      const cost = nodes.map((_, i) => (i ? Infinity : 0)), prev = [], done = new Set();
      for (;;) {
        let k = -1;
        nodes.forEach((_, i) => { if (!done.has(i) && cost[i] < Infinity && (k < 0 || cost[i] < cost[k])) k = i; });
        if (k < 0) return [b];
        if (k === 1) break;
        done.add(k);
        nodes.forEach((n, i) => { const c = cost[k] + dist(n, nodes[k]); if (c < cost[i] && free(nodes[k], n, walls)) { cost[i] = c; prev[i] = k; } });
      }
      const way = []; for (let i = 1; i; i = prev[i]) way.unshift(nodes[i]);
      return way;
    }
    /** Apples and milk to the machine, ice cream to its stand, one kind at a time. item = farm number of what she carries. */
    icer(w, dt) {
      const D = w.def, m = this.machines[0], can = this.skill(m), cap = this.skill(w).carry, ice = this.farms[D.farm], [apple, milk] = m.def.needs, trees = this.farms[apple.farm].trees, first = F[milk.farm].plots[0];
      if (this.tired(w, dt)) return;
      const there = this.walk(w, dt, this.skill(w).speed);
      w.timer -= dt;
      const go = (to) => this.goTo(w, to, there);
      const near = (list, spot) => list.sort((a, b) => dist(w, spot(a)) - dist(w, spot(b)))[0] || null, pail = (c) => ({ x: D.milkAt.x + c.x - first.x, y: D.milkAt.y + c.y - first.y });
      const ripe = (t) => t.slots.some((g) => g >= 1), tree = () => near(trees.filter((t) => ripe(t) && dist(this.player, t) >= C.plot.reach), (t) => t);
      const inPails = sum(this.cows, (c) => c.milk), space = (n) => can[n.key] - m[n.key], load = (n) => Math.min(cap, can[n.key]);
      if (!w.carry) {   // what next
        w.drop = w.away = false;
        const milkNow = inPails >= Math.min(cap, milk.use) || (inPails && !this.cows.some((c) => c.busy)), sellable = m.made && ice.stand.owned && ice.stand.stock < C.stand.cap;
        const pick = sellable && (m.made >= Math.min(cap, can.apples) || !m.busy) ? ice.i   // a full stack, or the machine stands still
          : m[apple.key] < apple.use && tree() ? apple.farm : m[milk.key] < milk.use && milkNow ? milk.farm   // the next ice cream needs it
          : space(milk) >= load(milk) && inPails >= Math.min(cap, 3) ? milk.farm : space(apple) >= load(apple) && tree() ? apple.farm : null;
        if (pick === null) { w.path = []; w.tree = null; return; }
        if (pick !== apple.farm) w.tree = null;
        w.item = pick;
      }
      if (w.item === ice.i) {
        if (w.carry >= cap || (w.carry && !m.made)) w.drop = true;
        if (!w.drop) {
          if (!m.made) { w.path = []; return; }
          if (go(D.takeAt)) { m.made--; w.carry++; this.stats.iced++; w.timer = D.pickEvery; this.emit('pick', { f: ice.i, machine: m, w }); }
          return;
        }
        const R = ice.def.stand.rect;
        if (go({ x: R.x - 32, y: R.y + R.h - 8 }) && ice.stand.stock < C.stand.cap) {
          w.carry--; ice.stand.stock++; this.stats.stocked++; w.timer = D.dropEvery;
          this.emit('stock', { f: ice.i, index: ice.stand.stock - 1, w });
        }
        return;
      }
      const need = w.item === apple.farm ? apple : milk;
      if (need === apple && !w.drop && (!w.tree || !ripe(w.tree))) w.tree = tree();
      const cow = need === milk ? near(this.cows.filter((c) => c.milk), pail) : null, source = need === apple ? w.tree : cow;
      if (w.carry >= cap || (w.carry && (!source || w.carry >= space(need)))) { w.drop = true; w.tree = null; }
      if (w.drop) {
        // no room (the owner filled it): she waits beside the machine while it uses them up. When it cannot, because the other
        // thing is missing or its tray is full, she puts her load away and does that first; otherwise both would wait forever.
        const other = need === apple ? milk : apple, found = other === milk ? inPails > 0 : !!tree();
        if (space(need) <= 0 && ((m[other.key] < other.use && found) || (m.made >= can.apples && ice.stand.owned && ice.stand.stock < C.stand.cap))) w.away = true;
        if (w.away) { this.putAway(w, need.farm, go); return; }
        if (!go(D.loadAt) || space(need) <= 0) return;
        w.carry--; m[need.key]++; w.timer = D.dropEvery;
        this.emit('load', { f: need.farm, machine: m, key: need.key, w });
      } else if (!source) w.path = [];
      else if (need === milk) {
        if (go(pail(cow))) { cow.milk--; w.carry++; this.stats.milked++; w.timer = D.pickEvery; this.emit('pick', { f: milk.farm, cow, w }); }
      } else if (go({ x: w.tree.x, y: w.tree.y + 12 })) {
        const slot = w.tree.slots.findIndex((g) => g >= 1);
        w.tree.slots[slot] = 0; w.carry++; this.stats.picked++; w.timer = D.pickEvery;
        this.emit('pick', { f: apple.farm, tree: w.tree.i, slot, w });
      }
    }

    /** She brings what she carries (things of farm i) to its stand, or to the trash can when there is no room. */
    putAway(w, i, go) {
      const f = this.farms[i], S = f.stand, R = f.def.stand.rect, T = C.trash;
      if (S.owned && S.stock < C.stand.cap) {
        if (!go({ x: f.def.animal ? R.x + R.w + 32 : R.x - 32, y: R.y + R.h - 8 })) return;
        S.stock++; this.stats.stocked++;
        this.emit('stock', { f: i, index: S.stock - 1, w });
      } else {
        if (!go({ x: T.rect.x + T.rect.w + 30, y: T.y + 10 })) return;
        this.emit('trash', { f: i, w });   // not in the stats: they tell if the owner knows the can
      }
      w.carry--; w.timer = w.def.dropEvery;
    }

    // ------------------------------------------------------------ cashier
    /** She stays behind the register. Only selling makes her tired. */
    cashier(w, dt) {
      const P = w.def.post, there = this.walk(w, dt, this.skill(w).speed);
      if (dist(w, P) > 1) { if (there) w.path = [P]; w.ready = false; return; }
      w.busy = this.buyer() !== null;
      w.ready = !((w.busy || w.asleep) && this.tired(w, dt));
      if (!w.ready) w.busy = false;
    }

    // ------------------------------------------------------------ cow
    /** The owner fills the trough with apples; the cow turns them into milk, one by one, while there is room in the bucket. */
    cow(c, dt) {
      const A = c.def, p = this.player, { bucket } = this.skill(c), at = p.held.lastIndexOf(A.eats);
      c.wait -= dt;
      if (at >= 0 && c.wait <= 0 && c.feed < bucket && dist(p, A.trough) < A.reach) {
        p.held.splice(at, 1); c.feed++; this.stats.fed++;
        c.wait = 0.25;
        this.emit('feed', { f: A.eats, cow: c });
      }
      c.busy = c.feed > 0 && c.milk < bucket;   // only work makes her tired
      if ((c.busy || c.asleep) && this.tired(c, dt, 'cow')) { c.busy = false; return; }
      if (!c.busy) return;
      c.t += dt / A.make;
      if (c.t < 1) return;
      c.t = 0; c.feed--; c.milk++;
      this.emit('milk', { cow: c });
    }

    // ------------------------------------------------------------ ice cream machine
    /** The owner puts apples and milk in; it mixes them while there is room on its tray. After `run` seconds of work it breaks until she repairs it. */
    machine(m, dt) {
      const M = m.def, p = this.player, can = this.skill(m);
      m.wait -= dt;
      if (m.wait <= 0 && distRect(p, M.rect) < M.side) {   // also while it runs or is broken
        const n = M.needs.find((q) => m[q.key] < can[q.key] && p.held.includes(q.farm));
        if (n) {
          p.held.splice(p.held.lastIndexOf(n.farm), 1); m[n.key]++; m.wait = 0.2;
          this.emit('load', { f: n.farm, machine: m, key: n.key });
        }
      }
      if (m.broken) {
        m.busy = false;
        if (distRect(p, M.rect) < M.reach) m.fix += dt;
        if (m.fix < M.repair) return;
        m.broken = false; m.fix = 0; m.energy = can.run; this.stats.fixed++;
        this.emit('fixed', { machine: m });
      }
      // the things for one ice cream leave the jars when it starts, so she can fill the jars again while it runs
      if (!m.mixing && m.made < can.apples && M.needs.every((n) => m[n.key] >= n.use)) { m.mixing = true; m.t = 0; for (const n of M.needs) m[n.key] -= n.use; }
      m.busy = m.mixing;   // only work wears it out
      if (!m.busy) return;
      m.energy -= dt;
      m.t += dt / M.make;
      if (m.t >= 1) {
        m.t = 0; m.made++; m.mixing = false;
        this.emit('iced', { machine: m });
      }
      if (m.energy <= 0) { m.energy = 0; m.broken = true; m.busy = false; this.emit('broke', { machine: m }); }
    }

    collect() {
      if (!this.counterCash || (distRect(this.player, C.register.rect) > C.register.reach && !this.atRegister())) return;   // wherever she can sell, she also gets the cash
      const amount = this.counterCash;
      this.cash += amount;
      this.counterCash = 0;
      this.emit('collect', { amount });
    }

    atRegister() { return dist(this.player, C.register.serve) < C.register.serve.r; }

    // ------------------------------------------------------------ naughty cat
    nextVisit() { const E = C.naughty.every; return 60 * E[Math.floor(this.rng() * E.length)]; }
    /** state: in (walks to a stand), up (on the table, throwing), out (runs away). f = the stand's farm number. */
    mischief(dt) {
      const N = C.naughty, p = this.player, full = () => this.farms.filter((f) => f.stand.owned && f.stand.stock > 0).sort((a, b) => (dist(p, b.def.stand) > N.avoid) - (dist(p, a.def.stand) > N.avoid) || b.stand.stock - a.stand.stock)[0];
      let n = this.naughty;
      const visit = (f) => { const R = f.def.stand.rect; n.f = f.i; n.state = 'in'; n.path = this.lanes(n, { x: R.x + R.w + 32, y: R.y + R.h - 8 }); };
      if (!n) {
        if (!N.on || !this.stats.sold) return;   // not before the first sale: she learns the shop first
        this.naughtyIn -= dt;
        const f = this.naughtyIn <= 0 && full();
        if (!f) return;
        n = this.naughty = { x: C.customer.door.x, y: C.customer.door.y, dx: -1, dy: 0, moving: false, path: [], timer: 0, thrown: 0, known: false };
        visit(f);   // it sneaks in: the player is only told when it is on a table
        return;
      }
      const there = this.walk(n, dt, n.state === 'out' ? N.run : N.speed), S = this.farms[n.f].stand;
      if (n.state === 'out') { if (there) { this.naughty = null; this.naughtyIn = this.nextVisit(); } return; }
      if (dist(p, n) < (n.known ? N.catchReach : N.sneakReach) || (n.state === 'up' && distRect(p, this.farms[n.f].def.stand.rect) < N.reach)) {
        n.state = 'out'; n.path = this.lanes(n, n.y < C.register.rect.y ? C.customer.door : C.customer.out);
        const reward = n.known ? 0 : N.reward;   // caught while it was still sneaking
        this.cash += reward; this.stats.earned += reward;
        this.stats.chased++; this.emit('chased', { n, reward });
        return;
      }
      if (n.state === 'in') { if (there) { n.state = 'up'; n.timer = 0.4; if (!n.known) { n.known = true; this.emit('naughty', { n }); } } return; }
      n.timer -= dt;
      if (n.timer > 0) return;
      if (!S.stock) { const f = full(); if (f) visit(f); return; }   // empty: on to the next stand, or it waits for more
      S.stock--; n.thrown++; this.stats.thrown++; n.timer = N.throwEvery;
      this.emit('throw', { n, f: n.f, index: S.stock });
    }
    /** Where the naughty cat is seen: on the table or on the floor. */
    get mischiefAt() { const n = this.naughty, S = n && F[n.f].stand; return n && (n.state === 'up' ? { x: S.x + 62, y: S.y - 30 } : { x: n.x, y: n.y }); }

    // ------------------------------------------------------------ customers
    /** Shopping list: one product, or a little of two. Always in stand order, so customers never block each other in a circle. */
    orders() {
      const on = this.farms.filter((f) => this.selling(f)), n = this.plants;
      const some = (k) => 1 + Math.floor(this.rng() * k);
      if (on.length > 1 && this.rng() < 0.3) { const skip = on.length > 2 ? Math.floor(this.rng() * on.length) : -1; return on.filter((_, i) => i !== skip).slice(0, 2).map((f) => ({ f: f.i, want: some(2), has: 0 })); }
      return [{ f: on[Math.floor(this.rng() * on.length)].i, want: some(Math.min(4, 1 + n)), has: 0 }];
    }

    spawn(dt) {
      if (!this.farms.some((f) => this.selling(f))) return;
      this.spawnIn -= dt;
      if (this.spawnIn > 0 || this.customers.length >= C.customer.max[this.plants]) return;
      const orders = this.orders(), f = orders[0].f, spot = this.spots[f].indexOf(null);
      if (spot < 0) { this.spawnIn = 0.5; return; }   // that stand is busy: try again soon, maybe for another product
      this.spawnIn = C.customer.every[this.plants] * (0.8 + this.rng() * 0.4);
      const kinds = C.customer.kinds;
      const c = {
        id: this.nextId++, kind: kinds[Math.floor(this.rng() * kinds.length)],
        x: C.customer.door.x, y: C.customer.door.y, orders, now: 0, get has() { return sum(this.orders, (o) => o.has); },
        state: 'in', spot: null, timer: 0, waited: 0, dx: -1, dy: 0, moving: false, path: [],
      };
      this.goToStand(c, f, spot);
      this.customers.push(c);
      this.emit('enter', { c });
    }

    goToStand(c, f, i) {
      this.leaveSpot(c);
      c.spot = { f, i };
      this.spots[f][i] = c;
      c.state = 'in';
      c.waited = 0;
      c.path = this.lanes(c, F[f].stand.spots[i]);
    }
    /** A customer's way from a to b: only along the two lanes and through the gaps between the stands. */
    lanes(a, b) {
      const { laneIn, laneOut, gaps } = C.customer, mid = C.register.rect.y, lane = (p) => (p.y < mid ? laneIn : laneOut), from = lane(a), to = lane(b), way = [];
      const side = (p, x) => p.x + Math.sign(x - p.x) * Math.min(50, Math.abs(x - p.x));   // a little beside the place, not through the one who waits there
      if (from === to) way.push({ x: side(a, b.x), y: from });
      else {
        const x = [...gaps].sort((g, h) => Math.abs(a.x - g) + Math.abs(b.x - g) - Math.abs(a.x - h) - Math.abs(b.x - h) || Math.abs(b.x - g) - Math.abs(b.x - h))[0];
        way.push({ x: side(a, x), y: from }, { x, y: from }, { x, y: to });
      }
      const last = way[way.length - 1];
      return [...way, { x: side(b, last.x), y: to }, { x: b.x, y: b.y }];
    }
    leaveSpot(c) { if (c.spot) this.spots[c.spot.f][c.spot.i] = null; c.spot = null; }
    goHome(c) { this.leaveSpot(c); c.state = 'out'; c.path = this.lanes(c, C.customer.out); }

    /** Walks along c.path. True when there is nowhere left to go. */
    walk(c, dt, speed = C.customer.speed) {
      let step = speed * dt;
      c.moving = c.path.length > 0;
      while (c.path.length && step > 0) {
        const t = c.path[0], d = dist(c, t);
        if (d > 0.01) { c.dx = (t.x - c.x) / d; c.dy = (t.y - c.y) / d; }
        if (d <= step) { c.x = t.x; c.y = t.y; step -= d; c.path.shift(); } else { c.x += c.dx * step; c.y += c.dy * step; step = 0; }
      }
      return !c.path.length;
    }

    customer(c, dt) {
      const there = this.walk(c, dt);
      if (c.state === 'in' && there) { c.state = 'shop'; c.timer = C.customer.takeEvery; }
      else if (c.state === 'shop') this.shop(c, dt);
      else if (c.state === 'line') {
        const i = this.line.indexOf(c);
        if (i !== c.at) { const L = C.register.line, to = { x: L.x + L.dx * i, y: L.y }; c.path = c.at < 0 || c.path.length > 2 ? this.lanes(c, to) : [to]; c.at = i; }
      } else if (c.state === 'out' && there) {
        this.customers.splice(this.customers.indexOf(c), 1);
        this.emit('gone', { c });
      }
    }

    shop(c, dt) {
      const o = c.orders[c.now], S = this.farms[o.f].stand;
      c.timer -= dt;
      if (o.has < o.want) {
        if (S.stock > 0) {
          c.waited = 0;
          if (c.timer > 0) return;
          S.stock--;
          o.has++;
          c.timer = C.customer.takeEvery;
          this.emit('take', { c, f: o.f, index: S.stock });
        } else if (this.farms.filter((f) => this.selling(f)).length > 1 && (c.waited += dt) > C.customer.patience) {
          o.want = o.has;   // gives up on this product, so an empty stand can never block the whole shop
          this.emit('giveUp', { c });
        }
        return;
      }
      if (c.timer > 0) return;
      const next = c.orders[c.now + 1];
      if (next) {
        const i = this.spots[next.f].indexOf(null);
        if (i >= 0) { c.now++; this.goToStand(c, next.f, i); }
      } else if (!c.has) this.goHome(c);
      else if (this.line.length < C.register.lineMax) {
        this.leaveSpot(c);
        this.line.push(c);
        c.state = 'line';
        c.at = -1;
      }
    }

    /** The customer who stands at the register, or null. */
    buyer() { const c = this.line[0]; return c && c.at === 0 && !c.path.length ? c : null; }
    serve(dt) {
      // whoever is behind the register sells: the owner, the cashier, or the faster one of both
      const c = this.buyer(), hands = this.workers.filter((w) => w.ready).map((w) => this.skill(w).perItem);
      if (this.atRegister()) hands.push(C.register.perItem);
      if (!c || !hands.length) { this.timers.serve = 0; return; }
      this.timers.serve += dt / Math.min(...hands);   // counted in items
      if (this.timers.serve < c.has) return;
      this.timers.serve = 0;
      const amount = sum(c.orders, (o) => o.has * F[o.f].sell);
      this.line.shift();
      this.counterCash += amount;
      this.stats.sold += c.has;
      this.stats.earned += amount;
      this.goHome(c);
      this.emit('sale', { c, amount });
    }

    // ------------------------------------------------------------ what to do next (goal bar + arrow)
    goal() {
      const P = this.player, at = (o) => ({ x: o.x, y: o.y });
      const pads = this.pads(), nap = !this.stats.woken && [...this.workers, ...this.cows].find((w) => w.asleep), cow = this.cows[0];
      if (this.naughty && this.naughty.known && this.naughty.state !== 'out') return { id: 'naughty', text: 'Naughty cat! Run to it and chase it away', at: this.mischiefAt };
      if (nap) return { id: 'wake', text: `Your ${this.cows.includes(nap) ? 'cow' : nap.def.name.toLowerCase()} sleeps! Walk up to wake her`, at: at(nap) };   // explained once
      const mix = this.machines[0];
      if (mix && mix.broken && !this.stats.fixed) return { id: 'fix', text: 'The machine broke! Stand beside it to repair it', at: at(mix) };   // explained once
      if (this.timers.stuck > C.trash.hint && !this.stats.trashed) return { id: 'trash', text: 'Hands full? Use the trash can', at: at(C.trash) };   // until she used it once
      if (cow && !this.stats.fed) {
        const t = this.farms[cow.def.eats].trees.find((q) => q.slots.some((g) => g >= 1));
        return P.held.includes(cow.def.eats) || !t ? { id: 'feed', text: 'Give the apples to the cow', at: at(cow.def.trough) } : { id: 'pick', text: 'Pick apples for the cow', at: at(t) };
      }
      if (cow && !this.stats.milked && cow.milk) return { id: 'milk', text: 'Take the milk to the milk stand', at: at(cow.def.pail) };
      if (mix && !this.stats.iced) {
        if (mix.made) return { id: 'milk', text: 'Take the ice cream to its stand', at: at(mix.def.output) };
        if (!mix.busy) return { id: 'load', text: 'Ice cream: put 1 apple and 2 milk in the machine', at: at(mix.def.input) };
      }
      if (!pads.length) return { id: 'done', text: 'All farms are full! Keep selling', at: null };
      const f = this.farms[0], tree = pads.find((p) => p.kind === 'tree' && !p.f), stand = pads.find((p) => p.kind === 'stand' && !p.f);
      if (!f.trees.length) return { id: 'buyTree', text: 'Buy your first ' + f.def.plant, at: at(tree) };
      if (stand) return { id: 'buyStand', text: `Buy the ${f.def.id} stand`, at: at(stand) };
      const ripe = f.trees.find((t) => t.slots.some((g) => g >= 1));
      if (!this.stats.sold) {   // first sale: guide every step
        if (this.line.length) return { id: 'sell', text: 'Stand behind the register to sell', at: at(C.register.serve) };
        if (P.carry && (P.carry >= 3 || !ripe)) return { id: 'stock', text: `Put the ${f.def.crop} on the stand`, at: at(f.def.stand.pad) };
        if (!f.stand.stock) return ripe ? { id: 'pick', text: `Pick the ripe ${f.def.crop}`, at: at(ripe) } : { id: 'grow', text: `Your ${f.def.crop} are growing...`, at: at(f.trees[0]) };
        return { id: 'wait', text: 'A customer is coming!', at: null };
      }
      // then the cheapest thing for sale (she may buy the others first if she likes)
      const pad = this.next(), q = this.farms[pad.f], left = this.cost(pad), need = left + pad.price - this.left(pad), isStand = pad.kind === 'stand', hire = pad.kind === 'worker';
      return {
        id: isStand ? 'buyStand' : hire ? 'hire' : 'save', text: hire ? `Hire the ${C.workers[pad.w].name.toLowerCase()}` : isStand ? `Open the ${q.def.name || q.def.id} ${q.def.animal ? 'section' : q.def.machine ? 'corner' : 'farm'}` : q.def.animal && q.trees.length ? 'Buy a second cow' : q.def.animal || q.def.machine ? `Buy the ${q.def.plant}` : `Buy ${q.def.plant} ${q.trees.length + 1}`,
        at: this.cash >= left ? at(pad) : null, have: Math.min(left, this.cash) + need - left, need,
      };
    }
  }

  Object.assign(CM, { Sim, levelState, MAX_LEVEL });
})(globalThis.CM);
