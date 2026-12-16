import test from 'node:test';
import assert from 'node:assert/strict';
import {handwritingHeightMm,blockHeightMm,autoPaginatePages,preflightPages,repackOverflowPages,splitTeacherBlock} from './pagination.mjs';

const task=(n,id)=>({type:'exercise',number:id,title:'Temperatur',subtitle:'Schreibe eine Rechnung mit Zwischenschritt und Antwortsatz.',writeLines:n});

test('real CSS work line height is not underestimated',()=>{
  assert.equal(handwritingHeightMm(12), 4+12*2.4+11*7.2+1);
  assert(blockHeightMm(task(12,'01'))>115);
});

test('two long Sachaufgaben are split before render without shrinking spaces',()=>{
  const original={title:'Textaufgaben',blocks:[task(12,'01'),task(12,'02')]};
  const pages=autoPaginatePages([original]);
  assert.equal(pages.length,2);
  assert.equal(pages[0].blocks[0].writeLines,12);
  assert.equal(pages[1].blocks[0].writeLines,12);
  assert.equal(original.blocks.length,2);
  assert.doesNotThrow(()=>preflightPages(pages));
});

test('four short tasks preserve order and fit',()=>{
  const tasks=[1,2,3,4].map(i=>task(5,String(i)));
  const pages=autoPaginatePages([{title:'Kurz',blocks:tasks}]);
  assert.deepEqual(pages.flatMap(p=>p.blocks.map(b=>b.number)),['1','2','3','4']);
  assert(pages.every(p=>p.blocks.length>0));
});

test('rendered footer overlap triggers automatic repack inside same job',()=>{
  const p={blocks:[task(10,'1'),task(10,'2'),task(10,'3')]};
  const repair=repackOverflowPages([p],{issues:['Page 1: content overlaps footer'],pageCount:1});
  assert.equal(repair.changed,true);
  assert.equal(repair.pages.length,2);
  assert.deepEqual(repair.pages.flatMap(p=>p.blocks.map(b=>b.number)),['1','2','3']);
});

test('horizontal SVG errors cannot be hidden by repacking',()=>{
  const pages=[{blocks:[task(10,'1'),task(10,'2')]}];
  const repair=repackOverflowPages(pages,{issues:['Page 1: text or SVG exceeds its block'],pageCount:1});
  assert.equal(repair.changed,false);
});

test('single oversized task never silently loses required answer space',()=>{
  const pages=[{blocks:[task(12,'1')]}];
  const repair=repackOverflowPages(pages,{issues:['Page 1: task overlaps footer'],pageCount:1});
  assert.equal(repair.changed,false);
});

test('teacher solutions are repacked if measured PDF overflows',()=>{
  const item={type:'solutions',title:'Lösungen',items:Array.from({length:10},(_,i)=>({label:String(i+1),math:'1=1'}))};
  const pages=autoPaginatePages([{blocks:[item,item]}],true);
  assert.equal(pages.length,2);
});

test('graph always stays with exercise 04 in same A4 unit',()=>{
  const graph={type:'graph',xRange:[-5,5],yRange:[-6,7],series:[{kind:'linear',m:2,b:-1}]};
  const page={title:'Lineare Funktionen',blocks:[graph,task(3,'04'),task(8,'05')]};
  const pages=autoPaginatePages([page]);
  assert(pages.length>=2);
  const graphPage=pages.findIndex(p=>p.blocks.some(b=>b.type==='graph'));
  const exercisePage=pages.findIndex(p=>p.blocks.some(b=>b.type==='exercise' && b.number==='04'));
  assert.equal(graphPage,exercisePage,'task 04 must be directly below its graph');
  assert.equal(pages[graphPage].blocks[0].type,'graph');
  assert.equal(pages[graphPage].blocks[1].number,'04');
});

test('short description between graph and first exercise stays together',()=>{
  const graph={type:'coordinateGrid'};
  const desc={type:'text',text:'Zeichne die zwei Geraden.'};
  const pages=autoPaginatePages([{blocks:[graph,desc,task(3,'04'),task(8,'05')]}]);
  assert.deepEqual(pages[0].blocks.slice(0,3).map(b=>b.type),['coordinateGrid','text','exercise']);
  assert.equal(pages[0].blocks[2].number,'04');
});

test('measured repack never separates graph from its first task',()=>{
  const graph={type:'graph'};
  const pages=[{blocks:[graph,task(4,'04'),task(10,'05')]}];
  const repair=repackOverflowPages(pages,{issues:['Page 1: content overlaps footer'],pageCount:1});
  assert.equal(repair.changed,true);
  assert.equal(repair.pages[0].blocks[0].type,'graph');
  assert.equal(repair.pages[0].blocks[1].number,'04');
  assert.equal(repair.pages[1].blocks[0].number,'05');
});

test('oversized visual pair moves only the full workspace to a labeled continuation',()=>{
  const graph={type:'graph'};
  const original=task(12,'04');
  const pages=autoPaginatePages([{title:'Funktionen',blocks:[graph,original]}]);
  assert.equal(pages.length,2);
  assert.deepEqual(pages[0].blocks[0],graph);
  assert.equal(pages[0].blocks[1].number,'04');
  assert.equal(pages[0].blocks[1].subtitle,original.subtitle);
  assert.equal(pages[0].blocks[1].writeLines,0);
  assert.match(pages[0].blocks[2].text,/nächsten Seite/);
  assert.equal(pages[1].blocks[0].number,'04');
  assert.equal(pages[1].blocks[0].writeLines,12);
  assert.match(pages[1].blocks[0].title,/Fortsetzung/);
  assert.equal(original.writeLines,12,'source task must not be mutated');
  assert.doesNotThrow(()=>preflightPages(pages));
});

test('Ilja regression: ten-line graph tasks fit as two safe pages without shrinking',()=>{
  const samples=[
    ['03','Eine Gerade untersuchen','Bestimme Steigung m, y-Achsenabschnitt b und Nullstelle anhand des Graphen.'],
    ['14','Eine Hyperbel untersuchen','Lies f(−2) und f(3) ab. Beschreibe, wie sich der Graph in der Nähe der y-Achse und für sehr große positive x-Werte verhält.']
  ];
  for(const [number,title,subtitle] of samples) {
    const exercise={type:'exercise',number,title,subtitle,writeLines:10};
    const graph={type:'graph'};
    const pages=autoPaginatePages([{blocks:[graph,exercise]}]);
    assert.equal(pages.length,2);
    assert.deepEqual(pages[0].blocks[1],{...exercise,writeLines:0});
    assert.equal(pages[1].blocks[0].writeLines,10);
    assert.doesNotThrow(()=>preflightPages(pages));
  }
});

test('oversized exercise before a graph also keeps the prompt on its graph page',()=>{
  const exercise=task(12,'06'),graph={type:'coordinateGrid'};
  const pages=autoPaginatePages([{blocks:[exercise,graph]}]);
  assert.equal(pages.length,2);
  assert.equal(pages[0].blocks[0].number,'06');
  assert.equal(pages[0].blocks[1],graph);
  assert.equal(pages[1].blocks[0].writeLines,12);
  assert.doesNotThrow(()=>preflightPages(pages));
});

test('measured overflow on a single graph pair uses the same continuation recovery',()=>{
  const p={blocks:[{type:'graph'},task(4,'04')]};
  const repair=repackOverflowPages([p],{issues:['Page 1: content overlaps footer'],pageCount:1});
  assert.equal(repair.changed,true);
  assert.equal(repair.pages.length,2);
  assert.equal(repair.pages[0].blocks[1].number,'04');
  assert.equal(repair.pages[1].blocks[0].writeLines,4);
  assert.doesNotThrow(()=>preflightPages(repair.pages));
});

test('oversized visual unit that cannot fit even without writing still fails explicitly',()=>{
  const graph={type:'graph'};
  const exercise=task(30,'04');
  assert.throws(()=>autoPaginatePages([{blocks:[graph,exercise]}]),/WORKBOOK_LAYOUT_A4 page=1 heightMm=\d+ limitMm=194/);
});


test('two standard Sachaufgaben from separate logical pages use the same A4',()=>{
  const p1={title:'NOVEMBER · Ganze Zahlen',subtitle:'Klasse 6',blocks:[task(5,'01')]};
  const p2={title:'NOVEMBER · Ganze Zahlen',subtitle:'Klasse 6',blocks:[task(5,'02')]};
  const packed=autoPaginatePages([p1,p2]);
  assert.equal(packed.length,1);
  assert.deepEqual(packed[0].blocks.map(b=>b.number),['01','02']);
  assert.equal(packed[0].blocks[0].writeLines,5);
  assert.equal(packed[0].blocks[1].writeLines,5);
  assert.doesNotThrow(()=>preflightPages(packed));
});

test('no more than two independent ordinary tasks per A4',()=>{
  const input=[{title:'Same topic',blocks:[task(4,'01'),task(4,'02'),task(4,'03'),task(4,'04')]}];
  const pages=autoPaginatePages(input);
  assert.equal(pages.length,2);
  assert.deepEqual(pages.map(p=>p.blocks.map(b=>b.number)),[['01','02'],['03','04']]);
});

test('chapter and month headings are not merged across section boundaries',()=>{
  const pages=autoPaginatePages([
    {title:'November',blocks:[task(4,'01')]},
    {title:'Dezember',blocks:[task(4,'02')]}
  ]);
  assert.equal(pages.length,2);
  assert.deepEqual(pages.map(p=>p.title),['November','Dezember']);
});

test('graph, geometry and visual tasks reserve their own page',()=>{
  const cases=[
    {type:'graph',series:[{kind:'linear',m:2,b:-1}]},
    {type:'coordinateGrid'},
    {type:'geometry',figure:'triangle'},
    {type:'visualTask',figure:'coordinateGrid'}
  ];
  for(const visual of cases){
    const p={title:'Visuelle Aufgaben',blocks:[task(4,'01'),visual,task(4,'02'),task(4,'03')]};
    const pages=autoPaginatePages([p]);
    const index=pages.findIndex(x=>x.blocks.some(b=>b.type===visual.type));
    assert(index>=0);
    assert.equal(pages[index].blocks.filter(b=>b.type==='exercise').length,1);
    assert.equal(pages[index].blocks.find(b=>b.type==='exercise').number,'02');
    assert.notEqual(pages.findIndex(x=>x.blocks.some(b=>b.number==='01')),index);
    assert.notEqual(pages.findIndex(x=>x.blocks.some(b=>b.number==='03')),index);
  }
});

test('compiled graph instructions stay with each graph on a dedicated A4',()=>{
  const graph=()=>({type:'graph',series:[{kind:'linear',m:1,b:0}]});
  const original={title:'Funktionen',blocks:[
    task(3,'00'),
    {type:'text',text:'1. Zeichne die erste Gerade.'},graph(),
    {type:'text',text:'2. Zeichne die zweite Gerade.'},graph(),
    task(3,'03')
  ]};
  const pages=autoPaginatePages([original]);
  assert.equal(pages.length,4);
  assert.deepEqual(pages[1].blocks.map(b=>b.type),['text','graph']);
  assert.deepEqual(pages[2].blocks.map(b=>b.type),['text','graph']);
  assert.match(pages[1].blocks[0].text,/erste/);
  assert.match(pages[2].blocks[0].text,/zweite/);
  assert(pages.every(p=>p.blocks.filter(b=>b.type==='graph').length<=1));
  assert.doesNotThrow(()=>preflightPages(pages));
});

test('exercise immediately BEFORE its graph stays on the same A4',()=>{
  const pages=autoPaginatePages([{title:'Koordinaten',blocks:[
    task(3,'01'),{type:'coordinateGrid',xRange:[-5,5],yRange:[-5,5]}
  ]}]);
  assert.equal(pages.length,1);
  assert.deepEqual(pages[0].blocks.map(b=>b.type),['exercise','coordinateGrid']);
});

test('two graph task cards inside one grid become two full-page tasks',()=>{
  const cards=['A','B'].map(title=>({type:'taskCard',title,children:[
    {type:'graph',series:[{kind:'linear',m:2,b:1}]},
    {type:'answerLines',lines:2}
  ]}));
  const pages=autoPaginatePages([{title:'Grafikaufgaben',blocks:[
    {type:'grid',columns:2,children:cards}
  ]}]);
  assert.equal(pages.length,2);
  assert.deepEqual(pages.map(p=>p.blocks[0].title),['A','B']);
  assert(pages.every(p=>p.blocks.length===1 && p.blocks[0].type==='taskCard'));
  assert.doesNotThrow(()=>preflightPages(pages));
});

test('one graph card and a separate calculation in a grid cannot share an A4',()=>{
  const pages=autoPaginatePages([{title:'Gemischt',blocks:[
    {type:'grid',columns:2,children:[
      {type:'taskCard',title:'Graph',children:[{type:'graph'}]},
      task(3,'02')
    ]}
  ]}]);
  assert.equal(pages.length,2);
  assert.equal(pages[0].blocks[0].title,'Graph');
  assert.equal(pages[1].blocks[0].number,'02');
});

test('single graphic assignment in a split retains its compact layout',()=>{
  const split={type:'split',columns:['42%','58%'],
    left:[{type:'taskCard',title:'Zeichne die Funktion',children:[{type:'answerLines',lines:2}]}],
    right:[{type:'coordinateGrid',xRange:[-5,5],yRange:[-5,5]}]};
  const pages=autoPaginatePages([{title:'Koordinaten',blocks:[split]}]);
  assert.equal(pages.length,1);
  assert.deepEqual(pages[0].blocks,[split]);
});

test('oversized pair retains original answer area and splits',()=>{
  const p={title:'Sachaufgaben',blocks:[task(8,'01'),task(8,'02')]};
  const pages=autoPaginatePages([p]);
  assert.equal(pages.length,2);
  assert.equal(pages[0].blocks[0].writeLines,8);
  assert.equal(pages[1].blocks[0].writeLines,8);
});


// ---- One task, a solution of several pages -----------------------------------
const sentence='Zuerst wird die Klammer aufgelöst, dann werden gleichartige Terme zusammengefasst und das Ergebnis geprüft. ';
const allText=pages=>pages.flatMap(p=>p.blocks).flatMap(b=>b.items||[]).map(i=>[i.text,i.note,i.explanation].filter(Boolean).join(' ')).join(' ');

test('a solutions block with many steps continues on following teacher pages',()=>{
  const block={type:'solutions',section:'Lösungen',title:'Aufgabe 1',footerNote:'Ende',
    items:Array.from({length:60},(_,i)=>({label:'1',text:`Schritt ${i+1}: `+sentence}))};
  const pages=autoPaginatePages([{title:'Lösungen',blocks:[block]}],true);
  assert(pages.length>=3,'expected several pages, got '+pages.length);
  preflightPages(pages,true);
  const items=pages.flatMap(p=>p.blocks).flatMap(b=>b.items);
  assert.equal(items.length,60);
  assert.deepEqual(items.map(i=>i.text),block.items.map(i=>i.text));
  assert(items.every(i=>i.label==='1'));
  assert.equal(pages.flatMap(p=>p.blocks).filter(b=>b.footerNote).length,1);
  assert.equal(pages.at(-1).blocks.at(-1).footerNote,'Ende');
  assert.match(pages[1].blocks[0].title,/Aufgabe 1 \(2\/\d+\)/);
});

test('one very long explanation is cut at sentence ends and loses no text',()=>{
  const explanation=Array.from({length:90},(_,i)=>`Satz ${i+1}: `+sentence).join('').trim();
  const block={type:'solutions',title:'Aufgabe 2',items:[{label:'2',math:'x=4',note:'Probe: $2 \\cdot 4 = 8$.',explanation}]};
  const pages=autoPaginatePages([{blocks:[block]}],true);
  assert(pages.length>=2,'expected several pages, got '+pages.length);
  preflightPages(pages,true);
  const items=pages.flatMap(p=>p.blocks).flatMap(b=>b.items);
  assert(items.every(i=>i.label==='2'));
  assert.equal(items.filter(i=>i.math).length,1);
  assert.equal(items[0].math,'x=4');
  // Every part has a main line, and the sentences arrive in order, none lost.
  assert(items.every(i=>i.math||i.text));
  const joined=allText(pages).replace(/\s+/g,' ');
  for(let i=1;i<=90;i++)assert(joined.includes(`Satz ${i}: `),'missing sentence '+i);
  assert(joined.indexOf('Satz 1: ')<joined.indexOf('Satz 45: ') && joined.indexOf('Satz 45: ')<joined.indexOf('Satz 90: '));
});

test('formulas are never cut in the middle when prose is split',()=>{
  const explanation=Array.from({length:120},(_,i)=>`Es gilt $a_{${i}} = 3.5 \\cdot ${i} + 1. 2$ und daher weiter. `).join('');
  const parts=splitTeacherBlock({type:'solutions',title:'A',items:[{label:'3',text:'Start',explanation}]},167);
  assert(parts.length>1);
  for(const item of parts.flatMap(b=>b.items))for(const value of [item.text,item.note,item.explanation])
    if(value)assert.equal((value.match(/\$/g)||[]).length%2,0,'unbalanced $ in: '+value.slice(0,80));
});

test('a long teacher note continues on following pages',()=>{
  const note={type:'teacherNote',label:'Hinweis',title:'Didaktik',paragraphs:Array.from({length:40},(_,i)=>`Absatz ${i+1}. `+sentence.repeat(3))};
  const pages=autoPaginatePages([{blocks:[note]}],true);
  assert(pages.length>=2);
  preflightPages(pages,true);
  assert.equal(pages.flatMap(p=>p.blocks).flatMap(b=>b.paragraphs).length,40);
});

test('a single solutions block the real renderer measured too tall is continued, not failed',()=>{
  const block={type:'solutions',title:'Aufgabe 4',items:Array.from({length:14},(_,i)=>({label:'4',text:`Schritt ${i+1}: `+sentence}))};
  const pages=[{title:'Lösungen',blocks:[block]}];
  const repair=repackOverflowPages(pages,{issues:['Page 1: content overlaps footer'],pageCount:1},true);
  assert.equal(repair.changed,true);
  assert(repair.pages.length>=2);
  assert.equal(repair.pages.flatMap(p=>p.blocks).flatMap(b=>b.items).length,14);
});

test('short teacher pages are left exactly as they were',()=>{
  const block={type:'solutions',title:'Lösungen',items:[{label:'1',math:'1=1',note:'kurz'}]};
  const pages=autoPaginatePages([{blocks:[block]}],true);
  assert.equal(pages.length,1);
  assert.deepEqual(pages[0].blocks[0],block);
});

test('a callout before a graph task never stays alone on its own A4',()=>{
  const pages=autoPaginatePages([{title:'Lineare Funktionen',blocks:[
    {type:'callout',label:'Merke',text:'Die Steigung m gibt an, wie steil die Gerade ist.'},
    {type:'graph',series:[{kind:'linear',m:2,b:-1}]},
    task(3,'01')
  ]}]);
  assert.equal(pages.length,1);
  assert.deepEqual(pages[0].blocks.map(b=>b.type),['callout','graph','exercise']);
  assert.doesNotThrow(()=>preflightPages(pages));
});

test('given facts after a drawing join the drawing instead of an empty page',()=>{
  const pages=autoPaginatePages([{title:'Dreieck',blocks:[
    {type:'callout',label:'Hinweis',text:'Beschrifte alle Seiten.'},
    {type:'geometry',figure:'triangle'},
    {type:'facts',given:['a = 3 cm','b = 4 cm'],find:['c']}
  ]}]);
  assert.equal(pages.length,1);
  assert(pages.every(p=>p.blocks.some(b=>b.type==='geometry'||b.type==='exercise')));
});
