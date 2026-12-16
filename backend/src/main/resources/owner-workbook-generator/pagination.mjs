/**
 * Physical A4 page packing for the canonical Mindcrafti renderer.
 * Heights are conservative estimates in millimetres, matched to styles.css.
 * WeasyPrint geometry QA remains authoritative and can request a repack.
 */
const mm = (value, fallback='4mm') => {
  const v = String(value ?? fallback);
  const n = Number.parseFloat(v);
  if (!Number.isFinite(n)) throw new TypeError('Invalid layout length');
  return n * (v.endsWith('mm') ? 1 : v.endsWith('px') ? 25.4/96 : v.endsWith('em') ? 16*25.4/96 : 1);
};
const wrapped = (value, chars=84) => Math.max(1, Math.ceil(String(value ?? '').length / chars));
const childrenHeight = (items, teacher=false, gap=3.6) =>
  (items || []).reduce((sum,block)=>sum+blockHeightMm(block,teacher),0) + Math.max(0,(items || []).length-1)*gap;
const checkInt = (value, fallback, min, max) => {
  const n = value ?? fallback;
  if (!Number.isInteger(n) || n<min || n>max) throw new TypeError('Expected integer '+min+'..'+max);
  return n;
};

/** A visible response line is 2.4 mm high with 7.2 mm between lines. */
export function handwritingHeightMm(lines) {
  const n = checkInt(lines,0,0,30);
  return n ? 4 + 2.4*n + 7.2*(n-1) + 1 : 0;
}

export function blockHeightMm(b, teacher=false) {
  switch (String(b?.type ?? '')) {
    case 'exercise': {
      const title = b.title ? 7 + 4.5*(wrapped(b.title,50)-1) : 0;
      const subtitle = b.subtitle ? 3 + 4.5*wrapped(b.subtitle,78) : 0;
      const description = b.description ? 4 + 5*wrapped(b.description,76) : 0;
      const rows = (b.rows || []).length * (b.variant==='exit' ? 27 : b.size==='relaxed' ? 25 : 14);
      return 10 + title + subtitle + description + rows + handwritingHeightMm(b.writeLines ?? 0)
        + (b.extra ? 13 : 0) + (b.selfRating ? 10 : 0) + (b.explanation ? 7*wrapped(b.explanation,88) : 0);
    }
    case 'callout': return 15 + 5*wrapped(b.text,100);
    case 'example': return b.text ? 34 + 5*(wrapped(b.text,85)-1) : 27;
    case 'strips': return 40;
    case 'graph': case 'coordinateGrid': return 85;
    case 'visualTask': return 104; // Includes its own checked vector graph / geometric figure.
    case 'diagram': return 90;
    case 'fractionStrips': return 40;
    case 'numberLine': return 38;
    case 'geometry': return 78;
    case 'facts': return 35 + 6*(((b.given||[]).length+(b.find||[]).length)/2);
    case 'teacherNote': {
      const paragraphs = Array.isArray(b.paragraphs) ? b.paragraphs : [b.text || ''];
      return 19 + paragraphs.reduce((s,p)=>s+5.1*wrapped(p,85),0);
    }
    case 'schedule': return 23 + (b.rows||[]).length*10;
    case 'solutions': return 17 + (b.items||[]).reduce((s,item)=>s+solutionItemHeightMm(item),0);
    case 'row': return Math.max(0,...(b.children||[]).map(c=>blockHeightMm(c,teacher)));
    case 'grid': {
      const items=b.children||[], n=checkInt(b.columns,2,1,4), parts=[];
      for(let i=0;i<items.length;i+=n)parts.push(Math.max(...items.slice(i,i+n).map(c=>blockHeightMm(c,teacher))));
      return parts.reduce((s,h)=>s+h,0)+Math.max(0,parts.length-1)*mm(b.gap,'4mm');
    }
    case 'split': return Math.max(childrenHeight(b.left,teacher,3),childrenHeight(b.right,teacher,3));
    case 'column': case 'stack': return childrenHeight(b.children,teacher,mm(b.gap,'4mm'));
    case 'taskCard': return 13+(b.title ? 7 : 0)+(b.subtitle ? 5*wrapped(b.subtitle,82) : 0)+(b.description ? 6*wrapped(b.description,76) : 0)+childrenHeight(b.children,teacher);
    case 'answerLines': return handwritingHeightMm(checkInt(b.lines ?? b.count,3,1,15));
    case 'answerBox': return mm(b.height,'24mm')+5;
    case 'studentHeader': return 14;
    case 'matching': return 14*Math.max((b.left||[]).length,(b.right||[]).length)+14;
    case 'conclusionBox': return 14+(b.text ? 6*wrapped(b.text,80) : 0)+(b.children ? childrenHeight(b.children,teacher) : handwritingHeightMm(b.lines??2));
    case 'spacer': return mm(b.height,'4mm');
    case 'divider': return 2;
    case 'richText': case 'text': case 'explanation': case 'intersectionResult': return 7*wrapped(b.text??b.content,85);
    case 'math': return 16;
    default: throw new TypeError('Unknown pagination block: '+b?.type);
  }
}
const contentHeightMm = (blocks, teacher=false) => childrenHeight(blocks,teacher,3.6);

// ---- Long teacher solutions -------------------------------------------------
// One task may need several A4 pages of worked solution. A solutions block (or
// a teacher note) taller than a page is cut into consecutive blocks that each
// fit; the font and spacing are never reduced. Parts of one item keep its
// label, so every part stays bound to the same task.
function solutionItemHeightMm(item) {
  return 8 + (item?.note ? 4*wrapped(item.note,95) : 0) + (item?.text ? 4*wrapped(item.text,95) : 0)
    + (item?.explanation ? 2 + 4.6*wrapped(item.explanation,95) : 0);
}
/** Cut prose into pieces of at most `chars`, at paragraph or sentence ends and never inside $…$. */
function splitProse(value, chars) {
  const text=String(value ?? '');
  if(text.length<=chars)return [text];
  const pieces=[];
  let rest=text;
  while(rest.length>chars) {
    let cut=-1;
    const window=rest.slice(0,chars+1);
    const outsideMath=index=>((rest.slice(0,index).match(/(?<!\\)\$/g)||[]).length%2)===0;
    for(const pattern of [/\n\s*\n/g, /\n/g, /[.!?…:;]\s+/g, /,\s+/g, /\s+/g]) {
      let match, best=-1;
      while((match=pattern.exec(window))!==null) {
        const end=match.index+match[0].length;
        if(end>=chars*0.35 && end<=chars && outsideMath(end))best=end;
      }
      if(best>0){cut=best;break;}
    }
    if(cut<0)cut=chars;
    pieces.push(rest.slice(0,cut).trim());
    rest=rest.slice(cut).trim();
  }
  if(rest)pieces.push(rest);
  return pieces.filter(Boolean);
}
/** One oversized solution item becomes several items with the same label. */
function splitSolutionItem(item, limit) {
  if(solutionItemHeightMm(item)<=limit)return [item];
  // Characters of running prose that fit beside the fixed parts of one piece.
  const chars=Math.max(400,Math.floor((limit-12)/4.6)*95);
  const {note,explanation,text,...fixed}=item;
  const pieces=(field,value)=>value ? splitProse(value,chars).map(piece=>({field,piece})) : [];
  const queue=[...pieces('text',text),...pieces('note',note),...pieces('explanation',explanation)];
  const parts=[];
  let current={...fixed};
  const filled=part=>Boolean(part.math||part.text||part.note||part.explanation);
  for(const {field,piece} of queue) {
    const candidate={...current,[field]:current[field] ? current[field]+'\n\n'+piece : piece};
    if(filled(current) && solutionItemHeightMm(candidate)>limit) {
      parts.push(current);
      // `continued` tells the page-note compiler that this is the same answer, not a second one.
      current={label:item.label,continued:true,[field]:piece};
    } else current=candidate;
  }
  parts.push(current);
  // A continued part has no formula of its own: its prose is the main line.
  return parts.map(part=>{
    if(part.math||part.text)return part;
    if(part.note){const {note:moved,...others}=part;return {...others,text:moved};}
    if(part.explanation){const {explanation:moved,...others}=part;return {...others,text:moved};}
    return part;
  });
}
const continued=(title,index,total)=>total<2 ? title : `${title ? title+' ' : ''}(${index+1}/${total})`;
/** A teacher block taller than `limit` mm as consecutive blocks that each fit. */
export function splitTeacherBlock(block, limit) {
  if(!block || blockHeightMm(block,true)<=limit)return [block];
  if(block.type==='solutions') {
    const items=(block.items||[]).flatMap(item=>splitSolutionItem(item,limit-17));
    const chunks=[]; let chunk=[], height=17;
    for(const item of items) {
      const h=solutionItemHeightMm(item);
      if(chunk.length && height+h>limit){chunks.push(chunk);chunk=[];height=17;}
      chunk.push(item); height+=h;
    }
    if(chunk.length)chunks.push(chunk);
    return chunks.map((part,index)=>{
      const {footerNote,...rest}=block;
      return {...rest,title:continued(block.title,index,chunks.length),items:part,
        ...(footerNote && index===chunks.length-1 ? {footerNote} : {})};
    });
  }
  if(block.type==='teacherNote') {
    const chars=Math.max(400,Math.floor((limit-19)/5.1)*85);
    const paragraphs=(Array.isArray(block.paragraphs) ? block.paragraphs : [block.text || '']).flatMap(p=>splitProse(p,chars));
    const chunks=[]; let chunk=[], height=19;
    for(const paragraph of paragraphs) {
      const h=5.1*wrapped(paragraph,85);
      if(chunk.length && height+h>limit){chunks.push(chunk);chunk=[];height=19;}
      chunk.push(paragraph); height+=h;
    }
    if(chunk.length)chunks.push(chunk);
    return chunks.map((part,index)=>{
      const {text,...rest}=block;
      return {...rest,title:continued(block.title,index,chunks.length),paragraphs:part};
    });
  }
  return [block];
}
/** Halve a single teacher block the real renderer measured as too tall. */
function halveTeacherBlock(block) {
  const estimate=blockHeightMm(block,true);
  for(const limit of [estimate*0.55, estimate*0.4, estimate*0.28]) {
    const parts=splitTeacherBlock(block,Math.max(40,limit));
    if(parts.length>1)return parts;
  }
  return null;
}

export function preflightPages(pages, teacher=false) {
  const maximum=teacher ? 208 : 194;
  for(const [index,p] of pages.entries()) {
    if(!p || !Array.isArray(p.blocks))throw new TypeError('Page '+(index+1)+' must contain blocks[]');
    if(p.blocks.length>80)throw new TypeError('Page '+(index+1)+' has too many blocks');
    const h=contentHeightMm(p.blocks,teacher);
    if(h>maximum)throw new Error('Page '+(index+1)+' is likely to overflow A4 ('+Math.ceil(h)+' mm > '+maximum+' mm)');
  }
}

// A plot or solid drawing introduces the immediately following task.
// Treat that visual + task (including a two-column exercise grid) as one unit:
// never leave the drawing alone at the bottom of an A4 page.
const visualTypes = new Set(['graph','coordinateGrid','geometry','visualTask','strips']);
const instructionTypes = new Set(['text','explanation','richText']);
function pageUnits(blocks) {
  const units=[];
  for(let i=0;i<blocks.length;i++){
    const current=blocks[i], next=blocks[i+1], after=blocks[i+2];
    if(instructionTypes.has(current?.type) && visualTypes.has(next?.type)){
      // Compiled visual tasks are [instruction, graph]. Keep both on ONE A4.
      // A following exercise may be a DIFFERENT assignment; do not swallow it.
      units.push([current,next]);
      i++;
    }else if(current?.type==='exercise' && visualTypes.has(next?.type) &&
             !(after?.type==='exercise' && !visualTypes.has(blocks[i+3]?.type))){
      // Some lessons put the instruction/exercise BEFORE the coordinate grid.
      units.push([current,next]);
      i++;
    }else if(visualTypes.has(current?.type) && independentTaskCount(next)===1){
      // Never pull a whole grid containing multiple unrelated tasks beside a graph.
      units.push([current,next]);
      i++;
    }else if(visualTypes.has(current?.type) &&
      instructionTypes.has(next?.type) && blockHeightMm(next)<=16 &&
      independentTaskCount(after)===1){
      units.push([current,next,after]);
      i+=2;
    }else{
      units.push([current]);
    }
  }
  return units;
}

// An oversized graph + exercise must keep the original prompt beside the
// graph. Move only its explicitly requested blank writing area to a labeled
// continuation page. Never shrink the graph or the original handwriting area.
function splitVisualWritingUnit(unit, maximum) {
  const visual = unit.filter(b => majorVisualTypes.has(b?.type));
  const tasks = unit.filter(b => b?.type === 'exercise');
  if (visual.length !== 1 || tasks.length !== 1 ||
      unit.some(b => b !== visual[0] && b !== tasks[0] && !instructionTypes.has(b?.type))) return null;
  const task = tasks[0], lines = task.writeLines;
  if (!Number.isInteger(lines) || lines <= 0) return null;
  const number = typeof task.number === 'string' || typeof task.number === 'number' ? task.number : '';
  const label = number === '' ? 'Aufgabe' : 'Aufgabe ' + number;
  const first = [
    ...unit.map(b => b === task ? {...b,writeLines:0} : b),
    {type:'text',text:'Lösungsbereich zu dieser Aufgabe auf der nächsten Seite.'}
  ];
  const continuation = [{
    type:'exercise',number,
    title:'Lösungsbereich (Fortsetzung)',
    subtitle:label + ': Nutze das Diagramm und die Aufgabenstellung auf der vorherigen Seite.',
    writeLines:lines
  }];
  if (contentHeightMm(first,false)>maximum || contentHeightMm(continuation,false)>maximum) return null;
  return [first,continuation];
}
function visualOverflowError(index, height, maximum) {
  return new Error('WORKBOOK_LAYOUT_A4 page='+(index+1)+' heightMm='+Math.ceil(height)+' limitMm='+maximum+
    ': diagram and its next task exceed one A4 page. Use a shorter task or a smaller graph.');
}

/**
 * Adjacent workbook sections may arrive as one exercise per logical page.
 * Recombine only physically compatible pages: never cross chapter/month,
 * lesson time, section heading or other metadata boundaries.
 */
function compatibleStudentSections(a,b) {
  const withoutBlocks=p=>Object.fromEntries(Object.entries(p).filter(([key])=>key!=='blocks'));
  return JSON.stringify(withoutBlocks(a))===JSON.stringify(withoutBlocks(b));
}
function compactStudentSections(pages) {
  const runs=[];
  for(const p of pages) {
    const previous=runs.at(-1);
    if(previous && compatibleStudentSections(previous,p))previous.blocks.push(...p.blocks);
    else runs.push({...p,blocks:[...p.blocks]});
  }
  return runs;
}
const majorVisualTypes=new Set([
  'graph','coordinateGrid','geometry','visualTask','diagram','fractionStrips','numberLine','strips'
]);
function hasMajorVisual(block,depth=0) {
  if(!block || depth>12)return false;
  if(majorVisualTypes.has(block.type))return true;
  const children=block.type==='split'
    ? [...(block.left||[]),...(block.right||[])]
    : block.children||[];
  return children.some(item=>hasMajorVisual(item,depth+1));
}
function independentTaskCount(block,depth=0) {
  if(!block || depth>12)return 0;
  if(block.type==='exercise'||block.type==='taskCard')return 1;
  const children=block.type==='split'
    ? [...(block.left||[]),...(block.right||[])]
    : block.children||[];
  return children.reduce((sum,child)=>sum+independentTaskCount(child,depth+1),0);
}

// Preserve compact one-task graphic layouts, but expand a row/grid/split that
// combines MULTIPLE graphs or multiple independent tasks. Otherwise the renderer
// could place several graph assignments into one narrow A4 row. taskCard remains
// atomic so its statement, plot and answer area are never separated.
const graphTypes = new Set(['graph','coordinateGrid']);
const layoutTypes = new Set(['row','grid','split','column','stack']);
function graphCount(block,depth=0){
  if(!block||depth>12)return 0;
  if(graphTypes.has(block.type) ||
      (block.type==='visualTask' && block.spec?.type==='graph'))return 1;
  const children=block.type==='split'
    ? [...(block.left||[]),...(block.right||[])]
    : block.children||[];
  return children.reduce((total,child)=>total+graphCount(child,depth+1),0);
}
function separateGraphTasks(blocks,depth=0){
  if(depth>12)throw new TypeError('Graph layout nesting is too deep');
  return blocks.flatMap(block=>{
    if(!layoutTypes.has(block?.type) || graphCount(block)===0 ||
       (graphCount(block)===1 && independentTaskCount(block)<=1))return [block];
    const children=block.type==='split'
      ? [...(block.left||[]),...(block.right||[])]
      : block.children||[];
    return separateGraphTasks(children,depth+1);
  });
}

/** Prefer two short/medium exercises per A4, without shrinking their workspace.
 * Major diagrams/graphs reserve a dedicated A4 with their directly related task.
 * The measured WeasyPrint geometry QA still has the final say and can repack.
 */
export function autoPaginatePages(pages,teacher=false) {
  const target=teacher ? 167 : 158;
  const maximum=teacher ? 208 : 194;
  const output=[];
  const input=teacher?pages:compactStudentSections(pages);
  for(const [index,p] of input.entries()) {
    if(!p || !Array.isArray(p.blocks))throw new TypeError('Page '+(index+1)+' must contain blocks[]');
    if(!p.blocks.length){output.push(p);continue;}
    const local=[];
    let group=[], taskCount=0;
    const flush=()=>{
      if(group.length){local.push({...p,blocks:group});group=[];taskCount=0;}
    };
    // A solution longer than one page continues on the following pages.
    for(const unit of pageUnits(teacher ? p.blocks.flatMap(b=>splitTeacherBlock(b,target)) : separateGraphTasks(p.blocks))) {
      const visual=unit.some(b=>hasMajorVisual(b));
      const anchored=unit.length>1 && majorVisualTypes.has(unit[0]?.type);
      const height=contentHeightMm(unit,teacher);
      if(!teacher && visual && unit.length>1 && height>maximum) {
        const split=splitVisualWritingUnit(unit,maximum);
        if(split) {
          flush();
          for(const blocks of split)local.push({...p,blocks});
          continue;
        }
        throw visualOverflowError(index,height,maximum);
      }
      if(anchored && height>maximum)
        throw visualOverflowError(index,height,maximum);
      if(!teacher && visual) {
        // Graphs and constructions cannot share with another independent task.
        flush();
        group.push(...unit);
        flush();
        continue;
      }
      const nextTasks=unit.reduce((sum,b)=>sum+independentTaskCount(b),0);
      // Page-count preference applies only to student worksheets (not compact
      // teacher solutions); no more than two independent exercises per A4.
      if(!teacher && group.length && taskCount+nextTasks>2)flush();
      const proposed=[...group,...unit];
      // For exactly two regular student tasks, allow up to the conservative
      // physical A4 limit. PDF geometry QA will reflow if a real font is taller.
      const limit=anchored || (!teacher && taskCount+nextTasks===2)
        ? maximum : target;
      if(group.length && contentHeightMm(proposed,teacher)>limit)flush();
      group.push(...unit);
      taskCount+=nextTasks;
    }
    flush();
    output.push(...(teacher ? local : absorbTasklessPages(local,maximum)));
  }
  return output;
}

/**
 * A callout, "Gegeben" facts or a short note that the packer cut off from its
 * task must never become its own A4 with nothing to solve. Join it to the
 * neighbouring page of the same section: back onto a graph/drawing it
 * describes, otherwise forward onto the task it introduces.
 */
function hasWork(blocks) {
  return blocks.some(b=>independentTaskCount(b)>0 || hasMajorVisual(b) ||
    ['answerLines','answerBox','coordinateGrid'].includes(b?.type));
}
function absorbTasklessPages(pages,maximum) {
  const out=pages.map(p=>({...p,blocks:[...p.blocks]}));
  for(let i=0;i<out.length;i++){
    if(out.length<2 || hasWork(out[i].blocks))continue;
    const fits=blocks=>contentHeightMm(blocks,false)<=maximum;
    const previous=out[i-1], next=out[i+1];
    const intoPrevious=previous && fits([...previous.blocks,...out[i].blocks]);
    const intoNext=next && fits([...out[i].blocks,...next.blocks]);
    if(intoPrevious && (previous.blocks.some(b=>hasMajorVisual(b)) || !intoNext)){
      previous.blocks.push(...out[i].blocks);
    }else if(intoNext){
      next.blocks.unshift(...out[i].blocks);
    }else continue;
    out.splice(i,1);
    i--;
  }
  return out;
}

/** Recover once the real renderer reports a vertical overflow. Never shrink work areas. */
export function repackOverflowPages(pages,report,teacher=false) {
  const issues=Array.isArray(report?.issues)?report.issues:[];
  const vertical=issues.filter(x=>/content overlaps footer|task overlaps footer|missing or fragmented page structure/i.test(String(x)));
  if(!vertical.length && !(Number(report?.pageCount)>pages.length))return {pages,changed:false};
  const suspects=new Set();
  for(const issue of vertical) {
    const match=String(issue).match(/Page\s+(\d+)/i);
    if(match)suspects.add(Math.min(pages.length-1,Number(match[1])-1));
  }
  const structural=Number(report?.pageCount)>pages.length || vertical.some(x=>/fragmented/.test(x));
  const output=[];
  let changed=false;
  for(const [index,p] of pages.entries()) {
    const blocks=p.blocks||[];
    const units=pageUnits(blocks);
    // Measured reflow is only allowed between visual-task units, never between
    // a graph and its immediately following exercise.
    if(!structural && !suspects.has(index)) {
      output.push(p); continue;
    }
    if(units.length<2) {
      // A graph+exercise that fit the estimate can still overflow in the real
      // renderer. Recover without detaching the question or shrinking work.
      const split=!teacher && units.length===1 ? splitVisualWritingUnit(units[0],194) : null;
      // One teacher block that the estimate let through but the real fonts
      // made too tall: continue it on the next page instead of failing.
      const halves=teacher && blocks.length===1 ? halveTeacherBlock(blocks[0]) : null;
      if(split) {
        for(const blocks of split)output.push({...p,blocks});
        changed=true;
      } else if(halves) {
        for(const block of halves)output.push({...p,blocks:[block]});
        changed=true;
      } else output.push(p);
      continue;
    }
    const total=contentHeightMm(blocks,teacher);
    let accum=0,cut=1;
    for(let i=0;i<units.length-1;i++) {
      accum+=contentHeightMm(units[i],teacher)+(i ? 3.6 : 0);
      if(accum<=total/2)cut=i+1;
      else break;
    }
    cut=Math.max(1,Math.min(units.length-1,cut));
    const left=units.slice(0,cut).flat(),right=units.slice(cut).flat();
    output.push({...p,blocks:left}, {...p,blocks:right});
    changed=true;
  }
  return {pages:output,changed};
}
