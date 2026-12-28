import { CylinderGeometry, TorusGeometry } from 'three'

const floor = 0x141820
const plastic = 0x252a33
const leather = 0x424956
const seatInsert = 0x565e69
const satinMetal = 0x9caab6
const screen = 0x101c27
const indicator = 0x71b5e3

export function interior({ kind, studio, H, W, A, P, Q, C, box, tube, add, paint }) {
  const coupe = kind === 2
  const rear = kind === 0 ? 1.08 : 1.04
  const dashboardTop = coupe ? .817 : .897
  const dashboardZ = A + .27
  const driverX = -W * .362
  const wheelY = dashboardTop + .021
  const wheelZ = dashboardZ + .38
  const rounded = studio ? 1 : 0
  const cushion = (color, center, size, radius, rotation = 0) =>
    box(color, center, size, radius * rounded, 0, [rotation, 0, 0])

  box(floor, [0, .35, .34], [W * 1.64, .095, 2.67])
  cushion(plastic, [0, dashboardTop - .13, dashboardZ], [W * 1.62, .258, .41], .066)
  cushion(leather, [0, dashboardTop - .012, dashboardZ -.025], [W * 1.614, .064, .373], .028)
  cushion(plastic, [driverX, dashboardTop - .032, dashboardZ + .135], [.425, .09, .204], .038)
  cushion(floor, [0, .502, .025], [.275, .272, 1.82], .06)
  cushion(leather, [0, .644, .187], [.225, .066, .401], .028)
  cushion(plastic, [0, .645, -.471], [.235, .076, .356], .034)
  cushion(leather, [0, .57, rear - .25], [W * 1.4, .195, .49], .064)
  cushion(leather, [0, .756, rear], [W * 1.36, coupe ? .43 : .49, .178], .058, .2)

  for (const sign of [-1, 1]) {
    const x = sign * W * .369
    cushion(leather, [x, .558, -.083], [.516, .187, .586], .067, .055)
    cushion(leather, [x, .843, .177], [.495, .616, .152], .07, .177)
    const headrestY = coupe ? 1.125 : 1.248
    const rearRestY = coupe ? .953 : 1.058
    const rearRestZ = Math.min(rear + .045, Q + .64, C - .33)
    cushion(leather, [x, headrestY, .245], [.259, .163, .145], .042)
    cushion(leather, [x, rearRestY, rearRestZ], [.244, coupe ? .111 : .14, .127], .033)
    cushion(plastic, [sign * W * .749, .722, .135], [.095, .289, 1.72], .036)
    cushion(leather, [sign * W * .737, .829, .136], [.092, .066, 1.714], .024)

    if (!studio) continue
    cushion(seatInsert, [x, .619, -.173], [.301, .074, .391], .031, .055)
    cushion(seatInsert, [x, .843, .104], [.284, .494, .089], .037, .177)
    cushion(plastic, [x, .835, .259], [.397, .528, .072], .034, .177)
    cushion(seatInsert, [x, .632, rear - .251], [.469, .072, .364], .034)
    cushion(seatInsert, [x, .803, rear - .081], [.424, coupe ? .33 : .379, .055], .024, .193)
    for (const side of [-1, 1]) {
      const bolsterX = x + side * .201
      box(satinMetal, [x + side * .077, headrestY - .093, .255], [.012, .089, .014], .002, 3)
      cushion(leather, [bolsterX, .622, -.084], [.119, .108, .577], .047, .055)
      cushion(leather, [bolsterX, .849, .112], [.127, .565, .138], .053, .177)
      tube(paint, .0021, [[bolsterX-side*.044,.655,-.319],[bolsterX-side*.052,.681,-.174],[bolsterX-side*.049,.684,.074],[bolsterX-side*.036,.656,.176]])
      tube(paint, .0021, [[bolsterX-side*.035,.625,.007],[bolsterX-side*.053,.737,.04],[bolsterX-side*.053,.918,.071],[bolsterX-side*.045,1.083,.112]])
    }
    const inward = sign * W * .691
    cushion(leather, [inward, .758, .142], [.084, .081, .65], .028)
    cushion(floor, [inward, .795, -.025], [.083, .024, .247], .011)
    box(satinMetal, [inward, .808, -.042], [.023, .017, .142], .007, 3)
    tube(satinMetal, .0058, [[inward,.803,-.58],[inward,.801,-.36],[inward,.793,.281],[inward,.79,.639]], 3)
    const speaker = new CylinderGeometry(.093, .093, .015, 24)
    add(speaker.rotateZ(Math.PI / 2).translate(inward, .64, -.442), floor)
  }

  const steering = new TorusGeometry(.158, .019, studio ? 12 : 6, studio ? 48 : 24)
  steering.rotateX(-.265).translate(driverX, wheelY, wheelZ)
  add(steering, leather)
  cushion(plastic, [driverX, wheelY, wheelZ -.013], [.132, .096, .062], .027, -.265)
  for (const sign of [-1, 1]) {
    box(plastic, [driverX + sign * .085, wheelY - .013, wheelZ -.002], [.139, .032, .027], .009 * rounded, 0, [-.265, 0, sign * .145])
    if (studio) box(satinMetal, [driverX + sign * .089, wheelY - .025, wheelZ + .013], [.064, .008, .01], .002, 3)
  }
  cushion(plastic, [driverX, wheelY - .093, wheelZ + .007], [.036, .108, .036], .014, -.265)

  const mirrorY = H - .117
  const mirrorZ = P + .177
  cushion(floor, [0, mirrorY, mirrorZ], [.251, .07, .046], .016, -.19)
  if (studio) {
    box(satinMetal, [0, mirrorY, mirrorZ + .025], [.229, .052, .009], .008, 3, [-.19, 0, 0])
    tube(floor, .012, [[0,mirrorY,mirrorZ-.024],[0,mirrorY+.041,mirrorZ-.045],[0,H-.075,P+.067]])
    const clusterZ = dashboardZ + .242
    box(screen, [driverX, dashboardTop - .039, clusterZ], [.36, .088, .018], .018, 0, [-.177, 0, 0])
    for (const x of [driverX -.095, driverX +.095]) {
      tube(indicator, .0028, Array.from({length: 10}, (_, i) => {
        const angle = -.94 + i * .555
        return [x + .036 * Math.cos(angle), dashboardTop - .039 + .033 * Math.sin(angle), clusterZ + .011]
      }), 4)
      box(0xe85637, [x + .005, dashboardTop - .037, clusterZ + .014], [.031, .003, .005], 0, 4, [0, 0, .49])
    }
    box(floor, [0, dashboardTop - .1, clusterZ], [.283, .138, .041], .016, 0, [-.17, 0, 0])
    box(screen, [0, dashboardTop - .099, clusterZ + .024], [.248, .109, .01], .013, 0, [-.17, 0, 0])
    for (const x of [-.068, -.025, .025, .068]) box(indicator, [x,dashboardTop-.109,clusterZ+.031], [.027,.008,.003], 0, 4)
    for (const side of [-1, 1]) {
      const ventX = side * W * .608
      cushion(plastic, [ventX, dashboardTop -.049, clusterZ -.014], [.179, .056, .031], .013)
      for (let i = 0; i < 3; i++) box(satinMetal, [ventX,dashboardTop-.06+i*.011,clusterZ+.004], [.143,.004,.006], 0, 3)
    }
    box(satinMetal, [0,.713,-.419], [.031,.123,.039], .008, 3, [-.21,0,0])
    cushion(leather, [0,.774,-.43], [.081,.046,.085], .02, -.21)
    tube(satinMetal, .004, [[-.68,dashboardTop-.117,clusterZ],[0,dashboardTop-.133,clusterZ+.023],[.68,dashboardTop-.117,clusterZ]], 3)
  }
}
