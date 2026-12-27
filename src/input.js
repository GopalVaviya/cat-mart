// Drag anywhere (touch or mouse) or WASD / arrow keys. CM.Input.dir() -> {x, y}, length 0..1
globalThis.CM = globalThis.CM || {};
(function (CM) {
  const keys = new Set(), R = 52;
  let id = null, ox = 0, oy = 0, vx = 0, vy = 0, stick, knob;
  const MAP = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
  const release = () => { id = null; vx = vy = 0; if (stick) stick.hidden = true; };
  CM.Input = {
    enabled: true,
    init(area) {
      stick = document.getElementById('stick'); knob = stick.firstElementChild;
      area.addEventListener('pointerdown', (e) => {
        if (id !== null || !CM.Input.enabled) return;
        id = e.pointerId; ox = e.clientX; oy = e.clientY;
        stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; knob.style.transform = ''; stick.hidden = false;
        try { area.setPointerCapture(id); } catch (err) { /* pointer already gone */ }
      });
      area.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id) return;
        const dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
        vx = d < 8 ? 0 : dx * k / R; vy = d < 8 ? 0 : dy * k / R;
        knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(t, (e) => { if (e.pointerId === id) release(); });
      area.addEventListener('contextmenu', (e) => e.preventDefault());
      addEventListener('keydown', (e) => {
        if (!MAP[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;   // with those it is a browser shortcut
        keys.add(e.code); e.preventDefault();
      });
      addEventListener('keyup', (e) => { if (e.key === 'Meta' || /^Meta/.test(e.code)) keys.clear(); else keys.delete(e.code); });   // a Mac never reports keys released while Cmd is down
      addEventListener('blur', () => CM.Input.reset());
    },
    reset() { keys.clear(); release(); },
    dir() {
      if (!CM.Input.enabled) return { x: 0, y: 0 };
      let x = vx, y = vy;
      for (const k of keys) { x += MAP[k][0]; y += MAP[k][1]; }
      const d = Math.hypot(x, y);
      return d > 1 ? { x: x / d, y: y / d } : { x, y };
    },
  };
})(globalThis.CM);
