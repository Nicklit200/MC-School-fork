// Distances in metres, velocities in m/s. Integrate both cars at <= 10 ms.
export const maxBonus = 12 / 3.6
export const passWindow = .55
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const trafficHalfLength = 2.085
const lane = i => (i - 1.5) * 3.81

export function pilot(x, reach, mirrorZ, perks = {}) {
  return { x, vx: 0, speed: 0, d: 0, cool: 0, sideSlip: 0,
    reach, mirrorZ, mirrors: [null, null], bonus: 0, hold: 0, lock: 0,
    passes: 0, near: 0, perks }
}

// Holding a direction breaks traction progressively. On release the tyres
// regain grip, so a short tap is still useful for lining up a close pass.
export function drift(car, axis, dt, handling, brakes) {
  const fast = clamp((car.speed - 22) / 58)
  const grip = (car.perks.grip ? 1.2 : 1) * (1 + (handling - 70) * .003)
  const settle = (car.perks.brake ? 1.18 : 1) * (1 + (brakes - 70) * .002)
  const response = (axis ? 9.5 * grip : 11.6 * settle) * (1 - .36 * fast)
  const lateral = (7.55 + handling * .024) * clamp(car.speed / 12)
  car.vx += (axis * lateral - car.vx) * (1 - Math.exp(-dt * response))
  car.x += car.vx * dt
  car.sideSlip += (car.vx * clamp(car.speed / 27) - car.sideSlip) * (1 - Math.exp(-dt * 8))
}

function advance(car, dt, limit, power, axis, stats) {
  car.cool -= dt
  car.lock = Math.max(0, car.lock - dt)
  car.hold -= dt
  if (car.hold <= 0) {
    const decay = Math.min(car.bonus, dt * 1.6)
    car.speed = Math.max(0, car.speed - decay)
    car.bonus -= decay
  }
  const cap = limit + car.bonus
  const thrust = power * (1 - .83 * (car.speed / cap) ** 1.77)
  const scrub = (car.sideSlip / 9) ** 2 * clamp(car.speed / 36) * 1.65
  car.speed = clamp(car.speed + dt * (thrust - scrub), 0, cap)
  drift(car, axis, dt, stats[2], stats[3])
  car.d += car.speed * dt
}

function loseBonus(car) {
  car.speed = Math.max(0, car.speed - car.bonus)
  car.bonus = car.hold = 0
  car.lock = 1.35
}

function contact(state, car, notify, text) {
  loseBonus(car)
  if (car !== state.p) return
  state.combo = 0
  state.shake = .54
  notify('crash', text)
}

function mirror(state, car, other, width, length, notify) {
  const gap = Math.abs(other.x - car.x) - width
  if (gap < 0 || gap > car.reach || Math.abs(other.d - car.d - car.mirrorZ) > length + .06) return
  const side = other.x < car.x ? 0 : 1
  if (car.mirrors[side]) return
  car.mirrors[side] = { time: state.elapsed, speed: car.speed }
  contact(state, car, notify, (side ? 'Правое' : 'Левое') + ' зеркало')
  car.speed *= .95
}

// A traffic car keeps two independent records. Passing it twice, hovering
// at its door or clipping a mirror during the manoeuvre cannot farm speed.
export function checkPass(state, car, other, width, length, dt, notify) {
  const player = car === state.p
  const key = player ? 'playerLine' : 'rivalLine'
  const dz = other.d - car.d
  if (dz > length || other[key]?.done) return
  const side = other.x < car.x ? 0 : 1
  const gap = Math.abs(other.x - car.x) - width - car.reach
  const line = other[key] ??= { side, precise: 0, gap: Infinity, dirty: dz < 0 }
  if (dz >= -length) {
    if (gap <= 0 || side !== line.side || car.mirrors[side] || car.lock > 0) line.dirty = true
    if (Math.abs(dz - car.mirrorZ) <= trafficHalfLength && gap > 0 && gap <= passWindow) {
      line.gap = Math.min(gap, line.gap)
      line.precise += Math.max(0, car.speed - other.speed) * dt
    }
    return
  }
  line.done = true
  if (player && other.pass) return
  if (player) { other.pass = true; state.passed++ }
  if (line.dirty || line.precise < 1.2 || car.speed < other.speed + 3 || car.lock || car.mirrors[side]) return
  const gain = Math.round(4 + 3 * (1 - line.gap / passWindow)) + (car.perks.charge ? 1 : 0)
  const extra = Math.min(maxBonus - car.bonus, gain / 3.6)
  car.bonus += extra
  car.speed += extra
  car.hold = car.perks.duration ? 1.56 : 1.3
  car.near++
  if (!player) return
  state.close++
  state.combo = Math.min(5, state.combo + 1)
  state.comboTime = 5
  const increase = Math.round(extra * 3.6)
  notify('pass', 'Впритирку ×' + state.combo + (increase ? '   +' + increase + ' км/ч' : ''))
}

function steering(car, target) {
  // Begin countersteering early enough to arrest the lateral slide.
  return clamp((target - car.x - car.vx * .082) * 1.24, -1, 1)
}

export function chooseLine(state, predict) {
  const { p, r, stats, clearance: { botX, botZ, pairX, pairZ, botLeft } } = state
  const boss = state.mode === 'boss'
  const nearby = state.traffic.filter(t => t.d > r.d - 7 && t.d - r.d < Math.max(37, (r.speed - t.speed) * 1.8 + 22))
  const candidates = new Set([state.aiGoal, ...[0, 1, 2, 3].map(lane)])
  for (const t of nearby) {
    if (t.risk > (boss ? .57 : .395)) continue
    const time = (t.d - r.d) / Math.max(4, r.speed - t.speed)
    if (time < 0 || time > 1.72) continue
    for (const sign of [-1, 1]) {
      const target = predict(t, time) + sign * (botX + r.reach + (boss ? .265 : .36))
      if (Math.abs(target) < botLeft - .14) candidates.add(target)
    }
  }
  let best = Infinity, goal = state.aiGoal
  for (const target of candidates) {
    const sim = { ...r }
    let cost = .105 * Math.abs(target - r.x) + .25 * Math.min(1, Math.abs(target - state.aiGoal))
    for (let step = 1; step <= 36 && cost < best + 6; step++) {
      const time = step * .046
      drift(sim, steering(sim, target), .046, stats[2], stats[3])
      for (const t of nearby) {
        const dz = t.d - r.d + (t.speed - r.speed) * time
        if (Math.abs(dz) > botZ + .7) continue
        const dx = predict(t, time) - sim.x
        const gap = Math.abs(dx) - botX - r.reach
        if (gap < .095) cost += (gap < -r.reach ? 90 : 22) / (.28 + time)
        else if (!(t.risk > (boss ? .57 : .395)) && Math.abs(dz) < 2.2 && gap < passWindow && !r.mirrors[dx < 0 ? 0 : 1])
          cost -= (boss ? .52 : .39) * (1 - Math.abs(gap - .3))
      }
      const separation = p.d - r.d + (p.speed - r.speed) * time
      if (Math.abs(separation) < pairZ + .4 && Math.abs(sim.x - p.x) < pairX + Math.max(p.reach,r.reach) + .09) cost += 20 / (.3 + time)
    }
    if (cost < best) { best = cost; goal = target }
  }
  return goal
}

export function drive(state, input, dt, notify, road) {
  const { p, r, stats, traffic, clearance: box } = state
  const versus = state.mode !== 'free'
  const boss = state.mode === 'boss'
  state.elapsed += dt
  road.moveTraffic(state, dt, versus)
  state.shake = Math.max(0, state.shake - 2.6 * dt)
  state.comboTime -= dt
  if (state.comboTime <= 0) state.combo = 0
  const motor = stats[1] * .129 * (1 - .56 * (1 - state.build / 15) ** 2)
  advance(p, dt, stats[0] / 3.6, motor * (p.perks.start && p.speed < 27.78 ? 1.12 : 1), input.axis, stats)
  if (versus) {
    state.aiDelay -= dt
    if (state.aiDelay <= 0) {
      state.aiGoal = chooseLine(state, road.predict)
      state.aiDelay = boss ? .145 : .195
    }
    const rivalLimit = boss ? state.bossLimit : stats[0]
    advance(r, dt, rivalLimit / 3.6, motor * (boss ? .99 : .949), steering(r, state.aiGoal), stats)
    if (state.aiFinish) r.d = Math.min(3070, r.d)
    if (r.d >= 3000 && !state.aiFinish) {
      state.aiFinish = state.elapsed
      state.gap = Math.max(0, 3000 - p.d)
    }
  }
  for (const car of versus ? [p, r] : [p]) {
    const limit = car === p ? box.left : box.botLeft
    if (Math.abs(car.x) <= limit) continue
    car.x = Math.sign(car.x) * limit
    if (Math.abs(car.vx) > 4 && car.cool <= 0) {
      contact(state, car, notify, 'Ограждение')
      car.speed *= .836
      car.cool = .57
    }
    car.vx = 0
  }
  if (versus) {
    mirror(state, p, r, box.pairX, box.botZ - trafficHalfLength, notify)
    mirror(state, r, p, box.pairX, box.hitZ - trafficHalfLength, notify)
    const touching = Math.abs(r.x - p.x) < box.pairX && Math.abs(r.d - p.d) < box.pairZ
    if (touching && !state.rivalContact) {
      contact(state, p, notify, 'Столкновение')
      loseBonus(r)
    }
    state.rivalContact = touching
    if (touching) {
      const [rear, front] = p.d < r.d ? [p, r] : [r, p]
      rear.d = front.d - box.pairZ - .01
      rear.speed = Math.min(rear.speed, front.speed * .93)
    }
  }
  for (const t of traffic) {
    const target = state.plan.speed + clamp((t.anchor + state.plan.travel - t.d) * .55, -4, 5)
    t.speed += clamp(target - t.speed, -4 * dt, 3.1 * dt)
    for (const ahead of traffic) {
      if (ahead.d > t.d && ahead.d - t.d < 12 && Math.abs(ahead.x - t.x) < 1.9) t.speed = Math.min(t.speed, ahead.speed)
    }
    t.d += t.speed * dt
    if (t.d < Math.min(p.d, versus ? r.d : p.d) - 27 || t.d < p.d - 98) {
      Object.assign(t, road.spawn(state.plan, Math.max(...traffic.map(a => a.d), p.d + 290)))
      continue
    }
    const encounter = (car, width, length, key) => {
      const dz = t.d - car.d, dx = Math.abs(t.x - car.x)
      mirror(state, car, t, width, trafficHalfLength, notify)
      if (dx > width + .066 || dz > 27) t[key] = false
      if (dz > 0 && dz < length + .05 && dx < width + .01 && t[key]) {
        car.d = t.d - length - .05
        car.speed = Math.min(car.speed, t.speed)
      } else if (Math.abs(dz) < length && dx < width && car.cool <= 0 && !t[key]) {
        contact(state, car, notify, 'Столкновение')
        if (car === p) { state.crashes++; t.pass = true; state.shake = 1 }
        car.cool = 1.02
        if (dz >= 0) {
          t[key] = true
          car.speed = Math.min(car.speed * .45, t.speed * .86)
          car.d = t.d - length - .115
        } else {
          car.speed *= .82
          t.d = car.d - length - .195
          t.speed = Math.min(t.speed, car.speed * .8)
        }
      }
      checkPass(state, car, t, width, length, dt, notify)
    }
    encounter(p, box.hitX, box.hitZ, 'follow')
    if (versus && !state.aiFinish) encounter(r, box.botX, box.botZ, 'rivalFollow')
  }
  state.gas = 1
  state.brake = p.cool > .63
  state.accelerating = p.bonus > .01
  state.rivalBoost = versus && r.bonus > .01
  state.top = Math.max(state.top, Math.round(p.speed * 3.6))
  if (p.d >= 3000) {
    p.d = 3000
    state.done = true
    state.won = versus && (!state.aiFinish || r.d < p.d)
  }
}
