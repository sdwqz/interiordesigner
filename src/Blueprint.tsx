import {useEffect,useMemo,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react'
import {Armchair,Check,DoorOpen,Grid2X2,Maximize,Minus,MousePointer2,PenTool,Plus,Redo2,Trash2,Undo2,X} from 'lucide-react'
import {applyOutline,bounds,catalog,editableOutline,type Project} from './project'
import {box,distance,intervals,limit,locate,moveVertex,problem,removeVertex,round,side,signedArea,splitWall,
  type Opening,type Outline,type Point} from './outline'
import './blueprint.css'

type Draft=Outline & {drawing:boolean,redrawn:boolean}
type Tool='move'|'window'|'door'
type Pick={corner:number}|{wall:number,offset:number}|{id:string}
type Gesture={start:Draft,pointer:number,corner?:number,opening?:Opening,edge?:number,pan?:Point,origin:Point}
const meter=(v:number)=>round(v).toLocaleString('ru-RU')+' м'
const snap=(p:Point)=>({x:Math.round(p.x*20)/20,z:Math.round(p.z*20)/20})
const tools=[['move','Выбрать',MousePointer2],['window','Окно',Grid2X2],['door','Дверь',DoorOpen]] as const

export function Blueprint({project,close,apply}:{
  project:Project,close:()=>void,apply:(outline:Outline,redrawn:boolean)=>void
}){
  const {room}=project
  const [first]=useState<Draft>(()=>({...editableOutline(room),drawing:false,redrawn:false}))
  const [draft,setDraft]=useState(first)
  const {points,openings,drawing}=draft
  const [tool,setTool]=useState<Tool>('move')
  const [pick,select]=useState<Pick>()
  const [message,warn]=useState('')
  const [cursor,setCursor]=useState<Point>()
  const [furniture,showFurniture]=useState(true)
  const footprints=useMemo(()=>{
    if(drawing||!furniture)return []
    const result=applyOutline(project,{points,openings:[]},draft.redrawn)
    const center=box(points)
    return result.items.filter(it=>it.kind!=='pendant').map(it=>{
      const {scale}=bounds(it,result.room)
      const [,,category,w,d]=catalog[it.kind]
      return {...it,x:it.x+center.x,z:it.z+center.z,w:w*scale,d:d*scale,rug:category==='Ковры'}
    })
  },[project,points,draft.redrawn,drawing,furniture])
  const [past,setPast]=useState<Draft[]>([])
  const [future,setFuture]=useState<Draft[]>([])
  const [frame,setFrame]=useState(()=>box(first.points))
  const [extent,setExtent]=useState({w:800,h:600})
  const [zoom,setZoom]=useState(1)
  const [pan,setPan]=useState({x:0,z:0})
  const gesture=useRef<Gesture|null>(null)
  const dialog=useRef<HTMLDialogElement>(null)
  const board=useRef<SVGSVGElement>(null)
  const field=useRef('')
  const corner=pick && 'corner' in pick?pick.corner:undefined
  const wall=pick && 'wall' in pick?pick:undefined
  const opening=pick && 'id' in pick?openings.find(o=>o.id===pick.id):undefined
  const scale=Math.min(extent.w/Math.max(4,frame.width+2),extent.h/Math.max(4,frame.depth+2))*zoom
  const ox=extent.w/2-frame.x*scale+pan.x, oz=extent.h/2-frame.z*scale+pan.z
  const screen=(p:Point)=>({x:p.x*scale+ox,y:p.z*scale+oz})
  const plot=(ps:Point[])=>ps.map(p=>{const s=screen(p);return s.x+','+s.y}).join(' ')
  const orientation=Math.sign(signedArea(points))||1
  const active=tool!=='move'
  useEffect(()=>{
    const modal=dialog.current!, svg=board.current!
    modal.showModal()
    const observer=new ResizeObserver(()=>setExtent({w:svg.clientWidth,h:svg.clientHeight}))
    observer.observe(svg)
    return ()=>{observer.disconnect();modal.close()}
  },[])
  function reset(){
    warn('');select(undefined);setTool('move');setCursor(undefined);field.current=''
  }
  function fit(){
    setFrame(box(points.length>1?points:first.points))
    setPan({x:0,z:0});setZoom(1)
  }
  function record(before:Draft){
    setPast(p=>[...p.slice(-79),before]);setFuture([]);field.current=''
  }
  function commit(next:Draft,key=''){
    if(!key||key!==field.current)record(draft)
    field.current=key
    setDraft(next);warn('')
  }
  function update(shape:Outline|null){
    if(!shape){warn('На стене не хватает места для проёмов');return}
    const issue=problem(shape.points)
    if(issue){warn(issue);return}
    commit({...draft,...shape})
    reset()
  }
  function history(undo:boolean){
    const from=undo?past:future, next=from.at(-1)
    if(!next)return
    if(undo){setPast(past.slice(0,-1));setFuture([...future,draft])}
    else {setFuture(future.slice(0,-1));setPast([...past,draft])}
    setDraft(next);reset()
  }
  function erase(){
    if(opening)update({points,openings:openings.filter(o=>o.id!==opening.id)})
    if(corner!==undefined&&points.length>3)update(removeVertex(draft,corner))
  }
  function finish(){
    const issue=problem(points)
    if(issue){warn(issue);return}
    commit({...draft,drawing:false});reset()
  }
  function draw(p:Point){
    if(points.length>=3&&distance(points[0],p)*scale<16){finish();return}
    const next=[...points,snap(p)]
    const issue=problem(next,false)
    if(issue){warn(issue);return}
    commit({...draft,points:next})
  }
  function position(e:ReactPointerEvent){
    const r=board.current!.getBoundingClientRect()
    return {x:(e.clientX-r.left-ox)/scale,z:(e.clientY-r.top-oz)/scale}
  }
  function nearest(p:Point){
    return points.map((_,i)=>{
      const s=side(points,i),offset=s.project(p)
      return {wall:i,offset,dist:distance(p,s.at(offset))}
    }).sort((a,b)=>a.dist-b.dist)[0]
  }
  function insert(kind:Opening['kind'],wall:number,offset:number){
    const space=Math.max(...intervals(draft,wall).map(s=>s.hi-s.lo))
    const width=Math.min(kind==='door'?.9:1.4,Math.floor(space*100)/100)
    const candidate=width>=.4?locate(draft,{
      kind,id:crypto.getRandomValues(new Uint32Array(2)).join('-'),wall,offset,width,
      height:kind==='door'?2.1:1.4,sill:kind==='door'?0:.8
    }):null
    if(!candidate){warn('Выберите свободный участок стены длиной от 60 см');return}
    commit({...draft,openings:[...openings,candidate]})
    select({id:candidate.id});setTool('move')
  }
  function down(e:ReactPointerEvent<SVGSVGElement>){
    if(gesture.current||e.button!==0)return
    field.current=''
    const p=position(e)
    if(drawing){draw(p);return}
    const hit=nearest(p)
    if(active){
      if(hit.dist*scale>24){warn('Нажмите на линию стены');return}
      insert(tool,hit.wall,hit.offset);return
    }
    const node=(e.target as SVGElement).closest<SVGElement>('[data-corner],[data-opening]')
    const g:Gesture={start:draft,pointer:e.pointerId,origin:{x:e.clientX,z:e.clientY}}
    warn('')
    if(node?.dataset.corner!==undefined){
      g.corner=Number(node.dataset.corner)
      select({corner:g.corner})
    }else if(node?.dataset.opening){
      g.opening=openings.find(o=>o.id===node.dataset.opening)
      g.edge=Number((e.target as SVGElement).dataset.edge)
      select({id:node.dataset.opening})
    }else if(hit.dist*scale<=16){
      select(hit);return
    }else{
      select(undefined);g.pan=pan
    }
    board.current!.setPointerCapture(e.pointerId)
    gesture.current=g
  }
  function move(e:ReactPointerEvent<SVGSVGElement>){
    const p=position(e)
    if(drawing||active){setCursor(snap(p));return}
    const g=gesture.current
    if(!g||g.pointer!==e.pointerId)return
    const dx=e.clientX-g.origin.x,dz=e.clientY-g.origin.z
    if(g.pan){setPan({x:g.pan.x+dx,z:g.pan.z+dz});return}
    if(g.corner!==undefined){
      const a=g.start.points[g.corner]
      const next=moveVertex(g.start,g.corner,snap({x:a.x+dx/scale,z:a.z+dz/scale}))
      const issue=next?problem(next.points):'Проёмы не помещаются на этой стене'
      warn(issue)
      if(next&&!issue)setDraft({...g.start,...next})
    }else if(g.opening){
      const original=side(points,g.opening.wall)
      const start=original.at(g.opening.offset)
      if(g.edge){
        const o=g.opening
        const slot=intervals(g.start,o.wall,o.id).find(s=>s.lo<o.offset&&s.hi>o.offset)!
        const fixed=o.offset-g.edge*o.width/2
        const width=limit(round((original.project(p)-fixed)*g.edge),.4,g.edge>0?slot.hi-fixed:fixed-slot.lo)
        const changed={...o,width,offset:fixed+g.edge*width/2}
        setDraft({...g.start,openings:g.start.openings.map(op=>op.id===o.id?changed:op)})
        return
      }
      const hit=nearest({x:start.x+dx/scale,z:start.z+dz/scale})
      const found=locate(g.start,{...g.opening,wall:hit.wall,offset:round(hit.offset)})
      if(!found){warn('На этой стене недостаточно места');return}
      warn('')
      setDraft({...g.start,openings:g.start.openings.map(o=>o.id===found.id?found:o)})
    }
  }
  function end(e:ReactPointerEvent){
    const g=gesture.current
    if(!g||g.pointer!==e.pointerId)return
    gesture.current=null
    if(e.type==='pointercancel')setDraft(g.start)
    else if(g.start!==draft)record(g.start)
  }
  const slot=opening&&intervals(draft,opening.wall,opening.id).find(s=>opening.offset>s.lo&&opening.offset<s.hi)
  function adjust(key:'offset'|'width'|'height'|'sill',title:string,min:number,max:number){
    if(!opening)return
    const value=opening[key]
    function change(next:number){
      const updated=locate(draft,{...opening!,[key]:next})
      if(!updated)return
      commit({...draft,openings:openings.map(o=>o.id===updated.id?updated:o)},opening!.id+key)
    }
    return <label className="measure">{title}<b>{meter(value)}</b>
      <input aria-label={title} type="range" min={Math.ceil(min*100-1e-5)} max={Math.floor(max*100+1e-5)}
        value={Math.round(value*100)} onChange={e=>change(+e.target.value/100)}
        onPointerDown={()=>field.current=''} onBlur={()=>field.current=''}/>
    </label>
  }
  const hint=drawing?'Ставьте углы по порядку. Для замыкания нажмите на первую точку.':
    active?'Выберите место на стене для нового проёма.':
    opening?'Тяните за середину, чтобы переместить проём, или за края, чтобы изменить ширину.':
    'Тяните за углы. Нажмите на стену, чтобы добавить угол или проём.'
  const hover=active&&cursor?nearest(cursor):undefined
  return <dialog className="blueprint" ref={dialog} aria-label="Стены и проёмы" onCancel={e=>{e.preventDefault();close()}}
    onKeyDown={e=>{
      if((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'){e.preventDefault();history(!e.shiftKey)}
      if(e.key==='Delete')erase()
      if(drawing&&e.key==='Enter'&&e.target===board.current)finish()
    }}>
    <div className="bp-top">
      <button aria-label="Закрыть без изменений" className="icon" onClick={close}><X/></button>
      <h2>Стены и проёмы</h2>
      <button aria-label="Отменить шаг" className="icon" disabled={!past.length} onClick={()=>history(true)}><Undo2/></button>
      <button aria-label="Повторить шаг" className="icon" disabled={!future.length} onClick={()=>history(false)}><Redo2/></button>
      <button className="primary" disabled={drawing} onClick={()=>draft===first?close():apply({points,openings},draft.redrawn)}><Check size={17}/>Применить</button>
    </div>
    <div className="bp-main">
      <div className="bp-tools">
        <div className="bp-modes">
          {tools.map(([key,title,Icon])=><button key={key} disabled={drawing} aria-pressed={!drawing&&tool===key}
            onClick={()=>{reset();setTool(key)}}><Icon size={20}/>{title}</button>)}
        </div>
        {drawing?<button className="bp-action" disabled={points.length<3} onClick={finish}><Check size={18}/>Замкнуть контур</button>:
          <button className="bp-action" onClick={()=>{reset();commit({drawing:true,redrawn:true,points:[],openings:[]});fit()}}>
            <PenTool size={17}/>Новый контур</button>}
        <p role="status" className={message?'bp-error':''}>{message||hint}</p>
        <div className="bp-properties">
          {opening&&slot?<><h3>{opening.kind==='door'?'Дверь':'Окно'} · стена {opening.wall+1}</h3>
            <Elevation opening={opening} length={side(points,opening.wall).length} ceiling={room.height}/>
            {adjust('width','Ширина проёма',.4,slot.hi-slot.lo)}
            {adjust('height','Высота проёма',opening.kind==='door'?1.5:.4,room.height-opening.sill-.1)}
            {opening.kind==='window'&&adjust('sill','От пола',0,room.height-opening.height-.1)}
            {adjust('offset','Центр от начала стены',slot.lo+opening.width/2,slot.hi-opening.width/2)}
            <button className="bp-danger" onClick={erase}><Trash2 size={16}/>Удалить проём</button>
          </>:corner!==undefined?<><h3>Угол {corner+1}</h3>
            <button className="bp-danger" disabled={points.length===3} onClick={erase}><Trash2 size={16}/>Удалить угол</button>
          </>:wall?<><h3>Стена {wall.wall+1} · {meter(side(points,wall.wall).length)}</h3>
            <button className="bp-action" onClick={()=>update(splitWall(draft,wall.wall,wall.offset))}><Plus size={16}/>Добавить угол</button>
            <button className="bp-action" onClick={()=>insert('window',wall.wall,wall.offset)}>Добавить окно</button>
            <button className="bp-action" onClick={()=>insert('door',wall.wall,wall.offset)}>Добавить дверь</button>
          </>:!drawing&&<><h3>План помещения</h3>
            <dl>{[['Площадь',round(Math.abs(signedArea(points)))+' м²'],['Периметр',meter(points.reduce((sum,_,i)=>sum+side(points,i).length,0))],['Стены',points.length],['Окна',openings.filter(o=>o.kind==='window').length],['Двери',openings.filter(o=>o.kind==='door').length]].map(([key,v])=><div key={key}><dt>{key}</dt><dd>{v}</dd></div>)}</dl>
          </>}
        </div>
      </div>
      <div className="bp-paper">
        <svg ref={board} className={drawing||active?'bp-cross':''} aria-label="Чертёж комнаты" tabIndex={0}
          onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
          onPointerLeave={()=>setCursor(undefined)} onWheel={e=>setZoom(limit(zoom*(e.deltaY>0?.9:1.1),.3,5))}>
          <defs>
            {[.5,1].map(n=><pattern key={n} id={n===1?'bp-meter':'bp-half'} width={n*scale} height={n*scale}
              patternUnits="userSpaceOnUse" x={ox} y={oz}>
              <path d={`M${n*scale} 0H0V${n*scale}`} fill="none" stroke="currentColor" opacity={n===1?.15:.07}/>
            </pattern>)}
          </defs>
          <rect width="100%" height="100%" fill="url(#bp-half)"/>
          <rect width="100%" height="100%" fill="url(#bp-meter)"/>
          {!drawing&&<polygon points={plot(points)} fill="var(--cta)" fillOpacity=".08"/>}
          <g className="bp-furniture" pointerEvents="none">
            {footprints.map(it=>{
              const center=screen(it),w=it.w*scale,d=it.d*scale
              return <rect key={it.id} x={-w/2} y={-d/2} width={w} height={d}
                rx={Math.min(7,w/3,d/3)} fillOpacity={it.rug?0:.065} strokeDasharray={it.rug?'5 4':undefined}
                transform={`translate(${center.x} ${center.y}) rotate(${-it.angle*180/Math.PI})`}/>
            })}
          </g>
          {points.map((_,i)=>{
            if(drawing&&i===points.length-1)return null
            const s=side(points,i),mid=screen(s.at(s.length/2))
            const angle=Math.atan2(s.z,s.x)*180/Math.PI
            return <g key={i} data-wall={i}>
              <polyline points={plot([s.a,s.b])} strokeWidth="9" strokeLinecap="round"
                stroke={wall?.wall===i||hover?.wall===i?'var(--cta)':'var(--secondary)'}/>
              <text x={mid.x+s.z*23*orientation} y={mid.y-s.x*23*orientation}
                transform={`rotate(${Math.abs(angle)>90?angle+180:angle} ${mid.x+s.z*23*orientation} ${mid.y-s.x*23*orientation})`}>{meter(s.length)}</text>
            </g>
          })}
          {drawing&&cursor&&points.length>0&&<polyline points={plot([points.at(-1)!,cursor])} stroke="var(--cta)" strokeWidth="3" strokeDasharray="7 5"/>}
          {openings.map(o=>{
            const s=side(points,o.wall), start=screen(s.at(o.offset-o.width/2)),w=o.width*scale
            const color=opening===o?'var(--cta)':o.kind==='window'?'var(--glass)':'var(--door)'
            return <g key={o.id} data-opening={o.id} className="bp-handle" transform={`translate(${start.x} ${start.y}) rotate(${Math.atan2(s.z,s.x)*180/Math.PI})`}>
              <rect width={w} y="-12" height="24" fill="transparent"/>
              <rect y="-6" width={w} height="12" rx="2" fill="var(--page)" stroke={color} strokeWidth="2.5"/>
              {o.kind==='window'?<path d={`M0 0H${w}M${w/2} -6V6`} stroke={color} strokeWidth="2"/>:
                <g transform={orientation>0?'':`translate(${w} 0) scale(-1 -1)`}><path d={`M0 0V${w} A${w} ${w} 0 0 0 ${w} 0`} stroke={color} strokeDasharray="5 3" fill="none"/>
                  <path d={`M0 0V${w}`} stroke={color} strokeWidth="4"/></g>}
              {opening===o&&[-1,1].map(edge=><circle key={edge} data-edge={edge} cx={edge===1?w:0} cy="0"
                r={Math.min(7,w/5)} fill="var(--page)" stroke={color} strokeWidth="3" style={{cursor:'ew-resize'}}/>)}
            </g>
          })}
          {wall&&<circle cx={screen(side(points,wall.wall).at(wall.offset)).x} cy={screen(side(points,wall.wall).at(wall.offset)).y} r={5} fill="var(--page)"/>}
          {points.map((p,i)=>{
            const a=screen(p),on=corner===i||(drawing&&i===0)
            return <g key={i} data-corner={i} className="bp-handle" transform={`translate(${a.x} ${a.y})`}>
              <circle r="15" fill="transparent"/><circle r={on?9:7} fill={on?'var(--cta)':'var(--page)'} stroke="var(--cta)" strokeWidth="3"/>
            </g>
          })}
        </svg>
        <div className="bp-scale">Сетка 1 м · шаг 5 см</div>
        <div className="bp-zoom float">
          {!drawing&&<button className="icon" title="Контуры мебели" aria-label="Контуры мебели" aria-pressed={furniture} onClick={()=>showFurniture(!furniture)}><Armchair/></button>}
          <button className="icon" aria-label="Отдалить план" onClick={()=>setZoom(Math.max(.3,zoom/1.2))}><Minus/></button>
          <button className="icon" aria-label="Вписать план" onClick={fit}><Maximize/></button>
          <button className="icon" aria-label="Приблизить план" onClick={()=>setZoom(Math.min(5,zoom*1.2))}><Plus/></button>
        </div>
      </div>
    </div>
  </dialog>
}

function Elevation({opening:o,length,ceiling}:{opening:Opening,length:number,ceiling:number}){
  const x=o.offset-o.width/2,y=ceiling-o.sill-o.height
  return <svg className="bp-elevation" viewBox={[-.1,-.1,length+.2,ceiling+.2].join(' ')}
    aria-label="Вид стены спереди">
    <rect width={length} height={ceiling} stroke="var(--outline)" fill="var(--card)" strokeWidth=".04"/>
    <rect x={x} y={y} width={o.width} height={o.height} fill="var(--lite)" stroke="var(--cta)" strokeWidth=".05"/>
    {o.kind==='window'?<path d={`M${o.offset} ${y}v${o.height} M${x} ${y+o.height*.36}h${o.width}`} stroke="var(--cta)" strokeWidth=".035"/>:
      <circle cx={x+o.width-.12} cy={y+o.height/2} r=".06" fill="var(--cta)"/>}
  </svg>
}
