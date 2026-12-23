import * as T from "three";
import { snowfield } from "./snow";
import { prints, path, period, heads, w, h } from "./motion.json";

export type View = { azimuth: number; pitch: number };
const area = 414,
  edge = 254,
  thickness = 10;
const referenceSlope = 1 / Math.sqrt(3);
const rad = Math.PI / 180,
  k = Math.SQRT1_2;

export function openingView(frame: number): View {
  const t = Math.min(1, frame / path.length);
  const u = t - (0.26 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
  const pitch = Math.asin(referenceSlope + (Math.sin(20 * rad) - referenceSlope) * u) / rad;
  return { azimuth: 45 - 3 * t, pitch };
}

const ground = (x: number, z: number) => new T.Vector2((x + z) * k, (z - x) * k);

const hits = prints.filter((q) => q[3] > 0);
function groundY(x: number) {
  let i = hits.findIndex((m) => m[0] >= x);
  i = i === -1 ? hits.length - 1 : Math.max(i, 1);
  const [a, b] = hits[i - 1],
    [c, d] = hits[i];
  return b + ((d - b) * (x - a)) / (c - a);
}

function trackGeometry([, , size, , angle, depth]: number[], index: number) {
  const positions: number[] = [],
    indices: number[] = [];
  const c = Math.cos(angle),
    s = Math.sin(angle);
  let state = 71 + (index % 11);
  for (let y = -7; y < 7; y++)
    for (let x = -13; x < 13; x++) {
      const u = (x + 0.5) * c + (y + 0.5) * s,
        v = (y + 0.5) * c - (x + 0.5) * s;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      if (Math.hypot(u / 9.65, v / 4 / depth) / size > 0.9 + (state / 4294967296) * 0.16) continue;
      const n = positions.length / 3;
      positions.push(x, y, 0, x + 1, y, 0, x + 1, y + 1, 0, x, y + 1, 0);
      indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  return g;
}

export function createScene(canvas: HTMLCanvasElement, actor: T.CanvasTexture) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });

  const stage = new T.Scene(),
    half = area / 2;
  const camera = new T.OrthographicCamera(-half, half, half, -half, 0.1, 8000);
  // Keep the foreground grid in front of the near plane on tall phones.
  let distance = 1000;
  const snow = new T.WebGLRenderTarget(area, area, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthBuffer: false,
  });
  const renderSnow = snowfield(renderer, snow);
  const uniforms = {
    field: { value: snow.texture },
    subject: { value: actor },
    density: { value: 4 },
    slope: { value: referenceSlope },
    src: { value: new T.Vector2() },
    origin: { value: new T.Vector2() },
    crop: { value: new T.Vector2() },
    head: { value: new T.Vector4() },
  };
  const top = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float slope;
      varying vec2 cell;
      void main(){
        cell=.70710678118*vec2(position.x-position.z,(position.x+position.z)*slope);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D field;
      varying vec2 cell;
      vec3 colorAt(ivec2 p){
        return texelFetch(field,p,0).rgb;
      }
      void main(){
        vec2 q=vec2(207.)+cell*vec2(1.,-1.);
        ivec2 a=ivec2(floor(q-.5));
        vec2 f=clamp((q-vec2(a)-1.)/fwidth(q)+.5,0.,1.);
        vec3 lo=mix(colorAt(a),colorAt(a+ivec2(1,0)),f.x);
        vec3 hi=mix(colorAt(a+ivec2(0,1)),colorAt(a+ivec2(1,1)),f.x);
        gl_FragColor=vec4(mix(lo,hi,f.y),1.);
      }`,
  });
  const grey = new T.MeshBasicMaterial({ color: 0x808080, toneMapped: false });
  const slab = new T.Mesh(new T.BoxGeometry(edge, thickness, edge), [grey, grey, top, grey, grey, grey]);
  slab.position.y = -thickness / 2;
  stage.add(slab);

  // Lift the jumping body off the surface, with the feet and shadow anchored
  // to the recorded impact line. At 45 degrees the original pixels line up.
  const animal = new T.Mesh(
    new T.PlaneGeometry(w, h, w, h),
    new T.ShaderMaterial({
      // The source alpha already contains the snow occlusion during a dive.
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms,
      vertexShader: `
      uniform vec2 crop;
      uniform float slope;
      uniform vec4 head;
      varying vec2 cell;
      vec3 surfacePoint(vec2 p){
        float anchor=head.z+clamp(p.x-head.x,-32.,2.)*head.w;
        float height=max(0.,anchor-p.y);
        height*=.90*smoothstep(.8,9.,height);
        float z=(p.y+height)/slope;
        vec3 world=vec3((p.x+z)*.70710678118,height/sqrt(1.-slope*slope)+.002,(z-p.x)*.70710678118);
        return (viewMatrix*vec4(world,1.)).xyz;
      }
      void main(){
        vec2 p=crop+position.xy*vec2(1.,-1.);
        cell=vec2(135.)+p*vec2(1.,-1.);
        vec3 projected=surfacePoint(p);
        // The eyes share a single plane perpendicular to the camera.
        vec2 d=p-head.xy;
        vec2 face=surfacePoint(head.xy).xy+d*vec2(1.,-1.);
        float mask=1.-smoothstep(5.,13.,length(d));
        projected.xy=mix(projected.xy,face,mask);
        gl_Position=projectionMatrix*vec4(projected,1.);
      }`,
      fragmentShader: `
      uniform sampler2D subject;
      varying vec2 cell;
      vec4 at(ivec2 p){
        vec4 c=texelFetch(subject,p,0);
        return vec4(c.rgb*c.a,c.a);
      }
      void main(){
        ivec2 a=ivec2(floor(cell-.5));
        vec2 f=clamp((cell-vec2(a)-1.)/fwidth(cell)+.5,0.,1.);
        vec4 lo=mix(at(a),at(a+ivec2(1,0)),f.x);
        vec4 hi=mix(at(a+ivec2(0,1)),at(a+ivec2(1,1)),f.x);
        vec4 c=mix(lo,hi,f.y);
        if(c.a<.001)discard;
        gl_FragColor=vec4(c.rgb/c.a,c.a);
      }`,
    }),
  );
  animal.frustumCulled = false;
  stage.add(animal);
  const grid = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform vec2 origin,src;
      uniform float slope;
      varying vec2 ground;
      float heightAt(vec2 p){
        float tile=floor((p.x-32.)/360.);
        p-=tile*vec2(360.,180.);
        float y=p.y;
        float bank=148.+0.99*y-.00114*y*y+13.*exp(-pow(abs((y-153.)/50.),2.))
          -10.*exp(-pow(abs((y-268.)/51.),2.))+3.1*sin(y*.048-.4)+1.9*cos(y*.081);
        float q=(p.x-bank)/28.;
        float fade=smoothstep(32.,60.,p.x)*(1.-smoothstep(365.,392.,p.x));
        return (4.6*exp(-q*q)+.85*sin(.029*p.x-.013*p.y)+.43*cos(.058*p.x+.046*p.y))*fade;
      }
      void main(){
        // Extend the grid beyond the square shot on wide and tall displays.
        vec2 extra=max(abs(position.xy)-660.,0.)/132.;
        vec2 local=position.xy+sign(position.xy)*extra*extra*3200.;
        vec2 samplePt=.70710678118*vec2(local.x-local.y,(local.x+local.y)*slope);
        float h=heightAt(samplePt+src);
        ground=local+origin;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local.x,h,local.y,1.);
      }`,
    fragmentShader: `
      uniform float density;
      varying vec2 ground;
      void main(){
        vec2 uv=ground/25.455844;
        vec2 d=abs(fract(uv+.5)-.5);
        vec2 px=d/max(vec2(.00001),sqrt(dFdx(uv)*dFdx(uv)+dFdy(uv)*dFdy(uv)));
        vec2 major=1.-step(vec2(.5),abs(mod(floor(uv+.5)+2.,4.)-2.));
        vec2 radius=density*(.22+.1*major);
        vec2 w=clamp(radius+.55-px,0.,1.)-clamp(.55-radius-px,0.,1.);
        float ink=max(w.x*(.72+.28*major.x),w.y*(.72+.28*major.y));
        gl_FragColor=vec4(mix(vec3(9.,11.,15.),vec3(66.,75.,86.),ink)/255.,1.);
      }`,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const floor = new T.Mesh(new T.PlaneGeometry(1584, 1584, 228, 228), grid);
  floor.renderOrder = -1;
  floor.position.y = -thickness;
  stage.add(floor);
  // Continue the trail across the largest gap outside the slab.
  const stamps = [...prints, [304.5, 229.5, 0.96, 0, 0.19, 0.94], [-55.5, 49.5, 0.96, 0, 0.19, 0.94]];
  const paint = new T.MeshBasicMaterial({ color: 0xf2f2f2, side: T.DoubleSide, toneMapped: false });
  const tracks = stamps.map((stamp, i) => {
    const item = new T.Mesh(trackGeometry(stamp, i), paint);
    item.matrixAutoUpdate = false;
    stage.add(item);
    return item;
  });
  function resize(width: number, height: number) {
    if (!width || !height) return;
    const unit = area / Math.min(width, height);
    camera.right = (width * unit) / 2;
    camera.left = -camera.right;
    camera.top = (height * unit) / 2;
    camera.bottom = -camera.top;
    distance = Math.max(1000, camera.top * 4);
    camera.updateProjectionMatrix();
    const scale = Math.min(
      window.devicePixelRatio,
      1656 / Math.sqrt(width * height),
      4096 / Math.max(width, height),
    );
    uniforms.density.value = scale / unit;
    renderer.setSize(Math.round(width * scale), Math.round(height * scale), false);
  }

  function draw(n: number, { azimuth, pitch }: View, updateSnow: boolean) {
    const a = azimuth * rad,
      b = pitch * rad,
      s = Math.sin(b),
      c = Math.cos(b);
    const [x, y, contact, left, up] = path[n];
    if (updateSnow) renderSnow(x, y, contact);
    camera.position.set(distance * Math.sin(a) * c, distance * s, distance * Math.cos(a) * c);
    camera.lookAt(0, 0, 0);
    const [hx, hy] = heads[n];
    const jump = T.MathUtils.smoothstep(n, 17, 32) * (1 - T.MathUtils.smoothstep(n, 251, 270));
    uniforms.crop.value.set(left + w / 2 - 135, up + h / 2 - 135);
    uniforms.head.value.set(hx - 135, hy - 135, groundY(x + hx) - y - 135, 0.05 + 0.16 * jump);
    uniforms.src.value.set(x + 135, y + 135);
    uniforms.origin.value.copy(ground(x + 135, 2 * (y + 135)));
    const drop = thickness - 6;
    const shift = (drop * c) / s;
    for (let i = 0; i < tracks.length; i++) {
      const item = tracks[i],
        [X, Y] = stamps[i];
      // Recycle the two sets of prints when the camera crosses the loop boundary.
      const wrap = X > x + 135 ? 2 : 0;
      const uv = ground(X - wrap * period[0] - x - 135, (Y - wrap * period[1] - y - 135) / referenceSlope);
      item.visible = uv.x < -edge / 2 + 21 && (i < prints.length || uv.x < -edge / 2 + 14);
      if (!item.visible) continue;
      item.matrix.set(
        k,
        k / referenceSlope,
        0,
        uv.x - shift * Math.sin(a),
        0,
        0,
        1,
        -drop,
        -k,
        k / referenceSlope,
        0,
        uv.y - shift * Math.cos(a),
        0,
        0,
        0,
        1,
      );
      item.matrixWorldNeedsUpdate = true;
    }
    renderer.render(stage, camera);
  }
  return { draw, resize };
}
