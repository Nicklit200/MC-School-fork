import { newCars } from './collection.js'
import { Group, Vector3, Box3, Color } from 'three'
import { sportsCar } from '../src/racer/coachwork.js'

// V6 uses the reverse order and points its cars along +Z in the garage.
export const collection = [
  { paint: '#cb1029', length: 2.297, width: 1.012, height: 1.275, mirror: .623, wing: 3, wheel: 1 },
  { paint: '#159fa6', length: 2.365, width: .954, height: 1.405, mirror: .772, wing: 0, wheel: 0 },
  { paint: '#ffaf05', length: 2.043, width: .913, height: 1.479, mirror: .794, wing: 0, wheel: 4 }
]

newCars.forEach((car,i)=>{collection[12+i]=car})

export function dimensions(id, build, spec) {
  const shape = collection[id]
  const wide = .001 * Math.max(build.wideF, build.wideR)
  if (shape) return { ...shape, width: shape.width + wide, reach: .224 }
  const width = spec.width * (.96 + wide)
  return { width, length: spec.length * 2.235, reach: Math.max(.09, spec.width * 1.13 - width),
    mirror: (spec.wind - .45) * spec.length }
}

function trimPanels(mesh, kit, shape) {
  const { position: pos, color } = mesh.geometry.attributes
  const cf = kit.cf ?? {}
  const name = mesh.parent.name
  if (name === 'Cockpit' || name === 'Wheel' || name === 'Caliper') return
  const weave = new Color(0x282c33)
  const lamp = new Color([0xffffff,0xffd376,0x71dfff,0xd78fff][kit.light] ?? 0xffffff)
  for (let i=0;i<pos.count;i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const front = z < 0
    const width = (front ? kit.wideF : kit.wideR) * .001 || 0
    const side = Math.abs(x) / shape.width
    const arch = Math.abs(Math.abs(z)-1.38) < .52
    if (side > .62 && width) {
      const curve = Math.min(1,(side-.62)/.28)
      pos.setX(i, x + Math.sign(x)*width*curve*Math.min(1,Math.abs(z)+.25))
    }
    if (mesh.userData.finish === 4 && front && color.getZ(i) > .3 && kit.light)
      color.setXYZ(i, lamp.r, lamp.g, lamp.b)
    if (mesh.userData.finish !== 1) continue
    const panel = name.startsWith('Mirror') ? 'mirror' : y > shape.height-.12 ? 'roof'
      : Math.abs(z) > shape.length-.16 ? (front?'front':'rear')
      : y < .3 ? 'skirt' : side < .78 && y > .59 ? (front?'hood':'trunk')
      : arch ? (front?'fWing':'rWing') : 'door'
    if (cf[panel] || (cf[front ? 'frontArch' : 'rearArch'] && side > .92 && arch && y < .75))
      color.setXYZ(i, weave.r, weave.g, weave.b)
  }
}

export function buildModel(parent, kit, id, race) {
  const shape = collection[id]
  const car = new Group(), body = new Group()
  const stock = kit.wheel===shape.wheel
  const design = stock ? shape.design : [1,5,2,4,3,6,1][kit.wheel]
  const model = sportsCar(shape.kind ?? (2-id),kit.color,kit.vinyl,!!kit.wing,kit.wheel===3,!race,false,{...kit,shape,design})
  car.add(body)
  body.add(model)
  model.rotation.y = Math.PI
  const finish = [[.51,.253,.785],[.16,.72,.06],[.883,.133,.5],[.665,.4,.35]][kit.finish ?? 0]
  model.traverse(part => {
    if (part.name === 'Rear L' || part.name === 'Rear R' || part.name === 'Front L' || part.name === 'Front R') {
      part.position.x += Math.sign(part.position.x)*(part.position.z<0?kit.wideF:kit.wideR)*.001
      return
    }
    if (!part.isMesh) return
    if (part.userData.finish === 1) {
      const mat = part.material
      mat.metalness = finish[0]
      mat.roughness = finish[1]
      if (mat.isMeshPhysicalMaterial) mat.clearcoat = finish[2]
    }
    trimPanels(part, kit, shape)
  })
  model.updateWorldMatrix(true,true)
  const mirrors = [-1,1].map(side => {
    const part = model.getObjectByName('Mirror '+side)
    const pivot = new Group()
    const origin = body.worldToLocal(new Box3().setFromObject(part).getCenter(new Vector3()))
    body.add(pivot)
    // Keep the pivot in the same frame as the V6 breakaway animation.
    pivot.position.copy(origin)
    pivot.attach(part)
    return { pivot, origin }
  })
  parent.add(car)
  const lower = (kit.height || 0)*.023
  body.position.y = -lower
  for(const name of ['Front L','Front R','Rear L','Rear R']) model.getObjectByName(name).position.y += lower
  return {car, body, mirrors, height: shape.height-lower, wheels: [], animate: model.userData.animate}
}
