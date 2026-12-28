import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { newCars, extendFleet } from './collection.js'
import { buildModel, collection, dimensions } from './models.js'

test('pairs 12 new cars with the existing tiers without changing old IDs', () => {
  const order = [3,4,6,7,5,2,11,9,1,8,0,10]
  const cars = Array.from({length:12},(_,id)=>({id,base:[150+id,50,60,70]}))
  extendFleet(cars,order)
  assert.equal(cars.length,24)
  assert.equal(new Set(newCars.map(c=>c.name)).size,12)
  assert.equal(new Set(newCars.map(c=>c.profile.join(','))).size,12)
  for(const [tier,id] of order.entries()){
    assert.equal(cars[id].id,id)
    assert.equal(cars[tier+12].base[0],cars[id].base[0])
    assert.equal(cars[tier+12].name,newCars[tier].name)
  }
})

for (const [id,shape] of collection.entries()) {
  if(!shape) continue
  test('studio and race build for '+(shape.name ?? id), () => {
    const parent = new Group()
    parent.position.set(1.2,0,-1700)
    parent.rotation.y=.18
    for(const race of [true,false]){
      const kit={cf:{},wideF:0,wideR:0,color:shape.paint,wing:shape.wing,wheel:shape.wheel,light:1}
      const config = dimensions(id,kit)
      const model=buildModel(parent,kit,id,race)
      const [left,right]=model.mirrors.map(m=>m.origin)
      assert.ok(left.x>0 && right.x<0)
      assert.ok(Math.abs(left.z-config.mirror)<.06)
      assert.ok(Math.abs(right.z-left.z)<.001)
      model.animate(11,.12,true)
      assert.equal(model.car.getObjectByName('Stop lamps').visible,true)
      let count=0
      model.car.traverse(mesh=>{
        if(!mesh.isMesh)return
        const geometry=mesh.geometry
        for(const attribute of Object.values(geometry.attributes))assert.ok(attribute.array.every(Number.isFinite))
        count+=(geometry.index?.count??geometry.attributes.position.count)/3
      })
      assert.ok(count>(race?20000:150000))
      assert.ok(count<(race?60000:290000))
    }
  })
}
