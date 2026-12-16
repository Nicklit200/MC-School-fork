import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const {sin,cos,abs,PI,sqrt,exp,pow}=Math
const mix=T.MathUtils.lerp
const v=p=>new T.Vector3(...p)
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
const black=0x080a10, trim=0x141923, chrome=0xb9c5d1, windowTint=0x0b1626
const cars=[
 // half length, half width, roof height, front and rear wheel centres, glass and roof limits
 [2.015,.924,1.467,-1.315,1.30,-1.17,-.43,.93,1.79],
 [2.297,.951,1.403,-1.46,1.41,-1.20,-.35,.61,1.73],
 [2.322,.998,1.261,-1.47,1.425,-1.05,-.13,.575,1.84]
]

// Each grid has shared normals within a panel and a separate edge at a crease.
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

// A lightweight clear coat. The moving reflection is evaluated in world space,
// so the paint, glass and metal all reflect the same light banks.
function finishMaterial(studio){
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:85,specular:0x363844})
 mat.customProgramCacheKey=()=>studio?'showroom':'highway'
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float coat; varying float surfaceKind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surfaceKind=coat;')
   shader.fragmentShader='varying float surfaceKind;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 V=normalize(vViewPosition);
    vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
    float edge=pow(1.-clamp(dot(V,normal),0.,1.),3.);
    float glass=1.-step(.4,abs(surfaceKind-2.));
    float metal=1.-step(.4,abs(surfaceKind-3.));
    float lacquer=1.-step(.4,abs(surfaceKind-1.));
    float shine=glass*.33+lacquer*.19+metal*.55;
    float band=abs(R.y-.36+.11*R.z-.04*R.x);
    float key=1.-smoothstep(.032,.068,band);
    float rim=1.-smoothstep(.02,.041,abs(R.y-.79-.13*R.x));
    float soft=1.-smoothstep(.05,.4,abs(R.y-.57));
    float horizon=smoothstep(-.085,.06,R.y);
    vec3 radiance=mix(vec3(.026,.028,.052),vec3(.18,.24,.34),horizon);
    ${studio ? `
    radiance+=vec3(.52,.72,1.)*soft*.38;
    radiance+=vec3(.79,.88,1.)*key*(.26+.74*abs(R.x));
    radiance+=vec3(1.,.98,.93)*rim*.87;
    radiance+=vec3(.3,.55,.91)*(1.-smoothstep(.01,.06,abs(R.y+.24)));
    ` : `
    radiance+=vec3(.98,.49,.26)*(1.-smoothstep(0.,.26,abs(R.y-.13)));
    radiance+=vec3(.31,.46,.88)*smoothstep(.25,.95,R.y);
    radiance+=vec3(1.,.86,.68)*pow(max(0.,dot(R,normalize(vec3(-.5,.4,-1.)))),36.);
    `}
    outgoingLight*=1.-metal*.4-glass*.62-lacquer*.095;
    outgoingLight+=radiance*shine*(.5+edge*1.95);
    if(surfaceKind>3.5)outgoingLight=diffuseColor.rgb*1.75;
    #include <opaque_fragment>`)
 }
 return mat
}

export function sportsCar(kind,paint,decal,wing,rims,studio=false){
 const [L,W,H,F,B,A,P,Q,C]=cars[kind]
 const coupe=kind===2,hatch=kind===0,radius=coupe?.365:.35
 const body=new T.Group(),parts=[],wheels=[],material=finishMaterial(studio)
 const signs=[-1,1]
 // Keep the silhouette and material boundaries, thin out only the interior samples on track.
 const panelGrid=(n,m,fn)=>grid(studio?n:Math.max(2,Math.ceil(n*.55)),studio?m:Math.max(1,Math.ceil(m*.56)),fn)
 function add(g,color,coat=0){
   const geom=g.index?g.toNonIndexed():g
   const c=new T.Color(color),n=geom.attributes.position.count,values=new Float32Array(n*3)
   for(let j=0;j<n;j++)c.toArray(values,j*3)
   geom.deleteAttribute('uv')
   geom.setAttribute('color',new T.BufferAttribute(values,3))
   geom.setAttribute('coat',new T.BufferAttribute(new Float32Array(n).fill(coat),1))
   parts.push(geom)
 }
 function batch(){
   const mesh=new T.Mesh(mergeGeometries(parts),material)
   parts.forEach(g=>g.dispose());parts.length=0
   return mesh
 }
 function box(color,center,dims,round=0,coat=0,rot=[0,0,0]){
   const g=round?new RoundedBoxGeometry(...dims,studio?2:1,round):new T.BoxGeometry(...dims)
   add(g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...center),color,coat)
 }
 function tube(color,r,points,coat=0){
   const curve=new T.CatmullRomCurve3(points.map(v))
   add(new T.TubeGeometry(curve,Math.max(3,Math.round(points.length*(studio?1.6:.8))),r,studio?8:4,false),color,coat)
 }
 const height=z=>.965+.035*z/L-(coupe?.061:0)-.205*pow(Math.max(0,-z/L),6)-.052*pow(Math.max(0,z/L),12)
 const width=z=>W*(.964+.035*exp(-((z-F)**2)/.26)+.042*exp(-((z-B)**2)/.32)-.11*pow(abs(z/L),14))
 const rimZ=(x,z)=>z-(z>0?.104:-.145)*pow(abs(x/W),3)*pow(abs(z/L),6)
 const flank=(z,u)=>{
   const arch=Math.min(abs(z-F),abs(z-B))
   const cut=radius+.055
   const bottom=arch<cut-1e-7?radius+sqrt(cut*cut-arch*arch):.167
   const high=height(z)-.069
   const y=mix(bottom,high,u)
   const flare=.024*exp(-((Math.hypot(arch,y-radius)-cut)**2)/.0019)
   const crease=.012*exp(-((y-.703)**2)/.0018)
   return [width(z)+flare+crease-.047*pow(1-u,4)-.016*pow(u,7),y,rimZ(W,z)]
 }
 const top=(x,z)=>{
   const t=abs(x),w=flank(z,1)[0]
   const y=height(z)+.017*(1-t*t)-.069*pow(t,11)+.017*exp(-((t-.72)**2)/.006)*Math.min(1,abs(z))
   return [x*w,y,rimZ(x*W,z)]
 }
 const count=studio?134:92
 add(panelGrid(46,count,(u,t)=>top(2*u-1,mix(-L,L,t))),paint,1)
 for(const s of signs){
   // Cut the side panels around the tyre rather than covering the body with a black disc.
   const cut=radius+.055
   const breaks=[-L,F-cut,F+cut,B-cut,B+cut,L]
   for(let k=0;k<5;k++){
     add(panelGrid(k===1||k===3?40:26,18,(u,t)=>{
       const z=mix(breaks[k],breaks[k+1],k%2?(1-cos(u*PI))/2:u)
       const a=flank(z,t)
       a[0]*=s
       return a
     }),paint,1)
   }
   for(const z of [F,B]){
     const lip=t=>[s*(width(z+cos(t)*cut)+.009),radius+sin(t)*cut,z+cos(t)*cut]
     add(panelGrid(40,2,(u,t)=>{const a=lip(PI*u);a[0]-=s*.29*t;return a}),black)
     tube(paint,.019,range(28,t=>lip(t*PI)),1)
     for(const end of signs)box(black,[s*(W-.11),.245,z+end*cut],[.21,.22,.038])
   }
   box(trim,[s*(W-.057),.171,0],[.125,.111,B-F-.73],.042)
   box(paint,[s*(W-.035),.218,0],[.111,.087,B-F-.81],.036,1)
 }
 box(black,[0,.227,0],[W*1.75,.15,L*1.78],.065)
 // Curved front and rear valances, with the grille and lamps mapped onto the same surface.
 for(const s of signs){
   const rear=s>0
   const face=(x,y,push=0)=>[x,y,s*(L+push-(rear?.104:.145)*pow(abs(x/width(L*s)),3)-.022*pow((y-.53)/.4,4))]
   add(panelGrid(52,18,(u,t)=>{
     const x=2*u-1,end=top(x,L*s)
     const a=face(end[0],mix(.17,end[1],t))
     const corner=flank(L*s,t)
     a[0]=mix(a[0],Math.sign(x)*corner[0],abs(x)**7)
     a[2]=mix(a[2],corner[2],abs(x)**7)
     a[2]=mix(a[2],end[2],t**10)
     return a
   }),paint,1)
   function panel(c,pts,depth,coat=0){
     const [a,b,d,e]=pts
     add(panelGrid(22,4,(u,t)=>face(mix(mix(a[0],b[0],u),mix(e[0],d[0],u),t),mix(mix(a[1],b[1],u),mix(e[1],d[1],u),t),depth)),c,coat)
   }
   const band=(c,y,w,h,taper,depth)=>panel(c,[[-w,y],[w,y],[w-taper,y+h],[taper-w,y+h]],depth)
   band(black,.155,.79,.112,.024,.021)
   band(trim,.192,.77,.033,.01,.029)
   if(!rear){
     band(black,.225,coupe?.63:.53,.284,.133,.024)
     for(let row=0;row<7;row++)band(0x303743,.248+row*.037,(coupe?.59:.49)-row*.018,.009,.002,.033)
     band(black,.573,.476,.062,-.064,.022)
   }else{
     band(black,.677,.655,.108,-.079,.024)
     band(trim,.246,.555,.108,.068,.015)
     for(let j=-3;j<=3;j++)box(black,[j*.129,.24,L-.016],[.019,.13,.118],.008)
     box(black,[0,.482,L+.014],[.55,.18,.042],.019)
     box(0xe4eef9,[0,.483,L+.038],[.494,.127,.013],.006)
     // Three slanted bars and an original geometric M emblem on the rear plate.
     for(const m of [-1,1]){
       box(inkColor,[m*.078,.483,L+.048],[.018,.085,.008],0,0,[0,0,-m*.25])
       box(inkColor,[m*.03,.482,L+.048],[.019,.081,.008],0,0,[0,0,-m*.78])
       for(let j=0;j<3;j++)box(j===0?0x2074ce:inkColor,[m*(.142+j*.029),.482,L+.049],[.014,.055,.008],0,0,[0,0,-.34])
     }
   }
   for(const q of signs){
     const sidePanel=(c,pts,d,k)=>panel(c,pts.map(([x,y])=>[x*q,y]),d,k)
     if(!rear){
       sidePanel(black,[[.555,.28],[.787,.246],[.774,.481],[.633,.473]],.022)
       sidePanel(trim,[[.598,.31],[.761,.28],[.751,.337],[.607,.355]],.032)
       sidePanel(black,[[.334,.555],[.784,.552],[.811,.711],[.435,.654]],.035)
       for(let j=0;j<3;j++){
         const x=.498+j*.093
         sidePanel(0xe0f3ff,[[x,.592],[x+.065,.594],[x+.079,.633],[x+.014,.629]],.049,4)
       }
       tube(0xcdedff,.012,[[.369,.57],[.738,.568],[.791,.677]].map(([x,y])=>face(x*q,y,.054)),4)
     }else{
       sidePanel(0x360917,[[.345,.645],[.792,.661],[.813,.81],[.335,.792]],.036)
       const path=range(16,t=>face(q*mix(hatch?.32:coupe?.014:.208,.765,t),.754+t*t*.023,.051))
       tube(0xff1332,.018,path,4)
       tube(0xff2542,.012,range(14,t=>face(q*(.394+t*.362),.682+t*.014,.054)),4)
       for(let j=0;j<5;j++){
         const x=.473+j*.061
         tube(0xf42434,.009,[face(q*x,.7,.052),face(q*(x+.035),.738,.053)],4)
       }
       sidePanel(0x9b0a1a,[[.583,.383],[.755,.389],[.749,.417],[.569,.406]],.031)
       box(chrome,[q*.631,.271,L-.044],[.233,.107,.132],.047,3)
       box(black,[q*.631,.271,L+.023],[.193,.076,.026],.032)
     }
   }
 }

 // Canopy cross sections share their boundaries with the windscreen and side glass.
 function cabin(t,u,side,offset=0){
   const z=mix(mix(A,P,u),mix(C,Q,u),t)
   const arc=sin(t*PI)
   const x=mix(.908,.742,u)+.028*sin(u*PI)+.028*arc-.027*(1-arc)**3
   const y=mix(height(z)-.021,H-.038+.037*arc,u)+.042*sin(PI*u)
   return [side*(W*x+offset),y,z]
 }
 function screen(q,x,u,offset=0){
   const a=cabin(q>0?1:0,u,1)
   return [x*a[0],a[1]+(1-x*x)*(.044+.009*sin(u*PI))+offset,a[2]+q*(1-x*x)*(.132-.054*u)]
 }
 for(const s of signs){
   add(panelGrid(34,18,(u,t)=>screen(s,u*2-1,t)),paint,1)
   add(panelGrid(34,16,(u,t)=>screen(s,(u*2-1)*.955,.055+t*.884,.006)),black)
   add(panelGrid(34,16,(u,t)=>screen(s,(u*2-1)*.923,.088+t*.816,.012)),windowTint,2)
   add(panelGrid(32,16,(u,t)=>cabin(u,t,s)),paint,1)
   const mid=coupe?.662:.504
   for(const [a,b] of [[.016,mid],[mid,coupe?.86:.943]]){
     const patch=(u,t,off)=>{
       const inset=Math.pow(abs(t-.5)*2,6)*.022
       return cabin(mix(a+inset,b-inset,u),.087+.797*t,s,off)
     }
     add(panelGrid(22,12,(u,t)=>patch(u,t,.007)),black)
     add(panelGrid(22,12,(u,t)=>patch(.026+.948*u,.037+.926*t,.013)),windowTint,2)
   }
   tube(chrome,.009,range(28,t=>cabin(.023+.889*t,.09,s,.014)),3)
   const exterior=(z,y,depth=.005)=>{
     const x=flank(z,T.MathUtils.clamp((y-.167)/(height(z)-.236),0,1))[0]
     return [s*(x+depth),y,z]
   }
   const shut=z=>tube(0x33262b,.0046,range(16,t=>exterior(z-.05*sin(t*PI),mix(.254,height(z)-.072,t),.003)))
   shut(F+.493);shut(coupe?.805:.21)
   if(!coupe)tube(0x33262b,.0048,range(22,t=>exterior(B-.473+.262*t**4,.25+t*.675)),0)
   for(const z of coupe?[.648]:[.052,.855]){
     box(black,exterior(z,.794,.006),[.019,.044,.18],.014)
     box(paint,exterior(z,.805,.023),[.036,.032,.172],.015,1)
   }
   tube(trim,.031,[cabin(.1,.14,s),[s*(W+.037),1.025,-.742]])
   const mirror=[s*(W+.118),1.046,-.754]
   add(new T.SphereGeometry(1,studio?20:10,studio?12:6).scale(.142,.069,.094).translate(...mirror),paint,1)
   add(new T.SphereGeometry(1,studio?18:10,studio?8:5).scale(.118,.054,.03).translate(mirror[0],mirror[1],mirror[2]+.059),trim)
   add(new T.SphereGeometry(1,studio?16:10,studio?8:5).scale(.105,.043,.019).translate(mirror[0],mirror[1],mirror[2]+.075),chrome,3)
   for(const z of [[-L+.15,A-.061],[C+.025,L-.097]]){
     if(z[0]<z[1])tube(0x242025,.004,range(18,t=>top(s*(.718+.115*t),mix(z[0],z[1],t))))
   }
   if(coupe){
     tube(black,.022,range(10,t=>top(s*(.43+.03*t),-1.83+.463*t)))
     tube(black,.013,range(10,t=>top(s*(.52+.03*t),-1.8+.416*t)))
   }
 }
 const roof=(x,t)=>{
   const a=cabin(t,1,1)
   return [x*a[0],a[1]+.044*(1-x*x)+.016*sin(t*PI),a[2]+(t*2-1)*.078*(1-x*x)]
 }
 add(panelGrid(26,28,(u,t)=>roof(2*u-1,t)),paint,1)
 if(decal)for(const s of signs){
   const stripe=(f)=>add(panelGrid(6,24,(u,t)=>{const a=f(s*(.042+u*.173),t);a[1]+=.008;return a}),black,2)
   stripe(roof)
   stripe((x,t)=>top(x,mix(-L,A-.137,t)))
   if(C+.132<L)stripe((x,t)=>top(x,mix(C+.132,L,t)))
 }
 if(hatch){
   tube(trim,.011,range(12,t=>screen(1,-.28+.89*t,.144+.067*t,.029)))
   tube(black,.015,range(7,t=>screen(1,-.19+.45*t,.092+.083*t,.032)))
   box(paint,[0,H-.035,Q+.152],[1.403,.061,.215],.026,1,[.075,0,0])
   box(0xe31223,[0,H-.069,Q+.234],[.48,.027,.02],.01,4)
 }
 if(!hatch){
   const a=roof(0,.807)
   add(new T.SphereGeometry(1,14,9).scale(.034,.091,.126).rotateX(-.37).translate(...a),paint,1)
   tube(0xf91721,.011,range(14,t=>screen(1,-.288+t*.576,.13,.025)),4)
 }
 if(coupe){
   tube(trim,.023,range(28,t=>top(1.76*t-.88,L-.085)))
   for(const s of signs){
     for(let i=0;i<3;i++){
       const z=.759+i*.074
       tube(black,.013,range(6,t=>exteriorVent(t,z,s)))
     }
   }
 }
 function exteriorVent(t,z,s){
    const a=flank(z-.068*t,.18+t*.39)
    return [s*(a[0]+.003),a[1],a[2]]
 }
 if(wing){
   const z=hatch?Q+.136:L-.2,y=hatch?H+.133:1.168
   for(const s of signs){
     box(trim,[s*.563,y-.105,z],[.048,.204,.107],.02,0,[-.21,0,0])
     box(trim,[s*.885,y,z],[.029,.126,.284],.013)
   }
   box(trim,[0,y,z],[1.81,.057,.257],.025,0,[.147,0,0])
 }
 body.add(batch())

 // Build one axle-end at the origin and share its geometry across the four wheels.
 const segments=studio?48:20
 const ring=(r,w,x,c,coat=0)=>add(new T.CylinderGeometry(r,r,w,segments).rotateZ(PI/2).translate(x,0,0),c,coat)
 const torus=(r,t,x,c,coat=0)=>add(new T.TorusGeometry(r,t,studio?10:4,segments).rotateY(PI/2).translate(x,0,0),c,coat)
 const alloy=rims?0xe2b365:kind===0?0xcbd1dd:0x727d8d
 const rr=radius-(coupe?.062:.084)
 ring(radius,.193,0,0x0d0e13)
 torus(radius-.04,.04,.081,0x101117)
 torus(radius-.037,.003,.121,0x303036)
 torus(rr,.012,.124,alloy,3)
 ring(rr,.032,.101,black)
 ring(rr*.782,.012,.119,0x6a6d77,3)
 ring(rr*.48,.014,.125,0x333743,3)
 const spokes=rims?7:5
 for(let j=0;j<spokes;j++){
   const a=2*PI*j/spokes
   for(const m of signs){
     const tip=a+m*(rims?.185:.205)
     const start=[.153,.038*cos(a),.038*sin(a)],end=[.134,rr*cos(tip),rr*sin(tip)]
     const axis=v(end).sub(v(start)),mid=v(end).lerp(v(start),.5)
     const spoke=new T.BoxGeometry(.033,.03,axis.length())
     spoke.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize()))
     add(spoke.translate(...mid.toArray()),alloy,3)
   }
   if(studio)for(let k=0;k<6;k++){
     const angle=a+2*PI*k/(spokes*6)
     add(new T.CylinderGeometry(.008,.008,.004,6).rotateZ(PI/2).translate(.126,rr*.684*cos(angle),rr*.684*sin(angle)),black)
   }
 }
 ring(.078,.039,.152,alloy,3);ring(.043,.024,.169,black);ring(.026,.01,.182,chrome,3)
 for(let j=0;j<5;j++){
   const a=PI*2*j/5
   add(new T.CylinderGeometry(.008,.008,.012,6).rotateZ(PI/2).translate(.176,.059*cos(a),.059*sin(a)),trim)
 }
 const wheel=batch()
 for(const s of signs)for(const z of [F,B]){
   const hub=new T.Group()
   hub.position.set(s*(W-.119),radius,z)
   const tyre=wheel.clone();tyre.scale.x=s
   hub.add(tyre)
   box(coupe?0xff3820:0xc5202a,[s*.128,0,.159],[.017,.154,.068],.008)
   hub.add(batch())
   wheels.push({hub,tyre,front:z===F})
   body.add(hub)
 }
 const brakeLight=new T.MeshBasicMaterial({color:0xff6147})
 for(const s of signs)tube(0xff5634,.025,range(12,t=>{
   const x=.33+.43*t
   return [s*x,.754+(x/.765)**2*.023,L+.058-.104*pow(x/width(L),3)]
 }))
 const stop=batch();stop.material=brakeLight;stop.visible=false;body.add(stop)
 body.userData.animate=(distance,turn,braking)=>{
   stop.visible=braking
   for(const w of wheels){
     w.tyre.rotation.x=-distance/radius
     if(w.front)w.hub.rotation.y=turn
   }
 }
 return body
}
const inkColor=0x142034
