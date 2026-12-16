import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const colors=['#ffbe13','#19e1ce','#ff425a','#9778ff','#e9f4ff','#2870ff']
const clamp=T.MathUtils.clamp
const lanes=[-5.25,-1.75,1.75,5.25]
const ink=0x142038, glass=0x29496a

// Bake the coloured pieces into one draw call per car or stretch of road.
function model(build) {
  const pieces=[]
  function part(geometry,color,x,y,z,rz=0,rx=0,ry=0){
    geometry=geometry.index ? geometry.toNonIndexed() : geometry
    geometry.deleteAttribute('uv')
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    if(!geometry.attributes.normal)geometry.computeVertexNormals()
    const rgb=new T.Color(color), attr=new Float32Array(geometry.attributes.position.count*3)
    for(let i=0;i<attr.length;i+=3) rgb.toArray(attr,i)
    geometry.setAttribute('color',new T.BufferAttribute(attr,3))
    pieces.push(geometry)
  }
  const box=(c,x,y,z,w,h,d,...rot)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,...rot)
  build(box,part)
  const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshLambertMaterial({vertexColors:true}))
  pieces.forEach(p=>p.dispose())
  return mesh
}
// Loft the body through transverse profiles. Width tapers at both bumpers.
function shell(rows){
  const pos=[],indices=[]
  rows.forEach(([z,w,y,base],r)=>{
    const h=y-base
    const ring=[[-.93,0],[-1,.18],[-1,.7],[-.985,.84],[-.93,.95],[-.79,.991],[-.48,1],[0,1.008],[.48,1],[.79,.991],[.93,.95],[.985,.84],[1,.7],[1,.18],[.93,0],[0,0]]
    ring.forEach(([a,b],j)=>{
      pos.push(a*w,base+b*h,z)
      const k=r*16+j,m=r*16+(j+1)%16
      if(r)indices.push(k-16,k,m-16,k,m,m-16)
    })
  })
  const end=(rows.length-1)*16
  for(let i=1;i<15;i++)indices.push(0,i,i+1,end,end+i+1,end+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function vehicle(kind,paint,decal,wing,rims,detail=true){
  const back=[1.99,2.2,2.31][kind], roof=[1.53,1.42,1.27][kind]
  const front=-back, pillar=[.96,.68,.45][kind], tail=[1.77,1.59,1.68][kind]
  const clear=0x0b1628, black=0x070b13, metal=0x8997b1
  const mesh=model((b,part)=>{
    const skin=(c,rows)=>part(shell(rows),c,0,0,0)
    skin(paint,[[front,.79,.64,.26],[front+.05,.9,.72,.24],[front+.18,.97,.8,.21],
      [front+.55,.99,.9,.21],[-1,.978,.945,.22],[.1,.957,.96,.22],[1.26,1,.995,.21],
      [back-.22,.99,.986,.23],[back-.05,.945,.934,.255],[back,.85,.85,.32]])
    skin(black,[[front-.04,.82,.29,.17],[front+.11,.98,.3,.16],[back-.18,.98,.3,.16],[back+.015,.84,.38,.2]])
    const cabin=[[-1.23,.9,.924,.89],[-1.12,.897,1.01,.9],[-.48,.779,roof-.045,.91],
      [-.34,.775,roof,.925],[pillar,.773,roof,.935],[pillar+.14,.792,roof-.047,.939],[tail,.9,1.005,.94]]
    skin(clear,cabin)
    skin(paint,[[-.51,.7,roof-.027,roof-.049],[-.36,.764,roof+.018,roof-.028],[pillar,.761,roof+.018,roof-.025],[pillar+.12,.7,roof-.022,roof-.05]])
    const beam=(c,a,z,w,h)=>{
      const A=new T.Vector3(...a),B=new T.Vector3(...z),mid=A.clone().lerp(B,.5)
      const g=new T.BoxGeometry(w,h,A.distanceTo(B))
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),B.sub(A).normalize()))
      part(g,c,...mid.toArray())
    }
    for(const s of [-1,1]){
      beam(paint,[s*.883,.955,-1.18],[s*.734,roof-.019,-.45],.064,.07)
      beam(paint,[s*.729,roof-.02,pillar+.06],[s*.854,1,tail],.113,.092)
      beam(black,[s*.832,.954,.13],[s*.758,roof-.04,.1],.064,.055)
      beam(metal,[s*.898,.96,-1.14],[s*.9,.996,tail],.023,.024)
      beam(ink,[s*.81,1.025,-.79],[s*1.04,1.05,-.76],.07,.05)
      part(new T.SphereGeometry(.12,12,6).scale(1.34,.57,.92),paint,s*1.058,1.075,-.76)
      b(black,s*.976,.27,0,.056,.104,2.26)
      b(paint,s*.994,.327,0,.034,.033,2.15)
      b(black,s*.963,.788,.013,.024,.038,.193)
      b(metal,s*.977,.797,.013,.017,.02,.165)
      for(const z of [front+.705,back-.694]){
        const wheel=(r,x,w,c,n)=>part(new T.CylinderGeometry(r,r,w,n),c,s*x,.392,z,Math.PI/2)
        wheel(.435,.966,.06,black,24);wheel(.395,.976,.171,0x10111a,32)
        wheel(.296,1.063,.017,rims?0xebb859:metal,24);wheel(.27,1.075,.02,black,24)
        if(detail){
          wheel(.204,1.087,.01,0x404550,24)
          b(0xef2925,s*1.098,.393,z+.158,.022,.184,.073)
          for(let j=0;j<10;j++){
            const angle=j*.628319
            b(rims?0xffcd6b:0xc2cbdb,s*1.115,.392+.155*Math.cos(angle),z+.155*Math.sin(angle),.027,.255,.036,0,angle+.15)
          }
          wheel(.079,1.137,.034,ink,12);wheel(.042,1.157,.01,metal,12)
        }
      }
      const light=(c,x,y,z,w,h,ang)=>b(c,s*x,y,z,w,h,.047,0,0,s*ang)
      light(black,.635,.673,front+.017,.514,.139,-.159)
      light(0xe4fdff,.637,.694,front-.011,.483,.04,-.159)
      light(0x9fe5ff,.787,.651,front+.011,.138,.049,-.159)
      light(black,.674,.404,front-.005,.306,.129,-.097)
      light(0xfa323b,.69,.76,back+.002,.406,.112,.129)
      light(0xff9a86,.69,.78,back+.029,.407,.026,.129)
      light(0xf21e34,.715,.416,back+.004,.221,.038,.154)
      light(metal,.618,.264,back+.026,.237,.094,.1)
      light(black,.618,.268,back+.046,.199,.067,.1)
      if(decal){
        b(black,s*.146,roof+.022,(pillar-.35)/2,.18,.018,pillar+.69)
        beam(black,[s*.146,.81,front+.18],[s*.146,.96,-1.16],.185,.018)
        b(black,s*.146,.61,back+.004,.18,.45,.012)
      }
      if(wing)b(ink,s*.624,1.09,back-.205,.06,.27,.15)
    }
    b(black,0,.499,front-.018,.963,.224,.061)
    for(let i=0;i<4;i++)b(0x273446,0,.415+.049*i,front-.052,.934,.013,.013)
    b(0x340b1e,0,.76,back+.008,1.02,.112,.038)
    b(0xff263d,0,.779,back+.031,1.01,.025,.014)
    b(black,0,.547,back+.005,.603,.19,.04)
    b(0xf2e5cf,0,.545,back+.029,.497,.13,.01)
    for(let j=-3;j<=3;j++)b(ink,j*.055,.544,back+.038,.028,.074,.01)
    if(wing)b(ink,0,1.242,back-.19,2.08,.054,.285,0,.08)
  })
  if(detail){
    mesh.material.dispose()
    mesh.material=new T.MeshPhongMaterial({vertexColors:true,shininess:62,specular:0x575560})
    mesh.material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 viewDir=normalize(vViewPosition);
        vec3 R=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
        float rim=pow(1.-clamp(dot(viewDir,normal),0.,1.),3.);
        vec3 sky=mix(vec3(.015,.021,.045),vec3(.46,.69,1.),smoothstep(-.04,.22,R.y));
        float strip=smoothstep(.86,.95,cos(18.*R.y+R.z*2.));
        float glass=1.-smoothstep(.035,.075,diffuseColor.r+diffuseColor.g+diffuseColor.b);
        outgoingLight+=sky*(.045+rim*.43+glass*.135);
        outgoingLight+=vec3(.8,.92,1.)*strip*smoothstep(.14,.41,R.y)*(.105+rim*.32);
        if(diffuseColor.r>.77 && diffuseColor.g<.19)outgoingLight+=vec3(.64,.014,.025);
        #include <opaque_fragment>`)
    }
  }
  return mesh
}
// A distant skyline stays at the horizon while the guard rails rush past.
function sunset(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=512
  const g=c.getContext('2d')
  const sky=g.createLinearGradient(0,0,0,480)
  ;['#4059bc','#8581d4','#eb90a6','#ffc27e','#ffba94'].forEach((col,i)=>sky.addColorStop(i/4,col))
  g.fillStyle=sky;g.fillRect(0,0,2048,512)
  const glow=g.createRadialGradient(844,350,28,844,350,243)
  glow.addColorStop(0,'#fffaaf');glow.addColorStop(.28,'#ffbf6ea8');glow.addColorStop(1,'#ff985000')
  g.fillStyle=glow;g.fillRect(0,0,2048,512)
  g.fillStyle='#fff9d0';g.beginPath();g.arc(844,350,43,0,Math.PI*2);g.fill()
  for(let i=0;i<95;i++){
    const x=Math.random()*2048,y=Math.random()*330
    g.fillStyle='rgba(255,215,196,.23)'
    g.beginPath();g.ellipse(x,y,Math.random()*107,Math.random()*3,0,0,Math.PI*2);g.fill()
  }
  for(let j=0;j<3;j++){
    g.fillStyle=['#e49798','#c58499','#9c7694'][j]
    g.beginPath();g.moveTo(0,512)
    for(let i=0;i<=2048;i+=8){
      const h=14+Math.abs(i-945)*.17
      g.lineTo(i,429+10*j-h*(.55+.24*Math.cos(i*.032+j)+.21*Math.sin(i*.012+j)+Math.random()*.09))
    }
    g.lineTo(2048,512);g.fill()
  }
  for(let i=0;i<120;i++){
    const x=570+Math.random()*435,w=5+Math.random()*17,h=12+Math.random()*64
    g.fillStyle=i%2?'#73678b':'#8c7192'
    g.fillRect(x,450-h,w,h);g.fillRect(x+w*.3,446-h,w*.4,h)
    if(i%7===0)g.fillRect(x+w*.5,430-h,1,25)
    g.fillStyle='#ffd49a'
    for(let y=454-h;y<450;y+=4)for(let k=1;k<w-2;k+=4)if(Math.random()<.25)g.fillRect(x+k,y,2,1.4)
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const skyPlane=new T.Mesh(new T.PlaneGeometry(540,135),new T.MeshBasicMaterial({map,fog:false}))
  skyPlane.position.set(0,48,-218)
  return skyPlane
}
function scenery(){
  return model((b,part)=>{
    b(0x343646,0,-.09,0,16,.18,60)
    b(0x537fa1,-58,-1,0,100,.5,60)
    b(0xda9985,38,-.55,0,60,.9,60)
    for(let i=0;i<130;i++){
      const x=-8-Math.random()*66
      b(i%3?0xffbe86:0xffe6bb,x,-.713,Math.random()*60-30,Math.random()*2+.3,.01,.095)
    }
    for(let i=-27;i<30;i+=6){
      for(const x of [-3.5,0,3.5])b(0xf5ebcf,x,.012,i,.13,.018,3.1)
      for(const s of [-1,1]){
        b(0xf6e6c6,s*7.12,.01,i,.16,.02,6)
        b(i%12===3?0xff5366:0xfff3e5,s*7.68,.17,i,.56,.34,6)
        b(0x575070,s*8,.6,i,.13,1.3,.14)
        b(0xffdcc2,s*8,1,i,.16,.22,6)
      }
    }
    for(let i=-20;i<=20;i+=20){
      const x=i===0?-10:11
      part(new T.CylinderGeometry(.13,.25,6,6),0x78495a,x,2.8,i,.13)
      for(let j=0;j<7;j++){
        const a=j*6.28/7
        part(new T.ConeGeometry(.65,3.4,4),j%2?0x147f76:0x34ad79,x-.4+Math.cos(a)*1.24,5.7,i+Math.sin(a)*1.24,0,1.65,Math.PI/2-a)
      }
      part(new T.DodecahedronGeometry(12,0).scale(1.05,.72+i*.012,1.24),i?0x815975:0xb57476,24,1,i)
    }
    for(const s of [-1,1]){
      b(0x353351,7.88*s,3.5,22,.15,7,.15)
      b(0x353351,6.85*s,7,22,2.2,.18,.27)
      b(0xfff4bc,6.4*s,6.88,22,1.3,.1,.25)
    }
  })
}
export function drive(canvas,setup,keys,tick,finish){
  const {car,paint,decal,parts,mode,level}=setup, garage=!mode, boss=mode.startsWith('boss')
  const renderer=new T.WebGLRenderer({canvas,antialias:garage,alpha:true})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65))
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.1,500)
  scene.fog=new T.Fog(0xffb392,48,210)
  scene.add(new T.HemisphereLight(0xfff4ef,0xe3bcff,1.8))
  const sun=new T.DirectionalLight(0xffe6c1,2.1)
  sun.position.set(-6,13,9);scene.add(sun)
  const disc=sunset();scene.add(disc)
  const road=scenery(),tiles=[road,...Array.from({length:5},()=>road.clone())]
  if(!garage)scene.add(...tiles)
  const ground=document.createElement('canvas')
  ground.width=ground.height=512
  const ctx=ground.getContext('2d')
  const texture=new T.CanvasTexture(ground)
  if(garage){
    const glow=ctx.createRadialGradient(256,256,5,256,256,256)
    glow.addColorStop(0,'#444e71');glow.addColorStop(.52,'#202744');glow.addColorStop(1,'#0c1022')
    ctx.fillStyle=glow;ctx.fillRect(0,0,512,512)
    for(const r of [137,142,169]){
      ctx.lineWidth=r===142?1.9:.65;ctx.strokeStyle=r===142?'#bdf9ff':'#637498'
      ctx.shadowColor='#2287ff';ctx.shadowBlur=6
      ctx.beginPath();ctx.arc(256,256,r,0,Math.PI*2);ctx.stroke()
    }
    ctx.shadowBlur=0
    for(let i=0;i<120;i++){
      ctx.save();ctx.translate(256,256);ctx.rotate(i*Math.PI/60)
      ctx.fillStyle=i%5?'#5c719c':'#acdefa';ctx.fillRect(0,148,1,i%5?3:8);ctx.restore()
    }
  }else{
    const data=ctx.createImageData(512,512)
    for(let i=0;i<data.data.length;i+=4){
      const x=(i/4)%512
      const value=59+Math.random()*31+6*Math.cos(x*.105)+4*Math.cos(x*.008)
      data.data.set([value-10,value-6,value+5,255],i)
    }
    ctx.putImageData(data,0,0)
    texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(1,18)
    texture.anisotropy=4
  }
  texture.colorSpace=T.SRGBColorSpace
  const surface=new T.Mesh(new T.PlaneGeometry(garage?11:15.15,garage?11:288),new T.MeshBasicMaterial({map:texture}))
  surface.rotation.x=-Math.PI/2;surface.position.set(0,.006,garage?0:-123);scene.add(surface)
  if(garage){
    scene.background=new T.Color(0x0c1022)
    disc.visible=false
    const rimLight=new T.DirectionalLight(0x88dfff,2.4)
    rimLight.position.set(4,3,-6);scene.add(rimLight)
  }
  const player=vehicle(car,colors[paint],decal,parts[1],parts[0])
  const rival=vehicle(mode==='boss1'?1:2,paint===2?colors[1]:colors[2],true,true,true)
  scene.add(player);if(!garage&&mode!=='solo')scene.add(rival)
  const traffic=garage?[]:Array.from({length:16},(_,i)=>{
    const mesh=vehicle(i%3,[0x81b3da,0xe9e5e2,0x71579a,0x4c79be,0x58ab99][i%5],false,false,false,false)
    scene.add(mesh)
    return {mesh,x:lanes[(i*3+Math.floor(i/4))%4],d:49+i*32,v:60+Math.random()*9}
  })
  const line=model(b=>{
    for(let i=0;i<28;i++)for(let j=0;j<3;j++)b((i+j)%2?ink:0xffffff,i*.5-6.75,.026,j*.5,.5,.02,.5)
    for(const s of [-1,1])b(ink,s*7,3,0,.25,6,.25)
    b(0xff3f61,0,6,0,14.4,.7,.25)
  })
  if(!garage)scene.add(line)
  const shade=document.createElement('canvas')
  shade.width=shade.height=128
  const pen=shade.getContext('2d'), gradient=pen.createRadialGradient(64,64,5,64,64,64)
  gradient.addColorStop(0,'rgba(0,0,8,1)');gradient.addColorStop(.62,'rgba(0,0,8,.84)');gradient.addColorStop(1,'rgba(0,0,8,0)')
  pen.fillStyle=gradient;pen.fillRect(0,0,128,128)
  const shadowTexture=new T.CanvasTexture(shade)
  const shadow=new T.Mesh(new T.PlaneGeometry(3.55,6.35),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.032
  for(const obj of [player,rival,...traffic.map(t=>t.mesh)])obj.add(shadow.clone())
  const brakes=model(b=>{
    for(const sign of [-1,1])b(0xff9f9f,sign*.667,.76,[2.036,2.246,2.356][car],.37,.074,.025,0,0,sign*.13)
  })
  brakes.material.emissive.set(0xff1425);brakes.visible=false;player.add(brakes)
  let yaw=-2.46, pitch=.31, drag=null,rotating=true
  function down(e){drag=[e.clientX,e.clientY];rotating=false;canvas.setPointerCapture(e.pointerId)}
  function move(e){if(drag){yaw+=(e.clientX-drag[0])*.012;pitch=clamp(pitch+(e.clientY-drag[1])*.009,.08,1.51);drag=[e.clientX,e.clientY]}}
  function up(){drag=null}
  if(garage){canvas.onpointerdown=down;canvas.onpointermove=move;canvas.onlostpointercapture=up}
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6,Math.sqrt((garage?960000:1050000)/(w*h))))
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  })
  resize.observe(canvas)
  let x=-1.75,d=0,v=0,rx=1.75,rd=0,rv=0,target=rx,near=0,top=0,combo=0,boost=0,slip=0
  let clock=0,until=0,msg='',hit=0,lastNear=-10,decision=0,last=performance.now(),frame,paused=false
  const vm=[164,182,201][car]+(parts[3]?15:0)+(parts[5]?18:0)
  const aiMax=145+level*8+(boss?13:0)
  let audio,osc,volume
  if(!garage&&window.AudioContext){
    audio=new AudioContext();osc=audio.createOscillator();volume=audio.createGain()
    osc.type='triangle';osc.connect(volume);volume.connect(audio.destination);volume.gain.value=0;osc.start()
  }
  function note(label){msg=label;until=clock+1.15}
  function follow(){
    camera.fov=55+v*.058;camera.updateProjectionMatrix()
    camera.position.set(x*.84,4.65,10.45+Math.max(0,1-camera.aspect)*4);camera.lookAt(x*.86,0,-8)
  }
  function update(dt){
    clock+=dt
    const gas=keys.has('up'), brake=keys.has('down')
    brakes.visible=brake
    const steer=Number(keys.has('right'))-Number(keys.has('left'))
    x=clamp(x+steer*dt*(5.2-car*.31+Number(parts[0])*.4+Number(parts[2])*.7)*Math.min(1,v/25),-6.06,6.06)
    player.rotation.z=T.MathUtils.damp(player.rotation.z,-steer*(parts[1]?.04:.09)*Math.min(v/60,1),9,dt)
    player.rotation.y=player.rotation.z*.85
    boost=Math.max(0,boost-dt*3)
    v=clamp(v+dt*(brake?parts[4]?-91:-70:gas?25+car*3+(parts[3]?4:0)+(parts[5]?4:0):-14),0,vm+boost)
    if(clock-lastNear>5)combo=0
    d+=v*dt/3.6
    if(mode!=='solo'){
      if(clock>decision){
        decision=clock+.38+Math.random()*.32
        const safe=l=>traffic.every(t=>Math.abs(t.x-l)>2||t.d-rd>31||t.d-rd< -7)
        if(!safe(target)&&Math.random()>(boss?.015:.2/level)){
          const options=lanes.filter(safe).sort((a,b)=>Math.abs(a-rx)-Math.abs(b-rx))
          if(options.length)target=options[0]
        }
      }
      rx+=clamp(target-rx,-dt*5,dt*5)
      rv=Math.min(aiMax,rv+(21+level*1.45)*dt)
      rd+=rv*dt/3.6
    }
    let drafting=false
    for(const t of traffic){
      const before=t.d-(d-v*dt/3.6)
      t.d+=t.v*dt/3.6
      if(t.d<d-32){
        t.d=Math.max(...traffic.map(a=>a.d))+25+Math.random()*16
        t.x=lanes[Math.floor(Math.random()*4)]
      }
      const dz=t.d-d,dx=Math.abs(t.x-x)
      if(Math.abs(dz)<3.86&&dx<1.94&&clock>hit&&v>t.v){
        v=12;hit=clock+1.2;combo=boost=0;note('Контакт!')
      }else if(dz>4&&dz<17&&dx<1.22&&v>t.v)drafting=true
      else if(before>0&&dz<=0&&dx>=1.94&&dx<3.12&&clock>hit){
        combo++;near++;lastNear=clock
        const gain=Math.round(9+(3.12-dx)*12+Math.min(combo,5))
        boost=Math.min(46,boost+gain);v=Math.min(vm+boost,v+gain)
        note('Впритирку  +'+gain+' км/ч');navigator.vibrate?.(25)
      }
      if(Math.abs(t.d-rd)<3.8&&Math.abs(t.x-rx)<1.94&&rv>t.v)rv=15
      t.mesh.position.set(t.x,0,-dz)
      t.mesh.visible=dz> -10&&dz<205
    }
    slip=drafting?slip+dt:0
    if(slip>.45){boost=Math.min(46,boost+dt*22);slip=0;note('Слипстрим')}
    top=Math.max(v,top)
    player.position.x=x;rival.position.set(rx,0,d-rd)
    follow()
    line.position.z=d-3000
    if(audio?.state==="suspended" && gas)void audio.resume()
    if(audio){osc.frequency.value=40+v*.94;volume.gain.value=keys.has('mute')?0:.027}
    return {meters:Math.min(3000,Math.floor(d)),speed:Math.round(v),near,top:Math.round(top),gap:Math.round(d-rd),combo,message:clock<until?msg:''}
  }
  let hud,stamp=0,started=false,slow=0
  function render(now){
    const dt=Math.max(0,Math.min(.5,(now-last)/1000));last=now
    paused=keys.has('pause')||document.hidden
    if(paused&&audio)volume.gain.value=0
    if(!paused){
      if(garage){
        if(rotating)yaw+=dt*.077
        const radius=Math.max(6.6,6.85/camera.aspect)
        camera.fov=44;camera.updateProjectionMatrix()
        camera.position.set(Math.sin(yaw)*Math.cos(pitch)*radius,.74+Math.sin(pitch)*radius,Math.cos(yaw)*Math.cos(pitch)*radius)
        camera.lookAt(0,1.02,0)
      }else{
        started ||= keys.has("up")
        if(started){
          const n=Math.max(1,Math.ceil(dt/.025))
          for(let j=0;j<n;j++)hud=update(dt/n)
        }else{
          player.position.x=x;rival.position.x=rx;line.position.z=-3000
          traffic.forEach(t=>t.mesh.position.set(t.x,0,-t.d))
          follow()
          hud={meters:0,speed:0,top:0,near:0,gap:0,combo:0,message:""}
        }
        if(dt>.05 && ++slow===7)renderer.setPixelRatio(Math.min(renderer.getPixelRatio(),Math.sqrt(420000/(canvas.clientWidth*canvas.clientHeight))))
        if(now-stamp>70){stamp=now;tick(hud)}
      }
      if(!garage)texture.offset.y=d/16
      tiles.forEach((m,i)=>m.position.z=(d%60)+60-i*60)
      renderer.render(scene,camera)
      if(!garage&&(d>=3000||rd>=3000)){finish(hud,d>=3000&&d>=rd);return}
    }
    frame=requestAnimationFrame(render)
  }
  frame=requestAnimationFrame(render)
  return ()=>{
    cancelAnimationFrame(frame);resize.disconnect();audio?.close()
    canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null
    for(const mesh of [brakes,shadow,surface,road,player,rival,line,disc,...traffic.map(t=>t.mesh)]){mesh.geometry.dispose();mesh.material.dispose()}
    disc.material.map.dispose();texture.dispose();shadowTexture.dispose();renderer.dispose()
  }
}
