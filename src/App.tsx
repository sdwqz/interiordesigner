import {useEffect,useRef,useState,type ReactNode} from 'react'
import {DndContext,DragOverlay,MouseSensor,TouchSensor,useSensor,useSensors,useDroppable,pointerWithin} from '@dnd-kit/core'
import {Undo2,Redo2,Download,Check,Save,Pencil,Box,Scan,ChevronDown,Wallet,Plus,Minus,
  Maximize,Sun,Moon,Sunrise,Sunset,Trash2,Copy,RotateCw,RotateCcw,X,Armchair,Orbit,HelpCircle,SlidersHorizontal} from 'lucide-react'
import {Catalog} from './Catalog'
import {studio} from './studio'
import {catalog,money,storageKey,clamp,inside,make,place,bounds,applyOutline,type Item,type Kind} from './project'
import {Blueprint} from './Blueprint'
import {PenTool} from 'lucide-react'
import {useProject} from './useProject'
import {Landing} from './Landing'

function IconButton({title,click,children,disabled=false}:{title:string,click:()=>void,children:ReactNode,disabled?:boolean}){
  return <button aria-label={title} title={title} className="icon" onClick={click} disabled={disabled}>{children}</button>
}

function Time({hour,set}:{hour:number,set:(n:number)=>void}){
  const Icon=hour<6||hour>=20?Moon:hour<9?Sunrise:hour>=17?Sunset:Sun
  return <div className="time float">
    <Icon className="time-icon" size={22}/>
    <output>{String(Math.floor(hour)).padStart(2,'0')}:{hour%1?'30':'00'}</output>
    <div className="track">
      <input aria-label="Время суток" aria-valuetext={Math.floor(hour)+' ч '+(hour%1?30:0)+' мин'} type="range"
        min={0} max={23.5} step={.5} value={hour} onChange={e=>set(+e.target.value)}/>
    </div>
    <Moon size={16}/>
  </div>
}

export default function App(){
  const [editor,setEditor]=useState(location.hash==='#editor')
  const [dark,setDark]=useState(()=>{
    try{return localStorage.getItem('forma.theme')!=='light'}catch{return true}
  })
  const toggleTheme=()=>{
    try{localStorage.setItem('forma.theme',dark?'light':'dark')}catch{/* In-memory theme still works. */}
    setDark(!dark)
  }
  useEffect(()=>{
    document.documentElement.dataset.theme=dark?'dark':'light'
  },[dark])
  useEffect(()=>{
    const route=()=>setEditor(location.hash==='#editor')
    window.addEventListener('hashchange',route)
    return ()=>window.removeEventListener('hashchange',route)
  },[])
  const {project,change,canUndo,canRedo,undo,redo}=useProject()
  const [saved,setSaved]=useState<typeof project|null>(null)
  const [id,select]=useState<string|null>(null)
  const selected=project.items.find(it=>it.id===id)
  const [detail,setDetail]=useState(false)
  const size=selected && bounds(selected,project.room)
  useEffect(()=>setDetail(false),[id])
  const [plan,setPlan]=useState(false)
  const [blueprint,setBlueprint]=useState(false)
  function editWalls(){
    select(null);setBudget(false);open(false);setHelp(false);setBlueprint(true)
  }
  const [zoom,setZoom]=useState(1)
  const [budget,setBudget]=useState(false)
  const [help,setHelp]=useState(false)
  const [editing,edit]=useState(false)
  const [drawer,open]=useState(false)
  const [drag,setDrag]=useState<Kind|null>(null)
  const [toast,notify]=useState('')
  const [error,setError]=useState(false)
  const [images,setImages]=useState<Record<Kind,string>>()
  const canvas=useRef<HTMLCanvasElement>(null)
  const view=useRef<ReturnType<typeof studio>|null>(null)
  const sensors=useSensors(useSensor(MouseSensor,{activationConstraint:{distance:5}}),
    useSensor(TouchSensor,{activationConstraint:{delay:220,tolerance:8}}))
  const level=(n:number)=>setZoom(clamp(Math.round(n*10)/10,.6,1.8))
  const move=(item:Item,group?:string)=>change(p=>({items:p.items.map(it=>it.id===item.id?inside(item,p.room):it)}),group)
  useEffect(()=>{
    if(!editor)return
    try{
      const s=studio(canvas.current!,{select,move,zoom:level})
      view.current=s
      setImages(s.images)
      return ()=>{s.dispose();view.current=null}
    }catch(err){console.error(err);setError(true)}
  },[editor])
  useEffect(()=>{view.current?.update(project,selected?.id??null,plan,zoom)},[project,selected,plan,zoom,editor])
  useEffect(()=>{
    if(!toast)return
    const t=setTimeout(()=>notify(''),2400)
    return ()=>clearTimeout(t)
  },[toast])
  const total=project.items.reduce((v,it)=>v+catalog[it.kind][1],0)
  function add(kind:Kind,x?:number,z?:number,angle=0,auto=x===undefined){
    const candidate={...make(kind,x??.58,z??1.48,angle),scale:auto&&x!==undefined?selected?.scale:1}
    const it=auto?place(candidate,project.items,project.room):inside(candidate,project.room)
    change({items:[...project.items,it]})
    select(it.id)
    open(false)
    setBudget(false)
  }
  function remove(){
    if(selected){
      change({items:project.items.filter(it=>it.id!==selected.id)})
      select(null)
    }
  }
  function save(){
    try{
      localStorage.setItem(storageKey,JSON.stringify(project))
      setSaved(project)
      notify('Проект сохранён в этом браузере')
    }catch{notify('Не удалось сохранить. Проверьте доступ к хранилищу браузера')}
  }
  function exportPNG(){
    if(!view.current)return
    const a=document.createElement('a')
    a.download=project.name+'.png'
    a.href=view.current.png()
    a.click()
  }
  useEffect(()=>{
    if(!editor||blueprint)return
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){
        setBudget(false);select(null);open(false);setHelp(false)
        if(editing)edit(false)
      }
      if(e.target instanceof HTMLInputElement && e.target.type!=='range')return
      if(e.ctrlKey||e.metaKey){
        if(e.code==='KeyZ'){e.preventDefault();e.shiftKey?redo():undo()}
        if(e.code==='KeyS'){e.preventDefault();save()}
        return
      }
      if(!selected || e.target instanceof HTMLInputElement)return
      if(e.key==='Delete'||e.key==='Backspace') remove()
      if(e.code==='KeyR')move({...selected,angle:selected.angle+Math.PI/4})
      const directions:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
      if(directions[e.key]){
        e.preventDefault()
        const [x,z]=directions[e.key]
        move({...selected,x:selected.x+x*.1,z:selected.z+z*.1})
      }
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  const {name}=project
  const themeSwitch=<IconButton title={dark?'Светлая тема':'Тёмная тема'} click={toggleTheme}>{dark?<Sun/>:<Moon/>}</IconButton>
  if(!editor)return <Landing themeSwitch={themeSwitch}/>
  return <DndContext sensors={sensors} collisionDetection={pointerWithin}
    onDragStart={e=>setDrag(e.active.id as Kind)}
    onDragCancel={()=>setDrag(null)}
    onDragEnd={e=>{
      setDrag(null)
      if(!e.over||!view.current)return
      const start=e.activatorEvent as MouseEvent|TouchEvent
      const origin='touches' in start?start.touches[0]:start
      const p=view.current.point(origin.clientX+e.delta.x,origin.clientY+e.delta.y)
      add(e.active.id as Kind,p.x,p.z)
    }} accessibility={{screenReaderInstructions:{draggable:'Нажмите, чтобы добавить предмет. Стрелки перемещают, R поворачивает, Delete удаляет.'}}}>
    <header>
      <a className="brand" href="#home" aria-label="На главную"><img src="/forma.svg" alt=""/>Forma</a>
      <div className="title">
        {editing?<input autoFocus aria-label="Название проекта" maxLength={42} defaultValue={name}
          onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
          onBlur={e=>{const n=e.target.value.trim();if(n&&n!==name)change({name:n});edit(false)}}/>:
          <button onClick={()=>edit(true)} title="Переименовать проект"><span>{name}</span><Pencil size={14}/></button>}
      </div>
      <div className="history flex">
        <IconButton title="Отменить (Ctrl+Z)" disabled={!canUndo} click={undo}><Undo2/></IconButton>
        <IconButton title="Повторить (Ctrl+Shift+Z)" disabled={!canRedo} click={redo}><Redo2/></IconButton>
      </div>
      <div className="actions ml-auto flex">
        {themeSwitch}
        <button className="save" aria-label="Сохранить проект" onClick={save}>{saved===project?<Check/>:<Save/>}<span>{saved===project?'Сохранено':'Сохранить'}</span></button>
        <button className="primary" aria-label="Экспорт PNG" onClick={exportPNG} disabled={!images}><Download/><span>Экспорт PNG</span></button>
      </div>
    </header>
    <main className={project.hour<6||project.hour>=20?'night':project.hour>=17||project.hour<9?'golden':''}>
      <aside className={'float '+(drawer?'open ':'')+(drag?'active-drag':'')}>
        <Catalog images={images} add={k=>add(k)} project={project} change={change} close={()=>open(false)} editWalls={editWalls}/>
      </aside>
      <section className="workspace">
        <Stage><canvas ref={canvas} aria-label="Комната. Перетаскивайте предметы мышью. Для поворота камеры тяните за пустое место."/>
          {!images && <div className="loading">{error?'Для показа комнаты нужен WebGL 2':'Собираем комнату…'}</div>}
        </Stage>
        <div className="view float">
          <button aria-pressed={!plan} onClick={()=>setPlan(false)}><Box/>3D</button>
          <button aria-pressed={plan} onClick={()=>setPlan(true)}><Scan/>План</button>
          <button onClick={editWalls} aria-label="Контур" title="Стены, окна и двери"><PenTool/><span>Контур</span></button>
        </div>
        <div className="estimate float" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setBudget(false)}}>
          <button aria-label="Смета проекта" aria-expanded={budget} onClick={()=>{setBudget(!budget);setHelp(false)}}>
            <span className="wallet"><Wallet size={20}/></span>
            <span className="text-left"><small>Стоимость</small><strong>{money(total)}</strong></span>
            <ChevronDown size={16}/>
          </button>
          {budget && <div className="bill">
            <h2>Смета · {project.items.length}</h2>
            {project.items.map(it=><button key={it.id} onClick={()=>{select(it.id);setBudget(false)}}>
              <span>{catalog[it.kind][0]}</span>{money(catalog[it.kind][1])}</button>)}
            <p>Примерные цены без доставки и отделки</p>
            {project.items.length>0 && <button className="clear" onClick={()=>{
              change({items:[]});select(null);setBudget(false);notify('Комната очищена. Можно вернуть предметы кнопкой отмены')
            }}>Очистить комнату<Trash2 size={16}/></button>}
          </div>}
        </div>
        {selected && size && <>
          {detail && <div className="item-settings float">
            <div className="flex items-center justify-between"><strong>{catalog[selected.kind][0]}</strong>
              <span>{Math.round(catalog[selected.kind][3]*size.scale*100)} × {Math.round(catalog[selected.kind][4]*size.scale*100)} см</span>
            </div>
            <label className="measure">Поворот<b>{Math.round(Math.atan2(Math.sin(selected.angle),Math.cos(selected.angle))*180/Math.PI)}°</b>
              <input aria-label="Поворот предмета" type="range" min="-180" max="180"
                value={Math.round(Math.atan2(Math.sin(selected.angle),Math.cos(selected.angle))*180/Math.PI)}
                onChange={e=>move({...selected,angle:+e.target.value*Math.PI/180},'rotate'+id)}/>
            </label>
            <label className="measure">Масштаб<b>{Math.round(size.scale*100)}%</b>
              <input aria-label="Масштаб предмета" type="range" min="40" max={Math.floor(size.limit*100)}
                value={Math.round(size.scale*100)} onChange={e=>move({...selected,scale:+e.target.value/100},'scale'+id)}/>
            </label>
            <button onClick={()=>move({...selected,angle:0,scale:1})}>Сбросить параметры</button>
          </div>}
          <div className="selection float">
          <b>{catalog[selected.kind][0]}</b>
          <IconButton title="Угол и масштаб" click={()=>setDetail(!detail)}><SlidersHorizontal/></IconButton>
          <IconButton title="Повернуть влево" click={()=>move({...selected,angle:selected.angle+Math.PI/4})}><RotateCcw/></IconButton>
          <IconButton title="Повернуть вправо" click={()=>move({...selected,angle:selected.angle-Math.PI/4})}><RotateCw/></IconButton>
          <IconButton title="Дублировать" click={()=>add(selected.kind,selected.x,selected.z,selected.angle,true)}><Copy/></IconButton>
          <IconButton title="Удалить" click={remove}><Trash2/></IconButton>
          <IconButton title="Снять выделение" click={()=>select(null)}><X/></IconButton>
        </div></>}
        <div className="guide float">
          <IconButton title="Управление" click={()=>{setHelp(!help);setBudget(false)}}><HelpCircle/></IconButton>
          {help && <div className="tips float">
            <h2>Управление</h2>
            <p>Откройте «Контур», чтобы рисовать стены, двигать углы и расставлять окна и двери.</p>
            <p>Нажмите на предмет в каталоге или перетащите его в комнату.</p>
            <p>Для поворота камеры тяните за свободное место. Ближние стены произвольного контура скрываются. Колесо мыши меняет масштаб.</p>
            <p>Стрелки двигают предмет на 10 см. R поворачивает его, Delete удаляет.</p>
            <p>В смете можно выбрать любой предмет.</p>
          </div>}
          <span/>
          <IconButton title="Исходный ракурс" click={()=>{setPlan(false);view.current?.reset()}}><Orbit/></IconButton>
        </div>
        <Time hour={project.hour} set={hour=>change({hour},'time')}/>
        <div className="zoom float">
          <IconButton title="Уменьшить" disabled={zoom<=.6} click={()=>level(zoom-.1)}><Minus/></IconButton>
          <button title="Масштаб 100%" onClick={()=>level(1)}>{Math.round(zoom*100)}%</button>
          <IconButton title="Увеличить" disabled={zoom>=1.8} click={()=>level(zoom+.1)}><Plus/></IconButton>
          <span/>
          <IconButton title="Вписать комнату" click={()=>{level(1);view.current?.reset()}}><Maximize/></IconButton>
        </div>
        <button className="mobile-open primary" onClick={()=>{open(true);setBudget(false);select(null)}}><Armchair size={20}/>Каталог и настройки</button>
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
    {blueprint&&<Blueprint project={project} close={()=>setBlueprint(false)} apply={(outline,redrawn)=>{
      change(applyOutline(project,outline,redrawn))
      setBlueprint(false);level(1);setPlan(false);view.current?.reset()
    }}/>}
    <DragOverlay dropAnimation={null}>{drag&&images && <img className="ghost" src={images[drag]} alt=""/>}</DragOverlay>
  </DndContext>
}

function Stage({children}:{children:ReactNode}){
  const {setNodeRef,isOver}=useDroppable({id:'floor'})
  return <div className={'stage '+(isOver?'target':'')} ref={setNodeRef}>{children}</div>
}
