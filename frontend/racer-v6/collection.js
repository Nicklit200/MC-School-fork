// Wheelbase, glass and roof stations are measured along the car, in metres.
// One additional model at each existing career tier. IDs 0..11 stay stable.
function spec(name, type, paint, kind, family, wheel, design, lights, profile, details={}) {
  const [length, width, height, , , wind] = profile
  return { name, type, paint, kind, family, wheel, design, lights, profile,
    length, width, height, mirror: -wind-.386, wing: 0, ...details }
}
export const newCars = [
  spec('Ирис','Городской хэтч','#fa7953',0,0,6,1,1,
    [1.894,.874,1.51,-1.192,1.203,-1.04,-.442,1.109,1.67,.315],
    {roofColor:0x171b23, round:.145, glass:.792, belt:.018}),
  spec('Атлас','Классический седан','#4f83b7',1,0,5,6,2,
    [2.364,.916,1.453,-1.427,1.44,-1.054,-.41,.907,1.501,.337],
    {round:.095, glass:.784, belt:.027, chrome:true, slope:.02}),
  spec('Бархан','Компактный кроссовер','#e8bd68',0,2,4,4,3,
    [2.108,.96,1.641,-1.319,1.274,-1.19,-.48,1.181,1.921,.374],
    {glass:.8, belt:.102, cladding:true, rails:true, round:.174}),
  spec('Бастион','Внедорожник','#6b8260',0,2,3,5,4,
    [2.364,1.025,1.836,-1.485,1.456,-1.22,-.625,1.711,2.173,.413],
    {glass:.823, round:.082, belt:.165, rails:true, cladding:true, slope:.016, roofColor:0x24282d}),
  spec('Турне','Спортуниверсал','#3142af',0,0,2,2,5,
    [2.437,.963,1.47,-1.491,1.457,-1.244,-.293,1.42,2.243,.354],
    {glass:.764, rails:true, chrome:true, round:.18, belt:.023}),
  spec('Вихрь','Раллийный хэтч','#e9edea',0,1,3,4,6,
    [2.041,.962,1.429,-1.346,1.298,-1.23,-.33,1.074,1.841,.344],
    {scoop:true, roofColor:0x272c32, cladding:true, flare:.023, rally:true, round:.175, wing:1}),
  spec('Флэш','Компактное купе','#85c32b',2,1,0,3,1,
    [2.087,.931,1.244,-1.302,1.274,-1.049,-.202,.588,1.653,.34],
    {glass:.697, round:.274, belt:-.023, chin:true}),
  spec('Метеор','Фастбэк','#763ac9',1,1,1,2,3,
    [2.43,.994,1.352,-1.533,1.485,-1.297,-.21,.611,2.057,.366],
    {roofColor:0x1c1c25, glass:.71, round:.23, flare:.016, chin:true, ducktail:true}),
  spec('Регент','Гранд-седан','#722237',1,0,0,6,4,
    [2.567,.991,1.489,-1.603,1.58,-1.184,-.297,1.04,1.857,.367],
    {glass:.756, round:.154, chrome:true, belt:.049, slope:.028}),
  spec('Рёв','Маслкар','#f57713',2,1,3,1,2,
    [2.448,1.025,1.356,-1.514,1.463,-.956,-.141,.804,1.793,.377],
    {round:.118, glass:.752, scoop:true, belt:.051, slope:.021, flare:.017, ducktail:true, chin:true}),
  spec('Стрела','Трековое купе','#0bb5d7',2,1,4,5,5,
    [2.369,1.041,1.229,-1.489,1.439,-1.277,-.193,.497,1.946,.362],
    {glass:.666, round:.25, flare:.023, belt:-.017, fins:true, chin:true, roofColor:0x161b22, wing:4}),
  spec('Зенит','Гиперкар','#ecebe6',2,1,1,3,6,
    [2.396,1.067,1.177,-1.483,1.387,-1.443,-.4,.235,1.831,.358],
    {glass:.641, round:.306, flare:.041, belt:-.044, fins:true, chin:true, roofColor:0x141820, louvers:true})
]

export function extendFleet(fleet, order) {
  newCars.forEach((car,tier) => {
    const base = fleet[order[tier]]
    // Trade acceleration against lateral grip within each class.
    const delta = [2,-1,-2,-3,1,2,3,-1,-2,3,2,3][tier]
    const [maxSpeed,engine,grip,recovery] = base.base
    fleet.push({...base, id:12+tier, type:car.type, name:car.name, family:car.family,
      base:[maxSpeed,engine+delta,grip-delta,recovery], color:car.paint, wheel:car.wheel,
      height:car.height, width:car.width, length:car.length/2.235, wind:car.mirror+.45,
      wing:car.wing, front:0, rear:0, skirt:0, hood:0 })
  })
}
