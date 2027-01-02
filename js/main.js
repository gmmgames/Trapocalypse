// ------------------------------------------------------------
// main.js
// The heartbeat of the game. About 60 times a second it does:
//   1. read input
//   2. update everything (move, fall, collide)
//   3. draw everything
// That three-step repeat is called the GAME LOOP. Every game
// you have ever played has one.
// ------------------------------------------------------------

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const hud = document.getElementById("hud");
const hudText = document.getElementById("hud-text");
const hudClock = document.getElementById("hud-clock");
const hudTail = document.getElementById("hud-tail");

// A random name for players who leave the box empty (or roll the dice). Two words, always clean.
const NAME_ADJECTIVES = ["Sneaky", "Bouncy", "Zesty", "Turbo", "Wobbly", "Spicy", "Crispy", "Jolly", "Mighty", "Fuzzy", "Rapid", "Sleepy", "Cosmic", "Loopy", "Frosty", "Peppy", "Dizzy", "Chunky", "Slippy", "Golden", "Rowdy", "Sunny", "Grumpy", "Nimble"];
const NAME_NOUNS = ["Mango", "Pickle", "Waffle", "Noodle", "Badger", "Comet", "Pebble", "Gecko", "Muffin", "Rocket", "Walrus", "Taco", "Panda", "Cactus", "Yeti", "Donut", "Falcon", "Marble", "Otter", "Pretzel", "Robot", "Turnip", "Llama", "Biscuit"];
// The title screen only ever shows one of the three plain shapes, picked at random each visit.
// Your saved shape is for rooms.
const TITLE_AVATARS = ["cube", "wedge", "ball"];
function titleAvatar() { return TITLE_AVATARS[Math.floor(Math.random() * TITLE_AVATARS.length)]; }

// The shape you picked last time (kept in this browser), the cube until you pick one.
function savedAvatar() {
  try { const saved = localStorage.getItem("trapocalypse.avatar"); return AVATARS.includes(saved) ? saved : "cube"; } catch (error) { return "cube"; }
}

function randomName() {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // Never hand out a name the filter would then refuse.
  for (let tries = 0; tries < 20; tries++) {
    const name = `${pick(NAME_ADJECTIVES)} ${pick(NAME_NOUNS)}`;
    if (ChatFilter.isClean(name)) return name;
  }
  return "Bouncy Pebble";
}
// The name to play under: what you typed, or a fresh random one written into the box for you.
function chosenName() {
  const input = document.getElementById("player-name");
  if (!input.value.trim()) input.value = randomName();
  return input.value.trim();
}
const buildHud = document.getElementById("build-hud");
const buildTitle = document.getElementById("build-title");
const buildInstructions = document.getElementById("build-instructions");
const startRunButton = document.getElementById("start-run");
const playerNameInput = document.getElementById("player-name");
const roomCodeInput = document.getElementById("room-code");
const createRoomButton = document.getElementById("create-room");
const joinRoomButton = document.getElementById("join-room");
const onlineStatus = document.getElementById("online-status");
const onlinePanel = document.getElementById("online-panel");
const colorPicker = document.getElementById("color-picker");
const swatchGrid = document.getElementById("swatches");
const lobby = document.getElementById("lobby");
const lobbyTitle = document.getElementById("lobby-title");
const lobbySettings = document.getElementById("lobby-settings");
const lobbyPlayers = document.getElementById("lobby-players");
const lobbyNote = document.getElementById("lobby-note");
const startMatchButton = document.getElementById("start-match");
const leaveRoomButton = document.getElementById("leave-room");
const mapVote = document.getElementById("map-vote");
const mapButtons = document.getElementById("map-buttons");
const gameWrap = document.getElementById("game-wrap");
const chatBox = document.getElementById("chat");
const chatLog = document.getElementById("chat-log");
const chatInput = document.getElementById("chat-input");
const settingsPanel = document.getElementById("settings");
const chatFilterToggle = document.getElementById("chat-filter");
const cameraZoomToggle = document.getElementById("camera-zoom");
const spectateBanner = document.getElementById("spectate-banner") || Object.assign(document.body.appendChild(document.createElement("div")), { id: "spectate-banner", className: "hidden" });   // made here if the page does not have it
const requestRow = document.getElementById("request-row"), requestSelect = document.getElementById("request-course"), mapRequestsBox = document.getElementById("map-requests");
const soundsToggle = document.getElementById("sounds-toggle");
const settingsBackToLobby = document.getElementById("settings-back-to-lobby");
const settingsNote = document.getElementById("settings-note");
const weaponPick = document.getElementById("weapon-pick");
const weaponCards = document.getElementById("weapon-cards");
const touchUseButton = document.querySelector(".touch-btn.use");
const helpPanel = document.getElementById("help");

// What each Final Battle weapon is called and does (the rules live in js/player.js).
const WEAPON_INFO = {
  boots:   { icon: "🚀", name: "Rocket Boots", desc: "One extra jump in mid-air" },
  dash:    { icon: "💨", name: "Dash",         desc: "X / Shift: burst forward" },
  shield:  { icon: "🛡️", name: "Shield",       desc: "Survive one spike hit" },
  freeze:  { icon: "❄️", name: "Freeze Ray",   desc: "X / Shift: freeze the others, once" },
  bomb:    { icon: "💣", name: "Trap Bomb",    desc: "X / Shift: spikes under your feet, once" },
  feather: { icon: "🪶", name: "Feather",      desc: "Floaty low gravity all run" },
};
const helpPoints = document.getElementById("help-points");
const winnerHud = document.getElementById("winner-hud");
const backToLobbyButton = document.getElementById("back-to-lobby");
const winnerNote = document.getElementById("winner-note");

// The 24 colors players can pick from, laid out as 4 rows of 6.
// White is reserved for "you", so it is not in the palette.
const PALETTE = [
  "#ff3c78", "#ff5a3c", "#ff8c1a", "#ffb830", "#ffd23c", "#f5f03c",
  "#b4f03c", "#5cf05a", "#1fd68f", "#22e0c8", "#4df0ff", "#3cb4ff",
  "#4a7bff", "#6a5cff", "#9b5cff", "#c85cff", "#ff5cd6", "#ff7aa8",
  "#ffd6a8", "#c8ff9e", "#a8e8ff", "#d9b8ff", "#c0c0d8", "#8a6a4a",
  "#f4f4ff", "#9aa83a", "#b3213f", "#2f4fa0", "#2e8b57", "#d2691e",   // row 5: white, olive, maroon, navy, forest, copper
];

// Canvas text uses the same fonts as the page (see index.html). Bangers is for big shouty titles.
const FONT = "'Fredoka', 'Segoe UI', system-ui, sans-serif";
const DISPLAY_FONT = "'Baloo 2', 'Fredoka', 'Segoe UI', system-ui, sans-serif";
const BANNER_SECONDS = 4;   // (old) how long the Trailblazer burst stayed on screen
const BURST_SECONDS = 1.6;  // how long each special-point burst stays; bursts never overlap
// Which points get a burst, how big, and what the burst says.
const BURST_STYLE = {
  Trailblazer: { scale: 1, text: "Trailblazer!" },
  Autonomous:  { scale: 0.78, text: "Autonomous!" },
  Curiosity:   { scale: 0.62, text: "Curiosity!" },
  Condolence:  { scale: 0.85, text: "Condolence." },
};
const TRAP_NAMES = { spike: "Spikes", crumble: "Crumbler", glue: "Gum", bumper: "Bumper", spring: "Spring", ice: "Ice", decoy: "Decoy", eraser: "Eraser", pencil: "Pencil", portal: "Teleport Ball", mover: "Mover", plank: "Plank", longspike: "Long Spikes", mirror: "Mirror", bat: "Baseball Bat", buckler: "Shield", heart: "Revive Heart", boots: "Rocket Boots", feather: "Feather", speedshoes: "Speed Shoes", bigblock: "Big Block", belt: "Conveyor Belt", fan: "Fan", generator: "Generator", firework: "Firework Launcher" };
const PICKUPS = ["portal", "heart", "bat", "buckler", "boots", "feather", "speedshoes"];   // collected by touch during the run
const MAX_CARRIED = 3;   // pickups you may collect in a round, however many of each
const COARSE_POINTER = matchMedia("(pointer: coarse)");   // a finger, not a mouse
const PHONE_VIEW_TILES = 20;   // how much of a course a phone shows while you are running
const CAMERA_MIN_VIEW_TILES = 25;   // the closest the run camera zooms in (when one runner is left), in tiles across
const CAMERA_PAD_X = 150, CAMERA_PAD_Y = 100;   // room kept around the runners, in pixels
const BAT_REACH = 46;   // how far in front of you a swing reaches
// Random round events: a title for the warning and one line on what changes.
const EVENT_INFO = {
  lowgravity: { title: "LOW GRAVITY!", text: "Jumps go higher and everyone falls slower." },
  iceage:     { title: "ICE AGE!",     text: "Every floor is slippery." },
  blackout:   { title: "BLACKOUT!",    text: "You only see what is near you." },
  haste:      { title: "HASTE!",       text: "Everyone runs 40% faster." },
  quake:      { title: "EARTHQUAKE!",  text: "The ground will not stop shaking." },
  snowfall:   { title: "SNOWFALL!",    text: "Slippery snow, and the cold slows everyone down." },
  santa:      { title: "SANTA'S COMING!", text: "Presents rain down and explode. Stay away from the ticking ones." },
};
const BUCKLER_HEALTH = 2;
const THROW_CHARGE_SECONDS = 0.9;   // holding USE this long gives a full-power throw
const PENCIL_MAX_BLOCKS = 8;   // squares per pencil stroke (the server enforces the same cap)

// A color for each kind of point, used wherever its name is written.
const POINT_COLORS = { Win: "#ffd23c", Trailblazer: "#4df0ff", Autonomous: "#c98bff", Curiosity: "#ff3c78", Condolence: "#ff8c1a", "Final Battle": "#c9d1e0" };

// Every kind of point has a name and a little line that shows on the results screen as it lands.
const GAIN_TEXT = {
  "Win": "They never believed in me... look at where I stand now",
  "Trailblazer": "Turns out first isn't the worst",
  "Autonomous": "It's kinda lonely being at the top... oh well",
  "Curiosity": "Grabbed a tiger by its toe. I guess curiosity really does kill the cat.",
  "Condolence": "With all of my losses, I could simply finish once. They would all cease to exist. That is called... mercy.",
  "1st Place": "Last one standing. Well, running.",
  "2nd Place": "So close you could taste it",
  "3rd Place": "Hey, a podium is a podium",
};
const gainText = (label) => GAIN_TEXT[label] || GAIN_TEXT[label.replace(/ ×\d+$/, "")] || "";

// --- match settings (host only) ---
// Each dropdown has presets plus "Custom…", which reveals a number box.
// The server checks these again; this copy just gives instant feedback.
// The point values are plain number boxes ("input") with no presets.
const SETTING_FIELDS = {
  timeLimit:   { select: "set-time",   custom: "set-time-custom",   min: 30, max: 600, label: "Time limit" },
  roundsPerCourse: { select: "set-course-rounds", custom: "set-course-rounds-custom", min: 1, max: 30, label: "Rounds per course" },
  pickSeconds:  { select: "set-pick",  custom: "set-pick-custom",  min: 5, max: 120, label: "Pick time" },
  placeSeconds: { select: "set-place", custom: "set-place-custom", min: 5, max: 180, label: "Place time" },
  pointsToWin: { select: "set-points", custom: "set-points-custom", min: 15, max: 600, label: "Points to win" },
  roundCap:    { select: "set-rounds", custom: "set-rounds-custom", min: 3,  max: 60,  label: "Round cap" },
  winPoints:   { input: "set-win",   min: 1, max: 20, label: "Win points" },
  killPoints:  { input: "set-kill",  min: 0, max: 10, label: "Trap kill points" },
  firstPoints: { input: "set-first", min: 0, max: 10, label: "Trailblazer points" },
  autonomousPoints: { input: "set-autonomous", min: 0, max: 10, label: "Autonomous points" },
  maxPlayers:  { input: "set-max-players", min: 2, max: 30, label: "Max players" },
  isPublic:    { checkbox: "set-public", label: "Listed in the room list" },
};
for (const field of Object.values(SETTING_FIELDS)) {
  if (!field.select) continue;
  const select = document.getElementById(field.select);
  const custom = document.getElementById(field.custom);
  select.addEventListener("change", () => custom.classList.toggle("hidden", select.value !== "custom"));
}

// Put the room's current settings into the form (used when you are, or become, the host).
function fillSettingsForm(settings) {
  if (!settings) return;
  for (const [key, field] of Object.entries(SETTING_FIELDS)) {
    if (field.checkbox) { document.getElementById(field.checkbox).checked = Boolean(settings[key]); continue; }
    const value = settings[key] === null ? "null" : String(settings[key]);
    if (field.input) { document.getElementById(field.input).value = value; continue; }
    const select = document.getElementById(field.select);
    const custom = document.getElementById(field.custom);
    const preset = [...select.options].some((option) => option.value === value);
    select.value = preset ? value : "custom";
    custom.classList.toggle("hidden", preset);
    if (!preset) custom.value = value;
  }
}

// Read the settings. Returns null (and says why) if a value is out of range.
function readSettings() {
  const settings = {};
  for (const [key, field] of Object.entries(SETTING_FIELDS)) {
    if (field.checkbox) { settings[key] = document.getElementById(field.checkbox).checked; continue; }
    let text;
    if (field.input) text = document.getElementById(field.input).value;
    else {
      const select = document.getElementById(field.select);
      text = select.value === "custom" ? document.getElementById(field.custom).value : select.value;
    }
    if (text === "null") { settings[key] = null; continue; }   // Infinite time limit
    const n = Number(text);
    if (text.trim() === "" || !Number.isInteger(n) || n < field.min || n > field.max) {
      document.getElementById("settings-status").textContent = `${field.label} must be between ${field.min} and ${field.max}.`;
      return null;
    }
    settings[key] = n;
  }
  document.getElementById("settings-status").textContent = "";
  return settings;
}

// The host changed something in the lobby form: check it and send it to the server.
function sendSettings() {
  const settings = readSettings();
  if (settings) Network.send({ type: "update_settings", settings });
}
document.getElementById("match-settings").addEventListener("change", sendSettings);

const Game = {
  // Day 1 only has one thing to do: run. Later days add
  // "setup", "build", "results", and "winner" states here.
  state: "run",
  message: "",
  _messageTimer: 0,
  _resetTimer: 0,
  _advanceLevel: false,
  levelIndex: 0,
  complete: false,
  mode: "solo",
  phase: "run",
  builder: 0,
  runner: 0,
  placements: [0, 0],
  deaths: [0, 0],
  remotePlayers: {},
  _networkTimer: 0,

  // --- online round state, filled in by the server ---
  round: 1,
  roundsPerLevel: 3,
  trapsPerRound: 1,
  players: [],          // everyone in the room: { id, name, score, status, color }
  maxPlayers: 24,
  settings: null,       // the host's match settings, from the server
  hostId: null,         // who the host is, from the server
  inRoom: false,        // true from the first room update until you leave
  votes: {},            // playerId -> course index, from the server
  voteOpen: false,      // true on a results screen where the next course is being voted on
  voteOptions: null,    // the three course indexes on offer in the current vote (null = all)
  winnerIds: [],        // who won, once the match is over
  finalBattleIds: [],   // who is fighting in the current Final Battle (empty = normal round)
  _finalBattleNext: null, // the round_over said a Final Battle is coming
  _winnerPending: null,   // the round_over said a winner is about to be crowned
  _gains: {},             // playerId -> [{ label, points }] for this round, from the server
  _resultsElapsed: 0,     // seconds since the results screen appeared (drives the bar animation)
  myColor: null,        // index into PALETTE, chosen once when you join
  offer: [],            // this round's items on offer (the same for everyone), from the server
  picks: {},            // playerId -> the item they picked
  pick: null,           // the item you picked (null = not yet)
  pending: null,        // { x, y } where your item will go once you confirm
  weaponOffer: [],      // Final Battle: the weapons you may pick from
  myWeapon: null,       // the one you picked (null = not yet)
  weapons: {},          // playerId -> weapon for the current Final Battle run
  _nextRoundIn: 0,      // countdown shown on the scoreboard
  _chartX: {},          // where each player's bar currently sits (slides toward its sorted spot)
  _firstFinisher: null, // who earned the "First One There!" bonus this round
  _firstBonus: 2,       // how many points that bonus is worth (the server tells us)
  _bannerTimer: 0,      // seconds left to show that banner
  _bursts: [],          // the round's special-point bursts (Trailblazer, Autonomous, Curiosity), shown one at a time
  _runTimeLimit: null,  // seconds allowed for this run, or null for no limit
  _runStartedAt: 0,     // wall-clock time the run began, so the countdown can't drift
  _runTimeLeft: null,   // seconds left, shown in the HUD
  _voteEndsAt: 0,       // wall-clock time the course vote closes
  pencil: 0,            // pencil strokes you have left this run
  portal: false,        // holding a picked-up Teleport Ball
  _charge: 0,           // throw power building up while USE is held (0..1)
  rotation: 0,          // quarter turns for the item you are placing (Q / R)
  bat: false,           // carrying the Baseball Bat this run
  _swing: 0,            // seconds left of the current swing
  buckler: 0,           // Shield item health left this run
  pickups: 0,           // how many pickups you have collected this run (at most MAX_CARRIED)
  revive: 0,            // Revive Hearts held: each one is another life this run
  boots: 0,             // Rocket Boots held: each pair is another mid-air jump per landing
  feather: false,       // Feather this run: floaty gravity
  speedshoes: false,    // Speed Shoes this run: 35% faster
  event: null,          // this round's random event (see EVENT_INFO), or null
  _eventBanner: 0,      // seconds left of the event warning
  _goTimer: 0,          // seconds left of the big GO!
  _countdownEnds: 0,    // performance.now() when the pre-run countdown hits zero (0 = none)
  _balls: [],           // teleport balls in flight: { x, y, vx, vy, by, color, trail }
  _stroke: null,        // the stroke you are drawing right now: { blocks: [{x, y}] }

  start() {
    Level.loadTitle();
    Player.avatar = titleAvatar();
    Player.spawn();
    requestAnimationFrame(this.loop.bind(this));
  },

  startParty() {
    this.mode = "party";
    this.phase = "build";
    this.levelIndex = 0;
    this.builder = 0;
    this.runner = 0;
    this.placements = [0, 0];
    this.deaths = [0, 0];
    this.complete = false;
    Level.load(this.levelIndex);
    Player.spawn();
    buildHud.classList.remove("hidden");
    this.say("Builder 1: place two traps", 3);
  },

  startOnline() {
    Music.stop();   // the menu tune stays on the menu
    this.mode = "online";
    this.phase = "lobby";
    this.inRoom = false;
    this.complete = false;
    this.remotePlayers = {};
    this.players = [];
    this.myColor = null;
    this._chartX = {};
    Level.load(0);
    Player.spawn();
    this.message = "";   // drop any leftover solo message (like the course name) before the room HUD shows
    buildHud.classList.add("hidden");
    lobby.classList.add("hidden");
    onlineStatus.textContent = "Connecting to room...";
  },

  // Back to the page as it is on load: solo mode, room panel showing.
  leaveOnline(statusText = "Create a room or join a friend.") {
    this.mode = "solo";
    this.phase = "run";
    this.inRoom = false;
    this.players = [];
    this.remotePlayers = {};
    this._chartX = {};
    this.myColor = null;
    this.hostId = null;
    this.levelIndex = 0;
    this.complete = false;
    this._resetTimer = 0;
    this._advanceLevel = false;
    this._runTimeLeft = null;
    this.winnerIds = [];
    this.finalBattleIds = [];
    this.customLevels = []; Level.list = null; this.buildMapButtons();
    this.muted = new Set();
    this.unread = 0; this.renderUnread();
    Player.color = "#ff3c78";
    Player.avatar = titleAvatar();
    Music.play();        // back on the menu: tune back on (the click that got us here counts as the gesture)
    Level.loadTitle();   // a fresh random title world each time you come back
    Player.spawn();
    lobby.classList.add("hidden");
    colorPicker.classList.add("hidden");
    leaveRoomButton.classList.add("hidden");
    winnerHud.classList.add("hidden");
    mapVote.classList.add("hidden");
    chatBox.classList.add("hidden");
    chatLog.replaceChildren();
    weaponPick.classList.add("hidden");
    touchUseButton.classList.add("hidden");
    // Nothing from the old round may linger behind the menu: cards, ghost, bursts, balls, dialogs.
    buildHud.classList.add("hidden");
    this.offer = []; this.picks = {}; this.pick = null; this.pending = null; this.renderItems();
    this._bursts = []; this._balls = []; this.pencil = 0; this.portal = 0; this.pickups = 0; this.testMatch = false; this._stroke = null;
    this.hideSettings();
    this.weaponOffer = []; this.myWeapon = null; this.weapons = {};
    Player.setWeapon(null);
    onlinePanel.classList.remove("hidden");
    document.getElementById("match-settings").classList.add("hidden");
    onlineStatus.textContent = statusText;
    roomCodeInput.value = "";
    this.say("Left the room.", 2);
  },

  // Fill in the lobby box and the Leave button from the latest room info.
  renderRoom() {
    onlinePanel.classList.add("hidden");
    leaveRoomButton.classList.toggle("hidden", !this.inRoom);
    chatBox.classList.toggle("hidden", !this.inRoom);
    lobby.classList.toggle("hidden", this.phase !== "lobby");
    const isHost = Network.id === this.hostId;
    // The settings form lives in the lobby and only the host sees it.
    const settingsForm = document.getElementById("match-settings");
    const showForm = this.phase === "lobby" && isHost;
    settingsForm.classList.toggle("hidden", !showForm);
    if (showForm) {
      if (settingsForm.parentElement !== lobby) lobby.insertBefore(settingsForm, document.getElementById("lobby-color"));
      if (document.activeElement === null || !settingsForm.contains(document.activeElement)) fillSettingsForm(this.settings);
    }
    // Winner screen: only the host gets the button, everyone else waits.
    winnerHud.classList.toggle("hidden", this.phase !== "winner");
    backToLobbyButton.classList.toggle("hidden", !isHost);
    winnerNote.textContent = isHost ? "" : "Waiting for the host…";
    this.renderVote();
    if (this.phase !== "lobby") return;
    const s = this.settings || {};
    lobbyTitle.textContent = `ROOM ${roomCodeInput.value}`;
    lobbySettings.textContent = `Time limit ${s.timeLimit === null ? "Infinite" : s.timeLimit + " s"}  •  First to ${s.pointsToWin}  •  Max ${s.roundCap} rounds  •  ${s.roundsPerCourse === null ? "One course all match" : (s.roundsPerCourse ?? 5) + " rounds per course"}  •  Pick ${s.pickSeconds ?? 20}s  •  Place ${s.placeSeconds ?? 20}s\nWin ${s.winPoints}  •  Trap kill ${s.killPoints}  •  Trailblazer ${s.firstPoints}  •  Autonomous ${s.autonomousPoints ?? 3}  •  Up to ${s.maxPlayers ?? 30} players  •  ${s.isPublic === false ? "Private room" : "Listed room"}`;
    lobbyPlayers.replaceChildren(...this.players.map((player) => {
      const item = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = player.color !== null ? PALETTE[player.color] : "#45455d";
      item.append(dot, `${player.name}${player.id === this.hostId ? " (host)" : ""}`);
      return item;
    }));
    // Host tools: everyone but the host in a dropdown, with Kick and Ban beside it.
    const hostTools = document.getElementById("host-tools"), kickTarget = document.getElementById("kick-target");
    const others = this.players.filter((player) => player.id !== Network.id);
    hostTools.classList.toggle("hidden", !isHost || others.length === 0);
    if (this.phase === "lobby" && hostTools.parentElement !== lobby) lobbyPlayers.after(hostTools);   // back from the settings dialog
    const chosen = kickTarget.value;
    kickTarget.replaceChildren(...others.map((player) => { const option = document.createElement("option"); option.value = player.id; option.textContent = player.name; return option; }));
    if (others.some((player) => player.id === chosen)) kickTarget.value = chosen;
    startMatchButton.classList.toggle("hidden", !isHost || this.players.length < 2);
    document.getElementById("add-courses").classList.toggle("hidden", !isHost || Editor.saved().length === 0);
    this.renderMapRequests(isHost);
    document.getElementById("reset-room").classList.toggle("hidden", !isHost);
    document.getElementById("test-match").classList.toggle("hidden", !isHost);   // the host can test alone or with others
    if (!isHost) lobbyNote.textContent = "Waiting for the host to start";
    else if (this.players.length < 2) lobbyNote.textContent = "Need at least 2 players, or start a Test Match on your own";
    else if (this.players.some((player) => player.color === null)) lobbyNote.textContent = "Waiting for everyone to pick a color";
    else lobbyNote.textContent = "";
    this.refreshSwatches();
  },

  // --- color picker ---
  buildSwatches() {
    PALETTE.forEach((color, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "swatch";
      button.style.background = color;
      button.setAttribute("aria-label", `Color ${index + 1}`);
      button.addEventListener("click", () => Network.send({ type: "choose_color", color: index }));
      swatchGrid.appendChild(button);
    });
  },

  // --- How to Play ---
  // The point list uses the room's real settings when you are in one, otherwise the defaults.
  showHelp() {
    const s = this.settings || { winPoints: 4, killPoints: 1, firstPoints: 2, pointsToWin: 45, roundCap: 30, timeLimit: 60 };
    const time = s.timeLimit === null ? "no time limit" : `${s.timeLimit} seconds per run`;
    // [name, color, slogan, what earns it]. The name is drawn bold, italic and in its own color,
    // its slogan comes straight after it, and the explanation follows.
    const lines = [
      ["Win", POINT_COLORS.Win, GAIN_TEXT.Win, `${s.winPoints} point${s.winPoints === 1 ? "" : "s"}: reaching the flag.`],
      ["Trailblazer", POINT_COLORS.Trailblazer, GAIN_TEXT.Trailblazer, `${s.firstPoints} more: first to the flag when 3 or more run and 2 or more finish.`],
      ["Autonomous", POINT_COLORS.Autonomous, GAIN_TEXT.Autonomous, `${s.autonomousPoints ?? 3} more: the only one to make it when 2 or more ran.`],
      ["Curiosity", POINT_COLORS.Curiosity, GAIN_TEXT.Curiosity, `${s.killPoints} each: your trap kills someone, paid at the end of the round only if you reach the flag too.`],
      ["Condolence", POINT_COLORS.Condolence, GAIN_TEXT.Condolence, "3 more: bottom of the table on less than half the next player's score, and 16 or more behind them. Winning a round from there pays this."],
      ["Final Battle", POINT_COLORS["Final Battle"], "", "1st Place 5, 2nd Place 3, 3rd Place 1. Nothing else pays in a Final Battle."],
      [this.settings ? "This match" : "Default", "#e8e8ff", "", `first to ${s.pointsToWin} points wins, ${s.roundCap} rounds at most, ${time}.`],
    ];
    helpPoints.replaceChildren(...lines.map(([name, color, slogan, what]) => {
      const li = document.createElement("li");
      const b = document.createElement("b"), i = document.createElement("i");
      i.textContent = name; i.style.color = color; i.className = "point-name";
      b.appendChild(i);
      li.append(b);
      if (slogan) {
        const quote = document.createElement("span");
        quote.className = "point-slogan";
        quote.textContent = ` "${slogan}"`;
        li.append(quote);
      }
      li.append(`${slogan ? " — " : ": "}${what}`);
      return li;
    }));
    helpPanel.classList.remove("hidden");
  },

  hideHelp() {
    helpPanel.classList.add("hidden");
  },

  // --- this round's items ---
  // One card per offered item: a picture, the name, and who has taken it. Your own pick
  // is outlined; an item someone else took is greyed out while other items are still free.
  renderItems() {
    const cards = document.getElementById("item-cards");
    const me = this.players.find((player) => player.id === Network.id);
    // Cards are tracked by number, not name: two cards can show the same trap.
    const mineSlot = this.picks[Network.id];
    const takenByOthers = new Set(Object.entries(this.picks).filter(([id]) => id !== Network.id).map(([, slot]) => slot));
    const anyFree = this.offer.some((item, slot) => !takenByOthers.has(slot));
    // Once everyone holds a card the menu gets out of the way so you can place.
    cards.classList.toggle("hidden", this.phase !== "build" || this.offer.length === 0 || this.everyonePicked() || this.amSpectating());
    cards.replaceChildren(...this.offer.map((item, slot) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "item-card" + (mineSlot === slot ? " mine" : "");
      card.dataset.item = item;
      card.dataset.slot = slot;
      // Scattered, like cards tossed on a table: a tilt and a nudge that depend on the card and the round.
      const seed = (slot * 7 + this.round * 3) % 11;
      card.style.setProperty("--tilt", `${((seed % 5) - 2) * 3.5}deg`);
      card.style.setProperty("--dx", `${((seed * 3) % 7) - 3}px`);
      card.style.setProperty("--dy", `${((seed * 5) % 9) - 4 + (slot % 2 ? 6 : -6)}px`);
      const icon = document.createElement("canvas");
      icon.width = TILE; icon.height = TILE;
      Level.drawItemIcon(icon.getContext("2d"), item);
      const name = document.createElement("span");
      name.className = "item-name";
      name.textContent = item === "eraser" && me ? `Eraser (${me.erasers} left)` : item === "pencil" ? "Pencil (3 strokes)" : item === "buckler" ? "Shield (2 hits)" : item === "belt" ? `Conveyor Belt (${beltTiles(this.round, slot)} long)` : (TRAP_NAMES[item] || item);
      if (PICKUPS.includes(item)) name.textContent += " (pickup)";   // never a blank label, even for an item this script does not know yet
      const taker = document.createElement("span");
      taker.className = "item-taker";
      const takerId = Object.keys(this.picks).find((id) => this.picks[id] === slot && id !== Network.id);
      if (takerId) taker.textContent = "taken";
      else if (mineSlot === slot) taker.textContent = "yours";
      card.append(icon, name, taker);
      const used = me && me.trapCount >= this.trapsPerRound;
      card.disabled = used || (takenByOthers.has(slot) && anyFree) || (item === "eraser" && me && me.erasers <= 0);
      card.addEventListener("click", () => Network.send({ type: "pick_item", slot }));
      return card;
    }));
  },

  // --- stuck? give up this run ---
  // True when the server has me sitting this round out: I joined mid-match, or I am not in the
  // Final Battle. Either way I am watching, not playing.
  amSpectating() {
    const me = this.players.find((player) => player.id === Network.id);
    return Boolean(me && me.status === "out" && this.phase !== "lobby" && this.phase !== "vote");
  },
    // --- spectating: my own run is over (dead, finished) or I am sitting this round out ---
  isWatching() {
    return this.mode === "online" && this.phase === "run" && (this.amSpectating() || !Player.alive || Player.finished);
  },
  // The runners that can still be followed, in a steady order.
  watchList() {
    return Object.entries(this.remotePlayers)
      .filter(([, remote]) => remote.alive && !remote.finished && remote.x !== undefined)
      .sort((a, b) => (a[1].name || "").localeCompare(b[1].name || "") || (a[0] < b[0] ? -1 : 1))
      .map(([id]) => id);
  },
  // Next (1) or previous (-1) runner. Past the last one comes the group view again.
  cycleWatch(step) {
    const options = [null, ...this.watchList()];
    const at = Math.max(0, options.indexOf(this.watching));
    this.watching = options[(at + step + options.length) % options.length];
  },
  updateSpectateBanner() {
    if (!this.isWatching()) { this.watching = null; spectateBanner.classList.add("hidden"); return; }
    if (this.watching && !this.watchList().includes(this.watching)) this.watching = null;   // the one I was following is out or done
    const who = this.watching ? this.remotePlayers[this.watching].name : "everyone";
    const player = this.watching ? this.players.find((item) => item.id === this.watching) : null;
    const key = `${who}|${player ? player.color : ""}`;
    if (spectateBanner.dataset.key !== key) {   // rebuilt only when the name changes
      spectateBanner.dataset.key = key;
      const label = document.createElement("span"); label.textContent = "SPECTATING";
      const name = document.createElement("b"); name.textContent = who;
      if (player && typeof player.color === "string") name.style.color = player.color;
      const hint = document.createElement("small"); hint.textContent = "Tab or ← → to switch  ·  Esc: everyone";
      spectateBanner.replaceChildren(label, name, hint);
    }
    spectateBanner.classList.remove("hidden");
  },
  // A bobbing arrow over the runner a spectator is following.
  drawWatchMarker() {
    const remote = this.isWatching() && this.watching && this.remotePlayers[this.watching];
    if (!remote || remote.x === undefined) return;
    const x = remote.x + Player.w / 2, y = remote.y - 30 + Math.sin(performance.now() / 180) * 3;
    ctx.save();
    ctx.fillStyle = "#ffd23c"; ctx.strokeStyle = "#101010"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 7, y - 8); ctx.lineTo(x + 7, y - 8); ctx.lineTo(x, y + 2); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
  },
  // Players can send one of their saved maps to the host; the host accepts or declines each request.
  renderMapRequests(isHost) {
    const saved = Editor.saved();
    requestRow.classList.toggle("hidden", isHost || saved.length === 0);
    if (!isHost) {
      const chosen = requestSelect.value;
      requestSelect.replaceChildren(...saved.map((course) => { const option = document.createElement("option"); option.value = course.name; option.textContent = course.name; return option; }));
      if (saved.some((course) => course.name === chosen)) requestSelect.value = chosen;
    }
    const requests = isHost ? (this.mapRequests || []) : [];
    mapRequestsBox.classList.toggle("hidden", requests.length === 0);
    mapRequestsBox.replaceChildren(...requests.map((request) => {
      const row = document.createElement("div"); row.className = "map-request";
      const text = document.createElement("span"); text.textContent = `${request.fromName} wants to add "${request.name}" (${request.cols} × ${request.rows})`;
      const accept = document.createElement("button"); accept.type = "button"; accept.textContent = "Accept";
      accept.addEventListener("click", () => Network.send({ type: "course_decision", id: request.id, accept: true }));
      const decline = document.createElement("button"); decline.type = "button"; decline.textContent = "Decline";
      decline.addEventListener("click", () => Network.send({ type: "course_decision", id: request.id, accept: false }));
      row.append(text, accept, decline);
      return row;
    }));
  },
  canResetMe() { return this.mode === "online" && this.phase === "run" && Player.alive && !Player.finished; },
  resetCharacter() {
    if (!this.canResetMe()) return;
    // A reset counts as a death: you are out for this round, and nobody gets credit for it.
    Player.die(null);
    this.say("You reset: that counts as a death. Watching the others...", 3);
  },

  // --- Teleport Ball: grab the orb by touching it, throw it, appear where it lands ---
  // The throw's speed for a given power (0..1): a lob at a tap, a long arc at full charge.
  throwVelocity(power) {
    return { vx: Player.facing * (200 + 320 * power), vy: -(240 + 220 * power) };
  },
  chargeThrow(dt) {
    if (!this.portal || this.phase !== "run" || !Player.alive || Player.finished) return;
    this._charge = Math.min(1, this._charge + dt / THROW_CHARGE_SECONDS);
  },
  releaseThrow() {
    const power = Math.max(0.15, this._charge);
    this._charge = 0;
    if (!this.portal || this.phase !== "run" || !Player.alive || Player.finished) return;
    this.portal = Math.max(0, this.portal - 1);   // one throw spent; the server confirms with a portal_ball
    const { vx, vy } = this.throwVelocity(power);
    Network.send({ type: "portal_throw", x: Player.x + Player.w / 2, y: Player.y + 6, vx, vy });
  },
  // Where the ball would go from here at the current power: dots along the arc until it hits something.
  aimDots(power) {
    const { vx, vy } = this.throwVelocity(power);
    const solids = Level.solids.concat(Level.drawnSolids(), Level.movingSolids(), Level.solidHazards());
    const dots = [];
    let x = Player.x + Player.w / 2, y = Player.y + 6, dx = vx, dy = vy;
    const step = 1 / 60;
    for (let i = 0; i < 90; i++) {
      dy += Physics.GRAVITY * step; x += dx * step; y += dy * step;
      if (x < 0 || x > Level.w || y > Level.h) break;
      if (solids.some((solid) => x >= solid.x && x <= solid.x + solid.w && y >= solid.y && y <= solid.y + solid.h)) { dots.push({ x, y, end: true }); break; }
      if (i % 3 === 0) dots.push({ x, y });
    }
    return dots;
  },
    // Snowfall event: a light blue chill over the course, and snow drifting past in front of everything.
  drawSnowfall() {
    const now = performance.now() / 1000;
    ctx.save();
    ctx.fillStyle = "rgba(150, 200, 255, 0.10)";
    ctx.fillRect(0, 0, Level.w, Level.h);
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 110; i++) {
      const size = 2 + Level.rand01(i, 5) * 2;
      const x = (Level.rand01(i, 1) * Level.w + Math.sin(now * 1.1 + i) * 14 + now * 18 + Level.w) % Level.w;
      const y = (Level.rand01(i, 3) * Level.h + now * (60 + Level.rand01(i, 2) * 70)) % Level.h;
      ctx.globalAlpha = 0.5 + 0.4 * Level.rand01(i, 4);
      ctx.fillRect(x, y, size, size);
    }
    ctx.restore();
  },
  // Blackout: darkness everywhere except a soft circle of light around you.
  drawBlackout() {
    const cx = Player.x + Player.w / 2, cy = Player.y + Player.h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 170);
    glow.addColorStop(0, "rgba(0, 0, 0, 0)");
    glow.addColorStop(0.6, "rgba(0, 0, 0, 0.75)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0.97)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, Level.w, Level.h);
  },
  // The 3-2-1 before a run, the big shaky GO!, and the event warning under it.
  drawCountdownAndGo() {
    if (this.mode !== "online") return;
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (this._countdownEnds && this.phase === "build") {
      const left = (this._countdownEnds - performance.now()) / 1000;
      if (left > 0) {
        const frac = left % 1;                                   // 1 -> 0 inside each second
        ctx.font = `${90 + frac * 40}px ${DISPLAY_FONT}`;
        ctx.fillStyle = "#ffd23c"; ctx.shadowColor = "#ffd23c"; ctx.shadowBlur = 24;
        ctx.globalAlpha = 0.35 + frac * 0.65;
        ctx.fillText(String(Math.ceil(left)), LEVEL_W / 2, LEVEL_H / 2 - 40);
      }
    }
    if (this._goTimer > 0 && this.phase === "run") {
      const t = 1.0 - this._goTimer;                             // 0 -> 1 over the second
      const shake = t < 0.6 ? Math.sin(t * 90) * 7 * (0.6 - t) / 0.6 : 0;
      const scale = t < 0.15 ? 0.4 + (t / 0.15) * 0.8 : 1.2 - Math.min(0.2, (t - 0.15) * 0.5);
      ctx.translate(LEVEL_W / 2 + shake, LEVEL_H / 2 - 40 + shake * 0.6);
      ctx.rotate(shake * 0.01);
      ctx.scale(scale, scale);
      ctx.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1;
      ctx.font = `bold 120px ${DISPLAY_FONT}`;
      ctx.lineWidth = 10; ctx.strokeStyle = "#0b0b14"; ctx.strokeText("GO!", 0, 0);
      ctx.fillStyle = "#5cf05a"; ctx.shadowColor = "#5cf05a"; ctx.shadowBlur = 30;
      ctx.fillText("GO!", 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (this._eventBanner > 0 && this.event && this.phase === "run") {
      const info = EVENT_INFO[this.event];
      const a = Math.min(1, this._eventBanner / 0.5);           // fades out at the end
      const pulse = 1 + Math.sin(performance.now() / 90) * 0.04;
      ctx.globalAlpha = a; ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(11, 11, 20, 0.8)";
      ctx.fillRect(LEVEL_W / 2 - 250, LEVEL_H / 2 + 20, 500, 74);
      ctx.strokeStyle = "#ff5a3c"; ctx.lineWidth = 3; ctx.strokeRect(LEVEL_W / 2 - 250, LEVEL_H / 2 + 20, 500, 74);
      ctx.font = `bold ${30 * pulse}px ${DISPLAY_FONT}`;
      ctx.fillStyle = "#ff5a3c";
      ctx.fillText(`⚠ ${info.title}`, LEVEL_W / 2, LEVEL_H / 2 + 44);
      ctx.font = `15px ${FONT}`;
      ctx.fillStyle = "#e8e8ff";
      ctx.fillText(info.text, LEVEL_W / 2, LEVEL_H / 2 + 74);
    }
    ctx.restore();
  },
  swingBat() {
    if (!this.bat || this.phase !== "run" || !Player.alive || Player.finished || this._swing > 0) return;
    this._swing = 0.22;
    Sfx.dash();
  },
  // What you carry, drawn on you: the ball in hand, the bat (swinging when used), the shield
  // on your arm with its health pips, the heart over your head. Everyone sees everyone's.
  drawCarry() {
    if (this.phase !== "run" || !Player.alive) return;
    this.drawCarryFor(Player.x, Player.y, Player.facing, { portal: this.portal, bat: this.bat, buckler: this.buckler, revive: this.revive, boots: this.boots, feather: this.feather, speedshoes: this.speedshoes }, this._swing);
  },
  drawCarryFor(x, y, facing, carry, swingLeft = 0) {
    const handX = x + (facing === 1 ? Player.w - 2 : 2), handY = y + 14;
    if (carry.bat) {
      const swing = swingLeft > 0 ? (0.22 - swingLeft) / 0.22 : 0;
      const angle = facing === 1 ? -Math.PI / 3 + swing * Math.PI * 0.9 : -Math.PI * 2 / 3 - swing * Math.PI * 0.9;
      Level.drawBat(ctx, handX, handY, angle, 24);
    }
    if (carry.portal) {
      // The teleport ball, held out in front.
      ctx.save();
      ctx.shadowColor = "#c98bff"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#7b3fe4";
      ctx.beginPath(); ctx.arc(handX + facing * 6, handY + 2, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e6d5ff";
      ctx.beginPath(); ctx.arc(handX + facing * 6 - 2, handY, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (carry.buckler > 0) {
      // A round shield on the arm facing forward, plus a faint ring and the health pips.
      Level.drawBuckler(ctx, x + (facing === 1 ? Player.w + 4 : -4), y + 13, 8);
      ctx.save();
      ctx.strokeStyle = "rgba(60, 180, 255, 0.45)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + Player.w / 2, y + Player.h / 2, 22, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < BUCKLER_HEALTH; i++) { ctx.fillStyle = i < carry.buckler ? "#3cb4ff" : "rgba(60,180,255,0.25)"; ctx.fillRect(x + 2 + i * 10, y - 30, 8, 4); }
      ctx.restore();
    }
    if (carry.revive) Level.drawHeart(ctx, { x: x + Player.w / 2 - 15, y: y - 44, w: 30, h: 30 });
    if (carry.boots) { ctx.save(); ctx.translate(x + Player.w / 2, y + Player.h + 2); ctx.scale(0.6, 0.6); Level.drawBoots(ctx, 0, -4); ctx.restore(); }
    if (carry.speedshoes) { ctx.save(); ctx.translate(x + Player.w / 2, y + Player.h - 2); ctx.scale(0.6, 0.6); Level.drawShoes(ctx, 0, -4); ctx.restore(); }
    if (carry.feather) { ctx.save(); ctx.translate(x + Player.w / 2 + facing * 10, y - 8); ctx.scale(0.7, 0.7); Level.drawFeather(ctx, 0, 0); ctx.restore(); }
  },
  drawAimer() {
    if (!this.portal || this._charge <= 0 || this.phase !== "run") return;
    const dots = this.aimDots(Math.max(0.15, this._charge));
    ctx.save();
    dots.forEach((dot, i) => {
      ctx.globalAlpha = dot.end ? 0.95 : 0.75 - i * 0.02;
      ctx.fillStyle = dot.end ? "#ffd23c" : "#e6d5ff";
      ctx.beginPath(); ctx.arc(dot.x, dot.y, dot.end ? 5 : 2.5, 0, Math.PI * 2); ctx.fill();
    });
    // Power meter over the runner's head.
    ctx.globalAlpha = 1;
    const mx = Player.x + Player.w / 2 - 20, my = Player.y - 34;
    ctx.fillStyle = "rgba(11, 11, 20, 0.8)"; ctx.fillRect(mx, my, 40, 7);
    ctx.fillStyle = this._charge >= 1 ? "#ff5a3c" : "#ffd23c"; ctx.fillRect(mx + 1, my + 1, 38 * this._charge, 5);
    ctx.restore();
  },
  updateBalls(dt) {
    const solids = Level.solids.concat(Level.drawnSolids(), Level.movingSolids(), Level.hazards.filter((h) => h.kind === "plank"));
    const inside = (b, r) => b.x >= r.x && b.x <= r.x + r.w && b.y >= r.y && b.y <= r.y + r.h;
    for (const ball of this._balls) {
      const before = { x: ball.x, y: ball.y };
      ball.vy += Physics.GRAVITY * dt;
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      ball.trail.push(before); if (ball.trail.length > 8) ball.trail.shift();
      // A swinging bat in front of you knocks the ball away hard; a Shield bounces one that hits you.
      if (ball.by !== Network.id || ball.age > 0.3) {
        const reach = { x: Player.facing === 1 ? Player.x + Player.w : Player.x - BAT_REACH, y: Player.y - 12, w: BAT_REACH, h: Player.h + 24 };
        // A batted ball still belongs to whoever threw it: they are the one who ends up wherever
        // it now lands, so a good swing sends them somewhere they did not want to go. Everyone is
        // told about the hit, so every screen sends the ball the same way.
        if (this._swing > 0 && inside(ball, reach)) {
          ball.vx = Player.facing * Math.max(420, Math.abs(ball.vx) * 1.3); ball.vy = Math.min(ball.vy, -220); ball.age = 0;
          Network.send({ type: "ball_hit", ballBy: ball.by, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy });
          Sfx.bump(); this.say("Batted it away!", 1); continue;
        }
        if (this.buckler > 0 && Player.alive && inside(ball, { x: Player.x - 4, y: Player.y - 4, w: Player.w + 8, h: Player.h + 8 })) {
          this.buckler -= 1; ball.vx = -ball.vx * 0.8; ball.vy = -Math.abs(ball.vy) * 0.5 - 100; ball.x = before.x; ball.age = 0;
          Network.send({ type: "ball_hit", ballBy: ball.by, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy });
          Sfx.shieldPop(); this.say(this.buckler > 0 ? `Shield bounced it! ${this.buckler} left` : "Shield broke!", 1.5); continue;
        }
      }
      ball.age = (ball.age || 0) + dt;
      // A fan blows the ball upward just as it does a runner, so a throw sent over one climbs
      // instead of dropping. A Generator feeding the fan makes it reach higher and blow harder.
      for (const fan of Level.hazards) {
        if (fan.kind !== "fan") continue;
        const power = Level.powerOf(fan), { dx, dy, zone } = Level.fanDraft(fan);
        if (!inside(ball, zone)) continue;
        const push = (3600 + 1200 * power) * dt, fastest = 330 + 100 * power;
        if (dy < 0) ball.vy = Math.max(ball.vy - push, -fastest);
        else if (dy > 0) ball.vy += push;
        else ball.vx = dx > 0 ? Math.min(ball.vx + push, fastest) : Math.max(ball.vx - push, -fastest);
      }
      // Springs fling the ball back up; mirrors bounce it off whichever face it hit.
      const spring = Level.hazards.find((h) => h.kind === "spring" && inside(ball, h) && !Level.springCooling(h));
            if (spring) {
        const [sx, sy] = Level.springDir(spring), along = ball.vx * sx + ball.vy * sy;   // along: how fast it is going the way the spring pushes
        if (along < 0) {
          const speed = Math.abs(along) * 0.9 + 250;
          if (sx !== 0) { ball.vx = sx * speed; ball.x = sx > 0 ? spring.x + spring.w + 1 : spring.x - 1; }
          else { ball.vy = sy * speed; ball.y = sy < 0 ? spring.y - 1 : spring.y + spring.h + 1; }
          spring.bouncedAt = performance.now(); Sfx.bump(); continue;
        }
      }
      const mirror = Level.hazards.find((h) => h.kind === "mirror" && inside(ball, h));
      if (mirror) {
        const fromSide = before.x < mirror.x || before.x > mirror.x + mirror.w;
        if (fromSide) { ball.vx = -ball.vx * 0.95; ball.x = before.x; } else { ball.vy = -ball.vy * 0.95; ball.y = before.y; }
        mirror.flashAt = performance.now();
        Sfx.bump();
        continue;
      }
      let landing = null;
      const hit = solids.find((solid) => inside(ball, solid));
      if (hit) {
        // Came down onto its top: stand there. Anything else: appear where the ball last was.
        landing = ball.vy > 0 && before.y <= hit.y ? { x: ball.x - Player.w / 2, y: hit.y - Player.h } : { x: before.x - Player.w / 2, y: before.y - Player.h / 2 };
      } else if (ball.x < 0 || ball.x > Level.w || ball.y < 0) {
        landing = { x: before.x - Player.w / 2, y: before.y - Player.h / 2 };
      } else if (ball.y > Level.h) {
        ball.done = true;   // fell out of the world: no teleport
        if (ball.by === Network.id) this.say("The ball fell out of the world!", 2);
      }
      if (landing) {
        ball.done = true;
        if (ball.by === Network.id && Player.alive && !Player.finished) {
          Player.x = Math.max(0, Math.min(Level.w - Player.w, landing.x));
          Player.y = Math.max(0, Math.min(Level.h - Player.h, landing.y));
          Player.vx = 0; Player.vy = 0;
          Dust.spawn(Player.x + Player.w / 2, Player.y + Player.h, 12, 20);
          Sfx.boots();
        }
      }
    }
    this._balls = this._balls.filter((ball) => !ball.done);
  },
  drawBalls() {
    for (const ball of this._balls) {
      ctx.save();
      ctx.strokeStyle = ball.color; ctx.globalAlpha = 0.35; ctx.lineWidth = 3;
      ctx.beginPath(); for (const [i, p] of ball.trail.entries()) i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y); ctx.lineTo(ball.x, ball.y); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowColor = "#c98bff"; ctx.shadowBlur = 16;
      ctx.fillStyle = "#7b3fe4";
      ctx.beginPath(); ctx.arc(ball.x, ball.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e6d5ff";
      ctx.beginPath(); ctx.arc(ball.x - 2, ball.y - 2, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  },

  // --- pencil: hold the pointer during the run to sketch a short line of blocks ---
  levelPoint(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    return { x: ((clientX - bounds.left) / bounds.width) * Level.w, y: ((clientY - bounds.top) / bounds.height) * Level.h };
  },
  // Returns true when the press started a stroke (so it is not a trap placement).
  beginStroke(clientX, clientY) {
    if (this.mode !== "online" || this.phase !== "build" || this.pencil <= 0) return false;
    if (!this.everyonePicked()) { this.say("Waiting for everyone to pick an item.", 1.5); return true; }
    this._stroke = { blocks: [] };
    this.extendStroke(clientX, clientY);
    return true;
  },
  extendStroke(clientX, clientY) {
    if (!this._stroke) return;
    const point = this.levelPoint(clientX, clientY);
    const block = { x: Math.floor(point.x / 15) * 15, y: Math.floor(point.y / 15) * 15 };   // half-tile squares
    if (this._stroke.blocks.some((other) => other.x === block.x && other.y === block.y)) return;
    if (Physics.overlaps({ ...block, w: 15, h: 15 }, Player)) return;   // never through yourself
    this._stroke.blocks.push(block);
    if (this._stroke.blocks.length >= PENCIL_MAX_BLOCKS) this.endStroke();   // the pencil runs dry mid-line
  },
  endStroke() {
    if (!this._stroke) return;
    const blocks = this._stroke.blocks;
    this._stroke = null;
    if (blocks.length) Network.send({ type: "draw_block", blocks });
  },
  drawStroke() {
    if (!this._stroke) return;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = "#f4f1e0";
    for (const block of this._stroke.blocks) ctx.fillRect(block.x, block.y, 15, 15);
    ctx.globalAlpha = 1;
  },

  // --- placing: put the item down, move it if you like, then confirm ---
  // Where would the item go if you tapped here? (Snapped to the tile grid.)
  tileAt(clientX, clientY) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - bounds.left) / bounds.width) * Level.w / TILE) * TILE,
      y: Math.floor(((clientY - bounds.top) / bounds.height) * Level.h / TILE) * TILE,
    };
  },

  // Why can't a trap go here? null means it can.
  placementProblem(x, y) {
    const trap = { x, y, ...this.itemSize(), kind: this.pick };
    if (this.pick === "eraser") return Level.hazards.some((hazard) => hazard.x === x && hazard.y === y) ? null : "Put the eraser on a trap.";
    const onSomeone = Physics.overlaps(trap, Player) ||
      Object.values(this.remotePlayers).some((remote) => Physics.overlaps(trap, { x: remote.x, y: remote.y, w: Player.w, h: Player.h }));
    // Right up to the edges is fine (the start spots and the flag have their own no-go zones); past them is not.
    if (x < 0 || x + trap.w > Level.w || y < 0 || y + trap.h > Level.h) return "That's off the course.";
    if (Level.hazards.some((hazard) => Physics.overlaps(trap, hazard))) return "There's already a trap there.";
    const flagZone = { x: Level.flag.x - 2 * TILE, y: Level.flag.y - 2 * TILE, w: Level.flag.w + 4 * TILE, h: Level.flag.h + 3 * TILE };
    if (Physics.overlaps(trap, flagZone)) return "Too close to the flag.";
    if (onSomeone) return "Not on a runner.";
    // Ground for spikes, gum and ice: the course's blocks plus the solid items players have placed
    // (planks, big blocks, mirrors, belts, fans). Movers slide, so they are not ground.
    const ground = Level.solids.concat(Level.solidHazards());
    if (this.pick === "crumble" && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "A crumbler needs open air, not a wall.";
    if (this.pick === "portal" && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "The ball has to hang in open air.";
    if (this.pick === "mover" && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "A mover needs open air to slide in.";
    if (this.pick === "plank" && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "A plank needs open air.";
    if (this.pick === "mirror" && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "A mirror needs open air.";
    if (this.pick === "heart" && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "The heart has to float in open air.";
    if (["bat", "buckler", "boots", "feather", "speedshoes"].includes(this.pick) && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "Pickups have to float in open air.";
    if (["bigblock", "belt", "fan", "generator", "firework"].includes(this.pick) && Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "That block needs open air.";
    if (this.pick === "glue") {
      // Gum sticks to a block on any side (and can bridge two), but never sits inside one or floats free.
      if (Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "Gum goes on a block, not inside it.";
      // Four thin probes, one per side; corners alone do not count.
      const sides = [{ x: x + 2, y: y - 2, w: TILE - 4, h: 2 }, { x: x + 2, y: y + TILE, w: TILE - 4, h: 2 }, { x: x - 2, y: y + 2, w: 2, h: TILE - 4 }, { x: x + TILE, y: y + 2, w: 2, h: TILE - 4 }];
      if (!sides.some((probe) => ground.some((solid) => Physics.overlaps(probe, solid)))) return "Gum has to stick to something: put it against a block.";
    }
    if (this.pick === "spike" || this.pick === "longspike" || this.pick === "decoy") {
      // Spikes stand on something: a block behind their base (below when pointing up, and so on).
      if (Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "Spikes go on a block, not inside it.";
      const base = [
        { x: x + 2, y: y + trap.h, w: trap.w - 4, h: 2 },         // pointing up: block below
        { x: x - 2, y: y + 2, w: 2, h: trap.h - 4 },            // pointing right: block on the left
        { x: x + 2, y: y - 2, w: trap.w - 4, h: 2 },            // pointing down: block above
        { x: x + trap.w, y: y + 2, w: 2, h: trap.h - 4 },         // pointing left: block on the right
      ][this.rotation];
      if (!ground.some((solid) => Physics.overlaps(base, solid))) return "Spikes need a block behind them.";
    }
    if (this.pick === "ice") {
      // Ice is a coating: it sits on top of a block, never inside one, beside one or under one.
      if (Level.solids.some((solid) => Physics.overlaps(trap, solid))) return "Ice goes on top of a block, not inside it.";
      const below = { x: x + 2, y: y + TILE, w: TILE - 4, h: 2 };
      if (!ground.some((solid) => Physics.overlaps(below, solid))) return "Ice needs a block right under it.";
    }
    return null;
  },

  setPending(clientX, clientY) {
    if (this.phase !== "build" || this.mode !== "online") return;
    if (this.myColor === null) { this.say("Pick a color first.", 1.5); return; }
    if (this.pick === "pencil") { this.say("You have the pencil: hold and drag on the course to sketch blocks.", 2); return; }
    if (this.placements[0] >= this.trapsPerRound) { this.say("You've used your item this round. Waiting for the others.", 1.5); return; }
    if (!this.pick) { this.say("Pick an item from the cards first.", 1.5); return; }
    if (!this.everyonePicked()) { this.say("Waiting for everyone to pick an item.", 1.5); return; }
    this.pending = this.tileAt(clientX, clientY);
  },

  // Placing only opens once every player in the round has chosen an item.
  everyonePicked() {
      return this.players.every((player) => player.status === "out" || this.picks[player.id] !== undefined || player.trapCount >= this.trapsPerRound);
      // someone who ran out the picking clock has lost their turn: nobody waits for them
  },

  confirmPlacement() {
    if (!this.pending || this.phase !== "build" || !this.pick) return;
    const { x, y } = this.pending;
    const problem = this.placementProblem(x, y);
    if (problem) { this.say(problem, 1.5); return; }
    if (this.pick === "eraser") Network.send({ type: "erase_trap", x, y });
    else Network.send({ type: "place_trap", x, y, kind: this.pick, rot: this.rotation });
  },
  // The footprint of the item being placed, given its rotation.
  itemSize() {
    if (this.pick === "bigblock") return { w: TILE * 2, h: TILE * 2 };
    const long = this.pick === "plank" || this.pick === "longspike";
    // A belt lies flat whichever way it is turned; the turn only decides which way it carries you.
    if (this.pick === "belt") return { w: TILE * beltTiles(this.round, this.picks[Network.id]), h: TILE };
    return { w: long && this.rotation % 2 === 0 ? TILE * PLANK_TILES : TILE, h: long && this.rotation % 2 === 1 ? TILE * PLANK_TILES : TILE };
  },
  rotateItem(turns) {
    if (this.phase !== "build" || !this.pick || this.pick === "eraser") return;
    this.rotation = (this.rotation + turns + 4) % 4;
    Sfx.pickup();
  },

  cancelPlacement() { this.pending = null; },

  // The see-through preview of your item on the course, green outline if it can go
  // there, red if not. The ✓ / ✕ buttons are moved to sit just above it.
  drawPending() {
    const confirm = document.getElementById("place-confirm");
    const show = this.pending && this.phase === "build" && this.mode === "online" && this.pick && this.placements[0] < this.trapsPerRound;
    confirm.classList.toggle("hidden", !show);
    if (!show) return;
    const { x, y } = this.pending;
    const problem = this.placementProblem(x, y);
    ctx.save();
    ctx.globalAlpha = 0.65;
    if (this.pick === "eraser") {
      ctx.fillStyle = "rgba(255, 60, 120, 0.5)";
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 7, y + 7); ctx.lineTo(x + 23, y + 23); ctx.moveTo(x + 23, y + 7); ctx.lineTo(x + 7, y + 23); ctx.stroke();
    } else {
      const size = this.itemSize();
      if (this.pick === "belt") Level.drawBelt(ctx, { x, y, ...size, rot: this.rotation }, Level.theme, 0);   // full length, not the card icon
      else if (this.pick === "plank" || this.pick === "bigblock") Level.drawPlank(ctx, { x, y, ...size }, Level.theme);   // full size, not the card icon
      else if (this.pick === "longspike" || this.pick === "spike" || this.pick === "decoy") Level.drawSpikesRotated(ctx, { x, y, ...size, rot: this.rotation }, Level.theme);
      else {
        // Other icons turn with the rotation too (a mover's chevrons show which way it will slide).
        ctx.save();
        ctx.translate(x + TILE / 2, y + TILE / 2); ctx.rotate((this.rotation * Math.PI) / 2); ctx.translate(-TILE / 2, -TILE / 2);
        Level.drawItemIcon(ctx, this.pick);
        ctx.restore();
      }
    }
    const ghostW = this.itemSize().w, ghostH = this.itemSize().h;
    ctx.globalAlpha = 1;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = problem ? "#ff5a3c" : "#5cf05a";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, ghostW + 4, ghostH + 4);
    ctx.restore();
    // Just to the right of the ghost (or to the left if it is near the right edge).
    const nearRightEdge = x > Level.w - 6 * TILE;
    confirm.style.left = nearRightEdge ? "" : `${((x + ghostW + 6) / Level.w) * 100}%`;
    confirm.style.right = nearRightEdge ? `${((Level.w - x + 6) / Level.w) * 100}%` : "";
    confirm.style.top = `${((y + ghostH / 2) / Level.h) * 100}%`;
  },

  // --- Final Battle weapons ---
  renderWeaponPick() {
    const show = this.phase === "results" && this.weaponOffer.length > 0;
    weaponPick.classList.toggle("hidden", !show);
    if (!show) return;
    weaponCards.replaceChildren(...this.weaponOffer.map((weapon) => {
      const info = WEAPON_INFO[weapon];
      const card = document.createElement("button");
      card.type = "button";
      card.className = "weapon-card" + (this.myWeapon === weapon ? " mine" : "");
      card.dataset.weapon = weapon;
      const icon = document.createElement("span"); icon.className = "icon"; icon.textContent = info.icon;
      const name = document.createElement("span"); name.className = "name"; name.textContent = info.name;
      const desc = document.createElement("span"); desc.className = "desc"; desc.textContent = info.desc;
      card.append(icon, name, desc);
      card.addEventListener("click", () => Network.send({ type: "pick_weapon", weapon }));
      return card;
    }));
  },

  // The runner pressed the weapon button for a weapon the server has to handle.
  useWeapon() {
    if (Player.weapon === "bomb") {
      // The tile you are standing in (not the ground under you), so the next runner hits it.
      const x = Math.round((Player.x + Player.w / 2 - TILE / 2) / TILE) * TILE;
      const y = Math.round((Player.y + Player.h) / TILE) * TILE - TILE;
      Network.send({ type: "weapon_use", x, y });
    } else {
      Network.send({ type: "weapon_use" });
    }
    Player.weaponUsed = true;
  },


  // --- player ID, invites, room list ---
  showInvite() {
    document.getElementById("invite-status").textContent = this.inRoom ? "" : "Create or join a room first, then invite.";
    document.getElementById("invite-id").value = "";
    document.getElementById("invite-panel").classList.remove("hidden");
    document.getElementById("invite-id").focus();
  },
  hideInvite() { document.getElementById("invite-panel").classList.add("hidden"); },
  sendInvite() {
    const id = document.getElementById("invite-id").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(id)) { document.getElementById("invite-status").textContent = "An ID is 6 letters or digits."; return; }
    Network.send({ type: "invite", toUserId: id });
  },
  showInviteToast(message) {
    this._invite = message;
    document.getElementById("invite-text").textContent = `${message.from} invited you to room ${message.code}`;
    document.getElementById("invite-toast").classList.remove("hidden");
    Sfx.pickup();
    clearTimeout(this._inviteTimer);
    this._inviteTimer = setTimeout(() => this.hideInviteToast(), 25000);
  },
  hideInviteToast() { document.getElementById("invite-toast").classList.add("hidden"); },
  acceptInvite() {
    if (!this._invite) return;
    const code = this._invite.code;
    this.hideInviteToast();
    if (this.inRoom) { Network.leave(); this.leaveOnline(); }
    const name = chosenName();
    this.startOnline();
    Network.connect(name, code);
  },

  // Room list: opened by Join Room, refreshed every few seconds while open.
  showRoomList() {
    document.getElementById("join-code").value = roomCodeInput.value.trim().toUpperCase();
    document.getElementById("room-list").classList.remove("hidden");
    this.refreshRooms();
    clearInterval(this._roomsTimer);
    this._roomsTimer = setInterval(() => this.refreshRooms(), 3000);
  },
  hideRoomList() {
    document.getElementById("room-list").classList.add("hidden");
    clearInterval(this._roomsTimer);
  },
  refreshRooms() { Network.ensure().then(() => Network.send({ type: "list_rooms" })).catch(() => {}); },
  renderRooms(rooms) {
    const list = document.getElementById("rooms");
    const phaseLabel = { lobby: "In the lobby", vote: "Voting on a course", build: "Building", run: "Running", results: "Between rounds", winner: "Match over" };
    list.replaceChildren(...rooms.map((room) => {
      const row = document.createElement("div");
      row.className = "room-row";
      const info = document.createElement("div");
      const name = document.createElement("div"); name.className = "room-name"; name.textContent = `${room.host}'s room  •  ${room.code}`;
      const meta = document.createElement("div"); meta.className = "room-meta"; meta.textContent = `${room.players}/${room.max} players  •  ${phaseLabel[room.phase] || room.phase}  •  ${room.level}`;
      info.append(name, meta);
      const join = document.createElement("button"); join.type = "button"; join.textContent = "Join";
      join.addEventListener("click", () => this.joinCode(room.code));
      row.append(info, join);
      return row;
    }));
    document.getElementById("room-list-note").textContent = rooms.length ? "" : "No open rooms right now. Create one, or type a friend's code above.";
  },
  joinCode(code) {
    code = String(code || "").trim().toUpperCase();
    if (!code) { document.getElementById("room-list-note").textContent = "Type a room code first."; return; }
    this.hideRoomList();
    const name = chosenName();
    this.startOnline();
    Network.connect(name, code);
  },

  // --- settings and chat ---
  // The chat filter is a per-player choice, remembered in this browser.
  chatFilterOn: true,
  cameraZoomOn: true,   // the run camera frames the runners (turn off for the plain whole-course view)
  watching: null,   // the runner a spectator is following (null: the whole group)
  loadPreferences() {
    try {
      this.chatFilterOn = localStorage.getItem("trapocalypse.chatFilter") !== "off";
      this.cameraZoomOn = localStorage.getItem("trapocalypse.cameraZoom") !== "off";
      Sfx.muted = localStorage.getItem("trapocalypse.sounds") === "off";
    } catch (error) { /* private mode etc. */ }
    chatFilterToggle.checked = this.chatFilterOn;
    cameraZoomToggle.checked = this.cameraZoomOn;
    soundsToggle.checked = !Sfx.muted;
  },
  setChatFilter(on) {
    this.chatFilterOn = on;
    try { localStorage.setItem("trapocalypse.chatFilter", on ? "on" : "off"); } catch (error) { /* ignore */ }
  },
  setCameraZoom(on) {
    this.cameraZoomOn = on;
    try { localStorage.setItem("trapocalypse.cameraZoom", on ? "on" : "off"); } catch (error) { /* ignore */ }
  },
  setSounds(on) {
    Sfx.muted = !on;
    Music.refresh();
    try { localStorage.setItem("trapocalypse.sounds", on ? "on" : "off"); } catch (error) { /* ignore */ }
    if (on) Sfx.pickup();   // a little confirmation blip
  },
  showSettings() {
    const hostInMatch = this.inRoom && Network.id === this.hostId && this.phase !== "lobby";
    settingsBackToLobby.classList.toggle("hidden", !hostInMatch);
    // The Kick/Ban row lives in the lobby panel; during a match it moves in here so the host
    // can still deal with a troll. renderRoom() puts it back when the lobby returns.
    if (hostInMatch) settingsBackToLobby.before(document.getElementById("host-tools"));
    // Test Match: a course dropdown, so the host can try any course without waiting.
    const courseRow = document.getElementById("test-course-row"), courseSelect = document.getElementById("test-course");
    courseRow.classList.toggle("hidden", !(hostInMatch && this.testMatch));
    if (hostInMatch && this.testMatch) {
      courseSelect.replaceChildren(...(Level.list || LEVELS).map((level, index) => { const option = document.createElement("option"); option.value = index; option.textContent = level.ee ? `${level.name} (EE)` : level.name; return option; }));
      courseSelect.value = String(this.levelIndex);
    }
    settingsNote.textContent = hostInMatch ? "Ends the match for everyone and clears the scores." : this.inRoom ? "Only the host can end a match early." : "";
    settingsPanel.classList.remove("hidden");
  },
  hideSettings() {
    settingsPanel.classList.add("hidden");
  },

  muted: new Set(),   // player ids whose chat I have hidden with /mute (my screen only)
  unread: 0,          // messages that arrived while the chat was shut
  // The little red circle on the Chat button. Past nine it just says "9+".
  renderUnread() {
    const badge = document.getElementById("chat-unread");
    badge.textContent = this.unread > 9 ? "9+" : String(this.unread);
    badge.classList.toggle("hidden", this.unread === 0);
  },
  addChatLine(message) {
    if (message.playerId && this.muted.has(message.playerId)) return;
    // Someone spoke while your chat was shut: count it on the button so you know to look.
    if (chatBox.classList.contains("minimized") && message.playerId && message.playerId !== Network.id) {
      this.unread += 1;
      this.renderUnread();
    }
    const line = document.createElement("div");
    line.className = "chat-line";
    const name = document.createElement("span");
    name.className = "chat-name";
    name.style.color = message.color !== null && message.color !== undefined ? PALETTE[message.color] : "#e8e8ff";
    name.textContent = `${message.name}: `;
    const text = document.createTextNode(this.chatFilterOn ? ChatFilter.censor(message.text) : message.text);
    line.append(name, text);
    chatLog.appendChild(line);
    while (chatLog.children.length > 60) chatLog.removeChild(chatLog.firstChild);
    chatLog.scrollTop = chatLog.scrollHeight;
    this.updateChatScroll();
  },

  // The log is click-through so you can place traps behind it, which means its own
  // scrollbar cannot be grabbed. This strip beside it can: drag the thumb, or wheel
  // over the log, to scroll old messages.
  updateChatScroll() {
    const strip = document.getElementById("chat-scroll"), thumb = document.getElementById("chat-thumb");
    const overflow = chatLog.scrollHeight - chatLog.clientHeight;
    strip.classList.toggle("hidden", overflow <= 2);
    if (overflow <= 2) return;
    const track = strip.clientHeight;
    const size = Math.max(14, (chatLog.clientHeight / chatLog.scrollHeight) * track);
    const top = (chatLog.scrollTop / overflow) * (track - size);
    thumb.style.height = `${size}px`;
    thumb.style.top = `${top}px`;
  },

  // Sounds for the results screen, timed to the growing bars: a chime when your
  // points land, a fanfare if you were Trailblazer, and an arpeggio plus a message
  // each time you pass another 10 points. Others' points get a soft blip.
  MILESTONE_STEP: 10,
  playRoundSounds(message) {
    const gains = message.gains || {};
    const mine = gains[Network.id] || [];
    const before = this.players.find((player) => player.id === Network.id);
    const after = message.players.find((player) => player.id === Network.id);
    const othersScored = Object.keys(gains).some((id) => id !== Network.id);
    if (mine.length) setTimeout(() => Sfx.score(), 700);            // first bar stage starts at 0.7 s
    else if (othersScored) setTimeout(() => Sfx.otherScore(), 700);
    // The Trailblazer fanfare now plays when its burst appears (see update()).
    if (before && after) {
      const step = this.MILESTONE_STEP;
      const crossed = Math.floor(after.score / step) - Math.floor(before.score / step);
      if (crossed > 0) {
        const milestone = Math.floor(after.score / step) * step;
        setTimeout(() => { Sfx.milestone(); this.say(`Milestone! ${milestone} points!`, 3); }, 700 + mine.length * 1000);
      }
    }
  },

  sendChat() {
    const text = chatInput.value.trim();
    chatInput.value = "";
    chatInput.blur();   // hand the keyboard back to the runner
    if (!text) return;
    if (text.startsWith("/")) { this.runCommand(text.slice(1)); return; }
    Network.send({ type: "chat", text });
  },

  // Slash commands typed in the chat. /help, /mute and /unmute are for everyone; the rest are the host's.
  COMMANDS: [
    ["/mute NAME", "hide that player's chat on your screen (anyone can)"],
    ["/unmute NAME", "show their chat again"],
    ["/w NAME message", "whisper: only that player sees it (anyone can; /whisper works too)"],
    ["/kick NAME", "throw a player out (they can rejoin)"],
    ["/ban NAME [5|30|120|1440|forever]", "throw a player out and keep them out (minutes; default 30)"],
    ["/changemap NAME", "in a Test Match: jump to that course now; otherwise: it becomes the next course"],
    ["/item NAME [PLAYER]", "in a Test Match: take that item yourself, or name another player to hand it to them"],
    ["/event NAME", "in a Test Match: every run from the next round gets that twist (/event off goes back to random)"],
    ["/lobby", "end the match and bring everyone back to the lobby"],
    ["/start", "start the match (or a solo Test Match)"],
    ["/maxplayers N", "set the room size (2-30, lobby only)"],
    ["/help", "this list"],
  ],

  chatNote(text) { this.addChatLine({ name: "Game", color: null, text }); if (chatBox.classList.contains("hidden")) this.say(text, 3); },
  // A whisper arrives (or is echoed back to the sender): shown in the chat as "Sam whispers" or "To Sam".
  addWhisper(message) {
    const mine = message.fromId === Network.id;
    const other = mine ? { name: message.toName, color: message.toColor } : { name: message.fromName, color: message.fromColor };
    this.addChatLine({ playerId: message.fromId, name: mine ? `To ${other.name}` : `${other.name} whispers`, color: other.color, text: message.text });
    if (!mine && !this.muted.has(message.fromId)) {
      Sfx.tone(988, 0, 0.06, "sine", 0.08);
      if (chatBox.classList.contains("hidden")) this.say(`${other.name} whispers: ${this.chatFilterOn ? ChatFilter.censor(message.text) : message.text}`, 4);
    }
  },

  runCommand(line) {
    const [word, ...rest] = line.trim().split(/\s+/);
    const command = (word || "").toLowerCase(), arg = rest.join(" ").trim();
    if (command === "help" || command === "") { for (const [usage, what] of this.COMMANDS) this.chatNote(`${usage}  —  ${what}`); return; }
    // A name typed after a command always means somebody else. Two players sharing a name are
    // told apart by their number, so "/kick Sam" from Sam means Sam (2), never Sam themselves.
    const findPlayer = (name) => {
      const others = this.players.filter((player) => player.id !== Network.id), low = name.toLowerCase();
      return others.find((player) => player.name.toLowerCase() === low) || others.find((player) => player.name.toLowerCase().startsWith(low));
    };
    const isMyName = (name) => { const me = this.players.find((player) => player.id === Network.id); return Boolean(me && me.name.toLowerCase().startsWith(name.toLowerCase())); };
    const noPlayer = (name, hint) => this.chatNote(isMyName(name) ? `"${name}" is you, and a name here always means somebody else. ${hint}` : `No player called "${name}" here.`);
    if (command === "mute" || command === "unmute") {
      if (!arg) { this.chatNote(`Who? Try /${command} NAME.`); return; }
      const target = findPlayer(arg);
      if (!target) { noPlayer(arg, "You cannot mute yourself."); return; }
      if (command === "mute") { this.muted.add(target.id); this.chatNote(`${target.name} is muted for you. /unmute ${target.name} to undo.`); }
      else { this.muted.delete(target.id); this.chatNote(`${target.name} is unmuted.`); }
      return;
    }

        // "/w Sam hello there" (or /whisper): a private message only that player sees. Names can have spaces, so the
    // longest player name the line starts with wins; failing that, the first word can be the start of a name, like /mute.
    if (command === "w" || command === "whisper") {
      if (!arg) { this.chatNote("Whisper to who? Try /w NAME message."); return; }
      const low = arg.toLowerCase(), others = this.players.filter((player) => player.id !== Network.id);
      let target = others.filter((player) => low === player.name.toLowerCase() || low.startsWith(player.name.toLowerCase() + " "))
        .sort((a, b) => b.name.length - a.name.length)[0] || null;
      let text = target ? arg.slice(target.name.length).trim() : "";
      if (!target) { target = findPlayer(rest[0] || ""); text = rest.slice(1).join(" ").trim(); }
      if (!target) { noPlayer(rest[0] || arg, "You cannot whisper to yourself."); return; }
      if (!text) { this.chatNote(`What should I whisper to ${target.name}? Try /w ${target.name} message.`); return; }
      Network.send({ type: "whisper", to: target.id, text });
      return;
    }

    if (Network.id !== this.hostId) { this.chatNote("Only the host can use / commands."); return; }
    const findCourse = (name) => {
      const list = Level.list || LEVELS, low = name.toLowerCase();
      let index = list.findIndex((level) => level.name.toLowerCase() === low);
      if (index < 0) index = list.findIndex((level) => level.name.toLowerCase().startsWith(low));
      return index;
    };
    if (command === "kick" || command === "ban") {
      const parts = arg.split(/\s+/), lengths = ["5", "30", "120", "1440", "forever"];
      const minutes = command === "ban" && lengths.includes(parts[parts.length - 1].toLowerCase()) ? parts.pop().toLowerCase() : "30";
      const target = findPlayer(parts.join(" "));
      if (!parts.join("")) { this.chatNote(`Who? Try /${command} NAME.`); return; }
      if (!target) { noPlayer(parts.join(" "), "You cannot use this one on yourself."); return; }
      Network.send(command === "kick" ? { type: "kick", playerId: target.id } : { type: "ban", playerId: target.id, minutes });
      return;
    }
    // "/item long spikes" or "/item long spikes Ben": the item name may be several words, so the
    // longest run of words that names an item wins, and whatever is left over is the player.
    if (command === "item") {
      if (!this.testMatch) { this.chatNote("/item only works in a Test Match."); return; }
      const words = arg.split(/\s+/).filter(Boolean);
      if (!words.length) { this.chatNote("Which item? Try /item spikes, or /item spikes NAME to hand it to someone."); return; }
      const kinds = Object.keys(TRAP_NAMES);
      const plain = (text) => text.toLowerCase().replace(/[^a-z]/g, "").replace(/s$/, "");
      let kind = null, rest = "";
      for (let take = words.length; take > 0 && !kind; take--) {
        const phrase = plain(words.slice(0, take).join(""));
        kind = kinds.find((k) => plain(k) === phrase || plain(TRAP_NAMES[k]) === phrase);
        if (kind) rest = words.slice(take).join(" ");
      }
      if (!kind) { this.chatNote(`No item called "${arg}". Items: ${kinds.map((k) => TRAP_NAMES[k]).join(", ")}.`); return; }
      let targetId = null;
      if (rest) {
        const target = findPlayer(rest);
        if (!target) { noPlayer(rest, `Leave the name off to take it yourself: /item ${TRAP_NAMES[kind] || kind}.`); return; }
        targetId = target.id;
      }
      Network.send({ type: "give_item", item: kind, playerId: targetId });
      return;
    }
        // "/event snowfall" (Test Match only): every run from the next round gets that twist. "/event off" goes back to random.
    if (command === "event") {
      if (!this.testMatch) { this.chatNote("/event only works in a Test Match."); return; }
      const names = Object.keys(EVENT_INFO), want = arg.toLowerCase().replace(/[^a-z]/g, "");
      if (!want) { this.chatNote(`Which event? Try /event NAME, or /event off. Events: ${names.join(", ")}.`); return; }
      if (want === "off" || want === "none" || want === "random") { Network.send({ type: "set_event", event: null }); this.chatNote("Events are random again."); return; }
      const name = names.find((n) => n === want);
      if (!name) { this.chatNote(`No event called "${arg}". Events: ${names.join(", ")}, or off.`); return; }
      Network.send({ type: "set_event", event: name });
      this.chatNote(`${EVENT_INFO[name].title} will happen in every run from the next round. Type /event off to stop.`);
      return;
    }
    if (command === "changemap" || command === "map" || command === "course") {
      if (!arg) { this.chatNote("Which course? Try /changemap NAME."); return; }
      const index = findCourse(arg);
      if (index < 0) { this.chatNote(`No course called "${arg}". Courses: ${(Level.list || LEVELS).map((level) => level.name).join(", ")}.`); return; }
      if (this.testMatch && this.phase !== "lobby") Network.send({ type: "test_course", level: index });
      else Network.send({ type: "set_next_course", level: index });   // in the lobby: the first course; mid-match: the next one
      return;
    }
    if (command === "lobby") { Network.send({ type: "back_to_lobby" }); return; }
    if (command === "start") { Network.send({ type: "start_match", test: this.players.length === 1 }); return; }
    if (command === "maxplayers") {
      const n = Number(arg);
      if (!Number.isInteger(n) || n < 2 || n > 30) { this.chatNote("Room size must be a whole number from 2 to 30."); return; }
      document.getElementById("set-max-players").value = String(n); sendSettings();
      return;
    }
    this.chatNote(`Unknown command "/${command}". Type /help for the list.`);
  },

  // --- course vote ---
  buildMapButtons() {
    mapButtons.replaceChildren();
    (Level.list || LEVELS).forEach((level, index) => {
      const theme = typeof level.theme === "string" ? THEMES[level.theme] || THEMES.neon : level.theme;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-btn";
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.style.background = theme.bg;
      chip.style.borderBottomColor = theme.solidTop;
      const count = document.createElement("span");
      count.className = "count";
      button.append(chip, level.name, count);
      if (level.ee) {   // event-exclusive: never in a vote, but labelled where it does show
        button.classList.add("event");
        const badge = document.createElement("span"); badge.className = "badge ee"; badge.textContent = "EE"; badge.title = "Event exclusive";
        button.append(badge);
      }
      if (level.hard) {   // a harder course: red, with an H badge
        button.classList.add("hard");
        const badge = document.createElement("span"); badge.className = "badge hard"; badge.textContent = "H"; badge.title = "Harder course";
        button.append(badge);
      }
      if (index >= LEVELS.length) {   // a custom course: purple, with a C badge
        button.classList.add("custom");
        const badge = document.createElement("span"); badge.className = "badge"; badge.textContent = "C"; badge.title = "Custom course";
        button.append(badge);
      }
      button.addEventListener("click", () => Network.send({ type: "vote_map", level: index }));
      mapButtons.appendChild(button);
    });
  },

  // The vote floats over the course: for 10 seconds after the host presses Start,
  // and on the results screen whenever a new course is coming.
  renderVote() {
    const voting = this.phase === "vote";
    const onResults = this.phase === "results" && this.voteOpen;
    mapVote.classList.toggle("hidden", !(voting || onResults));
    mapVote.classList.add("floating");
    if (mapVote.parentElement !== gameWrap) gameWrap.appendChild(mapVote);
    document.getElementById("map-vote-title").textContent = voting ? "Vote for the first course" : "Vote for the next course";
    const counts = new Array((Level.list || LEVELS).length).fill(0);
    for (const level of Object.values(this.votes)) if (counts[level] !== undefined) counts[level] += 1;
    [...mapButtons.children].forEach((button, index) => {
      button.querySelector(".count").textContent = counts[index] ? `×${counts[index]}` : "";
      button.classList.toggle("mine", this.votes[Network.id] === index);
      button.classList.toggle("hidden", Array.isArray(this.voteOptions) && !this.voteOptions.includes(index));   // only the offered three
    });
  },

  // --- character models ---
  // A row of little previews in the lobby, drawn in your color. Click one to become it.
  renderAvatars() {
    const row = document.getElementById("avatar-picker");
    if (!row) return;
    const color = this.myColor === null ? "#c0c0d8" : PALETTE[this.myColor];
    const me = this.players.find((player) => player.id === Network.id);
    const unlocked = AVATARS.filter((avatar) => !SECRET_AVATARS[avatar] || SECRET_AVATARS[avatar](me && me.name));
    row.replaceChildren(...unlocked.map((avatar) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "avatar-btn" + (Player.avatar === avatar ? " mine" : "");
      button.dataset.avatar = avatar;
      button.title = avatar;
      const preview = document.createElement("canvas");
      preview.width = 34; preview.height = 34;
      drawAvatar(preview.getContext("2d"), 6, 4, Player.w, Player.h, color, 1, avatar);
      button.appendChild(preview);
      button.addEventListener("click", () => Network.send({ type: "choose_avatar", avatar }));
      return button;
    }));
  },

  refreshSwatches() {
    const taken = new Set(this.players.filter((player) => player.id !== Network.id && player.color !== null).map((player) => player.color));
    [...swatchGrid.children].forEach((button, index) => {
      button.disabled = taken.has(index);
      button.classList.toggle("mine", this.myColor === index);
    });
  },

  // In the lobby the picker sits inside the lobby box and stays open, so you can change
  // your mind. Anywhere else (joining mid-match) it is the overlay, shown until you pick.
  showColorPicker() {
    this.refreshSwatches();
    colorPicker.classList.remove("hidden");
    if (this.phase !== "lobby") buildHud.classList.add("hidden");
  },

  hideColorPicker() {
    if (this.phase === "lobby") return;   // stays open in the lobby
    colorPicker.classList.add("hidden");
    if (this.phase === "build") buildHud.classList.remove("hidden");
  },

  placeColorPicker() {
    const lobbyColor = document.getElementById("lobby-color");
    if (this.phase === "lobby") { if (colorPicker.parentElement !== lobbyColor) lobbyColor.appendChild(colorPicker); }
    else if (colorPicker.parentElement !== gameWrap) gameWrap.appendChild(colorPicker);
  },

  colorOf(playerId) {
    const player = this.players.find((item) => item.id === playerId);
    return player && player.color !== null ? PALETTE[player.color] : "#4df0ff";
  },

  nameOf(playerId) {
    const player = this.players.find((item) => item.id === playerId);
    return player ? player.name : "Someone";
  },

  // The server sends the whole room whenever something big changes:
  // someone joins or leaves, or a new round begins.
  applyRoomState(message) {
    // The room's course list: built-ins plus whatever custom courses the host added.
    this.mapRequests = message.mapRequests || [];   // maps players have asked the host to add
    const custom = message.customLevels || [];
    if (JSON.stringify(custom) !== JSON.stringify(this.customLevels || [])) {
      this.customLevels = custom;
      Level.list = LEVELS.concat(custom);
      this.buildMapButtons();
    }
    this.phase = message.phase;
    this._buildEndsAt = message.buildSecondsLeft != null ? performance.now() + message.buildSecondsLeft * 1000 : 0;
    this.buildStage = message.buildStage || null;   // "pick" while choosing an item, "place" while putting it down
    this.round = message.round;
    this.roundsPerLevel = message.roundsPerLevel;
    this.trapsPerRound = message.trapsPerRound;
    this.maxPlayers = message.maxPlayers || this.maxPlayers;
    this.settings = message.settings || this.settings;
    this.hostId = message.hostId || null;
    this.winnerIds = message.winnerIds || [];
    this.finalBattleIds = message.finalBattleIds || [];
    this.votes = message.votes || {};
    this.voteOpen = Boolean(message.voteOpen);
    this.voteOptions = message.voteOptions || null;
    this.courseEvent = message.courseEvent || null;
    this.courseRound = message.courseRound || 1; this.courseRounds = message.courseRounds === undefined ? this.roundsPerLevel : message.courseRounds;   // null: this course stays all match
    this.testMatch = Boolean(message.testMatch);
    this.levelIndex = message.levelIndex;
    this.players = message.players;
    Level.load(message.levelIndex);
    for (const trap of message.traps) Level.hazards.push(trap);
    this.remotePlayers = {};
    for (const player of message.players) {
      if (player.id !== Network.id) {
        this.remotePlayers[player.id] = { name: player.name, x: Level.start.x, y: Level.start.y, alive: true, finished: false };
      }
    }
    const me = message.players.find((player) => player.id === Network.id);
    this.placements[0] = me ? me.trapCount : 0;
    this.myColor = me ? me.color : null;
    Player.color = this.myColor === null ? "#ff3c78" : PALETTE[this.myColor];
    Player.avatar = me && me.avatar ? me.avatar : "cube";
    // First time in this room: ask for the shape you used last time.
    const wanted = savedAvatar();
    const allowed = !SECRET_AVATARS[wanted] || SECRET_AVATARS[wanted](me && me.name);
    if (!this.inRoom && me && this.phase === "lobby" && wanted !== me.avatar && allowed) Network.send({ type: "choose_avatar", avatar: wanted });
    this.renderAvatars();
    roomCodeInput.value = message.code;
    this.inRoom = true;
    if (this.phase === "lobby") this._chartX = {};   // a fresh match gets a fresh chart
    this.showScores();
    this.renderRoom();
    this.offer = message.offer || [];
    this.picks = {};
    for (const player of message.players) if (player.pick) this.picks[player.id] = player.pickSlot;
    this.pick = me ? me.pick || null : null;
    this.pencil = me ? me.pencil || 0 : 0;
    this.pending = null;
    this.renderItems();
    startRunButton.classList.add("hidden");
    // In the lobby the picker is always open. Elsewhere it only shows until you have a color.
    this.placeColorPicker();
    if (this.phase === "lobby" || this.myColor === null) this.showColorPicker();
    else if (this.phase === "build") this.hideColorPicker();
    else { colorPicker.classList.add("hidden"); buildHud.classList.add("hidden"); }
  },

  showScores() {
    const scores = this.players.map((player) => `${player.name} ${player.score}`).join("  |  ");
    onlineStatus.textContent = `Room ${roomCodeInput.value}  •  ${this.players.length}/${this.maxPlayers} runners  •  ${scores}`;
  },

  onNetworkMessage(message) {
    if (message.type === "error") {
      onlineStatus.textContent = message.message;
      this.say(message.message, 3);
      if (!document.getElementById("invite-panel").classList.contains("hidden")) document.getElementById("invite-status").textContent = message.message;
      // A fatal error means we are not in any room: go back to the start page, keeping the reason on screen.
      if (message.fatal && this.mode === "online") this.leaveOnline(message.message);
      return;
    }
    if (message.type === "joined") return;
    if (message.type === "hello_ok") { document.getElementById("user-id").textContent = message.userId; document.getElementById("settings-user-id").textContent = message.userId; return; }
    if (message.type === "offline") { if (this.mode === "solo") onlineStatus.textContent = "Not connected to the server. Retrying…"; return; }
    if (message.type === "rooms") { this.renderRooms(message.rooms); return; }
    if (message.type === "invited") { this.showInviteToast(message); return; }
    if (message.type === "notice") { this.say(message.message, 3); document.getElementById("invite-status").textContent = message.message; return; }
    if (message.type === "room_state") {
      this.applyRoomState(message);
      // A room update arrives whenever anyone joins or leaves, even mid-run.
      // Only reset the runner if we are building, or if the server says we are
      // sitting this round out. Anyone already running, dead, or finished keeps
      // exactly where they were.
      const me = this.players.find((player) => player.id === Network.id);
      if (this.phase === "lobby") Player.spawn();
      else if (me && me.status === "out") {
        Player.spawn(); Player.alive = false;
        this.say(this.phase === "winner" ? "Match over. Pick a color and wait for the lobby." : "Watching this round. Pick a color and you are in on the next one.", 3);
      }
      else if (this.phase === "build") { Player.spawn(); this.say("Pick a color, then place your trap.", 3); }
    }
    if (message.type === "round_start") {
      this.event = null; this._eventBanner = 0; this._goTimer = 0; this._countdownEnds = 0;
      this.applyRoomState(message);
      Player.spawn();
      this._bannerTimer = 0; this._bursts = [];
      this.say(`Round ${this.round} on ${Level.name}. Place your trap.`, 3);
    }
    if (message.type === "vote_start") {
      this.applyRoomState(message);
      Player.spawn();
      this._voteEndsAt = performance.now() + message.seconds * 1000;
      this.say("Vote for the course!", 3);
    }
    if (message.type === "color") {
      const who = this.players.find((player) => player.id === message.playerId);
      if (who) who.color = message.color;
      if (message.playerId === Network.id) {
        this.myColor = message.color;
        Player.color = PALETTE[message.color];
        this.renderAvatars();   // the shape previews (and the mouse's eyes) take the new color
        Sfx.paint();   // splosh: the bucket tips over
        this.hideColorPicker();
        this.say(this.phase === "lobby" ? "Color picked. You can still change it before the start." : "Now tap the level to place your trap.", 3);
      }
      this.refreshSwatches();
      this.renderRoom();
    }
    if (message.type === "color_rejected") { this.say(message.message, 1.5); this.refreshSwatches(); }
    if (message.type === "avatar") {
      const who = this.players.find((player) => player.id === message.playerId);
      if (who) who.avatar = message.avatar;
      if (message.playerId === Network.id) {
        Player.avatar = message.avatar;
        this.say(`You're a ${message.avatar} now.`, 2);
        try { localStorage.setItem("trapocalypse.avatar", message.avatar); } catch (error) { /* ignore */ }
      }
      this.renderAvatars();
    }
    if (message.type === "picked_up") {
      const orb = Level.hazards.find((hazard) => PICKUPS.includes(hazard.kind) && hazard.x === message.x && hazard.y === message.y);
      if (orb) orb.taken = true;
      const kind = message.kind || "portal";
      if (message.by === Network.id) {
        this.pickups += 1;
        // Two of the same means two goes with it: throws, lives, shield hits and jumps add up.
        // The bat, feather and shoes have no uses to count; they simply last the whole run.
        if (kind === "heart") { this.revive += 1; this.say(this.revive > 1 ? `Another Revive Heart! ${this.revive} lives in hand.` : "Revive Heart! If you die this run, you get one more go from the start.", 4); }
        else if (kind === "bat") { this.bat = true; this.say("Baseball Bat! Press X / Shift (or USE) to knock thrown balls away.", 4); }
        else if (kind === "buckler") { this.buckler += BUCKLER_HEALTH; this.say(`Shield! It soaks ${this.buckler} hits this run: spikes, or balls thrown at you.`, 4); }
        else if (kind === "boots") { this.boots += 1; this.say(this.boots > 1 ? `Another pair of Rocket Boots! ${this.boots} jumps in mid-air per landing.` : "Rocket Boots! Jump again in mid-air, once per landing.", 4); }
        else if (kind === "feather") { this.feather = true; this.say("Feather! You float: slower falls and longer jumps this run.", 4); }
        else if (kind === "speedshoes") { this.speedshoes = true; this.say("Speed Shoes! You run 35% faster this run.", 4); }
        else { this.portal += 1; this.say(this.portal > 1 ? `Another Teleport Ball! ${this.portal} throws in hand.` : "Teleport Ball! Hold X / Shift (or USE) to aim and charge, let go to throw. You appear where it lands.", 4); }
      } else this.say(`${this.nameOf(message.by)} grabbed the ${TRAP_NAMES[kind] || kind}!`, 2);
      Sfx.pickup();
    }
    if (message.type === "carry_taken") {
      const who = this.players.find((player) => player.id === message.playerId);
      if (who) who.trapCount = this.trapsPerRound;
      if (message.playerId === Network.id) {
        this.placements[0] = this.trapsPerRound; this.pending = null;
        if (message.item === "bat") { this.bat = true; this.say("Baseball Bat! Press X / Shift (or USE) during the run to knock thrown balls away.", 4); }
        if (message.item === "buckler") { this.buckler = BUCKLER_HEALTH; this.say("Shield! It soaks two hits this run: spikes, or balls thrown at you.", 4); }
        Sfx.pickup();
      }
      this.renderItems();
    }
    if (message.type === "portal_ball") {
      this._balls.push({ x: message.x, y: message.y, vx: message.vx, vy: message.vy, by: message.by, color: this.colorOf(message.by), trail: [] });
      // The thrower already counted this throw when they let go, so only the sound is left to do.
      Sfx.dash();
    }
    // Someone else batted or shielded a ball: send it the same way on this screen too.
    if (message.type === "ball_hit" && message.by !== Network.id) {
      const ball = this._balls.find((item) => item.by === message.ballBy);
      if (ball) {
        ball.x = message.x; ball.y = message.y; ball.vx = message.vx; ball.vy = message.vy;
        ball.age = 0; ball.trail = [];
        Sfx.bump();
        if (message.ballBy === Network.id) this.say(`${this.nameOf(message.by)} knocked your ball away!`, 2);
      }
    }
    if (message.type === "pencil_taken") {
      const who = this.players.find((player) => player.id === message.playerId);
      if (who) who.trapCount = this.trapsPerRound;
      if (message.playerId === Network.id) {
        this.pencil = message.charges; this.pending = null;
        Sfx.pickup();
        this.say(`Pencil! Once everyone has picked, hold the mouse (or a finger) on the course to sketch blocks. ${message.charges} strokes before the run.`, 4);
      }
      this.renderItems();
    }
    if (message.type === "drawn") {
      for (const block of message.blocks) Level.drawn.push({ ...block, until: Infinity, color: this.colorOf(message.by) });   // gone when the round ends
      if (message.by === Network.id) { this.pencil = message.left; this._stroke = null; if (message.used) this.placements[0] = this.trapsPerRound; }
      if (message.used) { const who = this.players.find((player) => player.id === message.by); if (who) who.trapCount = this.trapsPerRound; }
      Sfx.pickup();
    }
    if (message.type === "trap_placed") {
      if (!Level.hazards.some((hazard) => hazard.x === message.trap.x && hazard.y === message.trap.y)) Level.hazards.push(message.trap);
      if (message.bomb) {
        // A Trap Bomb during a Final Battle. The dropper gets a moment to step off it.
        Sfx.crumble();
        if (message.playerId === Network.id) { Player._immune = 0.8; this.say("Trap Bomb dropped! Move!", 2); }
        else this.say(`${this.nameOf(message.playerId)} dropped a Trap Bomb!`, 2);
      }
      else if (message.playerId === Network.id) { this.placements[0] += 1; this.pending = null; Sfx.pickup(); this.renderItems(); }
      const who = this.players.find((player) => player.id === message.playerId);
      if (who) who.trapCount += 1;
    }
    if (message.type === "trap_rejected") this.say(message.message, 1.5);
    if (message.type === "trap_erased") {
      // The trap crumbles: a big puff of dust in its color, then it is gone.
      const index = Level.hazards.findIndex((hazard) => hazard.x === message.trap.x && hazard.y === message.trap.y);
      if (index >= 0) Level.hazards.splice(index, 1);
      Dust.spawn(message.trap.x + TILE / 2, message.trap.y + TILE, 22, TILE);
      Sfx.crumble();
      this.players = message.players;
      const owner = this.nameOf(message.trap.owner);
      if (message.by === Network.id) { this.placements[0] += 1; this.pending = null; this.say(`You erased ${owner}'s trap! That was your item this round.`, 2.5); }
      else if (message.trap.owner === Network.id) this.say(`${this.nameOf(message.by)} erased your trap!`, 2);
      else this.say(`${this.nameOf(message.by)} erased ${owner}'s trap.`, 1.5);
      this.renderItems();
    }
    if (message.type === "countdown") {
      this._countdownEnds = performance.now() + message.seconds * 1000;
      this._lastCount = null;
    }
    if (message.type === "phase" && message.phase === "run") {
      this.phase = "run";
      this._countdownEnds = 0;
      this._goTimer = 1.0;
      this.event = message.event || null;
      this.eventSeed = message.eventSeed || 0;
      this._eventBanner = this.event ? 3.2 : 0;
      Sfx.milestone();
      if (this.event) setTimeout(() => Sfx.timeUp(), 700);
      buildHud.classList.add("hidden");
      colorPicker.classList.add("hidden");
      onlinePanel.classList.add("hidden");   // the room UI goes away once the round starts
      this.voteOpen = false;
      this.renderVote();
      Player.spawn();
      this._stroke = null; this.pencil = 0;    // the pencil is spent once the run starts; the sketches stay for this round
      this.rotation = 0;
      Level.moverEpoch = performance.now();    // everyone's platforms start the run in the same spot
      for (const item of Level.hazards) if (item.fixed) { item.taken = false; item._claimed = false; }   // course pickups come back
      Level.lavaRising = true;                 // on the Rising Lava course the flood begins now
      this.portal = 0; this._balls = []; this._charge = 0; this.pickups = 0;
      this.bat = false; this._swing = 0; this.buckler = 0; this.revive = 0; this.boots = 0; this.feather = false; this.speedshoes = false;
      for (const remote of Object.values(this.remotePlayers)) { remote.alive = true; remote.finished = false; }
      // Mirror what the server just did: everyone runs, or in a Final Battle only the tied players do.
      this.finalBattleIds = message.finalBattleIds || [];
      // The server says who is in this run: everyone, or only the tied players in a Final Battle,
      // and never someone who joined mid-match and is waiting for the next round.
      const running = (id) => (message.runningIds ? message.runningIds.includes(id) : this.finalBattleIds.length === 0 || this.finalBattleIds.includes(id));
      for (const player of this.players) player.status = running(player.id) ? "running" : "out";
      this._runTimeLimit = message.timeLimit === undefined ? null : message.timeLimit;
      this._runStartedAt = performance.now();
      this._runTimeLeft = this._runTimeLimit;
      // Weapons, only in a Final Battle.
      this.weapons = message.weapons || {};
      this.weaponOffer = [];
      this.renderWeaponPick();
      Player.setWeapon(this.weapons[Network.id] || null);
      touchUseButton.classList.toggle("hidden", !["dash", "freeze", "bomb"].includes(Player.weapon));
      if (!running(Network.id)) {
        Player.alive = false;
        this.say(this.finalBattleIds.length ? "Final Battle! Watch the tied players fight it out." : "Watching this round. You are in on the next one.", 3);
      }
      else if (this.finalBattleIds.length === 0) this.say("Run! One life. Reach the flag.", 2);
      else {
        const info = WEAPON_INFO[Player.weapon];
        this.say(info ? `FINAL BATTLE! ${info.name}: ${info.desc}.` : "FINAL BATTLE! First to the flag gets +5.", 4);
      }
    }
    if (message.type === "weapon_picked") {
      this.weapons[message.playerId] = message.weapon;
      if (message.playerId === Network.id) { this.myWeapon = message.weapon; this.renderWeaponPick(); this.say(`${WEAPON_INFO[message.weapon].name} it is!`, 2); }
    }
    if (message.type === "freeze") {
      Sfx.freeze();
      const by = this.nameOf(message.by);
      for (const id of message.ids) if (this.remotePlayers[id]) this.remotePlayers[id].frozenUntil = performance.now() + message.seconds * 1000;
      if (message.ids.includes(Network.id)) { Player.frozen = message.seconds; this.say(`Frozen by ${by}'s Freeze Ray!`, 2); }
      else if (message.by === Network.id) this.say("Freeze Ray fired!", 2);
    }
    if (message.type === "votes") {
      this.votes = message.votes;
      this.renderVote();
    }
    if (message.type === "picks") {
      this.picks = message.picks;
      const mine = message.picks[Network.id] === undefined ? null : this.offer[message.picks[Network.id]] || null;
      if (mine !== this.pick) { this.pick = mine; this.pending = null; if (mine) Sfx.pickup(); }
      this.renderItems();
    }
    if (message.type === "chat") this.addChatLine(message);
        if (message.type === "whisper") this.addWhisper(message);
    if (message.type === "match_over") {
      Sfx.victory();
      this.phase = "winner";
      this.players = message.players;
      this.winnerIds = message.winnerIds;
      this._bannerTimer = 0; this._bursts = [];
      this._runTimeLeft = null;
      this.showScores();
      this.renderRoom();
    }
    if (message.type === "time_up") {
      // The clock ran out. Everyone the server lists is out of this round.
      for (const id of message.timedOut) {
        const who = this.players.find((player) => player.id === id);
        if (who) who.status = "dead";
        if (this.remotePlayers[id]) this.remotePlayers[id].alive = false;
      }
      Sfx.timeUp();
      if (message.timedOut.includes(Network.id)) {
        this.say(Player.finished ? "Too late! Time ran out." : "Time's up!", 2);
        Player.alive = false;
        Player.finished = false;
      }
      this._runTimeLeft = null;
    }
    if (message.type === "player_update" && message.playerId !== Network.id) {
      if (!this.remotePlayers[message.playerId]) this.remotePlayers[message.playerId] = { name: "Runner" };
      const remote = this.remotePlayers[message.playerId];
      // Other runners' dust is guessed from how they moved since their last update
      // (about every 50 ms): level movement = running, falling then level = landing.
      if (remote.alive && !remote.finished && message.alive && remote.x !== undefined) {
        const dx = message.x - remote.x, dy = message.y - remote.y;
        const feetX = message.x + Player.w / 2, feetY = message.y + Player.h;
        if (remote._falling && dy === 0) Dust.landing(feetX, feetY);
        else if (dy === 0 && dx !== 0) Dust.trail(message.playerId, feetX, feetY, 0.05);
        remote._falling = dy > 0;
        // Shot upward while touching a spring: that spring just launched them. (A spring
        // throws you about 50 px per update; an ordinary jump manages about 35.)
              if (Math.abs(dy) > 28 || Math.abs(dx) > 28) {
          const box = { x: remote.x, y: remote.y + 6, w: Player.w, h: Player.h };
          const spring = Level.hazards.find((hazard) => hazard.kind === "spring" && Physics.overlaps(box, hazard));
          if (spring) {
            const [sx, sy] = Level.springDir(spring);   // thrown the way it faces, faster than any ordinary move
            if (dx * sx + dy * sy > (sx !== 0 ? 28 : 42)) spring.bouncedAt = performance.now();
          }          // closes: if (spring) {
        }            // closes: if (Math.abs(dy) > 28 ...) {
      }              // closes: if (remote.alive && ...) {  <- this one is probably missing
      Object.assign(remote, message);
    }
    if (message.type === "status") {
      const who = this.players.find((player) => player.id === message.playerId);
      if (who) who.status = message.status;
      // A death by someone's trap: the server tells us who owns it and what it paid.
      const killer = message.killedBy ? this.players.find((player) => player.id === message.killedBy) : null;
      if (killer) {
        const victim = who ? who.name : "someone";
        if (killer.id === Network.id) {
          // Kills only pay if you reach the flag too, so the wording depends on how you're doing.
          const me = this.players.find((player) => player.id === Network.id);
          const mine = me ? me.status : "";
          if (mine === "running") this.say(`Your trap got ${victim}! Finish to bank +${message.killPoints} Curiosity`, 2);
          else if (mine === "finished") this.say(`Your trap got ${victim}! +${message.killPoints} Curiosity banked`, 2);
          else this.say(`Your trap got ${victim}! No points, you didn't finish.`, 2);
        }
        else if (message.playerId === Network.id) this.say(`${killer.name}'s trap got you! Watching the others...`, 4);
        else this.say(`${killer.name}'s trap got ${victim}!`, 1.5);
        this.showScores();
      } else if (message.playerId !== Network.id && who) {
        this.say(message.status === "dead" ? `${who.name} is out!` : `${who.name} made it!`, 1.5);
      }
      // Someone else reached the flag: confetti where we last saw them.
      if (message.status === "finished" && message.playerId !== Network.id) {
        const remote = this.remotePlayers[message.playerId];
        if (remote && remote.x !== undefined) Confetti.burst(remote.x + Player.w / 2, remote.y + Player.h / 2, this.colorOf(message.playerId));
        if (remote) remote.finished = true;
      }
    }
    if (message.type === "round_over") {
      Level.lavaRising = false;
      this.courseEvent = message.courseEvent || null;
      Level.drawn = []; this._stroke = null;   // pencil sketches last exactly one round (cleared when the round ends)
      this.playRoundSounds(message);
      this.phase = "results";
      this.players = message.players;
      this._runTimeLeft = null;
      this._nextRoundIn = message.nextIn;
      this._firstFinisher = message.firstFinisher || null;
      this._firstBonus = message.firstBonus || this._firstBonus;
      this._bursts = this.buildBursts(message.gains || {});
      this._finalBattleNext = message.finalBattle || null;
      this._winnerPending = message.winnerPending || null;
      this._gains = message.gains || {};
      this._revealIn = message.revealIn || 0;   // the countdown only shows once the points have all landed
      this._resultsElapsed = 0;
      // Weapons are for the Final Battle only; hand back whatever you held and show any new offer.
      Player.setWeapon(null);
      touchUseButton.classList.add("hidden");
      this.weaponOffer = (message.weaponOffers || {})[Network.id] || [];
      this.myWeapon = null;
      this.weapons = {};
      this.votes = {};
      this.voteOpen = Boolean(message.voteOpen);
    this.voteOptions = message.voteOptions || null;
    this.courseEvent = message.courseEvent || null;
    this.courseRound = message.courseRound || 1; this.courseRounds = message.courseRounds === undefined ? this.roundsPerLevel : message.courseRounds;   // null: this course stays all match
      this.renderVote();
      this.renderWeaponPick();
      const iFinished = message.finishers.includes(Network.id);
      // Points from your trap's kills, banked because you finished.
      const myKills = message.killBonus ? message.killBonus[Network.id] : 0;
      const extra = myKills ? ` +${myKills} from your traps` : "";
      if (message.finalBattle) {
        const names = message.finalBattle.ids.map((id) => this.nameOf(id));
        this.say(message.finalBattle.again ? "Final Battle again: nobody finished!" : `FINAL BATTLE next: ${names.join(" vs ")}`, message.nextIn);
      } else if (message.winnerPending) {
        const names = message.winnerPending.map((id) => this.nameOf(id));
        this.say(`${names.join(" & ")} win${names.length === 1 ? "s" : ""} the match!`, message.nextIn);
      }
      else if (message.finishers.length === 0) this.say("Everyone's out. No points.", message.nextIn);
      else if (message.everyoneFinished) this.say("Everyone made it. No points.", message.nextIn);
      else if (iFinished) this.say(`You scored!${extra}`, message.nextIn);
      else this.say("Round over.", message.nextIn);
      this.showScores();
    }
  },

  startPartyRun() {
    this.phase = "run";
    this.runner = 0;
    buildHud.classList.add("hidden");
    Player.spawn();
    this.say("Runner 1: survive the sabotage", 3);
  },

  // Local party mode only (unreachable from the menu for now): place straight away.
  placeTrap(clientX, clientY) {
    if (this.phase !== "build" || this.mode !== "party") return;
    const { x, y } = this.tileAt(clientX, clientY);
    const trap = { x, y, w: TILE, h: TILE, kind: "spike" };
    if (x < 2 * TILE || x + TILE > LEVEL_W - TILE || Level.hazards.some((hazard) => Physics.overlaps(trap, hazard)) || Physics.overlaps(trap, Level.flag) || Physics.overlaps(trap, Player)) { this.say("You can't place a trap there.", 1.5); return; }
    Level.hazards.push(trap);
    this.placements[this.builder] += 1;
    if (this.placements[this.builder] >= 2 && this.builder === 0) {
      this.builder = 1;
      this.say("Builder 2: place two traps", 3);
    } else if (this.placements[1] >= 2) {
      this.say("Build complete. Let the betrayal begin.", 2);
      this._resetTimer = 2;
      this._advanceLevel = false;
    }
  },

  // Show a short message in the corner for a few seconds.
  say(text, seconds = 2) {
    this.message = text;
    this._messageTimer = seconds;
  },

  onPlayerDied(hazard) {
    Sfx.splat();
    if (this.mode === "online") {
      // One life per round: no respawn until the next round starts.
      // Tell the server which spike got us (by grid position) so its owner can score.
      Network.send({ type: "died", trapX: hazard ? hazard.x : null, trapY: hazard ? hazard.y : null });
      this.say("You're out! Watching the others...", 4);
      return;
    }
    if (this.mode === "party") this.deaths[this.runner] += 1;
    this.say(this.mode === "party" ? `Runner ${this.runner + 1} triggered a trap!` : "Splat. Try again!", 1.5);
    this._resetTimer = 1.0;
  },

  onPlayerFinished() {
    Sfx.finish();
    Confetti.burst(Player.x + Player.w / 2, Player.y + Player.h / 2, Player.color);
    if (this.mode === "solo" && Editor.testing) { this.say("Course cleared! Back to the start for another go.", 2.5); this._resetTimer = 1.0; this._advanceLevel = false; return; }
    if (this.mode === "online") {
      Network.send({ type: "finished" });
      this.say("You made it! Waiting for the others...", 4);
      return;
    }
    if (this.mode === "party" && this.runner === 0) {
      this.say("Runner 1 survived. Pass the controls!", 2);
      this._resetTimer = 2;
      this.runner = 1;
      return;
    }
    if (this.mode === "party") {
      this.complete = true;
      this.say(`Party cleared! ${this.deaths[0]} / ${this.deaths[1]} deaths`, 5);
      return;
    }
    this._advanceLevel = true;
    this.say(this.levelIndex === LEVELS.length - 1 ? "All courses cleared!" : "Course cleared!", 1.5);
    this._resetTimer = 1.5;
  },

  update(dt) {
    Input.update();
    Dust.update(dt);
    if (this._countdownEnds) {
      const left = Math.ceil((this._countdownEnds - performance.now()) / 1000);
      if (left !== this._lastCount && left > 0) { this._lastCount = left; Sfx.tick(); }
    }
    Level.updateMovers();   // platforms slide before the runners move, so riders are carried
    if (this.phase === "run" && !this.complete) {
      Player.update(dt);
      if (this.mode === "solo" && Editor.testing) Editor.testTick();
      if (this.mode === "online") {
        if (this._goTimer > 0) this._goTimer -= dt;
        if (this._eventBanner > 0) this._eventBanner -= dt;
        if (this._swing > 0) this._swing -= dt;
        this.updateBalls(dt);
        Santa.update();
        Fireworks.update();
        // Touch a Teleport Ball orb to claim it (the server decides who was first).
        for (const orb of Level.hazards) {
          if (PICKUPS.includes(orb.kind) && !orb.taken && !orb._claimed && Player.alive && !Player.finished && Physics.overlaps(Player, orb) && this.pickups >= MAX_CARRIED) {
            orb._claimed = true;   // hands full: leave it lying there for somebody else
            this.say(`Your hands are full: ${MAX_CARRIED} items is all you can carry in a round.`, 2);
            continue;
          }
          if (PICKUPS.includes(orb.kind) && !orb.taken && !orb._claimed && Player.alive && !Player.finished && Physics.overlaps(Player, orb)) {
            orb._claimed = true;
            Network.send({ type: "pickup", x: orb.x, y: orb.y });
          }
        }
      }
      if (this.mode === "online") {
        this._networkTimer -= dt;
        if (this._networkTimer <= 0) {
          this._networkTimer = 0.05;
          Network.send({ type: "player_update", x: Player.x, y: Player.y, alive: Player.alive, finished: Player.finished, carry: { portal: this.portal, bat: this.bat, buckler: this.buckler, revive: this.revive, swing: this._swing > 0, boots: this.boots, feather: this.feather, speedshoes: this.speedshoes } });
        }
      }
    }
    if (this.phase === "results" && this._nextRoundIn > 0) this._nextRoundIn -= dt;
    if (this.phase === "results") this._resultsElapsed += dt;
    Confetti.update(dt);
    // A burst plays its sound the moment it appears: the fanfare for Trailblazer, a chime otherwise.
    const burst = this.activeBurst();
    if (burst && !burst.sounded) { burst.sounded = true; if (burst.label === "Trailblazer") Sfx.fanfare(); else Sfx.otherScore(); }
    // Last 15 seconds of a run: a tick every second.
    if (this.phase === "run" && this._runTimeLeft !== null && this._runTimeLeft <= 15) {
      const whole = Math.ceil(this._runTimeLeft);
      if (whole !== this._lastTick && whole > 0) { this._lastTick = whole; Sfx.tick(); }
    } else this._lastTick = null;
    // Countdown from the wall clock, so a tab that was hidden still shows the right time.
    if (this.phase === "run" && this._runTimeLimit !== null && this._runTimeLeft !== null) {
      this._runTimeLeft = Math.max(0, this._runTimeLimit - (performance.now() - this._runStartedAt) / 1000);
    }
    if (this._bannerTimer > 0) this._bannerTimer -= dt;

    // Count down timers
    if (this._messageTimer > 0) {
      this._messageTimer -= dt;
      if (this._messageTimer <= 0) this.message = "";
    }
    if (this._resetTimer > 0) {
      this._resetTimer -= dt;
      if (this._resetTimer <= 0) {
        if (this._advanceLevel && this.levelIndex < LEVELS.length - 1) {
          this.levelIndex += 1;
          Level.load(this.levelIndex);
          this._advanceLevel = false;
          Player.spawn();
          this.say(`Level ${this.levelIndex + 1}: ${Level.name}`, 2.5);
        } else if (this.mode === "party" && this.phase === "build") {
          this.startPartyRun();
        } else if (this.mode === "party" && this.runner === 1) {
          Player.spawn();
        } else if (!this._advanceLevel) {
          Player.spawn();
        } else {
          this.complete = true;
        }
      }
    }
  },

  // A name floating above a runner's head, with a dark backing so it reads over anything.
  drawNametag(x, y, name, color) {
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const width = ctx.measureText(name).width + 10;
    const centerX = x + Player.w / 2;
    ctx.fillStyle = "rgba(11, 11, 20, 0.75)";
    ctx.fillRect(centerX - width / 2, y - 22, width, 17);
    ctx.fillStyle = color;
    ctx.fillText(name, centerX, y - 7);
  },

  // Special points burst onto the screen as they land on the chart: Trailblazer big,
  // Autonomous a bit smaller, Curiosity smaller still. Two bursts never show at once:
  // if they would collide in time, the later one waits its turn.
  buildBursts(gains) {
    const STAGE_START = 0.7, STAGE_GAP = 1.0;
    const bursts = [];
    for (const [playerId, stages] of Object.entries(gains)) {
      stages.forEach((stage, i) => {
        const key = stage.label.replace(/ ×\d+$/, "");
        if (BURST_STYLE[key]) bursts.push({ label: key, playerId, points: stage.points, at: STAGE_START + i * STAGE_GAP, scale: BURST_STYLE[key].scale });
      });
    }
    bursts.sort((a, b) => a.at - b.at || b.scale - a.scale);
    for (let i = 1; i < bursts.length; i++) bursts[i].at = Math.max(bursts[i].at, bursts[i - 1].at + BURST_SECONDS);
    return bursts;
  },

  activeBurst() {
    if (this.phase !== "results") return null;
    return this._bursts.find((burst) => this._resultsElapsed >= burst.at && this._resultsElapsed < burst.at + BURST_SECONDS) || null;
  },

  // The bar animation: each player's points arrive one stage at a time (win, then
  // trap kills, then Trailblazer). Returns the score to draw right now plus the
  // labels that should be floating above the bar.
  //   stage i grows from STAGE_START + i * STAGE_GAP over STAGE_GROW seconds.
  animatedScore(player) {
    const STAGE_START = 0.7, STAGE_GAP = 1.0, STAGE_GROW = 0.6, LABEL_LIFE = 1.4;
    const stages = this._gains[player.id] || [];
    const total = stages.reduce((sum, stage) => sum + stage.points, 0);
    let shown = player.score - total;   // where the bar was before this round
    const labels = [];
    stages.forEach((stage, i) => {
      const t = this._resultsElapsed - (STAGE_START + i * STAGE_GAP);
      if (t <= 0) return;
      const grow = Math.min(1, t / STAGE_GROW);
      shown += stage.points * (1 - (1 - grow) * (1 - grow));   // ease out: fast start, gentle finish
      if (t < LABEL_LIFE) labels.push({ text: `+${stage.points} ${stage.label}`, age: t / LABEL_LIFE });
    });
    return { shown, labels };
  },

  // The end of a whole match: 1st, 2nd and 3rd on podium blocks under a disco ball,
  // everyone dancing in their own shape. Players tied on points share a step.
  drawPodium(sorted) {
    const now = performance.now() / 1000;
    const floorY = 470, centerX = LEVEL_W / 2;
    const steps = [                                 // 1st in the middle, 2nd left, 3rd right
      { x: centerX, h: 130, face: "#ffd23c", edge: "#fff3b0", label: "1" },
      { x: centerX - 150, h: 90, face: "#c9d1e0", edge: "#f0f4ff", label: "2" },
      { x: centerX + 150, h: 60, face: "#d38a4a", edge: "#f2c39a", label: "3" },
    ];
    // Group by score so ties stand together.
    const groups = [];
    for (const player of sorted) {
      const last = groups[groups.length - 1];
      if (last && last[0].score === player.score) last.push(player); else groups.push([player]);
    }

    // Disco ball on a string, with slow-turning colored beams.
    const ballX = centerX, ballY = 150, ballR = 26;
    ctx.save();
    ctx.strokeStyle = "#c0c0d8"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ballX, 0); ctx.lineTo(ballX, ballY - ballR); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const angle = now * 0.6 + i * (Math.PI / 3);
      ctx.fillStyle = `hsla(${(i * 60 + now * 40) % 360}, 100%, 60%, 0.13)`;
      ctx.beginPath();
      ctx.moveTo(ballX, ballY);
      ctx.lineTo(ballX + Math.cos(angle) * 900, ballY + Math.sin(angle) * 900);
      ctx.lineTo(ballX + Math.cos(angle + 0.25) * 900, ballY + Math.sin(angle + 0.25) * 900);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#e8e8ff";
    ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 25;
    ctx.beginPath(); ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // Mirror tiles: a grid clipped to the ball, sparkling as it turns.
    ctx.save();
    ctx.beginPath(); ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2); ctx.clip();
    for (let gy = -ballR; gy < ballR; gy += 7) {
      for (let gx = -ballR; gx < ballR; gx += 7) {
        const sparkle = Math.sin(gx * 0.5 + now * 5) * Math.cos(gy * 0.4 + now * 3);
        ctx.fillStyle = sparkle > 0.6 ? "#ffffff" : `hsl(${(gx * 4 + now * 120) % 360}, 60%, ${55 + sparkle * 15}%)`;
        ctx.fillRect(ballX + gx, ballY + gy, 6, 6);
      }
    }
    ctx.restore();

    // The floor, then the three blocks with their numbers.
    ctx.fillStyle = "#1c1c2e";
    ctx.fillRect(centerX - 300, floorY, 600, 6);
    steps.forEach((step, rank) => {
      if (!groups[rank]) return;   // fewer than three score groups: leave the step out
      ctx.fillStyle = step.face;
      ctx.fillRect(step.x - 55, floorY - step.h, 110, step.h);
      ctx.fillStyle = step.edge;
      ctx.fillRect(step.x - 55, floorY - step.h, 110, 5);
      ctx.fillStyle = "#0b0b14";
      ctx.font = `bold 34px ${DISPLAY_FONT}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(step.label, step.x, floorY - step.h / 2 + 4);
      // Everyone on this step, dancing: bobbing, swaying, turning to face each beat.
      const dancers = groups[rank];
      const spacing = Math.min(36, 100 / dancers.length);
      dancers.forEach((player, i) => {
        const beat = now * 6 + rank + i * 1.3;
        const bob = Math.abs(Math.sin(beat)) * 12;
        const sway = Math.sin(beat / 2) * 5;
        const squash = 1 - Math.max(0, Math.sin(beat + Math.PI)) * 0.12;   // a little squat on the landing
        const x = step.x - ((dancers.length - 1) * spacing) / 2 + i * spacing - Player.w / 2 + sway;
        const y = floorY - step.h - Player.h - bob;
        const facing = Math.sin(beat / 3) > 0 ? 1 : -1;
        ctx.save();
        ctx.translate(0, floorY - step.h);
        ctx.scale(1, squash);
        ctx.translate(0, -(floorY - step.h));
        drawAvatar(ctx, x, y, Player.w, Player.h, this.colorOf(player.id), facing, player.avatar || "cube");
        ctx.restore();
        ctx.font = `bold 13px ${FONT}`;
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillStyle = this.colorOf(player.id);
        ctx.fillText(player.name, x + Player.w / 2, y - 8 - (i % 2) * 14);
      });
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillStyle = "#e8e8ff";
      ctx.fillText(`${groups[rank][0].score} pts`, step.x, floorY + 24);
    });
    // Everyone else, listed under the podium.
    const rest = groups.slice(3).flat();
    if (rest.length) {
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = "#c0c0d8";
      ctx.textAlign = "center";
      ctx.fillText(rest.map((player) => `${player.name} ${player.score}`).join("  •  "), centerX, floorY + 50);
    }
    ctx.restore();

    // A four-to-the-floor beat under the disco ball, two beats a second.
    const beat = Math.floor(now * 2);
    if (this._lastBeat !== beat) { this._lastBeat = beat; Sfx.discoBeat(beat % 8); }
    // A pop of confetti from the ceiling every so often.
    if (!this._lastPodiumConfetti || now - this._lastPodiumConfetti > 1.3) {
      this._lastPodiumConfetti = now;
      Confetti.burst(200 + Math.random() * 560, 40, `hsl(${Math.random() * 360}, 100%, 65%)`);
    }
  },

  // A bar that is not a perfect rectangle: the sides wobble a little and the top is a row of
  // small ridges. The wobble is fixed per column so it does not jitter frame to frame.
  drawWonkyBar(x, baseline, w, h, seed) {
    const top = baseline - h;
    ctx.beginPath();
    ctx.moveTo(x, baseline);
    for (let y = baseline; y > top; y -= 10) ctx.lineTo(x + Math.sin(y * 0.09 + seed) * 2.2, Math.max(top, y));   // left side up
    const teeth = Math.max(2, Math.round(w / 12));
    for (let i = 0; i <= teeth; i++) {                                                                         // ridged top
      const tx = x + (w * i) / teeth;
      ctx.lineTo(tx, top + (i % 2 ? 4 : 0) + Math.sin(i * 1.7 + seed) * 1.2);
    }
    for (let y = top; y < baseline; y += 10) ctx.lineTo(x + w + Math.sin(y * 0.11 + seed * 2) * 2.2, y);      // right side down
    ctx.lineTo(x + w, baseline);
    ctx.closePath();
    ctx.fill();
  },

  // The goal line: dashed across the chart at the points-to-win mark, labelled at the right.
  drawGoalLine(leftX, totalW, baseline, maxBarH, goal, scaleMax) {
    const y = baseline - 8 - (goal / scaleMax) * maxBarH;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "rgba(255, 210, 60, 0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(leftX - 30, y); ctx.lineTo(leftX + totalW + 30, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffd23c";
    ctx.fillText(`GOAL ${goal}`, leftX + totalW + 36, y);
    ctx.restore();
  },

  // End-of-round scoreboard: one bar per player, tallest score on the left,
  // the player's color at the foot of each bar, their name across the top.
  drawScoreboard() {
    ctx.fillStyle = "rgba(11, 11, 20, 0.82)";
    ctx.fillRect(0, 0, LEVEL_W, LEVEL_H);

    const sorted = [...this.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    // Bars shrink to fit: a 2-player chart is wide, a 24-player chart still fits on screen.
    const count = Math.max(1, sorted.length);
    const gap = Math.min(40, Math.floor(880 / count / 4));
    const barW = Math.min(110, Math.floor((880 - gap * (count - 1)) / count));
    const nameFont = Math.max(9, Math.min(18, Math.floor(barW / 4)));
    // When the course vote is floating at the bottom, lift the chart out of its way.
    const baseline = this.voteOpen ? 370 : 440, maxBarH = this.voteOpen ? 200 : 260, swatchH = 22;
    const animate = this.phase === "results";   // the winner screen shows final numbers straight away
    const totalW = sorted.length * barW + (sorted.length - 1) * gap;
    const leftX = (LEVEL_W - totalW) / 2;
    const topScore = Math.max(1, ...sorted.map((player) => player.score));
    // The chart is scaled to the points needed to win, so everyone can see how far there is to go.
    // Once someone passes the goal the scale stretches to fit them.
    const goal = this.settings ? this.settings.pointsToWin : 45;
    const scaleMax = Math.max(goal, topScore);
    if (this.phase === "results") this.drawGoalLine(leftX, totalW, baseline, maxBarH, goal, scaleMax);

    ctx.font = `36px ${DISPLAY_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffd23c";
    ctx.fillText(this.phase === "winner" ? "FINAL RESULTS" : `ROUND ${this.round} RESULTS`, LEVEL_W / 2, 70);
    if (this.phase === "winner") {
      // The winner's name (or names, for a shared win) in their color.
      const names = this.winnerIds.map((id) => this.nameOf(id));
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillStyle = this.winnerIds.length ? this.colorOf(this.winnerIds[0]) : "#ffd23c";
      ctx.fillText(`${names.join(" & ")} win${names.length === 1 ? "s" : ""}!`, LEVEL_W / 2, 100);
      this.drawPodium(sorted);
      return;
    } else {
      const label = this._finalBattleNext ? "Final Battle in" : this._winnerPending ? "Final results in" : "Next round in";
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = "#c0c0d8";
      const stillCounting = this._resultsElapsed < (this._revealIn || 0);
      ctx.fillText(stillCounting ? "Adding up the points…" : `${label} ${Math.max(0, Math.ceil(this._nextRoundIn))}`, LEVEL_W / 2, 96);
      if (this.courseEvent) {
        ctx.font = `bold 20px ${DISPLAY_FONT}`;
        ctx.fillStyle = "#ff5a1f"; ctx.shadowColor = "#ff8c1a"; ctx.shadowBlur = 14;
        ctx.fillText(`⚠ EVENT COURSE NEXT: ${this.courseEvent} (EE) — ten rounds, and the lava rises!`, LEVEL_W / 2, 164);
        ctx.shadowBlur = 0;
      }
      // As each of YOUR points lands, its name and a little line about it.
      const me = this.players.find((player) => player.id === Network.id);
      const mine = me ? this.animatedScore(me).labels : [];
      const current = mine[mine.length - 1];
      if (current) {
        const name = current.text.replace(/^\+\d+ /, "");
        ctx.globalAlpha = Math.min(1, (1 - current.age) * 2);
        ctx.font = `bold 15px ${FONT}`;
        ctx.fillStyle = "#ffd23c";
        ctx.fillText(`${name}: ${current.text.match(/^\+\d+/)[0]}`, LEVEL_W / 2, 120);
        ctx.font = `italic 13px ${FONT}`;
        ctx.fillStyle = "#e8e8ff";
        ctx.fillText(gainText(name), LEVEL_W / 2, 140);
        ctx.globalAlpha = 1;
      }
    }

    sorted.forEach((player, rank) => {
      // Slide each bar toward its sorted slot so the order change is visible.
      const targetX = leftX + rank * (barW + gap);
      if (this._chartX[player.id] === undefined) this._chartX[player.id] = targetX;
      this._chartX[player.id] += (targetX - this._chartX[player.id]) * 0.12;
      const x = this._chartX[player.id];

      const isMe = player.id === Network.id;
      const color = player.color !== null ? PALETTE[player.color] : "#4df0ff";
      const { shown, labels } = animate ? this.animatedScore(player) : { shown: player.score, labels: [] };
      const barH = 8 + (shown / scaleMax) * maxBarH;

      // The bar: hand-drawn looking, with wobbly sides and a ridged top.
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      this.drawWonkyBar(x, baseline, barW, barH, rank);
      ctx.globalAlpha = 1;

      // The player's color block at the foot of the column
      ctx.fillStyle = color;
      ctx.fillRect(x, baseline + 4, barW, swatchH);
      ctx.strokeStyle = isMe ? "#ffffff" : "rgba(255,255,255,0.25)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, baseline + 4, barW, swatchH);

      // Name across the top of the bar, white for you, their color for everyone else.
      // Long names get trimmed so they never spill into the next column.
      ctx.font = `bold ${nameFont}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillStyle = isMe ? "#ffffff" : color;
      let label = player.name;
      while (label.length > 1 && ctx.measureText(label).width > barW + gap - 4) label = label.slice(0, -1);
      ctx.fillText(label, x + barW / 2, baseline - barH - 10);

      // Score inside the bar when it is tall enough, otherwise above the name
      ctx.font = `bold ${Math.max(12, Math.min(22, barW / 3))}px ${FONT}`;
      if (barH >= 40) {
        ctx.fillStyle = "#0b0b14";
        ctx.fillText(String(Math.round(shown)), x + barW / 2, baseline - 12);
      } else {
        ctx.fillStyle = "#e8e8ff";
        ctx.fillText(String(Math.round(shown)), x + barW / 2, baseline - barH - 14 - nameFont);
      }

      // "+4 win" style labels float up from the top of the bar and fade.
      ctx.font = `bold ${Math.max(10, Math.min(15, barW / 6))}px ${FONT}`;
      labels.forEach((label) => {
        ctx.globalAlpha = 1 - label.age;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(label.text, x + barW / 2, baseline - barH - 26 - nameFont - label.age * 40);
      });
      ctx.globalAlpha = 1;
    });

    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(leftX - 20, baseline); ctx.lineTo(leftX + totalW + 20, baseline); ctx.stroke();

    const burst = this.activeBurst();
    if (burst) this.drawBurst(burst);
  },

  // A special-point burst (Trailblazer, Autonomous, Curiosity): a jagged comic burst that
  // slams down into place, holds, then fades. burst = { label, playerId, points, at, scale }.
  drawBurst(burst) {
    const winner = this.players.find((player) => player.id === burst.playerId);
    const color = winner && winner.color !== null ? PALETTE[winner.color] : "#ffd23c";
    const elapsed = this._resultsElapsed - burst.at;     // seconds since it appeared
    const remaining = BURST_SECONDS - elapsed;
    const centerX = LEVEL_W / 2, centerY = 200;

    // Slam: starts huge and far, shrinks and drops into place over 0.25 s...
    const drop = Math.min(1, elapsed / 0.25);
    const eased = drop * drop;                            // speeds up as it falls, like gravity
    let scaleX = (2.2 - 1.2 * eased) * burst.scale, scaleY = scaleX;
    let offsetY = -60 * (1 - eased);
    // ...then squashes on impact for 0.2 s and springs back.
    const impact = Math.max(0, Math.min(1, (elapsed - 0.25) / 0.2));
    const squash = Math.sin(impact * Math.PI);
    scaleX += 0.14 * squash;
    scaleY -= 0.2 * squash;
    const fade = Math.max(0, Math.min(1, remaining / 0.4));   // quick fade-out at the end

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(centerX, centerY + offsetY);
    ctx.scale(scaleX, scaleY);

    // The burst: points alternate between an outer and inner radius around an ellipse.
    const spikes = 18, outerW = 170, outerH = 62, innerW = 148, innerH = 48;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const angle = (i / (spikes * 2)) * Math.PI * 2;
      const rw = i % 2 === 0 ? outerW : innerW, rh = i % 2 === 0 ? outerH : innerH;
      const px = Math.cos(angle) * rw, py = Math.sin(angle) * rh;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "rgba(11, 11, 20, 0.95)";
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    if (winner) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold 14px ${FONT}`;
      ctx.fillText(winner.name, 0, -20);
    }
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.font = `34px ${DISPLAY_FONT}`;
    ctx.fillText(BURST_STYLE[burst.label].text, 0, 8);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e8e8ff";
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(`+${burst.points} Point${burst.points === 1 ? "" : "s"}`, 0, 30);
    ctx.restore();
  },

  // What the canvas shows. Normally the whole course at once, shrunk to fit. On a phone during a
  // run it zooms in and follows your runner instead, so the course is big enough to see and the
  // controls have room; the view stops at the edges of the course rather than showing empty space.
  camera() {
    const fit = LEVEL_W / Level.w;
    if (!this.cameraZoomOn) {   // the plain view: the whole course (on a phone, a close-up of your own runner while running)
      this._cam = null;
      if (!(COARSE_POINTER.matches && this.mode === "online" && this.phase === "run")) return { scale: fit, x: 0, y: 0 };
      const scale = Math.max(fit, LEVEL_W / (PHONE_VIEW_TILES * TILE)), viewW = LEVEL_W / scale, viewH = LEVEL_H / scale;
      return {
        scale,
        x: Math.max(0, Math.min(Level.w - viewW, Player.x + Player.w / 2 - viewW / 2)),
        y: Math.max(0, Math.min(Level.h - viewH, Player.y + Player.h / 2 - viewH / 2)),
      };
    }
    if (this.mode !== "online" || this.phase !== "run") { this._cam = null; return { scale: fit, x: 0, y: 0 }; }
    // Everyone still running: you (if you are) and the others who are alive and have not reached the flag yet.
    const boxes = [];
    const followed = this.isWatching() ? this.watching : null;   // a spectator can follow one runner
    if (Player.alive && !Player.finished && !this.amSpectating()) boxes.push({ x: Player.x, y: Player.y, w: Player.w, h: Player.h });
    for (const [id, remote] of Object.entries(this.remotePlayers)) {
      if (followed && id !== followed) continue;
      if (remote.alive && !remote.finished && remote.x !== undefined) boxes.push({ x: remote.x, y: remote.y, w: Player.w, h: Player.h });
    }
    const now = performance.now();
    // The view is kept as a centre point and a width. A run starts from the whole course, so the camera eases in onto the runners.
    if (!this._cam) this._cam = { cx: Level.w / 2, cy: Level.h / 2, w: Level.w, t: now, born: now };
    const cam = this._cam;
    if (boxes.length) {   // (with nobody left running the view just holds still)
      const left = Math.min(...boxes.map((b) => b.x)), right = Math.max(...boxes.map((b) => b.x + b.w));
      const top = Math.min(...boxes.map((b) => b.y)), bottom = Math.max(...boxes.map((b) => b.y + b.h));
      const aspect = LEVEL_W / LEVEL_H;
      // As wide as it takes to fit everybody (with some room around them), never closer than CAMERA_MIN_VIEW_TILES, never wider than the course.
      const wantW = Math.min(Level.w, Math.max(CAMERA_MIN_VIEW_TILES * TILE, right - left + 2 * CAMERA_PAD_X, (bottom - top + 2 * CAMERA_PAD_Y) * aspect));
      // Glide toward it. The zoom changes more slowly than the position, so the view does not pulse as runners move apart or together,
      // and everything starts gently and speeds up over the first second and a half.
      const dt = Math.min(0.1, (now - cam.t) / 1000), ease = Math.min(1, (now - cam.born) / 1500);
      const move = 1 - Math.exp(-dt * (1.2 + 2.0 * ease)), zoom = 1 - Math.exp(-dt * (0.9 + 1.3 * ease));
      cam.cx += ((left + right) / 2 - cam.cx) * move;
      cam.cy += ((top + bottom) / 2 - cam.cy) * move;
      cam.w = Math.exp(Math.log(cam.w) + (Math.log(wantW) - Math.log(cam.w)) * zoom);
    }
    cam.t = now;
    const viewH = cam.w / (LEVEL_W / LEVEL_H);
    return {
      scale: LEVEL_W / cam.w,
      x: Math.max(0, Math.min(Level.w - cam.w, cam.cx - cam.w / 2)),
      y: Math.max(0, Math.min(Level.h - viewH, cam.cy - viewH / 2)),
    };
  },

  draw() {
    // Wipe the whole canvas, then redraw the scene from scratch.
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (this.event === "quake" && this.phase === "run") ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);   // the earthquake
    this.updateSpectateBanner();
    const cam = this.camera();   // the whole course, or a phone's close-up of your runner
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.x, -cam.y);
    Level.draw(ctx);
    Santa.draw(ctx);
    this.drawWatchMarker();
    Fireworks.draw(ctx);
    Dust.draw(ctx);   // under the runners, over the ground

    // Other runners first, so your own square is always drawn on top.
    for (const [id, remote] of Object.entries(this.remotePlayers)) {
      if (!remote.alive || remote.x === undefined) continue;
      const color = this.colorOf(id);
      const who = this.players.find((player) => player.id === id);
      if (remote.finished) {
        // Made it: they stay visible at the flag, faded, with a tick on their tag.
        ctx.globalAlpha = 0.6;
        drawAvatar(ctx, remote.x, remote.y, Player.w, Player.h, color, 1, who ? who.avatar : "cube");
        ctx.globalAlpha = 1;
        if (this.mode === "online") this.drawNametag(remote.x, remote.y, `✓ ${remote.name}`, color);
        continue;
      }
      const remoteFacing = remote.x > (remote._lastX ?? remote.x) ? 1 : remote.x < (remote._lastX ?? remote.x) ? -1 : (remote._facing || 1);
      remote._facing = remoteFacing;
      drawAvatar(ctx, remote.x, remote.y, Player.w, Player.h, color, remoteFacing, who ? who.avatar : "cube");
      remote._lastX = remote.x;
      if (remote.carry) this.drawCarryFor(remote.x, remote.y, remoteFacing, remote.carry, remote.carry.swing ? 0.11 : 0);
      if (remote.frozenUntil && remote.frozenUntil > performance.now()) {   // hit by a Freeze Ray
        ctx.fillStyle = "rgba(160, 230, 255, 0.55)";
        ctx.fillRect(remote.x - 3, remote.y - 3, Player.w + 6, Player.h + 6);
      }
      if (this.mode === "online") this.drawNametag(remote.x, remote.y, remote.name, color);
    }
    Player.draw(ctx);
    Confetti.draw(ctx);
    this.drawPending();
    this.drawStroke();
    this.drawBalls();
    this.drawCarry();
    this.drawAimer();
    if (this.mode === "editor") Editor.drawOverlay(ctx);
    if (this.mode === "online" && Player.alive) {
      const me = this.players.find((player) => player.id === Network.id);
      this.drawNametag(Player.x, Player.y, me ? me.name : "You", "#ffffff");
    }

    if (this.event === "blackout" && this.phase === "run" && this.mode === "online") this.drawBlackout();
    if (this.event === "snowfall" && this.phase === "run" && this.mode === "online") this.drawSnowfall();
    ctx.restore();
    this.drawCountdownAndGo();
    if (this.mode === "online" && (this.phase === "results" || this.phase === "winner")) this.drawScoreboard();

    // The round and course line only shows once a match is under way. On the menu (solo
    // mode) the HUD stays hidden; in the lobby and the vote it shows no course name.
    hud.classList.toggle("hidden", this.mode === "solo" || this.mode === "editor");
    // The page around the course (visible on upright phones) takes the course's background colour.
    if (this._pageBg !== Level.theme.bg) { this._pageBg = Level.theme.bg; document.body.style.background = Level.theme.bg; }
    if (this.mode === "solo") buildHud.classList.add("hidden");   // never show a stale build box behind the menu
    document.getElementById("settings-button").classList.toggle("hidden", this.mode === "editor");   // the editor bar covers that corner
    document.getElementById("reset-me").classList.toggle("hidden", !this.canResetMe());
    // Touch buttons only while there is something to run: the title world, or an online run.
    const running = this.mode === "solo" || this.phase === "run";
    document.body.classList.toggle("in-run", running);
    document.body.classList.toggle("in-room", this.mode === "online" && this.inRoom);   // moves the gear to the top-left
    document.body.classList.toggle("in-round", this.mode === "online" && this.inRoom && this.phase !== "lobby");   // hides the ID badge during a match
    document.getElementById("touch-controls").classList.toggle("hidden", !running);
    hudClock.textContent = ""; hudClock.classList.remove("urgent"); hudTail.textContent = "";   // only the run branch fills these
    if (this.mode === "online" && this.phase === "lobby") {
      hudText.textContent = `ROOM ${roomCodeInput.value}  •  ${this.message}`;
    } else if (this.mode === "online" && this.phase === "vote") {
      const left = Math.max(0, Math.ceil((this._voteEndsAt - performance.now()) / 1000));
      hudText.textContent = `COURSE VOTE  •  ⏱ ${left}s  •  ${this.message}`;
    } else if (this.mode === "online" && this.phase === "winner") {
      hudText.textContent = `MATCH OVER  •  ${this.message}`;
    } else if (this.mode === "online") {
      const cap = this.settings ? this.settings.roundCap : "?";
      const courseTag = Level.ee ? `EE · ${Level.name} (${this.courseRound}/${this.courseRounds})` : Level.name;
      const roundLabel = `${this.testMatch ? "TEST MATCH  •  " : ""}ROUND ${this.round} of ${cap}  ${courseTag}`;
      const showClock = this.phase === "run" && this._runTimeLeft !== null;
      const info = this.phase === "run" && Player.weapon ? WEAPON_INFO[Player.weapon] : null;
      const weapon = info ? `  •  ${info.icon} ${info.name}${Player.weaponUsed ? " (used)" : ""}` : "";
      const pencil = this.pencil > 0 ? `  •  ✏️ ${this.pencil} stroke${this.pencil === 1 ? "" : "s"} left` : "";
      const portal = this.portal ? `  •  🔮 Teleport Ball${this.portal > 1 ? " ×" + this.portal : ""}: hold X / Shift to aim, let go to throw` : "";
      const twist = this.event && this.phase === "run" ? `  •  ⚠ ${EVENT_INFO[this.event].title}` : "";
      const carry = twist + (this.boots ? `  •  🚀 Boots${this.boots > 1 ? " ×" + this.boots : ""}` : "") + (this.feather ? "  •  🪶 Feather" : "") + (this.speedshoes ? "  •  👟 Speed Shoes" : "") + (this.bat ? "  •  ⚾ Bat: X / Shift to swing" : "") + (this.buckler > 0 ? `  •  🛡 Shield ×${this.buckler}` : "") + (this.revive ? `  •  💗 Revive${this.revive > 1 ? " ×" + this.revive : ""} ready` : "") + (this.pickups ? `  •  ${this.pickups}/${MAX_CARRIED} carried` : "");
      // The clock is its own span so the last 15 seconds can go red without the rest.
      hudText.textContent = `${roundLabel}${showClock ? "  •  " : ""}`;
      hudClock.textContent = showClock ? `⏱ ${Math.ceil(this._runTimeLeft)}s` : "";
      hudClock.classList.toggle("urgent", showClock && this._runTimeLeft <= 15);
      hudTail.textContent = `${weapon}${pencil}${portal}${carry}  •  ${this.message}`;
    } else {
      const progress = `LEVEL ${this.levelIndex + 1}/${LEVELS.length}  ${Level.name}`;
      hudText.textContent = this.complete ? `${progress}  •  COMPLETE` : `${progress}  •  ${this.message}`;
    }

    if (this.mode === "party" && this.phase === "build") {
      buildTitle.textContent = `BUILDER ${this.builder + 1}`;
      buildInstructions.textContent = `${this.placements[this.builder]}/2 traps placed`;
    }
    if (this.mode === "online" && this.phase === "build") {
      buildTitle.textContent = `ROUND ${this.round} BUILD`;   // the box itself is hidden; the text goes into the HUD line below
      const waiting = this.players.filter((player) => player.trapCount < this.trapsPerRound && player.status !== "out").length;
      // The build clock, red for the last ten seconds.
      if (this._buildEndsAt) {
        const left = Math.max(0, Math.ceil((this._buildEndsAt - performance.now()) / 1000));
        hudClock.textContent = `${this.buildStage === "place" ? "PLACE" : "PICK"} ⏱ ${left}s`;
        hudClock.classList.toggle("urgent", left <= 5);
      }
      if (this.amSpectating()) {
        buildInstructions.textContent = "Watching: you joined mid-match, and you are in on the next round.";
      } else if (this.players.length < 2) {
        buildInstructions.textContent = `Waiting for another player. Share room code ${roomCodeInput.value}.`;
      } else if (this.placements[0] >= this.trapsPerRound) {
        buildInstructions.textContent = `Item used. Waiting for ${waiting} more...`;
      } else if (!this.pick) {
        buildInstructions.textContent = `Pick one of this round's items.`;
      } else if (!this.everyonePicked()) {
        const left = this.players.filter((player) => player.status !== "out" && this.picks[player.id] === undefined).length;
        buildInstructions.textContent = `Waiting for ${left} more to pick an item…`;
      } else if (this.pick === "eraser") {
        buildInstructions.textContent = `Tap someone else's trap, then confirm to erase it.`;
      } else {
        buildInstructions.textContent = `Tap the course to set your ${TRAP_NAMES[this.pick]} down, move it if you like, then confirm.`;
      }
      const strokes = this.pencil > 0 ? `  •  ✏️ ${this.pencil} stroke${this.pencil === 1 ? "" : "s"} left` : "";
      hudTail.textContent = `  •  ${buildInstructions.textContent}${strokes}${this.message ? "  •  " + this.message : ""}`;
    }
  },

  // requestAnimationFrame hands us a timestamp in milliseconds.
  // We turn it into "dt": seconds since the last frame, so the game
  // runs at the same speed on a fast PC and a slow phone.
  _last: 0,
  loop(now) {
    let dt = (now - this._last) / 1000;
    this._last = now;
    if (dt > 0.1) dt = 0.1;   // if the tab was hidden, do not let one huge step break things
    // Slow frames are split into small physics steps, so a fast fall cannot skip through a thin platform.
    while (dt > 0) { const step = Math.min(dt, 1 / 60); this.update(step); dt -= step; }
    this.draw();
    requestAnimationFrame(this.loop.bind(this));
  },
};

Network.onMessage = (message) => Game.onNetworkMessage(message);
createRoomButton.addEventListener("click", () => {
  const name = chosenName();
  Game.startOnline();
  Network.connect(name);   // the room starts with default settings; the host adjusts them in the lobby
});
document.getElementById("menu-help").addEventListener("click", () => Game.showHelp());
document.getElementById("roll-name").addEventListener("click", () => { playerNameInput.value = randomName(); });
// Join Room opens the room list; a code typed on the menu is carried into it.
joinRoomButton.addEventListener("click", () => Game.showRoomList());
document.getElementById("join-code-button").addEventListener("click", () => Game.joinCode(document.getElementById("join-code").value));
document.getElementById("join-code").addEventListener("keydown", (event) => { if (event.key === "Enter") Game.joinCode(document.getElementById("join-code").value); event.stopPropagation(); });
document.getElementById("room-list-close").addEventListener("click", () => Game.hideRoomList());
document.getElementById("invite-button").addEventListener("click", () => Game.showInvite());
document.getElementById("invite-send").addEventListener("click", () => Game.sendInvite());
document.getElementById("invite-id").addEventListener("keydown", (event) => { if (event.key === "Enter") Game.sendInvite(); event.stopPropagation(); });
document.getElementById("invite-cancel").addEventListener("click", () => Game.hideInvite());
document.getElementById("invite-join").addEventListener("click", () => Game.acceptInvite());
document.getElementById("invite-dismiss").addEventListener("click", () => Game.hideInviteToast());
document.getElementById("user-id").textContent = document.getElementById("settings-user-id").textContent = Network.loadUserId();
Network.ensure().catch(() => {});   // connect right away so invites can find you on the menu
startRunButton.addEventListener("click", () => {
  if (Game.phase === "build") Game.startPartyRun();
});
startMatchButton.addEventListener("click", () => Network.send({ type: "start_match" }));
document.getElementById("test-match").addEventListener("click", () => Network.send({ type: "start_match", test: true }));
leaveRoomButton.addEventListener("click", () => { Network.leave(); Game.leaveOnline(); });
// Copy the room code to the clipboard (with a fallback for browsers that refuse the clipboard API).
document.getElementById("copy-code").addEventListener("click", async () => {
  const button = document.getElementById("copy-code"), code = roomCodeInput.value;
  try {
    await navigator.clipboard.writeText(code);
  } catch (error) {
    roomCodeInput.hidden = false; roomCodeInput.select(); document.execCommand("copy"); roomCodeInput.blur();
  }
  button.textContent = "Copied!";
  setTimeout(() => { button.textContent = "Copy code"; }, 1500);
});
document.getElementById("test-course").addEventListener("change", (event) => { Network.send({ type: "test_course", level: Number(event.target.value) }); Game.hideSettings(); });
document.getElementById("reset-me").addEventListener("click", () => { Game.resetCharacter(); Game.hideSettings(); });
document.getElementById("reset-room").addEventListener("click", () => { if (window.confirm("Reset the room? Everyone's score goes to zero and the settings go back to normal.")) Network.send({ type: "reset_room" }); });
document.getElementById("add-courses").addEventListener("click", () => Network.send({ type: "custom_levels", levels: Editor.saved() }));
document.getElementById("request-send").addEventListener("click", () => {
  const level = Editor.saved().find((course) => course.name === requestSelect.value);
  if (level) Network.send({ type: "submit_course", level });
});
document.getElementById("kick-button").addEventListener("click", () => Network.send({ type: "kick", playerId: document.getElementById("kick-target").value }));
document.getElementById("ban-button").addEventListener("click", () => Network.send({ type: "ban", playerId: document.getElementById("kick-target").value, minutes: document.getElementById("ban-length").value }));
backToLobbyButton.addEventListener("click", () => Network.send({ type: "back_to_lobby" }));
document.getElementById("settings-help").addEventListener("click", () => { Game.hideSettings(); Game.showHelp(); });
document.getElementById("help-close").addEventListener("click", () => Game.hideHelp());
// Browsers only allow sound after the first tap or key. On the menu that first press also starts the music.
for (const type of ["pointerdown", "keydown"]) window.addEventListener(type, () => { if (Game.mode === "solo") Music.play(); });

// Chat scroll strip: drag the thumb, or wheel anywhere over the log.
(() => {
  const strip = document.getElementById("chat-scroll");
  let dragging = null;
  const scrollTo = (clientY) => {
    const rect = strip.getBoundingClientRect();
    const thumbH = document.getElementById("chat-thumb").offsetHeight;
    const ratio = Math.max(0, Math.min(1, (clientY - rect.top - dragging.grab) / Math.max(1, rect.height - thumbH)));
    chatLog.scrollTop = ratio * (chatLog.scrollHeight - chatLog.clientHeight);
    Game.updateChatScroll();
  };
  strip.addEventListener("pointerdown", (event) => {
    const thumb = document.getElementById("chat-thumb").getBoundingClientRect();
    const onThumb = event.clientY >= thumb.top && event.clientY <= thumb.bottom;
    dragging = { grab: onThumb ? event.clientY - thumb.top : thumb.height / 2 };
    scrollTo(event.clientY);
    event.preventDefault();
  });
  window.addEventListener("pointermove", (event) => { if (dragging) scrollTo(event.clientY); });
  window.addEventListener("pointerup", () => { dragging = null; });
  window.addEventListener("wheel", (event) => {
    const rect = chatLog.getBoundingClientRect();
    if (chatBox.classList.contains("hidden") || rect.height === 0) return;
    if (event.clientX >= rect.left && event.clientX <= rect.right + 14 && event.clientY >= rect.top && event.clientY <= rect.bottom) {
      chatLog.scrollTop += event.deltaY;
      Game.updateChatScroll();
    }
  }, { passive: true });
  chatLog.addEventListener("scroll", () => Game.updateChatScroll());
})();
// Minimize or open the chat box (the choice is remembered for next time).
Game.setChatMinimized = (minimized) => {
  chatBox.classList.toggle("minimized", minimized);
  document.getElementById("chat-toggle-label").textContent = minimized ? "Chat +" : "Chat −";
  if (!minimized) { Game.unread = 0; Game.renderUnread(); }   // you have seen them now
  try { localStorage.setItem("trapocalypse.chatMin", minimized ? "1" : "0"); } catch (error) { /* ignore */ }
};
document.getElementById("chat-toggle").addEventListener("click", () => {
  Game.setChatMinimized(!chatBox.classList.contains("minimized"));
});
try { if (localStorage.getItem("trapocalypse.chatMin") === "1") { chatBox.classList.add("minimized"); document.getElementById("chat-toggle-label").textContent = "Chat +"; } } catch (error) { /* ignore */ }
helpPanel.addEventListener("click", (event) => { if (event.target === helpPanel) Game.hideHelp(); });   // click outside the box
document.getElementById("settings-button").addEventListener("click", () => Game.showSettings());
document.getElementById("settings-close").addEventListener("click", () => Game.hideSettings());
settingsPanel.addEventListener("click", (event) => { if (event.target === settingsPanel) Game.hideSettings(); });
chatFilterToggle.addEventListener("change", () => Game.setChatFilter(chatFilterToggle.checked));
cameraZoomToggle.addEventListener("change", () => Game.setCameraZoom(cameraZoomToggle.checked));
soundsToggle.addEventListener("change", () => Game.setSounds(soundsToggle.checked));
settingsBackToLobby.addEventListener("click", () => { Network.send({ type: "back_to_lobby" }); Game.hideSettings(); });
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") Game.sendChat();
  if (event.key === "Escape") chatInput.blur();
  event.stopPropagation();   // typing never reaches the game's key handlers
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { Game.hideHelp(); Game.hideSettings(); Game.hideInvite(); Game.hideRoomList(); Game.cancelPlacement(); }
  if ((event.key === "e" || event.key === "E") && Game.pending && !event.target.matches("input, textarea, select")) Game.confirmPlacement();
  if ((event.key === "q" || event.key === "Q") && !event.target.matches("input, textarea, select")) Game.rotateItem(-1);   // turn left
  if ((event.key === "r" || event.key === "R") && !event.target.matches("input, textarea, select")) { Game.rotateItem(1); Game.resetCharacter(); }   // build: turn right; run: back to the start
  // "/" or "T" opens the chat when you are in a room and not already typing somewhere. If the chat
  // was minimized it pops open first, so you land in the box and can type at once.
  if ((event.key === "/" || event.key === "t" || event.key === "T") && Game.inRoom && !event.target.matches("input, textarea, select")) {
    if (chatBox.classList.contains("minimized")) Game.setChatMinimized(false);
    chatInput.focus();
    event.preventDefault();
  }
});
Game.loadPreferences();
// Tap the course to set your item down; drag to move it; ✓ or E to confirm; ✕ or Escape to cancel.
let pointerHeld = false;
let lastTap = { x: -1, y: -1, at: 0 };   // for double-tap placing
canvas.addEventListener("pointerdown", (event) => {
  if (Game.mode === "editor") { Editor.pointer(event, "down"); return; }
  pointerHeld = true;
  if (Game.beginStroke(event.clientX, event.clientY)) return;   // pencil in hand during a run
  // Tap a tile once to put the ghost there; tap the same tile again within 0.4 s to confirm.
  const tile = Game.tileAt(event.clientX, event.clientY);
  const twice = tile.x === lastTap.x && tile.y === lastTap.y && event.timeStamp - lastTap.at < 400;
  lastTap = { x: tile.x, y: tile.y, at: event.timeStamp };
  if (twice && Game.pending && Game.pending.x === tile.x && Game.pending.y === tile.y) { Game.confirmPlacement(); return; }
  Game.setPending(event.clientX, event.clientY); Game.placeTrap(event.clientX, event.clientY);
});
canvas.addEventListener("pointermove", (event) => {
  if (Game.mode === "editor") { Editor.pointer(event, "move"); return; }
  if (pointerHeld && Game._stroke) Game.extendStroke(event.clientX, event.clientY);
  else if (pointerHeld && Game.pending) Game.setPending(event.clientX, event.clientY);
});
window.addEventListener("pointerup", (event) => { if (Game.mode === "editor") { Editor.pointer(event, "up"); return; } pointerHeld = false; Game.endStroke(); });
document.getElementById("place-ok").addEventListener("click", () => Game.confirmPlacement());
document.getElementById("place-left").addEventListener("click", () => Game.rotateItem(-1));
document.getElementById("place-right").addEventListener("click", () => Game.rotateItem(1));
document.getElementById("place-cancel").addEventListener("click", () => Game.cancelPlacement());

// The canvas only picks up a web font once the browser has loaded it, so ask for both now.
if (document.fonts) { document.fonts.load("16px Fredoka"); document.fonts.load("16px 'Baloo 2'"); }
// Phones sometimes report the screen size wrong on first load (it only comes right after the phone
// is rotated), so on touch screens the course box is measured and sized here instead of trusting
// CSS units alone. The course keeps its 16:9 shape and is as big as fits. The shortest height seen
// for each screen width is remembered, so the browser bar sliding away on a touch never resizes it.
const fitCourseToScreen = (fresh) => {
  if (!matchMedia("(pointer: coarse)").matches) return;
  const view = window.visualViewport;
  const sw = Math.round(view ? view.width : innerWidth), sh = Math.round(view ? view.height : innerHeight);
  if (!sw || !sh) return;
  Game._screenHeights = Game._screenHeights || {};
  // Normally we keep the shortest height seen at this width, so the browser bar sliding away does
  // not resize the course. After a rotation the screen is a genuinely new shape, so we take each
  // reading as it comes ("fresh") until it settles: phones report the old size for a moment, and
  // remembering that stale number was leaving the layout wrong on the way back to upright.
  const shortest = Game._screenHeights[sw] = fresh ? sh : Math.min(Game._screenHeights[sw] || Infinity, sh);
  const w = Math.min(sw, Math.round(shortest * 16 / 9)), h = Math.min(shortest, Math.round(sw * 9 / 16));
  gameWrap.style.width = w + "px";
  gameWrap.style.height = h + "px";
  document.documentElement.style.height = sh + "px";
  document.body.style.height = sh + "px";
};
// A plain resize is the browser bar coming or going: keep the shortest height.
window.addEventListener("resize", () => fitCourseToScreen());
if (window.visualViewport) window.visualViewport.addEventListener("resize", () => fitCourseToScreen());
// A rotation is a new screen: forget what we remembered and measure again as it settles.
const refitAfterTurn = () => {
  Game._screenHeights = {};
  for (const delay of [0, 60, 200, 500, 1200]) setTimeout(() => fitCourseToScreen(true), delay);
};
window.addEventListener("orientationchange", refitAfterTurn);
fitCourseToScreen(true);
for (const delay of [50, 300, 1000, 2500]) setTimeout(() => fitCourseToScreen(true), delay);   // late-reporting phones

Game.buildSwatches();
Game.buildMapButtons();
Game.start();

// ---- Page-open intro ----
// <body> starts with the "intro" class (see index.html): the logo pops in big at the centre and the
// menu is held invisible. Removing the class lets the logo slide to the top-left (a CSS transition)
// and the menu fade in. People who asked their device for less motion skip straight to the
// finished layout.
(function runMenuIntro() {
  const skip = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finish = () => document.body.classList.remove("intro");
  if (skip) finish();
  else setTimeout(finish, 2400);   // 0.6s pop + a good look at the big logo, then the slide begins
})();

// Spectating: Tab or the arrow keys switch between the runners still going, Esc goes back to the whole group,
// and tapping the banner switches on a phone.
window.addEventListener("keydown", (event) => {
  if (!Game.isWatching() || event.target.matches("input, textarea, select")) return;
  if (event.key === "Tab" || event.key === "ArrowRight") { Game.cycleWatch(1); event.preventDefault(); }
  else if (event.key === "ArrowLeft") { Game.cycleWatch(-1); event.preventDefault(); }
  else if (event.key === "Escape") Game.watching = null;
});
spectateBanner.addEventListener("click", () => Game.cycleWatch(1));