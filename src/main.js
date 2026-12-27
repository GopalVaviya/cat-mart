// Start-up, saving, and the test links:  ?le=3 (start at level 3)  &cash=500 (money)  &speed=3 (faster)  &owner=4 &helper=3 &cashier=2 &farmer=2 &milker=2 &icer=2 &machine=2 (their levels)  &naughty=5 (the naughty cat comes after 5 seconds)
(async function (CM) {
  const KEY = 'catmart.save.v1', q = new URLSearchParams(location.search);
  const num = (k) => (q.has(k) && q.get(k).trim() !== '' && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : null);
  const le = num('le'), cash = num('cash'), speed = num('speed'), owner = num('owner'), helper = num('helper'), cashier = num('cashier'), farmer = num('farmer'), milker = num('milker'), icer = num('icer'), machine = num('machine'), naughty = num('naughty');
  const testing = le !== null || cash !== null || speed !== null || owner !== null || helper !== null || cashier !== null || farmer !== null || milker !== null || icer !== null || machine !== null || naughty !== null;   // test links never read or write the real save
  CM.speed = speed === null ? 1 : Math.max(0.1, Math.min(10, speed));
  CM.paused = false;

  // `mine` = the save as this tab last read or wrote it. When it is different now, another tab played on: this one must not overwrite that.
  let saved = null, mine = null;
  if (!testing) try { mine = localStorage.getItem(KEY); saved = JSON.parse(mine); } catch (e) { /* no save, or a damaged one: new game */ }
  const state = saved && saved.v === 1 ? saved : CM.levelState(le === null ? 1 : le);
  if (cash !== null) state.cash = cash;
  if (owner !== null) state.owner = { level: owner };
  if (machine !== null && state.farms[3]) state.farms[3].machine = { level: machine };
  if (naughty !== null) state.naughtyIn = naughty;
  state.workers = state.workers || [];
  CM.CFG.workers.forEach((w, i) => { const level = { helper, cashier, farmer, milker, icer }[w.id]; if (level !== null) state.workers[i] = { hired: true, level }; });
  CM.sim = new CM.Sim(state);
  CM.testLevel = testing ? CM.sim.level : 0;
  let wiped = false;
  const outdated = () => { try { return !testing && !wiped && localStorage.getItem(KEY) !== mine; } catch (e) { return false; /* storage blocked */ } };
  CM.saveNow = () => { if (!testing && !wiped && !outdated()) try { const s = JSON.stringify(CM.sim.save()); localStorage.setItem(KEY, s); mine = s; } catch (e) { /* storage blocked or full */ } };
  CM.saveNow();   // the tab opened last is the one that saves
  // back in a tab that is behind: load the newest game
  const catchUp = () => { if (!document.hidden && outdated()) { wiped = true; location.reload(); } };
  for (const t of ['focus', 'pageshow', 'pointerdown', 'keydown']) addEventListener(t, catchUp);
  CM.restart = () => { wiped = true; if (!testing) try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ } location.reload(); };
  try { CM.Sound.on = localStorage.getItem('catmart.sound') !== '0'; } catch (e) { /* storage blocked */ }

  CM.Hud.init();
  CM.Input.init(document.getElementById('game'));
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => CM.Sound.unlock());
  setInterval(CM.saveNow, 3000);
  addEventListener('pagehide', CM.saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { CM.saveNow(); CM.Input.reset(); } else catchUp(); });

  await Promise.race([document.fonts.load('600 20px CatFont'), new Promise((r) => setTimeout(r, 2000))]).catch(() => {});
  CM.textures = await CM.loadArt(CM.FONT_CSS);
  const size = () => { CM.dpr = Math.min(2, window.devicePixelRatio || 1); return [Math.round(innerWidth * CM.dpr), Math.round(innerHeight * CM.dpr)]; };
  const [w, h] = size();
  const scene = new CM.Scene();
  CM.game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', width: w, height: h, backgroundColor: '#ffe6c2', banner: false,
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / CM.dpr }, audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false }, render: { antialias: true, mipmapFilter: 'LINEAR' }, scene,
  });
  CM.scene = scene;
  const fit = () => { const [a, b] = size(); CM.game.scale.setZoom(1 / CM.dpr); CM.game.scale.resize(a, b); if (scene.ready) scene.resize(); };
  addEventListener('resize', fit);
  addEventListener('orientationchange', () => setTimeout(fit, 200));
  CM.game.events.once('poststep', () => document.getElementById('boot').remove());
})(globalThis.CM).catch((e) => { console.error(e); document.getElementById('boot').textContent = 'Could not start the game. Please reload.'; });
