// The light, the shader and the camera for the miniature of the district, see mapland.js. It is drawn with the renderer of the
// game into its own canvas: the yard behind it rests as long as the map is open. Nothing of it stays when it closes.
import * as T from "three";
import { RINGS, spotOf } from "./atlas.js";
import { LAND, build, paintGround } from "./mapland.js";

// The low sun of the late afternoon, as in his yard, the pale sky over it, and the dark fog all around.
const SUN = [-12, 8.6, 5.6], FOG = 0x16211e, MIST = 0x8e9f9c, POINTS = 1536;
export const TILT = 0.84, LENS = 25;

const PATCH = {
  vertex: [
    ["#include <common>", "#include <common>\nvarying vec3 vLand;"],
    ["#include <color_vertex>", "#include <color_vertex>\nvColor.rgb *= vColor.rgb;\nvLand = position;"],
  ],
  fragment: [
    ["#include <common>", `#include <common>
      varying vec3 vLand; uniform sampler2D tintMap, soilMap; uniform vec4 land; uniform vec4 rings; uniform float reach, range; uniform vec3 mist, dark; uniform vec4 gloom;
      float grey(vec3 c) { return dot(c, vec3(.4, .5, .1)); }`],
    ["#include <color_fragment>", `
      float kind = vColor.a, far = length(vLand.xz), turn = atan(vLand.x, vLand.z);
      float bent = far / (1. + .022 * sin(turn * 3. + 1.) + .014 * sin(turn * 7. + 2.));
      vec2 on = (vLand.xz - land.xy) * land.zw;
      vec3 tint = texture2D(tintMap, vec2(on.x, 1. - on.y)).rgb;
      float grain = grey(texture2D(soilMap, vLand.xz * .11).rgb) / .117, wide = grey(texture2D(soilMap, vLand.zx * .021 + .3).rgb) / .117;
      float clouds = texture2D(soilMap, vLand.xz * .0065 + .1).r * .5 + texture2D(soilMap, vLand.zx * .017).g * .5;
      if (kind < .1) {
        // The ground: its colour is painted, how rough it is comes from the soil of the yard. Where it is steep there is rock.
        float rock = smoothstep(.35, .75, vColor.g + (grain - 1.) * .18);
        diffuseColor.rgb = mix(tint * mix(1., grain, .5) * mix(1., wide, .35), vec3(.225, .215, .2) * mix(1., grain, .7), rock);
        // A line where every ring ends.
        vec4 off = abs(vec4(bent) - rings); float thin = fwidth(bent);
        vec4 line = 1. - smoothstep(vec4(.1), vec4(.1 + thin * 1.4), off);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.95, .82, .52), .62 * max(line.x, max(line.y, line.z)));
      } else if (kind < .3) {
        float ripple = grey(texture2D(soilMap, vLand.xz * vec2(.16, .3)).rgb) / .117;
        diffuseColor.rgb = vColor.rgb * mix(.7, 1.25, clamp(ripple * .55, 0., 1.));
      } else diffuseColor.rgb = vColor.rgb * mix(1., wide, kind < .5 ? .25 : .08);`],
    ["#include <opaque_fragment>", `
      if (kind > .6 && kind < .8) outgoingLight = vColor.rgb * 1.25;
      // The dead woods keep their own night.
      float night = max(exp(-dot(vLand.xz - gloom.xy, vLand.xz - gloom.xy) / 130.), exp(-dot(vLand.xz - gloom.zw, vLand.xz - gloom.zw) / 130.));
      outgoingLight = mix(outgoingLight, vec3(.03, .026, .044) * (.7 + clouds), smoothstep(.12, .6, night + (clouds - .3) * .5) * clamp(.94 - max(0., vLand.y - .4) * .27, .22, .94) * (kind > .6 && kind < .8 ? .2 : 1.));
      // Where he does not get to yet everything is pale, and thin fog lies in the hollows.
      float out1 = smoothstep(reach - .6, reach + 3.2, bent), veil = out1 * clamp(.44 + (clouds - .28) * 1.9 - max(0., vLand.y - 1.4) * .055, .2, .8);
      outgoingLight = mix(mix(outgoingLight, vec3(grey(outgoingLight)), out1 * .42), mist, veil * (kind > .6 ? .62 : 1.));
      // At the edge of the world it is thick.
      vec2 rim = (vLand.xz - vec2(9., 14.)) / vec2(94., 84.);
      float end = smoothstep(.68, 1.02, length(rim) + (clouds - .3) * .22), deep = smoothstep(range * 1.02, range * 1.75, vViewPosition.z) * .55;
      outgoingLight = mix(outgoingLight, dark, clamp(end + deep * (1. - end), 0., 1.));
      #include <opaque_fragment>`],
  ],
};

// The shader is compiled only once: it is small, and the second time the map is there at once. Everything big comes and goes.
let own = null, material = null;
function paint() {
  if (material) return;
  own = Object.fromEntries(["tintMap", "soilMap", "land", "rings", "reach", "range", "mist", "dark", "gloom"].map((k) => [k, { value: null }]));
  own.land.value = new T.Vector4(LAND.x, LAND.z, 1 / LAND.w, 1 / LAND.d);
  own.rings.value = new T.Vector4(...RINGS.map((r) => r.edge));
  own.mist.value = new T.Color(MIST);
  own.dark.value = new T.Color(FOG);
  own.gloom.value = new T.Vector4(...spotOf("black1").at, ...spotOf("black2").at);
  material = new T.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own);
    for (const [from, to] of PATCH.vertex) sh.vertexShader = sh.vertexShader.replace(from, to);
    for (const [from, to] of PATCH.fragment) sh.fragmentShader = sh.fragmentShader.replace(from, to);
  };
}
export function createStage(R, { soil, state, shadow }) {
  const heap = build(state), geometry = new T.BufferGeometry(), scene = new T.Scene(), cam = new T.PerspectiveCamera(LENS, 1, 4, 420), canvas = document.createElement("canvas");
  geometry.setAttribute("position", new T.BufferAttribute(heap.position, 3));
  geometry.setAttribute("normal", new T.BufferAttribute(heap.normal, 4, true));
  geometry.setAttribute("color", new T.BufferAttribute(heap.color, 4, true));
  geometry.setIndex(new T.BufferAttribute(heap.index, 1));
  canvas.width = canvas.height = POINTS;
  paintGround(canvas.getContext("2d"), POINTS, state);
  const tint = new T.CanvasTexture(canvas);
  tint.colorSpace = T.SRGBColorSpace;
  tint.anisotropy = 4;
  paint();
  own.tintMap.value = tint;
  own.soilMap.value = soil;
  own.reach.value = state.reach;
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const sun = new T.DirectionalLight(0xffb67c, 4.3), sky = new T.HemisphereLight(0xb4c2e0, 0x6a705c, 2.3);
  sun.position.set(...SUN).normalize().multiplyScalar(170);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -112, right: 112, top: 78, bottom: -78, near: 20, far: 330 });
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.1;
  // Its shadows fall once.
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  if (shadow) sun.shadow.map = shadow;
  scene.add(mesh, sun, sun.target, sky);
  sun.target.position.set(8, 0, 12);
  sun.position.add(sun.target.position);
  return {
    scene, cam, sun,
    size: { corners: heap.corners, faces: heap.faces }, ground: heap.ground,
    // x, z: the point in the middle, far: how far away the eye is, tilt: from how high it looks down.
    look(x, z, far, tilt = TILT, shift = 0) {
      cam.position.set(x + shift, Math.sin(tilt) * far, z + Math.cos(tilt) * far);
      cam.lookAt(x + shift, 0, z);
      cam.updateMatrixWorld();
      own.range.value = far;
    },
    draw(clear = true) {
      if (clear) R.setClearColor(FOG, 1);
      R.render(scene, cam);
    },
    gone() {
      geometry.dispose();
      tint.dispose();
      own.tintMap.value = own.soilMap.value = null;
      canvas.width = canvas.height = 0;
      if (shadow) sun.shadow.map = null;
      sun.dispose();
      sky.dispose();
    },
  };
}
