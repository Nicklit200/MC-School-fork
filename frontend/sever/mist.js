// Beyond the green border the fog begins, the same one he runs through on his way.
import * as T from "three";

export function mist(root, edge, tone, wind) {
  // Four strips around the place on three heights, so it has some depth from above. So wide that they end outside of the
  // picture, also when he looks at the whole yard of a settlement.
  const at = [], index = [], far = 46, near = edge + 0.4, reach = near + far;
  for (const y of [0.3, 1.2, 2.3]) for (const [x0, z0, x1, z1] of [[-reach, -reach, reach, -near], [-reach, near, reach, reach], [-reach, -near, -near, near], [near, -near, reach, near]]) {
    const i = at.length / 3;
    at.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const m = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tone: { value: tone }, time: wind, edge: { value: edge } },
    vertexShader: "varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform vec3 tone; uniform float time, edge; varying vec3 vW;
      float dots(vec2 p) { p = fract(p * vec2(.1031, .1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y * 17.); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dots(i), dots(i + vec2(1, 0)), f.x), mix(dots(i + vec2(0, 1)), dots(i + 1.), f.x), f.y); }
      void main() {
        float d = max(abs(vW.x), abs(vW.z)) - edge, n = soft(vW.xz * .17 + vec2(time * .09, vW.y * 3.)) * .62 + soft(vW.xz * .45 - vec2(time * .07, vW.y)) * .38;
        // The mist takes the colour of the evening, darker at night.
        gl_FragColor = vec4(tone * 7.5 + .015, smoothstep(.2, 10., d + (n - .55) * 7.) * .6);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  root.add(mesh);
  // The border has moved: so have the four strips.
  const move = (e) => {
    const n = e + 0.4, r = n + far, p = g.attributes.position;
    let i = 0;
    for (const y of [0.3, 1.2, 2.3]) for (const [x0, z0, x1, z1] of [[-r, -r, r, -n], [-r, n, r, r], [-r, -n, -n, n], [n, -n, r, n]]) for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) p.setXYZ(i++, x, y, z);
    p.needsUpdate = true;
    m.uniforms.edge.value = e;
  };
  return Object.assign(() => m.dispose(), { move });
}
