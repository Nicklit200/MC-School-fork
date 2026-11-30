/** Deterministic, bounded repair of homework diagrams. The same compiler
 * that creates the PDF checks every candidate. No model or external IO. */
import {compileVisual} from './visual-tasks.mjs';
import {renderDiagram} from './diagrams.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const PREFIX='WORKBOOK_RENDER_VISUAL_';
export function visualReason(error) {
  const m=String(error?.message ?? '');
  if(/graph range|invalid bounds|Unsupported gridStep|must be \[min,max\]/i.test(m))return PREFIX+'RANGE';
  if(/isolated visible solutions|Coincident graphs|Zeros need|Intersections need|Too many intersections/i.test(m))return PREFIX+'ROOTS';
  if(/evaluation point|graph value is not visible|Comparison level must be visible|Comparison has an undefined interval|Comparison interval cannot be classified|Graph marker not on/i.test(m))return PREFIX+'VALUE';
  if(/function parameters|Unexpected denominator|Missing denominator|denominator must not be zero|base must be positive|Frequency exceeds|coefficients must have|Unsupported plot function|Invalid function/i.test(m))return PREFIX+'PARAMETERS';
  if(/geometry|polygon|vertex|vertices|rectangle|circle radius|Radius must|Height must|visual dimension/i.test(m))return PREFIX+'GEOMETRY';
  if(/fraction circle|equal circle sectors/i.test(m))return PREFIX+'FRACTION';
  if(/objective|Draw requires|polynomial function|polynomial or rational|Comparison level is only/i.test(m))return PREFIX+'OBJECTIVE';
  return PREFIX+'SPEC';
}
const clone=s=>JSON.parse(JSON.stringify(s));
function clean(s) {
  if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Invalid visual specification');
  const v=clone(s);
  for(const k of Object.keys(v))if(v[k]===null)delete v[k];
  if(v.type==='graph'){
    // Optional fields have no meaning outside their objective.
    if(v.objective!=='value')delete v.at;
    if(v.objective!=='aboveBelow')delete v.level;
    if(Array.isArray(v.series))for(const f of v.series)if(f&&typeof f==='object'&&f.denominator==null)f.denominator=[];
  }
  v.language=v.language??'de';
  return v;
}
const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==='object'
  ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordered(v[k])])):v;
export function visualKey(spec) {
  const v=clean(spec);
  delete v.xRange;delete v.yRange;delete v.language;
  return JSON.stringify(ordered(v));
}
function verify(spec) {
  const compiled=compileVisual(spec);
  for(const block of compiled.blocks)
    if(['graph','geometry','coordinateGrid'].includes(block.type))renderDiagram(block);
  // In homework the reference answer stays internal. Validate it as well,
  // since answer markers outside the function are not valid mathematics.
  if(compiled.teacherDiagram)renderDiagram(compiled.teacherDiagram);
  return spec;
}
const series=(kind,parameters,denominator=[])=>({kind,parameters,denominator});
function graphVariant(original,i) {
  const {objective}=original;
  const old=original.series;
  if(!Array.isArray(old)||old.length!==(objective==='intersections'?2:1))return null;
  const n=(i%7)-3, root=(i%5)-2, sign=i%2===0?1:-1;
  const width=1+Math.floor(i/7)%2;
  const y=root;
  function make(f,j){
    switch(f.kind){
      case 'linear': {
        const m=(j===0?sign:-sign)*width;
        return series('linear',[m,y-m*n]);
      }
      case 'quadratic': {
        const a=j===0?sign:-sign, h=root+j;
        // For zero finding, use two visible roots h±width. For
        // intersections, force a common point without coincident curves.
        const k=objective==='zeros'?-a*width*width:y-a*(n-h)**2;
        return series('quadratic',[a,-2*a*h,a*h*h+k]);
      }
      case 'constant':
        return objective==='zeros'?null:series('constant',[y+j]);
      case 'polynomial': {
        const degree=Array.isArray(f.parameters)?f.parameters.length-1:-1;
        if(degree<1||degree>4)return null;
        let coeff=[1];
        for(let r=0;r<degree;r++){
          const zero=((root+r+j+4)%5)-2;
          const next=Array(coeff.length+1).fill(0);
          coeff.forEach((c,k)=>{next[k]-=c*zero;next[k+1]+=c;});coeff=next;
        }
        coeff=coeff.map(c=>c*(j===0?sign:-sign));
        if(objective==='intersections'){
          const val=coeff.reduce((a,c,k)=>a+c*n**k,0);
          coeff[0]+=y-val;
        }
        return series('polynomial',coeff);
      }
      default:return null; // No silent change of advanced function families.
    }
  }
  const functions=old.map(make);
  if(functions.some(f=>!f))return null;
  const candidate={type:'graph',language:original.language,objective,series:functions,xRange:[-5,5],yRange:[-10,10]};
  if(objective==='value')candidate.at=n;
  if(objective==='aboveBelow')candidate.level=y;
  return candidate;
}
function geometryVariant(original,i) {
  const {figure,objective}=original;
  const a=2+i%8,b=3+Math.floor(i/8)%4,c=2+(i*3)%7;
  const spec={type:'geometry',language:original.language,figure,objective,vertices:[],parameters:[],index:0};
  if(['circle','cube','sphere'].includes(figure))spec.parameters=[a];
  else if(['cylinder','cone'].includes(figure))spec.parameters=[a,b];
  else if(figure==='cuboid')spec.parameters=[a,b,c];
  else if(figure==='triangle')spec.vertices=[[0,0],[a,0],[i%3,b]];
  else if(figure==='rectangle')spec.vertices=[[0,0],[a,0],[a,b],[0,b]];
  else if(figure==='quadrilateral')spec.vertices=[[0,0],[a+2,0],[a,b],[0,b]];
  else if(figure==='polygon'){
    const n=original.vertices?.length;
    if(!Number.isInteger(n)||n<3||n>8)return null;
    spec.vertices=Array.from({length:n},(_,k)=>{
      const theta=2*Math.PI*k/n;
      return [Number((a*Math.cos(theta)).toFixed(3)),Number((b*Math.sin(theta)).toFixed(3))];
    });
  }else return null;
  if(['side','angle'].includes(objective))spec.index=Math.min(
    Number.isInteger(original.index)&&original.index>=0?original.index:0,spec.vertices.length-1);
  return spec;
}
export function repairHomeworkVisual(raw,reserved=[],seed=1) {
  let original;
  try{original=clean(raw);}catch(e){return {code:visualReason(e)};}
  const used=new Set();
  for(const s of Array.isArray(reserved)?reserved.slice(0,40):[]){
    try{used.add(visualKey(s));}catch{/* only known valid history constrains the plan */}
  }
  let reason;
  try{
    verify(original);
    if(!used.has(visualKey(original)))return {spec:original,repaired:false};
    reason=PREFIX+'DUPLICATE';
  }catch(e){reason=visualReason(e);}
  const candidates=[];
  // First try new bounds without changing the function or objective.
  if(original.type==='graph'){
    for(const [xRange,yRange] of [[[-5,5],[-10,10]],[[-10,10],[-10,10]],[[-3,3],[-6,6]]])
      candidates.push({...original,xRange,yRange});
  }
  for(let offset=0;offset<40;offset++){
    const i=((Number.isSafeInteger(seed)?seed:1)*7+offset)%40;
    let v=null;
    if(original.type==='graph')v=graphVariant(original,i);
    if(original.type==='geometry')v=geometryVariant(original,i);
    if(original.type==='fractionCircle'){
      const parts=4+2*(i%11);
      const selected=2+2*(Math.floor(i/11)%(parts/2-1));
      v={type:'fractionCircle',language:original.language,parts,selected};
    }
    if(v)candidates.push(v);
  }
  for(const candidate of candidates){
    try{
      const normalized=clean(candidate);
      if(used.has(visualKey(normalized)))continue;
      verify(normalized);
      return {spec:normalized,repaired:true,reason};
    }catch{/* Reject, never waive the mathematical check. */}
  }
  return {code:reason};
}

// Internal file-to-file protocol: neither stdout nor logs contain the model
// response or a pupil's materials. No raw exception text crosses this boundary.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const input=JSON.parse(await readFile(process.argv[2],'utf8'));
    const output=repairHomeworkVisual(input.spec,input.reserved,input.seed);
    await writeFile(process.argv[3],JSON.stringify(output),'utf8');
  }catch{process.exitCode=1;}
}
