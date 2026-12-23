/**
 * The shapes the particles take: one per project, plus the cover.
 *
 * Every shape is generated from geometry (no image or model files) and fits
 * roughly in a sphere of radius 1, y up. Points come in random order, so
 * drawing only the first half of a shape still shows the whole shape: that is
 * how slow phones get fewer particles.
 */

import { figurePoints } from "./figure";

export const FORM_IDS = ["wave", "apex", "figure", "hair", "brooch", "dumbbell", "cake"] as const;
export type FormId = (typeof FORM_IDS)[number];

export type Form = {
  /** x, y, z per particle. */
  pos: Float32Array;
  /** r, g, b (0–1) and size per particle. A negative size draws a butterfly. */
  look: Float32Array;
  /** Free parameter per particle; what it means depends on the shape. */
  aux: Float32Array;
  /** Only the figure: how each particle leaves the body. See FLIGHT. */
  flight?: Float32Array;
};

/** Floats per particle in `flight`: axis (3), distance to the axis (3), sway (3), delay. */
export const FLIGHT = 10;

/** The shape of each case study. A new case without one gets the cover's. */
export const FORM_OF_WORK: Record<string, FormId> = {
  apice: "apex",
  mariposa: "figure",
  hanami: "hair",
  telas: "brooch",
  gimnasio: "dumbbell",
  "di-verano": "cake",
};

/** How each shape moves and answers to touch. */
export type Feel = {
  /** The angle it is best seen from, and how far it swings to each side. */
  face: number;
  swing: number;
  pitch: number;
  /** Reach of the finger, in shape units. */
  reach: number;
  push: number;
  drag: number;
  /** Spring that brings a particle home. Lower = the mark lasts longer. */
  spring: number;
  /** How much the particles light up near the finger. */
  glow: number;
  twinkle: number;
};

export const FEEL: Record<FormId, Feel> = {
  wave: { face: 0, swing: 0.12, pitch: 0.42, reach: 0.5, push: 5, drag: 0.6, spring: 16, glow: 1.1, twinkle: 0.5 },
  hair: { face: 0, swing: 0.45, pitch: 0, reach: 0.42, push: 1.5, drag: 5, spring: 9, glow: 0.5, twinkle: 0.15 },
  brooch: { face: 0, swing: 0.5, pitch: 0.12, reach: 0.3, push: 2, drag: 0.4, spring: 40, glow: 2.4, twinkle: 0.8 },
  dumbbell: { face: 0.62, swing: 0.4, pitch: 0.22, reach: 0.6, push: 22, drag: 1, spring: 26, glow: 0.4, twinkle: 0.1 },
  cake: { face: -0.95, swing: 0.5, pitch: 0.36, reach: 0.24, push: 4, drag: 2.5, spring: 5, glow: 0.3, twinkle: 0.08 },
  figure: { face: 0.07, swing: 0.16, pitch: 0.07, reach: 0.34, push: 1.6, drag: 1.2, spring: 14, glow: 0.7, twinkle: 0.12 },
  apex: { face: 0, swing: 0.6, pitch: 0.05, reach: 0.4, push: 5, drag: 2, spring: 24, glow: 1.4, twinkle: 0.3 },
};

type Rgb = readonly [number, number, number];

const hex = (value: string): Rgb => [
  parseInt(value.slice(1, 3), 16) / 255,
  parseInt(value.slice(3, 5), 16) / 255,
  parseInt(value.slice(5, 7), 16) / 255,
];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const BONE = hex("#f2ece2");

/** Each project's own brand color; the only color on the page. */
export const TINT: Record<FormId, Rgb> = {
  wave: BONE,
  hair: hex("#ee8fb4"),
  brooch: hex("#d9ae6f"),
  dumbbell: hex("#4d8dff"),
  cake: hex("#e58a78"),
  apex: hex("#efc22d"),
  figure: hex("#f0b4cc"),
};

/** The butterflies of Mariposa, with its own palette. */
const WINGS = ["#7cc4f0", "#f0b4cc", "#c9e4a8", "#f4d6a0", "#d9452b"].map(hex);

/** Small seeded generator, so a shape is the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Put = (x: number, y: number, z: number, color: Rgb, size?: number, aux?: number) => void;
type Rand = () => number;

const TAU = Math.PI * 2;

function build(count: number, seed: number, point: (put: Put, rand: Rand, i: number) => void): Form {
  const rand = seeded(seed);
  const form: Form = {
    pos: new Float32Array(count * 3),
    look: new Float32Array(count * 4),
    aux: new Float32Array(count),
  };
  for (let i = 0; i < count; i++) {
    point(
      (x, y, z, color, size = 1, aux = 0) => {
        form.pos.set([x, y, z], i * 3);
        form.look.set([color[0], color[1], color[2], size], i * 4);
        form.aux[i] = aux;
      },
      rand,
      i,
    );
  }
  return form;
}

/** Cover: rows of sound. The engine moves the height over time. */
function wave(count: number): Form {
  const ROWS = 34;
  const guests = [TINT.apex, ...WINGS.slice(0, 3), TINT.hair, TINT.brooch, TINT.dumbbell, TINT.cake];
  return build(count, 1, (put, rand, i) => {
    const row = i % ROWS;
    const x = (rand() * 2 - 1) * 3.2;
    const z = (row / (ROWS - 1)) * 2.8 - 1.4;
    const guest = rand() < 0.07;
    put(x, 0, z, guest ? guests[Math.floor(rand() * guests.length)] : mix(BONE, [0.45, 0.4, 0.36], rand() * 0.8), guest ? 1.5 : 0.8);
  });
}

/** Hanami: a lock of hair, gathered at the top, with a few petals around it. */
function hair(count: number): Form {
  const STRANDS = 230;
  const deep = hex("#8e2f55");
  const light = hex("#ffd3e2");
  const rand0 = seeded(20);
  const strands = Array.from({ length: STRANDS }, () => {
    const a = rand0() * TAU;
    const r = Math.sqrt(rand0());
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, phase: (rand0() - 0.5) * 1.1, length: 0.72 + Math.sqrt(rand0()) * 0.28, tone: rand0() };
  });
  return build(count, 2, (put, rand) => {
    if (rand() < 0.012) {
      // Petals drifting around the lock.
      const a = rand() * TAU;
      const r = 0.75 + rand() * 0.45;
      put(Math.cos(a) * r, rand() * 2.1 - 1.05, Math.sin(a) * r * 0.6, light, 2, 0.2);
      return;
    }
    const s = strands[Math.floor(rand() * STRANDS)];
    const t = rand() * s.length;
    const open = 0.05 + 0.5 * Math.pow(t, 0.7) - 0.16 * Math.pow(t, 5);
    const curl = t * 9.2 + s.phase;
    const bend = Math.sin(curl) * (0.1 + 0.2 * t) * Math.pow(t, 0.4);
    const depth = Math.cos(curl) * 0.16 * t;
    // Hair shines in bands where the wave turns towards the light.
    const shine = Math.pow(0.5 + 0.5 * Math.sin(curl + 0.9), 5) * Math.min(1, t * 4);
    put(
      s.x * open + bend + 0.22 * Math.sin(t * 2.9) - 0.08,
      1.08 - t * 2.16,
      s.z * open * 0.75 + depth,
      mix(mix(deep, TINT.hair, s.tone * 0.8), light, shine * 0.85),
      0.5 + 0.3 * Math.min(1, t * 3) + shine * 0.3,
      t,
    );
  });
}

type Stone = { x: number; y: number; r: number; long: number; turn: number; tone: number; pearl: boolean };

/** The fabric catalog: a rhinestone brooch, drawn by the edges of its facets. */
function brooch(count: number): Form {
  const gold = hex("#c19b69");
  const ice = hex("#f7fbff");
  const iris = [hex("#ffc4e1"), hex("#b9d9ff"), hex("#ffe3a3"), hex("#c9ffe6")];
  const stones: Stone[] = [{ x: 0, y: 0, r: 0.27, long: 1, turn: 0, tone: 0, pearl: false }];
  const ring = (n: number, at: number, r: number, long: number, pearl: boolean, shift = 0) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + shift) / n) * TAU;
      stones.push({ x: Math.cos(a) * at, y: Math.sin(a) * at, r, long, turn: a, tone: i, pearl });
    }
  };
  ring(12, 0.365, 0.075, 1, true);
  ring(8, 0.63, 0.145, 1.35, false);
  ring(8, 0.6, 0.07, 1, false, 0.5);
  ring(8, 0.93, 0.085, 1.5, false, 0.5);
  ring(16, 0.87, 0.035, 1, true, 0.5);
  const weights = stones.map((s) => (s.pearl ? s.r * 0.45 : Math.pow(s.r, 1.25) * 2));
  const total = weights.reduce((a, b) => a + b, 0);
  const SIDES = 8;
  return build(count, 3, (put, rand) => {
    let pick = rand() * total;
    let k = 0;
    while (pick > weights[k] && k < stones.length - 1) pick -= weights[k++];
    const s = stones[k];
    let u = 0;
    let v = 0;
    let lift = 0;
    let color: Rgb = ice;
    let size = 0.62;
    if (s.pearl) {
      const a = rand() * TAU;
      const r = Math.sqrt(rand());
      u = Math.cos(a) * r;
      v = Math.sin(a) * r;
      lift = Math.sqrt(Math.max(0, 1 - r * r));
      color = mix(hex("#ffe9c8"), gold, 0.3 + r * r * 0.7);
      size = 0.6;
    } else {
      const corner = (n: number, r: number) => {
        const a = ((n + 0.5) / SIDES) * TAU;
        return [Math.cos(a) * r, Math.sin(a) * r] as const;
      };
      const n = Math.floor(rand() * SIDES);
      const e = rand();
      const part = rand();
      const line = (from: readonly [number, number], to: readonly [number, number]) => {
        u = from[0] + (to[0] - from[0]) * e;
        v = from[1] + (to[1] - from[1]) * e;
      };
      if (part < 0.4) {
        line(corner(n, 1), corner(n + 1, 1));
        color = gold;
        size = 0.8;
      } else if (part < 0.6) {
        line(corner(n, 0.55), corner(n + 1, 0.55));
        lift = 0.6;
      } else if (part < 0.86) {
        line(corner(n, 0.55), corner(n + (rand() < 0.5 ? 0 : 1), 1));
        lift = 0.6 * (1 - e);
        color = mix(ice, iris[(n + s.tone) % iris.length], 0.75);
      } else {
        const a = rand() * TAU;
        const r = Math.sqrt(rand()) * 0.5;
        u = Math.cos(a) * r;
        v = Math.sin(a) * r;
        lift = 0.6;
        color = iris[(n + s.tone) % iris.length];
        size = 0.6;
      }
    }
    // Stones point away from the center; the outer ones sit further back.
    const along = u * s.r * s.long;
    const across = v * s.r;
    const x = s.x + Math.cos(s.turn) * along - Math.sin(s.turn) * across;
    const y = s.y + Math.sin(s.turn) * along + Math.cos(s.turn) * across;
    put(x, y, lift * s.r * 0.8 - 0.22 * (x * x + y * y), color, size, rand() < 0.16 ? 1 : 0);
  });
}

/** The gym: a loaded dumbbell and the chalk it leaves in the air. */
function dumbbell(count: number): Form {
  const steel = hex("#c5ccd6");
  const dark = hex("#5a6577");
  const glow = hex("#6cc4ff");
  const plates = [
    { x: 0.5, r: 0.64, w: 0.17 },
    { x: 0.7, r: 0.52, w: 0.16 },
    { x: 0.87, r: 0.38, w: 0.14 },
    { x: 1, r: 0.13, w: 0.1 },
  ];
  return build(count, 4, (put, rand) => {
    const kind = rand();
    const a = rand() * TAU;
    if (kind < 0.05) {
      const r = 0.5 + rand() * 0.8;
      put((rand() * 2 - 1) * 1.1, -0.75 + rand() * rand() * 1.2, Math.cos(a) * r * 0.6, BONE, 0.7, 1);
      return;
    }
    const side = rand() < 0.5 ? -1 : 1;
    if (kind < 0.14) {
      // Bar, with the crossed grip of a real one.
      const x = (rand() * 2 - 1) * 1.12;
      const grip = Math.abs(x) < 0.4 ? Math.round(a * 5 + x * 40) / 5 - x * 8 : a;
      put(x, Math.cos(grip) * 0.06, Math.sin(grip) * 0.06, mix(dark, steel, rand()), 0.7);
      return;
    }
    const pick = rand();
    const p = plates[pick < 0.42 ? 0 : pick < 0.72 ? 1 : pick < 0.94 ? 2 : 3];
    const where = rand();
    let x = p.x;
    let r = p.r;
    let color: Rgb = steel;
    let size = 0.8;
    if (where < 0.42) {
      // Rim
      const edge = Math.round(rand() * 5) / 5 - 0.5;
      x += edge * p.w * 0.8;
      color = mix(steel, TINT.dumbbell, 0.55 + rand() * 0.4);
    } else if (where < 0.58) {
      // Edges of the rim, brighter
      x += (rand() < 0.5 ? -0.5 : 0.5) * p.w;
      color = glow;
      size = 0.95;
    } else {
      // Faces, as machined rings
      x += (rand() < 0.5 ? -0.5 : 0.5) * p.w;
      r *= Math.sqrt(0.05 + 0.95 * rand());
      color = mix(TINT.dumbbell, steel, rand() * 0.7);
      size = 0.75;
    }
    put(side * x, Math.cos(a) * r, Math.sin(a) * r, color, size);
  });
}

/** Di Verano: a layered cake on its stand with one slice already served. */
function cake(count: number): Form {
  const sponge = hex("#d9a765");
  const cream = hex("#fff3df");
  const berry = hex("#d8434e");
  const leaf = hex("#8fa05a");
  const plate = hex("#a08c78");
  const R = 0.74;
  const TOP = 0.42;
  const BASE = -0.42;
  const CUT = 0.95;
  const outside = (rand: Rand) => CUT + rand() * (TAU - CUT);
  // Four layers of sponge, three of filling.
  const layer = (y: number): Rgb => (((y - BASE) / (TOP - BASE)) * 4) % 1 > 0.76 ? cream : sponge;
  const berries = Array.from({ length: 11 }, (_, i) => CUT + 0.2 + (i / 10) * (TAU - CUT - 0.4));
  return build(count, 5, (put, rand) => {
    const kind = rand();
    if (kind < 0.11) {
      // Stand
      const a = rand() * TAU;
      const part = rand();
      if (part < 0.62) {
        const edge = part < 0.4;
        const r = edge ? 0.98 : Math.sqrt(rand()) * 0.98;
        put(Math.cos(a) * r, BASE - 0.03, Math.sin(a) * r, plate, edge ? 0.85 : 0.6);
      } else {
        const t = rand();
        const r = 0.1 + 0.32 * Math.pow(t, 3);
        put(Math.cos(a) * r, BASE - 0.05 - t * 0.38, Math.sin(a) * r, plate, 0.7);
      }
    } else if (kind < 0.38) {
      // Side, covered in cream with a wavy finish
      const a = outside(rand);
      const y = BASE + rand() * (TOP - BASE);
      const r = R + 0.012 * Math.sin(y * 60);
      put(Math.cos(a) * r, y, Math.sin(a) * r, mix(cream, sponge, 0.25 + 0.25 * Math.sin(y * 60)), 0.95);
    } else if (kind < 0.64) {
      // The two faces of the cut, where the layers show
      const a = rand() < 0.5 ? 0 : CUT;
      const r = Math.sqrt(rand()) * R;
      const y = BASE + rand() * (TOP - BASE);
      const color = layer(y);
      put(Math.cos(a) * r, y, Math.sin(a) * r, color, color === cream ? 1.15 : 1);
    } else if (kind < 0.78) {
      // Top, spread with a spatula: a spiral
      const r = Math.sqrt(rand()) * R;
      const a = outside(rand);
      put(Math.cos(a) * r, TOP + 0.02 * Math.sin(r * 34 + a), Math.sin(a) * r, mix(cream, sponge, rand() * 0.25), 0.9);
    } else {
      // Fruit
      const at = berries[Math.floor(rand() * berries.length)];
      const a = rand() * TAU;
      const h = rand() * 2 - 1;
      const w = Math.sqrt(1 - h * h);
      const isLeaf = rand() < 0.1;
      put(
        Math.cos(at) * 0.56 + Math.cos(a) * w * 0.105,
        TOP + 0.1 + h * 0.105 + (isLeaf ? 0.07 : 0),
        Math.sin(at) * 0.56 + Math.sin(a) * w * 0.105,
        isLeaf ? leaf : mix(berry, hex("#ff9a8c"), Math.max(0, h) * 0.6),
        0.85,
      );
    }
  });
}

/** Ápice: its "A", with a yellow and a blue beam that meet at the peak. */
function apex(count: number): Form {
  const yellow = hex("#efc22d");
  const blue = hex("#5b74ff");
  type P = readonly [number, number];
  // Outline of the isotype, in the units of the original drawing (252 × 400).
  const accent: P[] = [[102, 0], [150, 0], [126, 64]];
  const body: P[] = [[126, 64], [252, 400], [205, 400], [180, 333], [72, 333], [47, 400], [0, 400]];
  const hole: P[] = [[126, 190], [165, 293], [72, 333]];
  const inside = (poly: P[], x: number, y: number) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  const edges: [P, P][] = [accent, body, hole].flatMap((poly) =>
    poly.map((p, i): [P, P] => [p, poly[(i + 1) % poly.length]]),
  );
  const lengths = edges.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const D = 0.13;
  return build(count, 6, (put, rand) => {
    const place = (x: number, y: number, z: number, size: number) => {
      const side = (x - 126) / 126;
      const color = y < 64 ? yellow : side < 0 ? mix(BONE, yellow, -side * 0.75) : mix(BONE, blue, side * 0.9);
      put((x - 126) / 200, (200 - y) / 200, z, color, size);
    };
    const kind = rand();
    if (kind < 0.16) {
      // Beams: from the back, crossing at the peak
      const left = rand() < 0.5;
      const t = Math.pow(rand(), 0.8);
      const s = left ? -1 : 1;
      const spread = 0.05 * t;
      put(
        s * t * 1.5 + (rand() - 0.5) * spread,
        0.68 - t * t * 0.75 + (rand() - 0.5) * spread,
        -t * 0.9,
        left ? yellow : blue,
        1.1 - t * 0.5,
        1 - t,
      );
    } else if (kind < 0.62) {
      let pick = rand() * total;
      let k = 0;
      while (pick > lengths[k] && k < edges.length - 1) pick -= lengths[k++];
      const [a, b] = edges[k];
      const t = rand();
      const face = rand();
      place(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, face < 0.4 ? D : face < 0.8 ? -D : (rand() * 2 - 1) * D, 0.85);
    } else {
      let x = 126;
      let y = 200;
      for (let tries = 0; tries < 40; tries++) {
        x = rand() * 252;
        y = rand() * 400;
        if (inside(accent, x, y) || (inside(body, x, y) && !inside(hole, x, y))) break;
      }
      place(x, y, rand() < 0.5 ? D : -D, 0.6);
    }
  });
}

/**
 * Mariposa: a body of light crossed by three axes, which comes apart into
 * butterflies along them. Same figure, axes and equation as the instrument.
 */
function figure(count: number): Form {
  const points = figurePoints();
  const flight = new Float32Array(count * FLIGHT);
  const diagonal = 1 / Math.sqrt(3);
  const axes: Rgb[] = [
    [1, 0, 0],
    [-diagonal, diagonal, diagonal],
    [diagonal, diagonal, -diagonal],
  ];
  const dot = (a: Rgb, b: Rgb) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const SCALE = 1.14;
  // Where the axes cross: the chest.
  const HEART = 1;
  const form = build(count, 7, (put, rand, i) => {
    if (rand() < 0.07) {
      const e = axes[Math.floor(rand() * 3)];
      const s = (rand() * 2 - 1) * 2.4;
      put(e[0] * s, e[1] * s + (HEART - 0.875) * SCALE, e[2] * s, [0.8, 0.77, 0.73], 0.42);
      flight[i * FLIGHT + 9] = Infinity;
      return;
    }
    const k = Math.floor(rand() * (points.length / 3)) * 3;
    const near = () => (rand() + rand() - 1) * 0.016;
    const p: Rgb = [points[k] + near(), points[k + 1] - HEART + near(), points[k + 2] + near()];
    // Each particle leaves along the axis it is closest to.
    let e = axes[0];
    let best = Infinity;
    for (const axis of axes) {
      const s = dot(p, axis);
      const away = dot(p, p) - s * s;
      if (away < best) {
        best = away;
        e = axis;
      }
    }
    const s = dot(p, e);
    const side = s < 0 ? -1 : 1;
    const sway: Rgb = [rand() - 0.5, rand() - 0.5, rand() - 0.5];
    const along = dot(sway, e);
    const n = sway.map((v, j) => v - along * e[j]);
    const length = Math.hypot(...n) || 1;
    flight.set(
      [
        ...e.map((v) => v * side * SCALE),
        ...p.map((v, j) => (v - s * e[j]) * SCALE),
        ...n.map((v) => (v / length) * SCALE),
        // The chest comes apart first; head and feet are the last to go.
        Math.max(0, 7 * Math.hypot(...p) + (rand() + rand() - 1) * 1.2),
      ],
      i * FLIGHT,
    );
    const wing = WINGS[Math.min(WINGS.length - 1, Math.floor(rand() * 4.4))];
    put(p[0] * SCALE, (p[1] + HEART - 0.875) * SCALE, p[2] * SCALE, wing, 0.62, rand());
  });
  form.flight = flight;
  return form;
}

const BUILDERS: Record<FormId, (count: number) => Form> = { wave, apex, figure, hair, brooch, dumbbell, cake };

export function createForm(id: FormId, count: number): Form {
  return BUILDERS[id](count);
}
