import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry, Path, Shape, ShapeGeometry, ShapeUtils, Vector2 } from 'three'

const FULL_TURN = Math.PI * 2
const RUBBER = 0x14151a
const DARK = 0x171b22

// Each profile point is [distance along the axle, distance from the axle].
function lathe(profile, segments) {
  const points = profile.map(([axial, radial]) => new Vector2(radial, axial))
  return new LatheGeometry(points, segments).rotateZ(-Math.PI / 2)
}

function surface(positions, indices) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function polar(axial, radial, angle) {
  return [axial, radial * Math.cos(angle), radial * Math.sin(angle)]
}

export function wheel({ kind, studio, radius, rims, add, design = 0 }) {
  const segments = studio ? 120 : 20
  const rimRadius = radius - [0.087, 0.077, 0.06][kind]
  const bronze = rims || design === 4
  const barrel = bronze ? 0x735640 : 0x515966
  const facet = bronze ? 0x9c7658 : 0x858f9b
  const polished = bronze ? 0xcaa174 : 0xbfc6cc
  const hubRadius = rimRadius * 0.305

  const tyreProfile = [
    [-.117, rimRadius], [-.119, radius - .056], [-.117, radius - .035],
    [-.108, radius - .017], [-.093, radius - .006], [-.073, radius],
  ]
  if (studio) {
    for (const centre of [-.055, -.018, .018, .055]) {
      tyreProfile.push([centre - .004, radius], [centre - .0025, radius - .0055],
        [centre + .0025, radius - .0055], [centre + .004, radius])
    }
  }
  tyreProfile.push(...tyreProfile.slice(0, 6).reverse().map(([x, r]) => [-x, r]))
  add(lathe(tyreProfile, segments), RUBBER, 5)

  if (studio) {
    // Narrow lateral cuts are conformed to the raised tread blocks.
    const points = [], indices = []
    for (let block = 0; block < 58; block++) {
      for (const side of [-1, 1]) {
        const start = FULL_TURN * (block + (side > 0 ? 0.37 : 0)) / 58
        const base = points.length / 3
        const tread = [[.022, 0], [.043, .048], [.052, .078], [.060, .075], [.076, .13], [.092, .145], [.107, .173]]
        for (const [x, angle] of tread) {
          const radial = radius - Math.max(0, x - .073) ** 1.65 * 4.65 + .0007
          for (const edge of [-.0034, .0034]) {
            points.push(...polar(side * x, radial, start + angle + edge))
          }
        }
        for (let segment = 0; segment < tread.length - 1; segment++) {
          const a = base + segment * 2
          indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
        }
      }
    }
    add(surface(points, indices), 0x07080b, 5)
    for (const [x, radial] of [[.119, rimRadius + .014], [.119, radius - .054], [.117, radius - .037]]) {
      add(lathe([[x, radial - .001], [x + .0013, radial], [x, radial + .001]], 80), 0x202126, 5)
    }
  }

  add(lathe([[-.103, rimRadius], [.077, rimRadius - .004], [.114, rimRadius - .011]], segments), barrel, 3)
  add(lathe([[.110, rimRadius - .011], [.122, rimRadius - .008],
    [.128, rimRadius - .0025], [.119, rimRadius]], segments), polished, 3)

  const rotorRadius = rimRadius * .803
  function disc(radial, width, axial, color, coat, count = segments) {
    const cylinder = new CylinderGeometry(radial, radial, width, count)
    add(cylinder.rotateZ(-Math.PI / 2).translate(axial, 0, 0), color, coat)
  }
  disc(rimRadius * .91, .017, -.057, DARK, 0)
  if (studio) {
    const rotor = new Shape()
    rotor.absarc(0, 0, rotorRadius, 0, FULL_TURN, false)
    add(lathe([[.029, rotorRadius], [.045, rotorRadius]], segments), 0x8e9295, 3)
    add(lathe([[.046, rotorRadius * .73], [.046, rotorRadius * .754]], 80), 0x52565a, 3)
    for (let group = 0; group < 15; group++) {
      for (let hole = 0; hole < 3; hole++) {
        const [x, y, z] = polar(.027, rotorRadius * (.77 + hole * .085), FULL_TURN * group / 15 + hole * .049)
        const drill = new Path()
        drill.absarc(-z, y, .0057, 0, FULL_TURN, true)
        rotor.holes.push(drill)
        const bore = new CylinderGeometry(.0062, .0062, .002, 8)
        add(bore.rotateZ(-Math.PI / 2).translate(x, y, z), 0x17171a, 0)
      }
    }
    add(new ShapeGeometry(rotor, 24).rotateY(Math.PI / 2).translate(.045, 0, 0), 0x777a7b, 3)
  } else {
    disc(rotorRadius, .016, .037, 0x777a7b, 3)
  }
  disc(rotorRadius * .54, .024, .053, 0x4a4b4c, 3, 20)

  // Spokes rise from the deep centre toward the rim. A smaller front polygon
  // creates an angled polished edge and leaves the sides visibly darker.
  function spoke(angle, outline) {
    const contour = outline.map(([radial, tangential]) => new Vector2(radial, tangential))
    const edges = ShapeUtils.triangulateShape(contour, [])
    const front = []
    const frontInset = []
    const back = []
    for (const [radial, tangential] of outline) {
      const position = (x, y, z) => [x, y * Math.cos(angle) - z * Math.sin(angle), y * Math.sin(angle) + z * Math.cos(angle)]
      const axial = .093 + .028 * radial
      back.push(...position(axial - .023, radial * rimRadius, tangential * rimRadius))
      front.push(...position(axial - .005, radial * rimRadius, tangential * rimRadius))
      frontInset.push(...position(axial, radial * rimRadius, tangential * rimRadius * .66))
    }
    const size = outline.length
    const walls = [], bevel = []
    for (let side = 0; side < size; side++) {
      const next = (side + 1) % size
      walls.push(side, next, next + size, side, next + size, side + size)
      bevel.push(side, next, next + size, side, next + size, side + size)
    }
    add(surface([...back, ...front], walls), barrel, 3)
    add(surface([...front, ...frontInset], bevel), facet, 3)
    add(surface(frontInset, edges.flat()), polished, 3)
  }
  if (design >= 1 && design <= 6) {
    const patterns = [
      { count: 5, outline: [[.283, -.068], [.978, -.129], [.978, .129], [.283, .068]] },
      { count: 7, paired: true, outline: [[.294, .024], [.59, .079], [.974, .163], [.977, .211], [.57, .13], [.294, .06]] },
      { count: 6, outline: [[.278, -.029], [.455, -.061], [.753, -.022], [.981, .114], [.962, .207], [.708, .078], [.453, .045], [.288, .044]] },
      { count: 9, outline: [[.287, -.038], [.976, -.026], [.98, .031], [.287, .038]] },
      { count: 4, paired: true, outline: [[.293, .025], [.56, .055], [.79, .215], [.93, .317], [.921, .377], [.753, .279], [.528, .121], [.293, .074]] },
      { count: 16, outline: [[.291, -.017], [.982, -.016], [.982, .016], [.291, .017]] }
    ]
    const { count, paired, outline } = patterns[design - 1]
    for (let index = 0; index < count; index++) {
      const angle = FULL_TURN * index / count
      spoke(angle, outline)
      if (paired) spoke(angle, outline.map(([radial, tangential]) => [radial, -tangential]).reverse())
    }
  } else if (kind === 1 && !rims) {
    for (let index = 0; index < 14; index++) {
      spoke(FULL_TURN * index / 14, [[.25, -.047], [.96, -.055], [.967, .016], [.28, .064]])
    }
  } else {
    const count = rims ? 6 : 5
    for (let index = 0; index < count; index++) {
      const angle = FULL_TURN * index / count
      for (const side of [-1, 1]) {
        const spread = kind === 2 ? .235 : .159
        spoke(angle, [[.25, side * .016], [.53, side * (kind === 2 ? .045 : .127)],
          [.94, side * spread], [.97, side * (spread + .06)], [.51, side * .148],
          [.26, side * .097]])
      }
    }
  }
  disc(hubRadius, .022, .106, facet, 3, 24)
  disc(hubRadius * .46, .009, .121, polished, 3, 20)
  disc(hubRadius * .35, .005, .128, DARK, 0, 16)
  for (let bolt = 0; bolt < 5; bolt++) {
    const [x, y, z] = polar(.122, hubRadius * .695, FULL_TURN * bolt / 5)
    const head = new CylinderGeometry(.0065, .0076, .0105, 6)
    add(head.rotateZ(-Math.PI / 2).translate(x, y, z), 0x2e333a, 3)
  }
}
