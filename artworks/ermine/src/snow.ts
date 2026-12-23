import * as T from "three";
import { drops, splatCloud } from "./splats";
import { period, prints } from "./motion.json";

export const side = 270;
const extra = 192;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number[], b: number[], t: number) => a.map((k, i) => k + (b[i] - k) * t);
const bell = (x: number) => Math.exp(-x * x);
function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// World units are the original four-pixel cells. The bank bends from the
// upper right toward the bottom of the first frame and continues offscreen.
const ridge = (y: number) =>
  148 +
  0.99 * y -
  0.00114 * y * y +
  13 * bell((y - 153) / 50) -
  10 * bell((y - 268) / 51) +
  3.1 * Math.sin(y * 0.048 - 0.4) +
  1.9 * Math.cos(y * 0.081);
const color = (r: number, g: number, b: number) => [r / 255, g / 255, b / 255];

function terrain() {
  const field = drops(),
    r = random(61494),
    noise = () => r() - 0.5;

  function shade(x: number, y: number, light: number) {
    const d = x - ridge(y),
      bank = bell(d / 22),
      ledge = bell((d + 4) / 7);
    const sweep = 1.92 * Math.sin(x * 0.026 - y * 0.017) + 1.45 * Math.cos(x * 0.053 + y * 0.041);
    const wind = 1.33 * Math.sin(0.121 * x + 0.061 * y) + 1.18 * Math.sin(y * 0.163 - x * 0.023);
    const v =
      light +
      sweep +
      wind +
      bank * 5.5 +
      ledge * 3.6 -
      2.75 * bell((d + 33) / 34) +
      1.8 * bell((x - 195) / 43);
    return color(171.95 + v, 182.18 + v, 197.7 + v * 0.91);
  }
  function tone(x: number, y: number, light = 0) {
    if (x >= 80) return shade(x, y, light);
    const t = clamp((x - 32) / 48);
    return mix(shade(x + period[0], y + period[1], light), shade(x, y, light), t * t * (3 - 2 * t));
  }
  // All layers occupy one surface larger than the complete camera sweep.
  for (let j = -20 - extra; j < 364 + extra; j += 2.6)
    for (let i = -24; i < 430; i += 3.5) {
      const x = i + noise() * 3.3,
        y = j + noise() * 2.45;
      field.add(
        x,
        y,
        -1560 + 0.48 * y,
        5,
        2.47,
        0.068 + noise() * 0.14,
        tone(x, y, noise() * 8),
        1.54,
        1.8,
      );
    }
  for (let i = 0; i < 14800 * (1 + extra / 178); i++) {
    const x = r() * 422 - 10,
      y = r() * (356 + 2 * extra) - 8 - extra,
      d = x - ridge(y);
    const w = 0.52 + 3.56 * r(),
      angle = 0.068 + 0.14 * noise() + 0.23 * bell(d / 24);
    field.add(
      x,
      y,
      -1290 + 0.48 * y,
      w,
      w * (0.073 + 0.17 * r()),
      angle,
      tone(x, y, noise() * 16),
      0.42 + 0.56 * r(),
      1.7,
    );
  }
  // Wind-scoured ripples are densest on the sheltered side of the ridge.
  for (let i = 0; i < 6100 * (1 + extra / 177); i++) {
    const x = 421 * r() - 10,
      y = (354 + 2 * extra) * r() - 7 - extra,
      d = x - ridge(y),
      lee = bell((d + 43) / 54);
    const chance = 0.09 + 0.79 * lee + 0.1 * bell((x - 365) / 34);
    if (r() > chance) continue;
    const w = 0.62 + r() * 2.74,
      rot = 0.063 + 0.12 * noise() + 0.19 * bell(d / 16);
    const strength = 0.57 + 0.55 * r();
    field.add(
      x,
      y + 0.73,
      -982 + 0.32 * y,
      w * 1.1,
      0.49,
      rot,
      tone(x, y, -8 - r() * 8),
      strength * 0.7,
      1.2,
    );
    field.add(x, y, -980 + 0.32 * y, w, 0.28 + 0.36 * r(), rot, tone(x, y, 7 + 24 * r()), strength, 1.2);
  }
  for (let y = -12 - extra; y < 360 + extra; y += 1.86 + 6.9 * r()) {
    const x = ridge(y) + noise() * 15,
      w = 1.74 + 5.59 * r(),
      a = 0.07 + r() * 0.39;
    field.add(x, y, -768, w, 1.07, a, tone(x, y, 12 + 16 * r()), 0.9);
    field.add(x - 2, y - 0.68, -767, w * 0.74, 0.53, a, tone(x, y, 11 + 19 * r()), 0.82);
  }
  return field;
}

function crystals() {
  const dust = drops(),
    r = random(773698);

  for (let i = 0; i < 4490 * (1 + extra / 175); i++) {
    const x = r() * 414 - 5,
      y = r() * (350 + 2 * extra) - 5 - extra;
    const d = x - ridge(y);
    if (r() < 0.63 * bell((d - 15) / 32) + 0.23 * bell((x - 229) / 42)) continue;
    const a = 0.23 + 1.93 * r(),
      size = 0.225 + r() * 0.11;
    const paint = mix(color(220, 232, 245), color(255, 255, 255), clamp(a * 0.66));
    dust.add(x, y, -355, 0.89, 0.59, 0.12, paint, a * 0.064);
    dust.add(x, y, -353, size, size * 0.87, 0.09, paint, a);
  }
  return dust;
}

// The sun reaches the far wall of each hollow. Its near edge is a bright,
// broken shelf with a much thinner strip of blue just underneath.
function trail() {
  return prints.map(([x, y, size, landing, tilt, depth]) => {
    const trace = drops(),
      c = Math.cos(tilt),
      s = Math.sin(tilt);
    function mark(
      u: number,
      v: number,
      w: number,
      h: number,
      angle: number,
      paint: number[],
      alpha: number,
    ) {
      v *= depth;
      trace.add(
        x + (c * u - s * v) * size,
        y + (s * u + c * v) * size,
        -210 + trace.values.length / 16,
        w * size,
        h * size * depth,
        tilt + angle,
        paint,
        alpha,
      );
    }
    mark(0.5, -0.45, 5.3, 2.01, -0.04, color(145, 161, 183), 0.8);
    const light = clamp((depth - 0.8) * 2.5) * 6;
    // A narrow heel opens into a deeper pocket. Keep the small step in
    // the sunlit edge visible even on the four-pixel grid.
    for (let u = -7; u <= 7; u++) {
      const tip = clamp((u - 3) / 4),
        heel = clamp((-u - 3) / 4);
      const top = -1.7 - u * 0.09 + tip * tip + 0.75 * heel;
      const lip = (u < -1.5 + 3 * (depth - 1) ? 0.58 : 1.82) - 0.74 * heel - 1.2 * tip * tip;
      const t = clamp((u + 2) / 9);
      mark(u, lip + 0.7, 0.88, 0.46, -0.04, color(139, 156, 178), 0.88);
      mark(
        u,
        (top + lip) / 2,
        0.91,
        (lip - top) * 0.39,
        -0.04,
        color(212 + light - 11 * t, 222 + light - 11 * t, 237 + light - 11 * t),
        1.65 - 0.76 * tip,
      );
      mark(u, lip - 0.33, 0.84, 0.47, -0.06, color(227, 236, 249), 1.23 - 0.69 * tip);
    }
    return { mesh: splatCloud(trace.values), landing };
  });
}

// Repeat whole splats, including the part of each kernel crossing the join.
// The camera advances by one diagonal period between equivalent strides.
function repeat(layer: ReturnType<typeof drops>) {
  const [dx, dy] = period;
  const src = layer.values,
    values = [];
  for (let i = 0; i < src.length; i += 16) {
    if (src[i] < 32 || src[i] >= 32 + dx) continue;
    for (let k = -1; k <= 1; k++) {
      const x = src[i] + k * dx,
        y = -src[i + 1] + k * dy;
      if (x < -246 || x > 648 || y < -155 || y > 480) continue;
      values.push(x, -y, ...src.slice(i + 2, i + 16));
    }
  }
  return values;
}

export function snowfield(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget) {
  const scene = new T.Scene();
  const margin = (target.width - side) / 2;
  const camera = new T.OrthographicCamera(-margin, side + margin, margin, -side - margin, 0.1, 5000);
  const tracks = trail();
  const layers = [
    splatCloud(repeat(terrain())),
    splatCloud(repeat(crystals()), true),
    ...tracks.map((t) => t.mesh),
  ];
  layers.forEach((mesh, order) => {
    mesh.renderOrder = order;
    scene.add(mesh);
  });
  return (x: number, y: number, frame: number) => {
    for (const mark of tracks) mark.mesh.visible = frame >= mark.landing;
    camera.position.set(x, -y, 1000);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  };
}
