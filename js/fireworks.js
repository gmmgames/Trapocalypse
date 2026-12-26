// ------------------------------------------------------------
// fireworks.js
// The Firework Launcher item. During a run every launcher fires a rocket in
// the direction it faces, over and over. The rocket flies in a straight line
// until it hits a block or runs out of range, then bursts. Touching the rocket
// or being caught in the burst is deadly, and the launcher's owner gets the
// kill like any other trap. Everyone's screen plays the same show: each shot is
// worked out from the launcher's position and the run clock.
// ------------------------------------------------------------

const Fireworks = {
  FIRST: 1.5,          // seconds into the run before the first shot (each launcher is offset a little)
  PERIOD: 3.2,         // seconds between shots
  CHARGE: 0.7,         // seconds of warning glow before a shot
  SPEED: 280,          // rocket speed, pixels per second
  RANGE: 340,          // how far a rocket flies before bursting
  BURST_RADIUS: 44,    // pixels
  BURST_SHOW: 0.55,    // seconds the burst is drawn
  RAY_STEP: 4,
  COLORS: ["#ffd23c", "#ff5ca8", "#4df0ff", "#9d6bff", "#5cf05a", "#ff8c1a"],

  _runKey: null,
  _shots: new Map(),

  active() { return typeof Game !== "undefined" && Game.phase === "run" && Game._runStartedAt > 0; },
  clock() { return (performance.now() - Game._runStartedAt) / 1000; },
  launchers() { return Level.hazards.filter((h) => h.kind === "firework"); },
  offset(l) { return Level.rand01(l.x, l.y) * this.PERIOD; },
  startOf(l, n) { return this.FIRST + this.offset(l) + n * this.PERIOD; },

  // Shot number n of launcher l: where it starts, which way it goes, how far, and when it bursts.
  // Worked out once and kept, so every screen gets the same flight.
  shot(l, n, solids) {
    const key = `${l.x},${l.y}:${n}`;
    let s = this._shots.get(key);
    if (s) return s;
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][(l.rot || 0) % 4];
    const x0 = l.x + l.w / 2 + dx * (l.w / 2 + 3), y0 = l.y + l.h / 2 + dy * (l.h / 2 + 3);
    const blocked = (px, py) => solids.some((o) => o !== l && px + 3 > o.x && px - 3 < o.x + o.w && py + 3 > o.y && py - 3 < o.y + o.h);
    let dist = 0;
    while (dist < this.RANGE && !blocked(x0 + dx * (dist + this.RAY_STEP), y0 + dy * (dist + this.RAY_STEP))) dist += this.RAY_STEP;
    const tf = this.startOf(l, n);
    s = { x0, y0, dx, dy, dist, tf, tb: tf + dist / this.SPEED, color: this.COLORS[Math.floor(Level.rand01(l.x + n, l.y) * this.COLORS.length)], fired: false, hit: false, burst: false };
    this._shots.set(key, s);
    return s;
  },

  // Which shot numbers could be showing right now (the one in flight or bursting, and the next one charging).
  recent(l, t) {
    const n = Math.floor((t - this.FIRST - this.offset(l)) / this.PERIOD);
    return [n - 1, n, n + 1].filter((m) => m >= 0);
  },

  update() {
    if (!this.active()) return;
    if (this._runKey !== Game._runStartedAt) { this._runKey = Game._runStartedAt; this._shots.clear(); }
    const launchers = this.launchers();
    if (!launchers.length) return;
    const t = this.clock();
    const solids = Level.solids.concat(Level.solidHazards());
    for (const l of launchers) {
      for (const m of this.recent(l, t)) {
        const s = this.shot(l, m, solids);
        if (t >= s.tf && !s.fired) { s.fired = true; Sfx.dash(); }
        // The rocket itself is deadly while it flies.
        if (t >= s.tf && t < s.tb && !s.hit && Player.alive && !Player.finished) {
          const u = t - s.tf, rx = s.x0 + s.dx * this.SPEED * u, ry = s.y0 + s.dy * this.SPEED * u;
          if (Math.abs(rx - (Player.x + Player.w / 2)) < Player.w / 2 + 4 && Math.abs(ry - (Player.y + Player.h / 2)) < Player.h / 2 + 4) { s.hit = true; Player.blast(l); }
        }
        // Then the burst, felt once at the moment it goes off.
        if (t >= s.tb && !s.burst) {
          s.burst = true;
          Sfx.noise(0.25, 0.16); Sfx.tone(700, 0, 0.12, "square", 0.1);
          if (t - s.tb < 0.25 && Player.alive && !Player.finished) {
            const bx = s.x0 + s.dx * s.dist, by = s.y0 + s.dy * s.dist;
            const nx = Math.max(Player.x, Math.min(bx, Player.x + Player.w)), ny = Math.max(Player.y, Math.min(by, Player.y + Player.h));
            if (Math.hypot(bx - nx, by - ny) < this.BURST_RADIUS) Player.blast(l);
          }
        }
      }
    }
  },

  draw(ctx) {
    if (!this.active()) return;
    const launchers = this.launchers();
    if (!launchers.length) return;
    const t = this.clock();
    const solids = Level.solids.concat(Level.solidHazards());
    for (const l of launchers) {
      for (const m of this.recent(l, t)) {
        const s = this.shot(l, m, solids);
        const bx = s.x0 + s.dx * s.dist, by = s.y0 + s.dy * s.dist;
        if (t >= s.tf - this.CHARGE && t < s.tf) {   // charging: the muzzle glows and the burst spot is marked
          const q = 1 - (s.tf - t) / this.CHARGE;
          ctx.save();
          ctx.globalAlpha = 0.35 + 0.5 * q; ctx.fillStyle = s.color;
          ctx.beginPath(); ctx.arc(s.x0, s.y0, 3 + 7 * q, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        if (t >= s.tf - this.CHARGE && t < s.tb) {   // faint ring where it will burst
          ctx.save();
          ctx.strokeStyle = s.color; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.arc(bx, by, this.BURST_RADIUS, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (t >= s.tf && t < s.tb) this.drawRocket(ctx, s, t - s.tf);
        else if (t >= s.tb && t < s.tb + this.BURST_SHOW) this.drawBurst(ctx, s, bx, by, (t - s.tb) / this.BURST_SHOW);
      }
    }
  },

  drawRocket(ctx, s, u) {
    const rx = s.x0 + s.dx * this.SPEED * u, ry = s.y0 + s.dy * this.SPEED * u;
    ctx.save();
    ctx.translate(rx, ry); ctx.rotate(Math.atan2(s.dy, s.dx));
    const flicker = 5 + 4 * Math.abs(Math.sin(u * 60));
    ctx.fillStyle = "#ff8c1a"; ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(-5 - flicker, 0); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();   // flame
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-5, -2.5, 10, 5);
    ctx.fillStyle = s.color; ctx.beginPath(); ctx.moveTo(5, -2.5); ctx.lineTo(9, 0); ctx.lineTo(5, 2.5); ctx.closePath(); ctx.fill();   // tip
    ctx.restore();
    ctx.save();
    ctx.fillStyle = s.color;
    for (let k = 1; k <= 5; k++) {   // a few sparks falling behind it
      ctx.globalAlpha = 0.6 - k * 0.1;
      ctx.fillRect(rx - s.dx * k * 7 + (Level.rand01(k, Math.floor(u * 30)) - 0.5) * 6, ry - s.dy * k * 7 + (Level.rand01(Math.floor(u * 30), k) - 0.5) * 6, 2, 2);
    }
    ctx.restore();
  },

  drawBurst(ctx, s, bx, by, q) {
    ctx.save();
    const r = this.BURST_RADIUS * (1 - (1 - q) * (1 - q));
    ctx.globalAlpha = 0.5 * (1 - q); ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.9 * (1 - q); ctx.strokeStyle = s.color; ctx.lineWidth = 2.5;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), droop = 14 * q * q;
      ctx.beginPath(); ctx.moveTo(bx + c * (r - 8), by + sn * (r - 8) + droop); ctx.lineTo(bx + c * r, by + sn * r + droop); ctx.stroke();
    }
    ctx.globalAlpha = 1 - q; ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(bx, by, 6 * (1 - q), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
};