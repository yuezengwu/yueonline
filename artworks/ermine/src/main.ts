import { CanvasTexture, MathUtils, NearestFilter } from "three";
import atlasUrl from "./ermine.png";
import { w, h, cols, path } from "./motion.json";
import { createScene, openingView } from "./scene";
import { side } from "./snow";

const frames = path.length + 1;
const fps = 60;

async function start(stage: HTMLElement) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true, preserveDrawingBuffer: true });
  if (!gl) return;
  const atlas = new Image();
  atlas.src = atlasUrl;
  const actor = document.createElement("canvas");
  actor.width = actor.height = side;
  const ctx = actor.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  const texture = new CanvasTexture(actor);
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = NearestFilter;
  const scene = createScene(canvas, texture);
  await atlas.decode();
  stage.append(canvas);

  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 0;
  let previous: number | undefined;
  let request = 0;
  let manual = false;
  let viewChanged = false;
  let needsResize = true;
  let view = openingView(0);
  let drag: { id: number; x: number; y: number; moved: boolean } | undefined;

  const schedule = () => {
    if (!request && !document.hidden && !gl.isContextLost()) request = requestAnimationFrame(tick);
  };

  const tick = (now: number) => {
    request = 0;
    if (previous !== undefined && !paused) time += ((now - previous) * fps) / 1000;
    previous = now;
    const frame = Math.floor(time) % frames;
    const update = stage.dataset.frame !== String(frame);
    if (needsResize || update || viewChanged) {
      if (needsResize) {
        scene.resize(stage.clientWidth, stage.clientHeight);
        needsResize = false;
      }
      const n = frame % path.length;
      if (update) {
        const [, , , x, y] = path[n];
        ctx.clearRect(0, 0, side, side);
        ctx.drawImage(atlas, (n % cols) * w, Math.floor(n / cols) * h, w, h, x, y, w, h);
        texture.needsUpdate = true;
      }
      if (!manual) view = openingView(Math.floor(time));
      viewChanged = false;
      scene.draw(n, view, update);
      stage.dataset.frame = String(frame);
    }
    if (!paused) schedule();
  };

  const resize = () => {
    needsResize = true;
    schedule();
  };
  new ResizeObserver(resize).observe(stage);

  stage.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    stage.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  };
  stage.onpointermove = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const size = Math.min(stage.clientWidth, stage.clientHeight);
    manual = true;
    viewChanged = true;
    view = {
      azimuth: MathUtils.clamp(view.azimuth - (dx * 48) / size, 30, 60),
      pitch: MathUtils.clamp(view.pitch + (dy * 36) / size, 18, 42),
    };
    schedule();
  };
  const release = () => {
    drag = undefined;
  };
  stage.onpointerup = (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved && paused) {
      paused = false;
      previous = undefined;
      schedule();
    }
    release();
  };
  stage.onlostpointercapture = stage.onpointercancel = (event) => {
    if (drag?.id === event.pointerId) release();
  };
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
        manual = false;
        viewChanged = true;
        time = 0;
        break;
      case "ArrowRight":
      case "ArrowLeft":
        paused = true;
        manual = true;
        time = (Math.floor(time) + frames + (event.code === "ArrowLeft" ? -1 : 1)) % frames;
        break;
      default:
        return;
    }
    event.preventDefault();
    previous = undefined;
    schedule();
  });

  const suspend = () => {
    cancelAnimationFrame(request);
    request = 0;
    previous = undefined;
    release();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
    else schedule();
  });
  canvas.addEventListener("webglcontextlost", () => {
    suspend();
    delete stage.dataset.frame;
  });
  canvas.addEventListener("webglcontextrestored", resize);
}
start(document.querySelector("main")!).catch((error) => {
  console.error("Ermine could not start", error);
});
