const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { WebSocketServer } = require("ws");
const { LEVELS, TILE, LEVEL_W, LEVEL_H, beltTiles, BELT_MIN_TILES, BELT_MAX_TILES } = require("./js/level.js");
const ChatFilter = require("./js/chatfilter.js");   // the same word list the chat filter uses, for names

const ROOT = __dirname;
const PORT = process.env.PORT || 8080;
const rooms = new Map();
const users = new Map();       // permanent player ID -> socket, for everyone connected (in a room or on the menu)
const MIME = {
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".mp3": "audio/mpeg",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

// --- round rules (the knobs) ---
const TRAPS_PER_ROUND = 1;     // traps each player places before a run
const ROUNDS_PER_LEVEL = Number(process.env.ROUNDS_PER_LEVEL) || 5;    // rounds on one course before rotating to the next (a course can say otherwise)
const LAVA_EVENT_CHANCE = 0.15;   // at a course change, the chance the room is sent to the Rising Lava course instead
// How many rounds the current course runs for.
function roundsFor(room) {
  const level = levelsOf(room)[room.levelIndex];
  if (level && level.rounds) return level.rounds;                       // the event course sets its own
  const chosen = room.settings ? room.settings.roundsPerCourse : undefined;
  if (chosen === null) return Infinity;                                 // the host wants one course all match
  return chosen || ROUNDS_PER_LEVEL;
}
const RESULTS_WAIT = 5;        // seconds the scoreboard stays AFTER all points have landed (10 when a course vote is up)
const FINISH_POINTS = 4;       // points for reaching the flag
const FIRST_BONUS = 2;         // extra points for the first finisher when 3+ play and 2+ finish
const KILL_POINTS = 1;         // per kill by your trap, paid at round end only if YOU finished too
const FINAL_BONUSES = [5, 3, 1];   // Final Battle: 1st, 2nd, 3rd to the flag. Everyone else 0.
const CONDOLENCE_POINTS = 3;       // "Condolence": a win at last, from the bottom of the table
const CONDOLENCE_GAP = 16;         // and the player above must be at least this far ahead

// Is this score bottom of the table by enough to earn Condolence points? Two things have to be
// true of the next score up: this one is less than half of it, and it is CONDOLENCE_GAP or more
// ahead. Being under half of it also means nobody else can be lower.
function condolenceEarned(mine, others) {
  if (!others.length) return false;
  const nextUp = Math.min(...others);
  return mine * 2 < nextUp && nextUp - mine >= CONDOLENCE_GAP;
}
const AUTONOMOUS_BONUS = 3;        // "Autonomous": the only one to reach the flag when 2+ ran.
// It pays more than the Trailblazer bonus on purpose: being the only one home is the harder feat.
const FINAL_BATTLE_MAX_RUNS = 3;   // after this many Final Battles with no decision, the tie is shared
const NAME_MAX_LENGTH = 26;    // longest player name; the browser's box has the same limit
const MAX_PLAYERS = 30;        // room size, one color each
const PALETTE_SIZE = 30;       // colors in the picker (5 rows x 6 columns, defined in main.js)
const PLAYER_W = 22, PLAYER_H = 26;
const TRAP_KINDS = ["spike", "crumble", "glue", "bumper", "spring", "ice", "decoy"];   // what a player may place (see js/level.js for what each does)
const ERASERS_PER_COURSE = 1;  // erasers each player gets on every new course, to remove someone else's trap
const WEAPONS = ["boots", "dash", "shield", "freeze", "bomb", "feather"];   // Final Battle weapons (what they do: js/player.js)
const WEAPON_OFFER = 3;        // how many each fighter gets to choose from
const FREEZE_SECONDS = 1.5;
const VOTE_SECONDS = 10;       // course vote after the host presses Start
const CHAT_MAX_LENGTH = 140;   // characters per chat message
const CHAT_MIN_GAP_MS = 500;   // fastest anyone can send (stops flooding)

// --- match settings the host picks when creating a room ---
// timeLimit is seconds per run, or null for Infinite.
// The host can also set how much each kind of point is worth (defaults from the constants above).
// The build phase runs on two clocks: one to choose an item, then a fresh one to put it down.
// Anyone still choosing when the first runs out loses their turn. The host sets both in the lobby;
// PICK_SECONDS, PLACE_SECONDS or BUILD_SECONDS in the environment override them (a test hook).
const PICK_SECONDS = Number(process.env.PICK_SECONDS) || Number(process.env.BUILD_SECONDS) || 20;
const PLACE_SECONDS = Number(process.env.PLACE_SECONDS) || Number(process.env.BUILD_SECONDS) || 20;
const FORCED_CLOCKS = Boolean(process.env.PICK_SECONDS || process.env.PLACE_SECONDS || process.env.BUILD_SECONDS);
function pickSecondsFor(room) { return FORCED_CLOCKS ? PICK_SECONDS : room.settings.pickSeconds || PICK_SECONDS; }
function placeSecondsFor(room) { return FORCED_CLOCKS ? PLACE_SECONDS : room.settings.placeSeconds || PLACE_SECONDS; }

const SETTING_LIMITS = { timeLimit: [30, 600], roundsPerCourse: [1, 30], pickSeconds: [5, 120], placeSeconds: [5, 180], pointsToWin: [15, 600], roundCap: [3, 60], winPoints: [1, 20], killPoints: [0, 10], firstPoints: [0, 10], autonomousPoints: [0, 10], maxPlayers: [2, MAX_PLAYERS] };
const SETTING_DEFAULTS = { timeLimit: 60, roundsPerCourse: ROUNDS_PER_LEVEL, pickSeconds: PICK_SECONDS, placeSeconds: PLACE_SECONDS, pointsToWin: 45, roundCap: 30, winPoints: FINISH_POINTS, killPoints: KILL_POINTS, firstPoints: FIRST_BONUS, autonomousPoints: AUTONOMOUS_BONUS, maxPlayers: MAX_PLAYERS, isPublic: true };
const USER_ID_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;   // permanent player IDs: 6 letters/digits without look-alikes
const INVITE_COOLDOWN_MS = 5000;                  // between invites from one player
// Ban lengths the host can pick, in minutes. The room forgets its bans when it empties.
const BAN_LENGTHS = { "5": 5, "30": 30, "120": 120, "1440": 1440, "forever": Infinity };
function banLength(minutes) { return minutes >= 1440 ? "24 hours" : minutes >= 60 ? `${minutes / 60} hours` : `${minutes} minutes`; }
function banLeft(until) { const minutes = Math.ceil((until - Date.now()) / 60000); return minutes >= 60 ? `${Math.ceil(minutes / 60)} hour${minutes >= 120 ? "s" : ""}` : `${minutes} minute${minutes === 1 ? "" : "s"}`; }
const AVATARS = ["cube", "ball", "wedge", "ghost", "diamond", "dino", "unicorn", "cat", "bunny", "robot", "frog", "penguin", "alien", "duck", "bear", "slime", "steamboat"];   // character models (drawn in js/player.js)
const SECRET_AVATARS = { steamboat: (name) => /mouse/i.test(name || "") };   // easter egg: needs "mouse" in your name
const SETTING_LABELS = { timeLimit: "Time limit", roundsPerCourse: "Rounds per course", pickSeconds: "Pick time", placeSeconds: "Place time", pointsToWin: "Points to win", roundCap: "Round cap", winPoints: "Win points", killPoints: "Trap kill points", firstPoints: "Trailblazer points", autonomousPoints: "Autonomous points", maxPlayers: "Max players" };

function roomCode() {
  let code;
  do code = crypto.randomBytes(3).toString("hex").toUpperCase();
  while (rooms.has(code));
  return code;
}

// Check the settings a host sent. A missing value means "use the default".
// Anything outside the limits is refused with a message, never silently changed.
const NULLABLE_SETTINGS = ["timeLimit", "roundsPerCourse"];   // may be left open: no limit, no course change

function validateSettings(raw) {
  const settings = {};
  // isPublic is a simple yes/no: listed in the room list, or private (join by code only).
  settings.isPublic = raw && raw.isPublic !== undefined ? Boolean(raw.isPublic) : SETTING_DEFAULTS.isPublic;
  for (const key of Object.keys(SETTING_LIMITS)) {
    const [min, max] = SETTING_LIMITS[key];
    const value = raw ? raw[key] : undefined;
    if (value === undefined) { settings[key] = SETTING_DEFAULTS[key]; continue; }
    if (NULLABLE_SETTINGS.includes(key) && value === null) { settings[key] = null; continue; }   // Infinite, or never
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) {
      return { ok: false, message: `${SETTING_LABELS[key]} must be between ${min} and ${max}.` };
    }
    settings[key] = n;
  }
  return { ok: true, settings };
}

function send(socket, message) {
  if (socket.readyState === 1) socket.send(JSON.stringify(message));
}

function broadcast(room, message) {
  for (const player of room.players.values()) send(player.socket, message);
}

function overlaps(a, b) {
  return !(a.x + a.w <= b.x || a.x >= b.x + b.w || a.y + a.h <= b.y || a.y >= b.y + b.h);
}

function playerList(room) {
  return [...room.players.values()].map((player) => ({
    id: player.id, name: player.name, score: player.score, status: player.status, trapCount: player.trapCount, color: player.color, erasers: player.erasers, pick: player.pick || null, pickSlot: player.pick ? player.pickSlot : null, pencil: player.pencil || 0, avatar: player.avatar || "cube",
  }));
}

function snapshot(room) {
  return {
    type: "room_state",
    code: room.code,
    phase: room.phase,
    round: room.round,
    levelIndex: room.levelIndex,
    roundsPerLevel: ROUNDS_PER_LEVEL,
    trapsPerRound: TRAPS_PER_ROUND,
    maxPlayers: MAX_PLAYERS,
    settings: room.settings,
    hostId: room.hostId,
    winnerIds: room.winnerIds,
    finalBattleIds: room.finalBattle ? room.finalBattle.ids : [],
    votes: room.votes,
    voteOpen: room.voteOpen,
    voteOptions: room.voteOptions || null,
    courseEvent: Number.isInteger(room.courseEvent) ? levelsOf(room)[room.courseEvent].name : null,
    courseRound: room.courseRound || 1,
    courseRounds: Number.isFinite(roundsFor(room)) ? roundsFor(room) : null,   // null: this course stays all match
    offer: room.offer || [],
    testMatch: Boolean(room.testMatch),
    customLevels: room.customLevels || [],
    mapRequests: (room.mapRequests || []).map((r) => ({ id: r.id, fromName: r.fromName, name: r.level.name, cols: r.level.cols, rows: r.level.rows })),
    buildSecondsLeft: room.phase === "build" && room.buildEndsAt ? Math.max(0, (room.buildEndsAt - Date.now()) / 1000) : null,
    buildStage: room.phase === "build" ? room.buildStage || "pick" : null,
    traps: room.traps,
    players: playerList(room),
  };
}

// The public rooms a player can browse and join: listed, not full, and not mid-match-over.
function publicRoomList() {
  return [...rooms.values()]
    .filter((room) => room.settings.isPublic && !room.testMatch && room.players.size < (room.settings.maxPlayers || MAX_PLAYERS) && room.players.size > 0)   // a host testing alone is not listed
    .map((room) => {
      const host = room.players.get(room.hostId);
      return { code: room.code, host: host ? host.name : "?", players: room.players.size, max: room.settings.maxPlayers || MAX_PLAYERS, phase: room.phase, level: levelsOf(room)[room.levelIndex].name };
    });
}

function makeUserId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let id;
  do id = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  while (users.has(id));
  return id;
}

// A trap may not sit on the flag or on any player. During build everyone
// stands at the start, so the start box covers every runner.
// A course's size in world pixels (most are 32 x 18 tiles; big ones say otherwise).
// The room's course list: the built-ins plus any custom courses the host added.
function levelsOf(room) { return LEVELS.concat(room.customLevels || []); }

// A custom course from a browser: same checks as the editor, returns the cleaned course or null.
const CUSTOM_SIZES = [[32, 18], [48, 27], [64, 36]];
const CUSTOM_THEMES = ["neon", "rust", "dusk", "grotto", "ash", "meadow", "frost", "midnight", "ocean", "lava", "candy", "storm", "swamp", "dune", "aurora", "graveyard", "christmas", "newyear", "northpole"];
function cleanCustomLevel(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name || "").slice(0, 24).trim();
  if (!name || !ChatFilter.isClean(name)) return null;
  const cols = Number(raw.cols), rows = Number(raw.rows);
  if (!CUSTOM_SIZES.some(([c, r]) => c === cols && r === rows)) return null;
  const theme = CUSTOM_THEMES.includes(raw.theme) ? raw.theme : "neon";
  const W = cols * TILE, H = rows * TILE;
  const rect = (r) => ({ x: Math.round(Number(r.x)), y: Math.round(Number(r.y)), w: Math.round(Number(r.w)), h: Math.round(Number(r.h)) });
  const inside = (r) => [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0 && r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H;
  const solids = (Array.isArray(raw.solids) ? raw.solids : []).map(rect);
  const hazards = (Array.isArray(raw.hazards) ? raw.hazards : []).map((h) => {
    const piece = rect(h);
    if (TRAP_KINDS.concat(SOLID_ITEM_KINDS, "longspike").includes(h.kind)) piece.kind = h.kind;
    if (PICKUP_KINDS.includes(h.kind)) { piece.kind = h.kind; piece.fixed = true; }   // built into the course: back every round
    if ([1, 2, 3].includes(h.rot)) piece.rot = h.rot;
    return piece;
  });
  const movers = (Array.isArray(raw.movers) ? raw.movers : []).map((m) => ({ ...rect(m), dx: Math.round(Number(m.dx) || 0), dy: Math.round(Number(m.dy) || 0), period: Math.min(10, Math.max(1, Number(m.period) || 3)) }));
  const flag = raw.flag ? rect(raw.flag) : null;
  const start = raw.start ? { x: Math.round(Number(raw.start.x)), y: Math.round(Number(raw.start.y)) } : null;
  if (!flag || !start || !inside(flag) || !Number.isFinite(start.x) || !Number.isFinite(start.y)) return null;
  if (![...solids, ...hazards].every(inside)) return null;
  if (!movers.every((m) => inside(m) && inside({ x: m.x + m.dx, y: m.y + m.dy, w: m.w, h: m.h }))) return null;
  const tiles = solids.reduce((n, s) => n + (s.w / TILE) * (s.h / TILE), 0) + hazards.length + movers.length;
  if (tiles > 2000 || !solids.length) return null;
  return { name, theme, cols, rows, solids, hazards, movers, start, flag, custom: true };
}

function courseSize(room) {
  const level = levelsOf(room)[room.levelIndex];
  return { W: (level.cols || 32) * TILE, H: (level.rows || 18) * TILE };
}

const SOLID_ITEM_KINDS = ["plank", "mirror", "bigblock", "belt", "fan", "generator", "firework"];   // placed items that are solid blocks (see Level.solidHazards)

function trapBlocked(room, trap) {
  const level = levelsOf(room)[room.levelIndex];
  // Every spawn spot stays clear (some courses spread players along the floor).
  const startBoxes = (level.starts || [level.start]).map((spot) => ({ x: spot.x, y: spot.y, w: PLAYER_W, h: PLAYER_H }));
  // Nothing within two tiles of the flag, so the finish can never be walled off.
  const flagZone = { x: level.flag.x - 2 * TILE, y: level.flag.y - 2 * TILE, w: level.flag.w + 4 * TILE, h: level.flag.h + 3 * TILE };
  // A crumbler is a fake platform, so it needs open air, not the inside of a wall.
  const inWall = ["crumble", "portal", "mover", "glue", "plank", "mirror", "heart", "bat", "buckler", "boots", "feather", "speedshoes", "bigblock", "belt", "fan", "generator", "firework", "spike", "longspike", "decoy"].includes(trap.kind) && level.solids.some((solid) => overlaps(solid, trap));
  // Ground for spikes, gum and ice: the course's blocks plus the solid items already placed this
  // course (planks, big blocks, mirrors, belts, fans). Movers slide, so they do not count.
  const ground = level.solids.concat(room.traps.filter((item) => SOLID_ITEM_KINDS.includes(item.kind)));
  // Spikes need a block behind their base (the side they point away from).
  let looseSpikes = false;
  if (trap.kind === "spike" || trap.kind === "longspike" || trap.kind === "decoy") {
    const base = [
      { x: trap.x + 2, y: trap.y + trap.h, w: trap.w - 4, h: 2 },         // pointing up: block below
      { x: trap.x - 2, y: trap.y + 2, w: 2, h: trap.h - 4 },            // pointing right: block on the left
      { x: trap.x + 2, y: trap.y - 2, w: trap.w - 4, h: 2 },            // pointing down: block above
      { x: trap.x + trap.w, y: trap.y + 2, w: 2, h: trap.h - 4 },         // pointing left: block on the right
    ][trap.rot || 0];
    looseSpikes = !ground.some((solid) => overlaps(solid, base));
  }
  // Glue must touch a block on some side (top, bottom, left or right).
  const sides = [{ x: trap.x + 2, y: trap.y - 2, w: TILE - 4, h: 2 }, { x: trap.x + 2, y: trap.y + TILE, w: TILE - 4, h: 2 }, { x: trap.x - 2, y: trap.y + 2, w: 2, h: TILE - 4 }, { x: trap.x + TILE, y: trap.y + 2, w: 2, h: TILE - 4 }];
  const looseGlue = trap.kind === "glue" && !sides.some((probe) => ground.some((solid) => overlaps(solid, probe)));
  // Ice sits on top of a block: never inside one, and there must be a block right under it.
  const below = { x: trap.x + 2, y: trap.y + TILE, w: TILE - 4, h: 2 };
  const badIce = trap.kind === "ice" && (level.solids.some((solid) => overlaps(solid, trap)) || !ground.some((solid) => overlaps(solid, below)));
  return inWall || looseSpikes || looseGlue || badIce || overlaps(trap, flagZone) || startBoxes.some((box) => overlaps(trap, box)) ||
    room.traps.some((item) => overlaps(item, trap));
}

function startRun(room) {
  room.phase = "run";
  room.finishOrder = [];
  room.takenSpots = new Set();   // course pickups grabbed this run
  // In a Final Battle the statuses were already set: tied players run, the rest watch. Anyone
  // sitting the round out (they joined mid-match) keeps watching too.
  if (!room.finalBattle) for (const player of room.players.values()) if (player.status !== "out") player.status = "running";
  for (const player of room.players.values()) player.pencil = 0;   // no drawing once the run is on
  // The host's time limit: when it runs out, anyone still running is out.
  clearTimeout(room.runTimer);
  room.runTimer = null;
  clearTimeout(room.buildTimer); room.buildTimer = null; room.buildEndsAt = null; room.buildStage = null;
  const timeLimit = room.settings.timeLimit;
  if (timeLimit !== null) room.runTimer = setTimeout(() => timeUp(room), timeLimit * 1000);
  // Some rounds get a twist. Never in a Final Battle. FORCE_EVENT=<name> is a test hook.
  room.event = process.env.FORCE_EVENT || (room.testMatch && room.testEvent && !room.finalBattle ? room.testEvent : !room.finalBattle && Math.random() < EVENT_CHANCE ? pickEvent() : null);
  room.eventSeed = Math.floor(Math.random() * 1000000000);
  // runningIds says exactly who is in this run, so watchers are not swept along with everyone else.
  const runningIds = [...room.players.values()].filter((item) => item.status === "running").map((item) => item.id);
  broadcast(room, { type: "phase", phase: "run", timeLimit, event: room.event, eventSeed: room.eventSeed, runningIds, finalBattleIds: room.finalBattle ? room.finalBattle.ids : [], weapons: room.finalBattle ? room.finalBattle.weapons || {} : {} });
}

// How long the results screen stays. The bars grow one point source at a time (the client
// starts the first at 0.7 s and adds 1 s per stage), so the countdown only begins after
// the last point has landed, then waits RESULTS_WAIT seconds (or the vote time if a
// course vote is up).
function resultsDelay(room, gains) {
  const maxStages = Math.max(0, ...Object.values(gains).map((list) => list.length));
  const reveal = maxStages ? 0.7 + maxStages * 1.0 : 0.5;
  const wait = room.voteOpen ? VOTE_SECONDS : RESULTS_WAIT;
  return { reveal, total: reveal + wait };
}

// Ids of the players with the top score (ignoring anyone sitting out, unless that is everyone).
function maxScoreIds(room) {
  const everyone = [...room.players.values()];
  const active = everyone.filter((player) => player.status !== "out");
  const pool = active.length ? active : everyone;
  const top = Math.max(...pool.map((player) => player.score));
  return pool.filter((player) => player.score === top).map((player) => player.id);
}

// After a round: keep going, hold a Final Battle, or crown a winner?
//   next   - nobody has reached the target and the round cap is not hit
//   final  - two or more players qualify (or are still tied after a Final Battle)
//   winner - exactly one player stands on top
function decideMatchState(room) {
  const settings = room.settings;
  if (room.finalBattle) {
    const participants = room.finalBattle.ids.map((id) => room.players.get(id)).filter(Boolean);
    if (participants.length === 0) return { kind: "winner", ids: maxScoreIds(room) };
    const capped = room.finalBattle.runs >= FINAL_BATTLE_MAX_RUNS;
    const finished = participants.filter((player) => player.status === "finished");
    if (finished.length === 0) return { kind: capped ? "winner" : "final", ids: participants.map((player) => player.id) };
    const top = Math.max(...participants.map((player) => player.score));
    const leaders = participants.filter((player) => player.score === top).map((player) => player.id);
    return { kind: leaders.length === 1 || capped ? "winner" : "final", ids: leaders };
  }
  const active = [...room.players.values()].filter((player) => player.status !== "out");
  // Everyone who reaches the target in the same round goes to the Final Battle, even with different scores.
  let qualified = active.filter((player) => player.score >= settings.pointsToWin).map((player) => player.id);
  if (qualified.length === 0 && room.roundsPlayed >= settings.roundCap) qualified = maxScoreIds(room);
  if (qualified.length === 0) return { kind: "next" };
  return { kind: qualified.length === 1 ? "winner" : "final", ids: qualified };
}

// Deal each fighter a few random weapons to choose from before a Final Battle.
function dealWeapons(room, ids) {
  const offers = {};
  for (const id of ids) {
    const player = room.players.get(id);
    if (!player) continue;
    const deck = [...WEAPONS].sort(() => Math.random() - 0.5);
    player.weaponOffer = deck.slice(0, WEAPON_OFFER);
    player.weapon = null;
    player.weaponUsed = false;
    offers[id] = player.weaponOffer;
  }
  return offers;
}

function clearWeapons(room) {
  for (const player of room.players.values()) { player.weapon = null; player.weaponOffer = null; player.weaponUsed = false; }
}

// The tied players run the current course again, no build phase. Everyone else watches.
function startFinalBattle(room) {
  room.timer = null;
  if (room.phase !== "results" || room.players.size === 0 || !room.finalBattle) return;
  room.finalBattle.ids = room.finalBattle.ids.filter((id) => room.players.has(id));
  if (room.finalBattle.ids.length < 2) { declareWinner(room, room.finalBattle.ids); return; }
  room.finalBattle.runs += 1;
  const weapons = {};
  for (const player of room.players.values()) {
    player.pendingKills = 0;
    player.status = room.finalBattle.ids.includes(player.id) ? "running" : "out";
    if (player.status === "running") {
      // No pick in time? Take a random one from the offer.
      if (!player.weapon) player.weapon = (player.weaponOffer || WEAPONS)[Math.floor(Math.random() * (player.weaponOffer || WEAPONS).length)];
      player.weaponUsed = false;
      weapons[player.id] = player.weapon;
    }
  }
  room.finalBattle.weapons = weapons;
  startRun(room);
}

function declareWinner(room, ids) {
  room.timer = null;
  if (room.phase !== "results" || room.players.size === 0) return;
  let winners = ids.filter((id) => room.players.has(id));
  if (winners.length === 0) winners = maxScoreIds(room);
  room.phase = "winner";
  room.winnerIds = winners;
  room.finalBattle = null;
  broadcast(room, { type: "match_over", winnerIds: winners, players: playerList(room) });
}

function timeUp(room) {
  room.runTimer = null;
  if (room.phase !== "run") return;   // the round already ended on its own
  const timedOut = [];
  for (const player of room.players.values()) {
    if (player.status === "running") { player.status = "dead"; timedOut.push(player.id); }
  }
  broadcast(room, { type: "time_up", timedOut });
  checkRoundOver(room);
}

// The round is over when nobody is still running. Scoring:
//   - each finisher gets a point
//   - if EVERY runner finished, nobody gets anything
//   - if everyone died, nobody gets anything
//   - with 3+ runners and 2+ finishers, the first to the flag gets a bonus
function checkRoundOver(room) {
  if (room.phase !== "run") return;
  const players = [...room.players.values()];
  if (players.some((player) => player.status === "running")) return;
  clearTimeout(room.runTimer);   // everyone is done, the clock is no longer needed
  room.runTimer = null;

  const runners = players.filter((player) => player.status !== "out");
  const finishers = runners.filter((player) => player.status === "finished");
  const everyoneFinished = !room.finalBattle && finishers.length > 0 && finishers.length === runners.length;
  let firstFinisher = null;
  const killBonus = {};   // playerId -> points earned from their trap's kills this round
  const gains = {};       // playerId -> [{ label, points }] so the scoreboard can show where points came from
  const scoresBefore = new Map(players.map((player) => [player.id, player.score]));   // before this round's points
  const award = (player, label, points) => {
    if (points <= 0) return;
    player.score += points;
    (gains[player.id] = gains[player.id] || []).push({ label, points });
  };
  // Bottom of the table by a distance coming into this round?
  const farBehind = (player) => players.length >= 2 && condolenceEarned(
    scoresBefore.get(player.id),
    players.filter((other) => other !== player).map((other) => scoresBefore.get(other.id)),
  );
  if (room.finalBattle) {
    // Final Battle: only the podium bonuses, in finishing order. Nothing else pays.
    const placeNames = ["1st Place", "2nd Place", "3rd Place"];
    room.finishOrder.forEach((id, place) => {
      const player = room.players.get(id);
      if (player && room.finalBattle.ids.includes(id) && place < FINAL_BONUSES.length) award(player, placeNames[place], FINAL_BONUSES[place]);
    });
  } else if (!everyoneFinished) {
    const { winPoints, killPoints, firstPoints, autonomousPoints } = room.settings;   // the host's values
    for (const player of finishers) {
      award(player, "Win", winPoints);
      // "Condolence": a win at last, after falling far behind everyone.
      if (farBehind(player)) award(player, "Condolence", CONDOLENCE_POINTS);
      // "Curiosity": trap kills only pay if you made it to the flag yourself.
      if (player.pendingKills > 0 && killPoints > 0) {
        killBonus[player.id] = player.pendingKills * killPoints;
        award(player, player.pendingKills === 1 ? "Curiosity" : `Curiosity ×${player.pendingKills}`, killBonus[player.id]);
      }
    }
    // "Trailblazer": first to the flag in a race of three or more with at least two finishers.
    if (runners.length > 2 && finishers.length >= 2) {
      firstFinisher = room.players.get(room.finishOrder[0]) || null;
      if (firstFinisher) award(firstFinisher, "Trailblazer", firstPoints);
    }
    // "Autonomous": the only one to make it when at least two ran.
    if (runners.length >= 2 && finishers.length === 1) award(finishers[0], "Autonomous", autonomousPoints);
  }
  for (const player of players) player.pendingKills = 0;
  if (!room.finalBattle) room.roundsPlayed += 1;   // what the round cap is checked against
  room.phase = "results";

  // Decide what comes next BEFORE telling everyone, so the scoreboard can say so.
  const decision = decideMatchState(room);
  const wasFinalBattle = room.finalBattle !== null;
  if (decision.kind === "final") room.finalBattle = { ids: decision.ids, runs: wasFinalBattle ? room.finalBattle.runs : 0 };
  else room.finalBattle = null;
  clearWeapons(room);
  const weaponOffers = decision.kind === "final" ? dealWeapons(room, decision.ids) : {};
  // If the next round starts a new course, everyone votes on which one during the results.
  room.votes = {};
  const lastOnCourse = decision.kind === "next" && (room.courseRound || 1) >= roundsFor(room);
  // Course event: now and then a course change goes to the Rising Lava course instead of a vote.
  const eeIndex = levelsOf(room).findIndex((level) => level.ee);
  const eventNow = lastOnCourse && eeIndex >= 0 && room.levelIndex !== eeIndex && !room.testMatch && (process.env.FORCE_COURSE_EVENT === "lava" || Math.random() < LAVA_EVENT_CHANCE);
  room.courseEvent = eventNow ? eeIndex : null;
  room.voteOpen = lastOnCourse && !eventNow;
  room.voteOptions = room.voteOpen ? pickVoteOptions(room) : null;
  const timing = resultsDelay(room, gains);

  broadcast(room, {
    type: "round_over",
    round: room.round,
    finishers: finishers.map((player) => player.id),
    everyoneFinished,
    firstFinisher: firstFinisher ? firstFinisher.id : null,
    firstBonus: room.settings.firstPoints,
    killBonus,
    gains,
    nextIn: timing.total,
    revealIn: timing.reveal,
    players: playerList(room),
    finalBattle: decision.kind === "final" ? { ids: decision.ids, again: wasFinalBattle && finishers.length === 0 } : null,
    winnerPending: decision.kind === "winner" ? decision.ids : null,
    voteOpen: room.voteOpen,
    voteOptions: room.voteOptions || null,
    courseEvent: Number.isInteger(room.courseEvent) ? levelsOf(room)[room.courseEvent].name : null,
    courseRound: room.courseRound || 1,
    courseRounds: Number.isFinite(roundsFor(room)) ? roundsFor(room) : null,   // null: this course stays all match
    weaponOffers,
  });
  const delay = timing.total * 1000;
  if (decision.kind === "next") room.timer = setTimeout(() => startNextRound(room), delay);
  else if (decision.kind === "final") room.timer = setTimeout(() => startFinalBattle(room), delay);
  else room.timer = setTimeout(() => declareWinner(room, decision.ids), delay);
}

// The course with the most votes. Ties are settled at random; no votes means `fallback`.
// Three random courses to vote between. The course just played is left out when there are
// enough others, so the same few are not picked round after round.
const VOTE_CHOICES = 3;
function pickVoteOptions(room) {
  const all = levelsOf(room).map((level, index) => index).filter((index) => !levelsOf(room)[index].ee && (!levelsOf(room)[index].season || winterSeason()));   // event courses are never voted for, nor winter courses out of season
  let pool = all.filter((index) => index !== room.levelIndex || room.phase === "lobby");
  if (pool.length < VOTE_CHOICES) pool = all;
  const options = [];   // custom courses take their chances with the built-ins: no reserved slot
  while (options.length < Math.min(VOTE_CHOICES, pool.length)) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!options.includes(pick)) options.push(pick);
  }
  return options.sort((a, b) => a - b);
}

function pickVotedLevel(room, fallback) {
  const counts = new Array(levelsOf(room).length).fill(0);
  for (const level of Object.values(room.votes)) if (counts[level] !== undefined) counts[level] += 1;
  const top = Math.max(...counts);
  // Nobody voted: one of the offered courses at random (or the plain fallback if there was no offer).
  if (top === 0) return room.voteOptions && room.voteOptions.length ? room.voteOptions[Math.floor(Math.random() * room.voteOptions.length)] : fallback;
  const tied = counts.map((count, index) => (count === top ? index : -1)).filter((index) => index >= 0);
  return tied[Math.floor(Math.random() * tied.length)];
}

// Everyone back to the lobby. Colors and settings are kept; scores only if asked.
function toLobby(room, { resetScores }) {
  clearTimeout(room.timer); clearTimeout(room.runTimer);
  room.timer = null; room.runTimer = null;
  room.testEvent = null; room.testMatch = false;   // back from a solo Test Match: the room can be listed again
  clearTimeout(room.buildTimer); room.buildTimer = null; room.buildEndsAt = null; room.buildStage = null;
  room.phase = "lobby"; room.round = 1; room.roundsPlayed = 0; room.levelIndex = 0;
  room.traps = []; room.finishOrder = []; room.finalBattle = null; room.winnerIds = [];
  room.votes = {}; room.voteOpen = false;
  clearWeapons(room);
  for (const player of room.players.values()) {
    player.trapCount = 0; player.pendingKills = 0; player.status = "waiting";
    if (resetScores) player.score = 0;
  }
  broadcast(room, snapshot(room));
}

// Take a player out of their room (they left, or their connection dropped).
// Safe to call twice: the second call finds nothing to do.
function removePlayer(socket) {
  const room = socket.room, player = socket.player;
  if (!room || !player) return;
  socket.room = null; socket.player = null;
  room.players.delete(player.id);
  delete room.votes[player.id];
  if (room.players.size === 0) {
    clearTimeout(room.timer); clearTimeout(room.runTimer);
    rooms.delete(room.code);
    return;
  }
  // If the host left, the player who has been here longest takes over.
  if (player.id === room.hostId) room.hostId = room.players.keys().next().value;
  // A match needs at least two players. If everyone else has gone, end it there and put the last
  // player back in the lobby with their scores kept, rather than leaving them running alone.
  // (A solo Test Match is meant to be one player, so it carries on.)
  if (room.players.size === 1 && room.phase !== "lobby" && !room.testMatch) {
    broadcast(room, { type: "notice", message: "Everyone else left, so the match is over. Back to the lobby." });
    toLobby(room, { resetScores: false });
    return;
  }
  broadcast(room, snapshot(room));
  // A Final Battle needs at least two fighters. If one walks out mid-run, the other wins.
  if (room.finalBattle && room.finalBattle.ids.includes(player.id)) {
    room.finalBattle.ids = room.finalBattle.ids.filter((id) => id !== player.id);
    if (room.phase === "run" && room.finalBattle.ids.length < 2) {
      clearTimeout(room.runTimer); room.runTimer = null;
      for (const item of room.players.values()) if (item.status === "running") item.status = "out";
      room.phase = "results";
      const ids = room.finalBattle.ids.length ? room.finalBattle.ids : maxScoreIds(room);
      room.finalBattle = null;
      const timing = resultsDelay(room, {});
      broadcast(room, { type: "round_over", round: room.round, finishers: [], everyoneFinished: false, firstFinisher: null, firstBonus: room.settings.firstPoints, killBonus: {}, nextIn: timing.total, revealIn: timing.reveal, players: playerList(room), finalBattle: null, winnerPending: ids, voteOpen: false });
      room.timer = setTimeout(() => declareWinner(room, ids), timing.total * 1000);
    }
  }
  // If the last runner left mid-run, do not leave the others waiting.
  checkRoundOver(room);
  maybeStartRun(room);
}

// Every round the room is offered a random handful of items (traps plus maybe the eraser),
// one more than there are players, at most all five. Everyone sees the same offer and
// picks one; while any offered item is still free, two players cannot pick the same one.
// Each card is a separate random draw, so the same trap can show up twice. Rarer
// items have a lower weight: the eraser turns up in maybe one round in four.
// Traps are the everyday cards; blocks a bit rarer; pickups (collected during the run) rare.
const ITEM_WEIGHTS = {
  spike: 1.2, crumble: 1.2, glue: 1.2, bumper: 1.2, spring: 1.2, ice: 1.2, decoy: 1, longspike: 0.4,
  plank: 0.5, bigblock: 0.45, mover: 0.4, mirror: 0.3, belt: 0.35, fan: 0.3, generator: 0.3, firework: 0.3, eraser: 0.5, pencil: 0.15,
  bat: 0.12, buckler: 0.12, boots: 0.1, feather: 0.1, speedshoes: 0.1, heart: 0.06, portal: 0.05,
};
const MAX_CARRIED = 3;             // pickups one runner may collect in a round
const PICKUP_KINDS = ["portal", "heart", "bat", "buckler", "boots", "feather", "speedshoes"];   // placed in the build phase, collected by touch during the run
const GO_COUNTDOWN = 3;            // seconds between the last placement and the run
// Random round events (the effects themselves live in the browser). Each has a weight, so the
// blackout, which is by far the most disruptive, turns up only rarely next to the others.
const EVENT_WEIGHTS = { lowgravity: 1, iceage: 1, haste: 1, quake: 1, snowfall: 1, santa: 0.8, blackout: 0.12 };
const EVENTS = Object.keys(EVENT_WEIGHTS);
const EVENT_CHANCE = 0.05;         // chance a normal round gets one (about one round in twenty)
// Winter content (the Christmas and New Year's courses, the Snowfall and Santa events) is offered from December 1 to
// March 20. SEASON=winter or SEASON=off in the environment overrides the date, for trying it out. Test Matches
// can always reach it (/changemap, /event).
const WINTER_EVENTS = ["snowfall", "santa"];
function winterSeason() {
  if (process.env.SEASON === "winter") return true;
  if (process.env.SEASON === "off") return false;
  const now = new Date(), month = now.getUTCMonth(), day = now.getUTCDate();
  return month === 11 || month <= 1 || (month === 2 && day <= 20);
}
function pickEvent() {
  const pool = Object.entries(EVENT_WEIGHTS).filter(([event]) => winterSeason() || !WINTER_EVENTS.includes(event));
  let roll = Math.random() * pool.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [event, weight] of pool) { roll -= weight; if (roll < 0) return event; }
  return pool[0][0];
}
// The next course in the list, skipping winter courses out of season.
function nextInSeason(room) {
  const list = levelsOf(room);
  for (let step = 1; step <= list.length; step++) {
    const index = (room.levelIndex + step) % list.length;
    if (!list[index].season || winterSeason()) return index;
  }
  return room.levelIndex;
}
const PLANK_TILES = 3;           // a Plank is this many tiles wide (one tall)
const PENCIL_CHARGES = 3;        // strokes per pencil pick
const PENCIL_MAX_BLOCKS = 8;     // blocks per stroke
function drawItem() {
  let roll = Math.random() * Object.values(ITEM_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
  for (const [item, weight] of Object.entries(ITEM_WEIGHTS)) { roll -= weight; if (roll < 0) return item; }
  return "spike";
}
function dealItems(room) {
  const count = Math.min(8, Math.max(2, room.players.size + 1));
  room.offer = Array.from({ length: count }, drawItem);
  room.countdown = false; clearTimeout(room.countdownTimer);   // a new round: any pending GO is off
  // The build clock: when it runs out, anyone who has not placed loses their turn and the run starts.
  clearTimeout(room.buildTimer);
  room.buildStage = "pick";
  const picking = pickSecondsFor(room);
  room.buildEndsAt = Date.now() + picking * 1000;
  room.buildTimer = setTimeout(() => pickTimeUp(room), picking * 1000);
  if (process.env.FORCE_ITEM) process.env.FORCE_ITEM.split(",").forEach((kind, slot) => { if (slot < room.offer.length) room.offer[slot] = kind; });   // test hook: FORCE_ITEM=pencil (or plank,spike to pin the first cards in order)
  for (const player of room.players.values()) { player.pick = null; player.pickSlot = null; player.pencil = 0; player.portal = 0; player.pickups = 0; }
}

// Who holds which card (by card number, since two cards can show the same item).
function itemPicks(room) {
  const picks = {};
  for (const player of room.players.values()) if (player.pick) picks[player.id] = player.pickSlot;
  return picks;
}

// May this player take this card right now?
function canPick(room, player, slot) {
  const item = room.offer ? room.offer[slot] : undefined;
  if (player.status === "out") return "You joined mid-match: watch this round, you are in on the next one.";
  if (!Number.isInteger(slot) || !item) return "That item isn't on offer this round.";
  if (item === "eraser" && player.erasers <= 0) return "No erasers left on this course.";
  const takenByOthers = new Set([...room.players.values()].filter((other) => other !== player && other.pick).map((other) => other.pickSlot));
  const anyFree = room.offer.some((offered, index) => !takenByOthers.has(index));
  if (takenByOthers.has(slot) && anyFree) return "Someone already took that one.";
  return null;
}

// Has every player still in the round chosen an item?
function everyoneHasPicked(room) {
  return [...room.players.values()].every((item) => item.status === "out" || item.pick || item.trapCount >= TRAPS_PER_ROUND);
  // a player who ran out the picking clock has lost their turn: nobody waits for them
}

// Choosing is over: a fresh clock to put the item down.
function startPlacing(room) {
  if (room.phase !== "build" || room.buildStage === "place") return;
  room.buildStage = "place";
  clearTimeout(room.buildTimer);
  const placing = placeSecondsFor(room);
  room.buildEndsAt = Date.now() + placing * 1000;
  room.buildTimer = setTimeout(() => buildTimeUp(room), placing * 1000);
  broadcast(room, snapshot(room));
}

// The choosing clock ran out: whoever has not chosen loses their turn, then placing begins.
function pickTimeUp(room) {
  room.buildTimer = null;
  if (room.phase !== "build") return;
  const slow = [...room.players.values()].filter((item) => item.status !== "out" && !item.pick && item.trapCount < TRAPS_PER_ROUND);
  for (const item of slow) item.trapCount = TRAPS_PER_ROUND;
  if (slow.length) broadcast(room, { type: "notice", message: `Time's up for choosing: ${slow.map((item) => item.name).join(", ")} lost the turn.` });
  startPlacing(room);
  maybeStartRun(room);
}

// After a trap is placed or an eraser used: once everyone has used their item, the run starts.
function buildTimeUp(room) {
  room.buildTimer = null;
  if (room.phase !== "build") return;
  const slow = [...room.players.values()].filter((player) => player.status !== "out" && player.trapCount < TRAPS_PER_ROUND);
  for (const player of slow) player.trapCount = TRAPS_PER_ROUND;
  if (slow.length) broadcast(room, { type: "notice", message: `Time's up for placing: ${slow.map((player) => player.name).join(", ")} lost the turn.` });
  broadcast(room, snapshot(room));
  maybeStartRun(room);
}

function maybeStartRun(room) {
  // The moment the last player chooses, choosing is over and the placing clock starts.
  if (room.phase === "build" && room.buildStage !== "place" && everyoneHasPicked(room)) startPlacing(room);
  if (room.phase === "build" && !room.countdown && room.players.size >= (room.testMatch ? 1 : 2) && [...room.players.values()].every((item) => item.status === "out" || item.trapCount >= TRAPS_PER_ROUND)) {
    // Everyone has placed: three seconds of countdown, then GO.
    room.countdown = true;
    broadcast(room, { type: "countdown", seconds: GO_COUNTDOWN });
    clearTimeout(room.countdownTimer);
    room.countdownTimer = setTimeout(() => { room.countdown = false; if (room.phase === "build") startRun(room); }, GO_COUNTDOWN * 1000);
  }
}

// The course vote is over: reset everyone and start round 1 on the winning course.
function beginMatch(room) {
  room.timer = null;
  if (room.phase !== "vote" || room.players.size === 0) return;
  room.round = 1; room.roundsPlayed = 0; room.traps = []; room.finishOrder = []; room.courseRound = 1; room.courseEvent = null;
  room.levelIndex = Number.isInteger(room.nextLevel) ? room.nextLevel : pickVotedLevel(room, 0);   // /changemap in the lobby picks the first course
  room.nextLevel = null;
  room.votes = {}; room.voteOpen = false;
  room.finalBattle = null; room.winnerIds = [];
  for (const item of room.players.values()) { item.score = 0; item.trapCount = 0; item.pendingKills = 0; item.status = "building"; item.erasers = ERASERS_PER_COURSE; }
  dealItems(room);
  room.phase = "build";
  broadcast(room, { ...snapshot(room), type: "round_start" });
}

function startNextRound(room) {
  room.timer = null;
  if (room.phase !== "results" || room.players.size === 0) return;   // the room moved on; stale timer
  // room.round counts up for the whole match (1, 2, 3, 4, ...). Every
  // ROUNDS_PER_LEVEL rounds the course rotates and its traps are cleared,
  // so rounds 4, 7, 10, ... start fresh on the next level.
  room.round += 1;
  room.traps = room.traps.filter((trap) => !trap.taken);   // a pickup someone grabbed is gone for good
  if ((room.courseRound || 1) >= roundsFor(room)) {
    // A course event, else the host's /changemap choice, else the voted course, else simply the next in the list.
    room.levelIndex = Number.isInteger(room.courseEvent) ? room.courseEvent : Number.isInteger(room.nextLevel) ? room.nextLevel : pickVotedLevel(room, nextInSeason(room));
    room.courseEvent = null;
    room.nextLevel = null;
    room.courseRound = 1;
    room.traps = [];
    for (const player of room.players.values()) player.erasers = ERASERS_PER_COURSE;   // fresh course, fresh eraser
  }
  else room.courseRound = (room.courseRound || 1) + 1;
  room.votes = {}; room.voteOpen = false;
  room.phase = "build";
  // Colors are picked once when you join and kept for the whole game.
  for (const player of room.players.values()) { player.trapCount = 0; player.pendingKills = 0; player.status = "building"; }
  dealItems(room);
  broadcast(room, { ...snapshot(room), type: "round_start" });
}

const BUILD_ID = Date.now().toString(36);   // changes every time the server starts (every deploy)

// The only files a browser may fetch: the page, its stylesheet, pictures in the top folder, the
// game's scripts, and the music. Everything else living in the same folder (this server's own
// code, the package files, the notes, the design working files, .git, node_modules) is not part of
// the game and is answered with a plain "not found", which does not even admit it exists.
const SERVABLE = /^(?:index\.html|style\.css|[^/]+\.(?:png|jpg|jpeg|gif|svg|ico)|js\/[^/]+\.js|assets\/music\/[^/]+\.(?:mp3|ogg|wav))$/;

const server = http.createServer((request, response) => {
  const requested = request.url === "/" ? "/index.html" : request.url;
  // Browsers send spaces as %20 ("Trapocalypse Bumper Icon.png"): decode before looking on disk.
  let wanted;
  try { wanted = decodeURIComponent(requested.split("?")[0]); } catch (error) { response.writeHead(400); response.end("Bad request"); return; }
  const filePath = path.normalize(path.join(ROOT, wanted));
  if (!filePath.startsWith(ROOT)) {
    response.writeHead(403); response.end("Forbidden"); return;
  }
  // Checked against the tidied-up path, so "js/../server.js" cannot sneak past it.
  const relative = path.relative(ROOT, filePath).split(path.sep).join("/");
  if (!SERVABLE.test(relative)) { response.writeHead(404); response.end("Not found"); return; }
  fs.readFile(filePath, (error, data) => {
    if (error) { response.writeHead(404); response.end("Not found"); return; }
    // After a deploy every player must get the new scripts, not a stale copy: pages, scripts and
    // styles are never stored, and the page links its scripts with this server start's version tag,
    // so even a browser holding an old copy asks for a fresh one.
    const ext = path.extname(filePath);
    const fresh = [".html", ".js", ".css"].includes(ext);
    let body = data;
    if (ext === ".html") body = data.toString("utf8").replace(/(src|href)="([^"]+.(?:js|css))"/g, `$1="$2?v=${BUILD_ID}"`);
    response.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": fresh ? "no-store" : "no-cache" });
    response.end(body);
  });
});

const webSocketServer = new WebSocketServer({ server, maxPayload: 2 * 1024 * 1024 });
webSocketServer.on("connection", (socket) => {
  socket.on("error", () => {});   // a bad message drops that player, not the whole server
  socket.on("message", (raw) => {
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    if (!message || typeof message !== "object") return;

    // First message after connecting: claim your permanent player ID (or get a fresh one
    // if it is malformed or someone else is already using it right now).
    if (message.type === "hello") {
      let userId = String(message.userId || "").toUpperCase();
      if (!USER_ID_PATTERN.test(userId) || (users.has(userId) && users.get(userId) !== socket)) userId = makeUserId();
      if (socket.userId && users.get(socket.userId) === socket) users.delete(socket.userId);
      socket.userId = userId;
      users.set(userId, socket);
      send(socket, { type: "hello_ok", userId });
      return;
    }
    // The room list for the Join screen.
    if (message.type === "list_rooms") { send(socket, { type: "rooms", rooms: publicRoomList() }); return; }
    // Invite another player by their permanent ID. They get a toast with a Join button.
    if (message.type === "invite") {
      const target = users.get(String(message.toUserId || "").toUpperCase());
      if (!socket.room || !socket.player) { send(socket, { type: "error", message: "Create or join a room first, then invite." }); return; }
      if (!target) { send(socket, { type: "error", message: "No player with that ID is online." }); return; }
      if (target === socket) { send(socket, { type: "error", message: "That's your own ID." }); return; }
      if (target.room === socket.room) { send(socket, { type: "error", message: "Player is already in the server." }); return; }
      // One invite every INVITE_COOLDOWN_MS per player, so nobody gets spammed.
      const now = Date.now();
      if (now - (socket.lastInviteAt || 0) < INVITE_COOLDOWN_MS) {
        send(socket, { type: "error", message: `Slow down: one invite every ${INVITE_COOLDOWN_MS / 1000} seconds.` });
        return;
      }
      socket.lastInviteAt = now;
      send(target, { type: "invited", from: socket.player.name, fromUserId: socket.userId, code: socket.room.code });
      send(socket, { type: "notice", message: `Invite sent to ${message.toUserId.toUpperCase()}.` });
      return;
    }

    if (message.type === "create_room" || message.type === "join_room") {
      if (socket.room) { send(socket, { type: "error", message: "You're already in a room." }); return; }
      const wantedName = String(message.name || "Runner").slice(0, NAME_MAX_LENGTH).trim() || "Runner";
      if (!ChatFilter.isClean(wantedName)) { send(socket, { type: "error", message: "That name isn't allowed here. Pick another.", fatal: true }); return; }
      const code = message.type === "create_room" ? roomCode() : String(message.code || "").toUpperCase();
      let room = rooms.get(code);
      // "fatal" tells the browser it is not in any room and should go back to the start page.
      if (message.type === "join_room" && !room) { send(socket, { type: "error", message: "Room not found.", fatal: true }); return; }
      if (!room) {
        const check = validateSettings(message.settings);
        if (!check.ok) { send(socket, { type: "error", message: check.message, fatal: true }); return; }
        room = { code, phase: "lobby", round: 1, roundsPlayed: 0, levelIndex: 0, traps: [], players: new Map(), timer: null, runTimer: null, finishOrder: [], settings: check.settings, hostId: null, finalBattle: null, winnerIds: [], votes: {}, voteOpen: false, bans: new Map() };
      }
      // Banned by this room's host? Bans are per user ID and per room, and end with the room.
      const bannedUntil = room.bans.get(socket.userId);
      if (bannedUntil && bannedUntil > Date.now()) {
        send(socket, { type: "error", message: bannedUntil === Infinity ? "You're banned from this room." : `You're banned from this room for another ${banLeft(bannedUntil)}.`, fatal: true });
        return;
      }
      if (bannedUntil) room.bans.delete(socket.userId);
      const roomSize = room.settings.maxPlayers || MAX_PLAYERS;   // the host's limit
      if (room.players.size >= roomSize) { send(socket, { type: "error", message: `That room is full (${roomSize} players).`, fatal: true }); return; }
      // In the lobby (or the course vote) you wait for the host. Joining a match already under way
      // means watching it: "out" for this round, back in when the next round starts. That includes
      // joining while traps are being placed, so nobody drops into a round halfway through.
      const status = room.phase === "lobby" || room.phase === "vote" ? "waiting" : "out";
      // Two players called Sam would be impossible to tell apart in the chat, on the scoreboard or
      // in /kick, so later arrivals get a number in the order they joined: Sam, Sam (2), Sam (3).
      // Whoever was here first keeps their name unchanged.
      const taken = new Set([...room.players.values()].map((item) => item.name.toLowerCase()));
      let name = wantedName;
      for (let n = 2; taken.has(name.toLowerCase()); n++) {
        const number = ` (${n})`;
        name = wantedName.slice(0, NAME_MAX_LENGTH - number.length).trim() + number;
      }
      const player = { id: crypto.randomUUID(), name, socket, score: 0, trapCount: 0, pendingKills: 0, status, color: null, erasers: ERASERS_PER_COURSE };
      room.players.set(player.id, player);
      if (room.hostId === null) room.hostId = player.id;   // the room's creator is the host
      rooms.set(code, room);
      socket.player = player; socket.room = room;
      send(socket, { type: "joined", id: player.id, host: room.players.size === 1 });
      if (name !== wantedName) send(socket, { type: "notice", message: `Someone here is already called ${wantedName}, so you are ${name}.` });
      broadcast(room, snapshot(room));
      return;
    }

    const room = socket.room;
    const player = socket.player;
    if (!room || !player) return;

    if (message.type === "leave_room") { removePlayer(socket); return; }

        // A player asks the host to add one of their custom courses to the room (lobby only). The host accepts or declines.
    if (message.type === "submit_course") {
      if (player.id === room.hostId) { send(socket, { type: "error", message: "You are the host: use Add my custom courses." }); return; }
      if (room.phase !== "lobby") { send(socket, { type: "error", message: "Maps can be sent in the lobby." }); return; }
      const level = cleanCustomLevel(message.level);
      if (!level) { send(socket, { type: "error", message: "That map is not valid." }); return; }
      room.mapRequests = (room.mapRequests || []).filter((r) => !(r.from === player.id && r.level.name === level.name));   // sending the same name again replaces it
      if (room.mapRequests.filter((r) => r.from === player.id).length >= 2) { send(socket, { type: "error", message: "You already have 2 maps waiting for the host." }); return; }
      if (room.mapRequests.length >= 10) { send(socket, { type: "error", message: "The host has too many requests waiting." }); return; }
      room.mapRequests.push({ id: crypto.randomUUID(), from: player.id, fromName: player.name, level });
      broadcast(room, snapshot(room));
      send(socket, { type: "notice", message: `Sent "${level.name}" to the host.` });
      const host = room.players.get(room.hostId);
      if (host) send(host.socket, { type: "notice", message: `${player.name} asked to add the map "${level.name}".` });
      return;
    }
    // The host's answer to a request.
    if (message.type === "course_decision") {
      if (player.id !== room.hostId) { send(socket, { type: "error", message: "Only the host can decide." }); return; }
      if (room.phase !== "lobby") { send(socket, { type: "error", message: "Maps can be added in the lobby." }); return; }
      const request = (room.mapRequests || []).find((r) => r.id === message.id);
      if (!request) return;
      if (message.accept && (room.customLevels || []).length >= 8) { send(socket, { type: "error", message: "The room already has 8 custom courses." }); return; }
      room.mapRequests = room.mapRequests.filter((r) => r !== request);
      const asker = room.players.get(request.from);
      if (message.accept) {
        room.customLevels = (room.customLevels || []).concat({ ...request.level, credit: request.fromName });
        broadcast(room, { type: "notice", message: `"${request.level.name}" by ${request.fromName} was added to the vote.` });
      } else if (asker) send(asker.socket, { type: "notice", message: `The host declined "${request.level.name}".` });
      broadcast(room, snapshot(room));
      return;
    }
    
    // The host adds this browser's saved custom courses to the room (lobby only, up to 8).
    if (message.type === "custom_levels") {
      if (player.id !== room.hostId) { send(socket, { type: "error", message: "Only the host can add courses." }); return; }
      if (room.phase !== "lobby") { send(socket, { type: "error", message: "Courses can be added in the lobby." }); return; }
      const kept = (room.customLevels || []).filter((level) => level.credit);   // maps other players sent in (and the host accepted) stay
      const levels = (Array.isArray(message.levels) ? message.levels : []).slice(0, 8 - kept.length).map(cleanCustomLevel).filter(Boolean);
      room.customLevels = levels.concat(kept);
      broadcast(room, snapshot(room));
      broadcast(room, { type: "notice", message: levels.length ? `${levels.length} custom course${levels.length === 1 ? "" : "s"} added to the vote.` : "No valid custom courses to add." });
      return;
    }
    // /changemap in a normal match: the host picks which course comes next when the course changes.
    if (message.type === "set_next_course") {
      const level = Number(message.level);
      if (player.id !== room.hostId) { send(socket, { type: "error", message: "Only the host can change the course." }); return; }
      if (!Number.isInteger(level) || level < 0 || level >= levelsOf(room).length) return;
      room.nextLevel = level;
      broadcast(room, { type: "notice", message: `The host picked ${levelsOf(room)[level].name} as the next course.` });
      return;
    }
    // Test Match only: the host hands any item to themselves or to another player, so they can try
    // one out without waiting for it to come up. The item is put on the table as that player's card.
    if (message.type === "give_item") {
      if (player.id !== room.hostId || !room.testMatch) { send(socket, { type: "error", message: "Only the host, and only in a Test Match." }); return; }
      if (room.phase !== "build") { send(socket, { type: "error", message: "Hand out items while everyone is choosing." }); return; }
      const kind = String(message.item || "");
      if (!Object.prototype.hasOwnProperty.call(ITEM_WEIGHTS, kind)) { send(socket, { type: "error", message: "No such item." }); return; }
      const target = message.playerId ? room.players.get(String(message.playerId)) : player;
      if (!target || target.status === "out") { send(socket, { type: "error", message: "That player is not in this round." }); return; }
      if (target.trapCount >= TRAPS_PER_ROUND) { send(socket, { type: "error", message: `${target.name} has already used an item this round.` }); return; }
      // Their own card becomes the item; if they were not holding one, a card is added for them.
      let slot = target.pickSlot;
      if (!Number.isInteger(slot) || room.offer[slot] === undefined) { room.offer.push(kind); slot = room.offer.length - 1; }
      else room.offer[slot] = kind;
      target.pick = kind; target.pickSlot = slot;
      target.pencil = kind === "pencil" ? PENCIL_CHARGES : 0;
      broadcast(room, snapshot(room));                                   // the table changed
      broadcast(room, { type: "picks", picks: itemPicks(room) });
      if (kind === "pencil") broadcast(room, { type: "pencil_taken", playerId: target.id, charges: PENCIL_CHARGES });
      broadcast(room, { type: "notice", message: target === player ? `${player.name} took the ${kind}.` : `${player.name} gave ${target.name} the ${kind}.` });
      maybeStartRun(room);
      return;
    }
    // Test Match only: the host picks the twist for every run, to try it without waiting for luck. null goes back to random.
    if (message.type === "set_event") {
      if (player.id !== room.hostId || !room.testMatch) { send(socket, { type: "error", message: "Only the host, and only in a Test Match." }); return; }
      const name = message.event === null ? null : String(message.event);
      if (name !== null && !EVENTS.includes(name)) { send(socket, { type: "error", message: "No such event." }); return; }
      room.testEvent = name;
      return;
    }
    // Test Match only: the host jumps straight to another course, fresh round, no traps.
    if (message.type === "test_course") {
      const level = Number(message.level);
      if (player.id !== room.hostId || !room.testMatch || room.phase === "lobby" || room.phase === "winner") return;
      if (!Number.isInteger(level) || level < 0 || level >= levelsOf(room).length) return;
      clearTimeout(room.timer); clearTimeout(room.runTimer); room.timer = null; room.runTimer = null;
      room.levelIndex = level; room.traps = []; room.finishOrder = []; room.round += 1; room.courseRound = 1;
      room.votes = {}; room.voteOpen = false; room.finalBattle = null;
      for (const item of room.players.values()) { item.trapCount = 0; item.pendingKills = 0; item.status = "building"; item.erasers = ERASERS_PER_COURSE; }
      dealItems(room);
      room.phase = "build";
      broadcast(room, { ...snapshot(room), type: "round_start" });
      return;
    }
    // Reset the room: everyone's score to zero, settings back to the defaults (private stays private).
    if (message.type === "reset_room") {
      if (player.id !== room.hostId) { send(socket, { type: "error", message: "Only the host can reset the room." }); return; }
      if (room.phase !== "lobby") { send(socket, { type: "error", message: "Reset works in the lobby." }); return; }
      room.settings = { ...validateSettings({}).settings, isPublic: room.settings.isPublic };
      for (const item of room.players.values()) { item.score = 0; item.trapCount = 0; item.pendingKills = 0; }
      room.round = 1; room.roundsPlayed = 0; room.votes = {}; room.nextLevel = null; room.traps = [];
      broadcast(room, snapshot(room));
      broadcast(room, { type: "notice", message: "The host reset the room: scores cleared, settings back to normal." });
      return;
    }
    // Host tools: throw someone out (kick), or throw them out and keep them out (ban).
    if (message.type === "kick" || message.type === "ban") {
      if (player.id !== room.hostId) { send(socket, { type: "error", message: "Only the host can do that." }); return; }
      const target = room.players.get(String(message.playerId));
      if (!target || target === player) return;
      let reason = "You were kicked by the host.", note = `${target.name} was kicked by the host.`;
      if (message.type === "ban") {
        const minutes = BAN_LENGTHS[String(message.minutes)];
        if (minutes === undefined) { send(socket, { type: "error", message: "Pick a ban length." }); return; }
        room.bans.set(target.socket.userId, minutes === Infinity ? Infinity : Date.now() + minutes * 60000);
        const forHow = minutes === Infinity ? "" : ` for ${banLength(minutes)}`;
        reason = `You were banned from this room by the host${forHow}.`;
        note = `${target.name} was banned by the host${forHow}.`;
      }
      send(target.socket, { type: "error", message: reason, fatal: true });
      removePlayer(target.socket);
      broadcast(room, { type: "notice", message: note });
      return;
    }
    // Pick your character model (in the lobby, any number of times).
    if (message.type === "choose_avatar") {
      if (room.phase !== "lobby") { send(socket, { type: "error", message: "You can change your character in the lobby." }); return; }
      if (!AVATARS.includes(message.avatar)) return;
      if (SECRET_AVATARS[message.avatar] && !SECRET_AVATARS[message.avatar](player.name)) { send(socket, { type: "error", message: "That shape is a secret. Something in your name unlocks it..." }); return; }
      player.avatar = message.avatar;
      broadcast(room, { type: "avatar", playerId: player.id, avatar: player.avatar });
      return;
    }
    // The host can change the match settings while everyone is in the lobby.
    if (message.type === "update_settings") {
      if (player.id !== room.hostId) { send(socket, { type: "error", message: "Only the host can change the settings." }); return; }
      if (room.phase !== "lobby") { send(socket, { type: "error", message: "Settings are locked once the match starts." }); return; }
      const check = validateSettings(message.settings);
      if (!check.ok) { send(socket, { type: "error", message: check.message }); return; }
      room.settings = check.settings;
      broadcast(room, snapshot(room));
      return;
    }

    // Only the host starts the match, from the lobby, with 2+ players who all have colors.
    if (message.type === "start_match") {
      let problem = null;
      if (player.id !== room.hostId) problem = "Only the host can start.";
      else if (room.phase === "winner") problem = "Use Back to Lobby first.";
      else if (room.phase !== "lobby") problem = "The match has already started.";
      else if (room.players.size < 2 && !message.test) problem = "You need at least 2 players.";
      if (problem) { send(socket, { type: "error", message: problem }); return; }
      // A Test Match: the host trying courses and items, alone or with whoever else is here. Runs
      // start even with one player, the host can jump between courses, and /item hands out anything.
      room.testMatch = Boolean(message.test);
      // Anyone who never picked a color gets a random one nobody else has.
      for (const item of room.players.values()) {
        if (item.color !== null) continue;
        const used = new Set([...room.players.values()].map((other) => other.color));
        const free = [...Array(PALETTE_SIZE).keys()].filter((color) => !used.has(color));
        item.color = free[Math.floor(Math.random() * free.length)] ?? 0;
        broadcast(room, { type: "color", playerId: item.id, color: item.color });
      }
      // A Test Match skips the vote: the host is alone, so it starts on the spot.
      if (room.testMatch) { room.phase = "vote"; room.votes = {}; room.voteOpen = false; clearTimeout(room.timer); beginMatch(room); return; }
      // First, everyone votes on the course for VOTE_SECONDS. Then the match begins.
      room.phase = "vote"; room.votes = {}; room.voteOpen = true; room.voteOptions = pickVoteOptions(room);
      for (const item of room.players.values()) item.status = "waiting";
      broadcast(room, { ...snapshot(room), type: "vote_start", seconds: VOTE_SECONDS });
      clearTimeout(room.timer);
      room.timer = setTimeout(() => beginMatch(room), VOTE_SECONDS * 1000);
      return;
    }
    // Final Battle: choose a weapon from your offer during the countdown.
    if (message.type === "pick_weapon") {
      const fighting = room.phase === "results" && room.finalBattle && room.finalBattle.ids.includes(player.id) && !room.finalBattle.weapons;
      if (fighting && player.weaponOffer && player.weaponOffer.includes(message.weapon)) {
        player.weapon = message.weapon;
        broadcast(room, { type: "weapon_picked", playerId: player.id, weapon: player.weapon });
      }
      return;
    }
    // Final Battle: fire a weapon that needs the server (freeze everyone else, or drop a trap bomb).
    if (message.type === "weapon_use") {
      const fighting = room.phase === "run" && room.finalBattle && player.status === "running" && !player.weaponUsed;
      if (!fighting) return;
      if (player.weapon === "freeze") {
        player.weaponUsed = true;
        const ids = room.finalBattle.ids.filter((id) => id !== player.id);
        broadcast(room, { type: "freeze", by: player.id, ids, seconds: FREEZE_SECONDS });
      } else if (player.weapon === "bomb") {
        const x = Math.round((Number(message.x) || 0) / TILE) * TILE;
        const y = Math.round((Number(message.y) || 0) / TILE) * TILE;
        const trap = { x, y, w: TILE, h: TILE, owner: player.id, kind: "spike" };
        const level = levelsOf(room)[room.levelIndex];
        const { W, H } = courseSize(room);
        const inBounds = x >= 0 && x + TILE <= W && y >= 0 && y + TILE <= H;
        if (!inBounds || overlaps(trap, level.flag) || room.traps.some((item) => overlaps(item, trap))) return;
        player.weaponUsed = true;
        room.traps.push(trap);
        broadcast(room, { type: "trap_placed", trap, playerId: player.id, traps: room.traps, bomb: true });
      }
      return;
    }
    // Erase someone else's trap during the build phase. Costs one eraser AND your item for the round.
    if (message.type === "erase_trap" && room.phase === "build") {
      const x = Number(message.x), y = Number(message.y);
      const index = room.traps.findIndex((item) => item.x === x && item.y === y);
      let problem = null;
      if (player.trapCount >= TRAPS_PER_ROUND) problem = "You've already used your item this round.";
      else if (player.pick !== "eraser") problem = "Pick the eraser first.";
      else if (player.erasers <= 0) problem = "No erasers left on this course.";
      else if (index < 0) problem = "Only placed traps can be erased.";
      else if (room.traps[index].owner === player.id) problem = "You can't erase your own trap.";
      if (problem) { send(socket, { type: "trap_rejected", message: problem }); return; }
      const [trap] = room.traps.splice(index, 1);
      player.erasers -= 1;
      player.trapCount += 1;   // the eraser was your item this round
      broadcast(room, { type: "trap_erased", trap, by: player.id, traps: room.traps, players: playerList(room) });
      maybeStartRun(room);
      return;
    }
    // Vote for a course: in the lobby, or on the results screen when the course is about to change.
    if (message.type === "vote_map") {
      const level = Number(message.level);
      const open = room.phase === "vote" || (room.phase === "results" && room.voteOpen);
      const offered = !room.voteOptions || room.voteOptions.includes(level);
      if (open && offered && Number.isInteger(level) && level >= 0 && level < levelsOf(room).length) {
        room.votes[player.id] = level;
        broadcast(room, { type: "votes", votes: room.votes });
      }
      return;
    }
    // The host can send everyone back to the lobby from the winner screen, or end a match early.
    if (message.type === "back_to_lobby") {
      if (player.id !== room.hostId) send(socket, { type: "error", message: "Only the host can do that." });
      else if (room.phase === "lobby") send(socket, { type: "error", message: "You're already in the lobby." });
      else toLobby(room, { resetScores: true });
      return;
    }
        // Whisper: a private message to one other player in the same room. Only the two of them get it
    // (the sender's copy is how their own screen shows it). Same length and speed limits as chat.
    if (message.type === "whisper") {
      const text = String(message.text || "").replace(/\s+/g, " ").trim().slice(0, CHAT_MAX_LENGTH);
      const target = room.players.get(String(message.to || ""));
      const now = Date.now();
      if (!text || !target || target.id === player.id || now - (player.lastChatAt || 0) < CHAT_MIN_GAP_MS) return;
      player.lastChatAt = now;
      const whisper = { type: "whisper", fromId: player.id, fromName: player.name, fromColor: player.color, toId: target.id, toName: target.name, toColor: target.color, text };
      send(player.socket, whisper);
      send(target.socket, whisper);
      return;
    }
    
    // Chat: short text, at most one message every half second per player. Everyone sees it.
    if (message.type === "chat") {
      const text = String(message.text || "").replace(/\s+/g, " ").trim().slice(0, CHAT_MAX_LENGTH);
      const now = Date.now();
      if (!text || now - (player.lastChatAt || 0) < CHAT_MIN_GAP_MS) return;
      player.lastChatAt = now;
      broadcast(room, { type: "chat", playerId: player.id, name: player.name, color: player.color, text });
      return;
    }

    // Pick a color. In the lobby you can change your mind; once the match starts it is fixed.
    // Two players can't share one.
    if (message.type === "choose_color" && (player.color === null || room.phase === "lobby")) {
      const color = Number(message.color);
      const valid = Number.isInteger(color) && color >= 0 && color < PALETTE_SIZE;
      const taken = [...room.players.values()].some((item) => item !== player && item.color === color);
      if (valid && !taken) {
        player.color = color;
        broadcast(room, { type: "color", playerId: player.id, color });
      } else {
        send(socket, { type: "color_rejected", message: "That color is taken." });
      }
    }
    if (message.type === "place_trap" && room.phase === "build" && player.color === null) {
      send(socket, { type: "trap_rejected", message: "Pick a color first." });
    }
    // Pick one of this round's offered items (you can change your mind until you place).
    if (message.type === "pick_item" && room.phase === "build") {
      if (player.trapCount >= TRAPS_PER_ROUND) { send(socket, { type: "trap_rejected", message: "You've already used your item this round." }); return; }
      const slot = Number(message.slot);
      const problem = canPick(room, player, slot);
      if (problem) { send(socket, { type: "trap_rejected", message: problem }); return; }
      player.pick = room.offer[slot];
      player.pickSlot = slot;
      if (player.pick === "pencil") {
        // The pencil is drawn with during the build phase: three strokes. The first stroke counts
        // as your placement; whatever is left is lost when the run starts.
        player.pencil = PENCIL_CHARGES;
        broadcast(room, { type: "picks", picks: itemPicks(room) });
        broadcast(room, { type: "pencil_taken", playerId: player.id, charges: PENCIL_CHARGES });
        maybeStartRun(room);   // everyone has chosen? then the placing clock starts
        return;
      }

      broadcast(room, { type: "picks", picks: itemPicks(room) });
      maybeStartRun(room);   // everyone has chosen? then the placing clock starts
      return;
    }
    // Nobody places anything until every player in the round has picked an item.
    const everyonePicked = () => everyoneHasPicked(room);
    if ((message.type === "place_trap" || message.type === "erase_trap") && room.phase === "build" && !everyonePicked()) {
      send(socket, { type: "trap_rejected", message: "Waiting for everyone to pick an item." });
      return;
    }
    if (message.type === "place_trap" && room.phase === "build" && player.color !== null && player.trapCount < TRAPS_PER_ROUND && (!player.pick || player.pick === "eraser")) {
      send(socket, { type: "trap_rejected", message: player.pick === "eraser" ? "You picked the eraser: click a trap to erase it." : "Pick an item first." });
    }
    if (message.type === "place_trap" && room.phase === "build" && player.color !== null && player.trapCount < TRAPS_PER_ROUND && player.pick && player.pick !== "eraser") {
      const x = Math.round((Number(message.x) || 0) / TILE) * TILE;
      const y = Math.round((Number(message.y) || 0) / TILE) * TILE;
      const kind = player.pick;   // the item you picked this round; the browser's claim is ignored
      // Quarter turns from the placer: long items stand up on odd turns; spikes point up/right/down/left; movers slide along the turn.
      const rot = [1, 2, 3].includes(Number(message.rot)) ? Number(message.rot) : 0;
      const long = kind === "plank" || kind === "longspike", big = kind === "bigblock";
      // A belt always lies flat, however it is turned: the turn only decides which way it carries.
      const belt = kind === "belt" ? beltTiles(room.round, player.pickSlot) : 0;
      const trap = {
        x, y,
        w: belt ? TILE * belt : big ? TILE * 2 : long && rot % 2 === 0 ? TILE * PLANK_TILES : TILE,
        h: belt ? TILE : big ? TILE * 2 : long && rot % 2 === 1 ? TILE * PLANK_TILES : TILE,
        owner: player.id, kind, rot,
      };
      const { W, H } = courseSize(room);
      const inBounds = x >= 0 && x + trap.w <= W && y >= 0 && y + trap.h <= H;   // the edges are fine; past them is not
      if (inBounds && !trapBlocked(room, trap)) {
        room.traps.push(trap); player.trapCount += 1;
        broadcast(room, { type: "trap_placed", trap, playerId: player.id, traps: room.traps });
        maybeStartRun(room);
      } else {
        send(socket, { type: "trap_rejected", message: "You can't place a trap there." });
      }
    }
    // Teleport Ball: run into the placed orb to pick it up (first come, first served)...
    if (message.type === "pickup" && room.phase === "run" && player.status === "running") {
      const here = (trap) => PICKUP_KINDS.includes(trap.kind) && !trap.taken && trap.x === Number(message.x) && trap.y === Number(message.y);
      const spot = `${Number(message.x)},${Number(message.y)}`;
      const built = levelsOf(room)[room.levelIndex].hazards.find((item) => item.fixed && here(item));   // pre-placed in a custom course
      const orb = room.traps.find(here) || (room.takenSpots.has(spot) ? null : built);
      if (!orb) return;
      // Three is all anyone can carry, so a fourth is left where it lies for somebody else.
      if ((player.pickups || 0) >= MAX_CARRIED) { send(socket, { type: "notice", message: `Your hands are full: ${MAX_CARRIED} items is all you can carry in a round.` }); return; }
      player.pickups = (player.pickups || 0) + 1;
      if (orb === built) room.takenSpots.add(spot);
      else orb.taken = true;
      if (orb.kind === "portal") player.portal = (player.portal || 0) + 1;   // two balls, two throws
      broadcast(room, { type: "picked_up", x: orb.x, y: orb.y, by: player.id, kind: orb.kind });
      return;
    }
    // ...then throw it. Everyone gets the same throw and simulates the same arc; the thrower
    // appears wherever it lands.
    if (message.type === "portal_throw" && room.phase === "run" && player.status === "running" && player.portal > 0) {
      player.portal -= 1;
      const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, Number(value) || 0));
      const { W, H } = courseSize(room);
      broadcast(room, { type: "portal_ball", by: player.id, x: clamp(message.x, 0, W), y: clamp(message.y, 0, H), vx: clamp(message.vx, -600, 600), vy: clamp(message.vy, -700, 700) });
      return;
    }
    // A bat or a shield knocked a ball out of the air. The ball still belongs to whoever threw it,
    // so they are the one it carries off; everyone is told so every screen agrees where it goes.
    if (message.type === "ball_hit" && room.phase === "run" && player.status === "running") {
      const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, Number(value) || 0));
      const { W, H } = courseSize(room);
      broadcast(room, { type: "ball_hit", by: player.id, ballBy: String(message.ballBy || "").slice(0, 40), x: clamp(message.x, 0, W), y: clamp(message.y, 0, H), vx: clamp(message.vx, -900, 900), vy: clamp(message.vy, -900, 900) });
      return;
    }
    // Pencil: sketch a few short-lived blocks to stand on, mid-run. The browser sends the
    // squares it drew; the server trims, bounds-checks, spends a charge and tells everyone.
    if (message.type === "draw_block" && room.phase === "build" && player.status !== "out" && player.pencil > 0 && everyonePicked()) {
      const blocks = (Array.isArray(message.blocks) ? message.blocks : []).slice(0, PENCIL_MAX_BLOCKS)
        .map((block) => ({ x: Math.round(Number(block.x) || 0), y: Math.round(Number(block.y) || 0), w: 15, h: 15 }))
        .filter((block) => { const { W, H } = courseSize(room); return block.x >= 0 && block.x + block.w <= W && block.y >= 0 && block.y + block.h <= H; });
      if (!blocks.length) return;
      player.pencil -= 1;
      const lastStroke = player.pencil <= 0 && player.trapCount < TRAPS_PER_ROUND;   // the third stroke is your placement for the round
      if (lastStroke) player.trapCount = TRAPS_PER_ROUND;
      broadcast(room, { type: "drawn", by: player.id, blocks, left: player.pencil, used: lastStroke });   // blocks last until the round ends
      if (lastStroke) maybeStartRun(room);
      return;
    }
    if (message.type === "player_update" && room.phase === "run") {
      // What they carry rides along so everyone can see it in their hands.
      const c = message.carry && typeof message.carry === "object" ? message.carry : {};
      const carry = { portal: Boolean(c.portal), bat: Boolean(c.bat), buckler: Math.max(0, Math.min(9, Number(c.buckler) || 0)), revive: Boolean(c.revive), swing: Boolean(c.swing) };
      broadcast(room, { type: "player_update", playerId: player.id, x: Number(message.x) || 0, y: Number(message.y) || 0, alive: Boolean(message.alive), finished: Boolean(message.finished), carry });
    }
    if (message.type === "died" && room.phase === "run" && player.status === "running") {
      player.status = "dead";
      // Credit the trap's owner. The trap is looked up by position in the server's own
      // list, not trusted from the browser, so nobody can award points to themselves.
      // Level spikes and falls have no owner. Your own trap never pays you.
      // The kill is only counted for now; it turns into points at round end if the owner finishes.
      const trap = room.traps.find((item) => item.x === Number(message.trapX) && item.y === Number(message.trapY));
      const killer = trap && trap.owner !== player.id ? room.players.get(trap.owner) : null;
      if (killer) killer.pendingKills += 1;
      broadcast(room, { type: "status", playerId: player.id, status: "dead", killedBy: killer ? killer.id : null, killPoints: room.settings.killPoints });
      checkRoundOver(room);
    }
    if (message.type === "finished" && room.phase === "run" && player.status === "running") {
      player.status = "finished";
      room.finishOrder.push(player.id);
      broadcast(room, { type: "status", playerId: player.id, status: "finished" });
      checkRoundOver(room);
    }
  });
  socket.on("close", () => {
    removePlayer(socket);
    if (socket.userId && users.get(socket.userId) === socket) users.delete(socket.userId);
  });
});

// Started directly, it plays host. Loaded by a test, it just hands over the pieces worth checking.
if (require.main === module) server.listen(PORT, () => console.log(`Trapocalypse online at http://localhost:${PORT}`));
module.exports = { SETTING_DEFAULTS, FINAL_BONUSES, pickEvent, EVENT_WEIGHTS, EVENT_CHANCE, LAVA_EVENT_CHANCE, CONDOLENCE_POINTS, CONDOLENCE_GAP, condolenceEarned, MAX_CARRIED, beltTiles, BELT_MIN_TILES, BELT_MAX_TILES };
