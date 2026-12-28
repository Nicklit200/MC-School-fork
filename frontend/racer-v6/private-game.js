import { extendFleet, newCars } from './collection.js'
import { buildModel, collection, dimensions } from './models.js'
import { drive, pilot, maxBonus } from './driving.js'
import { road, trafficCount } from './traffic.js'
// School garage, career, scenery and profile logic from the V6 edition.
import {
  Vector3 as H,
  CanvasTexture as Vr,
  SRGBColorSpace as rn,
  RepeatWrapping as Ys,
  MeshStandardMaterial as ir,
  DoubleSide as Ge,
  MeshBasicMaterial as ls,
  Group as gn,
  Mesh as Ke,
  BoxGeometry as Xn,
  CylinderGeometry as hs,
  TorusGeometry as Kr,
  CatmullRomCurve3 as Ui,
  CurvePath as jr,
  LineCurve3 as nr,
  TubeGeometry as _r,
  BufferGeometry as Ze,
  Float32BufferAttribute as ve,
  Matrix4 as Ce,
  Color as $t,
  PlaneGeometry as Oe,
  WebGLCubeRenderTarget as Ks,
  HalfFloatType as Hi,
  CubeCamera as qs,
  PMREMGenerator as Wi,
  MeshPhysicalMaterial as mi,
  BufferAttribute as Ye,
  Sprite as Wr,
  SpriteMaterial as tr,
  AdditiveBlending as Un,
  DataTexture as Qr,
  RGBAFormat as hn,
  FloatType as Cn,
  EquirectangularReflectionMapping as sr,
  Scene as cs,
  PerspectiveCamera as Ve,
  DirectionalLight as gi,
  WebGLRenderTarget as wn,
  ShaderMaterial as xn,
  FogExp2 as Gr,
  SphereGeometry as qr,
  WebGLRenderer as El,
  NeutralToneMapping as Ua
} from 'three'
import { RoundedBoxGeometry as bl } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries as If } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
var Bt = Math.PI,
  Kn = (n, t, e) => new H(n, t, e),
  Ht = (n, t, e) => n + (t - n) * e,
  ae = (n, t = 0, e = 1) => Math.min(e, Math.max(t, n));
function Re(n, t, e, i = 1) {
  let s = document.createElement("canvas");
  s.width = n, s.height = t, e(s.getContext("2d"), n, t);
  let r = new Vr(s);
  return r.colorSpace = rn, r.wrapS = r.wrapT = Ys, r.repeat.set(i, i), r.anisotropy = 16, r;
}
function Kt(n, t = .35, e = .5, i = {}) {
  return new ir({
    color: n,
    roughness: t,
    metalness: e,
    side: Ge,
    ...i
  });
}
function re(n, t = {}) {
  return new ls({
    color: n,
    side: Ge,
    ...t
  });
}
function de(n) {
  let t = new gn();
  return n.add(t), t;
}
function Le(n, t, e, i = 0, s = 0, r = 0) {
  let o = new Ke(t, e);
  return n.add(o), o.position.set(i, s, r), o;
}
function _(n, t, e, i, s, r, o, a, c = 0) {
  return Le(n, c ? new bl(r, o, a, 2, c) : new Xn(r, o, a), t, e, i, s);
}
function Yt(n, t, e, i, s, r, o, a = 32, c = "x", l = r) {
  let h = Le(n, new hs(r, l, o, a), t, e, i, s);
  return c === "x" && (h.rotation.z = -Bt / 2), c === "z" && (h.rotation.x = Bt / 2), h;
}
function $e(n, t, e, i, s, r, o, a = 56) {
  let c = Le(n, new Kr(r, o, 8, a), t, e, i, s);
  return c.rotation.y = Bt / 2, c;
}
function Wt(n, t, e, i = .006, s = !1, r = !1) {
  let o = e.map(c => Kn(...c)),
    a;
  if (s && o.length > 2) a = new Ui(o, r);else {
    a = new jr(), r && o.push(o[0]);
    for (let c = 1; c < o.length; c++) a.add(new nr(o[c - 1], o[c]));
  }
  return Le(n, new _r(a, s ? Math.max(14, o.length * 4) : Math.max(1, o.length * 2 - 2), i, 6, r), t);
}
function Pt(n, t, e, i, s, r) {
  let o = [],
    a = [],
    c = [];
  for (let u = 0; u <= i; u++) for (let f = 0; f <= e; f++) {
    let d = f / e,
      m = u / i,
      g = s(d, m, f, u);
    if (o.push(...g), a.push(...(r ? r(g, d, m) : [d, m])), f < e && u < i) {
      let A = u * (e + 1) + f;
      c.push(A, A + 1, A + e + 1, A + 1, A + e + 2, A + e + 1);
    }
  }
  let l = new Ze();
  l.setAttribute("position", new ve(o, 3)), l.setAttribute("uv", new ve(a, 2)), l.setIndex(c), l.computeVertexNormals();
  let h = l.attributes.normal;
  for (let u = 0; u < o.length / 3; u++) Math.abs(o[u * 3]) < 1e-6 && Math.abs(h.getX(u)) < .32 && h.setX(u, 0);
  return Le(n, l, t);
}
function Qi(n, t, e) {
  let i = [],
    s = [],
    r = [];
  for (let a = 0; a < e.length; a++) i.push(...e[a]), s.push(e[a][0], e[a][1]), a >= 2 && r.push(0, a - 1, a);
  let o = new Ze();
  return o.setAttribute("position", new ve(i, 3)), o.setAttribute("uv", new ve(s, 2)), o.setIndex(r), o.computeVertexNormals(), Le(n, o, t);
}
function In(n) {
  let t = new Map();
  n.updateWorldMatrix(!0, !0);
  let e = n.matrixWorld.clone().invert();
  n.traverse(i => {
    if (!i.isMesh) return;
    let s = i.geometry.index ? i.geometry.toNonIndexed() : i.geometry.clone();
    s.applyMatrix4(new Ce().multiplyMatrices(e, i.matrixWorld)), s.clearGroups(), t.has(i.material) || t.set(i.material, []), t.get(i.material).push(s), i.geometry.dispose();
  }), n.clear(), t.forEach((i, s) => {
    Le(n, If(i), s), i.forEach(r => r.dispose());
  });
}
function fr(n, t = !1) {
  let e = new Set();
  n.traverse(i => {
    i.isMesh && i.geometry.dispose(), i.material && e.add(i.material);
  }), t && e.forEach(i => i.dispose()), n.removeFromParent();
}
function Rf(n, t, e = 1) {
  let i = 0;
  for (; i < n.length - 2 && t > n[i + 1][0];) i++;
  let s = n[i],
    r = n[i + 1],
    o = r[0] - s[0],
    a = ae((t - s[0]) / o),
    c = n[Math.max(0, i - 1)],
    l = n[Math.min(i + 2, n.length - 1)];
  return Ht(s[e], r[e], a * a * (3 - 2 * a)) + o * a * (1 - a) * ((1 - a) * (r[e] - c[e]) / (r[0] - c[0]) - a * (l[e] - s[e]) / (l[0] - s[0]));
}
function Bf(n, t) {
  let e = de(n),
    i = Kt(3159617, .58, .58),
    s = Kt(1514273, .65, .36),
    r = Kt(526863, .88, .12),
    o = Kt(7765895, .42, .8),
    a = Kt(14984211, .6, .16),
    c = Kt(9774115, .54, .35),
    l = re(new $t(7, 8, 9)),
    h = re(new $t(2.4, 1.32, .08)),
    u = 127,
    f = () => (u = Math.imul(u, 1664525) + 1013904223 >>> 0) / 4294967296;
  function d(y, R, T) {
    for (let P of [16, 64, 256, 512]) {
      let U = document.createElement("canvas");
      U.width = U.height = P;
      let G = U.getContext("2d"),
        W = G.createImageData(P, P);
      for (let ot = 0; ot < W.data.length; ot += 4) {
        let Y = f() * 255;
        W.data.set([Y, Y, Y, 255], ot);
      }
      G.putImageData(W, 0, 0), y.globalAlpha = P === 512 ? .145 : .065, y.drawImage(U, 0, 0, R, T);
    }
    y.globalAlpha = 1;
  }
  let m = Re(1024, 1024, (y, R, T) => {
      y.fillStyle = "#40444a", y.fillRect(0, 0, R, T), d(y, R, T), y.fillStyle = "#070808a6", y.fillRect(0, 0, R, 3), y.fillRect(0, 0, 3, T);
      for (let P = 0; P < 4700; P++) y.fillStyle = f() > .5 ? "#bbbbbb28" : "#15171940", y.fillRect(f() * R, f() * T, f() * 4, f() * 2);
      for (let P = 0; P < 300; P++) y.fillStyle = "#d5dadf24", y.fillRect(f() * R, f() * T, f() * 64, .7);
    }, 6),
    g = Kt(9739172, .43, .27, {
      map: m,
      bumpMap: m,
      bumpScale: .0018
    }),
    A = re(16777215, {
      map: Re(768, 1024, (y, R, T) => {
        y.fillStyle = "#484e56", y.fillRect(0, 0, R, T), y.fillStyle = "#212731", y.fillRect(0, 692, R, 332), y.fillStyle = "#d19a15", y.fillRect(0, 675, R, 20), d(y, R, T);
        for (let G = 0; G < 160; G++) y.fillStyle = "#00000012", y.fillRect(f() * R, f() * T, f() * 9, f() * 160);
        for (let G of [50, 385, 718]) for (let W of [145, 415, 740, 964]) y.fillStyle = "#10131777", y.beginPath(), y.arc(G, W, 5, 0, 7), y.fill();
        let P = y.createLinearGradient(0, 0, 0, T);
        for (let [G, W] of [[0, "#000e"], [.47, "#0001"], [.84, "#0004"], [1, "#000e"]]) P.addColorStop(G, W);
        y.fillStyle = P, y.fillRect(0, 0, R, T);
        let U = y.createRadialGradient(R / 2, 375, 5, R / 2, 375, 465);
        U.addColorStop(0, "#d7e7ff42"), U.addColorStop(1, "#d7e7ff00"), y.fillStyle = U, y.fillRect(0, 0, R, T);
      })
    });
  function p(y, R, T, P, U, G, W) {
    return Le(y, new Oe(G, W), R, T, P, U);
  }
  function b(y, R, T, P, U, G, W, ot = "#eef1ed") {
    let Y = Re(1024, 256, (j, Z, tt) => {
      j.fillStyle = ot, j.textAlign = "center", j.textBaseline = "middle", j.font = "italic 1000 210px Arial", j.fillText(R, Z / 2, tt * .54, Z * .96);
    });
    p(y, re(16777215, {
      map: Y,
      alphaTest: .4
    }), T, P, U, G, W);
  }
  let E = re(66569, {
    map: Re(128, 128, y => {
      let R = y.createRadialGradient(64, 64, 18, 64, 64, 64);
      R.addColorStop(0, "#000e"), R.addColorStop(1, "#0000"), y.fillStyle = R, y.fillRect(0, 0, 128, 128);
    }),
    transparent: !0,
    depthWrite: !1
  });
  function x(y, R, T, P, U) {
    p(y, E, R, .009, T, P, U).rotation.x = -Bt / 2;
  }
  let C = de(e);
  p(C, g, 0, -.004, 0, 20, 20).rotation.x = -Bt / 2;
  for (let y of [-1, 1]) {
    _(C, a, y * 2.35, .001, 0, .048, .002, 7.6);
    for (let R of [-1, 1]) {
      _(C, a, y * 1.88, .001, R * 3.78, .98, .002, .048);
      for (let T = 0; T < 9; T++) _(C, s, y * 2.66, .001, R * (1.56 + T * .25), .32, .003, .085).rotation.y = -y * R * .61;
    }
    _(C, i, y * 4.5, 0, 0, .31, .004, 16);
    for (let R = -80; R <= 80; R++) _(C, r, y * 4.5, .003, R * .1, .245, .003, .043);
  }
  _(C, r, 0, 6.1, 0, 20, .2, 20);
  for (let y = -3; y <= 3; y++) {
    _(C, s, y * 2.8, 5.75, 0, .22, .46, 20), _(C, i, y * 2.8, 5.51, 0, .43, .053, 20);
    for (let R = -2; R <= 2; R++) {
      _(C, r, y * 2.8, 5.24, R * 3.6, 2.38, .13, .43);
      for (let T of [-1, 1]) _(C, l, y * 2.8, 5.16, R * 3.6 + T * .125, 2.26, .045, .073);
    }
  }
  for (let y = 0; y < 4; y++) {
    let R = de(e);
    R.rotation.y = y * Bt / 2;
    for (let T = -2; T <= 2; T++) p(R, A, T * 4, 3, -9.96, 4, 6), _(R, s, T * 4 - 2, 3, -9.81, .26, 6, .29), _(R, i, T * 4 - 2, 3, -9.66, .38, 6, .06), _(R, a, T * 4 - 2, 1.94, -9.61, .39, .18, .05), _(R, s, T * 4, 3.98, -9.65, 2.6, .24, .46), _(R, l, T * 4, 3.89, -9.41, 2.45, .065, .037);
    for (let T of [4.38, 4.59, 5.01]) Yt(R, T === 4.59 ? c : i, 0, T, -9.38, .059, 20, 12, "x");
    if (y % 2 === 0) {
      _(R, r, 0, 1.81, -9.32, 6.24, 3.62, .28);
      for (let T = 0; T < 32; T++) _(R, s, 0, T * .105 + .064, -9.15, 5.86, .098, .1), _(R, i, 0, T * .105 + .104, -9.08, 5.86, .014, .026);
      for (let T of [-1, 1]) {
        _(R, i, 3 * T, 1.79, -9.025, .17, 3.58, .22), _(R, h, 3 * T, 2.64, -8.89, .046, 1.39, .025), Yt(R, a, T * 3.19, .51, -8.41, .092, 1.02, 16, "y");
        for (let P of [.68, .86]) Yt(R, r, T * 3.19, P, -8.41, .094, .084, 16, "y");
        x(R, T * 3.19, -8.41, .9, .8);
      }
      _(R, r, 0, 3.67, -9.04, 6.26, .52, .31), b(R, y ? "PERFORMANCE" : "MINDCRAFTI", 0, 3.68, -8.86, 3.8, .46, "#ffdb34"), b(R, y ? "02" : "01", 4.49, 2.71, -9.49, 1.77, 1.86);
    } else {
      let T = re(16777215, {
        map: Re(256, 256, (P, U, G) => {
          let W = P.createLinearGradient(0, 0, 0, G);
          W.addColorStop(0, "#c9dded"), W.addColorStop(1, "#52657c"), P.fillStyle = W, P.fillRect(0, 0, U, G), d(P, U, G);
        })
      });
      for (let P = -4; P <= 4; P++) {
        _(R, s, P * 1.19, 2.74, -9.42, 1.19, 1.87, .15);
        for (let U of [-1, 1]) p(R, T, P * 1.19, 2.74 + U * .44, -9.33, 1.126, .817);
      }
      _(R, i, 0, 1.8, -9.25, 11, .12, .43);
      for (let P = -2; P <= 2; P++) {
        let U = P * 1.6;
        _(R, s, U, .61, -8.99, 1.57, 1.18, .79);
        for (let G = 0; G < 6; G++) _(R, P === 0 ? c : i, U, .205 + .166 * G, -8.56, 1.49, .15, .07), _(R, o, U, .25 + .166 * G, -8.51, 1.31, .023, .04);
        _(R, o, U, 1.22, -8.98, 1.6, .08, .92);
        for (let G = 0; G < 5; G++) Yt(R, [c, o, a, s, i][G], U - .55 + .165 * G, 1.412, -9, .058, .3, 12, "y");
        x(R, U, -8.9, 3.4, 2.7);
      }
    }
    for (let T of [-1, 1]) {
      let P = T * 7.42;
      for (let U of [-1.4, 1.4]) for (let G of [-9.33, -8.46]) _(R, i, P + U, 1.8, G, .093, 3.6, .084);
      for (let U = 0; U < 4; U++) {
        _(R, U === 3 ? a : i, P, .15 + U * .89, -8.89, 2.94, .09, 1.05);
        for (let G = -1; G <= 1; G++) {
          let W = .36 + f() * .31;
          _(R, [i, s, c, r, a][Math.floor(f() * 5)], P + G * .89, .2 + U * .89 + W / 2, -8.87, .78, W, .71), _(R, o, P + G * .89, .2 + U * .89 + W * .66, -8.5, .24, .063, .01);
        }
      }
      x(R, P, -8.87, 5, 3);
      for (let U = 0; U < 4; U++) {
        let G = .145 + U * .282;
        Yt(R, r, P - .83 * T, G, -7.72, .42, .27, 32, "y");
        for (let W of [-.08, 0, .08]) Yt(R, s, P - .83 * T, G + W, -7.72, .422, .012, 32, "y");
      }
      x(R, P - .83 * T, -7.72, 1.8, 1.8);
    }
  }
  In(e);
  let M = new Ks(256, {
      type: Hi
    }),
    D = new qs(.1, 36, M);
  D.position.y = 1.05, D.update(t, n);
  let F = new Wi(t),
    S = F.fromCubemap(M.texture);
  return F.dispose(), M.dispose(), {
    bay: e,
    map: S
  };
}
function Pf(n, t, e, i, s, r, o) {
  let a = Kt(1514016, .56, .11),
    c = Kt(3553602, .79, .05),
    l = Kt(855570, .785, .02),
    h = t - .153;
  _(n, l, 0, .853, -.31, 1.576, .067, 1.763, .03), _(n, a, 0, .842, .48, 1.461, .099, .362, .048), _(n, l, 0, .883, .484, 1.25, .025, .225, .011), _(n, l, 0, .895, -1.22, 1.395, .065, .875, .029), _(n, l, 0, .914, -.084, .24, .119, .74, .051);
  for (let d of [-1, 1]) {
    let m = d * .367;
    _(n, a, m, h - .115, -.343, .434, .406, .156, .06).rotation.x = -.214, _(n, c, m, h - .127, -.265, .305, .317, .057, .024).rotation.x = -.214;
    for (let g of [-1, 1]) _(n, a, m + g * .191, h - .131, -.258, .092, .344, .128, .045).rotation.x = -.264, Wt(n, r, [[m + g * .168, .904, -.159], [m + g * .186, h - .094, -.214], [m + g * .15, h - .012, -.239]], .004, !0), Yt(n, s, m + g * .065, h - .018, -.376, .011, .197, 9, "y");
    _(n, a, m, h + .037, -.391, .223, .181, .137, .055).rotation.x = -.16, _(n, c, m, h + .039, -.323, .161, .105, .022, .01), _(n, l, d * .753, .864, -.05, .109, .094, .991, .031);
  }
  let u = de(n);
  u.position.set(-.379, .944 + Math.max(0, t - 1.42) * .497, .291), u.rotation.x = .33;
  let f = $e(u, a, 0, 0, 0, .163, .018, 52);
  f.rotation.y = 0, Yt(u, a, 0, 0, 0, .061, .092, 24, "z");
  for (let d = 0; d < 3; d++) {
    let m = de(u);
    m.rotation.z = [0, Bt, Bt * 1.5][d], _(m, o, .093, 0, 0, .121, .043, .027, .009);
  }
  _(u, r, 0, .161, 0, .033, .039, .037, .007), _(n, i, 0, t - .139, .125, .227, .072, .054, .021), Wt(n, o, [[0, t - .137, .122], [0, t - .068, .024]], .012);
}
function Df({
  body: n,
  s: t,
  lamp: e,
  shine: i,
  silver: s,
  dark: r,
  seam: o,
  black: a
}) {
  let c = new mi({
      color: 9546433,
      clearcoat: 1,
      roughness: .083,
      clearcoatRoughness: .06,
      metalness: .27,
      opacity: .169,
      transparent: !0,
      side: Ge,
      depthWrite: !1,
      forceSinglePass: !0
    }),
    l = Kt(1184792, .162, .838),
    h = Kt(4478829, .137, .875),
    u = (m, g, A, p, b, E) => Pt(n, m, 16, 6, (x, C) => e(Ht(g, A, x), Ht(p, b, C), E)),
    f = (m, g, A, p, b, E, x = 0) => Wt(n, m, Array.from({
      length: 27
    }, (C, M) => e(Ht(g, A, M / 26), p + x * (M / 26), E)), b, !0);
  Pt(n, l, 36, 26, (m, g) => e(m, g, .012));
  for (let m of [0, 1]) f(o, 0, 1, m, .006, .014), Wt(n, o, Array.from({
    length: 25
  }, (g, A) => e(m, A / 24, .017)), .006, !0);
  for (let m = 0; m < 3; m++) {
    let g = .232 + .218 * m,
      A = (p, b, E, x) => Pt(n, p, 34, 4, (C, M) => {
        let D = Bt * C * 2;
        return e(g + b * M * Math.cos(D), .438 + E * M * Math.sin(D), x + .003 * (1 - M * M));
      });
    A(s, .096, .275, .023), A(o, .086, .246, .027), A(h, .07, .217, .031), A(i, .037, .119, .035), f(i, g - .055, g + .06, .344, .0038, .039, -.015);
  }
  f(s, .07, .965, .195, .012, .029, -.076), f(i, .07, .965, .194, .007, .035, -.076), f(i, .088, .951, .839, .008, .031, .067), Wt(n, i, Array.from({
    length: 19
  }, (m, g) => e(.067 + g * .0011, .19 + .657 * g / 18, .033)), .0056, !0);
  let d = re(16752418);
  for (let m = 0; m < 4; m++) u(d, .932, .966, .256 + m * .104, .326 + m * .104, .032);
  Pt(n, c, 28, 21, (m, g) => e(m, g, .035 + .016 * Math.sin(m * Bt) * Math.sin(g * Bt)));
}
function Lf(n, t) {
  n.children.forEach(e => {
    if (!e.isMesh || e.material.isMeshBasicMaterial || e.material.transparent) return;
    let {
      geometry: i,
      material: s
    } = e;
    s.vertexColors = !0;
    let r = i.attributes.position,
      o = new Float32Array(r.count * 3);
    for (let a = 0; a < r.count; a++) {
      let c = Math.abs(r.getX(a)),
        l = r.getY(a),
        h = r.getZ(a),
        u = Math.min(Math.abs(h - t[0]), Math.abs(h - t[1])),
        f = .54 + .46 * ae((l - .056) / .45);
      if (c > .87) {
        let d = Math.abs(Math.sqrt(u * u + Math.max(0, l - .354) ** 2) - .398);
        f *= .97 - .38 * ae(1 - d * 60), f *= .99 - .21 * ae(1 - Math.abs(l - .203) * 23);
      }
      h < -1.62 && l > .84 && l < .943 && (f *= 1 - .28 * ae(1 - Math.abs(c - .58) * 7) * ae(1 - Math.abs(h + 2) * 4.5)), l > .702 && l < .852 && h > .682 && h < 1.064 && (f *= 1 - .21 * ae(1 - Math.abs(h - .847 + c * c * .105) * 12)), o[a * 3] = o[a * 3 + 1] = o[a * 3 + 2] = f;
    }
    i.setAttribute("color", new Ye(o, 3));
  });
}
var co = [["hood", "Капот", -.49, .432], ["roof", "Крыша", -.94, .774], ["trunk", "Багажник", -2.464, .492], ["mirror", "Зеркала", -1.11, .195], ["door", "Двери", -1.47, .169], ["fWing", "Перед. крылья", -.973, .226], ["rWing", "Зад. крылья", -2.122, .205], ["frontArch", "Перед. арки", -1.13, .14], ["rearArch", "Зад. арки", -2.05, .14], ["front", "Бампер спереди", -.462, .15], ["rear", "Бампер сзади", -2.68, .15], ["skirt", "Пороги", -1.431, .101], ["wing", "Спойлер", -2.464, .27], ["split", "Сплиттер", -.685, .093]];
function ho(n) {
  if(n >= 12) n = tn[n-12]
  return {
    wideF: [75, 25, 25, 0, 0, 0, 50, 50, 25, 25, 75, 0][n],
    wideR: [100, 50, 25, 0, 0, 0, 50, 50, 50, 50, 100, 0][n],
    formF: n === 0 ? 1 : 0,
    formR: n === 0 ? 1 : 0,
    fenderF: [2, 1, 0, 0, 0, 0, 0, 0, 1, 0, 3, 0][n],
    fenderR: [1, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 0][n],
    cf: {
      hood: n === 0,
      roof: n === 0 || n === 10,
      mirror: n === 0 || n === 10,
      wing: n === 0 || n === 10,
      skirt: n === 0 || n === 10,
      split: n === 0 || n === 10
    }
  };
}
function wl(n, t) {
  if (n.cf) return n;
  let e = ho(t);
  return {
    ...e,
    ...n,
    cf: {
      ...e.cf,
      hood: n.hood % 2 === 1,
      roof: !!n.roof,
      mirror: !!n.roof,
      wing: n.wing > 2,
      skirt: n.skirt > 1,
      split: n.front > 1
    },
    hood: n.hood >= 2 ? 1 : 0,
    skirt: n.skirt === 2 ? 2 : n.skirt,
    roof: void 0
  };
}
var _n = (n, t) => (t > 0 ? n.wideF : n.wideR) * .001;
function Ff(n, t, e, i) {
  let s = (o, a, c) => '<button data-field="' + o + '" data-set="' + a + '" aria-pressed="' + (t[o] === a) + '" class="chip ' + (t[o] === a ? "selected" : "") + '">' + c + "</button>";
  if (n === "carbon") return '<div class="carbonGrid">' + co.filter(([o]) => i.carbon.includes(o)).map(([o, a]) => '<button class="panelPart ' + (t.cf[o] ? "on" : "") + '" aria-pressed="' + !!t.cf[o] + '" data-carbon="' + o + '"><i>' + (t.cf[o] ? e("check") : "") + "</i>" + a + "</button>").join("") + "</div>";
  let r = '<div class="axleGrid ' + n + '">';
  for (let o of ["F", "R"]) {
    if (i.fields["fender" + o].length === 1) continue;
    let a = o === "F",
      c = "wide" + o,
      l = "form" + o;
    if (r += '<div class="axleLine"><strong>' + (a ? "Передние" : "Задние") + "</strong>", n === "arches") r += '<div class="choices">' + [0, 25, 50, 75, 100, 125].map(h => s(c, h, h ? "+" + h : "0")).join("") + "<small>мм</small></div>", r += '<div class="choices trim">' + ["Слитные", "На болтах", "Спорт"].map((h, u) => s(l, u, h)).join("") + "</div>";else {
      let h = a ? ["Серийные", "Жабры", "Рельеф GT", "Аэроканал"] : ["Серийные", "Воздухозаборник", "Жабры", "Рельеф GT"];
      r += '<div class="choices">' + i.fields["fender" + o].map(u => s("fender" + o, u, h[u])).join("") + "</div>";
    }
    r += "</div>";
  }
  return r + "</div>";
}
function uo(n, t) {
  let e = t > 0 ? 1.35 : -1.355,
    i = t > 0 ? n.fenderF : n.fenderR,
    s = Math.abs(t - e),
    r = Math.exp(-((s / .532) ** 6)),
    o = _n(n, e),
    a = i === (e > 0 ? 2 : 3),
    c = i === (e > 0 ? 3 : 1);
  return [(.26 * o + (a ? .044 : c ? .028 : i ? .016 : 0)) * r, (.018 + o * .28 + (a ? .047 : i ? .024 : 0)) * r];
}
function Nf({
  body: n,
  c: t,
  s: e,
  a: i,
  sidePoint: s,
  B: r,
  archMat: o,
  seal: a,
  bolt: c,
  dark: l,
  paint: h
}) {
  let u = _n(t, i),
    f = i > 0,
    d = f ? t.formF : t.formR,
    g = (f ? t.fenderF : t.fenderR) === (f ? 2 : 3),
    A = .014 + .74 * u,
    p = (u > 0 ? .066 : .032) + u * .326 + (g ? .019 : 0),
    b = (x, C, M = 0) => {
      let D = ae((x - .119) / .762),
        F = Bt * D,
        S = Math.cos(F),
        y = Math.sin(F),
        R = ae(Math.min(x, 1 - x) / .145),
        T = .396 + p * C * (1 + (d === 2 ? .52 : 0) * Math.abs(S) ** 3),
        P = i + S * T,
        U = .396 + C * p * .795,
        G = .352 + Math.min(U * y, Math.max(.4, r(P) - .403)) - (1 - R) * .219 * +(x < .119 || x > .881),
        W = x < .119 ? Ht(.137, .352, x / .119) : x > .881 ? Ht(.352, .137, (x - .881) / .119) : G,
        ot = d === 0 ? Math.cos(Bt * .5 * C) ** 1.17 : d === 1 ? 1 - .87 * C ** 2.25 : 1 - .81 * C ** 1.95,
        Y = d === 2 ? .012 * Math.exp(-(((C - .3) / .19) ** 2)) : 0,
        j = M + .0035 + A * ot + Y;
      return s(e, W, P, j);
    },
    E = x => [x[2], x[1]];
  Pt(n, o, 96, 12, (x, C) => b(x, C), E), Pt(n, o, 96, 2, (x, C) => b(x, 1, Ht(0, -.013 - (d ? .19 * A : 0), C)), E), Pt(n, o, 96, 3, (x, C) => b(x, 0, -C * .014), E), Pt(n, l, 96, 2, (x, C) => b(x, 0, -.014 - C * (.245 + A)), E);
  for (let x of [0, 1]) Pt(n, o, 10, 1, (C, M) => b(x, C, -M * (.039 + A)), E);
  if (d && u > 0) {
    let x = C => Array.from({
      length: 51
    }, (M, D) => b(D / 50, C, .001));
    if (Wt(n, a, x(.996), .0033, !0), d === 1) for (let C = 0; C < 11; C++) {
      let M = .048 + .904 * C / 10,
        D = b(M, .809, .001),
        F = Kn(...b(M + .002, .81)).sub(Kn(...b(M - .002, .81))).cross(Kn(...b(M, .82)).sub(Kn(...b(M, .8)))).normalize();
      F.x * e < 0 && F.negate();
      for (let [S, y, R, T] of [[a, .013, .004, .001], [c, .0089, .006, .003], [l, .0039, .001, .0064]]) {
        let P = Kn(...D).addScaledVector(F, T);
        Yt(n, S, P.x, P.y, P.z, y, R, S === c ? 8 : 12, "y").quaternion.setFromUnitVectors(Kn(0, 1, 0), F);
      }
    } else {
      Wt(n, a, x(.174), .0025, !0);
      for (let C of [0, 1]) for (let M = 0; M < 3; M++) {
        let D = F => C ? 1 - F : F;
        Pt(n, a, 7, 3, (F, S) => b(D(.036 + M * .035 + S * .013), .3 + .545 * F, .0032), E);
      }
    }
  }
}
function Uf({
  body: n,
  c: t,
  s: e,
  a: i,
  sidePoint: s,
  topPoint: r,
  W: o,
  black: a,
  dark: c,
  bright: l,
  meshMat: h,
  panel: u,
  seal: f
}) {
  let d = i > 0,
    m = d ? t.fenderF : t.fenderR;
  if (!m) return;
  let g = d ? m === 1 : m === 2,
    A = d ? m === 2 : m === 3,
    p = d ? 1 : -1;
  if (A || g) {
    let b = d ? .895 : -.965;
    for (let E = 0; E < (A ? 4 : 3); E++) {
      let x = (C, M, D) => {
        let F = (A ? .66 : .63) - E * (A ? .052 : .07) - M * (A ? .032 : .044) + .039 * C,
          S = b + p * (Ht(-.075, .105, C) + M * .008 + E * .008);
        return s(e, F, S, D);
      };
      Pt(n, a, 20, 3, (C, M) => x(C, M, .011)), Pt(n, A ? c : l, 20, 4, (C, M) => x(C, M * .36, .013 + .015 * Math.sin(Bt * C) * Math.sin(Bt * M * .784))), Wt(n, A ? u : c, Array.from({
        length: 11
      }, (C, M) => x(M / 10, .99, .012)), .003, !0);
    }
    if (A) for (let E = 0; E < 4; E++) {
      let x = (C, M, D) => {
        let F = i + p * (-.308 + E * .093 + M * .064 + .042 * C);
        return r(e * (o(F) - .276 + C * .161), F, D);
      };
      Pt(n, f, 12, 4, (C, M) => x(C, M, .006)), Pt(n, c, 14, 4, (C, M) => x(C, M * .69, .006 + .019 * Math.sin(C * Bt) * Math.sin(M * 1.6)));
    }
  } else {
    let b = (E, x, C) => {
      let M = .282 + .379 * E,
        D = p * (.727 + .135 * E + .013 * Math.sin(Bt * E) + x * (.123 + .039 * Math.sin(Bt * E)));
      return s(e, M, D, C);
    };
    Pt(n, h, 22, 10, (E, x) => b(E, x, .009), E => [E[2], E[1]]), Pt(n, c, 28, 5, (E, x) => b(E, 1 - .326 * x, .015 + Math.sin(Bt * E) * .027 * x)), Pt(n, u, 28, 6, (E, x) => b(E, 1 + .63 * x, .012 + Math.sin(Bt * E) * .056 * (1 - x)), E => [E[2], E[1]]), Wt(n, f, Array.from({
      length: 15
    }, (E, x) => b(x / 14, 0, .01)), .006, !0);
    for (let E = 0; E < 3; E++) Wt(n, c, Array.from({
      length: 10
    }, (x, C) => b(.19 + E * .274, C / 10, .013)), .005, !0);
  }
}
var nx = [[1.291, -1.813, -.831, .02, .91, .665, 1, 1, .585, .813, .81], [1.415, -1.744, -.947, .146, .947, .694, 1.035, .989, .724, .84, .868], [1.554, -1.997, -1.377, .241, 1.06, .705, .931, .946, .721, .837, .846], [1.814, -2.059, -1.413, .311, 1.306, .705, .833, .858, .749, .878, .884], [1.477, -1.583, -1.158, .215, .748, .746, .997, .904, .804, .872, .849], [1.466, -2.121, -1.804, .221, 1.044, .722, 1.072, .974, .741, .854, .894], [1.879, -2.174, -1.964, .543, .904, .802, 1.041, 1.047, .973, 1.002, .978], [1.617, -.783, -.612, .298, .93, .758, 1.139, 1.059, .909, .94, .892], [1.305, -1.788, -.76, -.065, .592, .687, 1.061, 1.064, .812, .874, .882], [1.222, -1.981, -.754, .194, 1.21, .69, 1.002, 1.022, .542, .756, .866], [1.177, -1.704, -.644, .211, 1.297, .641, 1.018, 1.059, .536, .761, .848], [1.354, -1.087, -.639, .035, .782, .648, .923, .92, .717, .79, .799]],
  ix = [["Хищник", "Спорткупе", "S", "#ffca05", [314, 88, 91, 89], 3, 1, 1, 1, 2, 1], ["Бриз", "Спортседан", "A", "#2284f4", [282, 80, 83, 81], 2, 0, 1, 1, 1, 0], ["Пчёлка", "Ралли-хэтч", "B", "#f64131", [234, 68, 71, 69], 1, 0, 1, 1, 1, 4], ["Капля", "Малолитражка", "D", "#91e6ce", [154, 48, 51, 49], 0, 0, 0, 0, 0, 6], ["Вектор", "Седан 80-х", "C", "#d2ba92", [170, 52, 55, 53], 0, 0, 0, 0, 0, 6], ["Север", "Универсал", "B", "#486779", [218, 64, 67, 65], 0, 0, 0, 0, 1, 2], ["Тайга", "Внедорожник", "C", "#6c7956", [186, 56, 59, 57], 0, 0, 0, 0, 0, 4], ["Бизон", "Пикап", "B", "#cb5528", [202, 60, 63, 61], 0, 0, 0, 0, 0, 4], ["Гром", "Маслкар", "A", "#902230", [298, 84, 87, 85], 1, 2, 0, 1, 1, 0], ["Призма", "Ретрокупе", "A", "#b989f2", [266, 76, 79, 77], 2, 0, 1, 1, 2, 5], ["Фантом", "Суперкар", "S+", "#ff5212", [330, 92, 95, 93], 4, 3, 3, 3, 3, 1], ["Искра", "Родстер", "A", "#17896c", [250, 72, 75, 73], 0, 0, 0, 0, 1, 3]],
  ie = ix.map(([n, t, e, i, s, r, o, a, c, l, h], u) => {
    let [f, d, m, g, A, p, b, E, x, C, M] = nx[u];
    return {
      id: u,
      name: n,
      type: t,
      rank: e,
      color: collection[u]?.paint ?? i,
      base: s,
      wing: collection[u]?.wing ?? r,
      hood: o,
      front: a,
      rear: c,
      skirt: l,
      wheel: h,
      height: f,
      rearGlass: d,
      rb: m,
      rf: g,
      wind: A,
      rw: p,
      length: b,
      width: E,
      nose: x,
      belt: C,
      tail: M,
      upright: [4, 6, 7, 8].includes(u),
      utility: u === 6 || u === 7,
      long: [2, 3, 5, 6].includes(u),
      four: [1, 4, 5, 6].includes(u),
      open: u === 11,
      family: u < 3 ? 1 : u <= 5 ? 0 : u <= 7 ? 2 : 1
    };
  });
function kf(n, t, e, i) {
  let s = ie[n];
  if (!n) return [i(e, t, 2), i(e, t, 1), i(e, t, 3)];
  let r = Math.min(1, Math.max(0, (t - .76) / 1.545)),
    o = Math.min(1, Math.max(0, (-t - .82) / 1.437)),
    a = Math.max(0, (Math.abs(t) - 1.854) / .451),
    c = Math.exp(-(((Math.abs(t) - 1.35) / .48) ** 4)),
    l = s.upright,
    h = [4, 6, 7].includes(n),
    u = [8, 9, 10, 11].includes(n),
    f = l ? r * r * r : Math.pow(r, n === 3 ? 2.45 : 1.55),
    d = s.belt + (s.nose - s.belt) * f + (s.tail - s.belt) * o ** 4,
    m = (h ? .968 : u ? .926 : .946) + c * (h ? .025 : u ? .079 : .042) - a ** (l ? 3 : 2) * (l ? .04 : n === 3 ? .147 : .11),
    g = d + c * (h ? .002 : n === 11 ? .084 : .034) + (u ? .048 : .027) * Math.sin(Math.PI * r) + o * (u ? .08 : .047) * (1 - o);
  return [m, d, g];
}
var fo = re(16751655);
function dr(n, t, e, i, s, r, o) {
  let a = $e(n, t, e, i, s, r, o, 44);
  return a.rotation.y = 0, a;
}
function zf({
  body: n,
  s: t,
  d: e,
  shine: i,
  silver: s,
  dark: r,
  seam: o,
  black: a,
  panel: c,
  paint: l,
  topPoint: h,
  meshMat: u,
  lamp: f
}) {
  let d = e.id,
    m = (p, b, E, x = 2.321) => {
      Yt(n, o, p * t, b, x, E + .016, .069, 40, "z"), dr(n, s, p * t, b, x + .035, E, .006), Yt(n, r, p * t, b, x + .038, E * .946, .009, 36, "z"), dr(n, i, p * t, b, x + .047, E * .746, .008), Yt(n, s, p * t, b, x + .046, E * .49, .009, 32, "z"), Yt(n, i, p * t, b, x + .052, E * .252, .01, 24, "z");
    },
    g = (p, b, E, x, C = !1, M = s) => {
      _(n, o, 0, b, 2.303, p, E, .064, .023);
      for (let D = 0; D < x; D++) {
        let F = (D + .5) / x;
        C ? _(n, M, (F - .5) * (p - .039), b, 2.341, .008, E - .02, .012, .002) : _(n, M, 0, b + (F - .5) * (E - .02), 2.34, p - .021, .006, .008, .002);
      }
    },
    A = (p, b, E, x, C) => {
      let M = de(n);
      if (M.position.set(t * p, b, 2.314), M.rotation.y = t * .113, _(M, o, 0, 0, 0, E, x, .092, Math.min(.032, x * .32)), _(M, s, 0, 0, .048, E - .018, x - .018, .015, .006), _(M, r, 0, 0, .064, E - .033, x - .035, .018, .006), C === 1) {
        _(M, i, -t * .029, 0, .078, E - .103, x - .043, .012, .005);
        for (let D = 0; D < 11; D++) _(M, s, -t * .028 + (D - 5) * (E - .099) / 11, 0, .086, .004, x - .043, .007);
      } else if (C === 2) {
        for (let D = 0; D < 3; D++) {
          let F = (D - 1) * E * .228;
          Yt(M, i, F, 0, .084, x * .163, .021, 16, "z"), dr(M, s, F, 0, .096, x * .193, .003);
        }
        Wt(M, i, [[-E * .405, x * .25, .083], [E * .405, x * .25, .083]], .007);
      }
      _(M, fo, t * (E / 2 - .039), -.002, .079, .04, x * .58, .011, .004);
    };
  if ((d === 1 || d === 5) && (t > 0 && g(.921, .596, .164, d === 1 ? 27 : 6, d === 1, r), A(.643, .625, .36, .15, 2), d === 5 && _(n, s, t * .472, .587, 2.34, .011, .15, .02), Wt(n, i, [[t * .466, .655, 2.398], [t * .818, .658, 2.379], [t * .856, .648, 2.292]], .006, !0)), d === 2 || d === 3 || d === 11) {
    let p = d === 3 ? .135 : d === 11 ? .108 : .094;
    m(d === 2 ? .682 : .641, e.nose - .082, p), t > 0 && g(d === 3 ? .611 : d === 11 ? .477 : .821, e.nose - .1, .087, 3, !1, d === 11 ? s : r), d === 2 && (m(.245, .39, .083, 2.37), _(n, r, t * .26, .291, 2.359, .117, .037, .053)), d === 11 && _(n, s, t * .657, .386, 2.344, .484, .038, .053, .015);
  }
  if (d === 4 && (t > 0 && g(.873, .676, .172, 8), A(.663, .676, .414, .183, 1), _(n, r, 0, .469, 2.333, 1.82, .095, .134, .027), _(n, s, 0, .499, 2.401, 1.811, .018, .021, .005)), d === 6 && (t > 0 && g(1.002, .735, .337, 15, !0, r), m(.695, .741, .125), _(n, fo, .733 * t, .555, 2.338, .175, .038, .029), _(n, r, 0, .302, 2.38, 1.897, .165, .173, .035), Wt(n, r, [[t * .477, .375, 2.454], [t * .478, .617, 2.441], [t * .354, .683, 2.437], [0, .683, 2.437]], .024, !0), _(n, s, t * .562, .31, 2.477, .178, .083, .045, .016)), d === 7 && (t > 0 && g(1.077, .672, .371, 6, !1, s), A(.723, .721, .328, .193, 2), _(n, r, 0, .261, 2.35, 1.889, .166, .171, .037), _(n, s, t * .624, .264, 2.438, .302, .065, .019, .009), _(n, i, t * .737, .551, 2.353, .265, .022, .035, .01)), d === 8) {
    t > 0 && g(1.791, .652, .269, 9, !1, r);
    for (let p of [.544, .765]) m(p, .658, .092, 2.354);
    _(n, s, 0, .494, 2.343, 1.784, .029, .052, .014), _(n, fo, t * .728, .322, 2.362, .144, .045, .022, .009);
  }
  if (d === 9) {
    let p = h(.613, 1.952);
    _(n, r, t * .613, p[1] + .05, 1.961, .374, .149, .315, .019).rotation.x = .132, _(n, c("fWing"), t * .613, p[1] + .138, 1.987, .38, .037, .339, .012).rotation.x = -.19, _(n, s, t * .613, p[1] + .064, 2.142, .326, .128, .024, .01), _(n, i, t * .613, p[1] + .064, 2.159, .294, .1, .018, .007);
    for (let b = -4; b <= 4; b++) _(n, s, t * .613 + b * .031, p[1] + .064, 2.171, .003, .1, .005);
    _(n, fo, t * .64, .469, 2.343, .25, .034, .044, .008);
  }
  if (d === 10) {
    let p = (b, E, x) => {
      let C = t * (.47 + b * .363 + .031 * E),
        M = 2.279 - b * .168 - E * (.129 + .156 * b);
      return h(C, M, x);
    };
    Pt(n, o, 28, 13, (b, E) => p(b, E, .014));
    for (let b = 0; b < 3; b++) {
      let E = Array.from({
        length: 18
      }, (x, C) => p(.092 + C / 21, .139 + b * .284, .029));
      Wt(n, i, E, .009, !0);
    }
    Wt(n, i, [p(.08, .02, .026), p(.08, .792, .027)], .008, !0);
  }
}
function Of({
  body: n,
  s: t,
  d: e,
  tail: i,
  red: s,
  shine: r,
  seam: o,
  dark: a,
  silver: c
}) {
  let l = e.id,
    h = e.tail - .133;
  if (l === 8 || l === 11 || l === 2) for (let u = 0; u < 2; u++) {
    let f = t * (.724 - .188 * u);
    Yt(n, o, f, h, -2.262, .093, .074, 32, "z"), dr(n, c, f, h, -2.299, .084, .004), Yt(n, i, f, h, -2.305, .078, .014, 32, "z"), dr(n, s, f, h, -2.313, .057, .009), Yt(n, u ? r : s, f, h, -2.314, .022, .008, 20, "z");
  } else if (l === 6 || l === 7 || l === 3 || l === 5) {
    let u = t * (l === 3 ? .703 : .761);
    _(n, o, u, h - .036, -2.271, .172, .31, .069, .023), _(n, i, u, h - .036, -2.31, .148, .284, .029, .011);
    for (let f = 0; f < 4; f++) _(n, f === 1 ? r : s, u, h + .065 - .064 * f, -2.331, .13, f === 1 ? .018 : .034, .015, .006);
    l === 5 && Wt(n, s, [[u, h + .021, -2.331], [t * .586, h + .028, -2.286], [t * .381, h + .018, -2.292]], .014, !0);
  } else {
    let u = l === 4 ? .518 : .824;
    if (_(n, a, t * (.83 - u / 2), h, -2.273, u, .152, .056, .017), _(n, i, t * (.83 - u / 2), h, -2.305, u - .028, .112, .017, .007), l === 9 || l === 4) for (let f = 0; f < 7; f++) _(n, f === 0 ? fo : s, t * (.78 - f * u / 7), h, -2.323, u * .11, .076, .013, .004);else {
      _(n, s, t * .416, h + .027, -2.322, .805, .021, .014);
      for (let f = 0; f < 3; f++) _(n, s, t * (.719 - .116 * f), h - .015, -2.323, .083, .018, .011).rotation.z = t * .518;
    }
  }
}
function Gf({
  body: n,
  d: t,
  silver: e,
  dark: i,
  seam: s,
  black: r,
  panel: o,
  paint: a,
  topPoint: c,
  meshMat: l,
  shine: h,
  sidePoint: u,
  c: f,
  glass: d,
  roof: m
}) {
  let g = t.id;
  if (g === 3) for (let A of [-1, 1]) _(n, i, A * .606, t.height - .07, -.53, .042, .032, 1.37, .014);
  if (g === 4 || g === 5 || g === 6 || g === 7) for (let A of [-1, 1]) {
    for (let [p, b] of [[-2.139, -1.89], [-.845, .843], [1.876, 2.104]]) {
      let E = Array.from({
        length: 22
      }, (x, C) => u(A, .522, Ht(p, b, C / 21), .011));
      Wt(n, i, E, g === 4 ? .022 : .032, !0), (g === 4 || g === 5) && Wt(n, e, E.map(([x, C, M]) => [x + A * .021, C + .004, M]), .005, !0);
    }
    t.utility && (_(n, i, A * 1.019, .19, 0, .175, .069, 1.946, .021), _(n, e, A * 1.086, .199, 0, .045, .04, 1.932, .018));
  }
  if (g === 5 || g === 6) {
    for (let A of [-1, 1]) {
      let p = t.height;
      Wt(n, g === 6 ? i : e, [[A * .596, p - .066, t.rb + .101], [A * .596, p + .028, t.rb + .334], [A * .596, p + .028, t.rf - .337], [A * .596, p - .059, t.rf - .119]], .023, !0);
    }
    if (g === 6) {
      for (let A = 0; A < 6; A++) _(n, i, 0, t.height + .063, -1.62 + A * .323, 1.342, .044, .068, .011);
      for (let A of [-1, 1]) _(n, i, A * .651, t.height + .099, -.819, .044, .057, 1.789, .014);
      for (let A = -2; A <= 2; A++) _(n, i, A * .178, t.height + .135, .114, .163, .105, .127, .013), _(n, h, A * .178, t.height + .135, .18, .129, .072, .012);
      Yt(n, s, 0, .963, -2.396, .336, .261, 52, "z"), dr(n, i, 0, .963, -2.516, .264, .063), Yt(n, i, 0, .963, -2.536, .206, .063, 48, "z");
      for (let A = 0; A < 6; A++) {
        let p = A * Math.PI / 3;
        _(n, e, Math.sin(p) * .112, .963 + Math.cos(p) * .112, -2.578, .039, .159, .024, .007).rotation.z = -p;
      }
      Yt(n, s, 0, .963, -2.594, .064, .038, 24, "z");
    }
  }
  if (t.utility) {
    _(n, s, 0, .14, 0, 1.435, .133, 4.118, .051);
    for (let A of [-1.355, 1.35]) Yt(n, s, 0, .328, A, .065, 1.741, 20, "x");
  }
  if (g === 7) {
    _(n, s, 0, 1.001, -1.492, 1.693, .053, 1.319, .018);
    for (let A = -7; A <= 7; A++) _(n, i, A * .105, 1.034, -1.513, .045, .024, 1.232, .008);
    for (let A of [-1, 1]) _(n, o("rWing"), A * .869, 1.002, -1.505, .179, .319, 1.447, .023), _(n, i, A * .869, 1.161, -1.505, .177, .024, 1.454, .008), Wt(n, i, [[A * .731, 1.097, -1.275], [A * .727, 1.453, -.963], [A * .62, 1.508, -.902], [0, 1.508, -.902]], .034, !0);
    _(n, o("trunk"), 0, .991, -2.172, 1.769, .322, .126, .024), _(n, i, 0, 1.147, -2.179, 1.777, .036, .137, .015), _(n, s, 0, 1.056, -2.243, .321, .063, .029, .012);
  }
  if (g === 9 || g === 10) for (let A = 0; A < 6; A++) {
    let p = -1.636 + A * .131,
      b = t.height - .047 - (.996 - A * .131) * .283;
    _(n, g === 9 ? i : o("trunk"), 0, b, p, 1.185, .047, .114, .011).rotation.x = -.245;
  }
  if (g === 11) {
    _(n, s, 0, .875, -.155, 1.511, .086, 1.29, .04);
    for (let A of [-1, 1]) {
      let p = Array.from({
        length: 23
      }, (b, E) => [A * .369 + .186 * Math.cos(E * Bt / 22), 1.045 + .221 * Math.sin(E * Bt / 22), -.531]);
      Wt(n, e, [[p[0][0], .84, -.531], ...p, [p[22][0], .84, -.531]], .024, !0), _(n, o("roof"), A * .375, .918, -.861, .436, .2, .669, .099), Wt(n, i, [[A * .804, .864, -.996], [A * .837, .838, -.534], [A * .822, .818, .53]], .025, !0);
    }
    Wt(n, e, [[-.6, .896, -1.419], [0, .922, -1.445], [.6, .896, -1.419]], .019, !0);
  }
}
var Hf = Re(2048, 128, (n, t, e) => {
    n.fillStyle = "#222328", n.fillRect(0, 0, t, e), n.strokeStyle = "#35383b", n.lineWidth = 2;
    for (let i = 0; i < 164; i++) n.beginPath(), n.moveTo(i * 12.5, 118), n.lineTo(i * 12.5 + 5, 95), n.stroke();
    n.font = "900 41px Arial", n.fillStyle = "#7b7c82", n.textAlign = "center", n.fillText("A P E X   S P O R T", 339, 87), n.fillText("R S   •   2 0", 1363, 87), n.fillStyle = "#45464a", n.fillRect(650, 48, 314, 26), n.fillRect(1571, 48, 307, 26), n.font = "700 21px Arial", n.fillStyle = "#1b1b1e", n.fillText("XL    \xB7    295 / 30 ZR 20", 807, 69), n.fillText("RADIAL   \xB7   TUBELESS", 1724, 69);
    for (let i = 0; i < 5; i++) n.fillStyle = "#8c8d94", n.fillRect(528 + i * 15, 52, 10, 31), n.fillRect(1180 + i * 15, 52, 10, 31);
  }),
  Wf = Re(2048, 256, (n, t, e) => {
    n.fillStyle = "#292a2d", n.fillRect(0, 0, t, e);
    for (let i = 0; i < 64; i++) for (let s of [1, -1]) n.strokeStyle = "#101115", n.lineWidth = 5, n.beginPath(), n.moveTo(i * 32, 128 + s * 24), n.lineTo(i * 32 + 11, 128 + s * 62), n.lineTo(i * 32 + 21, 128 + s * 90), n.lineTo(i * 32 + 26, 128 + s * 129), n.stroke(), n.strokeStyle = "#34353a", n.lineWidth = 1, n.stroke();
    for (let i of [54, 98, 158, 202]) n.fillStyle = "#0c0d0e", n.fillRect(0, i - 5, t, 10), n.fillStyle = "#3c3d41", n.fillRect(0, i - 6, t, 2);
  });
function Qf(n, t, e, i, s = !1) {
  let o = Kt([14014942, 6777198, 12040899, 12223312, 3158328, 15461616, 9474965][t.wheel], .238, .86),
    a = Kt(12107205, .185, .91),
    c = Kt(1447706, .57, .07),
    l = Kt(2105638, .274, .83),
    h = re(592140),
    u = Kt(15000806, .648, .069, {
      map: Hf,
      bumpMap: Hf,
      bumpScale: .0018
    }),
    f = Kt(12303807, .648, .094, {
      map: Wf,
      bumpMap: Wf,
      bumpScale: .0037
    }),
    d = Kt(7435387, .46, .754),
    m = Kt(1513241, .566, .339),
    g = Kt([14887437, 16234770, 2460664, 3224636][t.caliper || 0], .272, .365),
    A;
  for (let p of e) for (let b of [-1, 1]) {
    let E = de(n),
      x = _n(t, p),
      C = uo(t, p)[0] - .26 * x;
    E.scale.x = 1 + x * 1.52, E.scale.y = E.scale.z = s ? 1.072 : 1, E.position.set(b * (.858 + C + x * .754), .361 * E.scale.y, p), E.rotation.y = b < 0 ? Bt : 0;
    let M;
    if (A) M = A.clone(), E.add(M);else {
      M = de(E), A = M;
      let F = [[-.135, .268], [-.143, .314], [-.14, .337], [-.12, .355], [-.101, .361], [.101, .361], [.121, .357], [.135, .343], [.14, .313], [.131, .274]];
      Pt(M, f, 92, F.length - 1, (P, U, G, W) => [F[W][0], Math.sin(P * Bt * 2) * F[W][1], Math.cos(P * Bt * 2) * F[W][1]], (P, U) => [U, .5 + P[0] / .285]), Pt(M, u, 96, 7, (P, U) => [.137 + .007 * Math.sin(U * Bt), Math.sin(P * Bt * 2) * (.272 + .066 * U), Math.cos(P * Bt * 2) * (.272 + .066 * U)]);
      for (let P of [.278, .289, .332, .338]) $e(M, c, .138, 0, 0, P, .0018, 72);
      Yt(M, l, -.035, 0, 0, .276, .135, 64);
      for (let [P, U, G, W] of [[.118, .268, .012, o], [.132, .272, .0039, a], [.131, .264, .0041, o], [.091, .258, .011, l], [.054, .253, .006, l]]) $e(M, W, P, 0, 0, U, G, 72);
      let S = (P, U, G) => [U, Math.sin(G) * P, Math.cos(G) * P];
      Pt(M, l, 64, 3, (P, U) => S(.248 + U * .019, .022 + U * .106, P * Bt * 2)), Yt(M, d, .056, 0, 0, .224, .017, 64), Yt(M, l, .069, 0, 0, .107, .041, 40);
      for (let P of [.125, .152, .181, .208, .218]) $e(M, d, .065, 0, 0, P, .00144, 60);
      $e(M, a, .067, 0, 0, .219, .00182, 64);
      for (let P = 0; P < 19; P++) for (let U = 0; U < 3; U++) {
        let G = P * 2 * Bt / 19 + U * .069;
        Yt(M, m, ...S(.154 + U * .023, .067, G), .0049, .002, 7);
      }
      for (let P = 0; P < 10; P++) Yt(M, a, ...S(.091, .091, P * Bt / 5), .0045, .005, 6);
      let y = t.wheel,
        R = [5, 5, 7, 9, 6, 12, 0][y];
      if (y === 6) {
        Yt(M, o, .109, 0, 0, .256, .024, 64, "x", .223), Yt(M, o, .135, 0, 0, .133, .035, 56, "x", .186), Yt(M, a, .147, 0, 0, .103, .025, 52);
        for (let P = 0; P < 16; P++) {
          let U = P * Bt / 8;
          Yt(M, m, ...S(.201, .124, U), .027, .007, 14), $e(M, a, ...S(.201, .126, U), .027, .0026, 18);
        }
      }
      let T = [[0, -.8], [.13, -1], [.73, -.92], [.97, -.78], [1, -.58], [1, .58], [.97, .78], [.73, .92], [.13, 1], [0, .8], [0, -.8]];
      for (let P = 0; P < R; P++) {
        let U = de(M);
        U.rotation.x = P * 2 * Bt / R;
        for (let G of [1, 2, 3].includes(y) ? [-1, 1] : [0]) {
          let ot = function (Y, j) {
              let [Z, tt] = T[j],
                yt = .042 + Y * .229,
                ut = y === 2 ? .073 : y === 3 ? .036 : .053,
                dt = tt * W * (.83 + .5 * (1 - Y) ** 3 + .4 * Y ** 6) + G * (.008 + ut * (.5 * Y + .5 * Y * Y)) + (y === 4 ? .054 : y === 5 ? -.033 : .009) * Y ** 1.7;
              return [.081 + .025 * Math.sin(Y * Bt * .844) + .005 * Y + .036 * Z + .014 * (1 - Y) ** 3, yt, dt];
            },
            W = [.041, .016, .0115, .009, .031, .013][y];
          Pt(U, o, 10, T.length - 1, (Y, j, Z, tt) => ot(Y, tt)), (y === 1 || y === 0 || y === 4) && Pt(U, a, 13, 1, (Y, j) => {
            let Z = ot(.14 + Y * .84, 4);
            return Z[0] += .001, Z[2] += j * .0027, Z;
          });
        }
      }
      Yt(M, o, .108, 0, 0, .072, .054, 48, "x", .076), Yt(M, l, y === 6 ? .16 : .139, 0, 0, .034, .013, 36), $e(M, a, .146, 0, 0, .031, .002, 36);
      for (let P = 0; P < 5; P++) {
        let U = P * Bt * .4;
        Yt(M, h, ...S(.052, .137, U), .0118, .006, 16), Yt(M, a, ...S(.052, .142, U), .0079, .009, 6), Yt(M, l, ...S(.052, .147, U), .0043, .001, 8);
      }
      for (let P = 0; P < 3; P++) _(M, a, .147, 0, (P - 1) * .008, .002, .023, .004).rotation.x = .32;
      In(M);
    }
    let D = de(E);
    _(D, g, .079, .014, .186, .061, .186, .069, .021), _(D, g, .096, .014, .174, .03, .146, .075, .014);
    for (let F = 0; F < 3; F++) _(D, a, .111, .008 + (F - 1) * .014, .182, .005, .006, .034).rotation.x = .38;
    In(D), i.push({
      frame: E,
      spin: M,
      s: b,
      a: p
    });
  }
}
var Yf = Re(128, 128, (n, t, e) => {
  n.fillStyle = "#15171a", n.fillRect(0, 0, t, e);
  for (let i = 0; i < 8; i++) for (let s = 0; s < 8; s++) {
    let r = (s + i) % 4 < 2;
    n.save(), n.translate(i * 16 + 8, s * 16 + 8), r && n.rotate(Bt / 2);
    let o = n.createLinearGradient(-8, 0, 8, 0);
    o.addColorStop(0, "#1b1d21"), o.addColorStop(.4, r ? "#4d5156" : "#2e3135"), o.addColorStop(1, "#101114"), n.fillStyle = o, n.fillRect(-8, -8, 16, 16), n.fillStyle = "#0003";
    for (let a = -8; a < 8; a += 3) n.fillRect(a, -8, 1, 16);
    n.restore();
  }
}, 10.8);
Yf.rotation = .7;
var sx = Re(120, 70, n => {
    n.fillStyle = "#08090c", n.fillRect(0, 0, 120, 70), n.strokeStyle = "#646770", n.lineWidth = 3.5;
    for (let t = -1; t < 5; t++) for (let e = -1; e < 2; e++) {
      n.beginPath();
      for (let i = 0; i <= 6; i++) {
        let s = i * Bt / 3;
        n.lineTo(t * 30 + 20 * Math.cos(s), 35 * (e * 2 + t % 2) + 20 * Math.sin(s));
      }
      n.stroke();
    }
  }, 11),
  rx = Re(512, 120, n => {
    n.fillStyle = "#101115", n.fillRect(0, 0, 512, 120), n.fillStyle = "#f9f9f8", n.font = "italic 900 79px Arial", n.textAlign = "center", n.fillText("MCR • 01", 256, 88), n.fillStyle = "#eed136", n.fillRect(0, 0, 22, 120);
  }),
  Vf = Re(128, 128, n => {
    let t = n.createRadialGradient(64, 64, 0, 64, 64, 64);
    t.addColorStop(0, "#fff"), t.addColorStop(.13, "#fff8"), t.addColorStop(.33, "#fff3"), t.addColorStop(1, "#fff0"), n.fillStyle = t, n.fillRect(0, 0, 128, 128);
  }),
  pr = [-1.355, 1.35],
  zn = [-1, 1];
function po(n, t, e = 0, i = !1, race = false) {
  if (collection[e]) return buildModel(n, wl(t,e), e, race)
  t = wl(t, e);
  let s = de(n),
    r = de(s),
    o = [],
    a = ie[e],
    c = a.long,
    l = a.four,
    h = new mi({
      color: t.color,
      roughness: .255,
      metalness: .47,
      clearcoat: .89,
      clearcoatRoughness: .097,
      side: Ge
    });
  t.finish === 1 && Object.assign(h, {
    roughness: .72,
    clearcoat: .06,
    metalness: .16
  }), t.finish === 2 && Object.assign(h, {
    roughness: .133,
    clearcoat: .5,
    metalness: .883
  }), t.finish === 3 && Object.assign(h, {
    roughness: .4,
    clearcoat: .35,
    metalness: .665
  });
  let u = new mi({
      color: 726047,
      roughness: .118,
      metalness: .47,
      clearcoat: .74,
      clearcoatRoughness: .094,
      side: Ge,
      transparent: !0,
      opacity: .681,
      depthWrite: !1,
      forceSinglePass: !0
    }),
    f = new mi({
      color: 12502478,
      roughness: .394,
      metalness: .41,
      map: Yf,
      side: Ge,
      clearcoat: .76,
      clearcoatRoughness: .166
    }),
    d = Kt(1184793, .36, .48),
    m = Kt(592654, .48, .12),
    g = re(395016),
    A = Kt(13686239, .22, .93),
    p = re(16717348),
    b = Kt(7340810, .19, .52),
    E = re(t.light === 1 ? 16768641 : t.light === 2 ? 6942207 : t.light === 3 ? 14263807 : 15727615),
    x = Kt(12895686, .4, .32, {
      map: sx
    }),
    C = Kt(t.vinyl === 2 ? 16382714 : 1316121, .3, .28),
    M = (L, nt = h) => t.cf[L] ? f : nt,
    D = M("skirt", t.skirt === 1 ? h : d),
    F = M("hood"),
    S = 2.305,
    y = -2.257,
    R = [[-2.257, .81, .886, .815], [-2.21, .895, .932, .87], [-2.12, .907, .967, .897], [-1.88, .89, .993, .9], [-1.35, .873, 1.008, .894], [-1, .851, .983, .857], [-.5, .836, .949, .832], [.24, .821, .941, .818], [.87, .804, .972, .804], [1.28, .772, .996, .82], [1.53, .735, 1, .8], [1.82, .691, .98, .745], [2.075, .65, .947, .684], [2.225, .613, .888, .614], [2.305, .585, .813, .568]],
    T = L => kf(e, L, R, Rf),
    P = L => T(L)[0] + uo(t, L)[0],
    U = L => T(L)[1],
    G = L => T(L)[2] + uo(t, L)[1];
  function W(L, nt) {
    let z = Math.abs(L) / P(nt),
      J = z * z;
    return U(nt) * (1 - J) + G(nt) * J + (a.upright ? .46 : 1) * (.016 * Math.sin(z * z * Bt) + .028 * Math.exp(-(((z - .78) / .123) ** 2)) - .009 * Math.exp(-(((z - .59) / .055) ** 2))) - .05 * Math.pow(z, 13);
  }
  let ot = (L, nt, z = 0) => [L, W(L, nt) + z, nt];
  function Y(L, nt) {
    let J = new Ui(nt.map(([$, ht]) => Kn(0, $, ht))).getPoints(85).map($ => K(L, $.y, $.z, .0045));
    Wt(r, m, J, .00287, !0);
  }
  let j = L => .535 + .105 * (2.25 - L) / 1.55,
    Z = [y, -2.246, -2.227, -2.202, -2.17, -2.12, -2.05, -1.98, -1.9, -1.81];
  for (let L of pr) {
    Z.push(L - .406, L - .404);
    for (let nt = 0; nt <= 36; nt++) Z.push(L - .401 * Math.cos(nt * Bt / 36));
    Z.push(L + .404, L + .406);
    for (let nt = 1; nt <= 24; nt++) {
      let z = Ht(L + .406, L < 0 ? pr[1] - .406 : S, nt / 24);
      (nt < 24 || L > 0) && Z.push(z);
    }
  }
  let tt = .762,
    yt = -.716,
    ut = e === 7 ? -.868 : Math.min(-1, a.rearGlass + .038),
    dt = [y, -2.208, ut, yt, tt, 2.222, S];
  for (let L of dt) Z.some(nt => Math.abs(nt - L) < 1e-5) || Z.push(L);
  Z.sort((L, nt) => L - nt);
  function Mt(L) {
    let nt = Math.min(...pr.map(z => Math.abs(z - L)));
    return nt <= .4011 ? .355 + Math.sqrt(Math.max(0, .401 ** 2 - nt * nt)) : nt < .405 ? .28 : .137;
  }
  function K(L, nt, z, J = 0) {
    let $ = ae((G(z) - .05 - nt) / (G(z) - .185)),
      ht = Math.exp(-((Math.abs(z) / .89) ** 6)),
      w = (J.upright ? .41 : 1) * (-.038 * $ + .016 * Math.sin($ * Bt * 1.65) - ht * .063 * Math.pow(Math.sin(Math.PI * $), 2) + .009 * Math.exp(-((($ - .201) / .052) ** 2)) + .023 * $ ** 9);
    return [L * (P(z) + w + J), nt, z];
  }
  for (let L of zn) {
    let nt = z => z < yt ? .686 : j(ae(z, .72, 2.222));
    for (let z = 0; z < dt.length - 1; z++) {
      let J = dt[z],
        $ = dt[z + 1],
        ht = Z.filter(B => B >= J - 1e-6 && B <= $ + 1e-6),
        w = M(z === 0 ? "rear" : z === 5 ? "front" : z === 3 ? "door" : z === 4 ? "fWing" : "rWing"),
        v = z === 1 ? M("trunk") : z === 4 ? F : z === 5 || z === 0 ? w : m;
      for (let B = 0; B < 2; B++) Pt(r, B ? w : v, B ? 30 : 26, ht.length - 1, (k, V, O, at) => {
        let rt = ht[at],
          ft = L * (B ? Ht(nt(rt), P(rt), k) : nt(rt) * k);
        return ot(ft, rt);
      }, k => [k[0], k[2]]);
      Pt(r, w, 29, ht.length - 1, (B, k, V, O) => {
        let at = ht[O];
        return K(L, Ht(W(P(at), at), Mt(at), B), at);
      }, B => [B[2], B[1]]);
    }
    Pt(r, m, 1, Z.length - 1, (z, J, $, ht) => {
      let w = Z[ht];
      return K(L, Mt(w), w, -.24 * z);
    });
    for (let z of pr) Nf({
      body: r,
      c: t,
      s: L,
      a: z,
      sidePoint: K,
      B: G,
      archMat: M(z > 0 ? "frontArch" : "rearArch"),
      seal: m,
      bolt: A,
      dark: g,
      paint: h
    }), Uf({
      body: r,
      c: t,
      s: L,
      a: z,
      sidePoint: K,
      topPoint: ot,
      W: P,
      black: g,
      dark: d,
      bright: A,
      meshMat: x,
      panel: M(z > 0 ? "fWing" : "rWing"),
      seal: m
    });
    Wt(r, m, Array.from({
      length: 20
    }, (z, J) => ot(L * .686, Ht(ut, -2.208, J / 19), .002)), .003, !0), Wt(r, m, Array.from({
      length: 27
    }, (z, J) => {
      let $ = Ht(.72, 2.222, J / 26);
      return ot(L * nt($), $, .003);
    }), .0035, !0), Y(L, [[.746, tt], [.63, tt], [.29, tt], [.209, .749], [.193, .694], [.193, -.628], [.205, -.69], [.267, yt], [.49, yt], [.794, yt]]), a.four && Y(L, [[.741, -.095], [.41, -.09], [.202, -.113]]);
    for (let z of a.four ? [-.55, .026] : [-.453]) {
      let [J, $] = K(L, .682, z, .008);
      _(r, d, J, $, z, .026, .032, .171, .013), _(r, M("door"), J + L * .004, $ + .006, z, .029, .019, .154, .009);
    }
    if (t.skirt) {
      let z = t.skirt;
      Pt(r, D, 32, 5, (J, $, ht, w) => {
        let v = Ht(-.962, .956, J),
          B = P(v) + .69 * _n(t, v) * Math.abs(J * 2 - 1) ** 6,
          k = Math.pow(Math.abs(J * 2 - 1), 5);
        return [L * [B - .043, B + .012, B + .036, B + .055 + (z === 3 ? .045 : 0), B + .047, B - .1][w], [.177, .159, .144, .118, .092, .096][w] + k * (w < 3 ? z === 3 ? .14 : .05 : .009), v];
      }, J => [J[2], J[1]]);
      for (let J of [-.962, .956]) {
        let $ = P(J) + .69 * _n(t, J);
        Qi(r, D, [[L * ($ - .06), .231, J], [L * ($ + .013), .212, J], [L * ($ + .042), .193, J], [L * ($ + .055 + (z === 3 ? .045 : 0)), .126, J], [L * ($ + .046), .101, J], [L * ($ - .104), .106, J]]);
      }
      z >= 2 && Wt(r, h, Array.from({
        length: 23
      }, (J, $) => {
        let ht = Ht(-.95, .95, $ / 22);
        return [L * (P(ht) + .69 * _n(t, ht) * Math.abs($ / 11 - 1) ** 6 + .055 + (z === 3 ? .045 : 0)), .128, ht];
      }), .007, !0);
    }
    if (t.vinyl === 3 || t.vinyl === 4) for (let z = 0; z < 3; z++) Pt(r, z === 1 ? A : C, 40, 2, (J, $) => {
      let ht = Ht(-.935, .89, J);
      return K(L, .245 + z * .044 + $ * (z === 0 ? .049 : .022) + (t.vinyl === 4 ? .36 : .088) * (1 - J) ** 3, ht, .007);
    });
    if (t.vinyl === 4) for (let z = 0; z < 3; z++) Pt(r, C, 18, 3, (J, $) => K(L, .284 + J * .44, .65 - z * .183 - J * .43 + $ * .112, .009));
    if (t.vinyl === 1 || t.vinyl === 2) for (let z = 0; z < 2; z++) Pt(r, C, 4, 50, (J, $) => ot(L * (z ? .188 + .018 * J : .021 + .145 * J), Ht(.68, 2.282, $), .006));
    if (t.hood === 1) for (let z = 0; z < 5; z++) {
      let J = 1.19 + z * .101;
      Pt(r, m, 10, 3, ($, ht) => ot(L * (.226 + .237 * $), J + .069 * ht - .036 * $, .006 + .013 * (1 - ht))), Pt(r, f, 12, 2, ($, ht) => ot(L * (.226 + .237 * $), J + .014 * ht - .036 * $, .009 + .019 * ht), $ => [$[0], $[2]]);
    }
    if (t.hood === 2 || t.hood === 3) {
      let z = t.hood === 3,
        J = ($, ht, w = 0) => {
          let v = z ? .128 + .282 * $ : .364 * $,
            B = 1.003 + ht * .717 - $ * .066;
          return ot(L * v, B, w + (z ? .055 : .073) * Math.pow(1 - $ ** 6, .75) * ht ** 1.59);
        };
      Pt(r, F, 30, 30, ($, ht) => J($, ht, .003), $ => [$[0], $[2]]), Pt(r, x, 30, 4, ($, ht) => {
        let w = J($, 1);
        return w[1] = Ht(W(w[0], w[2]), w[1], ht), w;
      }, $ => [$[0], $[1]]), Wt(r, d, Array.from({
        length: 21
      }, ($, ht) => J(ht / 20, 1, .004)), .006, !0), z && Pt(r, x, 6, 6, ($, ht) => {
        let [w, v, B] = J(0, 1),
          k = w - L * $ * .061;
        return [k, Ht(W(k, B), v, (1 - $) * ht), B];
      }, $ => [$[0], $[1]]), z && Pt(r, F, 22, 6, ($, ht) => {
        let w = J(0, $);
        return w[0] -= L * ht * .061, w[1] = Ht(w[1], W(w[0], w[2]) + .001, ht), w;
      }, $ => [$[0], $[2]]);
    }
  }
  Wt(r, m, Array.from({
    length: 30
  }, (L, nt) => ot(Ht(-.54, .54, nt / 29), 2.222, .003)), .003, !0), _(r, g, 0, .238, 0, 1.55, .207, 4.27, .1);
  let st = a.height,
    wt = a.rearGlass,
    Lt = a.rb,
    vt = a.rf,
    Ft = a.rw,
    ce = a.utility ? .861 : .836;
  function N(L, nt) {
    return [L, st - (a.upright ? .028 : .047) * (L / Ft) ** 2 - (a.upright ? .009 : .03) * ((nt - (Lt + vt) * .5) / (vt - Lt) * 2) ** 2, nt];
  }
  Pf(r, st, d, g, A, h, m);
  function Zt(L, nt, z, J) {
    let $ = J ? a.wind - (a.upright ? .076 : .16) * nt * nt : wt + (a.upright ? .069 : .144) * nt * nt,
      ht = J ? vt - .081 * nt * nt : Lt + .074 * nt * nt,
      w = ot(ce * nt * L, $, -.014),
      v = N(Ft * nt * L, ht);
    return [Ht(w[0], v[0], z) + L * nt * .018 * Math.sin(z * Bt), Ht(w[1], v[1], z) + .03 * Math.sin(z * Bt), Ht(w[2], v[2], z) + (J ? 1 : -1) * .025 * Math.sin(z * Bt)];
  }
  for (let L of zn) {
    let J = function (w, v) {
      let B = Zt(L, 1, v, !1),
        k = Zt(L, 1, v, !0),
        V = Ht(B[2], k[2], w),
        O = Math.sin(Bt * w),
        at = Ht(B[1], k[1], w) + O * Ht(.004, .033, v);
      return [L * (Math.abs(B[0]) + .024 * O * Math.sin(v * Bt) + .008 * O), at, V];
    };
    for (let w of [!0, !1]) {
      if (!w && a.open) continue;
      let v = (B, k) => Zt(L, B, k, w);
      Pt(r, u, 32, 24, v), Pt(r, m, 32, 4, (B, k) => {
        let V = v(B, .056 + .056 * k);
        return V[1] -= .002, V;
      }), Wt(r, m, Array.from({
        length: 16
      }, (B, k) => v(k / 15, .057)), .012, !0), Wt(r, d, Array.from({
        length: 16
      }, (B, k) => v(k / 15, .99)), .013, !0), Pt(r, h, 6, 18, (B, k) => {
        let V = v(1, k);
        return [V[0] + L * (B - .48) * (w ? .051 : .105), V[1] + .014 * Math.sin(Bt * B), V[2] + (B - .49) * .043];
      });
    }
    let nt = Zt(L, 1, 1, !1)[2],
      z = Zt(L, 1, 1, !0)[2];
    a.open || Pt(r, u, 34, 14, J), Pt(r, h, 36, 6, (w, v) => {
      let B = J(w, .119),
        k = J(w, .03);
      return [Ht(B[0], L * .895, v), Ht(B[1], W(.895, k[2]) - .022, v), Ht(B[2], k[2], v)];
    });
    let $ = (w, v) => {
      let B = J(w, v);
      return B[0] += L * .009, B;
    };
    if (a.open) Wt(r, M("roof"), Array.from({
      length: 18
    }, (w, v) => Zt(L, v / 17, 1, !0)), .028, !0), Wt(r, h, Array.from({
      length: 18
    }, (w, v) => Zt(L, 1, v / 17, !0)), .023, !0);else {
      let w = B => c ? .094 : l ? .115 : .201 - .07 * B;
      Pt(r, h, 14, 16, (B, k) => {
        let V = $(w(k) * B, k);
        return V[0] += L * (.026 * Math.sin(B * Bt) + .004), V;
      }), Pt(r, h, 4, 16, (B, k) => $(1 - B * (.059 + .068 * k ** 4), k)), Pt(r, h, 28, 5, (B, k) => $(B, 1 - k * (.044 + .56 * Math.abs(B * 2 - 1) ** 8))), Wt(r, m, Array.from({
        length: 27
      }, (B, k) => $(k / 26, .119)), .009, !0), Wt(r, m, Array.from({
        length: 22
      }, (B, k) => $(.941 - (k / 21) ** 4 * .068, k / 21)), .012, !0);
      let v = e === 7 ? .49 : l || c ? .512 : .343;
      (e === 5 || e === 6) && Pt(r, h, 5, 14, (B, k) => $(.247 + .041 * B - .038 * k, .081 + k * .903)), e !== 7 && Pt(r, d, 3, 14, (B, k) => $(v + (B - .5) * .045 - k * .035, .105 + k * .872)), Pt(r, M("roof"), 20, 20, (B, k) => {
        let V = Ht(Lt + .074 * B * B, vt - .081 * B * B, k);
        return N(Ft * L * B, V);
      }, B => [B[0], B[2]]), Wt(r, h, Array.from({
        length: 21
      }, (B, k) => N(L * Ft, Ht(nt, z, k / 20))), .016, !0), (t.vinyl === 1 || t.vinyl === 2) && Pt(r, C, 8, 18, (B, k) => {
        let V = N(L * (.021 + .145 * B), Ht(Lt + .012, vt - .01, k));
        return V[1] += .004, V;
      });
    }
    let ht = de(r);
    ht.userData.side = L, ht.position.set(0, a.belt - .812, a.wind - .91), Wt(ht, d, [[L * .806, .877, .513], [L * .901, .884, .471], [L * .985, .928, .466]], .024, !0), _(ht, M("mirror"), L * 1.005, .939, .473, .229, a.utility ? .164 : .101, .153, .045).rotation.y = L * .19, _(ht, d, L * 1.007, .922, .457, .232, .068, .162, .03).rotation.y = L * .19, _(ht, A, L * 1.009, .94, .384, .186, a.utility ? .125 : .064, .017, .007).rotation.y = L * .19, a.upright || (_(ht, E, L * 1.056, .932, .531, .109, .008, .01, .004).rotation.y = L * .19);
  }
  function pt(L, nt, z, J = 0) {
    let $ = P(z ? S : y),
      ht = z ? S : -y;
    return [L, nt, (z ? 1 : -1) * (ht + J - .047 * ((nt - .476) / .379) ** 2 - .012 * (L / $) ** 2 - .232 * Math.pow(Math.max(0, Math.abs(L) / $ - .77), 2))];
  }
  for (let L of [!0, !1]) {
    let ht = function (B, k, V) {
        let O = k.reduce((rt, ft) => rt.map((St, At) => St + ft[At] / k.length), [0, 0]),
          at = (rt, ft, St) => pt(Ht(rt[0], ft[0], St), Ht(rt[1], ft[1], St), L, V);
        for (let rt = 0; rt < k.length; rt++) Pt(r, B, 6, 5, (ft, St) => {
          let At = k[rt],
            bt = k[(rt + 1) % k.length];
          return at(O, [Ht(At[0], bt[0], ft), Ht(At[1], bt[1], ft)], St);
        }, ft => [ft[0], ft[1]]);
      },
      w = function (B, k = d) {
        ht(x, B, .018);
        let V = B.reduce((O, at) => O.map((rt, ft) => rt + at[ft] / B.length), [0, 0]);
        for (let O = 0; O < B.length; O++) {
          let at = B[O],
            rt = B[(O + 1) % B.length];
          Pt(r, $, 12, 4, (ft, St) => {
            let At = Ht(at[0], rt[0], ft),
              bt = Ht(at[1], rt[1], ft);
            return pt(Ht(At, V[0], -(1 - St) * .085), Ht(bt, V[1], -(1 - St) * .096), L, Ht(.001, .043, St ** .57));
          }, ft => [ft[0], ft[1]]), Pt(r, k, 10, 3, (ft, St) => {
            let At = Ht(at[0], rt[0], ft),
              bt = Ht(at[1], rt[1], ft);
            return pt(Ht(At, V[0], St * .126), Ht(bt, V[1], St * .157), L, .044 * (1 - St) + .016 * St);
          }, ft => [ft[0], ft[1]]);
        }
      },
      nt = L ? S : y,
      z = P(nt),
      J = L ? t.front : t.rear,
      $ = M(L ? "front" : "rear");
    Pt(r, $, 64, 16, (B, k) => {
      let V = (B * 2 - 1) * z;
      return pt(V, Ht(.137, W(V, nt), k), L);
    }, B => [B[0], B[1]]), Pt(r, $, 56, 1, (B, k) => {
      let V = (B * 2 - 1) * z;
      return k ? ot(V, nt) : pt(V, W(V, nt), L);
    });
    for (let B of zn) Pt(r, $, 1, 22, (k, V) => {
      let O = Ht(.137, W(z, nt), V);
      return k ? K(B, O, nt) : pt(B * z, O, L);
    });
    if (L) {
      let B = [[[-.42, .402], [.42, .402], [.362, .231], [-.362, .231]], [[-.463, .392], [-.393, .46], [.393, .46], [.463, .392], [.533, .189], [-.533, .189]], [[-.531, .45], [.531, .45], [.416, .171], [-.416, .171]], [[-.503, .466], [.503, .466], [.604, .179], [-.604, .179]]][J];
      if (w(B, J >= 2 ? f : d), J > 0 && e === 0) {
        ht(d, [[-.348, .558], [.348, .558], [.306, .508], [-.306, .508]], .015);
        for (let V = 0; V < 2; V++) Wt(r, V === 1 ? m : x, Array.from({
          length: 18
        }, (O, at) => pt(Ht(-.298, .298, at / 17), .516 + V * .02, !0, .019)), .0055, !0);
      }
      if (!e) for (let k = 0; k < 3; k++) {
        let V = (k - 1) * .025,
          O = [[-.011, .527], [.004, .527], [.027, .567], [.012, .567]].map(([at, rt]) => [V + at, rt]);
        ht(A, O, .031);
      }
      if (J === 1 || J === 3) for (let k = 0; k < 5; k++) {
        let V = .22 + k * .039,
          O = .49 - k * .014;
        Wt(r, d, Array.from({
          length: 10
        }, (at, rt) => pt(Ht(-O, O, rt / 9), V, !0, .029)), .006, !0);
      }
      if (J === 2 || J === 3) for (let k of zn) {
        let V = J === 2 ? .387 : .221,
          O = [[V - .024, .18], [V + .03, .18], [V + .122, .443], [V + .057, .443]];
        ht(J === 2 ? h : f, O.map(([at, rt]) => [k * at, rt]), .066);
        for (let at = 0; at < 2; at++) {
          let rt = O[at],
            ft = O[3 - at];
          Qi(r, d, [pt(k * rt[0], rt[1], !0, .018), pt(k * ft[0], ft[1], !0, .018), pt(k * ft[0], ft[1], !0, .066), pt(k * rt[0], rt[1], !0, .066)]);
        }
      }
      if (J === 3) for (let k of zn) Wt(r, A, [pt(k * .422, .186, !0, .157), pt(k * .332, .437, !0, .05)], .009);
      for (let k of zn) {
        let V = [[[.551, .376], [.783, .396], [.755, .232], [.531, .238]], [[.538, .398], [.801, .454], [.797, .202], [.59, .195]], [[.572, .417], [.784, .453], [.807, .187], [.497, .179]], [[.583, .415], [.79, .402], [.797, .24], [.655, .203]]][J];
        w(V.map(([O, at]) => [O * k, at]), J >= 2 ? f : d);
        for (let O = 0; O < (J === 1 ? 2 : 3); O++) {
          let at = .262 + O * .047;
          Wt(r, J === 2 ? A : d, [pt(k * .619, at, L, .041), pt(k * .761, at + .013, L, .043)], .009);
        }
        if (J > 1) for (let O = 0; O < 2; O++) Qi(r, f, [pt(k * .685, .182 + O * .059, !0, .047), [k * .951, .215 + O * .05, 2.218], [k * .978, .33 + O * .04, 2.018], [k * .935, .231 + O * .05, 2.115]]);
      }
    } else {
      w([[-.81, .385], [-.439, .41], [-.356, .295], [.356, .295], [.439, .41], [.81, .385], [.776, .161], [-.776, .161]], f), e === 0 && ht(d, [[-.832, .79], [.832, .79], [.827, .581], [-.827, .581]], .03), _(r, A, 0, .457, -2.305, .429, .117, .037, .011), _(r, re(16777215, {
        map: rx
      }), 0, .457, -2.326, .409, .099, .009);
      for (let B of zn) {
        for (let V = 0; V < (J === 1 || J === 3 ? 2 : 1); V++) {
          let O = B * ((J === 3 ? .16 : .554) + V * .116);
          Yt(r, d, O, .228, -2.311, .062, .141, 42, "z"), Yt(r, A, O, .228, -2.36, .063, .041, 42, "z"), Yt(r, g, O, .228, -2.384, .054, .009, 42, "z"), $e(r, A, O, .228, -2.389, .056, .0037, 36).rotation.y = 0, $e(r, d, O, .228, -2.39, .049, .004, 36).rotation.y = 0;
        }
        for (let V = 0; V <= J; V++) _(r, f, B * (J === 3 ? .418 + V * .082 : .079 + V * .106), .163, -2.263, .018, .118, .282, .005);
        if (e !== 3 && ht(p, [[.492, .434], [.781, .449], [.77, .467], [.481, .448]].map(([V, O]) => [B * V, O]), .035), e !== 0) {
          Of({
            body: r,
            s: B,
            d: a,
            tail: b,
            red: p,
            shine: E,
            seam: m,
            dark: d,
            silver: A
          });
          continue;
        }
        ht(b, [[.174, .738], [.818, .769], [.788, .61], [.241, .619]].map(([V, O]) => [B * V, O]), .04);
        for (let V = 0; V < 2; V++) {
          let O = [[.197, .716 - V * .058], [.671, .744 - V * .058], [.792, .72 - V * .055], [.77, .68 - V * .046]].map(([at, rt]) => pt(B * at, rt, !1, .055));
          for (let at = 1; at < O.length; at++) Wt(r, b, O.slice(at - 1, at + 1), .018), Wt(r, p, O.slice(at - 1, at + 1).map(([rt, ft, St]) => [rt, ft, St - .013]), .0105);
          for (let at = 0; at < 10; at++) {
            let rt = pt(B * (.226 + at * .047), .708 - V * .058 + at * .0028, !1, .067);
            _(r, p, ...rt, .014, .025, .009, .002).rotation.z = B * .48;
          }
        }
        let k = [[B * .79, .721, -2.307], [B * .868, .724, -2.271], [B * .938, .742, -2.211], [B * .978, .752, -2.094]];
        Wt(r, b, k, .023, !0), Wt(r, p, k.map(([V, O, at]) => [V + B * .008, O + .01, at - .009]), .009, !0);
      }
      e === 0 && Wt(r, p, [[-.307, .765, -2.302], [0, .766, -2.306], [.307, .765, -2.302]], .005, !0);
    }
    let v = J === 0 ? .025 : J === 1 ? .105 : J === 2 ? .138 : .176;
    Pt(r, L ? M("split", d) : d, 60, 6, (B, k, V, O) => {
      let at = (B - .5) * Bt,
        rt = Math.sin(at),
        ft = Math.cos(at),
        St = [-.1, 0, .009, .011, 0, -.013, -.27][O];
      return [(1.019 + St + .98 * _n(t, L ? 1 : -1) * Math.pow(Math.abs(rt), 6)) * rt, [.105, .098, .113, .135, .149, .158, .16][O] + .009 * Math.abs(rt) ** 5, (L ? 1 : -1) * (Math.abs(nt) - .58 + (.59 + v + St) * ft ** .343)];
    }, B => [B[0], B[2]]);
  }
  for (let L of zn) {
    let nt = function (z, J, $ = 0) {
      let ht = ae((J - .438) / .562),
        w = Ht(.411, .806, z) + J * .048 * (1 - z),
        v = w + ht * (.027 + .071 * z);
      if (J < .438) {
        let k = Ht(.49 + .018 * z + .014 * Math.abs(z - .5), W(w, S), J / .438),
          V = pt(L * w, k, !0, $ + .006);
        return V[2] += J / .438 * (S - pt(L * w, W(w, S), !0)[2]), V;
      }
      let B = S - ht * (.045 + .221 * z * z);
      return [L * v, W(v, B) + .007 + $ * .65, B + $ * (1 - ht) * .65];
    };
    e ? zf({
      body: r,
      s: L,
      d: a,
      shine: E,
      silver: A,
      dark: d,
      seam: m,
      black: g,
      panel: M,
      paint: h,
      topPoint: ot,
      meshMat: x,
      lamp: nt
    }) : Df({
      body: r,
      s: L,
      lamp: nt,
      shine: E,
      silver: A,
      dark: d,
      seam: m,
      black: g
    });
  }
  if (Gf({
    body: r,
    d: a,
    silver: A,
    dark: d,
    seam: m,
    black: g,
    panel: M,
    paint: h,
    topPoint: ot,
    meshMat: x,
    shine: E,
    sidePoint: K,
    c: t,
    glass: u,
    roof: N
  }), t.wing > 0) {
    let L = e === 7 ? 1.114 : a.tail,
      nt = t.wing,
      z = [0, .959, 1.083, 1.215, 1.337, 1.28][nt] + (c ? st - .941 : L - .81),
      J = [0, .891, .882, 1.003, 1.068, 1.115][nt],
      $ = c ? Lt - .091 : -2.082,
      ht = M("wing", h);
    for (let v of zn) {
      let B = v * (nt === 2 ? .643 : nt === 4 ? .467 : .583);
      if (nt !== 1) {
        let k = c ? st - .14 : L + .041,
          V = [[B, k, $ + .168], [B, k + .009, $ - .058], [B, z - .024, $ - .078], [B, z - .024, $ + .018]];
        nt === 5 && (V[2][2] -= .103);
        for (let O = 0; O < 2; O++) Qi(r, nt === 2 ? h : d, V.map(at => [at[0] + v * (O - .5) * .032, at[1], at[2]]));
        for (let O = 0; O < 4; O++) {
          let at = V[O],
            rt = V[(O + 1) % 4];
          Qi(r, d, [[B - .016, at[1], at[2]], [B + .016, at[1], at[2]], [B + .016, rt[1], rt[2]], [B - .016, rt[1], rt[2]]]);
        }
        _(r, d, B, k + .025, $ + .053, .084, .026, .267, .009);
      }
      if (nt >= 3) {
        _(r, ht, v * J, z, $, .024, nt === 3 ? .123 : .194, nt === 5 ? .423 : .317, .009).rotation.x = .15;
        for (let k = 0; k < 2; k++) Yt(r, A, v * (J + .013), z, $ + (k - .5) * .101, .008, .007, 8);
      }
    }
    let w = (v, B, k) => Pt(r, ht, 40, 9, (V, O, at, rt) => {
      let ft = V * 2 - 1;
      return [ft * J, z + v + .039 * ft * ft + [0, .015, .022, .015, .008, 0, -.013, -.024, -.023, 0][rt] - .026 * O, $ + B + .065 * ft * ft + k * [-.5, -.498, -.24, .21, .47, .5, .477, .12, -.453, -.5][rt]];
    }, V => [V[0], V[2] * 2]);
    w(0, 0, nt === 1 ? .193 : .242), nt === 5 && w(.071, -.116, .13), nt === 1 && Pt(r, ht, 38, 1, (v, B) => [(2 * v - 1) * J, (c ? st - .092 : L + .055) + B * (z - (c ? st - .08 : L + .067) + .041 * (2 * v - 1) ** 2), $ - .043 * B + .06 * (2 * v - 1) ** 2]);
  }
  if (i) return s.scale.z = e === 2 ? .88 : 1, In(r), {
    car: s,
    wheels: o,
    body: r
  };
  Qf(s, t, pr, o, a.utility);
  let Ct = [];
  for (let L of [...r.children]) if (L.userData.side) {
    let nt = L.userData.side;
    L.removeFromParent();
    let z = new gn();
    z.position.set(nt, .94 + L.position.y, .47 + L.position.z), L.position.sub(z.position), z.add(L), Ct[nt === 1 ? 0 : 1] = {
      pivot: z,
      origin: z.position.clone()
    };
  }
  In(r);
  for (let L of Ct) r.add(L.pivot);
  Lf(r, pr);
  for (let L of zn) for (let nt of [!0, !1]) {
    let z = new Wr(new tr({
      map: Vf,
      color: nt ? E.color : 16717348,
      transparent: !0,
      opacity: nt ? .55 : .41,
      blending: Un,
      depthWrite: !1,
      toneMapped: !1
    }));
    z.scale.set(nt ? .57 : .83, nt ? .263 : .26, 1);
    let J = e === 9,
      $ = e === 10;
    z.position.set(L * .662, nt ? J ? .701 : $ ? .616 : a.nose - .06 : a.tail - .139, nt ? J ? 2.207 : $ ? 2.221 : 2.409 : -2.36), r.add(z);
  }
  if (r.position.y = [0, -.021, .031][t.height || 0] + (a.utility ? .074 : 0), t.neon) {
    let L = [0, 2412031, 14568959, 16718155, 7339848, 16752404][t.neon],
      nt = re(L, {
        map: Vf,
        blending: Un,
        transparent: !0,
        opacity: .93,
        depthWrite: !1
      });
    for (let z of zn) {
      for (let $ = 0; $ < 5; $++) {
        let ht = Le(s, new Oe(1.9, 1.9), nt, z * .928, .028, ($ - 2) * .546);
        ht.rotation.x = -Bt / 2, ht.renderOrder = 2;
      }
      let J = Le(s, new Oe(3.55, 1.633), nt, 0, .026, z * 2.15);
      J.rotation.x = -Bt / 2, J.renderOrder = 2;
    }
  }
  return s.scale.set(a.width, a.length, a.length), {
    car: s,
    body: r,
    wheels: o,
    mirrors: Ct,
    height: st * a.length
  };
}
function Zf(n, t) {
  let s = new Float32Array(4718592),
    r = document.createElement("canvas");
  r.width = 1024, r.height = 576;
  let o = r.getContext("2d", {
    willReadFrequently: !0
  });
  t && o.drawImage(t, 0, 0, 1024, 576);
  let a = o.getImageData(0, 0, 1024, 576).data,
    c = Float32Array.from({
      length: 256
    }, (d, m) => (m / 255) ** 2.23),
    l = [[0, 5, 0, 4, .72, 2.4], [-1.2, 3.8, -3.3, 6, .16, 10.5], [1, 4, 3.54, 8.2, .163, 12.85], [-1.22, 3.8, -3.59, 6, .053, 7.2], [1, 4, 3.84, 8, .053, 7.9], [4, 3.8, -1, .86, 6, 2.45], [-3.4, 4, .6, .35, 8.8, 5.25], [2.4, 3.8, 0, .098, 7.4, 13.4], [2.65, 3.8, 0, .05, 7.4, 7.45], [-3.96, 4, .43, .082, 8.8, 10.4]];
  for (let d = 0; d < 768; d++) for (let m = 0; m < 1536; m++) {
    let g = (d / 768 - .5) * Bt,
      A = (m / 1536 - .5) * 2 * Bt,
      p = Math.cos(g) * Math.cos(A),
      b = Math.sin(g),
      E = Math.cos(g) * Math.sin(A),
      x = (d * 1536 + m) * 4,
      C = Math.max(Math.abs(p), Math.abs(E), .001),
      M = (Math.abs(p) > Math.abs(E) ? E : p) / C,
      D = b / C,
      F = b < 0 ? .035 + .056 * -b : .098 + .175 * b,
      S = Math.floor((M * .496 + .5) * 1023),
      y = Math.floor(ae(.474 - D * .749, .003, .996) * 575),
      R = (S + y * 1024) * 4,
      T = D < -.53 ? .23 : D < -.095 ? .96 : D > .634 ? .045 : 1.55;
    D > .073 && D < .389 && Math.abs(M) < .77 && Math.abs(M * 5 % 1) > .105 && p > .2 && (F += E < 0 ? 1.26 : .62), D > .394 && D < .431 && Math.abs(M) < .83 && (F += 3.8), D > -.12 && D < -.107 && Math.abs(M) < .78 && (F += .55), D > .05 && D < .485 && Math.abs(M - .664) < .022 && (F += 4.5);
    for (let [U, G, W, ot, Y, j] of l) b > 0 && Math.abs(p * G / b - U) < ot / 2 && Math.abs(E * G / b - W) < Y / 2 && (F += j);
    let P = T * (1.55 + 9 * c[a[R + 1]] ** 4);
    s[x] = F * .926 + c[a[R]] * P, s[x + 1] = F + c[a[R + 1]] * P, s[x + 2] = F * 1.133 + c[a[R + 2]] * P, s[x + 3] = 1;
  }
  let h = new Qr(s, 1536, 768, hn, Cn);
  h.mapping = sr, h.needsUpdate = !0;
  let u = new Wi(n),
    f = u.fromEquirectangular(h).texture;
  return h.dispose(), u.dispose(), f;
}
function Cl(n, t = !0, e) {
  let i = Re(256, 512, (o, a, c) => {
      o.filter = "blur(12px)", o.fillStyle = "#000", o.beginPath(), o.roundRect(29, 55, a - 58, c - 121, 54), o.fill(), o.filter = "blur(3px)", o.beginPath(), o.roundRect(47, 76, a - 94, c - 152, 41), o.fill();
    }),
    s = re(131588, {
      map: i,
      transparent: !0,
      opacity: .93,
      depthWrite: !1
    }),
    r = Le(n, new Oe(3.21, 6.65), s, 0, .001, 0);
  if (r.rotation.x = -Bt / 2, r.renderOrder = -2, t) {
    let o = Re(128, 128, c => {
        let l = c.createRadialGradient(64, 64, 1, 64, 64, 64);
        l.addColorStop(0, "black"), l.addColorStop(.31, "#000d"), l.addColorStop(1, "#0000"), c.fillStyle = l, c.fillRect(0, 0, 128, 128);
      }),
      a = (c, l, h, u, f, d) => {
        let m = Le(n, new Oe(h, u), re(f, {
          map: o,
          transparent: !0,
          opacity: d,
          depthWrite: !1
        }), c, .006, l);
        return m.rotation.x = -Bt / 2, m;
      };
    for (let c of [-1, 1]) for (let l of [-1, 1]) {
      let h = l * (.88 + (c > 0 ? e.wideF : e.wideR) * 96e-5);
      a(h, c * 1.35, .91, 1.04, 0, 1), a(h, c * 1.35, .66, .481, 0, 1);
    }
  }
}
function Jf(n, t) {
  let e = new cs(),
    i = new Ve(36, 1, .04, 110);
  e.environment = t, e.environmentIntensity = 1.066;
  let s = new gi(16774891, 2.11);
  s.position.set(-4, 7, 3), e.add(s);
  let r = new gi(15003647, 1.77);
  r.position.set(3.1, 4.2, -4.2), e.add(r);
  let o,
    a,
    {
      bay: c,
      map: l
    } = Bf(e, n);
  e.environment = l.texture, e.environmentIntensity = 1.5;
  let h = de(e),
    u = new wn(500, 320),
    f = new Ke(new Oe(2, 2), new xn({
      transparent: !0,
      depthWrite: !1,
      depthTest: !1,
      uniforms: {
        t: {
          value: u.texture
        },
        h: {
          value: 1
        }
      },
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float h;
   void main(){
    float d=clamp((1.-v.y)/h-.52,0.,.65); vec4 a=vec4(0.);
    float jitter=fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453);
    for(int i=0;i<16;i++){
     float fi=float(i)+jitter*4.;
     a+=texture2D(t,v+vec2(cos(fi*2.4),sin(fi*2.4)*1.8)*sqrt(fi)*(.001+.015*d));
    }
    a/=16.; gl_FragColor=vec4(pow(a.rgb,vec3(.4545)),a.a*.285*smoothstep(.618,.18,d));
   }`
    }));
  f.frustumCulled = !1, f.renderOrder = -5, e.add(f);
  let d = -.861,
    m = .189,
    g = 1,
    A = d,
    p = m,
    b = g,
    E = !1,
    x = !0,
    C = 1,
    M = 1,
    D = 1,
    F = !1;
  function S(T, P) {
    o && (fr(o.car, !0), fr(a, !0)), o = po(h, T, P), o.aim = o.height * .482, a = de(h), Cl(a, !0, T), a.scale.x = o.car.scale.x, a.scale.z = o.car.scale.z, x = !0;
  }
  function y(T = -.861, P = .189, U = 1) {
    A = d + Math.atan2(Math.sin(T - d), Math.cos(T - d)), p = P, b = U, x = !0;
  }
  function R(T) {
    let P = 1 - Math.exp(-T * 9);
    if (E && (A += T * .32, x = !0), !x && Math.abs(A - d) + Math.abs(p - m) + Math.abs(b - g) < 15e-5) return;
    x = !1, d += (A - d) * P, m += (p - m) * P, g += (b - g) * P, h.rotation.y = 0;
    let U = C / M < 1.09,
      G = F ? C * .897 : U ? C * .94 : C * .697,
      W = Math.min(G, D * (U ? 1.52 : 1.75)),
      ot = 7.65 * g,
      Y = o.aim || .636,
      j = W / 5.05,
      Z = Math.sin(d),
      tt = Math.cos(d),
      yt = Math.sin(m),
      ut = Math.cos(m),
      dt = 0,
      Mt = 0,
      K = 0,
      st = 0;
    for (let [Zt, pt, Ct] of [[.89, .111, 2.25], [.89, .111, -2.27], [.78, .53, 2.32], [.9, .86, -2.24], [1.04, 1.31, -2.16], [.73, 1.376, -.8], [.66, 1.32, .09], [1, .01, 1.39], [1, .01, -1.39], [1.12, .99, .47], [.34, .1, 2.43], [.37, .1, -2.41], [.76, 1.35, -1.69]]) for (let L of [-1, 1]) {
      Zt = Zt * o.car.scale.x, Ct = Ct * o.car.scale.z, pt = pt > 1.19 ? Math.max(pt, o.height) : pt * o.car.scale.y;
      let nt = tt * Ct - Z * L * Zt,
        z = 7.65 / (7.65 - nt * ut - (pt - Y) * yt),
        J = (tt * L * Zt + Z * Ct) * z,
        $ = (-(pt - Y) * ut + nt * yt) * z;
      dt = Math.min(dt, J), Mt = Math.max(Mt, J), K = Math.min(K, $), st = Math.max(st, $);
    }
    let wt = F ? .95 : U ? .945 : .723,
      Lt = F ? .927 : U ? .451 : .737,
      vt = Math.min(j, wt * C / (Mt - dt), Lt * D / (st - K));
    j = vt;
    let Ft = (F || U ? .5 : .588) - (dt + Mt) * .5 * vt / C * (U || F ? .98 : .668),
      ce = (F ? .5 : U ? .607 : .553) - (K + st) * .5 * vt / D,
      N = Math.min(ot, 7.23 / Math.max(.01, ut), (4.88 - Y) / Math.max(.01, yt));
    i.position.set(-Z * N * ut, Y + N * yt, tt * N * ut), i.lookAt(0, Y, 0), i.aspect = C / M, i.fov = 360 / Bt * Math.atan(M / (2 * 7.65 * j * N / ot)), i.setViewOffset(C, M, C * (.5 - Ft), M * .5 - D * ce, C, M), i.updateProjectionMatrix(), m < .45 ? (u.setSize(Math.ceil(C * .46), Math.ceil(M * .46)), c.visible = f.visible = a.visible = !1, h.scale.y = -1, n.setRenderTarget(u), n.render(e, i), n.setRenderTarget(null), h.scale.y = 1, c.visible = a.visible = f.visible = !0, f.material.uniforms.h.value = D / M) : f.visible = !1, n.render(e, i);
  }
  return {
    draw: R,
    view: y,
    rebuild: S,
    get vehicle() {
      return o;
    },
    get idle() {
      return !x;
    },
    set auto(T) {
      E = T;
    },
    get auto() {
      return E;
    },
    resize(T, P, U, G) {
      C = T, M = P, D = U, F = G, x = !0;
    },
    start() {
      A = d, p = m, E = !1;
    },
    drag(T, P) {
      A += T * 5 / C, p = ae(p + P * 3 / M, .043, 1.37), x = !0;
    },
    zoom(T) {
      b = ae(b + T, .64, 1.49), x = !0;
    },
    invalidate() {
      x = !0;
    }
  };
}
var Xf = {
  paint: '<path d="M4 13h17l4 4v3h-9l-3 7H8l2-7H4v-7Zm6 0-2-8h8l2 8m7 4h3m-11 3-2 4m12-11 2-1m-2 11 2 1"/>',
  hood: '<path d="M9 5h14l5 8v13H4V13l5-8Zm-1 9 2 8m14-8-2 8M12 9h8m-8 7h8m-7 3h6m-5 3h4"/>',
  wing: '<path d="M3 9h26v4H3zm5 4 3 10m13-10-3 10M6 23h20v3H6zm2-14V6m16 3V6"/>',
  front: '<path d="M3 18v6l2 2h22l2-2v-6l-3-4-3-6H9l-3 6-3 4Zm3-4h20M6 18h5l2 2H6m20-2h-5l-2 2h7m-13 3h6M5 26v2m22-2v2"/>',
  rear: '<path d="M3 17v7l2 2h22l2-2v-7l-4-4-2-5H9l-2 5-4 4Zm4-4h18M3 18h8m10 0h8m-17 1h8v4h-8zM6 26v2h4v-2m12 0v2h4v-2"/>',
  wheel: '<circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="2.5"/><path d="M16 13.5V6m2.4 9.2 7.1-2.3m-8 5.1 4.4 6.1m-7.4-6.1-4.4 6.1m3.5-8.9-7.1-2.3"/>',
  skirt: '<path d="M3 20v-3l5-2 5-6h8l5 6 3 2v3h-4m-6 0H12m-6 0H3m8-5h12m-5-6v6"/><circle cx="9" cy="20" r="3"/><circle cx="22" cy="20" r="3"/><path d="M12 24h7"/>',
  tune: '<path d="m8 7 3-3 9 9-3 3-9-9Zm1 1-3 3 9 9 3-3m-5 1-2 6 3 3 6-3 6-8-3-3-5 5m-6 7 2-2"/>',
  light: '<path d="M16 7h-3a9 9 0 0 0 0 18h3V7Zm4 2h8m-8 7h9m-9 7h8"/>',
  vinyl: '<path d="M5 5h19l3 3v19H8l-3-3V5Zm0 10L15 5M5 23 23 5M9 27 27 9m-10 18 10-10"/>',
  arches: '<path d="M8 16v-2a8 8 0 0 1 16 0v2M3 19h5m-2-3-3 3 3 3m23-3h-5m2-3 3 3-3 3"/><circle cx="16" cy="19" r="5"/><circle cx="16" cy="19" r="1.5"/>',
  fender: '<path d="M4 23v-7l5-7 12-3 7 3v14h-5a7 7 0 0 0-14 0H4Zm17-11 5-1m-4 4 4-1m-3 4 3-1"/>',
  carbon: '<path d="M16 3 29 16 16 29 3 16 16 3Zm-3.5 3.5 4 4m.5-2.5 4 4m-12 0 5 5m2-2 5 5m-9-.5 4 4m2-12 4 4m1-3 3 3m-12 8 2 2m4-8 3 3m-3-13-3 3m-2 2-3 3m-2 2-3 3m13 1-3 3m-7-13-3 3"/>',
  body: '<path d="M3 20v4l2 2h22l2-2v-4l-3-4-3-7-2-2H11L9 9l-3 7-3 4Zm3-4h20m-16-3 2-3h8l2 3M5 19l7 2H5m22-2-7 2h7m-13 3h4m-12 2v2m20-2v2"/>',
  collection: '<rect x="5" y="5" width="9" height="9" rx="1"/><rect x="18" y="5" width="9" height="9" rx="1"/><rect x="5" y="18" width="9" height="9" rx="1"/><rect x="18" y="18" width="9" height="9" rx="1"/>',
  everyday: '<path d="M6 22H3v-6l4-7h14l4 6 4 2v5h-3m-6 0h-8M6 15h18m-9-6v6"/><circle cx="9" cy="22" r="3"/><circle cx="23" cy="22" r="3"/>',
  sports: '<path d="M6 22H3v-4l6-3 5-4h7l4 5 4 2v4h-3m-6 0h-8m-1-7h12M6 16v-4m-3 0h6"/><circle cx="9" cy="22" r="3"/><circle cx="23" cy="22" r="3"/>',
  garage: '<path d="M3 28V12l13-8 13 8v16M7 28V14h18v14M7 18h18M7 22h18M7 26h18"/>',
  flag: '<path d="M6 28V5m0 1c6-6 13 6 21 0v15c-8 6-15-6-21 0m7-16v15m7-13v15M6 11c6-6 13 6 21 0M6 16c6-6 13 6 21 0"/><path fill="currentColor" stroke="none" d="M6 6c2.1-2 4.4-2.1 7-1v5c-2.6-1.1-4.9-1-7 1Zm7 4 7 2v5l-7-2Zm7-3c2.4.7 4.8.8 7-1v5c-2.2 1.8-4.6 1.7-7 1ZM6 16c2.1-2 4.4-2.1 7-1v5c-2.6-1.1-4.9-1-7 1Zm14 1c2.4.7 4.8.8 7-1v5c-2.2 1.8-4.6 1.7-7 1Z"/>',
  sound: '<path d="M4 12h5l6-5v18l-6-5H4zm16 0a6 6 0 0 1 0 8m4-12a11 11 0 0 1 0 16"/>',
  mute: '<path d="M4 12h5l6-5v18l-6-5H4zm16 1 6 6m0-6-6 6"/>',
  expand: '<path d="M5 12V5h7m8 0h7v7m0 8v7h-7m-8 0H5v-7"/>',
  close: '<path d="m8 8 16 16M24 8 8 24"/>',
  left: '<path d="m19 7-9 9 9 9"/>',
  right: '<path d="m13 7 9 9-9 9"/>',
  check: '<path d="m6 16 7 7L26 9"/>',
  rotate: '<path d="M25 14c2 .9 3 2.1 3 3.4 0 3-5.4 5.6-12 5.6S4 20.4 4 17.4c0-1.3 1-2.5 3-3.4m12 4 4 4-4 4M13 8l3-3 3 3m-3-3v12"/>',
  reset: '<path d="M5 6v8h8M5.5 14a11 11 0 1 1 1.2 9.5"/>',
  pause: '<path d="M10 6h3v20h-3zm9 0h3v20h-3z" fill="currentColor"/>',
  settings: '<path d="M13 4h6l1 4 3 2 4-1 2 5-3 3-1 3 1 4-4 3-4-2h-4l-4 2-4-3 1-4-1-3-3-3 2-5 4 1 3-2 1-4Z"/><circle cx="16" cy="16" r="4"/>',
  camera: '<path d="M5 9h5l2-4h8l2 4h5l2 2v13l-2 2H5l-2-2V11l2-2Z"/><circle cx="16" cy="17" r="5"/><path d="M24 12h2"/>',
  lock: '<rect x="7" y="13" width="18" height="14" rx="2"/><path d="M11 13V9a5 5 0 1 1 10 0v4m-5 6v3"/>',
  cup: '<path d="M10 5h12v8a6 6 0 1 1-12 0V5Zm0 2H5v3a5 5 0 0 0 5 5m12-8h5v3a5 5 0 0 1-5 5m-6 4v7m-6 0h12"/>',
  back: '<path d="M27 16H5m9-9-9 9 9 9"/>',
  help: '<circle cx="16" cy="16" r="12"/><path d="M12 12a4 4 0 1 1 6.7 3c-1.6 1.5-2.7 1.5-2.7 4m0 4h.01"/>',
  eye: '<path d="M3 16c3.5-5 8-8 13-8s9.5 3 13 8c-3.5 5-8 8-13 8S6.5 21 3 16Z"/><circle cx="16" cy="16" r="3.5"/>',
  plus: '<path d="M16 7v18M7 16h18"/>',
  minus: '<path d="M7 16h18"/>'
};
function Te(n) {
  return Object.hasOwn(Xf, n) ? `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Xf[n]}</svg>` : "";
}
var Ao = [46, 83, 125, 172, 221, 280],
  jf = {
    click: {
      kind: "triangle",
      notes: [[880, 660, 0, .05, .045]]
    },
    install: {
      kind: "sine",
      notes: [[403, 590, 0, .11, .07], [795, 990, .08, .18, .058]]
    },
    count: {
      kind: "triangle",
      notes: [[520, 510, 0, .19, .095]]
    },
    go: {
      kind: "triangle",
      notes: [[830, 1020, 0, .26, .11]]
    },
    pass: {
      kind: "sine",
      notes: [[500, 1010, 0, .17, .078]]
    },
    crash: {
      kind: "triangle",
      notes: [[103, 38, 0, .33, .095]],
      noise: [1100, 240, .36, .23]
    },
    win: {
      kind: "sine",
      notes: [[523, 523, 0, .18, .11], [659, 659, .12, .18, .11], [784, 880, .24, .31, .105]]
    },

  };
function Tl(n, t, e) {
  return Math.min(e, Math.max(t, n));
}
function qf() {
  let n,
    t,
    e,
    i,
    s,
    r,
    o,
    a,
    c,
    l = !0,
    h = 0,
    u = 0,
    f;
  function d() {
    let b = n.createBufferSource();
    return b.buffer = f, b;
  }
  function m() {
    if (!n) {
      let b = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!b) return;
      try {
        n = new b();
      } catch {
        return;
      }
      t = n.createGain(), t.gain.value = l ? .62 : 0, t.connect(n.destination), e = n.createGain(), e.gain.value = 0, e.connect(t), i = n.createBiquadFilter(), i.type = "lowpass", i.Q.value = .65, i.frequency.value = 135, i.connect(e), s = n.createOscillator(), s.type = "sawtooth", s.frequency.value = 42, s.connect(i), s.start(), r = n.createOscillator(), r.type = "triangle", r.frequency.value = 86;
      let E = n.createGain();
      E.gain.value = .32, r.connect(E), E.connect(i), r.start(), f = n.createBuffer(1, n.sampleRate * 2, n.sampleRate);
      let x = f.getChannelData(0);
      for (let C = 0; C < x.length; C += 1) x[C] = Math.random() * 2 - 1;
      o = d(), o.loop = !0, a = n.createBiquadFilter(), a.type = "bandpass", a.Q.value = .6, a.frequency.value = 280, c = n.createGain(), c.gain.value = 0, o.connect(a), a.connect(c), c.connect(t), o.start();
    }
    n.state !== "running" && n.resume().catch(() => {});
  }
  function g(b) {
    l = !!b, n && t.gain.setTargetAtTime(l ? .62 : 0, n.currentTime, .035);
  }
  function A(b, E, x, C, M) {
    if (!n) return;
    let D = n.currentTime,
      F = Tl(b || 0, 0, 350),
      S = Tl(E || 0, 0, 1),
      y = x ? 1 : 0;
    if (!C) {
      h = 0, u = 0, e.gain.setTargetAtTime(0, D, .035), c.gain.setTargetAtTime(0, D, .045);
      return;
    }
    let R = h;
    for (; h < Ao.length - 1 && F >= Ao[h];) h += 1;
    for (; h > 0 && F < Ao[h - 1] - 12;) h -= 1;
    h > R && (u = D + .14);
    let T = h === 0 ? 0 : Ao[h - 1] - 12,
      P = Tl((F - T) / (Ao[h] - T), 0, 1.15),
      U = 31 + 87 * P + 9 * S + 10 * y,
      G = D < u ? .59 : 1,
      W = (.023 + .038 * S + .018 * y) * G,
      ot = Tl(F / 230, 0, 1.25),
      Y = M ? Math.min(.055, ot * .077) : 0;
    s.frequency.setTargetAtTime(U, D, .065), r.frequency.setTargetAtTime(U * 2.013, D, .065), e.gain.setTargetAtTime(W, D, .045), i.frequency.setTargetAtTime(190 + 650 * S + 310 * P + 310 * y, D, .075), a.frequency.setTargetAtTime(255 + 700 * ot + 440 * y + 1200 * Y, D, .08), c.gain.setTargetAtTime(.049 * ot ** 1.45 + Y + .06 * y, D, .06);
  }
  function p(b) {
    if (!n || !l || !Object.hasOwn(jf, b)) return;
    let {
        kind: E,
        notes: x,
        noise: C
      } = jf[b],
      M = n.currentTime;
    for (let [D, F, S, y, R] of x) {
      let T = M + S,
        P = n.createOscillator(),
        U = n.createGain();
      P.type = E, P.frequency.setValueAtTime(D, T), P.frequency.exponentialRampToValueAtTime(F, T + y), U.gain.setValueAtTime(1e-4, T), U.gain.exponentialRampToValueAtTime(R, T + .012), U.gain.exponentialRampToValueAtTime(1e-4, T + y), P.connect(U), U.connect(t), P.start(T), P.stop(T + y);
    }
    if (C) {
      let [D, F, S, y] = C,
        R = d(),
        T = n.createBiquadFilter(),
        P = n.createGain();
      T.type = "bandpass", T.frequency.setValueAtTime(D, M), T.frequency.exponentialRampToValueAtTime(F, M + S), P.gain.setValueAtTime(1e-4, M), P.gain.exponentialRampToValueAtTime(y, M + .016), P.gain.exponentialRampToValueAtTime(1e-4, M + S), R.connect(T), T.connect(P), P.connect(t), R.start(M), R.stop(M + S);
    }
  }
  return {
    unlock: m,
    enable: g,
    update: A,
    effect: p
  };
}
var ox = [["Хромовый клык", "Оса GT", "Красная зона", "Теневой зверь", "Снежный барс", "Апекс R", "b7c8ce ffbe00 f32b22 272333 e5f6ff 6242fd"], ["Дипломат", "Столичный", "Синий разряд", "Ночной рейс", "Полярный вихрь", "Кубок седанов", "273145 956645 0353dc 27333f 77c5e0 e73e36"], ["Персик", "Медовый сот", "Пит-лейн", "Ядовитая", "Финский лёд", "Шершень", "ff9663 f2b323 f54648 89cd25 b5dcef ffb500"], ["Мятный крем", "Вишнёвый джем", "Мини GT", "Неон-сити", "Пляжный багги", "Карманная ракета", "73dbb2 a71c46 ff5b14 7342cc 1bb8dc e7f315"], ["Посольский", "Ретро-купаж", "Спринт 86", "Фиолетовый дым", "Такси Альп", "Дрифт 90", "213323 c9965e ba3c24 522684 f2d76c 4d97e5"], ["Полярная ночь", "Сосновый бор", "Семейный GT", "Аврора", "Ледокол", "Арктика RS", "1c3548 417154 aabacb 1c888d e6e4da 173baf"], ["Лесничий", "Сафари", "Песчаный шторм", "Чёрный лес", "Арктический патруль", "Рейд 4\xD74", "30452a c19657 ea7826 222928 dfebed c73424"], ["Ранчо", "Каньон", "Огненный борт", "Стальной бык", "Аляска", "Баха", "445368 bd7036 ff4014 262933 89b7c6 fdd01a"], ["Бурбон", "Золотой век", "Драгстер", "Гроза", "Соляное озеро", "Форсаж V8", "6b2623 d59525 f54217 292442 e2e4dd 135cd8"], ["Гран туризмо", "Кассета 84", "Красный клин", "Ультрафиолет", "Голубая лагуна", "Синтез GT", "accedb f6b576 b51129 9c30d2 26accb e8ef45"], ["Титан", "Монца", "Скорость света", "Затмение", "Белый карлик", "Прототип X", "a4b1b8 14715f ff3215 312444 f5f8ff e9f30b"], ["Ривьера", "Закат", "Скоростной спуск", "Ночная искра", "Лазурный берег", "Клубный спорт", "236c64 f39546 e6383d 363770 36bbd8 b2ed3b"]];
function Kf(n) {
  let t = ox[n],
    e = t[6].split(" "),
    i = n === 6 || n === 7;
  return [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ["mirror"]], [25, 50, 1, 1, 1, 1, 1, 5, 0, 1, 0, 3, 0, 0, 1, 1, []], [75, 100, 2, 2, 2, 2, 2, 4, 0, 0, 0, 2, 1, 2, 2, 1, ["hood", "skirt", "split"]], [50, 75, 0, 3, 2, 3, 1, 1, 1, 3, 3, 0, 1, 1, 1, 2, ["roof", "mirror", "wing", "trunk"]], [100, 125, 1, 2, 3, 1, 3, 3, 0, 1, 0, 4, 2, 2, 2, 2, ["frontArch", "rearArch", "skirt", "mirror"]], [125, 125, 2, 3, 3, 3, 3, 2, 0, 2, 1, 1, 1, 3, 3, 3, ["hood", "roof", "wing", "split", "mirror", "skirt", "fWing"]]].map(([r, o, a, c, l, h, u, f, d, m, g, A, p, b, E, x, C], M) => {
    let D = {
      complete: !0,
      color: "#" + e[M],
      wideF: r,
      wideR: o,
      formF: a,
      formR: a,
      front: c,
      rear: l,
      hood: h,
      skirt: u,
      wheel: f,
      finish: d,
      light: m,
      neon: g,
      vinyl: A,
      height: p,
      fenderF: b,
      fenderR: E,
      caliper: x,
      cf: C,
      wing: (i ? [0, 0, 1, 0, 0, 2] : [0, 1, 3, 2, 4, 5])[M]
    };
    return i && (D.height = M === 3 ? 1 : 2, D.formF = D.formR = M % 2, D.wheel = [1, 6, 3, 2, 4, 3][M]), (n === 8 || n === 4) && (D.hood = [0, 1, 2, 0, 1, 2][M]), (n === 10 || n === 0) && (D.front = Math.max(1, D.front)), [t[M], ["duration", "charge", "start", "grip", "brake", "start"][M], D];
  });
}
var tn = [3, 4, 6, 7, 5, 2, 11, 9, 1, 8, 0, 10],
  ax = ["Шустрый", "Егерь", "Таран", "Полярник", "Оса", "Комета", "Неон", "Шторм", "Рокот", "Клык", "Мираж"],
  Ue = ax.map((n, t) => ({
    name: n,
    car: tn[t + 1],
    number: t + 1,
    entry: tn[t]
  }));
extendFleet(ie, tn)
const garageOrder = tn.flatMap((id,tier) => [id, 12+tier])
const careerTier = id => id >= 12 ? id-12 : tn.indexOf(id)
const prototypes = [2,1,0,...newCars.map((_,i)=>12+i)]
function _f(n) {
  (!Number.isInteger(n.cleared) || n.cleared < 0 || n.cleared > Ue.length) && (n.cleared = 0), mo(n, n.selected) || (n.selected = tn[n.cleared]);
}
var mo = (n, t) => garageOrder.includes(t) && careerTier(t) <= n.cleared,
  Il = (n, t) => !!t && (t.number <= n.cleared || t.number === n.cleared + 1 && mo(n, n.selected));
function $f(n, t, e) {
  return !t || e.mode !== "boss" || !e.done || !e.won || e.rival !== t.car || t.number !== n.cleared + 1 || !Il(n, t) ? !1 : (n.cleared = t.number, n.selected = t.car, !0);
}
var lx = [["60", "0", "0", "0", "0", "0", 0], ["650", "01", "0", "0", "0", "0", 0], ["643", "02", "0", "0", "0", "0", 0], ["6413", "02", "0", "01", "0", "0", 0], ["6250", "01", "0", "02", "0", "01", 1], ["6430", "02", "01", "01", "01", "01", 2], ["65301", "01", "02", "02", "02", "01", 3], ["65201", "012", "012", "012", "01", "02", 4], ["60123", "01", "0123", "012", "012", "012", 5], ["601235", "02", "013", "012", "012", "012", 6], ["6012345", "012", "01234", "012", "012", "012", 7], ["6012345", "0123", "012345", "0123", "0123", "0123", 9]],
  cx = ["hood", "mirror", "roof", "wing", "skirt", "split", "trunk", "door", "front", "rear", "fWing", "rWing", "frontArch", "rearArch"],
  un = n => [...n].map(Number),
  $n = ie.map((n, t) => {
    let e = careerTier(t),
      [i, s, r, o, a, c, l] = lx[e],
      h = {
        wheel: un(i),
        hood: un(s),
        wing: un(r),
        front: un(o),
        rear: un(a),
        skirt: un(c),
        fenderF: un(e === 11 ? "0123" : e >= 6 ? "012" : e === 2 || e === 3 ? "02" : "01"),
        fenderR: un(e === 11 ? "0123" : e >= 7 ? "012" : e >= 3 ? "02" : "0"),
        vinyl: un(e < 6 ? "0" : e < 8 ? "012" : e < 11 ? "0123" : "01234"),
        light: un(e < 7 ? "0" : e < 9 ? "01" : e < 11 ? "012" : "0123"),
        height: un(e < 3 ? "0" : e < 6 ? "02" : "012"),
        caliper: un(e < 5 ? "0" : "0123"),
        finish: un(e < 4 ? "0" : e < 9 ? "01" : "0123"),
        neon: un(e < 9 ? "0" : e === 9 ? "01" : e === 10 ? "012" : "012345")
      },
      u = cx.slice(0, [0, 0, 0, 0, 0, 0, 0, 0, 1, 3, 7, 14][e]);
    return {
      id: t,
      t: e,
      fields: h,
      carbon: u,
      count: l,
      allowed: d => ({
        perf: !0,
        tune: !0,
        arches: !0,
        fenders: !0,
        color: e >= 2,
        carbon: u.length > 0,
        brakes: e >= 9,
        susp: e >= 10
      })[d] ?? h[d]?.length > 1,
      limit: e === 0 ? 12 : 15,
      arches: e === 11 ? 3 : 2
    };
  });
function go(n, t) {
  let {
      fields: e,
      carbon: i,
      allowed: s,
      arches: r
    } = $n[t],
    o = ie[t],
    a = ho(t);
  n.modelId = t;
  for (let [c, l] of Object.entries(e)) l.includes(n[c]) || (n[c] = l.includes(o[c]) ? o[c] : l.includes(a[c]) ? a[c] : l[0]);
  s("color") || (n.color = o.color), r === 2 && (Math.max(n.wideF, n.wideR) > 75 || n.formF || n.formR) && Object.assign(n, {
    wideF: 75,
    wideR: 75,
    formF: 0,
    formR: 0
  });
  for (let [c] of co) i.includes(c) || delete n.cf[c];
  return n;
}
var Mi = [[["Клык GT", "start", {
    front: 2,
    hood: 2,
    cf: ["split", "hood"]
  }], ["Кольцо", "grip", {
    wideF: 100,
    wideR: 125,
    formF: 2,
    formR: 2,
    wheel: 4
  }], ["Воздушный тормоз", "brake", {
    wing: 4,
    rear: 2,
    cf: ["wing"]
  }]], [["Бизнес-спринт", "start", {
    hood: 1,
    front: 2,
    wheel: 1
  }], ["Ночная линия", "charge", {
    light: 2,
    neon: 1,
    vinyl: 3
  }], ["Скоростная дуга", "grip", {
    skirt: 3,
    wing: 2,
    wideR: 75
  }]], [["Гравий", "grip", {
    wideF: 75,
    wideR: 75,
    formF: 1,
    formR: 1,
    wheel: 3
  }], ["Спецучасток", "brake", {
    caliper: 2,
    hood: 2,
    wing: 4
  }], ["Ралли-ночь", "charge", {
    light: 1,
    vinyl: 2,
    front: 3
  }]], [["Городской старт", "start", {
    wheel: 0,
    hood: 1,
    vinyl: 1
  }], ["Картинг", "grip", {
    wideF: 50,
    wideR: 50,
    skirt: 1,
    height: 1
  }], ["Светлячок", "charge", {
    light: 2,
    neon: 2,
    wing: 1
  }]], [["Ретро-турбо", "start", {
    hood: 2,
    wheel: 5,
    front: 1
  }], ["Классика 80", "brake", {
    caliper: 1,
    vinyl: 2,
    rear: 1
  }], ["Клубный заезд", "duration", {
    wing: 2,
    wideR: 75,
    formR: 1,
    skirt: 2
  }]], [["Северный экспресс", "duration", {
    wheel: 5,
    hood: 1,
    front: 2,
    wideF: 75,
    wideR: 75
  }], ["Экспресс", "start", {
    hood: 3,
    front: 2,
    cf: ["hood"]
  }], ["Ледовая дуга", "grip", {
    wheel: 4,
    wideF: 75,
    wideR: 100,
    wing: 1
  }]], [["Экспедиция", "grip", {
    height: 2,
    wideF: 125,
    wideR: 125,
    formF: 1,
    formR: 1
  }], ["Горный спуск", "brake", {
    wheel: 3,
    caliper: 2,
    rear: 2
  }], ["Северный дозор", "charge", {
    light: 1,
    hood: 2,
    front: 3
  }]], [["Тягач", "start", {
    hood: 2,
    front: 3,
    wideF: 100
  }], ["Тяжёлый мост", "brake", {
    wideR: 125,
    formR: 1,
    wheel: 2,
    caliper: 1
  }], ["Дальний рейс", "duration", {
    skirt: 3,
    light: 1,
    vinyl: 1
  }]], [["Компрессор", "start", {
    hood: 2,
    front: 3,
    vinyl: 2
  }], ["Дрэг-слики", "grip", {
    wideR: 125,
    formR: 2,
    wheel: 1,
    height: 1
  }], ["Громовой раскат", "duration", {
    rear: 2,
    wing: 3,
    cf: ["mirror", "roof"]
  }]], [["Синтвейв", "charge", {
    light: 1,
    vinyl: 2,
    front: 2
  }], ["Клин", "grip", {
    front: 3,
    skirt: 2,
    height: 1,
    cf: ["split"]
  }], ["Турбо 88", "start", {
    hood: 3,
    wing: 3,
    wheel: 2
  }]], [["Монокок", "grip", {
    cf: ["door", "hood", "roof", "mirror"],
    wheel: 4
  }], ["Активное крыло", "brake", {
    wing: 5,
    rear: 3,
    caliper: 2,
    cf: ["wing"]
  }], ["Гиперспринт", "duration", {
    wideF: 125,
    wideR: 125,
    formF: 2,
    formR: 2,
    vinyl: 4
  }]], [["Открытый спринт", "start", {
    hood: 1,
    front: 2,
    cf: ["hood"]
  }], ["Серпантин", "grip", {
    wheel: 5,
    skirt: 2,
    wideF: 75,
    wideR: 100
  }], ["Ветер", "duration", {
    wing: 2,
    rear: 2,
    vinyl: 2
  }]]],
  ph = {
    start: "Разгон до 100 км/ч на 12% мощнее",
    grip: "Руль реагирует на 20% быстрее",
    brake: "Выход из дрифта на 18% быстрее",
    charge: "Ещё 1 км/ч за чистый обгон в пределах лимита",
    duration: "Скорость после обгона держится на 20% дольше"
  };
Mi.forEach((n, t) => {
  n.push(...Kf(t)), n.length = $n[t].count;
});
// The parallel model shares the tier’s kit offers, never its purchase flags.
for (const baseId of tn) Mi.push(Mi[baseId])
var Rl = [450, 650, 850, 400, 550, 750, 850, 950, 1100],
  ys = (n, t) => !!((n.kits || 0) & 1 << t),
  td = (n, t) => Object.fromEntries(Mi[n].filter((e, i) => ys(t, i)).map(e => [e[1], !0]));
function Ah(n, t, e) {
  if (!Mi[t]?.[e] || ys(n, e)) return !1;
  let {
    cf: i = [],
    complete: s,
    ...r
  } = Mi[t][e][2];
  s && (n.cf = {}), Object.assign(n, r);
  for (let o of i) n.cf[o] = !0;
  return go(n, t), n.kits = (n.kits || 0) | 1 << e, !0;
}
var Bl = {
    color: "Краска",
    arches: "Арки",
    fenders: "Крылья",
    carbon: "Карбон",
    hood: "Капот",
    wing: "Спойлер",
    front: "Передний бампер",
    rear: "Задний бампер",
    wheel: "Диски",
    skirt: "Пороги",
    vinyl: "Винил",
    light: "Фары",
    tune: "Двигатель",
    susp: "Подвеска",
    brakes: "Стабилизация"
  },
  xo = Object.keys(Bl),
  hx = 15,
  en = (n, t) => Math.max(0, Math.min(3, Number(n.grades?.[t]) || 0)),
  ti = n => Math.min($n[n.modelId]?.limit || hx, xo.reduce((t, e) => t + en(n, e), [1, 2, 4, 8, 16, 32, 64, 128, 256].filter(t => n.kits & t).length * 4)),
  vo = (n, t) => [150, 350, 600][en(n, t)],
  Ms = (n, t) => xo.includes(t) && $n[n.modelId].allowed(t) && en(n, t) < 3 && ti(n) < $n[n.modelId].limit;
function ed(n, t, e = !1) {
  return !Ms(n, t) || e && (en(n, t) > 0 || xo.indexOf(t) >= 12) ? !1 : (n.grades = {
    ...n.grades,
    [t]: en(n, t) + 1
  }, !0);
}
function nd(n) {
  return n.grades || (n.grades = {
    tune: n.tune || 0,
    brakes: n.brakes || 0,
    susp: n.susp || 0
  }), n;
}
var id = (n, t) => t + 1 + Math.floor((n.number - 1) * .55);
var mh = ["#ffca05", "#ff6417", "#f32328", "#ea3184", "#9144ec", "#244df4", "#039bfd", "#11d2c2", "#78ce35", "#fbfbfb", "#9198a1", "#323642", "#111216"],
  gh = ["Солнечный", "Мандарин", "Чили", "Малина", "Ультрафиолет", "Ультрамарин", "Лазурь", "Бирюза", "Лайм", "Жемчуг", "Серебро", "Графит", "Оникс"],
  Ei = n => {
    let {
      color: t,
      hood: e,
      wing: i,
      front: s,
      rear: r,
      skirt: o,
      wheel: a
    } = ie[n];
    return {
      modelId: n,
      ...ho(n),
      ...(collection[n] ? {wideF:0,wideR:0,formF:0,formR:0,fenderF:0,fenderR:0,cf:{},hood:0} : {}),
      color: t,
      hood: collection[n] ? 0 : e,
      wing: i,
      front: collection[n] ? 0 : s,
      rear: collection[n] ? 0 : r,
      skirt: collection[n] ? 0 : o,
      wheel: a,
      finish: 0,
      height: 0,
      neon: 0,
      light: 0,
      vinyl: n === 8 ? 1 : 0,
      tune: 0,
      brakes: 0,
      susp: 0
    };
  },
  On = [["color", "paint", "Краска", [], [-.861, .189]], ["arches", "arches", "Арки", [], [-1.137, .162]], ["fenders", "fender", "Крылья", [], [-1.223, .281]], ["carbon", "carbon", "Карбон", [], [-.79, .321]], ["hood", "hood", "Капот", ["Заводской", "Жабры", "Воздухозаборник", "Двойные каналы"], [-.48, .433, 1]], ["wing", "wing", "Спойлер", ["Без спойлера", "Лип", "Спорт", "GT", "Аэро", "Двойное крыло"], [-2.4, .224, 1]], ["front", "front", "Передний бампер", ["Заводской", "Стрит", "Аэро", "Трек"], [-.532, .139, 1]], ["rear", "rear", "Задний бампер", ["Заводской", "Спорт", "Диффузор", "Квадро"], [-2.668, .16, 1]], ["wheel", "wheel", "Диски", ["Титан", "Графит", "Сетка", "Бронза", "Серия R", "Классика", "Стальные"], [-1.27, .124, 1]], ["skirt", "skirt", "Пороги", ["Заводские", "Спорт", "Лезвие", "Расширенные"], [-1.638, .135, 1]], ["vinyl", "vinyl", "Винил", ["Без винила", "Чёрные полосы", "Белые полосы", "Контур", "Спринт"], [-1.062, .37]], ["light", "light", "Фары", ["Ксенон", "Янтарь", "Лёд", "Плазма"], [-.272, .227, 1]], ["perf", "tune", "Техника", [], [-.805, .214]]],
  Ar = [0, 200, 500, 1e3, 1800, 3e3],
  od = n => Ar.filter(t => n >= t).length;
function mr(n, t) {
  let e = ie[n].base,
    i = ti(t),
    s = i / 5;
  return [e[0] + i, e[1] + s, e[2] + s, e[3] + s];
}
function createRace(mode, stats, level, idPlayer, build, idRival, challenge) {
  const a = dimensions(idPlayer, build, ie[idPlayer])
  const b = dimensions(idRival, Ei(idRival), ie[idRival])
  const p = pilot(1.905, a.reach, a.mirror, td(idPlayer, build))
  const r = pilot(-1.905, b.reach, b.mirror)
  const plan = { queue: [], travel: 0, speed: 18 + Math.random()*3, scale: ae(stats[0]/210,1,1.48) }
  const traffic = []
  for (let i=0; i<trafficCount; i++) traffic.push(road.spawn(plan,traffic.at(-1)?.d ?? 24))
  return {
    plan, mode, stats, level, build: ti(build), p, r, traffic, challenge,
    clearance: {
      left: 8.353-a.width, botLeft: 8.353-b.width,
      hitX: .904+a.width, hitZ: 2.085+a.length, botX: .904+b.width, botZ: 2.085+b.length,
      pairX: a.width+b.width, pairZ: a.length+b.length
    },
    rival: idRival, mirrors: p.mirrors,
    bossLimit: challenge ? id(challenge, ie[challenge.entry].base[0]) : stats[0],
    elapsed: 0, top: 0, passed: 0, close: 0, combo: 0, comboTime: 0,
    gas: 0, brake: false, accelerating: false, rivalBoost: false,
    shake: 0, aiDelay: 0, aiGoal: -1.905, won: false, done: false, crashes: 0, aiFinish: 0
  }
}
function fd(n) {
  let t = n.mode === "free",
    e = +(n.top >= 180) + +(n.close >= 5) + 1;
  return !t && !n.won ? {
    xp: 2,
    money: 0
  } : {
    xp: (t ? 28 : 120) + e * 13 + n.close * 4 + (n.won && n.mode === "boss" ? 100 : 0),
    money: 0
  };
}
var vh = 180,
  pe = () => (vh = Math.imul(vh, 1664525) + 1013904223 >>> 0) / 4294967296,
  Rn = n => Math.sin(n / 106) * 16 + Math.sin(n / 61) * 4.65,
  dd = n => -Math.atan((Rn(n + 1) - Rn(n - 1)) * .5),
  Es = (n, t, e = 0, i = 0) => (n.position.set(Rn(t) + e, i, -t), n.rotation.y = dd(t), n),
  Pl = Re(128, 128, n => {
    let t = n.createRadialGradient(64, 64, 0, 64, 64, 64);
    t.addColorStop(0, "#fff"), t.addColorStop(.14, "#fffa"), t.addColorStop(.4, "#fff4"), t.addColorStop(1, "#fff0"), n.fillStyle = t, n.fillRect(0, 0, 128, 128);
  });
function px() {
  return Re(4096, 1024, (n, t, e) => {
    let i = n.createLinearGradient(0, 0, 0, e);
    for (let [r, o] of [[0, "#183058"], [.18, "#5478b1"], [.31, "#af97b4"], [.407, "#ffc397"], [.45, "#ff8b67"], [.52, "#743e62"], [1, "#1b243d"]]) i.addColorStop(r, o);
    n.fillStyle = i, n.fillRect(0, 0, t, e);
    let s = n.createRadialGradient(t * .513, 412, 11, t * .513, 412, 375);
    s.addColorStop(0, "#fff8c1"), s.addColorStop(.2, "#ffbd7dba"), s.addColorStop(1, "#feac8700"), n.fillStyle = s, n.fillRect(0, 0, t, e), n.fillStyle = "#fffbda", n.beginPath(), n.arc(t * .513, 412, 27, 0, Bt * 2), n.fill();
    for (let r = 0; r < 630; r++) {
      let o = pe() * t,
        a = 100 + pe() * 331;
      n.fillStyle = pe() < .4 ? "#ffe9c91c" : "#77557d13", n.beginPath(), n.ellipse(o, a, pe() * 136, pe() * 3.2, 0, 0, Bt * 2), n.fill();
    }
    for (let r = 0; r < 3; r++) {
      let o = 483 + r * 21;
      n.fillStyle = ["#a66b8244", "#926a85aa", "#686080aa"][r], n.beginPath();
      for (let a = 0; a < t; a += 3) n.lineTo(a, o - 22 * Math.sin(a / 114 + r * 3) - 14 * Math.sin(a / 51) - 6 * Math.sin(a / 17) - 3 * pe());
      n.lineTo(t, e), n.lineTo(0, e), n.fill();
    }
    for (let r = 0; r < 3; r++) for (let o = 0; o < t;) {
      let a = 7 + pe() * 27,
        c = pe() ** 3 * 109 + 27,
        l = 525 - c + r * 13;
      n.fillStyle = ["#875c73", "#564964", "#2c324d"][r], n.fillRect(o, l, a, e - l), pe() < .4 && n.fillRect(o + a * .26, l - 6, a * .55, 9), pe() < .25 && (n.fillRect(o + a * .39, l - 16, 1, 16), n.fillStyle = "#ff5a53", n.fillRect(o + a * .39, l - 16, 1.4, 1.4));
      for (let h = 2; h < a - 1; h += 3) for (let u = 3; u < c; u += 4) pe() > .54 && (n.fillStyle = pe() < .36 ? "#ffd499ad" : "#cad4ff66", n.fillRect(o + h, l + u, 1.3, 1));
      o += a + pe() * 13;
    }
  });
}
function Ax() {
  return Re(1024, 1024, (n, t, e) => {
    let i = n.createImageData(t, e);
    for (let s = 0; s < t * e; s++) {
      let r = s % t,
        o = s / t | 0,
        c = 48 + ((pe() - .5) * 36 + Math.sin(r * .107) * 2 + Math.cos(r * .054) * 2 + Math.sin(o * .08) * .9) + 6 * Math.cos((r - 512) * Bt / 58);
      i.data.set([c, c + 3, c + 12, 255], s * 4);
    }
    n.putImageData(i, 0, 0);
    for (let s = 0; s < 180; s++) n.fillStyle = "#110d190e", n.fillRect(Math.floor(pe() * t), pe() * e, pe() * 3 + 1, pe() * 264);
    for (let s = -2; s <= 2; s++) n.fillStyle = Math.abs(s) === 2 ? "#ffcd56" : "#dddce4", n.fillRect(508 + s * 227, 0, 8, Math.abs(s) === 2 ? e : 352);
    for (let s of [18, 995]) n.fillStyle = "#1b1b20", n.fillRect(s, 0, 12, e), n.fillStyle = "#aaa9b6", n.fillRect(s + 14, 0, 3, e);
    n.fillStyle = "#130e182b", n.fillRect(0, 6, t, 2);
  });
}
function mx() {
  return Re(512, 1024, (t, e, i) => {
    t.fillStyle = "#1a2137", t.fillRect(0, 0, e, i);
    for (let s = 0; s < i; s += 20) for (let r = 0; r < e; r += 16) {
      let o = pe();
      t.fillStyle = o > .93 ? "#f4c38e" : o > .79 ? "#9cb4d5" : o > .6 ? "#445377" : "#252e47", t.fillRect(r + 1, s + 1, 13, 13), t.fillStyle = "#232840bf", t.fillRect(r + 7, s, 1, 18);
    }
  });
}
function pd(n, t) {
  vh = 520;
  let e = new cs(),
    i = new Ve(61, 1, .08, 590);
  e.environment = t, e.environmentIntensity = .617, e.fog = new Gr(13801888, .00445);
  let s = new gi(16763800, 2.69);
  s.position.set(-5, 9, -11), e.add(s), s = new gi(10930687, 1.06), s.position.set(1, 6, 6), e.add(s);
  let r = Le(e, new hs(396, 396, 588, 128, 1, !0), re(16777215, {
    map: px(),
    fog: !1,
    toneMapped: !1
  }));
  r.rotation.y = 0;
  let o = Kt(15790335, .636, .115, {
      map: Ax()
    }),
    a = Kt(6580096, .58, .21),
    c = Kt(4277337, .32, .7),
    l = re(16761485),
    h = re(16774365),
    u = re(16726365),
    f = re(7072767),
    d = mx(),
    m = [14400967, 9015981, 4607592, 7106698].map(j => re(j, {
      map: d
    })),
    g = re(16770751, {
      map: Pl,
      transparent: !0,
      opacity: .61,
      depthWrite: !1,
      blending: Un
    }),
    A = [],
    p = Re(512, 64, (j, Z, tt) => {
      j.fillStyle = "#535263", j.fillRect(0, 0, Z, tt), j.fillStyle = "#bcc2cd", j.fillRect(0, 1, Z, 5), j.fillRect(0, 31, Z, 10), j.fillStyle = "#32313c", j.fillRect(0, 43, Z, 5), j.fillRect(1, 3, 3, tt), j.fillStyle = "#fcba44", j.fillRect(22, 20, 19, 6);
    }),
    b = re(16777215, {
      map: p
    }),
    E = ["ПОРТ   ↗", "ЦЕНТР   ↑", "БЕРЕГ   ↑", "ФИНИШ", "СТАРТ"].map((j, Z) => re(16777215, {
      map: Re(768, 128, (tt, yt, ut) => {
        if (tt.fillStyle = Z > 2 ? "#10131c" : "#144862", tt.fillRect(0, 0, yt, ut), tt.strokeStyle = Z > 2 ? "#ffe132" : "#a4e5e9", tt.lineWidth = 7, tt.strokeRect(4, 4, yt - 8, ut - 8), tt.fillStyle = Z > 2 ? "#ffdd22" : "#f4f3f8", tt.font = "italic 900 80px Arial", tt.textAlign = "center", tt.fillText(j, yt / 2, 93), Z > 2) for (let dt of [14, yt - 122]) for (let Mt = 0; Mt < 5; Mt++) for (let K = 0; K < 5; K++) (Mt + K) % 2 === 0 && tt.fillRect(dt + Mt * 21, K * 21 + 12, 21, 21);
      })
    })),
    x = re(16764073, {
      map: Pl,
      transparent: !0,
      opacity: .122,
      depthWrite: !1,
      blending: Un
    });
  for (let j = -120; j < 3360; j += 120) {
    let Z = de(e);
    A.push({
      start: j,
      g: Z
    }), Pt(Z, o, 1, 48, (tt, yt) => [Rn(j + 120 * yt) + 17.2 * (tt - .5), 0, -j - 120 * yt], (tt, yt, ut) => [yt, 9 * ut]);
    for (let tt of [-1, 1]) {
      Pt(Z, b, 1, 32, (ut, dt) => [Rn(j + 120 * dt) + tt * (8.41 + .207 * ut), ut * 1.04, -j - 120 * dt], (ut, dt, Mt) => [Mt * 11, dt]), Pt(Z, c, 1, 32, (ut, dt) => [Rn(j + 120 * dt) + tt * (8.62 + .31 * ut), 1.04, -j - 120 * dt]), Pt(Z, c, 1, 32, (ut, dt) => [Rn(j + 120 * dt) + tt * 8.789, 1 + ut * .88, -j - 120 * dt]);
      for (let ut = 0; ut < 4; ut++) {
        let dt = j + ut * 30,
          Mt = Es(de(Z), dt, tt * 8.872);
        _(Mt, c, 0, 4.35, 0, .151, 8.7, .151), _(Mt, c, -tt * 1.706, 8.611, 0, 3.54, .173, .24).rotation.z = -tt * .082, _(Mt, h, -tt * 2.85, 8.656, 0, 1.61, .083, .32), Le(Mt, new Oe(5, 2.53), g, -tt * 2.83, 8.59, .195), Le(Mt, new Oe(10.44, 17.1), x, -tt * 3.2, .018, 0).rotation.x = -Bt / 2;
        for (let K = 0; K < 3; K++) {
          let st = Es(de(Z), dt + K * 10, tt * 8.55);
          _(st, a, 0, 1.44, 0, .16, .941, .17), _(st, tt < 0 ? l : u, -tt * .162, 1.06, 0, .143, .132, .4);
        }
      }
      let yt = j >= 840 && j < 1440 || j >= 2280 && j < 2760;
      if (yt) {
        let ut = j + 42,
          dt = Es(de(Z), ut, tt * 10.4);
        _(dt, a, 0, 13, 0, 1.5, 26, 2.2), _(dt, f, -tt * .79, 13, 1.1, .19, 26, .17), _(dt, a, -tt * 5.2, 18.96, 0, 10.5, 1.423, 2.04);
        for (let Mt = -5; Mt <= 5; Mt++) if (Mt) {
          let K = ut + Mt * 10,
            st = [Rn(ut) + tt * 10.4, 24, -ut],
            wt = [Rn(K) + tt * 9.205, 1, -K];
          Wt(Z, a, [st, wt], .054);
        }
      }
      for (let ut = 0; ut < (yt ? 2 : 6); ut++) {
        let dt = 17 + pe() ** 2 * 67,
          Mt = j + pe() * 120,
          K = Rn(Mt) + tt * (yt ? 112 + pe() * 54 : 23 + pe() * 71),
          st = 10 + pe() * 17;
        _(Z, m[Math.floor(pe() * 4)], K, dt / 2 - 9, -Mt, st, dt, 12 + pe() * 18), _(Z, c, K, dt - 8, -Mt, st * .477, 3, st * .47), pe() > .4 && _(Z, ut % 2 ? f : u, K - tt * st * .504, dt - 11, -Mt, .23, .53, 10);
      }
    }
    if (j === 0 || j === 3e3 || j > 0 && j % 360 === 0) {
      let tt = j === 3e3 ? 3 : j === 0 ? 4 : j / 360 % 3,
        yt = Es(de(Z), j + (tt === 4 ? 15 : 0));
      for (let ut of [-1, 1]) _(yt, c, ut * 8.05, 3.7, 0, .252, 7.4, .32);
      _(yt, c, 0, 7.21, 0, 16.3, .526, .47), _(yt, c, 0, 5.727, 0, 16.3, .392, .47), Le(yt, new Oe(11, 1.85), E[tt], 0, 6.45, .29);
      for (let ut = -4; ut <= 4; ut++) _(yt, tt === 4 ? l : h, ut * 1.05, 5.394, .077, .59, .13, .15);
      if (tt > 2) for (let ut = 0; ut < 40; ut++) _(yt, ut % 2 ? h : c, (ut % 20 - 9.5) * .8, .008, ut < 20 ? -.4 : .4, .789, .013, .789);
    }
    In(Z);
  }
  function C(j) {
    let Z = new gn(),
      tt = Kt([13553877, 10696754, 6651301, 5003634, 13745043, 15066601, 4736601, 2190464][j % 8], .294, .386),
      yt = Kt(594719, .171, .544),
      ut = Kt(723985, .67, .12),
      dt = j % 3 === 0,
      Mt = j % 3 === 1,
      K = Kt(1513252, .295, .58),
      st = Kt(12174030, .233, .812),
      wt = re(16724036),
      Lt = Kt(8392227, .25, .23),
      vt = dt ? .975 : .916,
      Ft = dt ? 2.19 : Mt ? 2.265 : 2.08,
      ce = dt ? 1.67 : Mt ? 1.435 : 1.518,
      N = dt ? 1.865 : Mt ? 1.351 : 1.688,
      Zt = [[-Ft, .91, .61], [-Ft + .1, .969, .77], [-1.55, 1, .831], [-1, 1, .856], [0, .995, .91], [1, .994, .945], [Ft - .17, 1, .94], [Ft - .053, .984, .917], [Ft, .932, .84]],
      pt = [[0, .209], [.903, .21], [1, .299], [1, .64], [.954, .855], [.81, .94], [0, 1]];
    for (let L of [-1, 1]) {
      Pt(Z, tt, 6, Zt.length - 1, (z, J, $, ht) => {
        let [w, v, B] = Zt[ht],
          k = pt[$];
        return [L * vt * k[0] * v, k[1] * B, w];
      });
      for (let z of [0, Zt.length - 1]) {
        let [J, $, ht] = Zt[z];
        Qi(Z, tt, pt.map(w => [vt * w[0] * L * $, w[1] * ht, J]));
      }
      let nt = [[-1.21, .755, .835], [-.387, ce - .07, .693], [-.245, ce, .673], [N - .24, ce - .01, .663], [N, ce - .102, .69], [Ft - (Mt ? .405 : .14), .875, .806]];
      Pt(Z, yt, 4, nt.length - 1, (z, J, $, ht) => {
        let [w, v, B] = nt[ht];
        return [L * B * z, v - .041 * z * z, w + .041 * z * z];
      }), Pt(Z, yt, 1, nt.length - 1, (z, J, $, ht) => {
        let [w, v, B] = nt[ht];
        return [L * (z ? B : .84), z ? v - .041 : .773, w + .041];
      });
      for (let z of [0, 3, 4]) {
        let [J, $, ht] = nt[z],
          [w, v, B] = nt[z + 1];
        Wt(Z, tt, [[L * ht, $ - .04, J + .041], [L * B, v - .04, w + .041]], z === 4 ? .063 : .036);
      }
      Wt(Z, K, [[L * .852, .812, .323], [L * .686, ce - .033, .265]], .046), _(Z, tt, L * .69, ce - .019, (N - .57) / 2, .07, .092, N + .148, .03);
      for (let z = 0; z < 2; z++) _(Z, st, L * vt * .993, .711, .174 + z * .945, .019, .024, .151);
      _(Z, tt, L * (vt + .026), .942, -.824, .218, .106, .152, .036), _(Z, Lt, L * vt * .69, .738, Ft - .018, .518, .201, .117, .044);
      for (let z = 0; z < 2; z++) _(Z, wt, L * vt * .692, .774 - z * .073, Ft + .048, .435, .032, .011);
      _(Z, h, L * vt * .556, .698, Ft + .059, .117, .024, .009), _(Z, h, L * vt * .68, .613, -Ft, .476, .106, .06), _(Z, Lt, L * vt * .79, .343, Ft + .017, .229, .043, .039);
      for (let z of [-1, 1]) {
        let J = z * (Ft - .782);
        Yt(Z, ut, L * (vt - .087), .337, J, .337, .248, 24), Yt(Z, K, L * (vt + .042), .337, J, .237, .018, 24), $e(Z, st, L * (vt + .054), .337, J, .222, .012, 24);
        for (let $ = 0; $ < 4; $++) _(Z, st, L * (vt + .064), .337, J, .022, .429, .04).rotation.x = $ * Bt / 4;
      }
    }
    if (_(Z, tt, 0, ce, (N - .57) / 2, 1.38, .074, N + .171, .033), _(Z, tt, 0, .891, Ft - .154, 1.69, .097, .311, .041), _(Z, K, 0, .289, Ft, 1.692, .13, .087, .03), _(Z, st, 0, .63, Ft + .015, .497, .034, .045), _(Z, h, 0, .531, Ft + .018, .413, .094, .019), Yt(Z, st, -.526, .227, Ft, .053, .18, 12, "z"), Yt(Z, ut, -.526, .227, Ft + .095, .041, .013, 12, "z"), dt) for (let L of [-1, 1]) _(Z, c, L * .591, ce + .067, .603, .036, .088, 1.832);
    Mt || _(Z, tt, 0, ce - .044, N - .045, 1.453, .075, .237, .03), In(Z), Cl(Z, !1);
    let Ct = _(Z, re(16755986), 0, .76, Ft + .08, .27, .12, .038);
    return Ct.name = "turn", Ct.visible = !1, Z;
  }
  let M = Array.from({
      length: 8
    }, (j, Z) => C(Z)),
    D = Array.from({
      length: trafficCount
    }, (j, Z) => {
      let tt = M[Z % 8].clone();
      return e.add(tt), tt;
    }),
    F = de(e),
    S = de(e),
    y = re(16721978, {
      transparent: !0,
      map: Pl,
      blending: Un,
      opacity: .35,
      depthWrite: !1
    });
  for (let j of [F, S]) {
    Cl(j, !1);
    for (let Z of [-1, 1]) Le(j, new Oe(1.37, 3.8), y, Z * .686, .021, 2.495).rotation.x = -Bt / 2;
  }
  // Two short, fading tyre wakes for each car. No nitrous flames.
  const trails = [F,S].map(root => [-1,1].map(side => {
    const wake = Le(root,new Oe(.36, 2.85),re(0xced5df,{
      map:Pl, transparent:true, opacity:0, depthWrite:false
    }),side*.78,.038,2.88)
    wake.rotation.x=-Math.PI/2
    return wake
  }))
  let P, U, G
  function W(j, Z) {
    let tt = Kt(3159875, .225, .6),
      yt = Kt(726046, .121, .65),
      ut = Kt(1316896, .61, .104),
      dt = Math.min(ie[Z].height,j.height),
      Mt = dt - (collection[Z] ? .24 : .192),
      K = de(j.body),
      st = (wt, Lt, vt, Ft, ce, N, Zt) => {
        let pt = Le(K, new qr(1, 20, 14), wt, Lt, vt, Ft);
        return pt.scale.set(ce, N, Zt), pt;
      };
    st(tt, -.366, Mt, -.144, .128, .145, .143), st(yt, -.366, Mt + .015, -.069, .13, .073, .108), st(ut, -.366, Mt - .267, -.151, .208, .253, .124);
    for (let wt of [-1, 1]) {
      let Lt = [-.366 + wt * .156, Mt - .214, -.155],
        vt = [-.379 + wt * .139, .987 + Math.max(0, dt - 1.42) * .497, .264];
      Wt(K, ut, [Lt, [Lt[0] + wt * .054, Mt - .348, .093], vt], .054, !0), st(tt, ...vt, .042, .063, .043);
    }
    In(K);
  }
  function ot(j, Z, tt) {
    if (P) { fr(P.car,true); fr(U.car,true) }
    P = po(F,j,Z,false,true)
    U = po(S,Ei(tt),tt,false,true)
    P.car.rotation.y = U.car.rotation.y = Math.PI
    W(P,Z)
    W(U,tt)
    G = null
  }
  function Y(j, Z, tt, yt, ut) {
    let {
      p: dt,
      r: Mt,
      traffic: K,
      shake: wt
    } = j;
    for (let {
      start: pt,
      g: Ct
    } of A) Ct.visible = pt + 120 >= dt.d - 16 && pt < dt.d + 356;
    Es(F, dt.d, dt.x), F.rotation.y -= dt.sideSlip * .022, P.body.rotation.z = -dt.vx * .006;
    for(const [vehicle,driver] of [[P,dt],[U,Mt]]) for (let pt = 0; pt < 2; pt++) {
      let Ct = driver.mirrors[pt];
      if (!Ct) continue;
      let {
          pivot: L,
          origin: nt
        } = vehicle.mirrors[pt],
        z = pt === 0 ? 1 : -1,
        J = j.elapsed - Ct.time;
      if (L.visible = J < 1.4, !L.visible) continue;
      let $ = .07 - vehicle.body.position.y,
        ht = Math.sqrt(2 * (nt.y - $) / 9.81),
        w = Math.max(0, J - ht);
      L.position.set(nt.x + z * (.08 * J + .9 * Math.max(0, J - .45)), J < ht ? nt.y - 4.905 * J * J : $ + Math.max(0, w * (1.78 - 4.905 * w)), nt.z - (2.6 + Ct.speed * .105) * J - 4 * J * J), L.rotation.set(13 * J, z * 8 * J, z * 16 * J);
    }
    P.body.rotation.x = j.brake ? .021 : -j.gas * .009;
    for (let pt of [P, U]) for (let Ct of pt.wheels) Ct.spin.rotation.x -= (pt === P ? dt.speed : Mt.speed) * Z / .361 * Ct.s, Ct.a > 0 && pt === P && (Ct.frame.rotation.y = (Ct.s === 1 ? 0 : Bt) - dt.vx * .018);
    S.visible = j.mode !== "free" && Mt.d - dt.d < 299 && Mt.d > dt.d - 13, Es(S, Mt.d, Mt.x), S.rotation.y -= Mt.sideSlip * .022;
    for (let [pt, Ct] of D.entries()) {
      let L = K[pt];
      if (Ct.visible = L.d > dt.d - 15 && L.d < dt.d + 300, Ct.visible) {
        Es(Ct, L.d, L.x);
        let nt = Ct.getObjectByName("turn");
        if (nt.visible = !!L.signal && L.turn % .6 < .34, L.signal) {
          nt.position.x = .74 * L.signal;
          let z = ae((L.turn - 1) / 2);
          Ct.rotation.y -= L.signal * 11.43 * z * (1 - z) / Math.max(12, L.speed);
        }
      }
    }
    P.animate?.(dt.d, -.014 * (dt.vx - 1.8*dt.sideSlip), j.brake)
    U.animate?.(Mt.d, -.014 * (Mt.vx - 1.8*Mt.sideSlip), Mt.cool > .63)
    for (let k=0;k<2;k++) {
      const slip = (k ? Mt : dt).sideSlip
      for (const trail of trails[k]) {
        trail.material.opacity = ae((Math.abs(slip)-3)*.06)
        trail.rotation.z = .014 * slip
      }
    }
    y.opacity = j.brake ? .73 : .24, G === null && (G = dt.x), G += (dt.x - G) * (1 - Math.exp(-Z * 7));
    let Lt = Math.max(0, P.height - 1.34),
      vt = (ut ? 5.83 : 7.54) + Lt * .87,
      Ft = dt.speed / 78,
      ce = ut ? 9 : 13,
      N = wt * .13,
      Zt = tt / yt < 1 ? .75 : 0;
    ut && tt / yt < .69 && (Zt = 1.04), i.position.set(Rn(dt.d) - Math.tan(-dd(dt.d)) * vt + G + (pe() - .5) * N, (ut ? 2.29 : 3.37) + Zt + Lt * .63 + (pe() - .5) * N, -dt.d + vt + Zt), i.lookAt(Rn(dt.d + ce) + dt.x * .76, ut ? .34 : .24, -dt.d - ce), r.position.copy(i.position), r.position.y -= 8, i.aspect = tt / yt, i.fov = (ut ? 54 : 51) + Ft * 10 + (dt.bonus * .36) + Zt * 15, i.updateProjectionMatrix(), n.render(e, i);
  }
  return {
    draw: Y,
    reset: ot
  };
}
const Dl = ie.map(({id}) => "/racer-v6/cars/"+id+".webp?v=4")
var Dt = n => document.getElementById(n),
  Ee = (n, t) => Dt(n).innerHTML = t,
  ei = () => $n[ct.selected],
  xd = window.frameElement?.dataset,
  Mh = xd?.pupil || "",
  legacyKey = "mindcrafti.racer.6" + (Mh ? ".preview." + Mh : ""),
  Ch = legacyKey + ".drift",
  xx = Mh ? JSON.parse(xd.submitted || "[]") : [],
  vd = () => ({
    cars: ie.map((n, t) => Ei(t)),
    selected: tn[0],
    cleared: 0,
    cash: 0,
    xp: 0,
    wins: 0,
    races: 0,
    best: 0,
    sound: !0,
    boss: 0,
    near: !1
  }),
  ct = vd();
try {
  Object.assign(ct, JSON.parse(localStorage.getItem(Ch) ?? localStorage.getItem(legacyKey)) || {});
} catch {}
var Eh = new Set(ct.claimed || []),
  Nl = 0;
for (let n of xx) Eh.has(n) || (Eh.add(n), Nl += 150);
ct.claimed = [...Eh];
ct.cash += Nl;
ct.cars = ie.map((n, t) => nd(ct.cars[t] ? wl(ct.cars[t], t) : Ei(t)));
_f(ct);
for (let [n, t] of ct.cars.entries()) {
  let e = $n[n];
  go(t, n);
  for (let i = e.count; i < Rl.length; i++) ys(t, i) && (t.kits &= ~(1 << i));
  for (let i of xo) !e.allowed(i) && en(t, i) && delete t.grades[i];
}
var Hn = Ue[ct.cleared] || Ue.at(-1),
  Zi = !1,
  bo = () => {
    try {
      localStorage.setItem(Ch, JSON.stringify(ct));
    } catch {
      Mn("Сохранение в этом браузере отключено");
    }
  },
  Ae = () => ct.cars[ct.selected],
  Qn = () => od(ct.xp),
  Ne = qf();
Ne.enable(ct.sound);
var Xi;
try {
  Xi = new El({
    canvas: Dt("render"),
    antialias: !0,
    alpha: !0,
    powerPreference: "high-performance"
  });
} catch {
  throw Ee("startup", "<small>Для запуска нужен WebGL 2. Включите аппаратное ускорение в браузере.</small>"), Error("WebGL 2 required");
}
Xi.toneMapping = Ua;
Xi.toneMappingExposure = 1.01;
Xi.debug.checkShaderErrors = !1;
var Sh,
  le,
  Ll,
  Ji = 0,
  Je = "boss",
  Vn = "garage",
  ke = "",
  Gn = !1,
  qt,
  Vi = 0,
  bs = 0,
  Yi = 0,
  Ad,
  Th = "",
  Ul = 0,
  Ih = matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0,
  Si = !1,
  ws = null,
  vr = 0,
  bh;
// Tilt steering. Roll comes from the gravity vector, so it also works when the phone is held upright.
// Tilt steering. Roll comes from the gravity vector, so it also works when the phone is held upright.
var tiltSeen = !1,
  tiltAsking = !1,
  tiltRaw = 0;
function tiltWindows() {
  let n = [window];
  try {
    window.parent !== window && window.parent.document && n.push(window.parent);
  } catch {}
  return n;
}
function tiltAngle() {
  let n = window.parent;
  // The page turns the game itself while the phone reports portrait.
  if (n.innerHeight > n.innerWidth) return window.frameElement?.closest(".racer-flip") ? 270 : 90;
  return ((n.screen.orientation?.angle ?? n.orientation ?? 0) + 360) % 360;
}
function md(n) {
  if (!Si || n.beta == null || n.gamma == null) return;
  let t = n.beta * Math.PI / 180,
    e = n.gamma * Math.PI / 180,
    i = tiltAngle();
  let s = i === 90 ? Math.sin(t) : i === 270 ? -Math.sin(t) : (i === 180 ? -1 : 1) * Math.cos(t) * Math.sin(e);
  tiltRaw = Math.asin(Math.max(-1, Math.min(1, s))) * 180 / Math.PI;
  tiltSeen || (tiltSeen = !0, clearTimeout(bh));
  ws === null && (ws = Math.max(-12, Math.min(12, tiltRaw)));
  let r = tiltRaw - ws;
  vr = Math.sign(r) * ae((Math.abs(r) - 2) / 18);
}
function tiltOff() {
  clearTimeout(bh);
  Si = !1;
  vr = 0;
  for (let n of tiltWindows()) n.removeEventListener("deviceorientation", md);
  kl();
}
async function tiltOn() {
  if (Si || tiltAsking) return;
  tiltAsking = !0;
  let n = setTimeout(() => tiltAsking = !1, 8e3);
  try {
    // iOS asks the person once; this must start inside a tap.
    let t = tiltWindows().map(i => i.DeviceOrientationEvent).filter(i => typeof i?.requestPermission == "function").map(i => i.requestPermission());
    if (t.length && !(await Promise.allSettled(t)).some(i => i.value === "granted")) throw Error("permission");
    if (Vn !== "race") return;
    ws = null;
    vr = 0;
    tiltSeen = !1;
    Si = !0;
    for (let i of tiltWindows()) i.addEventListener("deviceorientation", md);
    bh = setTimeout(() => {
      Si && !tiltSeen && (tiltOff(), Mn("Датчик недоступен. Используй стрелки."));
    }, 1900);
  } catch {
    Mn("Нет доступа к наклону. Используй стрелки.");
  } finally {
    clearTimeout(n);
    tiltAsking = !1;
    kl();
  }
}
function Rh() {
  ct.tilt = !Si;
  bo();
  Si ? tiltOff() : tiltOn();
}
function startRace() {
  Id();
  Vn === "race" && Ih && window.DeviceOrientationEvent && ct.tilt === true && tiltOn();
}
var Cs = new Set(),
  xr = new Map(),
  Wn = n => n.toLocaleString("ru-RU"),
  Ql = n => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0") + "." + String(Math.floor(100 * (n % 1))).padStart(2, "0"),
  gr = (n, t, e) => '<button class="sq" data-act="' + n + '" title="' + e + '" aria-label="' + e + '">' + Te(t) + "</button>",
  Me = (n, t, e = "action") => '<button class="' + e + '" data-act="' + n + '">' + t + "</button>",
  Ie = (n, t) => '<div class="item"><span>' + n + "</span><b>" + t + "</b></div>",
  yd = n => '<div class="progress"><div style="width:' + ae(n, 0, 100) + '%"></div></div>';
function Mn(n) {
  clearTimeout(Ad), Dt("toast").textContent = n, Dt("toast").className = "up", Ad = setTimeout(() => Dt("toast").className = "", 2100);
}
// Race sharpness: start close to the screen's own resolution, step down only if that really helps the frame rate.
// Race sharpness: start close to the screen's own resolution, step down only if that really helps the frame rate.
var sharp = 2.5,
  sharpFrames = 0,
  sharpTime = 0,
  sharpBefore = 0,
  sharpDone = !1;
function raceSharp() {
  return Math.max(1, Math.min(window.devicePixelRatio || 1, sharp, Math.sqrt(3e6 / (bs * Yi))));
}
function watchSharp(n) {
  if (sharpDone || n <= 0 || n > .08) return;
  // The first frames after a change compile shaders and resize buffers.
  if (++sharpFrames <= 30) return;
  if (sharpTime += n, sharpFrames < 90) return;
  let t = sharpTime / 60;
  sharpFrames = 0;
  sharpTime = 0;
  if (sharpBefore && t > sharpBefore * .92) {
    sharp = Math.min(2.5, sharp + .4);
    sharpDone = !0;
    Ki();
    return;
  }
  if (t < .0195) {
    sharpBefore = 0;
    return;
  }
  if (sharp <= 1.3) {
    sharpDone = !0;
    return;
  }
  sharpBefore = t;
  sharp = Math.max(1.3, raceSharp() - .4);
  Ki();
}
function Ki() {
  if (le) {
    if (bs = innerWidth, Yi = innerHeight, Xi.setPixelRatio(Vn === "garage" ? Math.min(2.5, Math.max(1, Math.sqrt(334e4 / (bs * Yi)))) : raceSharp()), Xi.setSize(bs, Yi, !1), Object.assign(Dt("render").style, {
      width: bs + "px",
      height: Yi + "px"
    }), ws = null, vr = 0, Vn === "garage" && !Gn) for (let n of ["tabs", "options"]) Dt(n).querySelector(".active")?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant"
    });
    le.resize(bs, Yi, Gn ? Yi : ke === "special" || ke === "demo" ? Dt("showroom").querySelector(".lookBar").getBoundingClientRect().top : Dt("panel").getBoundingClientRect().top, Gn);
  }
}
addEventListener("resize", Ki);
document.addEventListener("fullscreenchange", Ki);
function kl() {
  let n = gr("sound", ct.sound ? "sound" : "mute", ct.sound ? "Выключить звук" : "Включить звук");
  Ee("sound", n + gr("help", "help", "Управление") + (document.fullscreenEnabled ? gr("expand", "expand", "На весь экран") : "")), Ee("raceButtons", (Ih && window.DeviceOrientationEvent ? gr("tilt", "rotate", Si ? "Отключить наклон" : "Управлять наклоном") : n) + gr("near", "camera", "Сменить вид") + gr("pause", "pause", "Пауза")), document.querySelector("[data-act=tilt]")?.classList.toggle("isOn", Si);
}
function To() {
  let n = Qn(),
    t = Ar[n],
    e = ct.xp - Ar[n - 1];
  Ee("xp", "<b>" + n + "</b><div><label><strong>Уровень " + n + "</strong> " + ct.xp + (t ? " / " + t : "") + " XP</label>" + yd(t ? 100 * e / (t - Ar[n - 1]) : 100) + "</div>"), Ee("cash", '<span class="coin">C</span>' + Wn(ct.cash));
}
function Md() {
  let n = ie[ct.selected],
    t = mr(ct.selected, Ae());
  Ee("num", "<b>" + String(garageOrder.indexOf(ct.selected) + 1).padStart(2, "0") + "</b> &nbsp;/&nbsp; " + ie.length), Ee("name", n.name), Ee("type", "<b>" + n.rank + "</b>" + n.type), Ee("careerBtn", Te("cup") + "Карьера <b>" + ct.cleared + "/" + Ue.length + "</b>");
  let e = ti(Ae());
  Ee("stats", ["Макс. скорость", "Разгон", "Управление", "Выход из дрифта"].map((i, s) => '<div class="stat"><div><span>' + i + "</span><b>" + Wn(t[s]) + (s === 0 ? " <small>км/ч</small>" : "") + "</b></div>" + yd(s ? t[s] : t[0] / 3.35) + "</div>").join(""));
}
var gd = {
    caliper: ["Красные", "Жёлтые", "Синие", "Графит"],
    finish: ["Глянец", "Матовая", "Хром", "Сатин"],
    neon: ["Без неона", "Лазурный", "Фиолетовый", "Красный", "Зелёный", "Оранжевый"],
    height: ["Стандарт", "Низкая", "Высокая"]
  },
  Ed = [["Стандарт", 0, 0], ["Широкие", 75, 0], ["Экстрим", 125, 1]];
function Bh() {
  let n = ei();
  n.allowed(On[Ji][0]) || (Ji = 8);
  let t = Ae(),
    [e, i, s, r] = On[Ji],
    o = "",
    a = ["fenders", "carbon"].includes(e);
  Dt("options").classList.toggle("kit", a), e === "arches" ? o = Ed.slice(0, n.arches).map(([u, f, d], m) => {
    let g = t.wideF === f && t.wideR === f && (!f || t.formF === d && t.formR === d);
    return '<button class="choice ' + (g ? "active" : "") + '" aria-pressed="' + g + '" data-arches="' + m + '">' + u + "</button>";
  }).join("") : a ? o = Ff(e, t, Te, n) : e === "color" ? (o = mh.map((u, f) => '<button class="swatch ' + (f !== 0 && f !== 1 && f !== 7 && f !== 8 && f !== 9 && f !== 10 ? "dim " : "") + (u === t.color ? "active" : "") + '" title="' + gh[f] + '" aria-label="' + gh[f] + '" data-color="' + u + '" style="--sw:' + u + '">' + (u === t.color ? Te("check") : "") + "</button>").join(""), o += '<label class="custom ' + (mh.includes(t.color) ? "" : "active") + '" title="Свой цвет">' + Te("plus") + '<input id="customColor" type="color" aria-label="Свой цвет" value="' + t.color + '"></label>') : e === "perf" ? o = ["tune", "susp", "brakes"].map((u, f) => {
    if (!n.allowed(u)) return "";
    let d = en(t, u),
      m = vo(t, u);
    return '<button class="upgrade" data-up="' + u + '"><span>' + ["Двигатель", "Подвеска", "Стабилизация"][f] + (d ? " ✓" : "") + " <em>" + d + "/3</em><small>" + ["+1 км/ч и +0,2 ко всем", "+1 км/ч и +0,2 ко всем", "+1 км/ч и +0,2 ко всем"][f] + "</small></span><b>" + (Ms(t, u) ? Wn(m) + " C" : "МАКС.") + "</b></button>";
  }).join("") : (o = r.map((u, f) => n.fields[e].includes(f) ? '<button class="choice ' + (t[e] === f ? "active " : "") + (/арбон|Carbon/.test(u) ? "carbon" : "") + '" data-choice="' + f + '">' + (t[e] === f ? Te("check") : "") + u + "</button>" : "").join(""), e === "hood" && n.carbon.includes("hood") && (o += '<button class="choice carbon ' + (t.cf.hood ? "active" : "") + '" data-carbon="hood">' + (t.cf.hood ? Te("check") : "") + "Карбон</button>"));
  let c = {
    color: "finish",
    light: "neon",
    wheel: "height"
  }[e];
  if (c && n.allowed(c)) {
    let u = t[c] || 0,
      f = gd[c][u],
      d = c === "height" ? "Посадка" : c === "finish" ? "Покрытие" : "Неон";
    o += '<button class="extra" data-extra="' + c + '" title="' + d + ' \xB7 сменить">' + Te("rotate") + "<span><small>" + d + "</small>" + f + "</span></button>";
  }
  e === "wheel" && n.allowed("caliper") && (o += '<button class="extra" data-extra="caliper">' + Te("rotate") + "<span><small>Суппорты</small>" + gd.caliper[t.caliper || 0] + "</span></button>"), e !== "perf" && (en(t, e) || !["arches", "fenders"].includes(e)) && Ms(t, e) && (o += '<button class="choice levelBuy" data-up="' + e + '">Ур. ' + (en(t, e) + 1) + " \xB7 " + vo(t, e) + " C</button>");
  for (let u of Dt("tabs").querySelectorAll("[data-tab]")) {
    let f = On[u.dataset.tab][0];
    u.classList.toggle("earned", f === "perf" ? ["tune", "susp", "brakes"].some(d => en(t, d)) : !!en(t, f));
  }
  let l = Dt("looksTab");
  l || (l = document.createElement("button"), l.id = "looksTab", l.className = "tab", l.dataset.special = "0", l.innerHTML = Te("tune") + "Комплекты", Dt("tabs").append(l)), l.hidden = !n.count, l.classList.toggle("earned", !!t.kits);
  let h = Dt("options").scrollLeft;
  Ee("options", o), Dt("options").scrollLeft = h;
}
function ji() {
  le.rebuild(Ae(), ct.selected), Md(), Bh(), bo();
}
function bi() {
  let n = le.auto;
  Ee("rotate", Te("rotate") + "360\xB0"), Dt("rotate").classList.toggle("active", n), Ee("photo", Te("camera") + "Обзор"), Ee("reset", Te("reset") + "Сброс"), Ee("back", Te("close")), Dt("back").title = "Назад в гараж", Dt("rotate").title = "Вращать автоматически", Dt("reset").title = "Сбросить внешний тюнинг";
}
function qi(n, t = !0) {
  ei().allowed(On[n][0]) || (n = 8), Ji = n, le.auto = !1, bi(), [...Dt("tabs").querySelectorAll("[data-tab]")].forEach((i, s) => {
    i.hidden = !ei().allowed(On[s][0]), i.classList.toggle("active", s === n), i.setAttribute("aria-pressed", s === n);
  }), t && (le.view(...On[n][4]), Dt("tabs").children[n].scrollIntoView({
    block: "nearest",
    inline: "nearest",
    behavior: "smooth"
  })), Dt("options").replaceChildren(), Dt("options").scrollLeft = 0, Bh(), le.resize(bs, Yi, Dt("panel").getBoundingClientRect().top, !1);
  let e = Dt("options").querySelector(".active");
  e && e.scrollIntoView({
    block: "nearest",
    inline: "nearest"
  });
}
Ee("tabs", On.map(([n, t, e], i) => '<button class="tab" data-tab="' + i + '">' + Te(t) + e + "</button>").join(""));
for (let [n, t] of ["left", "right"].entries()) document.querySelectorAll(".select [data-act=prev],.select [data-act=next]")[n].innerHTML = Te(t);
for (let n of ["tabs", "options"]) Dt(n).addEventListener("wheel", t => {
  Math.abs(t.deltaY) > Math.abs(t.deltaX) && (Dt(n).scrollLeft += t.deltaY, t.preventDefault());
}, {
  passive: !1
});
Ee("fleetButton", Te("collection") + "Все машины <b>" + ie.length + "</b>");
Ee("miniFleet", Te("collection") + "Все авто");
var Eo = -1;
function Sd() {
  let n = garageOrder.map(i => ie[i]).filter(i => Eo === -1 || i.family === Eo),
    t = ["Все", "Городские", "Спортивные", "Внедорожные"].map((i, s) => {
      let r = s - 1,
        o = ie.filter(a => r < 0 || a.family === r).length;
      return '<button data-family="' + r + '" aria-pressed="' + (Eo === r) + '">' + i + " <span>" + o + "</span></button>";
    }).join(""),
    e = n.map(i => {
      let s = i.id === ct.selected,
        r = mo(ct, i.id),
        o = careerTier(i.id),
        a = Ue[o - 1],
        c = o === ct.cleared + 1,
        l = r ? '<span class="picked">' + Te("check") + "</span>" : '<span class="locked">' + (c ? Te("cup") : vx) + " " + String(o).padStart(2, "0") + " \xB7 " + a.name + "</span>";
      return '<button class="carTile ' + (s ? "current" : c ? "nextPrize" : r ? "" : "unowned") + '" data-car="' + i.id + '" aria-label="' + (r ? "Выбрать " : "Босс " + o + " \xB7 ") + i.name + '"><span class="rankBadge">' + i.rank + "</span>" + l + '<img alt="" draggable="false" src="' + Dl[i.id] + '"><div class="tileInfo"><div><strong>' + i.name + "</strong><small>" + i.type + "</small></div>" + (r ? "<b>" + mr(i.id, ct.cars[i.id])[0] + " <small>км/ч</small></b>" : "") + "</div></button>";
    }).join("");
  ni("fleet", "Автопарк <small>" + (ct.cleared + 1)*2 + " / " + ie.length + "</small>", '<div class="fleetFilters">' + t + '<button class="careerLink" data-act="career">' + Te("cup") + " " + (ct.cleared === Ue.length ? "Реванш" : "Карьера") + '</button></div><div class="catalogue">' + e + "</div>");
}
var vx = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg>';
function ni(n, t, e, i = !0) {
  Dt("modal").classList.toggle("fleet", n === "fleet"), ke = n, Dt("overlay").hidden = !1, Ee("modal", (i ? '<button class="close sq" data-act="close" aria-label="Закрыть">' + Te("close") + "</button>" : "") + "<h2>" + t + "</h2>" + e), Dt("modal").scrollTop = 0, Cs.clear();
}
function wi() {
  ke = "", Dt("overlay").hidden = !0, Dt("modal").replaceChildren();
}
var ii = n => '<div class="actions">' + n + "</div>";
function bd(n, t) {
  let e = ie[n.car];
  return '<div class="prizeBanner" style="--paint:' + e.color + '"><img alt="" src="' + Dl[n.car] + '"><div><small>' + t + "</small><strong>" + e.name + "</strong><span>" + e.type + "</span></div></div>";
}
function Ss() {
  go(Ae(), ct.selected), ji();
}
var Vl = n => Math.min(6, 2 + n + Math.floor(careerTier(ct.selected) / 4)),
  fn,
  Fl = !1;
function wo(n) {
  if (!ei().count) return;
  ke !== "special" && (wi(), ke = "special", document.body.classList.add("trying"), Dt("showroom").hidden = !1, le.auto = !1, le.view(-.88, .21, 1));
  let e = ei().count;
  fn = (n + e) % e, Fl = !1;
  let i = Ae(),
    s = ct.selected,
    [r, o, a] = Mi[s][fn],
    c = ys(i, fn),
    l = c ? 0 : Rl[fn],
    h = JSON.parse(JSON.stringify(i));
  h.kits = (h.kits || 0) & ~(1 << fn), Ah(h, s, fn), le.rebuild(h, s);
  let u = Mi[s].map(([m,, g], A) => '<button data-special="' + A + '" class="' + (A === fn ? "pickedLook" : "") + '"><i style="background:' + (g.color || i.color) + '"></i>' + m + (ys(i, A) ? " ✓" : "") + "</button>").join(""),
    f = ti(h) - ti(i),
    d = Vl(Math.floor(fn / 3));
  Ee("showroom", '<div class="lookInfo"><small>' + ie[s].name + " / " + (a.complete ? "Полный обвес" : "Детали") + " \xB7 " + (fn + 1) + " из " + e + "</small><h2>" + r + "</h2><span>" + ph[o] + "</span><p>" + (a.complete ? "Заменит цвет, обвес, диски и отделку." : "Сохранит цвет и остальные детали.") + "</p><b>" + (c ? "Куплено" : "Уровень игрока " + d + " \xB7 " + l + " C") + '</b></div><div class="lookBar"><div class="lookList">' + u + '</div><div class="lookActions">' + Me("returnShop", "Назад") + (e > 1 ? Me("prevLook", "❮") + Me("nextLook", "❯") : "") + Me("compareLook", "До") + Me("spinLook", "360\xB0") + (l && Qn() < d ? '<button class="action" disabled>Нужен уровень ' + d + "</button>" : l <= ct.cash ? Me("fitKit", c ? "Применить" : "Купить за " + l + " C", "primary") : '<button class="action" disabled>Нужно ещё ' + (l - ct.cash) + " C</button>") + "</div></div>"), Dt("showroom").querySelector(".pickedLook").scrollIntoView({
    block: "nearest",
    inline: "center"
  }), Ki();
}
function Ph() {
  Dt("showroom").hidden = !0, document.body.classList.remove("trying"), ke = "", le.auto = !1, le.rebuild(Ae(), ct.selected), le.view(...On[Ji][4]), bi(), Ki();
}
function yx() {
  if (Fl = !Fl, !Fl) {
    wo(fn);
    return;
  }
  le.rebuild(Ae(), ct.selected), Dt("showroom").querySelector("[data-act=compareLook]").textContent = "После", Dt("showroom").querySelector(".lookInfo h2").textContent = "Моя машина";
  let n = Dt("showroom").querySelector("[data-act=fitKit]");
  n && (n.disabled = !0);
}
function Mx() {
  let n = fn,
    t = Ae(),
    e = ct.selected,
    i = ys(t, n),
    s = i ? 0 : Rl[n];
  ke !== "special" || ct.cash < s || !i && Qn() < Vl(Math.floor(n / 3)) || (i && (t.kits &= ~(1 << n)), Ah(t, e, n) && (ct.cash -= s, Ph(), ji(), To(), qi(0), Ne.effect("install"), Mn(Mi[e][n][0] + " \xB7 " + ph[Mi[e][n][1]])));
}
var So = null;
function yh(n, t = null) {
  So = t;
  let e = Ae(),
    i = en(e, n),
    s = vo(e, n);
  if (ti(e) >= ei().limit) {
    Mn("Машина прокачана до максимума");
    return;
  }
  if (!Ms(e, n)) {
    Mn("Достигнут максимальный уровень детали");
    return;
  }
  Mo = n;
  let r = mr(ct.selected, e)[0],
    o = Vl(i),
    a = Qn() >= o,
    c = ct.cash >= s;
  ni("buy", Bl[n], Ie(ie[ct.selected].name, "Ступень детали " + (i + 1) + " / 3") + Ie("Макс. скорость", r + " → " + (r + 1) + " км/ч") + Ie("Уровень игрока", (a ? "✓ " : "") + Qn() + " / " + o) + Ie("Кредиты", (c ? "✓ " : "") + Wn(ct.cash) + " / " + Wn(s) + " C") + (a ? "" : "<p>До уровня " + o + " осталось " + Wn(Ar[o - 1] - ct.xp) + " XP. Получай опыт в заездах.</p>") + (c ? "" : "<p>Не хватает " + Wn(s - ct.cash) + " C. За сданную домашнюю работу начисляется 150 C.</p>") + ii(Me("close", "Назад") + (a && c ? Me("buy", "Купить за " + s + " C", "primary") : '<button class="action" disabled>Купить за ' + s + " C</button>")));
}
function Ex() {
  if (ke !== "buy" || Qn() < Vl(en(Ae(), Mo))) return;
  let n = Ae(),
    t = vo(n, Mo);
  ct.cash >= t && ed(n, Mo) && (ct.cash -= t, So && (Object.assign(n, So), So = null, le.rebuild(n, ct.selected)), To(), Md(), Bh(), bo(), Ne.effect("install"), Mn(Bl[Mo] + "  +1 км/ч  \xB7  " + ti(n) + " / " + ei().limit)), wi();
}
function zl(n) {
  Hn = n, Je = "boss";
  let t = n.number <= ct.cleared,
    e = n.number > ct.cleared + 1,
    i = Il(ct, n),
    s = e ? "Сначала победи остальных боссов по порядку. Следующий соперник — " + Ue[ct.cleared].name + "." : t ? "Машина уже в твоём гараже. Можешь снова вызвать босса на дуэль." : "Финишируй первым, чтобы получить две машины этого этапа.",
    r = Ue.map(c => '<button aria-label="' + c.name + '" title="' + c.name + '" class="' + (c.number === n.number ? "chosen " : "") + (c.number <= ct.cleared ? "cleared" : "") + '" data-boss="' + c.number + '">' + (c.number <= ct.cleared ? Te("check") : c.number) + "</button>").join(""),
    o = e ? Me("career", "К текущему", "primary") : Me("start", "На старт ❯", "primary"),
    a = Me("fleet", "Автопарк");
  ni("challenge", n.name, '<div class="stages">' + r + "</div>" + bd(n, (t ? "В гараже" : "Приз") + " · Босс " + n.number + " / " + Ue.length) + bd({car:11+n.number}, "Вторая машина этапа") + "<p>" + s + "</p>" + ii(a + o));
}
function Ol() {
  return Ue[ct.cleared] || Ue.at(-1);
}
function wd() {
  Hn = Ol();
  let n = Hn,
    t = ct.cleared === Ue.length,
    e = ie[n.car].name,
    i = [["boss", "cup", (t ? "Реванш" : "Босс " + n.number + " / " + Ue.length) + " \xB7 " + n.name, (t ? "Победи ещё раз" : "Выиграй \xAB" + e + "\xBB") + "."], ["duel", "flag", "Дуэль", "Дрифт влево и вправо. За обгон впритирку оба получаете скорость."], ["free", "garage", "Свободная езда", "Только ты и трафик. Опыт за финиш и обгоны."]];
  ni("races", "Ночной порт", "<p>3 км &nbsp; / &nbsp; 4 полосы &nbsp; / &nbsp; " + ie[ct.selected].name + "</p>" + i.map(([s, r, o, a]) => '<button class="raceOption ' + (Je === s ? "selected" : "") + '" data-mode="' + s + '">' + Te(r) + "<span><strong>" + o + "</strong><small>" + a + "</small></span>" + (s === "boss" ? '<img alt="" src="' + Dl[n.car] + '">' : "") + "</button>").join("") + '<div id="briefing"></div>'), Cd();
}
function Cd() {
  let n = Hn;
  Ee("briefing", '<p class="raceTip">' + (Je === "boss" ? "Победи, чтобы открыть обе машины этапа." : Je === "duel" ? "За победу получишь опыт. За поражение — 2 XP." : "За финиш, разгон до 180 км/ч и 5 обгонов впритирку получишь по 13 XP.") + "</p>" + ii(Me("close", "Назад") + Me("start", "Поехали ❯", "primary")));
}
function Sx() {
  ni("profile", "Мой прогресс", Ie("Уровень " + Qn(), Wn(ct.xp) + " XP") + Ie("Кредиты", Wn(ct.cash) + " C") + Ie("Завершено заездов", ct.races) + Ie("Побед", ct.wins) + Ie("Этапы карьеры", ct.cleared + " / " + Ue.length) + Ie("Побед над боссами", ct.boss) + Ie("Лучшее время", ct.best ? Ql(ct.best) : "—") + "<p>За каждую сданную домашнюю работу начисляется 150 кредитов один раз. Каждый новый побеждённый босс открывает две машины.</p>" + ii(Me("askRestart", "Сбросить прогресс")) + ii(Me("close", "В гараж") + Me("career", "Карьера", "primary")));
}
function bx() {
  ni("help", "Управление", Ie("Выбор машины", "G / ← →") + Ie("Поворот и масштаб", "Мышь или два пальца") + Ie("Дрифт", "A / D или ← / →") + Ie("Камера / пауза", "C / Esc") +
    "<p>Машина разгоняется сама. Нажми слева или справа для короткого манёвра. Удерживай кнопку для заноса и отпусти заранее, чтобы выровняться.</p><p>Обгони машину, оставив до 55 см от зеркала. Чистый обгон даёт 4–7 км/ч. Общая прибавка до 12 км/ч. Касание сбрасывает разгон. Сторона со сломанным зеркалом больше не даёт бонус.</p><p>Соперник получает скорость за такие же обгоны. Чем выше скорость, тем раньше надо начинать манёвр.</p>" + ii(Me("close","Понятно","primary")))
}
function Td() {
  Gn = !Gn, Dt("viewAngles").hidden = !Gn, Dt("garage").hidden = Gn, Dt("back").hidden = !Gn, document.body.classList.toggle("photo", Gn), Ki();
}
function Io() {
  Cs.clear(), document.querySelectorAll(".held").forEach(n => n.classList.remove("held"));
}
function Id() {
  if (Je === "boss" && !Il(ct, Hn)) {
    zl(Hn);
    return;
  }
  Zi = !1, wi(), Io(), Vn = "race", le.auto = !1, bi(), Dt("garage").hidden = !0, Dt("hud").hidden = !1, Dt("location").hidden = Dt("wash").hidden = !0, Ki(), ws = null, vr = 0;
  const carId = demo ?? ct.selected
  const tuning = demo == null ? Ae() : Ei(demo)
  let n = mr(carId,tuning), t = demo == null ? Cx() : prototypes[(prototypes.indexOf(demo)+1)%prototypes.length]
  qt = createRace(Je, n, Qn(), carId, tuning, t, Je === "boss" ? Hn : null), Ll ?? (Ll = pd(Xi, Sh)), Ll.reset(tuning, carId, t), Vi = 3, Th = "", Ul = 0, Ee("count", "3"), Ee("combo", ""), Ee("raceType", demo != null ? "Тест · " + ie[carId].name : Je === "free" ? "Свободная езда" : Je === "boss" ? "Босс " + Hn.number + " \xB7 " + Hn.name : "Дуэль"), Dt("other").hidden = Je === "free", Dt("toast").className = "", Ne.effect("count"), Wl = performance.now(), document.title = "Mindcrafti Racer — Ночной порт", Bd();
}
function Rd() {
  if(demo != null) { demo = null; le.rebuild(Ae(),ct.selected) }
  wi(), Io(), Vn = "garage", Si && tiltOff(), Dt("garage").hidden = !1, Dt("hud").hidden = !0, Dt("location").hidden = Dt("wash").hidden = !1, To(), Ki(), Zi && (Zi = !1, ji(), qi(0), Mn("В гараже \xB7 " + ie[ct.selected].name)), le.view(...On[Ji][4]), Ne.update(0, 0, !1, !1, !1), document.title = "Mindcrafti Racer — Гараж";
}
function Yl() {
  Vn !== "race" || ke || tiltAsking || (Io(), Ne.update(0, 0, !1, !1, !1), ni("pause", "Пауза", Ie("Дистанция", Math.floor(qt.p.d) + " / 3000 м") + Ie("Время", Ql(qt.elapsed)) + "<p>Разгон автоматический. Для дрифта удерживай левую или правую кнопку, A / D или стрелки. Обгоняй рядом с машинами, береги зеркала. Соперник ускоряется по тем же правилам.</p>" + ii(Me("garage", "В гараж") + Me("start", "Заново") + Me("resume", "Продолжить", "primary")), !1));
}
function wx() {
  if (demo != null) {
    Ne.update(0,0,false,false,false)
    Ne.effect("win")
    ni("finish",qt.won ? "Победа!" : "Второе место",Ie("Тест-драйв",ie[demo].name)+Ie("Время",Ql(qt.elapsed))+Ie("Макс. скорость",qt.top+" км/ч")+Ie("Чистые обгоны",qt.close)+Ie("У соперника",qt.r.near)+Ie("Потеряно зеркал",qt.mirrors.filter(Boolean).length)+ii(Me("garage","В гараж")+Me("start","Ещё раз","primary")),false)
    return
  }

  let {
      xp: n
    } = fd(qt),
    t = Qn(),
    e = !ct.best || ct.best > qt.elapsed;
  e && (ct.best = qt.elapsed), ct.races++, ct.wins += +qt.won, ct.boss += +(qt.won && Je === "boss"), ct.xp += n, Zi = $f(ct, qt.challenge, qt), bo(), Ne.update(0, 0, !1, !1, !1), Ne.effect("win");
  let i = Zi ? bd(qt.challenge, "В гараже") + bd({car:11+qt.challenge.number},"В гараже") + (ct.cleared === Ue.length ? "<p>Все 11 боссов побеждены! Для повторного заезда выбери этап в карьере.</p>" : "<p>Побеждён босс " + ct.cleared + " из " + Ue.length + ". Дальше — " + Ol().name + ". Приз — \xAB" + ie[Ol().car].name + "\xBB.</p>") : Je === "boss" && !qt.won ? "<p>Победитель — " + qt.challenge.name + ".</p>" + Ie("Отставание", Wn(Math.round(qt.gap || 0)) + " м  \xB7  +" + (qt.elapsed - qt.aiFinish).toFixed(2).replace(".", ",") + " с") : "";
  ni("finish", Zi && ct.cleared === Ue.length ? "Чемпион!" : Je === "free" ? "Финиш" : qt.won ? "Победа!" : "Второе место", i + '<div class="summary" style="grid-template-columns:repeat(2,1fr)"><div><small>Время</small><strong>' + Ql(qt.elapsed) + "</strong></div><div><small>Опыт</small><strong>+" + n + " XP</strong></div></div>" + (e ? "<p><em>Новый рекорд трассы</em></p>" : "") + (Qn() > t ? "<p>Получен уровень " + Qn() + "!</p>" : "") + Ie("Дистанция", "3000 м ✓") + Ie("Макс. скорость", qt.top + " км/ч" + (qt.top >= 180 ? " ✓" : "")) + Ie("Обгоны впритирку", qt.close + (qt.close >= 5 ? " ✓" : " / 5")) + (Je === "free" ? "" : Ie("Обгоны соперника впритирку",qt.r.near)) + Ie("Потеряно зеркал", qt.mirrors.filter(Boolean).length + " / 2") + Ie("Столкновения", qt.crashes) + ii(Zi ? Me("garage", "Забрать в гараж ❯", "primary") : Me("garage", "В гараж") + Me("start", "Ещё раз", "primary")), !1);
}
function Gl() {
  if (ke === "demo") { Hl.demoBack(); return }
  if (ke === "special") {
    Ph();
    return;
  }
  ke === "pause" ? (wi(), Wl = performance.now()) : ke === "finish" ? Rd() : ke ? wi() : Gn ? Td() : Vn === "race" && Yl();
}
let demo = null
let demoScroll = 0
function previewDemo(index) {
  demoScroll = ke==="demo" ? Dt("showroom").querySelector(".lookList").scrollLeft : 0
  demo = index
  wi()
  ke = 'demo'
  document.body.classList.add('trying')
  Dt('showroom').hidden = false
  le.auto = false
  le.rebuild(Ei(demo),demo)
  le.view(-.88,.21,1)
  const info = '<div class="lookInfo"><small>Тест-драйв · '+(prototypes.indexOf(demo)+1)+' / '+prototypes.length+'</small><h2>'+ie[demo].name+'</h2><span>'+ie[demo].type+' · '+ie[demo].base[0]+' км/ч</span><p>Авторазгон. Дрифт влево и вправо.<br>Обгоняй вплотную, береги зеркала.</p></div>'
  const buttons = prototypes.map(i=>'<button data-demo="'+i+'" class="'+(i===demo?'pickedLook':'')+'"><img alt="" draggable="false" src="'+Dl[i]+'">'+ie[i].name+'</button>').join('')
  Ee('showroom',info+'<div class="lookBar demos"><div class="lookList">'+buttons+'</div><div class="lookActions">'+Me('demoBack','Назад')+Me('demoPrev','❮')+Me('demoNext','❯')+Me('spinLook','360°')+Me('demoStart','На трассу ❯','primary')+'</div></div>')
  const row = Dt("showroom").querySelector(".lookList")
  row.scrollLeft = demoScroll
  row.querySelector(".pickedLook").scrollIntoView({block:"nearest",inline:"nearest"})
  Ki()
}
function changeDemo(step){
  const i=prototypes.indexOf(demo)
  previewDemo(prototypes[(i+step+prototypes.length)%prototypes.length])
}
var Hl = {
    demoPrev() {changeDemo(-1)},
    demoNext() {changeDemo(1)},
    demo() { previewDemo(2) },
    demoBack() { demo=null; Ph() },
    demoStart() {
      Dt('showroom').hidden = true
      document.body.classList.remove('trying')
      Je = 'duel'
      startRace()
    },

    fleet() {
      Eo = -1, Sd();
    },
    career() {
      zl(Ol());
    },
    tilt: Rh,
    prev: () => wh(-1),
    next: () => wh(1),
    leave() {
      window.frameElement?.dispatchEvent(new Event("racer-leave"));
    },
    photo: Td,
    races: wd,
    start: startRace,
    garage: Rd,
    help: bx,
    profile: Sx,
    pause: Yl,
    close: Gl,
    resume: Gl,
    rotate() {
      le.auto = !le.auto, bi();
    },
    near() {
      ct.near = !ct.near, bo();
    },
    sound() {
      ct.sound = !ct.sound, Ne.enable(ct.sound), kl(), bo();
    },
    async expand() {
      try {
        let n = window.parent.document;
        n.fullscreenElement ? await n.exitFullscreen() : await n.documentElement.requestFullscreen();
      } catch {
        Mn("Полноэкранный режим недоступен");
      }
    },
    askRestart() {
      ni("restart", "Сбросить прогресс?", "<p>Весь прогресс Mindcrafti Racer в этом браузере будет удалён. Машины, тюнинг, статистика, кредиты и настройки вернутся к начальным значениям. Ты начнёшь на \xABКапле\xBB с нулевым балансом и первым боссом. Уже учтённые домашние работы повторно не оплачиваются. Отменить сброс нельзя.</p>" + ii(Me("profile", "Отмена") + Me("restartCareer", "Сбросить прогресс", "primary")));
    },
    restartCareer() {
      if (ke !== "restart") return;
      let n = {
        ...vd(),
        claimed: ct.claimed
      };
      try {
        localStorage.setItem(Ch, JSON.stringify(n));
      } catch {
        Mn("Не удалось сохранить сброс");
        return;
      }
      ct = n, Ne.enable(ct.sound), kl(), Io(), Hn = Ue[0], Je = "boss", Zi = !1, So = null, qt = null, wi(), To(), ji(), qi(0), Mn("Новая карьера · Капля и Ирис");
    },
    reset() {
      ni("reset", "Сбросить тюнинг?", "<p>Вернуть исходный облик машины \xAB" + ie[ct.selected].name + "\xBB? Все уровни прокачки сохранятся.</p>" + ii(Me("close", "Отмена") + Me("yes", "Сбросить", "primary")));
    },
    yes() {
      let {
        grades: n,
        kits: t
      } = Ae();
      ct.cars[ct.selected] = {
        ...Ei(ct.selected),
        grades: n,
        kits: t
      }, wi(), ji(), qi(0), Mn("Внешний вид восстановлен");
    },
    returnShop() {
      Ph();
    },
    prevLook() {
      wo(fn - 1);
    },
    nextLook() {
      wo(fn + 1);
    },
    compareLook: yx,
    spinLook() {
      le.auto = !le.auto;
    },
    fitKit: Mx,
    buy: Ex
  },
  Mo;
function wh(n) {
  const unlocked = garageOrder.filter(id=>mo(ct,id))
  ct.selected = unlocked[(unlocked.indexOf(ct.selected)+n+unlocked.length)%unlocked.length]
  ji(); qi(Ji)
}
function Cx() {
  let n = mr(ct.selected, Ae())[0],
    t = ie.map((e, i) => ({
      i,
      delta: Math.abs(e.base[0] - n)
    })).filter(e => e.i !== ct.selected);
  return t.sort((e, i) => e.delta - i.delta), Je === "boss" ? Hn.car : t[Math.floor(Math.random() * 4)].i;
}
document.addEventListener("pointerdown", () => Ne.unlock(), {
  capture: !0
});
document.addEventListener("click", n => {
  let t = n.target.closest("button");
  if (!t) {
    n.target === Dt("overlay") && ke !== "finish" && Gl();
    return;
  }
  if (t.dataset.key) return;
  let e = t.dataset;
  if (e.act !== "sound" && Ne.effect("click"), e.act) Hl[e.act]?.();else if(e.demo != null) previewDemo(+e.demo);else if (e.family != null) Eo = +e.family, Sd();else if (e.boss != null) zl(Ue[Number(e.boss) - 1]);else if (e.car != null) {
    if (!mo(ct, +e.car)) {
      zl(Ue[careerTier(+e.car) - 1]);
      return;
    }
    ct.selected = +e.car, wi(), ji(), qi(0), Ne.effect("install");
  } else if (e.tab != null) qi(+e.tab);else if (e.mode) Je = e.mode, document.querySelectorAll("[data-mode]").forEach(i => i.classList.toggle("selected", i.dataset.mode === Je)), Cd();else if (e.color) {
    let i = Ae().color !== e.color;
    Ae().color = e.color, Ss(i);
  } else if (e.carbon) {
    let i = Ae(),
      s = e.carbon;
    i.cf[s] = !i.cf[s], i.cf[s] && s === "wing" && !i.wing && (i.wing = ei().fields.wing.at(-1)), i.cf[s] && s === "skirt" && !i.skirt && (i.skirt = ei().fields.skirt.at(-1));
    let [, r, o, a] = co.find(c => c[0] === s);
    le.auto = !1, bi(), le.view(o, a, 1), Ss(), Ne.effect("install");
  } else if (e.arches != null) {
    let [, i, s] = Ed[+e.arches];
    if (t.getAttribute("aria-pressed") === "true") return;
    let r = {
      wideF: i,
      wideR: i,
      formF: s,
      formR: s
    };
    if (i && !en(Ae(), "arches") && Ms(Ae(), "arches")) return yh("arches", r);
    Object.assign(Ae(), r), Ss(), Ne.effect("install");
  } else if (e.field) {
    let i = Ae(),
      s = e.field,
      r = s.slice(-1),
      o = r === "F",
      a = i[s] !== +e.set;
    if (a && +e.set && !en(i, "fenders") && Ms(i, "fenders")) return yh("fenders", {
      [s]: +e.set
    });
    i[s] = +e.set, s.startsWith("form") && i["wide" + r] === 0 && +e.set && (i["wide" + r] = 50), le.auto = !1, bi(), le.view(o ? -1.018 : -2.095, s.startsWith("fender") ? .263 : .156, 1), Ss(a), Ne.effect("install");
  } else if (e.choice != null) {
    let i = On[Ji][0],
      s = Ae()[i] !== +e.choice;
    Ae()[i] = +e.choice, Ss(s), Ne.effect("install");
  } else if (e.extra) {
    let i = e.extra,
      s = Dt("options").scrollLeft,
      r = ei().fields[i];
    Ae()[i] = r[(r.indexOf(Ae()[i]) + 1) % r.length], Ss(), Dt("options").scrollLeft = s, Ne.effect("install"), i === "neon" && le.view(-1.04, .132, 1);
  } else if (e.angle != null) {
    let i = Number(e.angle);
    le.auto = i === 4 ? !le.auto : !1, i !== 4 && le.view(...[[0, .133], [-Math.PI / 2, .132], [Math.PI, .158], [-Math.PI / 2, 1.37]][i]), bi();
  } else e.special != null ? wo(+e.special) : e.up && yh(e.up);
});
document.addEventListener("change", n => {
  if (n.target.id === "customColor") {
    let t = Ae().color !== n.target.value;
    Ae().color = n.target.value, Ss(t);
  }
});
var Co = Dt("render");
Co.addEventListener("pointerdown", n => {
  Vn !== "garage" || ke && ke !== "demo" && ke !== "special" || (xr.set(n.pointerId, [n.clientX, n.clientY]), Co.setPointerCapture(n.pointerId), le.start(), bi());
});
Co.addEventListener("pointermove", n => {
  let t = xr.get(n.pointerId);
  if (t) {
    if (xr.size === 1 && le.drag(n.clientX - t[0], n.clientY - t[1]), xr.size === 2) {
      let e = [...xr.values()].find(i => i !== t);
      le.zoom((Math.hypot(e[0] - t[0], e[1] - t[1]) - Math.hypot(e[0] - n.clientX, e[1] - n.clientY)) * .0023);
    }
    t[0] = n.clientX, t[1] = n.clientY;
  }
});
for (let n of ["pointerup", "pointercancel", "lostpointercapture"]) Co.addEventListener(n, t => xr.delete(t.pointerId));
Co.addEventListener("wheel", n => {
  n.preventDefault(), Vn === "garage" && le.zoom(n.deltaY * 74e-5);
}, {
  passive: !1
});
for (let n of document.querySelectorAll("[data-key]")) {
  n.addEventListener("touchstart", t => t.preventDefault(), {
    passive: !1
  });
  n.addEventListener("pointerdown", t => {
    t.preventDefault(), n.setPointerCapture(t.pointerId), Cs.add(n.dataset.key), n.classList.add("held");
  });
  for (let t of ["pointerup", "pointercancel", "lostpointercapture"]) n.addEventListener(t, () => {
    Cs.delete(n.dataset.key), n.classList.remove("held");
  });
}
document.addEventListener("contextmenu", n => n.preventDefault());
document.addEventListener("selectstart", n => n.preventDefault());
document.addEventListener("keydown", n => {
  if (!(n.ctrlKey || n.altKey || n.metaKey)) {
    if (n.repeat || Ne.unlock(), n.code === "Escape" || n.code === "KeyP" && Vn === "race") {
      n.repeat || Gl();
      return;
    }
    if (ke) {
      if(ke==="demo" && !n.repeat && ["ArrowLeft","ArrowRight"].includes(n.code)){n.preventDefault();changeDemo(n.code==="ArrowLeft"?-1:1);return}
      ke === "special" && ["ArrowLeft", "ArrowRight"].includes(n.code) && !n.repeat && (n.preventDefault(), wo(fn + (n.code === "ArrowLeft" ? -1 : 1))), n.code === "Enter" && ke === "races" && !n.repeat && (n.preventDefault(), Id());
      return;
    }
    Vn === "race" ? ((n.code === "Space" || n.code.startsWith("Arrow")) && n.preventDefault(), n.code === "KeyC" && !n.repeat && Hl.near(), Cs.add(n.code)) : !n.repeat && !Gn && ((n.code === "ArrowLeft" || n.code === "ArrowRight") && (n.preventDefault(), wh(n.code === "ArrowLeft" ? -1 : 1)), n.code === "KeyG" && Hl.fleet(), n.code === "Enter" && document.activeElement === document.body && wd());
  }
});
document.addEventListener("keyup", n => Cs.delete(n.code));
addEventListener("blur", () => {
  Io(), Yl();
});
document.addEventListener("visibilitychange", () => {
  document.hidden && Yl();
});
var yo = (...n) => n.some(t => Cs.has(t));
function Tx(n, t) {
  Ne.effect(n), t && (Th = t, Ul = qt.elapsed + 1.21, Dt("combo").classList.toggle("bad", n === "crash"));
}
function Bd() {
  let {
    p: n,
    r: t,
    elapsed: e
  } = qt;
  Dt("kmh").textContent = String(Math.round(n.speed * 3.6)).padStart(3,"0")
  Dt("gear").textContent = Math.min(7,Math.floor(n.speed / 11.6)+1)
  Dt("metres").textContent = Math.floor(n.d)+" / 3000 м"
  Dt("clock").textContent = Ql(e)
  Dt("distance").style.width = n.d/30+"%"
  Dt("other").style.left = Math.min(100,t.d/30)+"%"
  Dt("passMeter").style.width = 100*n.bonus/maxBonus+"%"
  Dt("passLabel").textContent = n.bonus >= .14 ? "+"+Math.round(n.bonus*3.6)+" км/ч" : "Обгон"
  Dt("hud").classList.toggle("accelerating",qt.accelerating)
  Dt("raceType").classList.toggle("jet",qt.rivalBoost)
  Ee("rank",Je === "free" ? qt.passed+" <em>обг.</em>" : (n.d>=t.d?"1":"2")+" <em>/ 2</em>")
  Dt("speedLines").style.opacity = ae((n.speed-40)/98)+(qt.accelerating?.13:0)
  if (qt.elapsed>Ul) Dt("combo").classList.remove("bad")
  Dt("combo").textContent = qt.elapsed<Ul ? Th : ""
}
function Ix(n) {
  let t = {axis: +yo("KeyD", "ArrowRight") - yo("KeyA", "ArrowLeft")}
  if (Si && !t.axis && (t.axis = vr), Vi > 0) {
    let e = Math.ceil(Vi);
    tiltAsking || (Vi -= n), Vi <= 0 && (ws = null), Math.ceil(Vi) !== e && (Ne.effect(Vi <= 0 ? "go" : "count"), Ee("count", Vi > 0 ? Math.ceil(Vi) : "СТАРТ"));
  } else {
    qt.elapsed > .7 && Ee("count", "");
    let e = Math.ceil(n * 100);
    for (let i = 0; i < e && !qt.done; i++) drive(qt, t, n / e, Tx, road);
  }
  Bd(), Ll.draw(qt, n, bs, Yi, ct.near), Ne.update(qt.p.speed * 3.6, qt.gas, qt.accelerating, !0, qt.brake || Math.abs(qt.p.sideSlip)>5), qt.done && wx();
}
var Wl = performance.now();
function Pd(n) {
  let t = ae((n - Wl) / 1e3, 0, .087);
  Wl = n, Vn === "garage" ? le.draw(t) : ke || (watchSharp(t), Ix(t)), requestAnimationFrame(Pd);
}
function breathe() {
  return new Promise(n => {
    let t = setTimeout(n, 250);
    requestAnimationFrame(() => setTimeout(() => {
      clearTimeout(t);
      n();
    }, 0));
  });
}
async function Rx() {
  await breathe();
  Sh = Zf(Xi, null);
  await breathe();
  le = Jf(Xi, Sh);
  await breathe();
  Ki(), kl(), To(), ji(), qi(0, !1), bi();
  await breathe();
  Ki(), le.draw(.01), Nl && Mn("Домашняя работа \xB7 +" + Wn(Nl) + " C"), Dt("startup").hidden = !0, Dt("leave").hidden = !window.frameElement, window.frameElement?.dispatchEvent(new Event("racer-ready")), requestAnimationFrame(Pd);
}
Rx();
