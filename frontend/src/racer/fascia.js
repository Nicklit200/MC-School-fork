import { optics } from './coachDetails.js'
// Each car has its own running light signature and intake geometry.
// The patch coordinates follow the bumper including the swept corners.
const mix=(a,b,t)=>a+(b-a)*t
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1)))
export function fascia({shape,studio,traffic,face,L,hatch,coupe,sill,paint,tube,box,oval,add,panel,black,trim,metal}){
 for(const q of [-1,1]){
   const rear=q>0
   const pt=(x,y,d)=>face(q,x,y,d)
   const patch=(color,depth,coat,fn,n=28,m=9)=>add(panel(n,m,(u,v)=>pt(...fn(u,v),depth)),color,coat)
   const slot=(color,left,right,low,high,taper,depth,coat=0)=>{
     patch(color,depth,coat,(u,v)=>[mix(left+taper*v,right-taper*v,u),mix(low,high,v)])
   }
   const strip=(color,r,d,fn,coat=0)=>tube(color,r,seq(28,u=>pt(...fn(u),d)),coat)
   slot(black,-.978,.978,sill-.008,sill+.062,.01,.024,7)
   strip(coupe?trim:metal,.006,.034,u=>[1.9*u-.95,sill+.044],3)
   if(traffic){
     if(!rear)slot(black,-.51,.51,.22,.46,.085,.029)
     else{
       slot(trim,-.416,.416,.39,.56,.056,.03)
       box(0xece9df,[0,.469,L+.048],[.445,.1,.011])
     }
     for(const side of [-1,1]){
       patch(rear?0xcc0814:0xcbecff,.041,4,(u,v)=>[side*mix(.456,.961,u), (rear?.659:.49)+.042*u+.094*v],10,2)
     }
     continue
   }
   if(!rear){
     const height=hatch?.499:coupe?.404:.493
     const low=sill+.079
     const bottom=hatch?.487:coupe?.689:.506
     const top=hatch?.588:coupe?.509:.413
     const extent=v=>mix(bottom,top,v)-.04*Math.pow(2*v-1,8)
     patch(trim,.014,7,(u,v)=>[(2*u-1)*(extent(v)+.028),mix(low-.017,height+.017,v)])
     patch(black,.022,0,(u,v)=>[(2*u-1)*extent(v),mix(low,height,v)])
     if(hatch&&studio){
       const cell=.041
       for(let row=0;row<7;row++)for(let j=-13;j<=13;j++){
         const x=(j+(row%2)*.5)*cell,y=low+.026+row*.034
         if(Math.abs(x)>extent(row/7)-.027)continue
         tube(0x282a2d,.0023,seq(7,k=>pt(x+.022*Math.sin(6.283*k),y+.022*Math.cos(6.283*k),.028)),7)
       }
     }else{
       for(let i=1;i<8;i++){
         const v=i/8
         strip(coupe?0x20232b:0x454954,.005,.028,t=>[(t*2-1)*extent(v),mix(low,height,v)],7)
       }
       if(!coupe){
         for(let j=-7;j<=7;j++){
           const x=j*.052
           tube(metal,.003,[pt(x,low,.032),pt(x,height,.032)],3)
         }
       }
     }
     if(!coupe){
       slot(0x090c13,-.496,.496,.541,.61,-.048,.013,7)
       strip(hatch?trim:metal,.008,.02,t=>[t-.5,.557],3)
     }
     // Small faceted, unbranded bonnet crest.
     const y=coupe?.496:.58
     for(const s of [-1,1]){
       tube(metal,.009,[pt(s*.053,y+.018,.035),pt(s*.025,y-.016,.039),pt(0,y+.008,.037)],3)
     }
   }else{
     const high=hatch?.789:coupe?.799:.773
     if(!hatch && !shape.lights){
       slot(0x160b12,-.7,.7,.664,high,-.109,.012,7)
       strip(0xe5101b,.009,.025,u=>[(2*u-1)*.706,high-.014],4)
       if(coupe)strip(0xe5101b,.006,.025,u=>[(2*u-1)*.706,high-.041],4)
     }
     slot(black,-.963,.963,sill+.008,sill+.187,.081,.017,7)
     for(let j=-3;j<=3;j++)box(trim,[j*.112,sill+.06,L-.012],[.013,.096,.117],.005,7,[.2,0,0])
     slot(trim,-.398,.398,.387,.568,.053,.012,7)
     box(black,[0,.479,L+.024],[.525,.139,.028],.011)
     box(0xe1e4dc,[0,.479,L+.041],[.481,.111,.008],.004)
     // Geometric registration graphic on a retroreflective plate.
     for(const s of [-1,1]){
       box(trim,[s*.073,.478,L+.048],[.017,.075,.005],0,0,[0,0,-s*.25])
       box(trim,[s*.028,.483,L+.048],[.016,.071,.005],0,0,[0,0,-s*.78])
       for(let j=0;j<3;j++)box(j===0?0x275db6:trim,[s*(.14+j*.033),.478,L+.047],[.013,.055,.005],0,0,[0,0,-.34])
     }
   }
   for(const s of [-1,1]){
     const at=(x,y,d)=>pt(x*s,y,d)
     if(!rear){
       // The three profiles are short projector clusters, twin modules and a narrow blade.
       const start=hatch?.496:coupe?.482:.443
       const rise=coupe?.065:hatch?.052:.037
       const depth=coupe?.095:hatch?.123:.105
       const lower=(u)=> (hatch?.513:coupe?.438:.532)+rise*u**2
       const lens=(u,v)=>{
         const bevel=.023*(2*v-1)**6
         const x=mix(start+bevel+.071*v,.961-bevel-.014*v,u)
         return [s*x,lower(u)+depth*v*(1-.184*u)]
       }
       if(shape.lights)optics(shape.lights,rear,s,pt,tube,patch,oval,(shape.belt||0)*.62-(coupe?.079:0))
       else {
       patch(black,.014,7,lens)
       patch(0x2d3a4b,.032,6,lens)
       const rail=(v,r,c,coat)=>strip(c,r,.036,u=>lens(.024+.945*u,v),coat)
       rail(.969,.006,trim,7)
       rail(hatch?.144:.821,.01,0xe3f6ff,4)
       if(coupe)rail(.587,.005,0xbce9ff,4)
       if(!coupe){
         const cells=hatch?[.57]:[.255,.648]
         for(const t of cells){
           const [x,y]=lens(t,.475)
           const center=pt(x,y,.019)
           const rot=-s*.32
           oval(0x536372,center,[.063,.044,.026],8,rot)
           oval(0xbde2ff,pt(x,y,.027),[.038,.029,.021],4,rot)
         }
       }
       if(!hatch){
         for(let j=0;j<3;j++){
           const offset=j*.038
           tube(0xc3ebff,.006,[pt(...lens(.72+offset*2.7,.164),.047),pt(...lens(.68+offset*2.7,.61),.047)],4)
         }
       }
       }
       const vent=(u,v)=>[s*mix((coupe?.716:.598)+v*(coupe?-.092:.086),.931-.042*v,u),mix(sill+.072,lower(u)-.033,v)]
       patch(black,.023,7,vent)
       for(let k=1;k<=3;k++)strip(trim,.009,.032,u=>vent(.085+.832*u,k/4),7)
       strip(paint,.012,.036,u=>vent(.96,u),1)
       if(hatch){
         const p=at(.769,.333,.04)
         oval(metal,p,[.055,.046,.026],3,-s*.35)
         oval(0xb3cad3,at(.769,.333,.053),[.041,.033,.024],6,-s*.35)
       }
     }else{
       if(shape.lights)optics(shape.lights,rear,s,pt,tube,patch,oval,(shape.belt||0)*.64)
       else {
       const corner=(u,v)=>[s*mix(hatch?.518:.416,.982-.014*v,u),.638+.055*u+.147*v-.043*u*v]
       patch(0x2d0610,.022,7,corner)
       patch(0x9d1122,.043,6,corner)
       strip(0xff172c,.012,.048,u=>corner(.026+.934*u,.848),4)
       strip(0xdc0412,.008,.048,u=>corner(.036+.907*u,.212),4)
       if(hatch){
         strip(0xf30922,.014,.049,u=>corner(.085,.211+.631*u),4)
       }else{
         const n=coupe?8:4
         for(let i=0;i<n;i++)strip(0xff1423,.007,.048,u=>corner(.201+.61*i/n+.072*u,.321+u*.36),4)
       }
       }
       strip(0xad1320,.013,.028,u=>[s*(.642+.213*u),.383+.041*u],7)
       for(const center of coupe?[.615,.773]:[.681]){
         const p=at(center,sill+.117,.056)
         const pipe=(u,r,z)=>[p[0]+r*Math.cos(2*Math.PI*u),p[1]+r*.82*Math.sin(2*Math.PI*u),p[2]+z]
         add(panel(32,2,(u,v)=>pipe(u,.067,-.117+.133*v)),metal,3)
         add(panel(32,2,(u,v)=>pipe(u,.056+.011*v,.016)),metal,3)
         add(panel(32,2,(u,v)=>pipe(u,.056,-.036+.052*v)),trim,7)
         add(panel(32,2,(u,v)=>pipe(u,.056*v,-.029)),black)
       }
     }
   }
 }
}
