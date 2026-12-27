// Money, goal bar, buttons and messages (plain HTML on top of the game, so they fit any screen shape).
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const $ = (id) => document.getElementById(id), shown = {};
  const set = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
  let timer;
  CM.Hud = {
    init() {
      const sound = () => { $('soundBtn').textContent = CM.Sound.on ? 'On' : 'Off'; $('soundBtn').classList.toggle('off', !CM.Sound.on); };
      const pause = (open) => { CM.paused = open; CM.Input.enabled = !open; CM.Input.reset(); $('restart').textContent = 'Start over'; $('restart').dataset.sure = ''; };
      const menu = (open) => { $('menu').hidden = !open; pause(open); };
      const up = (open) => { if (open) this.drawUpgrades(); $('up').hidden = !open; pause(open); };
      $('menuBtn').onclick = () => menu(true);
      $('resume').onclick = () => menu(false);
      $('menu').onclick = (e) => { if (e.target === $('menu')) menu(false); };
      addEventListener('keydown', (e) => {
        if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('up').hidden) up(false); else menu($('menu').hidden); }
        if (e.code === 'KeyU' && $('menu').hidden && CM.sim.canUpgrade) up($('up').hidden);
      });
      $('upBtn').onclick = () => up(true);
      $('upClose').onclick = () => up(false);
      $('up').onclick = (e) => {
        if (e.target === $('up')) return up(false);
        const b = e.target.closest('button[data-id]');
        if (b && CM.sim.upgrade(b.dataset.id)) { CM.Sound.play('bought'); this.update(CM.sim); this.drawUpgrades(); CM.saveNow(); }
      };
      $('soundBtn').onclick = () => { CM.Sound.on = !CM.Sound.on; CM.Sound.unlock(); sound(); try { localStorage.setItem('catmart.sound', CM.Sound.on ? '1' : '0'); } catch (e) { /* storage blocked */ } };
      $('restart').onclick = () => {
        if (!$('restart').dataset.sure) { $('restart').dataset.sure = 1; $('restart').textContent = 'Sure? Tap again'; return; }
        CM.restart();
      };
      if (CM.testLevel) { $('test').hidden = false; $('test').textContent = 'TEST level ' + CM.testLevel; }
      sound();
    },
    height() { return $('hud').offsetHeight; },
    update(sim) {
      const g = sim.goal(), pct = g.need ? Math.round(100 * g.have / g.need) : 0;
      set('cash', '$' + sim.cash.toLocaleString('en-US'));
      set('lvl', 'Level ' + sim.level);
      const ups = sim.upgrades(), ready = ups.some((u) => u.can);
      if (shown.up !== ups.length > 0) { shown.up = ups.length > 0; $('upBtn').hidden = !shown.up; }
      if (shown.ready !== ready) { shown.ready = ready; $('upBtn').classList.toggle('ready', ready); }
      set('goalText', g.text);
      if (shown.alert !== (g.id === 'naughty')) { shown.alert = g.id === 'naughty'; $('goal').classList.toggle('alert', shown.alert); }
      set('goalNum', g.need ? `$${g.have} / $${g.need}` : '');
      if (shown.pct !== pct) { shown.pct = pct; $('fill').style.width = pct + '%'; }
      if (shown.bar !== !!g.need) { shown.bar = !!g.need; $('bar').hidden = !g.need; }
    },
    bump() { const e = $('cashBox'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); },
    level(n, sim, f) {
      const farm = sim.farms[f], full = sim.full(farm), next = sim.farms[f + 1], k = farm.trees.length, opened = next && k === next.def.after;
      const hire = sim.workers.find((w) => !w.hired && !w.def.job && w.def.after.farm === f && w.def.after.plants === k);
      if (farm.def.animal && k > 1) return this.toast('Level ' + n + '!', 'Two cows: twice the milk!');
      if (farm.def.animal) return this.toast('Level ' + n + '!', '1 apple = 1 milk. You can hire a cow helper!');
      if (farm.def.machine) return this.toast('Level ' + n + '!', '1 apple + 2 milk = 1 ice cream');
      if (sim.farms.some((q) => q.def.also && q.def.also.farm === f && q.def.also.plants === k && sim.open(q))) return this.toast('Level ' + n + '!', `New: ${hire ? hire.def.name.toLowerCase() + ', ' : ''}ice cream machine!`);
      if (hire && opened) return this.toast('Level ' + n + '!', 'New: apple helper and milk section!');
      this.toast(full ? `All ${k} ${farm.def.plant}s!` : 'Level ' + n + '!', n === 2 ? 'Your shop is open. You can hire a cashier!' : opened ? `New: the ${next.def.id} ${next.def.animal ? 'section' : 'farm'} is open!` : !sim.pads().length ? `Your mart is complete` : hire ? `New: you can hire a ${hire.def.name.toLowerCase()}!` : k === 1 ? `You now sell ${farm.def.crop}` : `${k} ${farm.def.plant}s`);
    },
    names: Object.assign({ owner: 'Owner', cow: 'Cow', machine: 'Ice machine' }, ...CM.CFG.workers.map((w) => ({ [w.id]: w.name }))),
    /** The upgrade panel: one card for the owner and one for each helper. */
    drawUpgrades() {
      const sim = CM.sim, name = Object.assign({}, this.names, sim.cows.length > 1 && { cow: 'Cows' });
      const face = (id) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(CM.ART[id === 'machine' ? 'icecream' : id === 'cow' ? 'cow_head' : id + '_head_front'].svg);
      const time = (s) => Math.floor(s / 60) + 'm' + (s % 60 ? ' ' + (s % 60) + 's' : '');
      const stat = (label, now, next) => `<div class="stat ${label}">${label} <b>${now}</b>${next ? ` <i></i> <b class="new">${next}</b>` : ''}</div>`;
      $('upCash').textContent = '$' + sim.cash.toLocaleString('en-US');
      $('upList').innerHTML = sim.upgrades().map((u) => `<div class="cat"><img alt="" src="${face(u.id)}"><div class="info"><div class="who">${name[u.id] || u.id} <span>Level ${u.level}</span></div>`
        + (u.now.run ? stat('Apples', u.now.apples, u.next && u.next.apples) + stat('Milk', u.now.milk, u.next && u.next.milk) + stat('Works', time(u.now.run), u.next && time(u.next.run)) : u.now.bucket ? stat('Bucket', u.now.bucket, u.next && u.next.bucket) : (u.now.carry ? stat('Stack', u.now.carry, u.next && u.next.carry) : '') + stat('Speed', u.now.pace, u.next && u.next.pace)) + (u.now.stamina ? stat('Stamina', u.now.stamina + 's', u.next && u.next.stamina + 's') : '') + '</div>'
        + (u.next ? `<button data-id="${u.id}" ${u.can ? '' : 'disabled'}>$${u.next.price}</button>` : '<button disabled>MAX</button>') + '</div>').join('')
        + (sim.workers.some((w) => !w.hired) ? '<p>Workers you hire can be upgraded here too.</p>' : '');
    },
    toast(title, text) {
      $('toastTitle').textContent = title;
      $('toastText').textContent = text;
      $('toast').classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => $('toast').classList.remove('show'), 2200);
    },
  };
})(globalThis.CM);
