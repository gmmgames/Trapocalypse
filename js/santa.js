// ------------------------------------------------------------
// santa.js
// The Santa event: Santa's sleigh sweeps back and forth over the top of the
// course dropping presents. A present falls, lands, ticks for a moment, then
// explodes and kills a runner caught close by (a shield or a Revive Heart
// still saves you, just like a spike). Every screen plays the same show: it is
// worked out from a seed the server sends and the run clock, so nothing else
// has to travel over the network.
// ------------------------------------------------------------

const Santa = {
  FIRST_PASS: 3,       // seconds into the run before the first flyover
  PASS_GAP: 9,         // seconds between the starts of flyovers
  CROSS: 4.5,          // seconds Santa takes to cross the course
  DROPS: 4,            // presents per flyover
  FUSE: 1.1,           // seconds between a present landing and the bang
  BLAST_RADIUS: 54,    // pixels
  BLAST_SHOW: 0.5,     // seconds the explosion is drawn
  STEP: 1 / 60,        // presents move in fixed steps so every screen gets the same result
  COLORS: ["#e53935", "#43a047", "#1e88e5", "#fdd835"],

  _runKey: null,
  _presents: new Map(),
  _jingled: new Set(),
  _skipped: new Set(),   // presents that found nowhere sensible to land (they are simply not dropped)

  active() { return typeof Game !== "undefined" && Game.event === "santa" && Game.phase === "run" && Game._runStartedAt > 0; },
  clock() { return (performance.now() - Game._runStartedAt) / 1000; },
  seed() { return (Math.floor(Game.eventSeed || 0) % 9973) + 1; },
  direction(k) { return (this.seed() + k) % 2 === 0 ? 1 : -1; },

  // Where Santa is during flyover number k at time t (null when he is not on screen).
  pos(k, t) {
    const u = (t - (this.FIRST_PASS + k * this.PASS_GAP)) / this.CROSS;
    if (u < 0 || u > 1) return null;
    const dir = this.direction(k), span = Level.w + 160;
    return { x: dir > 0 ? -80 + span * u : Level.w + 80 - span * u, y: 34 + Math.sin(u * 14) * 4, dir };
  },

  // Which height this present lands at. One of the course's block tops is picked at random and the
  // blocks above it are ignored while the present falls, so presents land on every layer and not only
  // the highest one. Each pick is test-dropped first, so it always really does land somewhere.
  chooseLevel(present, k, i, solids) {
    const tops = [...new Set(solids.filter((b) => b.w >= 2 * TILE && b.y > present.y + 20).map((b) => b.y))].sort((a, b) => a - b);
    for (let attempt = 0; attempt < 6; attempt++) {
      const minY = attempt < 5 && tops.length ? tops[Math.floor(Level.rand01(this.seed() + k * 31 + i, 11 + attempt) * tops.length)] - 1 : -1;
      const probe = { ...present, minY }, use = solids.filter((b) => b.y >= minY);
      for (let n = 0; n < 480; n++) {   // up to eight seconds of falling
        Physics.moveAndCollide(probe, use, this.STEP);
        if (probe.onGround) {
          // Only a spot with open air around it counts: not the inside of solid rock, where nobody could ever reach it.
          const air = { x: probe.x - 6, y: probe.y - 30, w: probe.w + 12, h: probe.h + 30 };
          if (!solids.some((b) => Physics.overlaps(air, b))) return minY;
          break;   // that landing is buried: try another height
        }
        if (probe.y > Level.h + 60) break;
      }
    }
    return null;   // nowhere good: this present is not dropped
  },

  update() {
    if (!this.active()) return;
    if (this._runKey !== Game._runStartedAt) { this._runKey = Game._runStartedAt; this._presents.clear(); this._jingled.clear(); this._skipped.clear(); }
    const t = this.clock();
    const solids = Level.solids.concat(Level.solidHazards());
    // Hand out the presents whose moment has come.
    const lastPass = Math.floor((t - this.FIRST_PASS) / this.PASS_GAP);
    for (let k = 0; k <= lastPass; k++) {
      if (!this._jingled.has(k) && this.pos(k, t)) {
        this._jingled.add(k);
        [1568, 1760, 2093].forEach((f, i) => Sfx.tone(f, i * 0.08, 0.07, "triangle", 0.1));   // sleigh bells
      }
      for (let i = 0; i < this.DROPS; i++) {
        const key = k * 10 + i;
        if (this._presents.has(key) || this._skipped.has(key)) continue;
        const fraction = 0.11 + 0.78 * ((i + 0.15 + 0.7 * Level.rand01(this.seed() + k * 31 + i, 7)) / this.DROPS);
        const td = this.FIRST_PASS + k * this.PASS_GAP + fraction * this.CROSS;
        if (t < td) continue;
        const p = this.pos(k, td);
        const present = {
          x: p.x - 7, y: p.y + 12, w: 14, h: 14, vx: p.dir * ((Level.w + 160) / this.CROSS) * 0.45, vy: 0, gravityScale: 0.45,
          td, simT: 0, landedAt: null, exploded: false, boomT: 0, checked: false, gone: false, color: this.COLORS[(k + i) % 4], minY: -1,
        };
        present.minY = this.chooseLevel(present, k, i, solids);
        if (present.minY === null) { this._skipped.add(key); continue; }
        this._presents.set(key, present);
      }
    }
    // Move every present forward to "now" in fixed steps.
    for (const [key, p] of this._presents) {
      const target = t - p.td;
      const use = solids.filter((block) => block.y >= p.minY);   // blocks above its chosen height are ignored while it falls
      while (!p.exploded && !p.gone && p.simT + this.STEP <= target) {
        p.simT += this.STEP;
        Physics.moveAndCollide(p, use, this.STEP);
        if (p.onGround && p.landedAt === null) { p.landedAt = p.simT; p.vx = 0; }
        if (p.y > Level.h + 60) p.gone = true;
        if (p.landedAt !== null && p.simT >= p.landedAt + this.FUSE) { p.exploded = true; p.boomT = p.td + p.simT; this.bang(p); }
      }
      if (p.exploded && !p.checked) {
        p.checked = true;
        // Only a blast happening right now can hurt (not one a hidden tab missed while away).
        if (t - p.boomT < 0.25 && Player.alive && !Player.finished) {
          const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
          const nx = Math.max(Player.x, Math.min(cx, Player.x + Player.w)), ny = Math.max(Player.y, Math.min(cy, Player.y + Player.h));
          if (Math.hypot(cx - nx, cy - ny) < this.BLAST_RADIUS) Player.blast();
        }
      }
      if (p.gone || (p.exploded && t - p.boomT > this.BLAST_SHOW)) this._presents.delete(key);
    }
  },

    // A soft pop (not a real explosion), quieter the farther it is from you.
  bang(p) {
    if (this.clock() - (p.td + p.simT) > 0.3) return;   // a catch-up after a hidden tab stays silent
    const far = Math.hypot(p.x + p.w / 2 - (Player.x + Player.w / 2), p.y + p.h / 2 - (Player.y + Player.h / 2));
    const near = Math.max(0.25, 1 - far / 500);
    Sfx.noise(0.2, 0.07 * near);
    Sfx.tone(170, 0, 0.12, "triangle", 0.08 * near);
  },
  
  draw(ctx) {
    if (!this.active()) return;
    const t = this.clock();
    const k = Math.floor((t - this.FIRST_PASS) / this.PASS_GAP);
    const santa = k >= 0 ? this.pos(k, t) : null;
    if (santa) this.drawSleigh(ctx, santa.x, santa.y, santa.dir);
    for (const p of this._presents.values()) this.drawPresent(ctx, p, t);
  },

  drawSleigh(ctx, x, y, dir) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(dir, 1);
    ctx.strokeStyle = "#ffd23c"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(54, 0); ctx.stroke();   // harness
    for (const rx of [30, 54]) {   // two reindeer
      ctx.fillStyle = "#8a5a2b";
      ctx.fillRect(rx - 9, -6, 18, 9); ctx.fillRect(rx + 6, -12, 7, 7);
      ctx.fillRect(rx - 7, 3, 2.5, 8); ctx.fillRect(rx + 3, 3, 2.5, 8);
      ctx.strokeStyle = "#5a3a22";
      ctx.beginPath(); ctx.moveTo(rx + 9, -12); ctx.lineTo(rx + 7, -19); ctx.moveTo(rx + 9, -12); ctx.lineTo(rx + 13, -18); ctx.stroke();
    }
    ctx.fillStyle = "#ff3b3b"; ctx.beginPath(); ctx.arc(67, -8, 2.5, 0, Math.PI * 2); ctx.fill();   // the red nose
    ctx.fillStyle = "#c62828";   // the sleigh
    ctx.beginPath(); ctx.moveTo(-26, -6); ctx.lineTo(14, -6); ctx.lineTo(10, 8); ctx.lineTo(-20, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#ffd23c"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-26, 12); ctx.lineTo(12, 12); ctx.quadraticCurveTo(20, 12, 18, 4); ctx.stroke();
    ctx.fillStyle = "#8d5a2b"; ctx.beginPath(); ctx.arc(-20, -11, 8, 0, Math.PI * 2); ctx.fill();   // the sack
    ctx.fillStyle = "#e53935"; ctx.fillRect(-8, -18, 11, 12);   // Santa
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-2, -11, 5, 0, Math.PI * 2); ctx.fill();   // beard
    ctx.fillStyle = "#f2c6a0"; ctx.fillRect(-4, -17, 6, 4);
    ctx.fillStyle = "#e53935"; ctx.beginPath(); ctx.moveTo(-6, -17); ctx.lineTo(0, -26); ctx.lineTo(4, -17); ctx.closePath(); ctx.fill();   // hat
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-6, -18, 10, 2);
    ctx.restore();
  },

  drawPresent(ctx, p, t) {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    if (p.exploded) {
      const q = Math.min(1, (t - p.boomT) / this.BLAST_SHOW);
      ctx.save();
      ctx.globalAlpha = 1 - q;
      ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.arc(cx, cy, this.BLAST_RADIUS * (0.35 + 0.65 * q), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd23c"; ctx.beginPath(); ctx.arc(cx, cy, this.BLAST_RADIUS * 0.6 * (0.3 + 0.7 * q), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(cx, cy, this.BLAST_RADIUS * 0.25 * (1 - q), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
      for (let s = 0; s < 10; s++) {
        const a = (s / 10) * Math.PI * 2 + 0.3;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * this.BLAST_RADIUS * q, cy + Math.sin(a) * this.BLAST_RADIUS * q);
        ctx.lineTo(cx + Math.cos(a) * this.BLAST_RADIUS * (q + 0.3), cy + Math.sin(a) * this.BLAST_RADIUS * (q + 0.3)); ctx.stroke();
      }
      ctx.restore();
      return;
    }
    let flash = false;
    if (p.landedAt !== null) {   // resting: show the danger zone and blink faster as the bang gets closer
      const remain = Math.max(0, p.landedAt + this.FUSE - p.simT);
      flash = Math.sin(remain * (20 + 50 * (1 - remain / this.FUSE))) > 0;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 90, 50, 0.5)"; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(cx, cy, this.BLAST_RADIUS, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    const ghost = p.landedAt === null && p.y + p.h < p.minY;   // still passing through the blocks above its landing height
    if (ghost) ctx.globalAlpha = 0.55;
    ctx.fillStyle = flash ? "#ffffff" : p.color; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = flash ? "#ff3b3b" : "#ffffff";
    ctx.fillRect(p.x + p.w / 2 - 1.5, p.y, 3, p.h); ctx.fillRect(p.x, p.y + p.h / 2 - 1.5, p.w, 3);   // ribbon
    ctx.fillRect(p.x + p.w / 2 - 4, p.y - 3, 3, 3); ctx.fillRect(p.x + p.w / 2 + 1, p.y - 3, 3, 3);   // bow
    ctx.globalAlpha = 1;
  },
};