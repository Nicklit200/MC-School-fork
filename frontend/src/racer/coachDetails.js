const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
const mix=(a,b,t)=>a+(b-a)*t
const carbon=0x171a20, bright=0xa7b0be
const pi=Math.PI

export function details({shape, W, A, B, F, C, L, radius, cut, paint, side, roof, upper, screen, face, box, tube, panel, add, sill}) {
  const offset=(v,y)=>[v[0],v[1]+y,v[2]]
  for (const sign of [-1,1]) {
    if(shape.rails) {
      const rail=t=>roof(sign*.84,.098+.814*t)
      tube(carbon,.026,seq(27,t=>offset(rail(t),.042+.025*Math.sin(pi*t))),7)
      tube(bright,.011,seq(27,t=>offset(rail(t),.061+.025*Math.sin(pi*t))),3)
      for (const t of [.032,.947]) box(carbon,offset(rail(t),.024),[.068,.068,.164],.02,7)
    }
    if(shape.chrome) {
      tube(bright,.008,seq(32,t=>side(sign,mix(F+cut+.04,B-cut-.04,t),sill+.113,.012)),3)
      for(const q of [-1,1]) tube(bright,.012,seq(34,t=>face(q,sign*t*.897,.343,.042)),3)
    }
    if(shape.cladding) {
      const arch=(axle,t,v)=>{
        const angle=t*pi
        const reach=cut+.006+.066*v
        return side(sign,axle+reach*Math.cos(angle),radius+reach*Math.sin(angle),.019+.013*Math.sin(v*pi))
      }
      for(const axle of [F,B]) {
        add(panel(64,6,(t,v)=>arch(axle,t,v)),carbon,7)
        tube(0x474e59,.006,seq(50,t=>arch(axle,t,.88)),7)
      }
      box(carbon,[sign*(W-.032),sill+.035,(F+B)*.5],[.114,.114,B-F-2*cut+.021],.019,7)
    }
    if(shape.chin) {
      for(const q of [-1,1]) {
        add(panel(26,5,(t,v)=>face(q,sign*t*.939,sill+.017*v,.022+.071*(1-v))),carbon,7)
        tube(paint,.006,seq(28,t=>face(q,sign*t*.94,sill+.005,.095)),1)
      }
    }
    if(shape.fins) {
      for(let k=0;k<3;k++){
        const z=F+cut+.068+.071*k
        add(panel(4,10,(t,u)=>side(sign,z+.03*t+.084*u,.387+.385*u-.035*k,.014)),carbon,7)
      }
      for(const q of [-1,1])tube(carbon,.021,seq(11,t=>face(q,sign*(.762+.192*t),.226+.064*t,.058)),7)
    }
    if(shape.rally){
      for(const u of [.31,.64]){
        const v=face(-1,sign*u,.516,.064)
        box(carbon,v,[.186,.105,.069],.032,7)
        box(0xfaf1d1,offset([v[0],v[1],v[2]-.037],0),[.146,.074,.009],.004,4)
      }
    }
    if(shape.ducktail) {
      const z=L-.077
      add(panel(24,7,(t,v)=>offset(upper(t*.899*sign,z-.118+.159*v),.009+.066*v*v)),paint,1)
      tube(carbon,.016,seq(26,t=>offset(upper(sign*.9*t,L-.035),.064)),7)
    }
  }
  if(shape.scoop){
    const nose=A-(L+A)*.584
    const scoop=(u,v)=>offset(upper(.472*u-.236,nose+.347*v),.014+.055*(1-v*v)*(1-Math.pow(2*u-1,8)))
    add(panel(36,12,scoop),paint,1)
    add(panel(28,4,(u,t)=>offset(scoop(u,0),-.052*t*(1-Math.pow(2*u-1,8)))),carbon,7)
    tube(carbon,.009,seq(31,u=>scoop(u,0)),7)
  }
  if(shape.louvers)for(let i=0;i<6;i++) {
    add(panel(26,3,(u,v)=>screen(1,1.52*u-.76,.094+.113*i+.058*v,.029+.02*v)),carbon,7)
  }
}

// The lamp sockets follow the swept bumper, including at the outer corners.
export function optics(code, rear, sign, pt, tube, patch, oval, height) {
  const red=0xff2033, white=0xe6f7ff, on=rear?red:white
  const y=height+(rear?.715:.553)
  const at=(x,dy,d)=>pt(sign*x,y+dy,d)
  const line=(fn,w=.01,c=on,coat=4)=>tube(c,w,seq(22,t=>at(...fn(t),.052)),coat)
  const flat=code===2 || code===4
  const base=(u,v)=>[sign*(.456+.501*u+.016*v),y+(v-.5)*(flat?.154:.127)+.03*u*u]
  patch(rear?0x320914:0x10151e,.038,7,base,24,7)
  patch(rear?0xa5121f:0x547183,.046,6,base,24,7)
  if(code===1 || code===4 && !rear) {
    for(const x of (code===4?[.592,.814]:[.707])){
      const r=code===1?.079:.056
      oval(0x11151c,at(x,.009,.05),[r+.031,r+.025,.031],7,-sign*.29)
      oval(0x8597ae,at(x,.009,.071),[r*.76,r*.76,.026],8,-sign*.29)
      tube(on,.009,seq(38,t=>at(x+Math.cos(2*pi*t)*r,.01+Math.sin(2*pi*t)*r,.092)),4)
      oval(on,at(x,.009,.093),[r*.41,r*.41,.011],4,-sign*.29)
    }
  }else if(code===2){
    for(let i=0;i<3;i++) {
      const x=.524+i*.157
      line(t=>[x-.026*t,-.044+.104*t],.023)
      line(t=>[x+.044-.026*t,-.044+.104*t],.008)
    }
    line(t=>[.46+.48*t,.075+.022*t],.006,bright,3)
  }else if(code===3){
    line(t=>[.481+.458*t,.042+.024*t*t],.012)
    line(t=>[.932-.062*t,.059-.094*t],.013)
    line(t=>[.87-.204*t,-.035+.012*t],.008)
    if(rear)line(t=>[.49*t,.042],.009)
  }else if(code===4){
    for(let i=0;i<3;i++)line(t=>[.59+.115*i+.092*t,-.026+.087*t],.014)
    line(t=>[.942-.481*t,.066-.04*t],.009)
  }else if(code===5){
    for(const dy of [-.025,.034])line(t=>[.47+.478*t,dy+.036*t*t],.009)
    for(let i=0;i<6;i++)line(t=>[.501+.071*i+.022*t,-.016+.037*t+.001*i*i],.006)
  }else{
    line(t=>[.463+.314*t,.042-.065*t],.011)
    line(t=>[.777+.157*t,-.023+.083*t],.014)
    for(let i=0;i<4;i++)line(t=>[.658+i*.061+.025*t,.023+.031*t],.006)
  }
}
