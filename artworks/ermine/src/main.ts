import atlasUrl from "./ermine.png";
import { w, h, cols, path } from "./motion.json";
import { side, snowfield } from "./snow";

const frames = path.length + 1; // The last exposure holds the first pose.
const fps = 60;

async function start(stage: HTMLElement) {
  const atlas = new Image();
  atlas.src = atlasUrl;
  const terrain = document.createElement("canvas");
  const gl = terrain.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return;
  const renderSnow = snowfield(terrain);
  const animal = document.createElement("canvas");
  animal.width = animal.height = side;
  const ctx = animal.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  await atlas.decode();
  stage.append(terrain, animal);

  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let slow = false;
  let time = 0;
  let previous: number | undefined;
  let request = 0;

  const draw = () => {
    const frame = Math.floor(time);
    if (stage.dataset.frame === String(frame)) return;
    const n = frame % path.length;
    const [cx, cy, contact, x, y] = path[n];
    renderSnow(cx, cy, contact);
    ctx.clearRect(0, 0, side, side);
    ctx.drawImage(atlas, (n % cols) * w, Math.floor(n / cols) * h, w, h, x, y, w, h);
    stage.dataset.frame = String(frame);
  };

  function tick(now: number) {
    if (previous !== undefined) {
      time = (time + ((now - previous) * fps * (slow ? 0.25 : 1)) / 1000) % frames;
    }
    previous = now;
    draw();
    request = requestAnimationFrame(tick);
  }

  const sync = () => {
    cancelAnimationFrame(request);
    previous = undefined;
    if (document.hidden || gl.isContextLost()) return;
    draw();
    if (!paused) request = requestAnimationFrame(tick);
  };

  stage.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    slow = true;
    if (paused) {
      paused = false;
      sync();
    }
  };
  const release = () => {
    slow = false;
  };
  stage.onlostpointercapture = release;
  stage.onpointerup = release;
  stage.onpointercancel = release;
  stage.oncontextmenu = (event) => event.preventDefault();
  window.addEventListener("blur", release);
  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    switch (event.code) {
      case "Space":
        if (!event.repeat) paused = !paused;
        break;
      case "Home":
        paused = true;
        time = 0;
        break;
      case "ArrowRight":
      case "ArrowLeft":
        paused = true;
        time = (Math.floor(time) + frames + (event.code === "ArrowLeft" ? -1 : 1)) % frames;
        break;
      default:
        return;
    }
    event.preventDefault();
    sync();
  });

  document.addEventListener("visibilitychange", () => {
    release();
    sync();
  });
  terrain.addEventListener("webglcontextlost", () => {
    cancelAnimationFrame(request);
    delete stage.dataset.frame;
  });
  terrain.addEventListener("webglcontextrestored", sync);
  sync();
}

start(document.querySelector("main")!).catch((error) => {
  console.error("Ermine could not start", error);
});
