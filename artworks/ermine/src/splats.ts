import * as T from "three";

const stride = 16;

export function drops() {
  const values: number[] = [];
  function add(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    color: number[],
    opacity = 1,
    tilt = 0,
  ) {
    const a = Math.cos(angle),
      b = Math.sin(angle);
    // Centre + thickness, two tangents on the slope, then RGBA.
    values.push(
      x,
      -y,
      z,
      Math.min(w, h) * 0.15,
      w * a,
      -w * b,
      w * b * tilt,
      0,
      -h * b,
      -h * a,
      h * a * tilt,
      0,
      ...color,
      opacity,
    );
  }
  return { add, values };
}

const vertexShader = `
  uniform highp sampler2D dataMap;
  uniform float variance;
  varying vec2 uvG;
  varying vec4 paint;

  void main() {
    // Four texels per splat. Keep the original floating-point precision.
    ivec2 addr = ivec2((gl_InstanceID & 511) * 4, gl_InstanceID >> 9);
    vec4 center = texelFetch(dataMap, addr, 0);
    vec3 tangentU = texelFetch(dataMap, addr + ivec2(1, 0), 0).xyz;
    vec3 tangentV = texelFetch(dataMap, addr + ivec2(2, 0), 0).xyz;
    vec4 pigment = texelFetch(dataMap, addr + ivec2(3, 0), 0);
    vec3 normal = normalize(cross(tangentU, tangentV)) * center.w;
    mat3 axes = mat3(modelViewMatrix) * mat3(tangentU, tangentV, normal);
    mat3 cov = axes * transpose(axes);
    float xx = cov[0][0], xy = cov[0][1], yy = cov[1][1];
    float u = sqrt(xx + variance);
    float v = xy / u;
    float w = sqrt(max(variance, yy + variance - v*v));
    float coverage = sqrt(max(0., xx*yy - xy*xy)) / (u*w);
    vec4 point = modelViewMatrix * vec4(center.xyz, 1.);
    uvG = position.xy * 3.;
    point.xy += mat2(u,v,0.,w) * uvG;
    gl_Position = projectionMatrix * point;
    paint = vec4(pigment.rgb, pigment.a * coverage);
  }
`;

const fragmentShader = `
  uniform float grain;
  varying vec2 uvG;
  varying vec4 paint;

  void main() {
    float r = dot(uvG, uvG);
    if (r > 8.) discard;
    float f = exp(-.5*r) * paint.a;
    vec2 tile = floor(uvG*4.);
    float noise = fract(52.982 * fract(dot(tile,vec2(.06711,.00584)))) - .5;
    float a = min(1., floor(f*9. + .48 + noise*.8) / 9.);
    if (a == 0.) discard;
    gl_FragColor = vec4(paint.rgb + noise * grain, a);
  }
`;

export function splatCloud(values: number[], ice = false) {
  // The camera translates without rotating, so depth order stays fixed.
  const source = new Float32Array(values);
  const count = values.length / stride;
  const order = Array.from({ length: count }, (_, i) => i * stride);
  order.sort((a, b) => source[a + 2] - source[b + 2]);
  const rows = Math.ceil(count / 512);
  const sorted = new Float32Array(2048 * rows * 4);
  order.forEach((offset, i) => sorted.set(source.subarray(offset, offset + stride), i * stride));
  const data = new T.DataTexture(sorted, 2048, rows, T.RGBAFormat, T.FloatType);
  data.needsUpdate = true;
  const geometry = new T.InstancedBufferGeometry();
  geometry.instanceCount = count;
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      dataMap: { value: data },
      variance: { value: ice ? 0.044 : 0.046 },
      grain: { value: ice ? 0.022 : 0.036 },
    },
    transparent: true,
    depthWrite: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
