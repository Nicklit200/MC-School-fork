import RaceEdition from './RaceEdition'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { request } from '../api/client'
import { drive, colors, type Hud } from './drive.js'
import './racer.css'
import { useI18n } from '../i18n/I18nContext'

type Profile = {
 xp:number; coins:number; cars:number[]; paint:number[]; decals:number[]; parts:Record<string,number>
 mechanic:number; used:number; day:string; bonusDay:string; race:string; now:number; streak:number
}
const NAMES_RU=['Пчёлка','Бриз','Хищник']
const NAMES_UK=['Бджілка','Бриз','Хижак']
const MODES_RU:Record<string,string>={race:'Гонка',solo:'Свободная езда',boss1:'Босс · Бриз',boss2:'Босс · Хищник'}
const MODES_UK:Record<string,string>={race:'Перегони',solo:'Вільна їзда',boss1:'Бос · Бриз',boss2:'Бос · Хижак'}
const thresholds=[0,200,500,1000,1800,3000]
const SHOP_RU=['Диски','Спойлер','Подвеска','Двигатель I','Тормоза','Двигатель II','Механик I','Механик II','Механик III','Новый цвет','Полосы']
const SHOP_UK=['Диски','Спойлер','Підвіска','Двигун I','Гальма','Двигун II','Механік I','Механік II','Механік III','Новий колір','Смуги']
const prices=[200,300,600,1000,800,2000,300,700,1500,100,50]
const levels=[2,2,3,4,5,6,2,3,5,1,1]
const times=[10,15,30,120,30,240]
const controls:Record<string,string>={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}
const empty:Hud={meters:0,speed:0,top:0,near:0,gap:0,combo:0,message:''}
const api=(action:string,data:object={})=>request<Profile>('POST','/racer',{action,car:0,item:0,mode:'',race:'',meters:0,near:0,speed:0,won:false,...data},18000)

function useIsUkrainian() { try { return useI18n().language === 'UK'; } catch { return false; } }

export default function ClassicRacerPage(){
 const uk=useIsUkrainian()
 const names=uk?NAMES_UK:NAMES_RU,modes=uk?MODES_UK:MODES_RU,shop=uk?SHOP_UK:SHOP_RU
 const [p,set]=useState<Profile>(),[error,fail]=useState(''),[busy,wait]=useState(false)
 const [car,choose]=useState(0),[mode,select]=useState('race'),[run,start]=useState('')
 const [hud,tick]=useState(empty),[paused,pause]=useState(false),[mute,muteSound]=useState(false)
 const [tilt,enableTilt]=useState(false),[result,end]=useState<{won:boolean;xp:number;reward?:string}>()
 const [shopOpen,openShop]=useState(false),[time,setTime]=useState(Date.now())
 const [retry,setRetry]=useState<()=>void>()
 const canvas=useRef<HTMLCanvasElement>(null),keys=useRef(new Set<string>()).current
 const level=thresholds.filter(t=>(p?.xp??0)>=t).length
 const bonus=p?.day===p?.bonusDay, left=(bonus?6:3)-(p?.used??0)
 const owned=p?.cars.includes(car)
 const parts=times.map((_,i)=>(p?.parts[car+'-'+i]??Infinity)<=time)
 const loaded=useRef(0)
 function accept(next:Profile){loaded.current=Date.now();setTime(next.now);set(next)}
 async function send(action:string,data:object={},done?:(next:Profile)=>void){
   wait(true);fail('');setRetry(undefined)
   try{const next=await api(action,data);accept(next);done?.(next)}
   catch{fail((uk ? 'Не вдалося зберегти дію. Перевірте з’єднання та повторіть.' : 'Не удалось сохранить действие. Проверьте соединение и повторите.'));setRetry(()=>()=>send(action,data,done))}
   finally{wait(false)}
 }
 useEffect(()=>{void send('load')},[])
 useEffect(()=>{
   if(!p||run)return
   const id=setInterval(()=>setTime(p.now+Date.now()-loaded.current),10000)
   return ()=>clearInterval(id)
 },[p,run])
 function begin(){
   void send('start',{mode,car},()=>{
     keys.clear();if(mute)keys.add('mute')
     pause(false);end(undefined);tick(empty);start(mode)
   })
 }
 function suspend(value:boolean){
   if(value){keys.clear();keys.add('pause');if(mute)keys.add('mute')}
   else keys.delete('pause')
   pause(value)
 }
 useEffect(()=>{
   if(!run)return
   function key(e:KeyboardEvent){
     if(e.code==='Escape'&&e.type==='keydown'&&!e.repeat)suspend(!keys.has('pause'))
     const k=controls[e.code];if(!k)return
     e.preventDefault()
     if(e.type==='keyup')keys.delete(k)
     else if(!keys.has('pause'))keys.add(k)
   }
   function blur(){suspend(true)}
   function turn(e:DeviceOrientationEvent){
     if(!tilt||e.gamma==null||keys.has('pause'))return
     const g=e.gamma
     keys.delete('left');keys.delete('right')
     if(Math.abs(g)>6)keys.add(g<0?'left':'right')
   }
   window.addEventListener('keydown',key);window.addEventListener('keyup',key)
   window.addEventListener('blur',blur);window.addEventListener('deviceorientation',turn)
   return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',key)
     window.removeEventListener('blur',blur);window.removeEventListener('deviceorientation',turn)}
 },[run,tilt,mute])
 useEffect(()=>{
   if(!canvas.current||!p||result)return
   try{
    return drive(canvas.current,{car,paint:p.paint[car],decal:p.decals[car],parts,level,mode:run},keys,tick,(last,won)=>{
      tick(last);start('');end({won,xp:0})
      void send('finish',{race:p.race,meters:last.meters,near:last.near,speed:last.top,won},next=>{
        end({won,xp:next.xp-p.xp,reward:names[next.cars.find(c=>!p.cars.includes(c))??-1]})
        if(won&&run.startsWith('boss'))select('race')
      })
    })
   }catch{fail((uk ? 'Для 3D-графіки потрібен WebGL 2. Перевірте апаратне прискорення браузера.' : 'Для 3D-графики нужен WebGL 2. Проверьте аппаратное ускорение браузера.'))}
 },[car,p,run,result,parts.join('')])
 async function motion(){
   if(tilt){enableTilt(false);return}
   try{
     const sensor=DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>}
     if(sensor.requestPermission&&await sensor.requestPermission()!=='granted')throw Error()
     enableTilt(true)
   }catch{fail((uk ? 'Нахил недоступний. Використовуйте стрілки на екрані.' : 'Наклон недоступен. Используйте стрелки на экране.'))}
 }
 const warning=error&&<div role="alert" className="rg-warn">{error} {retry&&<button disabled={busy} onClick={retry}>{uk ? 'Повторити' : 'Повторить'}</button>}</div>
 if(!p)return <div className="rg">{warning||(uk ? 'Відкриваємо гараж…' : 'Открываем гараж…')}</div>
 if(run)return createPortal(<div className="rg rg-run">
   <canvas ref={canvas}/><div className="rg-streaks" style={{opacity:Math.max(0,(hud.speed-145)/190)}}/>
   <div className="rg-hud"><div><b>{hud.speed}</b> {uk?'км/год':'км/ч'}<br/>{hud.meters} / 3000 м</div>
   <div>{mode!=='solo'&&(hud.gap>=0?(uk?'Попереду на ':'Впереди на '):(uk?'Позаду на ':'Позади на '))+Math.abs(hud.gap)+' м'}<br/>{uk?'Обгони':'Обгоны'} {hud.near} / 10</div>
   <button onClick={()=>{mute?keys.delete('mute'):keys.add('mute');muteSound(!mute)}}>{mute?(uk ? 'Без звуку' : 'Без звука'):'Звук'}</button>
   <button aria-label="Пауза" onClick={()=>suspend(true)}>Ⅱ</button></div>
   <progress max={3000} value={hud.meters}/>
   <div className="rg-call">{hud.message||(!hud.meters?(uk ? 'Натисніть газ або ↑' : 'Нажмите газ или ↑'):'')} {hud.combo>1?' ×'+hud.combo:''}</div>
   <div className="rg-pad">{['left','right','down','up'].map((k,i)=><button key={k}
     onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);keys.add(k)}}
     onLostPointerCapture={()=>keys.delete(k)} onPointerUp={()=>keys.delete(k)} onPointerCancel={()=>keys.delete(k)}
     >{(uk?['◀','▶','Гальмо','Газ']:['◀','▶','Тормоз','Газ'])[i]}</button>)}</div>
   {paused&&<div className="rg-cover"><div><h2>Пауза</h2><button className="rg-go" onClick={()=>suspend(false)}>{uk ? 'Продовжити' : 'Продолжить'}</button>
    <button onClick={()=>{start('');keys.clear()}}>{uk ? 'Завершити без досвіду' : 'Завершить без опыта'}</button></div></div>}
 </div>,document.body)
 return <section className="rg">
 <header><h1>{uk ? 'Ігри' : 'Игры'}</h1><div>{uk?'Рів.':'Ур.'} {level} · {p.xp}{level<6?' / '+thresholds[level]:''} XP</div><div>🪙 {p.coins}</div><div>{uk?'Заїзди':'Заезды'} · {left}</div></header>
 <RaceEdition uk={uk} />
 {warning}
 <div className="rg-panel">
 <div className="rg-stage">
 {result?<div className="rg-score"><small>MINDCRAFTI • РЕЗУЛЬТАТ</small>
 <h2>{mode==='solo'?(uk ? 'Фініш!' : 'Финиш!'):result.won?(uk ? 'Перемога!' : 'Победа!'):(uk ? 'Суперник швидший' : 'Соперник быстрее')}</h2>
 <b>{busy?(uk ? 'Зберігаємо…' : 'Сохраняем…'):'+'+result.xp+' XP'}</b>
 <p>{hud.meters} м · {hud.near} {uk?'близьких обгонів':'близких обгонов'} · {hud.top} {uk?'км/год':'км/ч'}</p>
 {result.reward&&<h3>{uk?'У гаражі нова машина':'В гараже новая машина'} «{result.reward}»</h3>}
 <button disabled={busy} onClick={()=>{end(undefined);fail('');setRetry(undefined)}}>{uk ? 'У гараж' : 'В гараж'}</button>
 </div>:<>
 <canvas ref={canvas} aria-label={uk ? 'Машина в гаражі. Потягніть, щоб обертати' : 'Машина в гараже. Потяните для вращения'}/>
 <div className="rg-brand">MINDCRAFTI<br/><strong>RACER</strong></div>
 <div className="rg-caption">{uk ? '↔ Потягніть, щоб повернути' : '↔ Потяните, чтобы повернуть'}</div>
 </>}
 </div>
 <aside>
 <small>ГАРАЖ &nbsp; / &nbsp; 0{car+1}</small>
 <h2>{names[car]}</h2>
 <div className="rg-cars">{names.map((n,i)=><button disabled={busy||!!result} className={car===i?'on':''} key={n} onClick={()=>choose(i)}>{!p.cars.includes(i)?'🔒 ':''}{n}</button>)}</div>
 <div className="rg-stats">{(uk?['Швидкість','Розгін','Кермо','Гальма']:['Скорость','Разгон','Руль','Тормоза']).map((s,i)=><label key={s}>{s}<meter max={6} value={[2+car+Number(parts[3])+Number(parts[5]),2+car+Number(parts[3])+Number(parts[5]),4-car+Number(parts[0])+Number(parts[2])+Number(parts[1])*.5,3+Number(parts[4])*2][i]}/></label>)}</div>
 {owned?<>
 <label className="rg-select">Режим<select value={mode} disabled={busy||!!result} onChange={e=>select(e.target.value)}>
 {Object.entries(modes).map(([m,title],i)=>i>=2&&p.cars.includes(i-1)?null:<option key={m} value={m} disabled={i>=2&&level<(i===2?2:4)}>{title}{i>=2?(uk?' · рів. ':' · ур. ')+(i===2?2:4):''}</option>)}</select></label>
 <p>{uk?'Цілі заїзду':'Цели заезда'}<br/><b>3 км &nbsp; · &nbsp; {uk?'10 близьких обгонів':'10 близких обгонов'} &nbsp; · &nbsp; 180 {uk?'км/год':'км/ч'}</b></p>
 <button className="rg-go" disabled={busy||left<=0||!!error&&!!retry} onClick={begin}>{left<=0?(uk ? 'Заїзди закінчилися' : 'Заезды закончились'):result?(uk ? 'Ще заїзд' : 'Ещё заезд'):'На старт'} &nbsp; ▸</button>
 </>:<><p>{uk?'Переможіть боса':'Победите босса'} «{names[car]}» {uk?'на рівні':'на уровне'} {car===1?2:4}{uk?', щоб забрати машину.':', чтобы забрать машину.'}</p>
 <button onClick={()=>{choose(0);select(level>=(car===1?2:4)?'boss'+car:'race')}}>{uk ? 'До своєї машини' : 'К своей машине'}</button></>}
 </aside></div>
 <div className="rg-actions">
 <button onClick={()=>openShop(!shopOpen)}>{shopOpen?(uk ? 'Згорнути' : 'Свернуть'):(uk ? 'Деталі та фарбування' : 'Детали и покраска')}</button>
 <button className="rg-motion" onClick={motion}>{tilt?(uk ? 'Вимкнути нахил' : 'Отключить наклон'):(uk ? 'Увімкнути нахил' : 'Включить наклон')}</button>
 <button disabled={busy||bonus||!!result} onClick={()=>send('practiceBonus')}>{bonus?(uk ? 'Тестову нагороду отримано' : 'Тестовая награда получена'):(uk ? 'Тест ДЗ · +150 🪙 і 3 заїзди' : 'Тест ДЗ · +150 🪙 и 3 заезда')}</button>
 </div>
 {shopOpen&&<div className="rg-shop">{shop.map((name,i)=>{
 const due=p.parts[car+'-'+i],installed=i<6?parts[i]:i<=8&&p.mechanic>=i-5
 const blocked=level<levels[i]||!owned||(i===5&&!parts[3])||(i>6&&i<9&&p.mechanic<i-6)
 return <button key={name} disabled={busy||!!result||blocked||!!due||installed||p.coins<prices[i]} onClick={()=>send('buy',{item:i,car})}>
 <b>{i===9&&<span style={{color:colors[(p.paint[car]+1)%6]}}>⬤ </span>}{name}</b>
 <span>{installed?(uk ? 'Встановлено' : 'Установлено'):due?(uk?'Залишилося ':'Осталось ')+Math.ceil((due-time)/60000)+(uk?' хв':' мин'):(blocked?'🔒 ':'')+(uk?'Рів. ':'Ур. ')+levels[i]+' · '+prices[i]+' 🪙'+(i<6?' · '+Math.ceil(times[i]*(1-p.mechanic*.15))+(uk?' хв':' мин'):'')}</span></button>
 })}</div>}
 <p className="rg-guide">{uk
  ?'Стрілки або WASD для керування, Esc для паузи. Тримайтеся за машиною та обганяйте впритул для прискорення. В особистому режимі нагорода за домашнє завдання імітується раз на день. Серія днів · '
  :'Стрелки или WASD для управления, Esc для паузы. Держитесь за машиной и обгоняйте вплотную для ускорения. В личном режиме награда за домашку имитируется раз в день. Серия дней · '}{p.streak}.</p>
 </section>
}
