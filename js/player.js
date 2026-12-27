// ------------------------------------------------------------
// player.js
// The runner. A little glowing square with feelings.
// Try changing the numbers at the top and see what happens.
// ------------------------------------------------------------

const Player = {
  // --- tuning knobs ---
  RUN_SPEED: 260,      // pixels per second sideways
  JUMP_SPEED: 720,     // how hard we launch upward (bigger = higher jump)
  COYOTE_TIME: 0.08,   // seconds you can still jump after walking off an edge
  JUMP_BUFFER: 0.10,   // seconds a jump press is "remembered" before landing
  SPIKE_INSET_SIDE: 4, // pixels shaved off each side of a spike's deadly area
  SPIKE_INSET_TOP: 6,  // pixels shaved off the top, so grazing the tips is not a death
  GLUE_FACTOR: 0.35,   // how much of your speed you keep inside glue
  GLUE_JUMP: 0.45,     // how much of a jump you get while stuck in glue (a stubby hop)
  KNOCK_SPEED: 650,    // pixels per second a bumper throws you
  KNOCK_TIME: 0.3,     // seconds a bumper overrides your controls
  CRUMBLE_DELAY: 0.35, // seconds a crumbler holds after you land on it
  SPRING_SPEED: 1050,  // how hard a Spring launches you (a normal jump is 720)
  ICE_GRIP: 4,         // how quickly your speed catches up with your input on Ice (lower = slipperier)
  WALL_SLIDE_SPEED: 110, // top falling speed while pressed against a wall
  WALL_JUMP_VX: 340,   // sideways speed a wall jump throws you away from the wall
  WALL_JUMP_LOCK: 0.18, // seconds a wall jump overrides your left/right
  WALL_COYOTE: 0.1,    // seconds you can still wall jump after leaving the wall

  // --- the body the physics engine moves ---
  x: 0, y: 0, w: 22, h: 26,
  vx: 0, vy: 0,
  onGround: false,

  // --- state ---
  color: "#ff3c78",    // body color; online mode sets this to the color you picked
  facing: 1,           // 1 = right, -1 = left
  alive: true,
  finished: false,
  _coyote: 0,
  _buffer: 0,
  _shortHop: true,     // whether letting go of jump can cut the current jump short
  onWall: 0,           // set by the physics: 1 wall on the right, -1 on the left, 0 none
  _wallCoyote: 0,      // seconds left in which a wall jump is still allowed
  _wallSide: 0,        // which side that wall was on
  _wallLock: 0,        // seconds a wall jump still steers us
  _wallLockVx: 0,
  sliding: false,      // pressed against a wall and easing down it
  _iceVx: 0,           // your actual sideways speed on ice, which lags behind what you press
  _knock: 0,           // seconds left of bumper knockback
  _knockVx: 0,         // and which way it throws us

  // --- Final Battle weapon (null outside a Final Battle) ---
  //   boots    one extra jump while in the air
  //   dash     X / Shift: a short burst forward, 1.5 s cooldown
  //   shield   the first spike touch is survived
  //   freeze   X / Shift once: the other fighters freeze (the server tells everyone)
  //   bomb     X / Shift once: a spike trap appears under your feet (via the server)
  //   feather  gravity is a bit more than half
  weapon: null,
  weaponUsed: false,   // for the one-shot weapons
  gravityScale: 1,
  _boots: 0,           // mid-air jumps still available before landing again
  _dash: 0,            // seconds of dash left
  _dashCooldown: 0,
  _shield: false,
  _immune: 0,          // seconds of spike immunity after the shield pops
  frozen: 0,           // seconds left frozen by a Freeze Ray

  // Put the player back at the start, fresh.
  spawn() {
    this.x = Level.start.x;
    this.y = Level.start.y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;   // every start point is on the ground, so no "landing" puff on spawn
    this.alive = true;
    this.finished = false;
    this.facing = 1;
    this._coyote = 0;
    this._buffer = 0;
    this._knock = 0;
    this._dash = 0; this._dashCooldown = 0; this._immune = 0; this.frozen = 0;
    this.onWall = 0; this._wallCoyote = 0; this._wallLock = 0; this.sliding = false;
    this.setWeapon(this.weapon);   // re-arm whatever we hold (nothing outside a Final Battle)
  },

  // Hand the runner a weapon (or null to take it away). Called at run start.
  setWeapon(weapon) {
    this.weapon = weapon;
    this.weaponUsed = false;
    this._boots = weapon === "boots" ? 1 : 0;
    this._shield = weapon === "shield";
    this.gravityScale = weapon === "feather" ? 0.55 : 1;
  },

  update(dt) {
    // Crumblers that someone stepped on count down, then give way.
    for (const c of Level.hazards) {
      if (c.kind === "crumble" && c._crumbleAt !== undefined && !c._gone) {
        c._crumbleAt -= dt;
        if (c._crumbleAt <= 0) { c._gone = true; Dust.spawn(c.x + c.w / 2, c.y + c.h, 10, c.w); Sfx.crumble(); }
      }
    }
    if (!this.alive || this.finished) return;

    // Frozen by a Freeze Ray: you just stand there (gravity still applies).
    if (this.frozen > 0) {
      this.frozen -= dt;
      this.vx = 0;
      Physics.moveAndCollide(this, Level.solids.concat(Level.drawnSolids(), Level.movingSolids(), Level.solidHazards()), dt);   // pencil blocks, movers and planks count as ground
      return;
    }
    this._immune = Math.max(0, this._immune - dt);
    this._dashCooldown = Math.max(0, this._dashCooldown - dt);

    // 1. Sideways movement straight from input
    this.vx = 0;
    const event = typeof Game !== "undefined" ? Game.event : null;   // this round's random event, if any
    const speed = this.RUN_SPEED * (event === "haste" ? 1.4 : event === "snowfall" ? 0.8 : 1) * (typeof Game !== "undefined" && Game.speedshoes ? 1.35 : 1);
    if (Input.left)  { this.vx = -speed; this.facing = -1; }
    if (Input.right) { this.vx =  speed; this.facing =  1; }

    // Glue: wading through it is slow, and you cannot jump out of it.
    const inGlue = Level.hazards.some((h) => h.kind === "glue" && Physics.overlaps(this, h));
    if (inGlue) this.vx *= this.GLUE_FACTOR;

    // Ice: your speed only drifts toward what you press, so you slide on after letting go.
    const onIce = this.onGround && (event === "iceage" || event === "snowfall" || Level.hazards.some((h) => h.kind === "ice" && Physics.overlaps(this, h)));
    if (onIce) { this._iceVx += (this.vx - this._iceVx) * Math.min(1, dt * this.ICE_GRIP); this.vx = this._iceVx; }
    else this._iceVx = this.vx;

    // A bumper's throw, or a wall jump, overrides your controls for a moment.
    if (this._knock > 0) { this._knock -= dt; this.vx = this._knockVx; }
    if (this._wallLock > 0) { this._wallLock -= dt; this.vx = this._wallLockVx; }

    // Weapon button: dash, or ask the server to freeze / drop a bomb.
    if (Input.usePressed && typeof Game !== "undefined" && Game.bat) Game.swingBat();   // the Baseball Bat
    // Throwables (the Teleport Ball): hold USE to aim and build power, let go to throw.
    if (typeof Game !== "undefined" && Game.portal) {
      if (Input.use) Game.chargeThrow(dt);
      else if (Game._charge > 0) Game.releaseThrow();
    }
    if (Input.usePressed && this.weapon) {
      if (this.weapon === "dash" && this._dashCooldown <= 0) { this._dash = 0.15; this._dashCooldown = 1.5; Sfx.dash(); }
      if ((this.weapon === "freeze" || this.weapon === "bomb") && !this.weaponUsed) Game.useWeapon();
    }
    if (this._dash > 0) { this._dash -= dt; this.vx = this.facing * 900; this.vy = 0; }

    // 2. Jump forgiveness timers.
    //    Coyote time: a tiny grace period after leaving a ledge.
    //    Jump buffer: press slightly before landing and it still counts.
    this._coyote = this.onGround ? this.COYOTE_TIME : this._coyote - dt;
    this._buffer = Input.jumpPressed ? this.JUMP_BUFFER : this._buffer - dt;
    if (this._buffer > 0 && this._coyote > 0) {
      this.vy = -this.JUMP_SPEED * (inGlue ? this.GLUE_JUMP : 1);   // negative Y is UP on a canvas; glue allows only a stubby hop
      this._buffer = 0;
      this._coyote = 0;
      this._shortHop = true;        // this jump can be cut short by letting go
      Sfx.jump();
    } else if (Input.jumpPressed && !this.onGround && this._coyote <= 0 && this._wallCoyote > 0 && !inGlue) {
      // Wall jump: kick off the wall, away from it and up.
      this.vy = -this.JUMP_SPEED * 0.9;
      this._wallLock = this.WALL_JUMP_LOCK;
      this._wallLockVx = -this._wallSide * this.WALL_JUMP_VX;
      this.facing = -this._wallSide;
      this._wallCoyote = 0;
      this._shortHop = false;   // a tap is enough: the kick is never cut short
      Dust.spawn(this.x + (this._wallSide > 0 ? this.w : 0), this.y + this.h * 0.7, 6, 8);
      Sfx.jump();
    } else if (Input.jumpPressed && this._boots > 0 && !this.onGround && this._coyote <= 0) {
      // Rocket Boots: one more jump from thin air. A tap gives the full boost.
      this.vy = -this.JUMP_SPEED * 0.9;
      this._boots -= 1;
      this._shortHop = false;
      Dust.spawn(this.x + this.w / 2, this.y + this.h, 8, 20);
      Sfx.boots();
    }

    // Trap doors: standing on one and pressing down (S) drops you through it into whatever is below.
    if (Input.downPressed && this.onGround) {
      const feet = { x: this.x + 3, y: this.y + this.h, w: this.w - 6, h: 2 };
      const door = Level.doors.find((door) => Physics.overlaps(feet, door));
      if (door) {
        door._found = true;
        door._openUntil = (typeof performance !== "undefined" ? performance.now() : Date.now()) + 800;
        this.y = door.y + door.h + 1;
        this.vy = 150;
        this.onGround = false;
        this._coyote = 0;
        Dust.spawn(door.x + door.w / 2, door.y, 10, door.w);
        Sfx.crumble();
      }
    }
    // Landing refills the mid-air jumps: one for the Final Battle boots, one per pair picked up.
    const spareJumps = (this.weapon === "boots" ? 1 : 0) + (typeof Game !== "undefined" ? Number(Game.boots) || 0 : 0);
    if (this.onGround && spareJumps > 0) this._boots = spareJumps;

    // Let go of jump early = shorter hop. Feels much better than fixed jumps.
    if (this._shortHop && !Input.jump && this.vy < -200 && this._dash <= 0) this.vy = -200;

    // 3. Move and bump into things. Crumblers count as solid until they give way.
    const wasOnGround = this.onGround;   // remembered so we can tell a landing from standing still
    // Standing on a moving platform? It carries you along before anything else moves.
    for (const belt of Level.hazards) {
      if (belt.kind !== "belt") continue;
      const onBelt = this.onGround && Math.abs(this.y + this.h - belt.y) < 3 && this.x + this.w > belt.x && this.x < belt.x + belt.w;
      // Every Generator feeding the belt (up to three) makes it run half again as fast.
      if (onBelt) this.vx += ((belt.rot || 0) >= 2 ? -1 : 1) * BELT_SPEED * (1 + 0.5 * Level.powerOf(belt));
    }
    for (const fan of Level.hazards) {
      if (fan.kind !== "fan") continue;
      // Every Generator feeding the fan (up to three) makes the draft reach two tiles higher and
      // blow harder. While the Generators are resting the fan is back to its plain self.
      const power = Level.powerOf(fan), { dx, dy, zone } = Level.fanDraft(fan);
      if (Physics.overlaps(this, zone)) {
        if (dy < 0) {            // blowing up (exactly as before)
          this.vy -= (3600 + 1200 * power) * dt;
          const fastest = -(330 + 100 * power);
          if (this.vy < fastest) this.vy = fastest;
        } else if (dy > 0) {     // blowing down: shoves you toward the floor (the usual fall cap still applies)
          this.vy += (3600 + 1200 * power) * dt;
        } else {                 // blowing sideways: carries you along, the way a belt does
          this.vx += dx * (170 + 50 * power);
        }
      }
    }
    const movers = Level.movingSolids();
    const walls = Level.solids.concat(Level.drawnSolids(), Level.solidHazards());
    for (const mover of movers) {
      const dx = mover.x - mover.prevX, dy = mover.y - mover.prevY;
      const onIt = this.onGround && Math.abs(this.y + this.h - mover.prevY) < 3 && this.x + this.w > mover.prevX && this.x < mover.prevX + mover.w;
      if (!onIt || !(dx || dy)) continue;
      // Carried into a wall? Then the platform slides out from under you instead of shoving you
      // through (or on top of) the wall: you stay put and drop off its edge.
      const moved = { x: this.x + dx, y: this.y + dy, w: this.w, h: this.h };
      const blocked = walls.some((wall) => Physics.overlaps(moved, wall)) || movers.some((other) => other !== mover && Physics.overlaps(moved, other));
      if (!blocked) { this.x += dx; this.y += dy; }
    }
    const solids = Level.solids.concat(Level.drawnSolids(), Level.movingSolids(), Level.solidHazards(), Level.hazards.filter((h) => h.kind === "crumble" && !h._gone));
    if (this._dash > 0) this.gravityScale = 0;   // a dash flies level
    Physics.moveAndCollide(this, solids, dt);
    if (this._dash <= 0) this.gravityScale = (this.weapon === "feather" || (typeof Game !== "undefined" && Game.feather) ? 0.55 : 1) * (event === "lowgravity" ? 0.5 : 1);

    // Wall slide: in the air, falling, pushing into a wall -> ease down it slowly,
    // and remember the wall for a moment so a wall jump still works just after letting go.
    const pushingIntoWall = (this.onWall === 1 && Input.right) || (this.onWall === -1 && Input.left);
    this.sliding = !this.onGround && this.vy > 0 && pushingIntoWall && !inGlue;
    if (this.sliding) {
      this.vy = Math.min(this.vy, this.WALL_SLIDE_SPEED);
      this._wallCoyote = this.WALL_COYOTE;
      this._wallSide = this.onWall;
      Dust.trail("wall", this.x + (this.onWall > 0 ? this.w : 0), this.y + this.h, dt);
    } else {
      this._wallCoyote -= dt;
    }

    // Traps are checked after movement so touching a spike is immediately fatal.
    // The deadly box is a little smaller than the drawn tile (a "hitbox" is the
    // invisible rectangle used for touching), so near misses feel fair.
    for (const hazard of Level.hazards) {
      if (hazard.kind && hazard.kind !== "spike" && hazard.kind !== "longspike") continue;   // only spikes kill
      if (this._immune > 0) break;
      // Turned spikes (pointing sideways or down) use an even inset all round instead.
      const deadly = hazard.rot ? { x: hazard.x + 4, y: hazard.y + 4, w: hazard.w - 8, h: hazard.h - 8 } : {
        x: hazard.x + this.SPIKE_INSET_SIDE,
        y: hazard.y + this.SPIKE_INSET_TOP,
        w: hazard.w - this.SPIKE_INSET_SIDE * 2,
        h: hazard.h - this.SPIKE_INSET_TOP,
      };
      if (Physics.overlaps(this, deadly)) {
        if (this._shield) {
          // The shield takes the hit: it pops, and you are safe for a moment to get clear.
          this._shield = false;
          this._immune = 0.6;
          Sfx.shieldPop();
          Game.say("Shield popped!", 1.5);
          break;
        }
        if (typeof Game !== "undefined" && Game.buckler > 0) {
          // The Shield item soaks the hit: one point of its health gone.
          Game.buckler -= 1;
          this._immune = 0.6;
          Sfx.shieldPop();
          Game.say(Game.buckler > 0 ? `Shield took the hit! ${Game.buckler} left` : "Shield broke!", 1.5);
          break;
        }
        if (typeof Game !== "undefined" && Game.revive > 0) {
          // A Revive Heart: one more life, back at the start. Two hearts, two more lives.
          Game.revive -= 1;
          this.x = Level.start.x; this.y = Level.start.y; this.vx = 0; this.vy = 0;
          this._immune = 1.0;
          Sfx.boots();
          Dust.spawn(this.x + this.w / 2, this.y + this.h, 14, 24);
          Game.say(Game.revive > 0 ? `Second chance! ${Game.revive} more in hand.` : "Second chance! The heart brought you back.", 2.5);
          break;
        }
        this.die(hazard);   // pass the spike along so its owner can get credit
        return;
      }
    }

    // Rising lava: touching it is the end (a Revive Heart still brings you back).
    if (Level.lava && this._immune <= 0 && this.y + this.h - 3 > Level.lavaY()) {
      if (typeof Game !== "undefined" && Game.revive > 0) {
        Game.revive -= 1;
        this.x = Level.start.x; this.y = Level.start.y; this.vx = 0; this.vy = 0; this._immune = 1.0;
        Sfx.boots(); Game.say("Second chance! The heart pulled you out of the lava.", 2.5);
      } else { this.die(null); return; }
    }

    // Bumpers: touch one and it throws you straight away from its center, so the
    // angle you hit it at decides where you go. Land on top: launched up. Clip the
    // side: flung sideways. Catch the underside: slammed down.
    if (this._knock <= 0) {
      const bumper = Level.hazards.find((h) => h.kind === "bumper" && Physics.overlaps(this, h));
      if (bumper) {
        let dx = (this.x + this.w / 2) - (bumper.x + bumper.w / 2);
        let dy = (this.y + this.h / 2) - (bumper.y + bumper.h / 2);
        const length = Math.hypot(dx, dy) || 1;
        dx /= length; dy /= length;
        if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) { dx = -this.facing; dy = 0; }   // dead center: straight back
        this._knock = this.KNOCK_TIME;
        this._knockVx = dx * this.KNOCK_SPEED;
        this.vy = dy * this.KNOCK_SPEED - 120;   // a touch of lift so ground bumpers still pop you up a bit
        this._shortHop = false;                  // a throw is not a jump: letting go must not cut it short
        Sfx.bump();
      }
    }

       // Springs: touch one and it launches you the way it faces (up, unless it was turned). It only fires while you are
    // moving against its push, or standing, so the launch itself does not re-trigger it: an upward spring needs you
    // moving down, a rightward one needs you moving left, and so on.
    {
      // A spring that just fired needs SPRING_COOLDOWN seconds before it can fire again.
      const spring = Level.hazards.find((h) => h.kind === "spring" && Physics.overlaps(this, h) && !Level.springCooling(h) &&
        this.vx * Level.springDir(h)[0] + this.vy * Level.springDir(h)[1] <= 0);
      if (spring) {
        const [sx, sy] = Level.springDir(spring), power = 1 + 0.3 * Level.powerOf(spring);   // every Generator feeding the spring adds 30%
        if (sx === 0) this.vy = sy * this.SPRING_SPEED * power;   // straight up (or down)
        else { this._knock = this.KNOCK_TIME; this._knockVx = sx * this.SPRING_SPEED * 0.7 * power; this.vy = -280; }   // sideways: thrown across, with a little lift
        this.onGround = false;
        this._shortHop = false;
        spring.bouncedAt = performance.now();   // starts the squash-and-stretch animation
        Dust.spawn(spring.x + spring.w / 2, spring.y + spring.h, 10, spring.w);
        Sfx.bump();
      }
    }
    
    // Crumblers: landing on one starts its countdown.
    if (this.onGround) {
      for (const c of Level.hazards) {
        if (c.kind === "crumble" && !c._gone && c._crumbleAt === undefined &&
            this.y + this.h === c.y && this.x < c.x + c.w && this.x + this.w > c.x) c._crumbleAt = this.CRUMBLE_DELAY;
      }
    }

    // 4. Keep inside the left and right edges of the level
    if (this.x < 0) this.x = 0;
    if (this.x + this.w > Level.w) this.x = Level.w - this.w;

    // 5. Fell off the bottom? That is a death.
    if (this.y > Level.h + 100) { this.die(); return; }

    // 6. Dust under our feet. We only get here if the spikes didn't get us,
    //    so a landing on spikes never puffs (the spike check above returned).
    const feetX = this.x + this.w / 2, feetY = this.y + this.h;
    if (this.onGround && !wasOnGround) Dust.landing(feetX, feetY);
    else if (this.onGround && this.vx !== 0) Dust.trail("me", feetX, feetY, dt);

    // 7. Touched the flag? Victory.
    if (Physics.overlaps(this, Level.flag)) this.finish();
  },

  // hazard is the spike that got us, or nothing if we fell off the bottom.
  die(hazard = null) {
    this.alive = false;
    Game.onPlayerDied(hazard);
  },

    // Something explosive went off right beside us (Santa's presents). The same protections as a spike:
  // a shield or a Revive Heart saves you, otherwise it is the end.
  blast(source = null) {
    if (!this.alive || this.finished || this._immune > 0) return;
    if (this._shield) { this._shield = false; this._immune = 0.6; Sfx.shieldPop(); Game.say("Shield popped!", 1.5); return; }
    if (Game.buckler > 0) {
      Game.buckler -= 1; this._immune = 0.6; Sfx.shieldPop();
      Game.say(Game.buckler > 0 ? `Shield took the hit! ${Game.buckler} left` : "Shield broke!", 1.5);
      return;
    }
    if (Game.revive > 0) {
      Game.revive -= 1;
      this.x = Level.start.x; this.y = Level.start.y; this.vx = 0; this.vy = 0; this._immune = 1.0;
      Sfx.boots(); Dust.spawn(this.x + this.w / 2, this.y + this.h, 14, 24);
      Game.say(Game.revive > 0 ? `Second chance! ${Game.revive} more in hand.` : "Second chance! The heart brought you back.", 2.5);
      return;
    }
    this.die(source);   // the launcher or trap that did it, so its owner gets the kill
  },

  finish() {
    this.finished = true;
    Game.onPlayerFinished();
  },

  avatar: "cube",      // which character model you picked in the lobby

  draw(ctx) {
    if (!this.alive) return;
    drawAvatar(ctx, this.x, this.y, this.w, this.h, this.color, this.facing, this.avatar);

    // Shield: a ring. Frozen: an icy tint.
    if (this._shield || this._immune > 0) {
      ctx.strokeStyle = this._shield ? "rgba(120, 220, 255, 0.9)" : "rgba(120, 220, 255, 0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(this.x + this.w / 2, this.y + this.h / 2, 20, 0, Math.PI * 2); ctx.stroke();
    }
    if (this.frozen > 0) {
      ctx.fillStyle = "rgba(160, 230, 255, 0.55)";
      ctx.fillRect(this.x - 3, this.y - 3, this.w + 6, this.h + 6);
    }

  },
};

// Every runner is the same 22x26 box for the physics; the avatar only changes how the
// box is painted. Shared by your own runner and everyone else's.
// Every shape uses the same 22x26 hitbox; ears, horns and tails are just paint.
const AVATARS = ["cube", "ball", "wedge", "ghost", "diamond", "dino", "unicorn", "cat", "bunny", "robot", "frog", "penguin", "alien", "duck", "bear", "slime", "steamboat"];
// "steamboat" is a secret: a 1928-style black-and-white cartoon mouse (the old public-domain
// Steamboat Willie look), only for players who typed "mouse" into their name.
const SECRET_AVATARS = { steamboat: (name) => /mouse/i.test(name || "") };
function drawAvatar(ctx, x, y, w, h, color, facing, avatar) {
  ctx.save();
  // Draw everything as if facing right, then mirror the whole thing when facing left.
  const cx = x + w / 2;
  if (facing === -1) { ctx.translate(cx * 2, 0); ctx.scale(-1, 1); }
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  const cy = y + h / 2, INK = "#0b0b14";
  const eyes = (eyeY, frontX, spread = 6, size = 4) => {   // two dots, the front one at frontX
    ctx.fillStyle = INK;
    ctx.fillRect(frontX, eyeY, size, size);
    ctx.fillRect(frontX - spread, eyeY, size, size);
  };
  ctx.beginPath();
  if (avatar === "ball") {
    ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.shadowBlur = 0; eyes(y + 7, x + 13);
  } else if (avatar === "wedge") {
    ctx.moveTo(x, y); ctx.lineTo(x + w, cy); ctx.lineTo(x, y + h); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; eyes(y + h / 2 - 2, x + 11, 4);
  } else if (avatar === "ghost") {
    ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2); ctx.arc(cx, y + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w * 0.75, y + h - 5); ctx.lineTo(x + w * 0.5, y + h); ctx.lineTo(x + w * 0.25, y + h - 5); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; eyes(y + 7, x + 13);
  } else if (avatar === "diamond") {
    ctx.moveTo(cx, y); ctx.lineTo(x + w, cy); ctx.lineTo(cx, y + h); ctx.lineTo(x, cy); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0; eyes(y + 9, x + 13, 5, 3);
  } else if (avatar === "dino") {
    // Stocky body, head poking forward, tail out the back, plates down the spine.
    ctx.roundRect(x, y + 8, w - 4, h - 8, 4);                       // body
    ctx.rect(x + 8, y + 2, w - 4, 11);                               // head
    ctx.moveTo(x, y + 14); ctx.lineTo(x - 6, y + 20); ctx.lineTo(x + 2, y + 22); ctx.closePath();   // tail
    for (let i = 0; i < 3; i++) { const px = x + 1 + i * 5; ctx.moveTo(px, y + 9); ctx.lineTo(px + 2.5, y + 4); ctx.lineTo(px + 5, y + 9); }   // plates
    ctx.fill(); ctx.shadowBlur = 0;
    eyes(y + 5, x + 20, 0, 3);
    ctx.fillRect(x + 18, y + 10, 8, 1.5);                            // mouth line
  } else if (avatar === "unicorn") {
    // Horse head on a chest, a swoop of mane, and a horn.
    ctx.roundRect(x, y + 10, w, h - 10, 5);                          // chest
    ctx.roundRect(x + 4, y + 4, w - 2, 13, 4);                       // head + muzzle
    ctx.moveTo(x + 2, y + 6); ctx.lineTo(x - 3, y + 14); ctx.lineTo(x + 4, y + 18); ctx.closePath();   // mane
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffe66d";                                       // golden horn
    ctx.beginPath(); ctx.moveTo(x + 9, y + 5); ctx.lineTo(x + 12, y - 5); ctx.lineTo(x + 15, y + 5); ctx.closePath(); ctx.fill();
    eyes(y + 7, x + 15, 0, 3);
    ctx.fillRect(x + 22, y + 12, 2, 2);                              // nostril
  } else if (avatar === "cat") {
    ctx.rect(x, y + 6, w, h - 6);
    ctx.moveTo(x, y + 7); ctx.lineTo(x + 3, y - 1); ctx.lineTo(x + 8, y + 6);            // ears
    ctx.moveTo(x + w - 8, y + 6); ctx.lineTo(x + w - 3, y - 1); ctx.lineTo(x + w, y + 7);
    ctx.fill(); ctx.shadowBlur = 0;
    eyes(y + 11, x + 14, 7);
    ctx.fillStyle = INK; ctx.fillRect(x + 10, y + 16, 2, 2);          // nose
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    for (const wy of [16, 19]) { ctx.fillRect(x - 3, y + wy, 7, 1); ctx.fillRect(x + w - 4, y + wy, 7, 1); }   // whiskers
  } else if (avatar === "bunny") {
    ctx.roundRect(x, y + 8, w, h - 8, 5);
    ctx.roundRect(x + 3, y - 6, 6, 16, 3);                           // two tall ears
    ctx.roundRect(x + 13, y - 6, 6, 16, 3);
    ctx.fill(); ctx.shadowBlur = 0;
    eyes(y + 13, x + 14, 7, 3);
    ctx.fillStyle = "#ffb3c9"; ctx.fillRect(x + 10, y + 17, 3, 2);     // pink nose
  } else if (avatar === "robot") {
    ctx.rect(x, y + 4, w, h - 4);
    ctx.rect(cx - 1, y - 2, 2, 7);                                    // antenna
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(cx, y - 3, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK; ctx.fillRect(x + 3, y + 8, w - 6, 6);        // visor
    ctx.fillStyle = "#7dffb3"; ctx.fillRect(x + 6, y + 10, 3, 2); ctx.fillRect(x + 13, y + 10, 3, 2);   // glowing eyes
    ctx.fillStyle = INK; for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + i * 4, y + 18, 2, 3);        // teeth
  } else if (avatar === "frog") {
    // Squat body, two bulging eyes on top, a wide grin.
    ctx.roundRect(x, y + 8, w, h - 8, 7);
    ctx.moveTo(x + 5, y + 8); ctx.arc(x + 5, y + 8, 5, 0, Math.PI * 2);
    ctx.moveTo(x + w - 5, y + 8); ctx.arc(x + w - 5, y + 8, 5, 0, Math.PI * 2);
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#f4f4ff"; ctx.fillRect(x + 3, y + 5, 4, 4); ctx.fillRect(x + w - 7, y + 5, 4, 4);
    ctx.fillStyle = INK; ctx.fillRect(x + 5, y + 6, 2, 3); ctx.fillRect(x + w - 5, y + 6, 2, 3);
    ctx.fillRect(x + 4, y + 17, w - 8, 2);   // grin
  } else if (avatar === "penguin") {
    ctx.roundRect(x, y, w, h, 9);
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#f4f4ff"; ctx.beginPath(); ctx.ellipse(cx, y + 16, 7, 9, 0, 0, Math.PI * 2); ctx.fill();   // belly
    ctx.fillStyle = "#ffb830"; ctx.beginPath(); ctx.moveTo(cx + 2, y + 9); ctx.lineTo(cx + 9, y + 11); ctx.lineTo(cx + 2, y + 13); ctx.closePath(); ctx.fill();   // beak
    ctx.fillRect(x + 3, y + h - 3, 7, 3); ctx.fillRect(x + w - 10, y + h - 3, 7, 3);   // feet
    eyes(y + 6, x + 12, 5, 3);
  } else if (avatar === "alien") {
    // Big domed head on a thin body, two antennae.
    ctx.moveTo(x, y + 14); ctx.arc(cx, y + 11, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + 14);
    ctx.lineTo(cx + 5, y + h); ctx.lineTo(cx - 5, y + h); ctx.closePath();
    ctx.rect(cx - 6, y - 4, 2, 6); ctx.rect(cx + 4, y - 4, 2, 6);
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(cx - 4, y + 11, 3, 4.5, 0.3, 0, Math.PI * 2); ctx.ellipse(cx + 5, y + 11, 3, 4.5, -0.3, 0, Math.PI * 2); ctx.fill();   // big black eyes
    ctx.fillStyle = "#5cf05a"; ctx.beginPath(); ctx.arc(cx - 5, y - 4, 2, 0, Math.PI * 2); ctx.arc(cx + 5, y - 4, 2, 0, Math.PI * 2); ctx.fill();   // antenna tips
  } else if (avatar === "duck") {
    ctx.roundRect(x, y + 10, w, h - 10, 7);                        // body
    ctx.moveTo(x + w - 2, y + 8); ctx.arc(x + w - 8, y + 8, 7, 0, Math.PI * 2);   // head, forward
    ctx.moveTo(x + 2, y + 12); ctx.lineTo(x - 5, y + 9); ctx.lineTo(x + 2, y + 16);   // tail
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffb830"; ctx.beginPath(); ctx.moveTo(x + w - 2, y + 7); ctx.lineTo(x + w + 6, y + 9); ctx.lineTo(x + w - 2, y + 11); ctx.closePath(); ctx.fill();   // bill
    ctx.fillRect(x + 6, y + h - 3, 5, 3); ctx.fillRect(x + 13, y + h - 3, 5, 3);   // feet
    ctx.fillStyle = INK; ctx.fillRect(x + w - 9, y + 5, 3, 3);
  } else if (avatar === "bear") {
    ctx.roundRect(x, y + 4, w, h - 4, 8);
    ctx.moveTo(x + 5, y + 5); ctx.arc(x + 5, y + 5, 4, 0, Math.PI * 2);   // round ears
    ctx.moveTo(x + w - 5, y + 5); ctx.arc(x + w - 5, y + 5, 4, 0, Math.PI * 2);
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#f4f4ff"; ctx.beginPath(); ctx.ellipse(cx, y + 16, 5, 4, 0, 0, Math.PI * 2); ctx.fill();   // muzzle
    ctx.fillStyle = INK; ctx.fillRect(cx - 1, y + 14, 3, 2);
    eyes(y + 9, x + 14, 7, 3);
  } else if (avatar === "slime") {
    // A wobbling blob that squishes and stretches over time.
    const wob = Math.sin((typeof performance !== "undefined" ? performance.now() : 0) / 180) * 2;
    ctx.moveTo(x, y + h);
    ctx.quadraticCurveTo(x - 2, y + 10 - wob, cx - 3, y + 6 + wob);
    ctx.quadraticCurveTo(cx + 6, y - 2 + wob, x + w + 1, y + 12 - wob);
    ctx.lineTo(x + w, y + h); ctx.closePath();
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.ellipse(cx - 5, y + 10, 3, 1.6, -0.5, 0, Math.PI * 2); ctx.fill();   // glossy spot
    eyes(y + 14, x + 13, 6, 3);
  } else if (avatar === "steamboat") {
    // Old-film cartoon mouse in black and white; your color only shows in the glow.
    const PAPER = "#f4f1e0";
    // All the ink in one path and one fill, so the colored glow sits under it, never on it.
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(cx - 2, y + 4); ctx.arc(cx - 7, y + 4, 5, 0, Math.PI * 2);                    // ears
    ctx.moveTo(cx + 12, y + 4); ctx.arc(cx + 7, y + 4, 5, 0, Math.PI * 2);
    ctx.moveTo(cx + 8.5, y + 11); ctx.arc(cx, y + 11, 8.5, 0, Math.PI * 2);                 // head
    ctx.moveTo(cx + 14, y + 14); ctx.ellipse(cx + 9, y + 14, 5, 3, 0, 0, Math.PI * 2);      // snout
    ctx.rect(cx - 5, y + 18, 10, h - 18);                                                    // body
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.ellipse(cx + 2, y + 12, 6, 5, 0, 0, Math.PI * 2); ctx.fill();                                    // face
    ctx.fillRect(cx - 3, y + 21, 2, 2); ctx.fillRect(cx + 1, y + 21, 2, 2);                                                // shorts buttons
    ctx.fillStyle = color;   // the eyes are the one place your color shows on the mouse
    ctx.beginPath(); ctx.ellipse(cx, y + 10, 1.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 4, y + 10, 1.4, 2.2, 0, 0, Math.PI * 2); ctx.fill();   // pie eyes
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(cx + 13, y + 13, 1.6, 0, Math.PI * 2); ctx.fill();                                           // nose
    ctx.fillRect(cx + 1, y + 15, 7, 1);                                                                                    // smile
  } else {
    ctx.rect(x, y, w, h);   // the classic cube
    ctx.fill(); ctx.shadowBlur = 0; eyes(y + 7, x + 13);
  }
  ctx.restore();
}
