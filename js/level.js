// ------------------------------------------------------------
// level.js
// Where everything sits. The level is a grid of tiles, each
// TILE pixels wide. Thinking in tiles instead of pixels makes it
// much easier to place platforms (and later, traps).
// ------------------------------------------------------------

const TILE = 30;                 // 960 / 30 = 32 tiles across, 540 / 30 = 18 tiles down
const LEVEL_W = 960;
const LEVEL_H = 540;

// Helper: build a rectangle from tile coordinates.
// tileRect(col, row, colsWide, rowsTall)
function tileRect(col, row, cols = 1, rows = 1) {
  return { x: col * TILE, y: row * TILE, w: cols * TILE, h: rows * TILE };
}

// Each course has its own look. A "theme" is just the set of colors the
// drawing code uses, so two courses with the same shapes can feel different.
//   bg        the sky / background
//   grid      the faint tile lines
//   solid     platform body, solidTop its bright top edge
//   spike     spike color, spikeBase the strip along the bottom of the spikes
//   pole      the flagpole
//   dust      the puffs kicked up when a runner moves or lands
// Random background decoration for the title screen, picked to suit the theme.
function makeScenery(themeName) {
  const daylight = ["meadow", "ocean", "candy", "dune"].includes(themeName);
  const items = [];
  if (!daylight && themeName !== "storm") for (let i = 0; i < 45; i++) items.push({ kind: "star", x: Math.random() * LEVEL_W, y: Math.random() * LEVEL_H * 0.65, r: 0.6 + Math.random() * 1.4, phase: Math.random() * Math.PI * 2 });
  items.push({ kind: daylight ? "sun" : "moon", x: 80 + Math.random() * (LEVEL_W - 160), y: 50 + Math.random() * 80, r: 18 + Math.random() * 10, tint: themeName === "lava" ? "#ff5a3c" : null });
  if (daylight || themeName === "frost") for (let i = 0; i < 4; i++) items.push({ kind: "cloud", x: Math.random() * LEVEL_W, y: 40 + Math.random() * 150, w: 60 + Math.random() * 60, speed: 6 + Math.random() * 10, pink: themeName === "candy" });
  if (themeName === "midnight") {
    // A city: two rows of dark towers with lit windows, and a shooting star now and then.
    for (let layer = 0; layer < 2; layer++) for (let x = -20; x < LEVEL_W; x += 50 + Math.random() * 40) items.push({ kind: "building", layer, x, w: 34 + Math.random() * 36, h: 70 + Math.random() * (layer ? 160 : 110), seed: Math.random() * 100 });
    items.push({ kind: "shooting", period: 5 + Math.random() * 4, offset: Math.random() * 5 });
  } else if (themeName === "ocean") {
    items.push({ kind: "waves", layer: 0, seed: Math.random() * 100 }, { kind: "waves", layer: 1, seed: Math.random() * 100 });
    items.push({ kind: "boat", x: 120 + Math.random() * (LEVEL_W - 240), speed: 8 + Math.random() * 8 });
    for (let i = 0; i < 3; i++) items.push({ kind: "gull", x: Math.random() * LEVEL_W, y: 60 + Math.random() * 120, speed: 20 + Math.random() * 20, phase: Math.random() * 6 });
  } else if (themeName === "lava") {
    items.push({ kind: "volcano", x: 200 + Math.random() * (LEVEL_W - 400), w: 260 + Math.random() * 120, h: 160 + Math.random() * 80 });
    for (let i = 0; i < 26; i++) items.push({ kind: "ember", x: Math.random() * LEVEL_W, speed: 18 + Math.random() * 30, phase: Math.random() * 100, r: 1 + Math.random() * 1.6 });
    items.push({ kind: "hills", layer: 1, seed: Math.random() * 100 });
  } else if (themeName === "graveyard") {
    // Leaning headstones and bare trees under a low mist. Three of the graves are not resting:
    // something climbs out, stands a while, then sinks back. Ghosts and bats cross overhead.
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    for (let i = 0; i < 2; i++) items.push({ kind: "deadtree", x: 70 + Math.random() * (LEVEL_W - 140), h: 90 + Math.random() * 70 });
    const stones = [];
    for (let i = 0; i < 9; i++) {
      const stone = { kind: "gravestone", x: 20 + Math.random() * (LEVEL_W - 40), h: 26 + Math.random() * 26, cross: Math.random() < 0.35, lean: (Math.random() - 0.5) * 0.24 };
      stones.push(stone); items.push(stone);
    }
    for (const stone of stones.slice(0, 3)) items.push({ kind: "riser", x: stone.x + 17, who: Math.random() < 0.5 ? "zombie" : "skeleton", h: 44 + Math.random() * 14, period: 7 + Math.random() * 5, offset: Math.random() * 10 });
    for (let i = 0; i < 3; i++) items.push({ kind: "mist", y: 380 + i * 45, speed: 4 + Math.random() * 7, seed: Math.random() * 400 });
    for (let i = 0; i < 3; i++) items.push({ kind: "ghost", x: Math.random() * LEVEL_W, y: 150 + Math.random() * 200, speed: 14 + Math.random() * 16, phase: Math.random() * 6, size: 16 + Math.random() * 10 });
    for (let i = 0; i < 5; i++) items.push({ kind: "bat", x: Math.random() * LEVEL_W, y: 60 + Math.random() * 180, speed: 26 + Math.random() * 30, phase: Math.random() * 6, size: 5 + Math.random() * 4 });
  } else if (themeName === "storm") {
    // Rain falling through a dark sky, with the whole thing lighting up now and then.
    for (let i = 0; i < 4; i++) items.push({ kind: "cloud", x: Math.random() * LEVEL_W, y: 30 + Math.random() * 90, w: 90 + Math.random() * 70, speed: 14 + Math.random() * 12, dark: true });
    for (let i = 0; i < 70; i++) items.push({ kind: "rain", x: Math.random() * LEVEL_W, y: Math.random() * LEVEL_H, len: 8 + Math.random() * 10, speed: 420 + Math.random() * 260 });
    items.push({ kind: "hills", layer: 1, seed: Math.random() * 100 });
    items.push({ kind: "lightning", period: 4 + Math.random() * 5, offset: Math.random() * 5 });
  } else if (themeName === "swamp") {
    // Fireflies drifting between hanging vines, with mist rolling across.
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    for (let i = 0; i < 7; i++) items.push({ kind: "vine", x: 30 + Math.random() * (LEVEL_W - 60), len: 60 + Math.random() * 150, phase: Math.random() * 6 });
    for (let i = 0; i < 3; i++) items.push({ kind: "mist", y: 250 + i * 70, speed: 5 + Math.random() * 8, seed: Math.random() * 300 });
    for (let i = 0; i < 22; i++) items.push({ kind: "firefly", x: Math.random() * LEVEL_W, y: 120 + Math.random() * 320, r: 1.2 + Math.random() * 1.6, phase: Math.random() * 100, drift: 8 + Math.random() * 14 });
  } else if (themeName === "dune") {
    // A pyramid over rolling sand, with the wind streaming past.
    items.push({ kind: "pyramid", x: 140 + Math.random() * (LEVEL_W - 280), w: 200 + Math.random() * 140, h: 130 + Math.random() * 70 });
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    for (let i = 0; i < 30; i++) items.push({ kind: "sandwind", x: Math.random() * LEVEL_W, y: 110 + Math.random() * 330, len: 14 + Math.random() * 26, speed: 40 + Math.random() * 60, phase: Math.random() * 100 });
  } else if (themeName === "aurora") {
    // Curtains of light swaying over a frozen ridge.
    for (let i = 0; i < 4; i++) items.push({ kind: "aurora", x: 60 + i * (LEVEL_W / 4) + Math.random() * 60, w: 130 + Math.random() * 120, hue: 140 + Math.random() * 140, phase: Math.random() * 100, speed: 0.25 + Math.random() * 0.3 });
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    } else if (themeName === "northpole") {
    // The North Pole at night: northern lights over snowy hills, pine trees, an igloo, the striped pole with its sign,
    // Santa's workshop with its chimney smoking, and snow drifting down.
    for (let i = 0; i < 4; i++) items.push({ kind: "aurora", x: 60 + i * (LEVEL_W / 4) + Math.random() * 60, w: 130 + Math.random() * 120, hue: 110 + Math.random() * 120, phase: Math.random() * 100, speed: 0.25 + Math.random() * 0.2 });
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    items.push({ kind: "workshop", x: 700 + Math.random() * 90 }, { kind: "polesign", x: 440 + Math.random() * 60, h: 84 }, { kind: "igloo", x: 90 + Math.random() * 40, h: 34 });
    for (let i = 0; i < 6; i++) items.push({ kind: "pine", x: 20 + Math.random() * (LEVEL_W - 40), h: 56 + Math.random() * 44 });
    for (let i = 0; i < 80; i++) items.push({ kind: "snowfall", x: Math.random() * LEVEL_W, y: Math.random() * LEVEL_H, speed: 22 + Math.random() * 38, phase: Math.random() * 6, r: 1 + Math.random() * 1.6 });
  } else if (themeName === "candy") {
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    for (let i = 0; i < 6; i++) items.push({ kind: "lollipop", x: 20 + Math.random() * (LEVEL_W - 40), h: 40 + Math.random() * 60, hue: Math.random() * 360 });
  } else {
    items.push({ kind: "hills", layer: 0, seed: Math.random() * 100 }, { kind: "hills", layer: 1, seed: Math.random() * 100 });
    const prop = { meadow: "tree", rust: "cactus", frost: "crystal", grotto: "crystal", neon: "tower", dusk: "tower", ash: "stump", christmas: "tree", newyear: "tower"}[themeName] || "stump";
    for (let i = 0; i < 6; i++) items.push({ kind: prop, x: 20 + Math.random() * (LEVEL_W - 40), h: 30 + Math.random() * 60 });
  }
  return items;
}

const THEMES = {
  neon:   { bg: "#0b0b14", grid: "rgba(255,255,255,0.04)", solid: "#1c1c2e", solidTop: "#4df0ff", spike: "#ff3c78", spikeBase: "#ffb3c9", pole: "#ffffff", dust: "rgba(200,200,230,0.7)" },
  rust:   { bg: "#171008", grid: "rgba(255,180,80,0.05)",  solid: "#3a2414", solidTop: "#ff8c1a", spike: "#d8dde3", spikeBase: "#8a949e", pole: "#e8e8ff", dust: "rgba(255,190,120,0.6)" },
  dusk:   { bg: "#160f24", grid: "rgba(255,255,255,0.04)", solid: "#2d2044", solidTop: "#c98bff", spike: "#ffb830", spikeBase: "#ffe0a0", pole: "#ffffff", dust: "rgba(220,200,255,0.6)" },
  grotto: { bg: "#06202a", grid: "rgba(120,220,220,0.05)", solid: "#1e3d45", solidTop: "#6fd3c8", spike: "#ff8a5c", spikeBase: "#ffc9b3", pole: "#dffbf7", dust: "rgba(160,220,220,0.5)" },
  ash:    { bg: "#1c1a1a", grid: "rgba(255,120,60,0.05)",  solid: "#3a3232", solidTop: "#ff5a1f", spike: "#ffb347", spikeBase: "#ffe0b3", pole: "#e8e8ff", dust: "rgba(140,140,140,0.7)" },
  meadow: { bg: "#9ad7f5", grid: "rgba(0,0,0,0.04)",       solid: "#6b4a2b", solidTop: "#7ed957", spike: "#3b2a1a", spikeBase: "#5a3d24", pole: "#3b2a1a", dust: "rgba(120,90,50,0.6)" },
  frost:  { bg: "#0e1a2e", grid: "rgba(200,230,255,0.05)", solid: "#24405f", solidTop: "#dff6ff", spike: "#bfe9ff", spikeBase: "#ffffff", pole: "#ffffff", dust: "rgba(230,245,255,0.7)" },
  midnight: { bg: "#070b1a", grid: "rgba(120,140,255,0.05)", solid: "#1a2040", solidTop: "#ffd23c", spike: "#ff8fb0", spikeBase: "#ffd6e6", pole: "#ffffff", dust: "rgba(200,200,255,0.6)" },
  ocean:  { bg: "#8fd3ff", grid: "rgba(0,60,120,0.05)",     solid: "#c9a56a", solidTop: "#ffe9b8", spike: "#2f4fa0", spikeBase: "#a8c8ff", pole: "#2f4fa0", dust: "rgba(255,240,200,0.7)" },
  lava:   { bg: "#1a0606", grid: "rgba(255,90,60,0.06)",    solid: "#3d1a14", solidTop: "#ff8c1a", spike: "#ffd23c", spikeBase: "#fff0b0", pole: "#ffe9b8", dust: "rgba(255,150,80,0.6)" },
  graveyard: { bg: "#0a0e12", grid: "rgba(200,220,210,0.04)", solid: "#1e262b", solidTop: "#b8c6c0", spike: "#9be89b", spikeBase: "#d8ffd8", pole: "#e8f0ea", dust: "rgba(180,200,190,0.5)" },
  storm:  { bg: "#0d1220", grid: "rgba(180,200,255,0.05)", solid: "#232c42", solidTop: "#9fd8ff", spike: "#ffe066", spikeBase: "#fff3b0", pole: "#ffffff", dust: "rgba(190,210,255,0.6)" },
  swamp:  { bg: "#0d1a12", grid: "rgba(120,255,170,0.05)", solid: "#22402c", solidTop: "#7ee08a", spike: "#c9f24a", spikeBase: "#e8ffb0", pole: "#dfffe8", dust: "rgba(150,220,170,0.5)" },
  dune:   { bg: "#f0c27a", grid: "rgba(120,60,0,0.05)",    solid: "#8a5a2b", solidTop: "#ffd9a0", spike: "#4a2c10", spikeBase: "#8a5a2b", pole: "#4a2c10", dust: "rgba(255,220,170,0.8)" },
  aurora: { bg: "#050a18", grid: "rgba(120,255,220,0.05)", solid: "#132437", solidTop: "#7cf5d0", spike: "#ff7ad9", spikeBase: "#ffd0f0", pole: "#eafff8", dust: "rgba(140,255,230,0.6)" },
  candy:  { bg: "#ffd6ec", grid: "rgba(160,60,120,0.06)",   solid: "#ff8fb0", solidTop: "#ffffff", spike: "#7b3fe4", spikeBase: "#d9b8ff", pole: "#7b3fe4", dust: "rgba(255,255,255,0.8)" },
  christmas: { bg: "#0b2a1e", grid: "rgba(255,255,255,0.05)", solid: "#7a1f2b", solidTop: "#f5fff7", spike: "#ff4d4d", spikeBase: "#ffffff", pole: "#ffd23c", dust: "rgba(255,255,255,0.8)", deco: "christmas" },
  newyear:   { bg: "#0a0620", grid: "rgba(255,215,0,0.05)",  solid: "#2a1450", solidTop: "#ffd700", spike: "#d8dde8", spikeBase: "#ffffff", pole: "#ffd700", dust: "rgba(255,215,0,0.7)", deco: "newyear" },
  northpole: { bg: "#0b1a3a", grid: "rgba(220,240,255,0.05)", solid: "#2f4f7a", solidTop: "#ffffff", spike: "#ff4d4d", spikeBase: "#ffffff", pole: "#ff4d4d", dust: "rgba(255,255,255,0.8)", deco: "christmas" },
};

// A placed Mover block slides this far to the right and back, taking this long per round trip.
const MOVER_DX = 60;
const MOVER_PERIOD = 3;
const SPRING_COOLDOWN = 2;   // seconds a spring rests after launching someone
const BELT_SPEED = 130;      // how fast a Conveyor Belt carries you (px/s)
const FAN_LIFT = 4 * 30;     // how high a Fan's updraft reaches (px)
const GENERATOR_ON = 3;      // seconds a Generator runs before it rests
const GENERATOR_OFF = 2;     // seconds it rests before starting again
const GENERATOR_MAX = 3;     // most Generators that can feed one fan or spring
const PLANK_TILES = 3;   // a placed Plank is three tiles wide
const BELT_MIN_TILES = 2, BELT_MAX_TILES = 5;   // a Conveyor Belt is somewhere between these
// How long the belt on a given card is. Worked out from the round and the card's place on the
// table, so every player's screen and the server all arrive at the same length with nothing sent.
function beltTiles(round, slot) {
  const span = BELT_MAX_TILES - BELT_MIN_TILES + 1;
  const seed = (Number(round) || 1) * 7 + (Number(slot) || 0) * 3;
  return BELT_MIN_TILES + (seed % span);
}

const LEVELS = [
  {
    name: "Neon Ascent",
    theme: THEMES.neon,
    solids: [
      tileRect(0, 16, 32, 2), tileRect(6, 13, 3, 1),
      tileRect(11, 11, 3, 1), tileRect(16, 9, 4, 1),
      tileRect(22, 12, 3, 1), tileRect(27, 10, 3, 1),
    ],
    hazards: [
      tileRect(4, 15, 2, 1), tileRect(9, 15, 2, 1),
      tileRect(14, 10, 2, 1), tileRect(20, 15, 2, 1),
      tileRect(25, 15, 2, 1),
    ],
    start: { x: 2 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(28, 8, 1, 2),
  },
  {
    name: "The Gauntlet",
    theme: THEMES.rust,
    solids: [
      tileRect(0, 16, 5, 2), tileRect(7, 16, 4, 2),
      tileRect(13, 14, 3, 1), tileRect(18, 11, 4, 1),
      tileRect(24, 14, 3, 1), tileRect(29, 10, 3, 1),
    ],
    hazards: [
      tileRect(5, 17, 2, 1), tileRect(11, 15, 2, 1),
      tileRect(16, 15, 2, 1), tileRect(22, 15, 2, 1),
      tileRect(27, 15, 2, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 8, 1, 2),
  },
  {
    name: "Last Light",
    theme: THEMES.dusk,
    solids: [
      tileRect(0, 16, 4, 2), tileRect(5, 13, 3, 1),
      tileRect(10, 15, 3, 1), tileRect(15, 12, 3, 1),
      tileRect(20, 9, 3, 1), tileRect(25, 12, 3, 1),
      tileRect(29, 8, 3, 1),
    ],
    hazards: [
      tileRect(3, 15, 2, 1), tileRect(8, 15, 2, 1),
      tileRect(13, 15, 2, 1), tileRect(18, 15, 2, 1),
      tileRect(23, 15, 2, 1), tileRect(28, 15, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 6, 1, 2),
  },
  {
    // Ground with spiked pits, and a ledge route up to a high flag.
    name: "Sunken Grotto",
    theme: THEMES.grotto,
    solids: [
      tileRect(0, 16, 7, 2), tileRect(9, 16, 4, 2),
      tileRect(15, 16, 5, 2), tileRect(22, 16, 10, 2),
      tileRect(5, 12, 3, 1), tileRect(12, 11, 3, 1),
      tileRect(19, 12, 3, 1), tileRect(26, 11, 4, 1),
    ],
    hazards: [
      tileRect(7, 17, 2, 1), tileRect(13, 17, 2, 1),
      tileRect(20, 17, 2, 1), tileRect(24, 15, 2, 1),
      tileRect(13, 10, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(28, 9, 1, 2),
  },
  {
    // Islands over lava. Miss a jump and you are gone. A drifting island bridges the middle.
    name: "Ashfall",
    theme: THEMES.ash,
    movers: [{ ...tileRect(8, 11, 2, 1), dx: 150, dy: 0, period: 4 }],
    solids: [
      tileRect(0, 16, 4, 2), tileRect(6, 15, 3, 1),
      tileRect(11, 13, 3, 1), tileRect(16, 16, 4, 2),
      tileRect(22, 13, 3, 1), tileRect(27, 15, 5, 3),
    ],
    hazards: [
      tileRect(4, 17, 2, 1), tileRect(9, 17, 2, 1),
      tileRect(14, 17, 2, 1), tileRect(20, 17, 2, 1),
      tileRect(25, 17, 2, 1), tileRect(18, 15, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 13, 1, 2),
  },
  {
    // Daylight. Thorn patches on the grass, and a staircase of ledges to the flag.
    name: "Sunny Meadow",
    theme: THEMES.meadow,
    solids: [
      tileRect(0, 16, 32, 2), tileRect(4, 13, 3, 1),
      tileRect(9, 11, 3, 1), tileRect(14, 13, 2, 1),
      tileRect(18, 10, 3, 1), tileRect(23, 12, 3, 1),
      tileRect(28, 9, 4, 1),
    ],
    hazards: [
      tileRect(7, 15, 2, 1), tileRect(12, 15, 3, 1),
      tileRect(17, 15, 2, 1), tileRect(22, 15, 2, 1),
      tileRect(27, 15, 3, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 7, 1, 2),
  },
  {
    // Icy steps over deep crevasses. A ledge rises and sinks over the middle gap.
    name: "Frostbite Ridge",
    theme: THEMES.frost,
    movers: [{ ...tileRect(10, 11, 2, 1), dx: 0, dy: 75, period: 3 }],
    solids: [
      tileRect(0, 16, 5, 2), tileRect(7, 14, 3, 1),
      tileRect(12, 16, 4, 2), tileRect(18, 14, 2, 1),
      tileRect(22, 12, 3, 1), tileRect(27, 14, 5, 4),
    ],
    hazards: [
      tileRect(5, 17, 2, 1), tileRect(10, 17, 2, 1),
      tileRect(16, 17, 2, 1), tileRect(20, 17, 2, 1),
      tileRect(25, 17, 2, 1), tileRect(13, 15, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 12, 1, 2),
  },
  {
    // Wall-jump course. Duck under the floating pillar into a three-tile shaft, bounce wall to
    // wall up to the roof, then hop the high ledges to a flag near the top of the screen.
    name: "Chimney Climb",
    theme: THEMES.dusk,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(9, 3, 2, 10), tileRect(14, 3, 2, 13),          // the chimney: floating left pillar, full right pillar
      tileRect(18, 6, 2, 1), tileRect(22, 5, 3, 1), tileRect(26, 4, 2, 1), tileRect(29, 4, 3, 1),
    ],
    hazards: [
      tileRect(5, 15, 2, 1), tileRect(18, 15, 2, 1), tileRect(24, 15, 2, 1),
      tileRect(23, 4, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 2, 1, 2),
  },
  {
    // Wall-jump course. Thin frozen towers over a bed of icicles: hop top to top, or slide
    // down a face and kick off it to save yourself. A sliding slab helps between two towers.
    name: "Tower Hop",
    theme: THEMES.frost,
    movers: [{ ...tileRect(11, 14, 2, 1), dx: 30, dy: 0, period: 2.5 }],
    solids: [
      tileRect(0, 16, 4, 2), tileRect(28, 16, 4, 2),
      tileRect(6, 10, 1, 6), tileRect(10, 8, 1, 8), tileRect(14, 11, 1, 5),
      tileRect(18, 8, 1, 8), tileRect(22, 10, 1, 6), tileRect(26, 9, 1, 7),
    ],
    hazards: [tileRect(4, 17, 24, 1)],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 14, 1, 2),
  },
  {
    // Wall-jump course. Start high, drop down a well (slide the right-hand wall: the left
    // side lands on a spike), cross the cave floor, then climb the second well to the flag.
    name: "The Well",
    theme: THEMES.grotto,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(0, 4, 5, 1), tileRect(4, 5, 1, 10), tileRect(8, 2, 2, 13),    // start ledge and the first well
      tileRect(20, 2, 2, 11), tileRect(25, 2, 2, 14),                        // the second well (walk in under the left wall)
      tileRect(28, 3, 4, 1),
    ],
    hazards: [
      tileRect(5, 15, 1, 1), tileRect(11, 15, 2, 1), tileRect(16, 15, 2, 1),
    ],
    start: { x: 1 * TILE, y: 4 * TILE - 26 },
    flag: tileRect(30, 1, 1, 2),
  },
  {
    // Rooftops at night. Wide buildings with deadly alleys between them, and a window-cleaning
    // cradle sliding across one alley.
    name: "Skyline",
    theme: THEMES.neon,
    movers: [{ ...tileRect(9, 13, 2, 1), dx: 90, dy: 0, period: 3.5 }],
    solids: [
      tileRect(0, 14, 4, 4), tileRect(6, 12, 3, 6), tileRect(11, 15, 3, 3),
      tileRect(16, 12, 3, 6), tileRect(21, 13, 3, 5), tileRect(26, 10, 6, 8),
    ],
    hazards: [
      tileRect(4, 17, 2, 1), tileRect(9, 17, 2, 1), tileRect(14, 17, 2, 1),
      tileRect(19, 17, 2, 1), tileRect(24, 17, 2, 1),
      tileRect(12, 14, 1, 1), tileRect(27, 9, 1, 1),
    ],
    start: { x: 1 * TILE, y: 14 * TILE - 26 },
    flag: tileRect(30, 8, 1, 2),
  },
  {
    // Daylight. Tall hedges to vault (a wall jump makes it easy), thorns on the grass behind them.
    name: "Hedge Maze",
    theme: THEMES.meadow,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(6, 12, 1, 4), tileRect(12, 12, 1, 4), tileRect(18, 12, 1, 4), tileRect(24, 12, 1, 4),
      tileRect(8, 10, 2, 1), tileRect(14, 9, 2, 1), tileRect(20, 10, 2, 1), tileRect(27, 8, 3, 1),
    ],
    hazards: [
      tileRect(9, 15, 2, 1), tileRect(15, 15, 2, 1), tileRect(21, 15, 2, 1),
      tileRect(28, 7, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 14, 1, 2),
  },
  {
    // Start high on a ledge and work your way DOWN to a flag on the floor. Falling is fine;
    // where you land is the problem.
    name: "Deep Drop",
    theme: THEMES.ash,
    solids: [
      tileRect(0, 16, 32, 2), tileRect(0, 3, 4, 1),
      tileRect(6, 6, 3, 1), tileRect(11, 8, 3, 1), tileRect(7, 11, 2, 1),
      tileRect(13, 13, 3, 1), tileRect(19, 10, 3, 1), tileRect(24, 13, 3, 1),
    ],
    hazards: [
      tileRect(4, 15, 3, 1), tileRect(10, 15, 3, 1), tileRect(17, 15, 3, 1),
      tileRect(22, 15, 2, 1), tileRect(27, 15, 2, 1), tileRect(12, 7, 1, 1),
    ],
    start: { x: 1 * TILE, y: 3 * TILE - 26 },
    flag: tileRect(30, 14, 1, 2),
  },
  {
    // Two cliffs and nothing between them but a pit of spikes and one tiny stump. No jump
    // reaches across: the room has to build a way over with movers, springs, pencils...
    name: "The Chasm",
    theme: THEMES.rust,
    solids: [
      tileRect(0, 12, 6, 6), tileRect(26, 12, 6, 6), tileRect(15, 15, 2, 1),
    ],
    hazards: [tileRect(6, 17, 20, 1)],
    start: { x: 1 * TILE, y: 12 * TILE - 26 },
    flag: tileRect(30, 10, 1, 2),
  },
  {
    // Spawn bottom-RIGHT and climb leftwards to a flag in the top-left corner.
    name: "Leftward Peak",
    theme: THEMES.dusk,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(24, 13, 3, 1), tileRect(19, 11, 2, 1), tileRect(14, 9, 3, 1),
      tileRect(9, 7, 2, 1), tileRect(4, 5, 3, 1), tileRect(0, 3, 3, 1),
    ],
    hazards: [
      tileRect(20, 15, 2, 1), tileRect(12, 15, 2, 1), tileRect(6, 15, 2, 1), tileRect(15, 8, 1, 1),
    ],
    start: { x: 29 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(1, 1, 1, 2),
  },
  {
    // Spawn top-RIGHT on a cave shelf and drop leftwards, step by step, to a flag on the floor.
    name: "Undertow",
    theme: THEMES.grotto,
    solids: [
      tileRect(0, 16, 32, 2), tileRect(26, 2, 6, 1),
      tileRect(21, 5, 3, 1), tileRect(16, 8, 2, 1), tileRect(11, 10, 3, 1), tileRect(6, 13, 2, 1),
    ],
    hazards: [
      tileRect(4, 15, 2, 1), tileRect(9, 15, 3, 1), tileRect(14, 15, 2, 1),
      tileRect(19, 15, 2, 1), tileRect(24, 15, 3, 1),
    ],
    start: { x: 29 * TILE, y: 2 * TILE - 26 },
    flag: tileRect(1, 14, 1, 2),
  },
  {
    // BIG course (48 x 27 tiles, drawn zoomed out). A canyon of spikes in the middle with a
    // climbing arc of ledges over it, towers at either side, and a drifting slab down low.
    name: "Grand Ravine",
    theme: THEMES.rust,
    cols: 48, rows: 27,
    solids: [
      tileRect(0, 25, 48, 2),
      tileRect(4, 18, 2, 7), tileRect(42, 18, 2, 7),
      tileRect(6, 12, 3, 1), tileRect(41, 12, 3, 1),
      tileRect(10, 20, 3, 1), tileRect(15, 17, 3, 1), tileRect(20, 14, 3, 1), tileRect(24, 11, 4, 1),
      tileRect(29, 14, 3, 1), tileRect(34, 17, 3, 1), tileRect(38, 20, 3, 1),
    ],
    hazards: [
      tileRect(16, 24, 16, 1), tileRect(22, 13, 1, 1), tileRect(35, 16, 1, 1), tileRect(8, 24, 2, 1), tileRect(37, 24, 2, 1),
    ],
    movers: [{ ...tileRect(20, 22, 3, 1), dx: 150, dy: 0, period: 4 }],
    start: { x: 1 * TILE, y: 25 * TILE - 26 },
    flag: tileRect(45, 23, 1, 2),
  },
  {
    // NO FLOOR. Nothing but ledges over the void: every step is a jump, and a fall is the end.
    name: "Void Hop",
    theme: THEMES.midnight,
    solids: [
      tileRect(0, 14, 3, 1), tileRect(5, 13, 2, 1), tileRect(9, 11, 2, 1), tileRect(13, 13, 3, 1),
      tileRect(18, 10, 2, 1), tileRect(22, 12, 2, 1), tileRect(26, 9, 2, 1), tileRect(29, 11, 3, 1),
    ],
    hazards: [tileRect(14, 12, 1, 1), tileRect(23, 11, 1, 1)],
    start: { x: 1 * TILE, y: 14 * TILE - 26 },
    flag: tileRect(30, 9, 1, 2),
  },
  {
    // NO FLOOR. Puffs of cloud over the sea, a sliding one in the middle.
    name: "Cloud Steps",
    theme: THEMES.ocean,
    solids: [
      tileRect(0, 15, 3, 1), tileRect(4, 12, 2, 1), tileRect(8, 14, 2, 1), tileRect(12, 11, 2, 1),
      tileRect(15, 13, 2, 1), tileRect(19, 11, 3, 1), tileRect(24, 8, 2, 1), tileRect(27, 11, 2, 1), tileRect(30, 9, 2, 1),
    ],
    hazards: [tileRect(20, 10, 1, 1), tileRect(9, 13, 1, 1)],
    movers: [{ ...tileRect(15, 8, 2, 1), dx: 90, dy: 0, period: 3 }],
    start: { x: 1 * TILE, y: 15 * TILE - 26 },
    flag: tileRect(30, 7, 1, 2),
  },
  {
    // NO FLOOR, BIG (48 x 27). A long chain of star-lit ledges across the dark; miss one and you are gone.
    name: "Star Leap",
    theme: THEMES.dusk,
    cols: 48, rows: 27,
    solids: [
      tileRect(0, 20, 3, 1), tileRect(5, 18, 2, 1), tileRect(9, 16, 2, 1), tileRect(13, 19, 3, 1), tileRect(18, 16, 2, 1),
      tileRect(22, 13, 2, 1), tileRect(26, 16, 3, 1), tileRect(31, 13, 2, 1), tileRect(35, 14, 2, 1), tileRect(39, 11, 2, 1), tileRect(43, 13, 3, 1),
    ],
    hazards: [tileRect(14, 18, 1, 1), tileRect(27, 15, 1, 1), tileRect(36, 13, 1, 1)],
    movers: [{ ...tileRect(28, 9, 2, 1), dx: 120, dy: 0, period: 4 }],
    start: { x: 1 * TILE, y: 20 * TILE - 26 },
    flag: tileRect(44, 11, 1, 2),
  },
  {
    // EVENT-EXCLUSIVE course (64 x 36 tiles, drawn at half size). Only reached through the
    // "Rising Lava" course event. Lava climbs from the floor during every run: keep going up.
    // Three rounds instead of five. Players spawn spread along the ground floor (one spot each,
    // in join order, wrapping round if there are more players than spots).
    name: "Rising Lava",
    theme: THEMES.lava,
    cols: 64, rows: 36, ee: true, rounds: 3,
    lava: { top: 3 * TILE, seconds: 55 },
    solids: [
      tileRect(0, 34, 64, 2), tileRect(0, 8, 1, 26), tileRect(63, 8, 1, 26),
      tileRect(6, 31, 6, 1), tileRect(24, 31, 6, 1), tileRect(42, 31, 6, 1),
      tileRect(15, 28, 6, 1), tileRect(33, 28, 6, 1), tileRect(51, 28, 6, 1),
      tileRect(6, 25, 6, 1), tileRect(24, 25, 6, 1), tileRect(42, 25, 6, 1),
      tileRect(15, 22, 6, 1), tileRect(33, 22, 6, 1), tileRect(51, 22, 6, 1),
      tileRect(6, 19, 6, 1), tileRect(24, 19, 6, 1), tileRect(42, 19, 6, 1),
      tileRect(15, 16, 6, 1), tileRect(33, 16, 6, 1), tileRect(51, 16, 6, 1),
      tileRect(6, 13, 6, 1), tileRect(24, 13, 6, 1), tileRect(42, 13, 6, 1),
      tileRect(15, 10, 6, 1), tileRect(33, 10, 6, 1), tileRect(51, 10, 6, 1),
      tileRect(6, 7, 6, 1), tileRect(42, 7, 6, 1), tileRect(24, 7, 6, 1),
      tileRect(30, 4, 4, 1),
    ],
    hazards: [
      // Thorns on the ledges: one row above whichever ledge they stand on.
      tileRect(9, 30, 1, 1), tileRect(26, 30, 1, 1), tileRect(46, 30, 1, 1),
      tileRect(35, 27, 1, 1), tileRect(19, 27, 1, 1),
      tileRect(44, 24, 1, 1), tileRect(7, 24, 1, 1),
      tileRect(17, 21, 1, 1), tileRect(34, 21, 1, 1), tileRect(52, 21, 1, 1),
      tileRect(27, 18, 1, 1), tileRect(10, 18, 1, 1), tileRect(45, 18, 1, 1),
      tileRect(53, 15, 1, 1), tileRect(16, 15, 1, 1),
      tileRect(8, 12, 1, 1), tileRect(26, 12, 1, 1),
      tileRect(36, 9, 1, 1), tileRect(17, 9, 1, 1),
      tileRect(44, 6, 1, 1),
      // Crumbling stepping stones hanging in the gaps between ledges: a quicker way up, but they
      // give way a moment after you land, and the lava is right behind you.
      { ...tileRect(22, 29, 1, 1), kind: "crumble" }, { ...tileRect(13, 23, 1, 1), kind: "crumble" },
      { ...tileRect(31, 26, 1, 1), kind: "crumble" }, { ...tileRect(40, 23, 1, 1), kind: "crumble" },
      { ...tileRect(49, 20, 1, 1), kind: "crumble" }, { ...tileRect(22, 14, 1, 1), kind: "crumble" },
      { ...tileRect(40, 11, 1, 1), kind: "crumble" }, { ...tileRect(31, 8, 1, 1), kind: "crumble" },
      // Springs to fling you up a level, and ice to make a ledge hard to stop on.
      { ...tileRect(10, 30, 1, 1), kind: "spring" }, { ...tileRect(37, 27, 1, 1), kind: "spring" },
      { ...tileRect(28, 12, 1, 1), kind: "spring" },
      { ...tileRect(18, 27, 1, 1), kind: "ice" }, { ...tileRect(45, 24, 1, 1), kind: "ice" },
      { ...tileRect(35, 15, 1, 1), kind: "ice" },
      // A belt that shoves you along the ledge, a fan lifting the right-hand corridor, and a
      // bumper to knock you off course on the way up.
      { ...tileRect(21, 25, 3, 1), kind: "belt", rot: 0 },
      { ...tileRect(58, 33, 1, 1), kind: "fan" },
      { ...tileRect(57, 20, 1, 1), kind: "bumper" },
    ],
    movers: [{ ...tileRect(12, 29, 3, 1), dx: 0, dy: -60, period: 3 }, { ...tileRect(21, 17, 3, 1), dx: 90, dy: 0, period: 4 }],
    start: { x: 2 * TILE, y: 34 * TILE - 26 },
    starts: [2, 12, 22, 32, 42, 52, 60].map((col) => ({ x: col * TILE, y: 34 * TILE - 26 })),
    flag: tileRect(32, 2, 1, 2),
  },
  {
    // A graveyard: headstone ledges to climb, thorns in the grass between them, and two grave slabs
    // that give way a moment after you stand on them.
    name: "Graveyard",
    theme: THEMES.graveyard,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(5, 14, 2, 1), tileRect(9, 12, 2, 1), tileRect(14, 13, 3, 1),
      tileRect(20, 11, 2, 1), tileRect(24, 13, 3, 1), tileRect(29, 14, 3, 1),
    ],
    hazards: [
      tileRect(7, 15, 2, 1), tileRect(17, 15, 2, 1), tileRect(26, 15, 2, 1),
      tileRect(15, 12, 1, 1), tileRect(25, 12, 1, 1),
      { ...tileRect(11, 13, 1, 1), kind: "crumble" }, { ...tileRect(22, 12, 1, 1), kind: "crumble" },
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 12, 1, 2),
  },
  {
    // HARD, BIG (48 x 27). A storm-lashed run: three holes in the floor with nothing under them,
    // crossed by sliding platforms or crumbling stones, and thorns on every tier.
    name: "Thunder Run",
    theme: THEMES.storm,
    cols: 48, rows: 27,
    hard: true,
    solids: [
      tileRect(0, 25, 12, 2), tileRect(17, 25, 9, 2), tileRect(31, 25, 8, 2), tileRect(43, 25, 5, 2),
      tileRect(6, 22, 3, 1), tileRect(20, 22, 3, 1), tileRect(34, 22, 3, 1), tileRect(44, 22, 3, 1),
      tileRect(11, 19, 3, 1), tileRect(24, 19, 3, 1), tileRect(37, 19, 3, 1),
      tileRect(17, 16, 3, 1), tileRect(30, 16, 3, 1),
    ],
    hazards: [
      tileRect(3, 24, 3, 1), tileRect(19, 24, 3, 1), tileRect(33, 24, 3, 1), tileRect(44, 24, 1, 1),
      tileRect(7, 21, 1, 1), tileRect(21, 21, 1, 1), tileRect(35, 21, 1, 1),
      tileRect(12, 18, 1, 1), tileRect(25, 18, 1, 1), tileRect(38, 18, 1, 1),
      { ...tileRect(13, 22, 2, 1), kind: "crumble" }, { ...tileRect(27, 22, 2, 1), kind: "crumble" },
      { ...tileRect(40, 22, 2, 1), kind: "crumble" },
    ],
    movers: [
      { ...tileRect(12, 23, 3, 1), dx: 90, dy: 0, period: 3 },
      { ...tileRect(26, 23, 3, 1), dx: 90, dy: 0, period: 3.5 },
      { ...tileRect(39, 23, 3, 1), dx: 60, dy: 0, period: 2.5 },
    ],
    start: { x: 1 * TILE, y: 25 * TILE - 26 },
    flag: tileRect(46, 23, 1, 2),
  },
  {
    // HARD. A bog: the floor is half gum, which drags you to a crawl and kills your jump, with
    // thorns in between. The ledges above are the quick way, if you can reach them.
    name: "The Bog",
    theme: THEMES.swamp,
    hard: true,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(6, 13, 3, 1), tileRect(12, 12, 3, 1), tileRect(19, 12, 3, 1),
      tileRect(25, 13, 3, 1), tileRect(29, 14, 3, 1),
    ],
    hazards: [
      tileRect(8, 15, 2, 1), tileRect(17, 15, 2, 1), tileRect(26, 15, 2, 1),
      tileRect(8, 12, 1, 1), tileRect(21, 11, 1, 1),
      { ...tileRect(4, 15, 1, 1), kind: "glue" }, { ...tileRect(5, 15, 1, 1), kind: "glue" },
      { ...tileRect(12, 15, 1, 1), kind: "glue" }, { ...tileRect(13, 15, 1, 1), kind: "glue" },
      { ...tileRect(21, 15, 1, 1), kind: "glue" }, { ...tileRect(22, 15, 1, 1), kind: "glue" },
      { ...tileRect(9, 13, 1, 1), kind: "crumble" }, { ...tileRect(16, 12, 1, 1), kind: "crumble" },
      { ...tileRect(23, 12, 1, 1), kind: "crumble" },
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 12, 1, 2),
  },
  {
    // HARD, BIG (48 x 27). The desert floor is a run of belts that shove you along, mostly straight
    // at a bank of thorns. A fan and a spring are the way out, if you time them.
    name: "Sandblast",
    theme: THEMES.dune,
    cols: 48, rows: 27,
    hard: true,
    solids: [
      tileRect(0, 25, 48, 2),
      tileRect(5, 22, 3, 1), tileRect(15, 22, 3, 1), tileRect(25, 22, 3, 1), tileRect(35, 22, 3, 1), tileRect(44, 22, 3, 1),
      tileRect(10, 19, 3, 1), tileRect(20, 19, 3, 1), tileRect(30, 19, 3, 1), tileRect(40, 19, 3, 1),
    ],
    hazards: [
      tileRect(13, 24, 2, 1), tileRect(27, 24, 2, 1),
      tileRect(6, 21, 1, 1), tileRect(26, 21, 1, 1), tileRect(41, 18, 1, 1),
      { ...tileRect(8, 24, 4, 1), kind: "belt", rot: 0 },
      { ...tileRect(22, 24, 4, 1), kind: "belt", rot: 0 },
      { ...tileRect(36, 24, 3, 1), kind: "belt", rot: 2 },
      { ...tileRect(18, 24, 1, 1), kind: "fan" },
      { ...tileRect(32, 24, 1, 1), kind: "spring" },
      { ...tileRect(12, 22, 2, 1), kind: "crumble" }, { ...tileRect(30, 22, 2, 1), kind: "crumble" },
    ],
    start: { x: 1 * TILE, y: 25 * TILE - 26 },
    flag: tileRect(46, 23, 1, 2),
  },
  {
    // HARD. Bands of thorns across the floor, and the only way over each is a ledge or a crumbling
    // stone. Land badly and you land on the needles.
    name: "Needle Alley",
    theme: THEMES.ash,
    hard: true,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(8, 13, 3, 1), tileRect(15, 11, 3, 1), tileRect(22, 13, 3, 1), tileRect(28, 14, 4, 1),
    ],
    hazards: [
      tileRect(4, 15, 3, 1), tileRect(11, 15, 3, 1), tileRect(18, 15, 3, 1), tileRect(25, 15, 2, 1),
      tileRect(9, 12, 1, 1), tileRect(23, 12, 1, 1),
      { ...tileRect(5, 13, 2, 1), kind: "crumble" }, { ...tileRect(12, 13, 2, 1), kind: "crumble" },
      { ...tileRect(19, 12, 2, 1), kind: "crumble" }, { ...tileRect(26, 13, 1, 1), kind: "crumble" },
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 12, 1, 2),
  },
  {
    // HARD, BIG (48 x 27 tiles). The floor has three holes with nothing under them. Ride a sliding
    // platform across, or trust a crumbling stone and be quick about it.
    name: "The Grinder",
    theme: THEMES.rust,
    cols: 48, rows: 27,
    hard: true,
    solids: [
      tileRect(0, 25, 10, 2), tileRect(15, 25, 7, 2), tileRect(27, 25, 7, 2), tileRect(39, 25, 9, 2),
      tileRect(6, 22, 3, 1), tileRect(17, 22, 3, 1), tileRect(29, 22, 3, 1), tileRect(41, 22, 3, 1),
      tileRect(11, 19, 3, 1), tileRect(23, 19, 3, 1), tileRect(35, 19, 3, 1),
      tileRect(17, 16, 3, 1), tileRect(29, 16, 3, 1),
    ],
    hazards: [
      tileRect(4, 24, 2, 1), tileRect(18, 24, 2, 1), tileRect(30, 24, 2, 1), tileRect(43, 24, 2, 1),
      tileRect(7, 21, 1, 1), tileRect(30, 21, 1, 1), tileRect(42, 21, 1, 1),
      { ...tileRect(12, 22, 2, 1), kind: "crumble" }, { ...tileRect(24, 22, 2, 1), kind: "crumble" },
      { ...tileRect(36, 22, 2, 1), kind: "crumble" },
    ],
    movers: [
      { ...tileRect(11, 23, 3, 1), dx: 90, dy: 0, period: 3 },
      { ...tileRect(23, 23, 3, 1), dx: 90, dy: 0, period: 3.5 },
      { ...tileRect(35, 23, 3, 1), dx: 90, dy: 0, period: 4 },
    ],
    start: { x: 1 * TILE, y: 25 * TILE - 26 },
    flag: tileRect(45, 23, 1, 2),
  },
  {
    // HARD, NO FLOOR. Every ledge is a four-tile jump from the last one, with thorns on the far end
    // of two of them. Crumbling stones sit in the gaps as an easier hop, if you keep moving.
    name: "Collapse",
    theme: THEMES.frost,
    hard: true,
    solids: [
      tileRect(0, 14, 3, 1), tileRect(7, 13, 3, 1), tileRect(13, 12, 3, 1),
      tileRect(19, 12, 3, 1), tileRect(25, 11, 3, 1), tileRect(29, 10, 3, 1),
    ],
    hazards: [
      tileRect(9, 12, 1, 1), tileRect(21, 11, 1, 1),
      { ...tileRect(4, 13, 1, 1), kind: "crumble" }, { ...tileRect(11, 12, 1, 1), kind: "crumble" },
      { ...tileRect(17, 11, 1, 1), kind: "crumble" }, { ...tileRect(23, 11, 1, 1), kind: "crumble" },
    ],
    start: { x: 0, y: 14 * TILE - 26 },
    flag: tileRect(30, 8, 1, 2),
  },
  {
    // BIG course (48 x 27 tiles) with an UNDERGROUND ROUTE. The surface is a slow slog of walls
    // and spike patches, but three secret trap doors in the ground (stand on one and press S) drop
    // you into a tunnel underneath: quicker, with its own thorns. A shaft near the end climbs back
    // up to the surface, right before the flag.
    name: "The Undercroft",
    theme: THEMES.grotto,
    cols: 48, rows: 27,
    solids: [
      tileRect(0, 19, 48, 8),                                   // bedrock under the tunnel
      tileRect(0, 15, 40, 1), tileRect(42, 15, 6, 1),           // the surface crust (gap = the shaft up)
      tileRect(41, 17, 1, 1),                                   // a foothold in the shaft
      tileRect(12, 12, 1, 3), tileRect(9, 13, 1, 1),            // surface wall with a step
      tileRect(34, 12, 1, 3), tileRect(31, 13, 1, 1),
      tileRect(20, 16, 1, 1), tileRect(37, 16, 1, 1),           // stalactites in the tunnel roof
    ],
    hazards: [
      tileRect(15, 14, 2, 1), tileRect(24, 14, 3, 1), tileRect(38, 14, 1, 1),   // surface thorns
      tileRect(14, 18, 1, 1), tileRect(27, 18, 2, 1), tileRect(36, 18, 1, 1),   // tunnel thorns
    ],
    doors: [tileRect(6, 15, 1, 1), tileRect(18, 15, 1, 1), tileRect(30, 15, 1, 1)],
    start: { x: 1 * TILE, y: 15 * TILE - 26 },
    flag: tileRect(46, 13, 1, 2),
  },
  {
    // BIG course (48 x 27 tiles) with an UNDERGROUND ROUTE. A meadow with a hill in the middle
    // and a sliding ledge to cross the first wall; under it all, a mole tunnel entered through
    // three secret trap doors (press S on one). Both routes meet at the shaft before the flag.
    name: "Molehill Run",
    theme: THEMES.meadow,
    cols: 48, rows: 27,
    solids: [
      tileRect(0, 18, 48, 9),                                   // earth under the tunnel
      tileRect(0, 14, 20, 1), tileRect(20, 12, 8, 3), tileRect(28, 14, 12, 1), tileRect(42, 14, 6, 1),   // surface with a hill; gap = the shaft
      tileRect(41, 16, 1, 1),                                   // a foothold in the shaft
      tileRect(9, 11, 1, 3), tileRect(6, 12, 1, 1),             // surface wall with a step
      tileRect(14, 15, 1, 1), tileRect(26, 15, 1, 1),           // roots hanging into the tunnel
    ],
    hazards: [
      tileRect(23, 11, 2, 1), tileRect(31, 13, 2, 1), tileRect(36, 13, 2, 1),                          // surface thorns
      tileRect(10, 17, 1, 1), tileRect(21, 17, 2, 1), tileRect(29, 17, 1, 1), tileRect(38, 17, 1, 1),   // tunnel thorns
    ],
    movers: [{ ...tileRect(11, 11, 2, 1), dx: 90, dy: 0, period: 3 }],
    doors: [tileRect(4, 14, 1, 1), tileRect(16, 14, 1, 1), tileRect(33, 14, 1, 1)],
    start: { x: 1 * TILE, y: 14 * TILE - 26 },
    flag: tileRect(46, 12, 1, 2),
  },
  {
    // BIG course (48 x 27 tiles). Floating islands over a bottomless spike pit, climbing to a
    // citadel in the top-right corner, with pillars to kick off on the way.
    name: "Sky Citadel",
    theme: THEMES.dusk,
    cols: 48, rows: 27,
    solids: [
      tileRect(0, 25, 8, 2),
      tileRect(12, 22, 4, 1), tileRect(17, 19, 4, 1), tileRect(23, 16, 5, 2), tileRect(30, 13, 4, 1), tileRect(36, 10, 4, 1),
      tileRect(42, 8, 6, 2),
      tileRect(9, 14, 1, 8), tileRect(20, 9, 1, 7), tileRect(33, 3, 1, 9),
    ],
    hazards: [
      tileRect(8, 26, 40, 1), tileRect(12, 21, 1, 1), tileRect(31, 12, 1, 1), tileRect(25, 15, 1, 1),
    ],
    movers: [{ ...tileRect(7, 22, 3, 1), dx: 60, dy: 0, period: 3 }],
    start: { x: 1 * TILE, y: 25 * TILE - 26 },
    flag: tileRect(46, 6, 1, 2),
  },
  {
    name: "Candy Cane Lane",
    season: "winter",
    theme: THEMES.christmas,
    solids: [
      tileRect(0, 16, 7, 2), tileRect(9, 15, 3, 1), tileRect(14, 13, 3, 1),
      tileRect(19, 15, 4, 1), tileRect(25, 13, 3, 1), tileRect(29, 11, 3, 1),
    ],
    hazards: [
      tileRect(4, 15, 1, 1), tileRect(21, 14, 1, 1),
    ],
    start: { x: 2 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 9, 1, 2),
  },
  {
    name: "Snowman Hop",
    season: "winter",
    theme: THEMES.christmas,
    solids: [
      tileRect(0, 16, 32, 2),
      tileRect(5, 15, 3, 1), tileRect(6, 14, 1, 1),                                  // snowman 1
      tileRect(14, 15, 4, 1), tileRect(15, 14, 2, 1), tileRect(15, 13, 2, 1),        // snowman 2
      tileRect(23, 15, 5, 1), tileRect(24, 14, 3, 1), tileRect(25, 13, 1, 1),        // snowman 3
    ],
    hazards: [
      tileRect(9, 15, 2, 1), tileRect(19, 15, 3, 1), tileRect(28, 15, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 14, 1, 2),
  },
  {
    name: "Fireworks Finale",
    season: "winter",
    theme: THEMES.newyear,
    solids: [
      tileRect(0, 16, 6, 2), tileRect(8, 15, 4, 1), tileRect(14, 13, 3, 1),
      tileRect(19, 11, 4, 1), tileRect(24, 9, 3, 1), tileRect(28, 7, 4, 1),
    ],
    hazards: [
      tileRect(10, 14, 1, 1), tileRect(21, 10, 1, 1),
    ],
    start: { x: 1 * TILE, y: 16 * TILE - 26 },
    flag: tileRect(30, 5, 1, 2),
  },
  {
    name: "Confetti Drop",
    season: "winter",
    theme: THEMES.newyear,
    solids: [
      tileRect(0, 3, 6, 1), tileRect(8, 5, 4, 1), tileRect(14, 7, 3, 1),
      tileRect(19, 9, 4, 1), tileRect(24, 11, 3, 1), tileRect(28, 13, 4, 1),
    ],
    hazards: [
      tileRect(10, 4, 1, 1), tileRect(21, 8, 1, 1),
    ],
    start: { x: 1 * TILE, y: 3 * TILE - 26 },
    flag: tileRect(30, 11, 1, 2),
  },
  {
    // A surface route with walls, thorns and pits, a floating route above it, and a web of tunnels below.
    // Falling into a pit is not the end: tunnel A leads on to the flag, and the lower tunnels hold more thorns and a longer way round.
    name: "Deep Dig",
    theme: THEMES.grotto,
    cols: 64, rows: 36,
    solids: [
      tileRect(42, 5, 3, 1), tileRect(51, 5, 3, 1), tileRect(20, 6, 3, 1), tileRect(38, 7, 3, 1), tileRect(48, 7, 2, 5),
      tileRect(10, 8, 2, 4), tileRect(16, 8, 3, 1), tileRect(24, 8, 2, 1), tileRect(27, 8, 2, 1), tileRect(31, 8, 2, 1),
      tileRect(30, 9, 4, 1), tileRect(46, 9, 1, 1), tileRect(29, 10, 6, 1), tileRect(8, 11, 1, 1), tileRect(28, 11, 8, 1),
      tileRect(45, 11, 1, 1), tileRect(0, 12, 22, 1), tileRect(25, 12, 15, 1), tileRect(44, 12, 10, 1), tileRect(58, 12, 6, 2),
      tileRect(0, 13, 16, 3), tileRect(17, 13, 5, 3), tileRect(25, 13, 11, 3), tileRect(37, 13, 3, 3), tileRect(44, 13, 6, 3),
      tileRect(51, 13, 3, 3), tileRect(56, 14, 8, 1), tileRect(58, 15, 6, 1), tileRect(0, 16, 2, 4), tileRect(8, 16, 1, 1),
      tileRect(17, 16, 1, 1), tileRect(24, 16, 1, 1), tileRect(30, 16, 2, 4), tileRect(44, 16, 1, 1), tileRect(52, 16, 1, 1),
      tileRect(62, 16, 2, 4), tileRect(54, 17, 2, 1), tileRect(10, 18, 5, 1), tileRect(38, 18, 7, 1), tileRect(46, 18, 4, 1),
      tileRect(0, 20, 26, 4), tileRect(30, 20, 4, 4), tileRect(38, 20, 26, 2), tileRect(36, 22, 28, 1), tileRect(38, 23, 26, 1),
      tileRect(0, 24, 8, 4), tileRect(12, 24, 1, 1), tileRect(18, 24, 1, 1), tileRect(30, 24, 1, 1), tileRect(40, 24, 1, 1),
      tileRect(46, 24, 1, 1), tileRect(52, 24, 1, 1), tileRect(59, 24, 1, 1), tileRect(62, 24, 2, 5), tileRect(34, 25, 2, 1),
      tileRect(13, 26, 4, 1), tileRect(21, 26, 5, 1), tileRect(41, 26, 4, 1), tileRect(49, 26, 4, 1), tileRect(55, 26, 4, 1),
      tileRect(0, 28, 46, 3), tileRect(50, 28, 8, 3), tileRect(60, 29, 4, 1), tileRect(62, 30, 2, 5), tileRect(0, 31, 6, 4),
      tileRect(10, 31, 1, 1), tileRect(18, 31, 1, 1), tileRect(44, 31, 1, 1), tileRect(52, 31, 1, 1), tileRect(58, 32, 2, 1),
      tileRect(25, 33, 2, 1), tileRect(29, 33, 2, 1), tileRect(33, 33, 2, 1), tileRect(37, 33, 2, 1), tileRect(0, 35, 64, 1),
    ],
    hazards: [
      tileRect(43, 4, 1, 1), tileRect(52, 4, 1, 1), tileRect(21, 5, 1, 1), tileRect(14, 11, 4, 1), tileRect(19, 11, 2, 1),
      tileRect(25, 11, 1, 1), tileRect(38, 11, 1, 1), tileRect(51, 11, 2, 1), tileRect(5, 19, 1, 1), tileRect(12, 19, 2, 1),
      tileRect(22, 19, 1, 1), tileRect(40, 19, 3, 1), tileRect(47, 19, 2, 1), tileRect(14, 27, 2, 1), tileRect(22, 27, 3, 1),
      tileRect(28, 27, 1, 1), tileRect(42, 27, 2, 1), tileRect(50, 27, 2, 1), tileRect(56, 27, 2, 1), tileRect(12, 34, 3, 1),
      tileRect(20, 34, 2, 1), tileRect(24, 34, 16, 1), tileRect(54, 34, 2, 1),
    ],
    movers: [{ ...tileRect(40, 9, 2, 1), dx: 80, dy: 0, period: 4 }],
    doors: [tileRect(16, 12, 1, 1), tileRect(36, 12, 1, 1), tileRect(50, 12, 1, 1)],
    start: { x: 2 * TILE, y: 12 * TILE - 26 },
    flag: tileRect(7, 33, 1, 2),
  
  },
  {
    // Rooftops above, a street in the middle, and a subway underneath, all running from the left of the map to a flag
    // on the tallest tower at the far right. Climb the fire escapes, run the street, or take the tunnel and come up by the last tower.
    name: "Skyline Sprawl",
    theme: THEMES.storm,
    cols: 64, rows: 36,
    solids: [
      tileRect(57, 9, 3, 1), tileRect(49, 12, 3, 1), tileRect(56, 12, 8, 4), tileRect(22, 13, 3, 1), tileRect(52, 13, 2, 1),
      tileRect(40, 14, 3, 1), tileRect(46, 14, 2, 2), tileRect(21, 16, 6, 6), tileRect(46, 16, 6, 3), tileRect(54, 16, 10, 1),
      tileRect(56, 17, 8, 5), tileRect(42, 18, 2, 1), tileRect(18, 19, 2, 1), tileRect(46, 19, 8, 1), tileRect(10, 20, 2, 2),
      tileRect(30, 20, 2, 1), tileRect(46, 20, 6, 5), tileRect(39, 21, 2, 1), tileRect(7, 22, 2, 1), tileRect(10, 22, 6, 3),
      tileRect(19, 22, 8, 1), tileRect(54, 22, 10, 1), tileRect(21, 23, 6, 5), tileRect(34, 23, 1, 1), tileRect(56, 23, 8, 6),
      tileRect(28, 24, 2, 1), tileRect(32, 24, 6, 3), tileRect(4, 25, 2, 1), tileRect(10, 25, 8, 1), tileRect(46, 25, 8, 1),
      tileRect(10, 26, 6, 2), tileRect(46, 26, 6, 2), tileRect(32, 27, 8, 1), tileRect(44, 27, 1, 1), tileRect(0, 28, 17, 1),
      tileRect(21, 28, 31, 1), tileRect(0, 29, 5, 2), tileRect(6, 29, 11, 2), tileRect(19, 29, 9, 1), tileRect(29, 29, 11, 2),
      tileRect(41, 29, 11, 2), tileRect(54, 29, 10, 1), tileRect(21, 30, 7, 1), tileRect(56, 30, 8, 1), tileRect(0, 31, 2, 4),
      tileRect(8, 31, 1, 1), tileRect(22, 31, 1, 1), tileRect(33, 31, 1, 1), tileRect(45, 31, 1, 1), tileRect(55, 31, 1, 1),
      tileRect(62, 31, 2, 4), tileRect(17, 32, 2, 1), tileRect(52, 32, 2, 1), tileRect(11, 33, 4, 1), tileRect(25, 33, 4, 1),
      tileRect(37, 33, 4, 1), tileRect(47, 33, 4, 1), tileRect(57, 33, 4, 1), tileRect(0, 35, 64, 1),
    ],
    hazards: [
      tileRect(58, 11, 1, 1), tileRect(41, 13, 1, 1), tileRect(23, 15, 2, 1), tileRect(49, 15, 1, 1), tileRect(13, 21, 2, 1),
      tileRect(36, 23, 1, 1), tileRect(8, 27, 1, 1), tileRect(30, 27, 2, 1), tileRect(41, 27, 3, 1), tileRect(6, 34, 1, 1),
      tileRect(12, 34, 2, 1), tileRect(26, 34, 2, 1), tileRect(32, 34, 1, 1), tileRect(38, 34, 2, 1), tileRect(48, 34, 2, 1),
      tileRect(58, 34, 2, 1),
    ],
    doors: [tileRect(5, 28, 1, 1), tileRect(28, 28, 1, 1), tileRect(40, 28, 1, 1)],
    decor: [
      { kind: "tunnel", x: 60, y: 930, w: 1800, h: 120, layer: "back" },
      { kind: "windows", x: 300, y: 666, w: 180, h: 171 },
      { kind: "windows", x: 630, y: 486, w: 180, h: 351 },
      { kind: "windows", x: 960, y: 726, w: 180, h: 111 },
      { kind: "windows", x: 1380, y: 486, w: 180, h: 351 },
      { kind: "windows", x: 1680, y: 366, w: 240, h: 471 },
      { kind: "road", x: 0, y: 840, w: 1920, h: 60 },
      { kind: "car", x: 1140, y: 810, w: 60, color: "#c0392b" },
      { kind: "car", x: 1320, y: 810, w: 30, color: "#2e86c1" },
      { kind: "railing", x: 120, y: 750, w: 60 },
      { kind: "railing", x: 210, y: 660, w: 60 },
      { kind: "railing", x: 480, y: 750, w: 60 },
      { kind: "railing", x: 570, y: 660, w: 60 },
      { kind: "railing", x: 540, y: 570, w: 60 },
      { kind: "railing", x: 840, y: 720, w: 60 },
      { kind: "railing", x: 900, y: 600, w: 60 },
      { kind: "railing", x: 1170, y: 630, w: 60 },
      { kind: "railing", x: 1260, y: 540, w: 60 },
      { kind: "railing", x: 1560, y: 750, w: 60 },
      { kind: "railing", x: 1620, y: 660, w: 60 },
      { kind: "railing", x: 1560, y: 570, w: 60 },
      { kind: "railing", x: 1620, y: 480, w: 60 },
      { kind: "railing", x: 1560, y: 390, w: 60 },
      { kind: "lamp", x: 45, y: 840, h: 72 },
      { kind: "lamp", x: 285, y: 840, h: 72 },
      { kind: "lamp", x: 825, y: 840, h: 72 },
      { kind: "lamp", x: 1365, y: 840, h: 72 },
      { kind: "sign", x: 495, y: 840, text: "SUBWAY" },
    ],
    start: { x: 2 * TILE, y: 28 * TILE - 26 },
    flag: tileRect(60, 10, 1, 2),
  },
  {
    // All underground: chambers joined by shafts, ladders and trap doors, thorns on the floors, stalactites overhead and
    // crystals glowing in the dark. Start at the top left, and the flag is deep in the far right: the long way down is a zigzag, with a few secret doors to skip ahead.
    name: "Crystal Caverns",
    theme: THEMES.aurora,
    cols: 64, rows: 36,
    solids: [
      tileRect(0, 0, 64, 3), tileRect(0, 3, 27, 1), tileRect(46, 3, 18, 7), tileRect(0, 4, 2, 5), tileRect(6, 4, 1, 1),
      tileRect(12, 4, 1, 1), tileRect(15, 4, 12, 1), tileRect(20, 5, 1, 1), tileRect(24, 5, 1, 1), tileRect(35, 5, 3, 1),
      tileRect(4, 6, 3, 1), tileRect(11, 6, 2, 1), tileRect(40, 6, 3, 1), tileRect(17, 7, 4, 1), tileRect(22, 7, 4, 1),
      tileRect(30, 7, 3, 1), tileRect(0, 9, 14, 2), tileRect(18, 9, 9, 1), tileRect(18, 10, 22, 1), tileRect(44, 10, 20, 5),
      tileRect(0, 11, 16, 1), tileRect(18, 11, 6, 3), tileRect(25, 11, 15, 4), tileRect(0, 12, 14, 3), tileRect(16, 14, 8, 1),
      tileRect(0, 15, 4, 5), tileRect(10, 15, 1, 1), tileRect(14, 15, 1, 1), tileRect(22, 15, 1, 1), tileRect(26, 15, 1, 1),
      tileRect(33, 15, 1, 1), tileRect(47, 15, 1, 1), tileRect(50, 15, 14, 5), tileRect(14, 17, 2, 1), tileRect(22, 17, 3, 1),
      tileRect(17, 18, 4, 1), tileRect(27, 18, 5, 1), tileRect(35, 18, 4, 1), tileRect(0, 20, 6, 5), tileRect(10, 20, 54, 1),
      tileRect(10, 21, 35, 4), tileRect(48, 21, 16, 5), tileRect(0, 25, 2, 5), tileRect(8, 25, 1, 1), tileRect(16, 25, 1, 1),
      tileRect(25, 25, 1, 1), tileRect(31, 25, 1, 1), tileRect(35, 25, 10, 1), tileRect(38, 26, 1, 1), tileRect(44, 26, 1, 1),
      tileRect(50, 26, 1, 1), tileRect(56, 26, 1, 1), tileRect(62, 26, 2, 4), tileRect(11, 28, 4, 1), tileRect(19, 28, 4, 1),
      tileRect(27, 28, 5, 1), tileRect(39, 28, 4, 1), tileRect(45, 28, 5, 1), tileRect(52, 28, 4, 1), tileRect(58, 28, 2, 2),
      tileRect(0, 30, 64, 6),
    ],
    hazards: [
      tileRect(36, 4, 1, 1), tileRect(9, 8, 2, 1), tileRect(18, 8, 2, 1), tileRect(23, 8, 2, 1), tileRect(29, 9, 1, 1),
      tileRect(34, 9, 3, 1), tileRect(44, 9, 1, 1), tileRect(8, 19, 2, 1), tileRect(18, 19, 2, 1), tileRect(28, 19, 3, 1),
      tileRect(36, 19, 2, 1), tileRect(44, 19, 2, 1), tileRect(12, 29, 2, 1), tileRect(20, 29, 2, 1), tileRect(28, 29, 3, 1),
      tileRect(40, 29, 2, 1), tileRect(46, 29, 3, 1), tileRect(53, 29, 2, 1),
    ],
    movers: [
      { ...tileRect(33, 7, 3, 1), dx: 60, dy: 0, period: 3 },
    ],
    doors: [tileRect(24, 10, 1, 1), tileRect(46, 20, 1, 1)],
    decor: [
      { kind: "crystal", x: 150, y: 270, color: "#7df9ff" },
      { kind: "crystal", x: 405, y: 270, color: "#ff8cf0" },
      { kind: "crystal", x: 495, y: 270, color: "#9d8cff" },
      { kind: "crystal", x: 840, y: 300, color: "#8cffb0" },
      { kind: "crystal", x: 1335, y: 300, color: "#7df9ff" },
      { kind: "crystal", x: 195, y: 600, color: "#ff8cf0" },
      { kind: "crystal", x: 375, y: 600, color: "#9d8cff" },
      { kind: "crystal", x: 735, y: 600, color: "#8cffb0" },
      { kind: "crystal", x: 1275, y: 600, color: "#7df9ff" },
      { kind: "crystal", x: 1455, y: 600, color: "#ff8cf0" },
      { kind: "crystal", x: 135, y: 900, color: "#9d8cff" },
      { kind: "crystal", x: 495, y: 900, color: "#8cffb0" },
      { kind: "crystal", x: 735, y: 900, color: "#7df9ff" },
      { kind: "crystal", x: 1005, y: 900, color: "#ff8cf0" },
      { kind: "crystal", x: 1125, y: 900, color: "#9d8cff" },
      { kind: "crystal", x: 1305, y: 900, color: "#8cffb0" },
      { kind: "crystal", x: 1485, y: 900, color: "#7df9ff" },
      { kind: "crystal", x: 1695, y: 900, color: "#ff8cf0" },
    ],
    start: { x: 3 * TILE, y: 9 * TILE - 26 },
    flag: tileRect(61, 28, 1, 2),
  },
];

const Level = {
    // Optional scenery a course can ask for with a "decor" list: drawn behind the blocks ("back") or on top of them
  // ("front"). It never affects play. Kinds: windows, road, car, railing, tunnel, lamp, sign.
  drawDecor(ctx, layer) {
    for (const item of this.decor || []) {
      if ((item.layer || "front") !== layer) continue;
      ctx.save();
      const { x, y, w, h } = item;
      if (item.kind === "windows") {   // a grid of windows over a building face, about half of them lit
        const cols = Math.floor((w - 10) / 18), rows = Math.floor((h - 12) / 24);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const lit = this.rand01(x + c * 7, y + r * 13) < 0.55;
          ctx.fillStyle = lit ? "#ffd98a" : "#1a2234"; ctx.globalAlpha = lit ? 0.85 : 0.9;
          ctx.fillRect(x + 8 + c * 18, y + 12 + r * 24, 10, 13);
        }
      } else if (item.kind === "road") {   // asphalt with dashed lane markings
        ctx.fillStyle = "#262a35"; ctx.fillRect(x, y + 3, w, h - 3);
        ctx.fillStyle = "#6f7684"; ctx.fillRect(x, y, w, 3);
        ctx.fillStyle = "#d9c14a";
        for (let px = x + 8; px < x + w - 18; px += 40) ctx.fillRect(px, y + h * 0.5, 20, 3);
      } else if (item.kind === "car") {   // x, y = the top-left of the one-tile-high block it sits in
        ctx.fillStyle = item.color || "#c0392b";
        ctx.fillRect(x + 1, y + 9, w - 2, 14); ctx.fillRect(x + w * 0.22, y + 3, w * 0.52, 8);
        ctx.fillStyle = "#cfe8ff"; ctx.fillRect(x + w * 0.27, y + 5, w * 0.17, 5); ctx.fillRect(x + w * 0.51, y + 5, w * 0.17, 5);
        ctx.fillStyle = "#ffe9a8"; ctx.fillRect(x + w - 4, y + 12, 3, 4);
        ctx.fillStyle = "#101010";
        ctx.beginPath(); ctx.arc(x + 8, y + 24, 5, 0, Math.PI * 2); ctx.arc(x + w - 8, y + 24, 5, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "railing") {   // a fire-escape railing standing on a ledge (x, y = the ledge's top-left)
        ctx.fillStyle = "#3a4152"; ctx.globalAlpha = 0.95;
        for (let px = x + 1; px < x + w - 1; px += 10) ctx.fillRect(px, y - 13, 2, 13);
        ctx.fillRect(x, y - 14, w, 2);
      } else if (item.kind === "tunnel") {   // a lit tunnel: dark walls, ceiling lights, a yellow safety line on the floor
        ctx.fillStyle = "#0f1626"; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = "#d9c14a"; ctx.globalAlpha = 0.55; ctx.fillRect(x, y + h - 4, w, 3);
        ctx.fillStyle = "#fff6c8";
        for (let px = x + 40; px < x + w - 20; px += 90) { ctx.globalAlpha = 0.85; ctx.fillRect(px, y + 2, 18, 4); ctx.globalAlpha = 0.08; ctx.beginPath(); ctx.arc(px + 9, y + 6, 26, 0, Math.PI * 2); ctx.fill(); }
      } else if (item.kind === "lamp") {   // a street lamp (x, y = where it stands)
        ctx.fillStyle = "#3a4152"; ctx.fillRect(x - 1, y - h, 3, h); ctx.fillRect(x - 1, y - h, 12, 3);
        ctx.fillStyle = "#fff0b0"; ctx.globalAlpha = 0.9; ctx.fillRect(x + 6, y - h + 3, 7, 3);
        ctx.globalAlpha = 0.07; ctx.beginPath(); ctx.arc(x + 9, y - h + 6, 34, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "crystal") {   // a cluster of glowing crystals standing at (x, y)
        const tint = item.color || "#7df9ff";
        for (const [dx, tall, half] of [[-8, 16, 5], [0, 25, 6], [8, 13, 5]]) {
          ctx.fillStyle = tint; ctx.globalAlpha = 0.85;
          ctx.beginPath(); ctx.moveTo(x + dx - half, y); ctx.lineTo(x + dx, y - tall); ctx.lineTo(x + dx + half, y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#ffffff"; ctx.globalAlpha = 0.35;
          ctx.beginPath(); ctx.moveTo(x + dx, y - tall); ctx.lineTo(x + dx + half, y); ctx.lineTo(x + dx, y); ctx.closePath(); ctx.fill();
      }
        ctx.fillStyle = tint; ctx.globalAlpha = 0.07; ctx.beginPath(); ctx.arc(x, y - 10, 30, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "sign") {   // a small sign on two legs standing at (x, y)
        ctx.fillStyle = "#3a4152"; ctx.fillRect(x - 20, y - 14, 2, 14); ctx.fillRect(x + 18, y - 14, 2, 14);
        ctx.fillStyle = item.color || "#1c6b3c"; ctx.fillRect(x - 24, y - 28, 48, 14);
        ctx.fillStyle = "#ffffff"; ctx.font = "bold 9px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(item.text || "SIGN", x, y - 18);
      }
      ctx.restore();
    }
  },
    // Which way a spring pushes: 0 = up (the usual), 1 = right, 2 = down, 3 = left.
  springDir(spring) { return [[0, -1], [1, 0], [0, 1], [-1, 0]][(spring.rot || 0) % 4]; },

  // True around the holidays (December 1 to March 20), or when the address has ?season=winter (to try it in any
  // month). ?season=off turns the winter touches off.
  winterSeason() {
    if (typeof location !== "undefined" && /[?&]season=winter\b/.test(location.search)) return true;
    if (typeof location !== "undefined" && /[?&]season=off\b/.test(location.search)) return false;
    const now = new Date(), month = now.getMonth(), day = now.getDate();
    return month === 11 || month <= 1 || (month === 2 && day <= 20);
  },

    // The Firework Launcher: a squat base with a striped tube. It faces up, turned by its rotation.
  drawLauncher(ctx, l, t, onCard) {
    ctx.save();
    ctx.translate(l.x + l.w / 2, l.y + l.h / 2);
    ctx.rotate(((l.rot || 0) * Math.PI) / 2);
    ctx.fillStyle = "#3a3f4b"; ctx.fillRect(-13, 3, 26, 10);                      // the base
    ctx.fillStyle = "#59606f"; ctx.fillRect(-13, 3, 26, 3);
    ctx.fillStyle = "#d63a3a"; ctx.fillRect(-6, -12, 12, 17);                     // the tube
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-6, -7, 12, 3); ctx.fillRect(-6, -1, 12, 3);
    ctx.fillStyle = "#ffd23c"; ctx.fillRect(-7, -14, 14, 3);                      // the muzzle ring
    ctx.fillStyle = "#4df0ff"; ctx.fillRect(-10, 7, 3, 3);                        // little lights on the base
    ctx.fillStyle = "#ff5ca8"; ctx.fillRect(-1, 7, 3, 3);
    ctx.fillStyle = "#5cf05a"; ctx.fillRect(8, 7, 3, 3);
    ctx.restore();
  },
    // ---- seasonal backdrops: drawn behind everything. No collision, no effect on play. ----
  // A steady pseudo-random number from 0 to 1 for any pair of numbers (the same answer on every screen).
  rand01(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); },

  // Where snowmen and trees stand: on top of wide blocks with clear air above. Each choice comes from the
  // block's own position, so it stays put on every screen and when other blocks change.
  decorations() {
    if (this._decoFor === this.solids) return this._deco;
    const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const items = [];
    for (const s of this.solids) {
      if (s.w < TILE * 3) continue;
      for (let px = s.x + 40; px <= s.x + s.w - 40; px += 120) {
        const roll = this.rand01(px, s.y);
        if (roll > 0.7) continue;
        const x = px + (this.rand01(s.y, px) - 0.5) * 60, y = s.y;
        if (this.solids.some((o) => o !== s && hit({ x: x - 14, y: y - 62, w: 28, h: 62 }, o))) continue;   // something above
        if (this.start && Math.abs(x - this.start.x) < 50 && Math.abs(y - (this.start.y + 26)) < 20) continue;   // keep the start clear
        if (this.flag && Math.abs(x - (this.flag.x + this.flag.w / 2)) < 50 && Math.abs(y - (this.flag.y + this.flag.h)) < 20) continue;   // and the flag
        items.push({ kind: roll < 0.3 ? "snowman" : "tree", x, y, seed: roll });
      }
    }
    this._decoFor = this.solids; this._deco = items;
    return items;
  },
  drawBackdrop(ctx, t) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    ctx.save();
    if (t.deco === "christmas") this.drawChristmasBackdrop(ctx, now);
    else if (t.deco === "newyear") this.drawNewYearBackdrop(ctx, now);
    ctx.restore();
  },
  drawChristmasBackdrop(ctx, now) {
    // A string of twinkling lights along the top.
    const colors = ["#ff4d4d", "#ffd23c", "#4df07a", "#4db8ff"];
    for (let i = 0; i < Math.floor(this.w / 28); i++) {
      const on = (Math.sin(now * 2.2 + i * 1.7) + 1) / 2;
      ctx.globalAlpha = 0.25 + 0.4 * on;
      ctx.fillStyle = colors[i % 4];
      ctx.beginPath(); ctx.arc(14 + i * 28, 8 + (i % 2) * 5, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    // Snowmen and trees on the platforms.
    ctx.globalAlpha = 0.55;
    for (const d of this.decorations()) {
      if (d.kind === "snowman") this.drawSnowman(ctx, d.x, d.y);
      else this.drawTree(ctx, d.x, d.y, now, d.seed);
    }
    // Snow drifting down.
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 70; i++) {
      const size = 1 + this.rand01(i, 3) * 1.8;
      const x = (this.rand01(i, 1) * this.w + Math.sin(now * 0.8 + i) * 10 + this.w) % this.w;
      const y = (this.rand01(i, 4) * this.h + now * (18 + this.rand01(i, 2) * 30)) % this.h;
      ctx.globalAlpha = 0.3 + 0.3 * this.rand01(i, 5);
      ctx.fillRect(x, y, size, size);
    }
  },
  drawSnowman(ctx, x, y) {
    ctx.fillStyle = "#e9f4ff";
    ctx.beginPath(); ctx.arc(x, y - 11, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 29, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 43, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#222222";
    ctx.fillRect(x - 3, y - 45, 1.6, 1.6); ctx.fillRect(x + 1.5, y - 45, 1.6, 1.6);   // eyes
    ctx.fillRect(x - 4, y - 51, 8, 4); ctx.fillRect(x - 6, y - 48, 12, 2);            // top hat
    ctx.fillStyle = "#ff8c1a";
    ctx.beginPath(); ctx.moveTo(x, y - 43); ctx.lineTo(x + 8, y - 41); ctx.lineTo(x, y - 40); ctx.fill();   // carrot nose
    ctx.fillStyle = "#d63a3a"; ctx.fillRect(x - 7, y - 38, 14, 3);                    // scarf
  },
  drawTree(ctx, x, y, now, seed) {
    ctx.fillStyle = "#5a3a22"; ctx.fillRect(x - 2, y - 8, 4, 8);
    ctx.fillStyle = "#1f7a3a";
    for (let k = 0; k < 3; k++) {
      const top = y - 14 - k * 14, half = 16 - k * 3;
      ctx.beginPath(); ctx.moveTo(x, top - 14); ctx.lineTo(x + half, top + 4); ctx.lineTo(x - half, top + 4); ctx.closePath(); ctx.fill();
    }
    const lights = [[-8, -20], [7, -26], [-5, -34], [6, -40], [0, -48]];
    lights.forEach(([dx, dy], i) => {
      ctx.fillStyle = ["#ff4d4d", "#ffd23c", "#4db8ff"][i % 3];
      ctx.globalAlpha = 0.3 + 0.35 * ((Math.sin(now * 2.5 + i * 2 + seed * 9) + 1) / 2);
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 2, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 0.55; ctx.fillStyle = "#ffd23c";
    ctx.beginPath(); ctx.arc(x, y - 56, 3, 0, Math.PI * 2); ctx.fill();   // star on top
  },
  drawNewYearBackdrop(ctx, now) {
    // Twinkling stars.
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 40; i++) {
      ctx.globalAlpha = 0.12 + 0.4 * ((Math.sin(now * 1.5 + i * 2) + 1) / 2);
      ctx.fillRect(this.rand01(i, 11) * this.w, this.rand01(i, 12) * this.h * 0.7, 1.5, 1.5);
    }
    // Fireworks: four launch spots, each going off again every few seconds.
    const colors = ["#ffd23c", "#ff5ca8", "#4df0ff", "#9d6bff", "#5cf05a", "#ff8c1a"];
    const RISE = 0.7, BURST = 1.5;
    ctx.lineWidth = 2;
    for (let slot = 0; slot < 4; slot++) {
      const period = 3.4 + slot * 0.7, phase = now / period + slot * 0.37;
      const round = Math.floor(phase), age = (phase - round) * period;   // seconds since it launched
      const key = round + slot * 50;
      const bx = (0.12 + 0.76 * this.rand01(key, 21)) * this.w, by = (0.12 + 0.35 * this.rand01(key, 22)) * this.h;
      if (age < RISE) {   // the rocket climbs
        const p = age / RISE, startY = this.h * 0.8;
        ctx.globalAlpha = 0.6; ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx - 1, startY + (by - startY) * (1 - (1 - p) * (1 - p)), 2, 6);
      } else if (age < RISE + BURST) {   // then it bursts
        const q = (age - RISE) / BURST, r = 70 * (1 - (1 - q) * (1 - q)), droop = 28 * q * q;
        ctx.strokeStyle = colors[Math.floor(this.rand01(key, 23) * colors.length)];
        ctx.globalAlpha = 0.75 * (1 - q);
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          ctx.beginPath(); ctx.moveTo(bx + c * (r - 6), by + s * (r - 6) + droop); ctx.lineTo(bx + c * r, by + s * r + droop); ctx.stroke();
        }
      }
    }
    // Confetti drifting down.
    for (let i = 0; i < 36; i++) {
      const x = (this.rand01(i, 31) * this.w + Math.sin(now * 0.9 + i) * 12 + this.w) % this.w;
      const y = (this.rand01(i, 32) * this.h + now * (22 + this.rand01(i, 33) * 26)) % this.h;
      ctx.globalAlpha = 0.35; ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, y, 4, 2);
    }
  },
  index: 0,
  name: "",
  solids: [],
  hazards: [],
  start: { x: 0, y: 0 },
  flag: { x: 0, y: 0, w: 0, h: 0 },
  theme: THEMES.neon,

  scenery: [],          // title-screen decoration (stars, hills, trees...); empty on real courses
  sceneryId: 0,
  drawn: [],            // pencil blocks: { x, y, w, h, until (performance.now() ms), color }
  w: LEVEL_W,           // this course's size in world pixels. Bigger courses are drawn zoomed out to fit the screen.
  h: LEVEL_H,
  movers: [],           // the course's moving platforms (current x,y plus baseX/baseY, dx, dy, period, prevX/prevY)
  moverEpoch: 0,        // performance.now() the movers' clock started; everyone resets it when a run starts

  list: null,           // the room's course list (built-ins plus the host's custom courses); null = built-ins only

  load(index) {
    this.index = index;
    const level = (this.list || LEVELS)[index] || LEVELS[0];
    this.w = (level.cols || 32) * TILE;
    this.h = (level.rows || 18) * TILE;
    this.name = level.name;
    this.ee = Boolean(level.ee);                         // event-exclusive course
    this.lava = level.lava ? { ...level.lava } : null;   // rising lava: { top, seconds }
    this.lavaRising = false;
    this.theme = typeof level.theme === "string" ? THEMES[level.theme] || THEMES.neon : level.theme;   // custom courses name their theme
    this.solids = level.solids.map((solid) => ({ ...solid }));
    this.hazards = level.hazards.map((hazard) => ({ ...hazard }));
    this.doors = (level.doors || []).map((door) => ({ ...door }));   // secret trap doors: solid ground until someone drops through
    this.decor = level.decor || [];
    this.starts = (level.starts || [level.start]).map((spot) => ({ ...spot }));
    this.start = { ...this.starts[this.spawnSlot() % this.starts.length] };
    this.flag = { ...level.flag };
    this.scenery = [];
    this.drawn = [];
    this.movers = (level.movers || []).map((mover) => ({ ...mover, baseX: mover.x, baseY: mover.y, prevX: mover.x, prevY: mover.y }));
    this.moverEpoch = typeof performance !== "undefined" ? performance.now() : Date.now();
  },

  // Move every platform to where it is right now. Called once per frame before the runner
  // moves. Position is a smooth back-and-forth: 0 -> 1 -> 0 over one period.
  updateMovers() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const t = (now - this.moverEpoch) / 1000;
    const slide = (mover) => {
      const k = 0.5 - 0.5 * Math.cos((Math.PI * 2 * t) / mover.period);
      mover.prevX = mover.x; mover.prevY = mover.y;
      mover.x = mover.baseX + mover.dx * k;
      mover.y = mover.baseY + mover.dy * k;
    };
    for (const mover of this.movers) slide(mover);
    for (const hazard of this.hazards) {
      if (hazard.kind !== "mover") continue;
      if (!hazard._box) {
        const dir = [[1, 0], [0, 1], [-1, 0], [0, -1]][hazard.rot || 0];   // the placer's turn picks the way it slides
        hazard._box = { x: hazard.x, y: hazard.y, w: hazard.w, h: hazard.h, baseX: hazard.x, baseY: hazard.y, dx: MOVER_DX * dir[0], dy: MOVER_DX * dir[1], period: MOVER_PERIOD, prevX: hazard.x, prevY: hazard.y };
      }
      slide(hazard._box);
    }
  },
  // Player-placed blocks that are simply solid (planks).
  solidHazards() {
    return this.hazards.filter((hazard) => ["plank", "mirror", "bigblock", "belt", "fan", "generator", "firework"].includes(hazard.kind));
  },
  // A Generator powers up any fan or spring it shares an edge with (corners alone do not count).
  // Every Generator beats together: GENERATOR_ON seconds running, then GENERATOR_OFF resting. The
  // clock is the one the moving platforms use, which starts afresh each round, so every player in
  // the room sees the same beat at the same time.
  generatorsOn() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const t = ((now - this.moverEpoch) / 1000) % (GENERATOR_ON + GENERATOR_OFF);
    return t < GENERATOR_ON;
  },
  // The Generators feeding a fan or spring: the ones touching it, plus any chained on behind those,
  // up to GENERATOR_MAX. Empty while the Generators are resting.
  feeders(item) {
    if (!this.generatorsOn()) return [];
    const all = this.hazards.filter((h) => h.kind === "generator" && h !== item);
    const group = [], queue = all.filter((g) => this.touching(g, item));
    while (queue.length && group.length < GENERATOR_MAX) {
      const g = queue.shift();
      if (group.includes(g)) continue;
      group.push(g);
      for (const other of all) if (!group.includes(other) && this.touching(other, g)) queue.push(other);
    }
    return group;
  },
  powerOf(item) { return this.feeders(item).length; },
  // Is this Generator part of a chain powering something right now? (Only for how it is drawn.)
  generatorLive(g) {
    return this.hazards.some((item) => ["fan", "spring", "belt"].includes(item.kind) && this.feeders(item).includes(g));
  },
  touching(a, b) {
    const sideBySide = (a.x + a.w === b.x || b.x + b.w === a.x) && a.y < b.y + b.h && b.y < a.y + a.h;
    const stacked = (a.y + a.h === b.y || b.y + b.h === a.y) && a.x < b.x + b.w && b.x < a.x + a.w;
    return sideBySide || stacked;
  },
  // How high a fan's updraft reaches: 4 tiles, and two more for every Generator feeding it.
  fanReach(fan) { return FAN_LIFT * (1 + 0.5 * this.powerOf(fan)); },
    // Which way a fan blows and the box its draft fills. 0 = up, 1 = right, 2 = down, 3 = left.
  fanDraft(fan) {
    const reach = this.fanReach(fan), rot = (fan.rot || 0) % 4;
    const dir = [[0, -1], [1, 0], [0, 1], [-1, 0]][rot];
    const zone = [
      { x: fan.x + 2, y: fan.y - reach, w: fan.w - 4, h: reach },
      { x: fan.x + fan.w, y: fan.y + 2, w: reach, h: fan.h - 4 },
      { x: fan.x + 2, y: fan.y + fan.h, w: fan.w - 4, h: reach },
      { x: fan.x - reach, y: fan.y + 2, w: reach, h: fan.h - 4 },
    ][rot];
    return { dx: dir[0], dy: dir[1], zone };
  },
  // Every moving platform, course-built or player-placed, as a box the physics can use.
  movingSolids() {
    return this.movers.concat(this.hazards.filter((hazard) => hazard.kind === "mover" && hazard._box).map((hazard) => hazard._box));
  },

  // Pencil blocks that still exist right now. Expired ones are dropped here, so the
  // physics and the drawing always agree on what is solid.
  drawnSolids() {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (this.drawn.length) this.drawn = this.drawn.filter((block) => block.until > now);
    return this.drawn;
  },

  // A custom course from the editor (or a saved one): same shape as the built-ins, theme by name.
  // Which of a course's spawn spots is mine: my place in the room's player list (0 when offline).
  spawnSlot() {
    if (typeof Game === "undefined" || typeof Network === "undefined" || !Game.players) return 0;
    return Math.max(0, Game.players.findIndex((player) => player.id === Network.id));
  },

  applyCustom(level) {
    this.index = -2;
    this.w = level.cols * TILE; this.h = level.rows * TILE;
    this.name = level.name;
    this.theme = THEMES[level.theme] || THEMES.neon;
    this.solids = level.solids.map((solid) => ({ ...solid }));
    this.hazards = level.hazards.map((hazard) => ({ ...hazard }));
    this.doors = (level.doors || []).map((door) => ({ ...door }));   // secret trap doors: solid ground until someone drops through
    this.decor = level.decor || [];
    this.starts = (level.starts || [level.start]).map((spot) => ({ ...spot }));
    this.start = { ...this.starts[this.spawnSlot() % this.starts.length] };
    this.flag = { ...level.flag };
    this.scenery = []; this.drawn = [];
    this.ee = false; this.lava = null; this.lavaRising = false;
    this.movers = (level.movers || []).map((mover) => ({ ...mover, baseX: mover.x, baseY: mover.y, prevX: mover.x, prevY: mover.y }));
    this.moverEpoch = typeof performance !== "undefined" ? performance.now() : Date.now();
  },

  // Where the lava surface is right now (world y). Infinity when this course has none. It sits on
  // the floor until the run starts (lavaRising), then climbs to lava.top over lava.seconds.
  lavaY() {
    if (!this.lava) return Infinity;
    if (!this.lavaRising) return this.h;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const progress = Math.min(1, (now - this.moverEpoch) / 1000 / this.lava.seconds);
    return this.h - progress * (this.h - this.lava.top);
  },

  // The title screen: a random little world to hop around in behind the menu.
  // A random theme, a full floor, a few floating ledges, no traps and no flag.
  loadTitle(wantedTheme) {
    this.index = -1;
    this.w = LEVEL_W; this.h = LEVEL_H;
    this.name = "Title";
    this.ee = false; this.lava = null; this.lavaRising = false;
    const themeNames = Object.keys(THEMES).filter((name) => name !== "northpole");   // the North Pole is only the winter title
    const themeName = THEMES[wantedTheme] ? wantedTheme : this.winterSeason() ? "northpole" : themeNames[Math.floor(Math.random() * themeNames.length)];
    this.titleTheme = themeName;
    this.theme = THEMES[themeName];
    this.hazards = [];
    this.flag = { x: -1000, y: 0, w: TILE, h: TILE * 2 };   // parked off-screen: nothing to finish
    this.solids = [tileRect(0, 17, 32, 1)];
    this.doors = [];
    this.decor = [];
    let col = 1 + Math.floor(Math.random() * 3);
    while (col < 28) {
      const width = 2 + Math.floor(Math.random() * 3), row = 9 + Math.floor(Math.random() * 6);
      this.solids.push(tileRect(col, row, width, 1));
      col += width + 2 + Math.floor(Math.random() * 3);
    }
    for (let i = 0; i < 2; i++) {   // a couple of steps on the floor, away from where you spawn
      const c = 9 + Math.floor(Math.random() * 21);
      this.solids.push(tileRect(c, 16, 1 + Math.floor(Math.random() * 2), 1));
    }
    this.start = { x: 5 * TILE, y: 17 * TILE - 26 };
    this.movers = [];
    this.scenery = makeScenery(themeName);
    this.sceneryId = Math.random();
  },

  // Background decoration for the title screen. Everything is drawn from the theme's
  // own colors so it always matches. `time` in seconds makes stars twinkle and clouds drift.
  drawScenery(ctx) {
    const t = this.theme;
    const time = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const groundY = 17 * TILE;
    ctx.save();
    for (const item of this.scenery) {
      if (item.kind === "star") {
        ctx.globalAlpha = 0.45 + 0.45 * Math.sin(time * 2 + item.phase);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "moon" || item.kind === "sun") {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = item.tint || (item.kind === "sun" ? "#ffe066" : "#f4f1e0");
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        if (item.kind === "moon") { ctx.fillStyle = t.bg; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(item.x + item.r * 0.3, item.y - item.r * 0.2, item.r * 0.3, 0, Math.PI * 2); ctx.fill(); }
      } else if (item.kind === "building") {
        // A tower on the skyline with rows of windows, some lit, one flickering.
        ctx.globalAlpha = item.layer ? 0.9 : 0.55;
        ctx.fillStyle = item.layer ? "#0d1230" : "#141a3d";
        ctx.fillRect(item.x, groundY - item.h, item.w, item.h);
        for (let wy = groundY - item.h + 8; wy < groundY - 6; wy += 12) for (let wx = item.x + 5; wx < item.x + item.w - 6; wx += 10) {
          const lit = Math.sin(wx * 12.9 + wy * 7.3 + item.seed) > 0.1;
          const flicker = Math.sin(time * 3 + wx + wy) > 0.97;
          if (lit !== flicker) { ctx.fillStyle = "#ffd23c"; ctx.globalAlpha = item.layer ? 0.85 : 0.4; ctx.fillRect(wx, wy, 5, 6); }
        }
      } else if (item.kind === "shooting") {
        // Once per period a streak crosses the top of the sky.
        const t = ((time + item.offset) % item.period) / item.period;
        if (t < 0.15) {
          const p = t / 0.15, sx = LEVEL_W * (1.1 - p * 1.2), sy = 40 + p * 140;
          ctx.globalAlpha = 0.9 * (1 - p); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 60, sy - 18); ctx.stroke();
        }
      } else if (item.kind === "waves") {
        // Rolling water below the beach, two bands sliding at different speeds.
        const base = groundY - (item.layer ? 22 : 46), amp = item.layer ? 5 : 8;
        ctx.globalAlpha = item.layer ? 0.9 : 0.6;
        ctx.fillStyle = item.layer ? "#2f7fd6" : "#5fb0ff";
        ctx.beginPath(); ctx.moveTo(0, groundY);
        for (let x = 0; x <= LEVEL_W; x += 12) ctx.lineTo(x, base + Math.sin(x * 0.04 + time * (item.layer ? 1.6 : 1.1) + item.seed) * amp);
        ctx.lineTo(LEVEL_W, groundY); ctx.closePath(); ctx.fill();
      } else if (item.kind === "boat") {
        const x = ((item.x + time * item.speed) % (LEVEL_W + 200)) - 100, y = groundY - 52 + Math.sin(time * 1.4) * 4;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = "#8a4a2a"; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x + 22, y); ctx.lineTo(x + 14, y + 10); ctx.lineTo(x - 14, y + 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f4f1e0"; ctx.fillRect(x - 1, y - 30, 2, 30); ctx.beginPath(); ctx.moveTo(x + 1, y - 30); ctx.lineTo(x + 18, y - 8); ctx.lineTo(x + 1, y - 6); ctx.closePath(); ctx.fill();
      } else if (item.kind === "gull") {
        const x = ((item.x + time * item.speed) % (LEVEL_W + 100)) - 50, y = item.y + Math.sin(time * 2 + item.phase) * 6, flap = Math.sin(time * 8 + item.phase) * 4;
        ctx.globalAlpha = 0.8; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x - 8, y - flap); ctx.lineTo(x, y); ctx.lineTo(x + 8, y - flap); ctx.stroke();
      } else if (item.kind === "volcano") {
        // A dark cone with a glowing mouth and a lava trickle.
        ctx.globalAlpha = 0.95; ctx.fillStyle = "#24100c";
        ctx.beginPath(); ctx.moveTo(item.x - item.w / 2, groundY); ctx.lineTo(item.x - 18, groundY - item.h); ctx.lineTo(item.x + 18, groundY - item.h); ctx.lineTo(item.x + item.w / 2, groundY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ff5a1f"; ctx.shadowColor = "#ff8c1a"; ctx.shadowBlur = 25 + Math.sin(time * 3) * 8;
        ctx.fillRect(item.x - 18, groundY - item.h - 3, 36, 5);
        ctx.fillRect(item.x + 4, groundY - item.h, 5, item.h * 0.55);
        ctx.shadowBlur = 0;
      } else if (item.kind === "ember") {
        // Sparks drifting up and away, fading as they rise.
        const life = ((time * item.speed + item.phase) % 220) / 220, x = item.x + Math.sin(time + item.phase) * 14, y = groundY - life * 260;
        ctx.globalAlpha = 0.9 * (1 - life); ctx.fillStyle = life < 0.5 ? "#ffd23c" : "#ff5a1f";
        ctx.beginPath(); ctx.arc(x, y, item.r, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "lollipop") {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#ffffff"; ctx.fillRect(item.x - 2, groundY - item.h, 4, item.h);
        ctx.fillStyle = `hsl(${item.hue}, 90%, 70%)`; ctx.beginPath(); ctx.arc(item.x, groundY - item.h, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(item.x, groundY - item.h, 9, 0.4, 3.6); ctx.stroke();
      } else if (item.kind === "gravestone") {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.translate(item.x, groundY); ctx.rotate(item.lean);
        ctx.fillStyle = t.solid;
        if (item.cross) {
          ctx.fillRect(-3, -item.h, 6, item.h);
          ctx.fillRect(-11, -item.h * 0.78, 22, 6);
        } else {
          ctx.beginPath();
          ctx.moveTo(-10, 0); ctx.lineTo(-10, -item.h + 10);
          ctx.arc(0, -item.h + 10, 10, Math.PI, 0);
          ctx.lineTo(10, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = t.solidTop; ctx.globalAlpha = 0.2;   // a worn inscription
          ctx.fillRect(-5, -item.h + 14, 10, 2); ctx.fillRect(-5, -item.h + 20, 10, 2);
        }
        ctx.restore();
      } else if (item.kind === "deadtree") {
        ctx.globalAlpha = 0.7; ctx.strokeStyle = t.solid; ctx.lineCap = "round";
        const { x, h } = item;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, groundY - h); ctx.stroke();
        ctx.lineWidth = 3;
        for (const [dx, from, to] of [[-18, 0.45, 0.62], [16, 0.55, 0.72], [-12, 0.72, 0.86], [13, 0.8, 0.94]]) {
          ctx.beginPath(); ctx.moveTo(x, groundY - h * from); ctx.lineTo(x + dx, groundY - h * to); ctx.stroke();
        }
      } else if (item.kind === "riser") {
        // Up out of the grave, a while standing, then back down. Whatever is still below the
        // ground is hidden behind the floor, which is drawn after the scenery.
        const cycle = ((time + item.offset) % item.period) / item.period;
        const out = cycle < 0.22 ? cycle / 0.22 : cycle < 0.6 ? 1 : cycle < 0.78 ? 1 - (cycle - 0.6) / 0.18 : 0;
        if (out > 0.02) {
          const h = item.h, top = groundY - out * h, x = item.x + Math.sin(time * 2 + item.offset) * 2;
          ctx.globalAlpha = 0.9;
          if (item.who === "zombie") {
            ctx.fillStyle = "#4e7a42";
            ctx.fillRect(x - 6, top + h * 0.32, 12, h * 0.7);                       // body
            ctx.fillRect(x - 13, top + h * 0.3, 5, h * 0.3);                        // arms reaching up
            ctx.fillRect(x + 8, top + h * 0.3, 5, h * 0.3);
            ctx.fillStyle = "#79ad63";
            ctx.beginPath(); ctx.arc(x, top + h * 0.2, h * 0.17, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = "#dbe6e0";
            ctx.fillRect(x - 2, top + h * 0.34, 4, h * 0.66);                       // spine
            for (let r = 0; r < 3; r++) ctx.fillRect(x - 7, top + h * (0.42 + r * 0.1), 14, 2);   // ribs
            ctx.fillRect(x - 12, top + h * 0.32, 4, h * 0.28);                      // arms
            ctx.fillRect(x + 8, top + h * 0.32, 4, h * 0.28);
            ctx.beginPath(); ctx.arc(x, top + h * 0.2, h * 0.16, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = t.bg;                                                    // eye sockets
            ctx.fillRect(x - 5, top + h * 0.16, 3, 3); ctx.fillRect(x + 2, top + h * 0.16, 3, 3);
          }
        }
      } else if (item.kind === "ghost") {
        const x = ((item.x + time * item.speed) % (LEVEL_W + 120)) - 60;
        const y = item.y + Math.sin(time * 1.1 + item.phase) * 22;
        const s = item.size;
        ctx.globalAlpha = 0.3 + 0.1 * Math.sin(time * 2 + item.phase);
        ctx.fillStyle = "#e8f4ef";
        ctx.beginPath();
        ctx.arc(x, y, s * 0.55, Math.PI, 0);                    // a rounded head
        ctx.lineTo(x + s * 0.55, y + s * 0.5);
        for (let k = 0; k < 3; k++) {                           // and a wavy tail
          const step = s * 0.37;
          ctx.quadraticCurveTo(x + s * 0.55 - step * (k + 0.5), y + s * 0.5 + (k % 2 ? -6 : 6), x + s * 0.55 - step * (k + 1), y + s * 0.5);
        }
        ctx.lineTo(x - s * 0.55, y);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.7; ctx.fillStyle = t.bg;            // two dark eyes
        ctx.beginPath(); ctx.arc(x - s * 0.2, y - s * 0.05, s * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + s * 0.2, y - s * 0.05, s * 0.1, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "bat") {
        const x = ((item.x + time * item.speed) % (LEVEL_W + 80)) - 40;
        const y = item.y + Math.sin(time * 1.7 + item.phase) * 18;
        const flap = Math.sin(time * 9 + item.phase), s = item.size;
        ctx.globalAlpha = 0.8; ctx.fillStyle = t.dust;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x - s, y - s * flap, x - s * 2, y + s * 0.3);
        ctx.lineTo(x, y + s * 0.5);
        ctx.lineTo(x + s * 2, y + s * 0.3);
        ctx.quadraticCurveTo(x + s, y - s * flap, x, y);
        ctx.closePath(); ctx.fill();
      } else if (item.kind === "rain") {
        const y = ((item.y + time * item.speed) % (LEVEL_H + 40)) - 20;
        ctx.globalAlpha = 0.35; ctx.strokeStyle = "#bcd8ff"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(item.x, y); ctx.lineTo(item.x - 3, y + item.len); ctx.stroke();
      } else if (item.kind === "lightning") {
        // The sky lights up for a moment, then a fainter afterglow.
        const since = (time + item.offset) % item.period;
        if (since < 0.18) {
          ctx.globalAlpha = since < 0.06 ? 0.45 : 0.16;
          ctx.fillStyle = "#cfe4ff";
          ctx.fillRect(0, 0, LEVEL_W, LEVEL_H);
        }
      } else if (item.kind === "firefly") {
        const x = item.x + Math.sin(time * 0.5 + item.phase) * item.drift;
        const y = item.y + Math.cos(time * 0.37 + item.phase) * item.drift * 0.7;
        ctx.globalAlpha = 0.3 + 0.45 * Math.sin(time * 3 + item.phase);
        ctx.fillStyle = "#d8ff7a"; ctx.shadowColor = "#d8ff7a"; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(x, y, item.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      } else if (item.kind === "vine") {
        ctx.globalAlpha = 0.5; ctx.strokeStyle = t.solidTop; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(item.x, 0);
        for (let y = 0; y <= item.len; y += 12) ctx.lineTo(item.x + Math.sin(y * 0.06 + time * 0.6 + item.phase) * 7, y);
        ctx.stroke();
      } else if (item.kind === "mist") {
        const x = ((item.seed + time * item.speed) % (LEVEL_W + 400)) - 200;
        ctx.globalAlpha = 0.12; ctx.fillStyle = t.solidTop;
        ctx.beginPath(); ctx.ellipse(x, item.y, 200, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x - 340, item.y + 12, 170, 18, 0, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "pyramid") {
        ctx.globalAlpha = 0.7; ctx.fillStyle = t.solid;
        ctx.beginPath(); ctx.moveTo(item.x - item.w / 2, groundY); ctx.lineTo(item.x, groundY - item.h); ctx.lineTo(item.x + item.w / 2, groundY); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.3; ctx.fillStyle = t.solidTop;   // the lit face
        ctx.beginPath(); ctx.moveTo(item.x, groundY - item.h); ctx.lineTo(item.x + item.w / 2, groundY); ctx.lineTo(item.x + item.w * 0.12, groundY); ctx.closePath(); ctx.fill();
      } else if (item.kind === "sandwind") {
        const x = ((item.x + time * item.speed) % (LEVEL_W + 120)) - 60;
        const y = item.y + Math.sin(time * 1.4 + item.phase) * 6;
        ctx.globalAlpha = 0.3; ctx.strokeStyle = "#fff0cf"; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + item.len, y - 2); ctx.stroke();
      } else if (item.kind === "aurora") {
        // Three curtains of light per band, each swaying at its own pace.
        for (let k = 0; k < 3; k++) {
          const sway = Math.sin(time * item.speed + item.phase + k) * 26;
          const colour = `hsla(${item.hue + k * 18}, 90%, 65%,`;
          const grad = ctx.createLinearGradient(0, 20, 0, 320);
          grad.addColorStop(0, colour + " 0)");
          grad.addColorStop(0.45, colour + " 0.5)");
          grad.addColorStop(1, colour + " 0)");
          ctx.globalAlpha = 0.5; ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(item.x + sway - item.w / 2, 10);
          ctx.lineTo(item.x + sway + item.w / 2, 10);
          ctx.lineTo(item.x - sway + item.w / 3, 320);
          ctx.lineTo(item.x - sway - item.w / 3, 320);
          ctx.closePath(); ctx.fill();
        }
      } else if (item.kind === "snowfall") {
        ctx.globalAlpha = 0.8; ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(item.x + Math.sin(time * 0.9 + item.phase) * 12, (item.y + time * item.speed) % LEVEL_H, item.r, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "pine") {
        // A fir tree in three tiers, snow on the upper half of each.
        const { x, h } = item;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#4a2f1a"; ctx.fillRect(x - 3, groundY - h * 0.18, 6, h * 0.18);
        for (let k = 0; k < 3; k++) {
          const base = groundY - h * (0.16 + k * 0.26), half = h * (0.3 - k * 0.07), tip = base - h * 0.34;
          ctx.fillStyle = "#14502f"; ctx.beginPath(); ctx.moveTo(x, tip); ctx.lineTo(x + half, base); ctx.lineTo(x - half, base); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#f3fbff"; ctx.beginPath(); ctx.moveTo(x, tip); ctx.lineTo(x + half * 0.6, tip + (base - tip) * 0.6); ctx.lineTo(x - half * 0.6, tip + (base - tip) * 0.6); ctx.closePath(); ctx.fill();
        }
      } else if (item.kind === "igloo") {
        const { x, h } = item;   // h is its radius
        ctx.globalAlpha = 0.95; ctx.fillStyle = "#e8f6ff";
        ctx.beginPath(); ctx.arc(x, groundY, h, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#a9c8e0"; ctx.lineWidth = 1.5;
        for (let k = 1; k <= 3; k++) {   // rows of ice blocks
          const rise = h * k * 0.25, half = Math.sqrt(h * h - rise * rise);
          ctx.beginPath(); ctx.moveTo(x - half, groundY - rise); ctx.lineTo(x + half, groundY - rise); ctx.stroke();
        }
        ctx.fillStyle = "#e8f6ff"; ctx.fillRect(x + h * 0.3, groundY - h * 0.34, h * 0.8, h * 0.34);   // the tunnel
        ctx.fillStyle = "#16233d"; ctx.beginPath(); ctx.arc(x + h * 0.7, groundY, h * 0.24, Math.PI, 0); ctx.closePath(); ctx.fill();
      } else if (item.kind === "polesign") {
        // The North Pole itself: a candy-striped pole with a sign and a star on top.
        const { x, h } = item;
        ctx.globalAlpha = 0.95;
        for (let k = 0; k < h / 10; k++) { ctx.fillStyle = k % 2 ? "#ffffff" : "#e03a3a"; ctx.fillRect(x - 3, groundY - (k + 1) * 10, 6, 10); }
        ctx.fillStyle = "#f2e2c0"; ctx.fillRect(x - 32, groundY - h - 8, 64, 17);
        ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 2; ctx.strokeRect(x - 32, groundY - h - 8, 64, 17);
        ctx.fillStyle = "#7a1f2b"; ctx.font = "bold 9px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("NORTH POLE", x, groundY - h + 4);
        ctx.textAlign = "start";
        ctx.fillStyle = "#ffd23c"; ctx.beginPath(); ctx.arc(x, groundY - h - 15, 4.5, 0, Math.PI * 2); ctx.fill();
      } else if (item.kind === "workshop") {
        // Santa's workshop: a log cabin with a snowy roof, glowing windows, twinkling lights, and a smoking chimney.
        const { x } = item;
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = "#6b3b24"; ctx.fillRect(x - 55, groundY - 60, 110, 60);
        ctx.fillStyle = "#4a2616"; for (let k = 1; k < 4; k++) ctx.fillRect(x - 55, groundY - 15 * k, 110, 2);
        ctx.fillStyle = "#7a4a2a"; ctx.fillRect(x + 26, groundY - 104, 14, 30);   // chimney
        ctx.fillStyle = "#b02a2a"; ctx.beginPath(); ctx.moveTo(x - 68, groundY - 58); ctx.lineTo(x, groundY - 108); ctx.lineTo(x + 68, groundY - 58); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(x - 36, groundY - 83); ctx.lineTo(x, groundY - 108); ctx.lineTo(x + 36, groundY - 83); ctx.quadraticCurveTo(x, groundY - 90, x - 36, groundY - 83); ctx.closePath(); ctx.fill();
        for (const wx of [x - 40, x + 22]) {   // windows that glow warmly
          ctx.fillStyle = "#ffd36b"; ctx.shadowColor = "#ffb347"; ctx.shadowBlur = 12;
          ctx.fillRect(wx, groundY - 44, 18, 18); ctx.shadowBlur = 0;
          ctx.fillStyle = "#6b3b24"; ctx.fillRect(wx + 8, groundY - 44, 2, 18); ctx.fillRect(wx, groundY - 36, 18, 2);
        }
        ctx.fillStyle = "#3a1d10"; ctx.fillRect(x - 9, groundY - 34, 18, 34);   // door
        const lightColors = ["#ff4d4d", "#ffd23c", "#4df07a", "#4db8ff"];
        for (let k = 0; k < 9; k++) {   // string lights along the eaves
          ctx.fillStyle = lightColors[k % 4]; ctx.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(time * 2 + k));
          ctx.beginPath(); ctx.arc(x - 62 + k * 15.5, groundY - 62 + 4 * Math.sin((k / 8) * Math.PI), 2.6, 0, Math.PI * 2); ctx.fill();
        }
        for (let k = 0; k < 4; k++) {   // smoke from the chimney
          const p = (time * 0.3 + k * 0.25) % 1;
          ctx.globalAlpha = 0.5 * (1 - p); ctx.fillStyle = "#cfd8e8";
          ctx.beginPath(); ctx.arc(x + 33 + Math.sin(time + k * 2) * 6 * p + p * 10, groundY - 108 - p * 60, 4 + p * 8, 0, Math.PI * 2); ctx.fill();
        }
      } else if (item.kind === "cloud") {
        const x = ((item.x + time * item.speed) % (LEVEL_W + 200)) - 100;
        ctx.globalAlpha = item.dark ? 0.9 : 0.8; ctx.fillStyle = item.dark ? "#2a3350" : item.pink ? "#fff0f7" : "#ffffff";
        for (const [dx, dy, r] of [[0, 0, item.w * 0.22], [item.w * 0.25, -item.w * 0.08, item.w * 0.28], [item.w * 0.5, 0, item.w * 0.2]]) {
          ctx.beginPath(); ctx.arc(x + dx, item.y + dy, r, 0, Math.PI * 2); ctx.fill();
        }
      } else if (item.kind === "hills") {
        // Two rolling silhouettes: the far one fainter and taller, the near one darker.
        const base = groundY - (item.layer === 0 ? 40 : 8), amp = item.layer === 0 ? 70 : 38;
        ctx.globalAlpha = item.layer === 0 ? 0.45 : 0.85;
        ctx.fillStyle = t.solid;
        ctx.beginPath(); ctx.moveTo(0, groundY);
        for (let x = 0; x <= LEVEL_W; x += 20) ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + item.seed) * Math.cos(x * 0.004 + item.seed * 0.5)));
        ctx.lineTo(LEVEL_W, groundY); ctx.closePath(); ctx.fill();
      } else {
        // Props standing on the floor, drawn as soft silhouettes.
        ctx.globalAlpha = 0.75;
        const { x, h } = item;
        if (item.kind === "tree") {
          ctx.fillStyle = t.solid; ctx.fillRect(x - 3, groundY - h * 0.45, 6, h * 0.45);
          ctx.fillStyle = t.solidTop; ctx.beginPath(); ctx.arc(x, groundY - h * 0.6, h * 0.35, 0, Math.PI * 2); ctx.fill();
        } else if (item.kind === "cactus") {
          ctx.fillStyle = t.solidTop;
          ctx.fillRect(x - 4, groundY - h, 8, h);
          ctx.fillRect(x - 14, groundY - h * 0.6, 10, 5); ctx.fillRect(x - 14, groundY - h * 0.6, 5, h * 0.25);
          ctx.fillRect(x + 4, groundY - h * 0.75, 10, 5); ctx.fillRect(x + 9, groundY - h * 0.75, 5, h * 0.3);
        } else if (item.kind === "crystal") {
          ctx.fillStyle = t.solidTop; ctx.globalAlpha = 0.5;
          for (const [dx, hh] of [[-10, h * 0.6], [0, h], [9, h * 0.7]]) { ctx.beginPath(); ctx.moveTo(x + dx - 5, groundY); ctx.lineTo(x + dx, groundY - hh); ctx.lineTo(x + dx + 5, groundY); ctx.closePath(); ctx.fill(); }
        } else if (item.kind === "tower") {
          ctx.fillStyle = t.solid; ctx.fillRect(x - 8, groundY - h, 16, h);
          ctx.fillStyle = t.spike; ctx.globalAlpha = 0.4 + 0.6 * (Math.sin(time * 3 + x) > 0 ? 1 : 0);
          ctx.fillRect(x - 2, groundY - h - 4, 4, 4);
        } else {   // stump
          ctx.fillStyle = t.solid; ctx.fillRect(x - 6, groundY - h * 0.3, 12, h * 0.3);
        }
      }
    }
    ctx.restore();
  },

  // A trap door sits flush in the ground. Unfound, it is just a faint seam you have to look for;
  // once used it is an open hatch, a dark hole with the lid flung up, settling ajar after a moment.
  drawDoor(ctx, door, t) {
    if (!door._found) {
      ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(door.x + 2.5, door.y + 3.5, door.w - 5, door.h - 6);
      return;
    }
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    ctx.fillStyle = "#07070d";
    ctx.fillRect(door.x + 2, door.y + 2, door.w - 4, door.h - 2);
    const swing = door._openUntil && now < door._openUntil ? 1 : 0.35;
    ctx.strokeStyle = t.solidTop;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(door.x + 2, door.y + 2);
    ctx.lineTo(door.x + 2 + (door.w - 4) * (1 - swing), door.y + 2 - (door.h - 4) * swing);
    ctx.stroke();
  },

  draw(ctx) {
    const t = this.theme;

    // Background first, then everything else on top of it.
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, this.w, this.h);
    if (this.scenery.length) this.drawScenery(ctx);
        else if (t.deco) this.drawBackdrop(ctx, t);

    // Faint grid so you can see the tiles. Handy when we start placing pieces.
    ctx.strokeStyle = t.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.w; x += TILE) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.h); ctx.stroke();
    }
    for (let y = 0; y <= this.h; y += TILE) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.w, y); ctx.stroke();
    }
    this.drawDecor(ctx, "back");
    // Solids: blocks with a bright top edge
    for (const s of this.solids) {
      ctx.fillStyle = t.solid;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = t.solidTop;
      ctx.fillRect(s.x, s.y, s.w, 3);
    }
    this.drawDecor(ctx, "front");
    // Trap doors: a secret until someone uses one.
    for (const door of this.doors) this.drawDoor(ctx, door, t);
    // The course's moving platforms.
    for (const mover of this.movers) this.drawMover(ctx, mover, t);

    // Traps. Each kind looks different so you know what you are running at:
    //   spike    kills on touch (the level's built-in hazards are spikes too)
    //   crumble  a fake platform that gives way just after you land on it
    //   glue     slows you to a crawl, and you cannot jump while in it
    //   bumper   flings you sideways, away from it
    //   spring   a launch pad: land on it and fly upward
    //   ice      slippery: you keep sliding after you stop pushing
    //   decoy    looks exactly like spikes to everyone but its owner, and does nothing
    // Pencil sketches: paper-white squares outlined in the drawer's color, fading out.
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    for (const block of this.drawnSolids()) {
      ctx.globalAlpha = Math.min(1, (block.until - now) / 600);
      ctx.fillStyle = "#f4f1e0";
      ctx.fillRect(block.x, block.y, block.w, block.h);
      ctx.strokeStyle = block.color || "#ffd23c";
      ctx.lineWidth = 2;
      ctx.strokeRect(block.x + 1, block.y + 1, block.w - 2, block.h - 2);
      ctx.globalAlpha = 1;
    }

    for (const hazard of this.hazards) {
      if (hazard.kind === "crumble") { this.drawCrumbler(ctx, hazard, t); continue; }
      if (hazard.kind === "glue") { this.drawGlue(ctx, hazard); continue; }
      if (hazard.kind === "bumper") { this.drawBumper(ctx, hazard); continue; }
      if (hazard.kind === "spring") { this.drawSpring(ctx, hazard); continue; }
      if (hazard.kind === "ice") { this.drawIce(ctx, hazard); continue; }
      if (hazard.kind === "portal") { if (!hazard.taken) this.drawPortal(ctx, hazard); continue; }
      if (hazard.kind === "heart") { if (!hazard.taken) this.drawHeart(ctx, hazard); continue; }
      if (["bat", "buckler", "boots", "feather", "speedshoes"].includes(hazard.kind)) { if (!hazard.taken) this.drawPickup(ctx, hazard); continue; }
      if (hazard.kind === "bigblock") { this.drawPlank(ctx, hazard, t); continue; }
      if (hazard.kind === "belt") { this.drawBelt(ctx, hazard, t, this.powerOf(hazard)); continue; }
      if (hazard.kind === "fan") { this.drawFan(ctx, hazard, t); continue; }
      if (hazard.kind === "generator") { this.drawGenerator(ctx, hazard, t); continue; }
      if (hazard.kind === "firework") { this.drawLauncher(ctx, hazard, t); continue; }
      if (hazard.kind === "mover") { this.drawMover(ctx, hazard._box || hazard, t, true); continue; }
      if (hazard.kind === "plank") { this.drawPlank(ctx, hazard, t); continue; }
      if (hazard.kind === "mirror") { this.drawMirror(ctx, hazard); continue; }
      // spikes and decoys draw the same; the owner of a decoy gets a faint dashed outline
      if (hazard.kind === "decoy" && typeof Network !== "undefined" && hazard.owner === Network.id) {
        ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1;
        ctx.strokeRect(hazard.x + 1, hazard.y + 1, hazard.w - 2, hazard.h - 2); ctx.restore();
      }
      this.drawSpikesRotated(ctx, hazard, t);
    }

    // Rising lava: a glowing pool with a wavy surface, over everything it has swallowed.
    if (this.lava) {
      const surface = this.lavaY();
      const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
      ctx.save();
      ctx.shadowColor = "#ff8c1a"; ctx.shadowBlur = 24;
      ctx.fillStyle = "#ff5a1f";
      ctx.beginPath(); ctx.moveTo(0, this.h);
      for (let x = 0; x <= this.w; x += 16) ctx.lineTo(x, surface + Math.sin(x * 0.05 + now * 3) * 4);
      ctx.lineTo(this.w, this.h); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffd23c"; ctx.globalAlpha = 0.6;
      for (let x = 8; x < this.w; x += 40) { const r = 2 + (Math.sin(x + now * 2) + 1) * 2; ctx.beginPath(); ctx.arc(x, surface + 10 + Math.sin(x * 0.3 + now) * 4, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    // Flag: a pole and a triangle
    const f = this.flag;
    ctx.fillStyle = t.pole;
    ctx.fillRect(f.x + 4, f.y, 3, f.h);
    ctx.fillStyle = "#ffd23c";
    ctx.beginPath();
    ctx.moveTo(f.x + 7, f.y + 2);
    ctx.lineTo(f.x + 26, f.y + 10);
    ctx.lineTo(f.x + 7, f.y + 18);
    ctx.closePath();
    ctx.fill();
  },

  // A picture of an item for the build-phase cards: the trap drawn into a 30x30 box,
  // or a pink eraser block with a white X.
  drawItemIcon(ctx, item) {
    const box = { x: 0, y: 0, w: TILE, h: TILE };
    const t = this.theme;
    ctx.clearRect(0, 0, TILE, TILE);
    if (item === "pencil") {
      // A yellow pencil on the slant: pink eraser, wood tip, dark point.
      ctx.save(); ctx.translate(15, 15); ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = "#ff8fb0"; ctx.fillRect(-14, -4, 5, 8);
      ctx.fillStyle = "#ffd23c"; ctx.fillRect(-9, -4, 16, 8);
      ctx.fillStyle = "#f0c9a0"; ctx.beginPath(); ctx.moveTo(7, -4); ctx.lineTo(14, 0); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#0b0b14"; ctx.beginPath(); ctx.moveTo(11, -1.7); ctx.lineTo(14, 0); ctx.lineTo(11, 1.7); ctx.closePath(); ctx.fill();
      ctx.restore();
      return;
    }
    if (item === "portal") { this.drawPortal(ctx, box); return; }
    if (item === "mover") { this.drawMover(ctx, box, t, true); return; }
    if (item === "plank") { this.drawPlank(ctx, { x: 2, y: 11, w: 26, h: 8 }, t); return; }
    if (item === "longspike") { this.drawSpikes(ctx, { x: 1, y: 14, w: 28, h: 16 }, t, 7); return; }
    if (item === "mirror") { this.drawMirror(ctx, box); return; }
    if (item === "heart") { this.drawHeart(ctx, box); return; }
    if (item === "boots") { this.drawBoots(ctx, 15, 15); return; }
    if (item === "feather") { this.drawFeather(ctx, 15, 15); return; }
    if (item === "speedshoes") { this.drawShoes(ctx, 15, 15); return; }
    if (item === "bigblock") { this.drawPlank(ctx, { x: 4, y: 4, w: 22, h: 22 }, t); return; }
    if (item === "belt") { this.drawBelt(ctx, { ...box, rot: 0 }, t); return; }
    if (item === "fan") { this.drawFan(ctx, box, t); return; }
    if (item === "generator") { this.drawGenerator(ctx, box, t, true); return; }
    if (item === "firework") { this.drawLauncher(ctx, box, t, true); return; }
    if (item === "bat") { this.drawBat(ctx, 8, 24, -Math.PI / 4); return; }
    if (item === "buckler") { this.drawBuckler(ctx, 15, 15, 11); return; }
    if (item === "eraser") {
      ctx.fillStyle = "#ff3c78";
      ctx.fillRect(3, 8, 24, 16);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(9, 11); ctx.lineTo(21, 21); ctx.moveTo(21, 11); ctx.lineTo(9, 21); ctx.stroke();
      return;
    }
    if (item === "crumble") { this.drawCrumbler(ctx, { ...box, kind: "crumble" }, t); return; }
    if (item === "glue") { this.drawGlue(ctx, box, ["bottom"]); return; }
    if (item === "bumper") { this.drawBumper(ctx, box); return; }
    if (item === "spring") { this.drawSpring(ctx, box); return; }
    if (item === "ice") { this.drawIce(ctx, box); return; }
    if (item === "decoy") {
      // spikes with a question mark: they only LOOK deadly
      ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.strokeRect(1, 1, TILE - 2, TILE - 2); ctx.restore();
    }
    // spikes
    ctx.fillStyle = t.spike;
    for (let x = 0; x < TILE; x += 12) {
      ctx.beginPath(); ctx.moveTo(x, TILE); ctx.lineTo(x + 6, 0); ctx.lineTo(Math.min(x + 12, TILE), TILE); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = t.spikeBase;
    ctx.fillRect(0, TILE - 3, TILE, 3);
  },

  // A platform-looking block with cracks. It shivers once someone has stepped on it.
  drawCrumbler(ctx, c, t) {
    if (c._gone) return;
    const shake = c._crumbleAt !== undefined ? Math.sin(c._crumbleAt * 60) * 2 : 0;
    const x = c.x + shake;
    ctx.fillStyle = t.solid;
    ctx.fillRect(x, c.y, c.w, c.h);
    ctx.fillStyle = t.solidTop;
    ctx.fillRect(x, c.y, c.w, 3);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, c.y + 4); ctx.lineTo(x + 12, c.y + 13); ctx.lineTo(x + 8, c.y + 22); ctx.lineTo(x + 14, c.y + 29);
    ctx.moveTo(x + 22, c.y + 3); ctx.lineTo(x + 18, c.y + 12); ctx.lineTo(x + 25, c.y + 19);
    ctx.stroke();
  },

  // A green blob with drips over the top edge of the tile.
  // Which sides of this tile touch a block: "bottom", "top", "left", "right". Gum is drawn
  // hugging each of them. (Kind stays "glue" inside the code; players see "Gum".)
  stuckSides(g) {
    const probes = {
      top: { x: g.x + 2, y: g.y - 2, w: g.w - 4, h: 2 }, bottom: { x: g.x + 2, y: g.y + g.h, w: g.w - 4, h: 2 },
      left: { x: g.x - 2, y: g.y + 2, w: 2, h: g.h - 4 }, right: { x: g.x + g.w, y: g.y + 2, w: 2, h: g.h - 4 },
    };
    const touch = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    return Object.keys(probes).filter((side) => this.solids.some((solid) => touch(probes[side], solid)));
  },

  // Pink chewing gum, splatted against every surface it touches, with a wobbly blob and a
  // stretchy drip on the floor variant. One blob per stuck side; a free tile (older data or
  // the item card) shows the floor blob.
  drawGlue(ctx, g, sides) {
    const stuck = sides || (this.solids.length ? this.stuckSides(g) : []);
    const list = stuck.length ? stuck : ["bottom"];
    const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
    const rotation = { bottom: 0, left: Math.PI / 2, top: Math.PI, right: -Math.PI / 2 };
    // Stuck to two or more blocks: a wad in the middle with thick strands pulled out to each one.
    if (list.length >= 2) {
      const edge = { bottom: [cx, g.y + g.h], top: [cx, g.y], left: [g.x, cy], right: [g.x + g.w, cy] };
      ctx.save();
      ctx.strokeStyle = "#ff6fb5"; ctx.lineWidth = 7; ctx.lineCap = "round";
      for (const side of list) { const [ex, ey] = edge[side]; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo((cx + ex) / 2 + 3, (cy + ey) / 2 - 3, ex, ey); ctx.stroke(); }
      ctx.fillStyle = "#ff6fb5"; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffb3d9"; ctx.beginPath(); ctx.ellipse(cx - 3, cy - 3, 3, 2, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const side of list) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation[side]);
      // Drawn as the floor blob (surface at the bottom), then rotated to the real side.
      const half = g.w / 2, floor = g.h / 2;
      ctx.fillStyle = "#ff6fb5";
      ctx.beginPath();
      ctx.moveTo(-half, floor);
      ctx.quadraticCurveTo(-half + 2, floor - 12, -half + 9, floor - 14);
      ctx.quadraticCurveTo(-2, floor - 22, 6, floor - 13);
      ctx.quadraticCurveTo(half - 2, floor - 10, half, floor);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffb3d9";                                    // shine
      ctx.beginPath(); ctx.ellipse(-4, floor - 12, 4, 2.2, -0.4, 0, Math.PI * 2); ctx.fill();
      if (list.length === 1 && side === "bottom") {                 // a stringy bit pulled up off the floor
        ctx.strokeStyle = "#ff6fb5"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(8, floor - 12); ctx.quadraticCurveTo(12, floor - 22, 9, floor - 26); ctx.stroke();
      }
      ctx.restore();
    }
  },

  // A yellow launch pad: a coil with a plate on top.
  // How tall the spring is right now, as a fraction of normal. A bounce (s.bouncedAt, a
  // performance.now() stamp set when someone lands on it) squashes it flat, then it
  // overshoots tall and settles: 1 -> 0.4 -> 1.3 -> 1 over about 0.6 s.
  // A spring rests for SPRING_COOLDOWN seconds after firing: it will not launch anyone (or any ball) until then.
  springCooling(s) {
    if (!s.bouncedAt) return false;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    return now - s.bouncedAt < SPRING_COOLDOWN * 1000;
  },
  springScale(s) {
    if (!s.bouncedAt) return 1;
    const age = ((typeof performance !== "undefined" ? performance.now() : Date.now()) - s.bouncedAt) / 1000;
    if (age < 0.12) return 1 - 0.6 * (age / 0.12);                                   // squash
    if (age < 0.3) return 0.4 + 0.9 * ((age - 0.12) / 0.18);                          // spring up past normal
    if (age < 0.6) return 1.3 - 0.3 * ((age - 0.3) / 0.3);                            // settle
    return 1;
  },

  drawSpring(ctx, s) {
    // Squash and stretch from the base, so the pad stays planted on the ground.
    const scale = this.springScale(s);
    ctx.save();
    if (this.springCooling(s)) ctx.globalAlpha = 0.5;   // resting: drawn dim until it is ready again
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2); ctx.rotate(((s.rot || 0) * Math.PI) / 2); ctx.translate(-(s.x + s.w / 2), -(s.y + s.h / 2));   // turn to face its direction
    ctx.translate(0, s.y + s.h);
    ctx.scale(1, scale);
    ctx.translate(0, -(s.y + s.h));
    ctx.strokeStyle = "#ffd23c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const y = s.y + s.h - 4 - i * 5;
      ctx.moveTo(s.x + 7, y); ctx.lineTo(s.x + s.w - 7, y - 2.5);
    }
    ctx.stroke();
    ctx.fillStyle = "#ffe680";
    ctx.fillRect(s.x + 3, s.y + 6, s.w - 6, 5);
    ctx.fillStyle = "#ffd23c";
    ctx.fillRect(s.x + 3, s.y + s.h - 4, s.w - 6, 4);
    ctx.restore();
  },

  // Spikes pointing up (rot 0), right (1), down (2) or left (3): draw the usual row, turned about the tile's center.
  drawSpikesRotated(ctx, hazard, t) {
    const rot = hazard.rot || 0;
    if (!rot) { this.drawSpikes(ctx, hazard, t); return; }
    ctx.save();
    ctx.translate(hazard.x + hazard.w / 2, hazard.y + hazard.h / 2);
    ctx.rotate((rot * Math.PI) / 2);
    const w = rot % 2 ? hazard.h : hazard.w, h = rot % 2 ? hazard.w : hazard.h;
    this.drawSpikes(ctx, { x: -w / 2, y: -h / 2, w, h }, t);
    ctx.restore();
  },

  // A row of spikes across any width (the course's own spikes use the same look, see draw()).
  drawSpikes(ctx, s, t, spikeWidth = 12) {
    ctx.fillStyle = t.spike;
    for (let x = s.x; x < s.x + s.w; x += spikeWidth) {
      ctx.beginPath();
      ctx.moveTo(x, s.y + s.h);
      ctx.lineTo(x + spikeWidth / 2, s.y);
      ctx.lineTo(x + spikeWidth, s.y + s.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = t.spikeBase;
    ctx.fillRect(s.x, s.y + s.h - 3, s.w, 3);
  },

  // The Revive Heart pickup: a bobbing pink heart with a glow.
  drawHeart(ctx, p) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2 + Math.sin(now * 3) * 2, r = 6;
    ctx.save();
    ctx.shadowColor = "#ff6fb5"; ctx.shadowBlur = 14;
    ctx.fillStyle = "#ff3c78";
    ctx.beginPath();
    ctx.moveTo(cx, cy + r);
    ctx.bezierCurveTo(cx - r * 2, cy - r * 0.5, cx - r, cy - r * 1.8, cx, cy - r * 0.6);
    ctx.bezierCurveTo(cx + r, cy - r * 1.8, cx + r * 2, cy - r * 0.5, cx, cy + r);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffb3d9";
    ctx.beginPath(); ctx.ellipse(cx - 3, cy - 4, 2, 1.3, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
  // A Bat or Shield waiting on the course: the icon bobbing inside a soft glow.
  drawPickup(ctx, p) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const bob = Math.sin(now * 3 + p.x) * 2;
    ctx.save();
    ctx.shadowColor = "#ffd23c"; ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(255, 210, 60, 0.18)";
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2 + bob, 13, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.translate(p.x, p.y + bob);
    if (p.kind === "bat") this.drawBat(ctx, 8, 24, -Math.PI / 4);
    else if (p.kind === "buckler") this.drawBuckler(ctx, 15, 15, 11);
    else if (p.kind === "boots") this.drawBoots(ctx, 15, 15);
    else if (p.kind === "feather") this.drawFeather(ctx, 15, 15);
    else if (p.kind === "speedshoes") this.drawShoes(ctx, 15, 15);
    ctx.restore();
  },
  // Rocket Boots: a chunky boot with a little flame.
  drawBoots(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = "#ff5a3c";
    ctx.fillRect(cx - 7, cy - 9, 8, 12); ctx.fillRect(cx - 7, cy + 1, 15, 6);
    ctx.fillStyle = "#ffd23c"; ctx.fillRect(cx - 7, cy - 9, 8, 3);
    ctx.fillStyle = "#4df0ff"; ctx.beginPath(); ctx.moveTo(cx - 6, cy + 7); ctx.lineTo(cx - 3, cy + 13); ctx.lineTo(cx, cy + 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  // Feather: a soft white plume on a slant.
  drawFeather(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(-Math.PI / 5);
    ctx.fillStyle = "#f4f4ff"; ctx.beginPath(); ctx.ellipse(0, 0, 5, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#c0c0d8"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, 13); ctx.stroke();
    ctx.restore();
  },
  // Speed Shoes: a sneaker with a wing.
  drawShoes(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = "#5cf05a"; ctx.fillRect(cx - 9, cy, 18, 7); ctx.fillRect(cx - 9, cy - 7, 8, 8);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - 9, cy + 5, 18, 2);
    ctx.fillStyle = "#4df0ff"; ctx.beginPath(); ctx.moveTo(cx + 1, cy - 2); ctx.lineTo(cx + 11, cy - 8); ctx.lineTo(cx + 4, cy - 1); ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  // Conveyor Belt: a dark block with arrows crawling the way it pushes (right, or left when turned).
  drawBelt(ctx, b, t, power = 0) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const dir = (b.rot || 0) >= 2 ? -1 : 1;
    const speed = 1 + 0.5 * power;   // a Generator feeding it makes the arrows race
    ctx.fillStyle = "#2a2a3a"; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = power ? "#ffe680" : "#ffd23c"; ctx.fillRect(b.x, b.y, b.w, 3);
    ctx.save();
    ctx.beginPath(); ctx.rect(b.x, b.y + 4, b.w, b.h - 4); ctx.clip();
    ctx.strokeStyle = power ? "rgba(255, 240, 160, 0.95)" : "rgba(255, 210, 60, 0.8)"; ctx.lineWidth = power ? 2.5 : 2;
    const shift = (now * 40 * speed * dir) % 10;
    for (let x = b.x - 10 + shift; x < b.x + b.w + 10; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, b.y + 8); ctx.lineTo(x + 4 * dir, b.y + b.h / 2 + 2); ctx.lineTo(x, b.y + b.h - 4); ctx.stroke();
    }
    ctx.restore();
  },
  // Fan: a grille with spinning blades, and a faint updraft above it.
  drawFan(ctx, f, t) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    ctx.fillStyle = t.solid; ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.strokeStyle = "#c0c0d8"; ctx.lineWidth = 2; ctx.strokeRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2);
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(now * 12);
    ctx.fillStyle = "#e8e8ff";
    for (let i = 0; i < 3; i++) { ctx.rotate((Math.PI * 2) / 3); ctx.beginPath(); ctx.ellipse(6, 0, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    // The updraft: two wavy arrows drifting upward, drawn in whichever ink shows against this
    // course's sky (dark on a bright sky, light on a dark one), with arrowheads at the top.
    const reach = this.fanReach(f);
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(((f.rot || 0) * Math.PI) / 2); ctx.translate(-cx, -cy);   // turn the arrows to match
    ctx.strokeStyle = this.inkFor(t.bg);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    for (const dx of [f.w * 0.3, f.w * 0.7]) {
      const x0 = f.x + dx, phase = now * 6 + dx;
      ctx.beginPath();
      for (let k = 0; k <= reach; k += 3) {
        const y = f.y - k, wobble = Math.sin(k / 9 + phase) * 3.5;
        if (k === 0) ctx.moveTo(x0 + wobble, y); else ctx.lineTo(x0 + wobble, y);
      }
      ctx.stroke();
      const tipX = x0 + Math.sin(reach / 9 + phase) * 3.5, tipY = f.y - reach;
      ctx.beginPath(); ctx.moveTo(tipX - 5, tipY + 6); ctx.lineTo(tipX, tipY); ctx.lineTo(tipX + 5, tipY + 6); ctx.stroke();
    }
    ctx.restore();
  },
  // Generator: a boxy block with a lightning bolt. When it is powering a neighbour the bolt flickers
  // and a glow pulses around the block; idle, the bolt is dim.
  drawGenerator(ctx, g, t, onCard) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const running = onCard || this.generatorsOn();
    const live = onCard || (running && this.generatorLive(g));
    ctx.fillStyle = "#2a2a3a"; ctx.fillRect(g.x, g.y, g.w, g.h);
    ctx.strokeStyle = "#8a8aa8"; ctx.lineWidth = 2; ctx.strokeRect(g.x + 1, g.y + 1, g.w - 2, g.h - 2);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = "#3a3a4e"; ctx.fillRect(g.x + 4, g.y + 5 + i * 8, 5, 4); }   // vent slots
    ctx.save();
    if (live) { ctx.shadowColor = "#ffd23c"; ctx.shadowBlur = 8 + 6 * Math.sin(now * 10); }
    ctx.fillStyle = live ? (Math.sin(now * 24) > -0.3 ? "#ffe680" : "#ffd23c") : running ? "#c8a83c" : "#4a4436";
    const cx = g.x + g.w * 0.6, top = g.y + 4, bottom = g.y + g.h - 4;
    ctx.beginPath();
    ctx.moveTo(cx + 2, top); ctx.lineTo(cx - 5, g.y + g.h * 0.55); ctx.lineTo(cx, g.y + g.h * 0.55);
    ctx.lineTo(cx - 3, bottom); ctx.lineTo(cx + 5, g.y + g.h * 0.42); ctx.lineTo(cx, g.y + g.h * 0.42); ctx.closePath();
    ctx.fill();
    ctx.restore();
  },
  // Dark or light ink for markings drawn over a course background (a #rrggbb colour).
  inkFor(bg) {
    const n = parseInt(String(bg).replace("#", ""), 16);
    const brightness = ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114;
    return brightness > 140 ? "rgba(20, 16, 40, 0.9)" : "rgba(255, 255, 255, 0.95)";
  },

  // A baseball bat: handle at (x, y), pointing along angle.
  drawBat(ctx, x, y, angle, length = 22) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#8a6a4a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length * 0.4, 0); ctx.stroke();
    ctx.strokeStyle = "#d2a06a"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(length * 0.4, 0); ctx.lineTo(length, 0); ctx.stroke();
    ctx.fillStyle = "#0b0b14"; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },
  // A round shield: blue disc, silver rim, a cross boss.
  drawBuckler(ctx, cx, cy, r) {
    ctx.save();
    ctx.fillStyle = "#3cb4ff"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e8e8ff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffd23c"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy); ctx.lineTo(cx + r * 0.5, cy); ctx.moveTo(cx, cy - r * 0.5); ctx.lineTo(cx, cy + r * 0.5); ctx.stroke();
    ctx.restore();
  },

  // A Mirror: a solid glassy tile in a silver frame. Thrown things bounce off it; it flashes when hit.
  drawMirror(ctx, m) {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const flash = m.flashAt ? Math.max(0, 1 - (now - m.flashAt) / 250) : 0;
    ctx.fillStyle = "#c9d1e0";
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.fillStyle = flash ? `rgba(255, 255, 255, ${0.6 + 0.4 * flash})` : "#a8e8ff";
    ctx.fillRect(m.x + 3, m.y + 3, m.w - 6, m.h - 6);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(m.x + 6, m.y + m.h - 6); ctx.lineTo(m.x + m.w - 6, m.y + 6); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(m.x + 6, m.y + m.h - 12); ctx.lineTo(m.x + m.w - 12, m.y + 6); ctx.stroke();
  },

  // A Plank: a long solid block in the course colors with a yellow top edge and wood-grain lines.
  drawPlank(ctx, p, t) {
    ctx.fillStyle = t.solid;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#ffd23c";
    ctx.fillRect(p.x, p.y, p.w, 3);
    ctx.strokeStyle = "rgba(255, 210, 60, 0.3)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) { const y = p.y + (p.h * i) / 3 + 1; ctx.beginPath(); ctx.moveTo(p.x + 3, y); ctx.lineTo(p.x + p.w - 3, y + (i % 2 ? 1 : -1)); ctx.stroke(); }
  },

  // A moving platform: a block in the course colors with sliding chevrons so you can tell it
  // moves. Player-placed ones get a yellow edge.
  drawMover(ctx, m, t, placed = false) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    ctx.fillStyle = t.solid;
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.fillStyle = placed ? "#ffd23c" : t.solidTop;
    ctx.fillRect(m.x, m.y, m.w, 3);
    ctx.save();
    ctx.beginPath(); ctx.rect(m.x, m.y + 4, m.w, m.h - 4); ctx.clip();
    ctx.strokeStyle = placed ? "rgba(255, 210, 60, 0.7)" : "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 2;
    const shift = (now * 20) % 12;
    for (let x = m.x - 12 + shift; x < m.x + m.w + 12; x += 12) {
      ctx.beginPath(); ctx.moveTo(x, m.y + 5); ctx.lineTo(x + 5, m.y + m.h / 2 + 1); ctx.lineTo(x, m.y + m.h - 3); ctx.stroke();
    }
    ctx.restore();
  },

  // The Teleport Ball pickup: a swirling violet orb with a slow-turning ring.
  drawPortal(ctx, p) {
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    ctx.save();
    ctx.shadowColor = "#c98bff"; ctx.shadowBlur = 14;
    ctx.fillStyle = "#7b3fe4";
    ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#e6d5ff";
    ctx.beginPath(); ctx.arc(cx - 2.5, cy - 2.5, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#c98bff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, 12, 4.5, now * 1.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  },

  // A pale blue ice patch with a glint.
  drawIce(ctx, i) {
    ctx.fillStyle = "rgba(190, 235, 255, 0.85)";
    ctx.fillRect(i.x, i.y + i.h - 10, i.w, 10);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillRect(i.x + 4, i.y + i.h - 8, 8, 2);
    ctx.fillRect(i.x + 16, i.y + i.h - 6, 5, 2);
    ctx.strokeStyle = "rgba(120, 200, 255, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(i.x + 0.5, i.y + i.h - 9.5, i.w - 1, 9);
  },

  // A round pink bumper with arrows pointing the way it will throw you.
  drawBumper(ctx, b) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    ctx.fillStyle = "#ff3cb4";
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy - 5); ctx.lineTo(cx - 8, cy); ctx.lineTo(cx - 3, cy + 5);
    ctx.moveTo(cx + 3, cy - 5); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx + 3, cy + 5);
    ctx.stroke();
  },
};

Level.load(0);

// The server needs the same level data to check trap placement, so this file
// is loaded by Node too. In the browser "module" does not exist and this line is skipped.
if (typeof module !== "undefined") module.exports = { LEVELS, TILE, LEVEL_W, LEVEL_H, beltTiles, BELT_MIN_TILES, BELT_MAX_TILES };
