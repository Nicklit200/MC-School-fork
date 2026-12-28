import { details } from './coachDetails.js'
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { interior } from './interior.js'
import { wheel } from './wheel.js'
import { fascia } from './fascia.js'

const {sin,cos,abs,PI,sqrt,exp,pow,min,max}=Math
const mix=T.MathUtils.lerp,clamp=T.MathUtils.clamp
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
const black=0x07080b, trim=0x1b1e23, metal=0xafb5be
const signs=[-1,1]
const cars=[
 // Half length and beam, roof, axles, windshield and backlight limits, tyre radius.
 [2.043,.913,1.479,-1.301,1.309,-1.18,-.427,.953,1.818,.335],
 [2.365,.954,1.405,-1.47,1.449,-1.158,-.258,.685,1.816,.350],
 [2.297,1.012,1.275,-1.425,1.359,-1.009,-.071,.526,1.873,.366]
]

function grid(n,m,point){
 const positions=[],indices=[]
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   positions.push(...point(i/n,j/m))
   const a=j*(n+1)+i,b=a+n+1
   if(i<n&&j<m)indices.push(a,b,a+1,b,b+1,a+1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 return geometry
}

function finishes(studio,traffic){
 if(traffic)return [new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.36,metalness:.48})]
 const base={vertexColors:true,side:T.DoubleSide}
 const standard=(metalness,roughness,extra={})=>new T.MeshStandardMaterial({...base,metalness,roughness,...extra})
 const glass=standard(.22,.073,{transparent:true,opacity:studio?.574:.764,depthWrite:false,envMapIntensity:1.18})
 const lenses=standard(.43,.11,{transparent:true,opacity:.27,depthWrite:false,envMapIntensity:1.7})
 const paint=studio?new T.MeshPhysicalMaterial({...base,metalness:.51,roughness:.253,clearcoat:.785,clearcoatRoughness:.14}):standard(.38,.244)
 const materials=[
   standard(.09,.5),paint,glass,standard(.89,.255),
   new T.MeshBasicMaterial({...base,toneMapped:false}),standard(.015,.72),
   lenses,standard(.5,.205),standard(.72,.118)
 ]
 return materials
}

// Local space is measured in metres. The car looks down -Z. Bundle surfaces by finish
// so that individual light elements, seams and fasteners do not each need a draw call.
export function sportsCar(kind,paint,decal,wing,rims,studio=false,traffic=false,kit={}){
 const shape=kit.shape ?? {}
 const [L,W,H,F,B,A,P,Q,C,radius]=shape.profile ?? cars[kind]
 const coupe=kind===2,hatch=kind===0
 const body=new T.Group(),parts=new Map(),wheels=[],materials=finishes(studio,traffic)
 body.name=['Пчёлка','Бриз','Хищник'][kind]
 const steps=studio?1:traffic?.216:.48
 const panel=(n,m,fn)=>grid(max(2,Math.ceil(n*steps)),max(1,Math.ceil(m*steps)),fn)
 function add(g,color,coat=0){
   if(traffic){
     if(coat===6)return
     if(coat===2)color=0x192331
     coat=0
   }
   const geom=g.index?g.toNonIndexed():g
   const c=new T.Color(color),n=geom.attributes.position.count,values=new Float32Array(n*3)
   for(let j=0;j<n;j++)c.toArray(values,j*3)
   geom.deleteAttribute('uv')
   geom.setAttribute('color',new T.BufferAttribute(values,3))
   if(!parts.has(coat))parts.set(coat,[])
   parts.get(coat).push(geom)
 }
 function batch(name){
   const group=new T.Group()
   group.name=name
   for(const [coat,shapes] of parts){
     const geometry=mergeGeometries(shapes)
     const mesh=new T.Mesh(geometry,materials[coat])
     if(name==='Cockpit'){
       // Occlusion from the roof and the dark headlining.
       const rgb=geometry.attributes.color
       for(let i=0;i<rgb.count;i++){
         const value=coat===4?.68:clamp((geometry.attributes.position.getY(i)-.6)*.66,.08,.56)
         rgb.setXYZ(i,rgb.getX(i)*value,rgb.getY(i)*value,rgb.getZ(i)*value)
       }
     }
     mesh.userData.finish=coat
     mesh.name=name+' '+coat
     group.add(mesh)
     shapes.forEach(g=>g.dispose())
   }
   parts.clear()
   return group
 }
 function box(color,center,dims,round=0,coat=0,rot=[0,0,0]){
   const g=round&&!traffic?new RoundedBoxGeometry(...dims,studio?2:1,round):new T.BoxGeometry(...dims)
   add(g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...center),color,coat)
 }
 function tube(color,r,points,coat=0){
   if(traffic&&r<.0085)return
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
   add(new T.TubeGeometry(curve,max(3,Math.round(points.length*(studio?1.48:traffic?.32:.76))),r,studio?7:4,false),color,coat)
 }
 function oval(c,center,dims,coat=0,rot=0){
   add(new T.SphereGeometry(1,studio?22:traffic?7:10,studio?12:traffic?4:6).scale(...dims).rotateY(rot).translate(...center),c,coat)
 }
 const tool={kind,shape,design:kit.design??0,studio,traffic,H,W,F,B,A,P,Q,C,L,radius,rims,box,tube,add,paint,panel,oval}
 const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
 const hump=(x,w)=>exp(-((x/w)**2))
 const sill=coupe?.121:.155,cut=radius+(coupe?.028:.039)
 // The high point of each fender sits over its tyre. The hood drops between them.
 const shoulder=z=>(coupe?.862:hatch?.918:.901)+(shape.belt||0)+(shape.slope??.053)*z/L
   +.028*hump(z-F,.61)+.043*hump(z-B,.64)
   -(coupe?.213:.179)*ease(F+.03,-L-.205,z)
   -.072*ease(B+.14,L+.05,z)
 const width=z=>W*(.948+((shape.flare||0)+(coupe?.067:.048))*hump(z-F,.66)+((shape.flare||0)+(coupe?.074:.052))*hump(z-B,.74)
   -.092*pow(abs(z/L),13))
 const wrap=(u,z)=>z-(shape.round?(z>0?.85:-1)*shape.round:(z>0?.185:-.239))*pow(abs(u),3.7)*pow(abs(z/L),9)
 const arch=z=>min(abs(z-F),abs(z-B))
 const edge=(z,y)=>{
   const belt=shoulder(z)-.139
   const dist=Math.hypot(arch(z),y-radius)-cut
   const waist=.016*hump(y-belt,.067)-.016*hump(y-belt+.121,.147)
   const crease=(coupe?.051:.029)*hump(y-(.323+.079*z),.123)*hump(z,.88)
   const bulge=.015*hump(dist,.074)+.004*hump(dist,.02)
   const u=clamp((y-sill)/(shoulder(z)-.059-sill),0,1)
   return width(z)-.056*((1-u)**5)+waist*(1-.82*hump(dist,.13))-crease+bulge-.033*u**10
 }
 const side=(s,z,y,d=0)=>[s*(edge(z,y)+d),y,wrap(1,z)]
 const upper=(x,z)=>{
   const t=abs(x),y=shoulder(z),w=edge(z,y-.059)
   const scoop=coupe?.069:.037
   const valley=scoop*hump(z-F,.758)*(1-ease(.42,.858,t))
   const ridge=.018*hump(t-.722,.094)*(hump(z-F,.89)+hump(z-B,.71))
   return [x*w,y+.022*(1-t*t)-.059*t**13-valley+ridge,wrap(t,z)]
 }
 const flankLimit=.91
 const bend=(x,z)=>z+(z>0?.113:-.139)*(1-x*x)
 const base=(x,z)=>upper(x*flankLimit,bend(x,z))
 const bumperEnd=(q,x)=>upper(x,L*q)
 // Separate openings for windshield, rear glass and wheel wells.
 for(const s of signs){
   const limits=[-L,F-cut,F+cut,B-cut,B+cut,L]
   for(let k=0;k<5;k++){
     const wheelWell=k%2===1
     add(panel(wheelWell?54:36,25,(u,t)=>{
       const z=mix(limits[k],limits[k+1],wheelWell?(1-cos(u*PI))/2:u)
       const low=wheelWell?radius+cut*sin(PI*u):sill
       return side(s,z,mix(low,shoulder(z)-.059,t))
     }),paint,1)
   }
   for(const axle of [F,B]){
     const lip=t=>side(s,axle+cut*cos(t*PI),radius+cut*sin(t*PI))
     add(panel(48,3,(u,t)=>{const a=lip(u);a[0]-=s*.31*t;return a}),black,5)
     tube(paint,.009,seq(44,lip),1)
     for(const q of signs){
       add(panel(2,9,(u,t)=>{const a=side(s,axle+q*cut,mix(sill,radius,t));a[0]-=s*.315*u;return a}),trim,5)
     }
   }
   add(panel(10,98,(u,t)=>upper(s*mix(flankLimit,1,u),mix(-L,L,t))),paint,1)
   const skirt=(t,u)=>side(s,mix(F+cut+.005,B-cut-.005,t),sill+.015+.072*u,.025*sin(u*PI)+.004)
   add(panel(28,6,skirt),coupe?trim:paint,coupe?7:1)
   tube(black,.009,seq(24,t=>skirt(t,.045)))
   for(const [z1,z2] of [[-L+.15,A-.061],[C+.025,L-.097]]){
     if(z2>z1)tube(black,.003,seq(28,t=>upper(s*(.718+.105*t),mix(z1,z2,t))))
   }
 }
 for(const q of signs){
   const z=q<0?A:C
   add(panel(52,30,(u,t)=>{
     const x=2*u-1
     return upper(x*flankLimit,mix(q*L,bend(x,z),t))
   }),paint,1)
 }
 box(black,[0,sill+.088,0],[W*1.42,.129,L*1.709],.039)
 // Symmetric wraparound fascia. Match the top and the vertical seams exactly.
 function face(q,x,y,d=0){
   const z=L*q,top=bumperEnd(q,x)
   const t=clamp((y-sill)/(top[1]-sill),0,1)
   const shape=.012*hump(y-.46,.14)-.012*hump(y-.30,.069)-.024*(1-t)**9+.038*t**7
   return [x*edge(z,y),y,top[2]+q*(shape*(1-abs(x)**5)*(1-t**10)+d)]
 }
 for(const q of signs){
   add(panel(56,24,(u,t)=>{
     const x=2*u-1
     return face(q,x,mix(sill,bumperEnd(q,x)[1],t))
   }),paint,1)
 }
 fascia({...tool,face,bumperEnd,sill,hatch,coupe,metal,black,trim})
 if(!traffic)body.add(batch('Body'))

 // The canopy meets the doors and deck on common boundary curves. Only seals,
 // pillars and roof are opaque; the glazing has actual openings behind it.
 function roof(x,t){
   const arch=sin(PI*t),w=(shape.glass??(hatch?.751:coupe?.708:.731))*W
   return [x*(w+.027*arch),H-.048*(1-arch)-.033*x*x-.018*x**10,
     mix(P,Q,t)+(2*t-1)*.099*(1-x*x)]
 }
 function cabin(t,u,s,d=0){
   const a=upper(s*flankLimit,mix(A,C,t)),b=roof(s,t)
   return [mix(a[0],b[0],u)+s*(sin(PI*u)*.022+d),mix(a[1],b[1],u)+.035*sin(PI*u),
     mix(a[2],b[2],u)+.062*sin(PI*u)*(2*t-1)]
 }
 function screen(q,x,u,d=0){
   const a=base(x,q<0?A:C),b=roof(x,q<0?0:1)
   return [mix(a[0],b[0],u)+x*sin(PI*u)*.022,
     mix(a[1],b[1],u)+sin(PI*u)*(.035+.019*(1-x*x))+d,
     mix(a[2],b[2],u)+q*(sin(PI*u)*.062+d*.62)]
 }
 // Frame the glass with rounded corners and a narrow ceramic border.
 function pane(fn,l,r,lo,hi,round,tint){
   const ends=(v,inset)=>{
     const u=mix(lo+inset,hi-inset,v)
     const w=round*(1-sqrt(max(0,1-max(0,(abs(v-.5)-.32)/.18)**2)))
     return [l(u)+inset*.42+w,r(u)-inset*.42-w,u]
   }
   for(const [inset,c,coat] of [[0,paint,1],[.021,black,7]]){
     for(const side of [0,1]){
       add(panel(4,28,(t,v)=>{
         const a=ends(v,inset)
         const b=inset?ends(v,0):[0,1,v]
         return fn(mix(a[side],b[side],t),mix(a[2],b[2],t))
       }),c,coat)
       add(panel(32,5,(t,v)=>{
         const a=ends(side,inset)
         const b=inset?ends(side,0):[0,1,side]
         return fn(mix(mix(a[0],a[1],t),mix(b[0],b[1],t),v),mix(a[2],b[2],v))
       }),c,coat)
     }
   }
   add(panel(34,24,(t,v)=>{
     const a=ends(v,.02)
     return fn(mix(a[0],a[1],t),a[2])
   }),tint,2)
 }
 add(panel(32,30,(u,t)=>roof(2*u-1,t)),shape.roofColor??paint,1)
 for(const s of signs){
   pane((t,u)=>screen(s,2*t-1,u),()=>s<0?.021:.045,()=>s<0?.979:.955,
     s<0?.012:.037,.946,.018,s<0?0x192331:0x101925)
   pane((t,u)=>cabin(t,u,s),u=>.023+.019*u,u=>1-(coupe?.102+.141*u:hatch?.046+.024*u:.035+.048*u),
     .043,.904,.027,0x151f2c)
   const midZ=coupe?.491:.142
   const post=(u)=>{
     const z=mix(A,P,u)-sin(PI*u)*.062
     return (midZ+.068*u-z)/(mix(C,Q,u)+sin(PI*u)*.062-z)
   }
   add(panel(5,20,(t,v)=>{
     const u=mix(.041,.918,v)
     return cabin(post(u)+(t-.5)*.084/mix(C-A,Q-P,u),u,s,.005)
   }),black,7)
   if(!coupe){
     add(panel(4,19,(t,u)=>cabin(.813+t*.014,u*.861+.058,s,.004)),trim,7)
   }
   const end=coupe?.876:hatch?.929:.941
   tube(coupe?trim:metal,.008,seq(30,t=>cabin(mix(.057,end,t),.047,s,.006)),coupe?7:3)
   tube(trim,.005,seq(26,t=>roof(.909*s,t)))
   tube(black,.005,seq(22,t=>cabin(.023+.019*t,t,s,.001)),7)
   const handle=(z,y)=>{
     const c=side(s,z,y,.008)
     oval(0x161a20,c,[.012,.025,.102],7)
     box(coupe?trim:paint,side(s,z,y+.007,.02),[.034,.029,.177],.014,coupe?7:1)
   }
   const seam=(z0,z1)=>{
     const points=seq(24,t=>{
       const z=mix(z0,z1,ease(.17,1,t))-.023*sin(PI*t)
       return side(s,z,mix(sill+.08,shoulder(z)-.059,t),.0025)
     })
     for(const u of [.98,.956,.93,.91])points.push(upper(s*u,z1))
     tube(0x13181f,.0036,points)
   }
   seam(F+cut+.069,A+.165)
   seam(coupe?.739:.109,midZ)
   handle(midZ-.134,shoulder(midZ)-.181)
   if(!coupe){
     const tailZ=B-.19
     tube(0x13181f,.0035,seq(30,t=>{
       const z=B-cut-.068+.286*ease(.24,.98,t)
       return side(s,z,mix(sill+.08,shoulder(z)-.062,t),.002)
     }))
     handle(tailZ-.195,shoulder(tailZ)-.183)
   }
   if(!traffic)body.add(batch("Canopy "+s))
   tube(black,.032,[cabin(.09,.125,s),[s*(W-.02),shoulder(A)+.043,A+.379],[s*(W+.088),shoulder(A)+.084,A+.386]])
   const z=A+.386,y=shoulder(A)+.091,x=W+.086
   oval(black,[s*x,y-.018,z],[.139,.061,.092],7,s*.185)
   oval(paint,[s*x,y+.009,z-.008],[.139,.061,.091],1,s*.185)
   oval(trim,[s*x,y,z+.062],[.121,.056,.031],7,s*.185)
   oval(0xc3d3de,[s*x,y,z+.083],[.108,.045,.016],8,s*.185)
   tube(0xd0d5da,.004,seq(9,t=>[s*(x+.035+t*.099),y-.009,z-.095+.057*t*t]),3)
   if(!traffic)body.add(batch("Mirror "+s))
   if(studio){
     const wiper=(t)=>screen(-1,mix(s<0?-.854:-.098,s<0?-.034:.766,t),.087+.021*sin(t*PI),.011)
     tube(trim,.006,seq(19,wiper))
     tube(trim,.009,[screen(-1,s*.425,.024,.007),wiper(.55)])
   }
 }
 if(hatch){
   tube(trim,.009,seq(17,t=>screen(1,-.324+.831*t,.127+.079*t,.016)))
   tube(black,.013,seq(10,t=>screen(1,-.18+.25*t,.07+.105*t,.019)))
   box(paint,[0,H-.062,Q+.118],[1.365,.053,.224],.024,1,[.105,0,0])
   box(0xe31123,[0,H-.086,Q+.224],[.494,.022,.021],.008,4)
 }else{
   const a=roof(0,.84)
   const profile=new T.Shape()
   profile.moveTo(-.12,-.012)
   profile.bezierCurveTo(-.032,.012,.05,.093,.092,.084)
   profile.lineTo(.12,-.022);profile.closePath()
   const fin=new T.ExtrudeGeometry(profile,{depth:.028,bevelSegments:3,bevelThickness:.009,bevelSize:.006,curveSegments:9})
   add(fin.translate(0,0,-.014).rotateY(-PI/2).translate(...a),paint,1)
   tube(0xe41928,.01,seq(14,t=>screen(1,-.266+t*.532,.108,.015)),4)
 }
 if(coupe && !shape.scoop){
   tube(black,.012,seq(32,t=>upper(1.75*t-.875,L-.055)),7)
   for(const s of signs){
     for(let i=0;i<4;i++){
       add(panel(5,6,(t,u)=>upper(s*(.55+.118*t),-1.865+.061*i+.041*u+.091*t)),trim,7)
     }
     add(panel(12,9,(t,u)=>side(s,mix(.365+.412*u,.868,t),.303+.381*u,.004)),black,7)
     tube(trim,.012,seq(15,t=>side(s,.365+.412*t,.303+.381*t,.016)))
   }
 }
 if(shape.profile&&!traffic)details({...tool,face,cut,sill,side,upper,roof,screen})
 if(decal)for(const s of signs){
   const stripe=(f)=>add(panel(6,24,(u,t)=>{const a=f(s*((decal===3?.51:.042)+u*(decal===2?.069:.173)),t);a[1]+=.004;return a}),decal===2?metal:black,7)
   stripe(roof)
   stripe((x,t)=>upper(x,mix(-L,A-.137,t)))
   if(C+.132<L)stripe((x,t)=>upper(x,mix(C+.132,L,t)))
 }
 if(wing){
   const z=hatch?Q+.136:L-.2,y=(hatch?H+.133:shoulder(z)+.21)+((kit.wing??3)-3)*.035
   for(const s of signs){
     box(trim,[s*.563,y-.105,z],[.041,.22,.107],.018,7,[-.21,0,0])
     box(trim,[s*.885,y,z],[.022,.106,.284],.01,7)
   }
   box(trim,[0,y,z],[1.81,.045,.257],.021,7,[.147,0,0])
 }
 if(!traffic && kit.hood){
   for(const s of signs)for(let k=0;k<kit.hood+1;k++){
     add(panel(12,4,(t,u)=>{const a=upper(s*(.34+.238*t),A-.22-.081*k+.035*u);a[1]+=.009+.012*Math.sin(u*PI);return a}),trim,7)
   }
 }
 if(!traffic && kit.skirt)for(const s of signs)box(trim,[s*(W-.042),sill-.011,(F+B)*.5],[.118,.032+.018*kit.skirt,B-F-2*cut+.08],.009,7)
 if(!traffic)for(const q of signs){
   const lip=q<0?kit.front:kit.rear
   if(lip)add(panel(30,4,(t,u)=>face(q,1.91*t-.955,sill-.003+.029*u,.031+lip*.029*(1-u))),trim,7)
 }
 if(traffic){
   for(const z of [F,B])for(const s of signs){
     const x=s*(W-.122)
     for(const [r,w,dx,color] of [[radius,.23,0,black],[radius*.74,.012,.12,0x69717d],[radius*.45,.014,.132,trim]]){
       add(new T.CylinderGeometry(r,r,w,14).rotateZ(PI/2).translate(x+s*dx,radius,z),color)
     }
   }
   return batch('Traffic')
 }
 body.add(batch('Glasshouse'))
 interior(tool)
 box(0x161b22,[0,hatch?.865:coupe?.79:.836,(C+1.092)/2],[W*1.494,.061,C-1.12],.022)
 for(const x of [-.475,.475]){
   add(new T.CylinderGeometry(.104,.104,.012,24).translate(x,hatch?.897:coupe?.822:.868,C-.314),trim)
 }

 const cockpit=batch('Cockpit')
 // Keep the seatbacks and head restraints inside the swept roof on low coupes.
 if(coupe && H<1.275)cockpit.scale.y=(H-.088)/1.21
 body.add(cockpit)
 wheel(tool)
 const assembly=batch('Wheel')
 for(const s of signs)for(const z of [F,B]){
   const hub=new T.Group()
   hub.name=(z===F?'Front':'Rear')+(s<0?' L':' R')
   hub.position.set(s*(W-.127+(coupe?.006:0)),radius,z)
   const tyre=assembly.clone()
   tyre.scale.x=s
   hub.add(tyre)
   const offset=[.187,.207,.233][kind]
   box([coupe?0xec301a:0xaa201c,0x235ec2,0xf7ba22,0x8cdd34][kit.caliper??0],[s*.058,0,offset],[.029,.164,.061],.014,1)
   box(trim,[s*.072,0,offset],[.006,.052,.021],0,7)
   hub.add(batch('Caliper'))
   wheels.push({hub,tyre,front:z===F})
   body.add(hub)
 }
 // Only the red tail strip changes with braking, not the white running lights.
 for(const s of signs)tube(0xff8664,.016,seq(18,t=>face(1,s*mix(hatch?.55:.49,.915,t),.721+t*.036,.055)),4)
 const stop=batch('Stop lamps')
 stop.visible=false;body.add(stop)
 body.userData.animate=(distance,turn,braking)=>{
   stop.visible=braking
   for(const w of wheels){
     w.tyre.rotation.x=-distance/radius
     if(w.front)w.hub.rotation.y=turn
   }
 }
 return body
}
