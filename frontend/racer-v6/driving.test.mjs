import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPass, chooseLine, drift, drive, maxBonus, passWindow, pilot } from './driving.js'
import { road } from './traffic.js'

const dt = .01
const halfWidth = 1.8
const halfLength = 4.2
const startSpeed = 40
const trafficSpeed = 20
const handling = 70
const brakes = 70
const mirrorReach = .2
const noEffects = () => {}

function race(mode = 'free') {
  const p = pilot(1.905, mirrorReach, .7)
  const r = pilot(-1.905, mirrorReach, .7)
  return {
    p, r, mode, build: 0, stats: [234, 68, handling, brakes],
    clearance: {
      hitX: halfWidth, hitZ: halfLength, botX: halfWidth, botZ: halfLength,
      pairX: 1.9, pairZ: 4.4, left: 7.4, botLeft: 7.4
    },
    traffic: [], plan: { speed: trafficSpeed, travel: 0 },
    elapsed: 0, shake: 0, aiDelay: 0, aiGoal: r.x, nextTurn: Infinity,
    passed: 0, close: 0, combo: 0, comboTime: 0, top: 0
  }
}

function pass(state, car, gap, other = {}, touch = false) {
  const speed = car.speed
  const events = []
  for (let step = 0; step <= 50; step++) {
    const clearance = touch && step === 20 ? -.03 : gap
    other.x = car.x + halfWidth + car.reach + clearance
    other.d = car.d + 5 - .2 * step
    other.speed = trafficSpeed
    checkPass(state, car, other, halfWidth, halfLength, dt, kind => events.push(kind))
    if (other.d >= car.d - halfLength) assert.equal(car.speed, speed)
  }
  return { events, gained: (car.speed - speed) * 3.6 }
}

test('a clean pass awards the same limited bonus to the player and rival', () => {
  const state = race('duel')
  state.p.speed = state.r.speed = startSpeed
  const player = pass(state, state.p, .25)
  const rival = pass(state, state.r, .25)
  assert.ok(player.gained >= 4 && player.gained <= 7)
  assert.equal(rival.gained, player.gained)
  assert.equal(state.p.near, 1)
  assert.equal(state.r.near, 1)
  assert.equal(state.passed, 1)
  assert.deepEqual(player.events, ['pass'])
  assert.deepEqual(rival.events, [])
})

test('multiple consecutive passes add at most 12 km/h', () => {
  const state = race()
  state.p.speed = startSpeed
  for (let i = 0; i < 5; i++) pass(state, state.p, .2)
  assert.equal(state.p.bonus, maxBonus)
  assert.ok(Math.abs((state.p.speed - startSpeed) * 3.6 - 12) < 1e-10)
})

test('a clip, a missing mirror, a wide pass and a repeated pass cannot earn speed', () => {
  const state = race()
  const car = state.p
  car.speed = startSpeed
  assert.equal(pass(state, car, .25, {}, true).gained, 0)
  assert.equal(pass(state, car, passWindow + .01).gained, 0)
  car.mirrors[1] = { time: 0, speed: startSpeed }
  assert.equal(pass(state, car, .25).gained, 0)
  car.mirrors[1] = null
  const other = {}
  assert.ok(pass(state, car, .25, other).gained > 0)
  assert.equal(pass(state, car, .25, other).gained, 0)
  assert.equal(state.close, 1)
})

test('drift is symmetric and takes longer to settle at high speed', () => {
  const slow = pilot(0, mirrorReach, 0)
  const fast = pilot(0, mirrorReach, 0)
  const opposite = pilot(0, mirrorReach, 0)
  slow.speed = 22
  fast.speed = opposite.speed = 80
  for (let i = 0; i < 35; i++) {
    drift(slow, 1, dt, handling, brakes)
    drift(fast, 1, dt, handling, brakes)
    drift(opposite, -1, dt, handling, brakes)
  }
  assert.equal(fast.x, -opposite.x)
  assert.equal(fast.sideSlip, -opposite.sideSlip)
  const slowEnd = slow.x
  const fastEnd = fast.x
  for (let i = 0; i < 30; i++) {
    drift(slow, 0, dt, handling, brakes)
    drift(fast, 0, dt, handling, brakes)
  }
  assert.ok(fast.x - fastEnd > slow.x - slowEnd)
  assert.ok(fast.vx > slow.vx)
  assert.ok(fast.sideSlip > slow.sideSlip)
  for (let i = 0; i < 200; i++) drift(fast, 0, dt, handling, brakes)
  assert.ok(Math.abs(fast.vx) < .001)
  assert.ok(Math.abs(fast.sideSlip) < .001)
})

test('the car accelerates without pedals and ignores legacy gas, brake and focus inputs', () => {
  const automatic = race()
  const legacy = race()
  for (let i = 0; i < 300; i++) {
    drive(automatic, { axis: 0 }, dt, noEffects, road)
    drive(legacy, { axis: 0, gas: true, brake: true, focus: true }, dt, noEffects, road)
  }
  assert.ok(automatic.p.speed > 5)
  assert.ok(automatic.p.d > 5)
  assert.equal(automatic.p.bonus, 0)
  assert.deepEqual(automatic.p, legacy.p)
})

test('clipping a mirror during the race removes the current boost', () => {
  const state = race()
  Object.assign(state.p, { speed: startSpeed, bonus: 1, hold: 1 })
  const traffic = {
    x: state.p.x + halfWidth + mirrorReach / 2,
    d: 1, anchor: 1, speed: trafficSpeed
  }
  state.traffic.push(traffic)
  const events = []
  drive(state, { axis: 0 }, dt, kind => events.push(kind), road)
  assert.ok(state.p.mirrors[1])
  assert.equal(state.p.bonus, 0)
  assert.equal(state.accelerating, false)
  assert.deepEqual(events, ['crash'])
})

test('the rival steers around a slower car and earns a clean-pass bonus in a duel', () => {
  const state = race('duel')
  state.p.x = -5.715
  state.p.speed = state.r.speed = startSpeed
  const obstacle = { d: 30, x: state.r.x, anchor: 30, speed: trafficSpeed, risk: 0 }
  state.traffic.push(obstacle)
  const target = chooseLine(state, road.predict)
  const plannedGap = Math.abs(target - obstacle.x) - halfWidth - state.r.reach
  assert.ok(plannedGap > 0 && plannedGap < passWindow)
  let peak = 0
  for (let i = 0; i < 200; i++) {
    drive(state, { axis: 0 }, dt, noEffects, road)
    peak = Math.max(peak, state.r.bonus)
  }
  assert.equal(state.r.near, 1)
  assert.ok(peak >= 4 / 3.6 && peak <= 7 / 3.6)
  assert.equal(state.r.cool < 0, true)
  assert.equal(state.p.bonus, 0)
  assert.deepEqual(state.r.mirrors, [null, null])
})
