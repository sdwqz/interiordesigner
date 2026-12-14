import {useState} from 'react'
import {useDraggable} from '@dnd-kit/core'
import {Armchair,PaintRoller,Sun,Search,Plus,X,Check,Palette,Lightbulb,ChevronDown,ChevronRight,Scaling} from 'lucide-react'
import {catalog,kinds,money,defaultRoom,reshape,editableOutline,area,bounds,type Kind,type Project} from './project'
import {box} from './outline'

const colors = [
  ['Лён','#f8eadd'],['Фарфор','#fffdfa'],['Кашемир','#ecd4b5'],['Песок','#d7b892'],
  ['Абрикос','#ffc397'],['Терракота','#cc7960'],['Пудра','#efb7b7'],['Слива','#935972'],
  ['Шалфей','#c0cdb0'],['Олива','#97a073'],['Мята','#a9ddd1'],['Хвоя','#38645a'],
  ['Небо','#b1d5ed'],['Лаванда','#cbc2eb'],['Деним','#718ab1'],['Графит','#484658']
]
const groups=['Все',...new Set(kinds.map(k=>catalog[k][2]))]
const tabs=[['Мебель',Armchair],['Комната',Scaling],['Стены',PaintRoller],['Свет',Sun]] as const
const dimensions=[
  ['width','Ширина',2.5,10],['depth','Глубина',2.5,9],['height','Высота',2.4,4.5],
  ['angle','Угол стен',70,110],['cut','Срез угла',0,1.5]
] as const
const floors=[['Дуб','#ffffff'],['Орех','#bd9479'],['Графит','#69636b'],['Мёд','#ffc478']]

function Tile({kind,image,add}:{kind:Kind,image?:string,add:(k:Kind)=>void}){
  const {attributes,listeners,setNodeRef,isDragging}=useDraggable({id:kind})
  const [name,price]=catalog[kind]
  return <button ref={setNodeRef} {...attributes} {...listeners}
    aria-label={'Добавить '+name+', '+money(price)} className={'tile '+(isDragging?'dragging':'')}
    onClick={()=>add(kind)}>
    <span className="thumb">{image && <img src={image} alt="" draggable={false}/>}</span>
    <span className="plus"><Plus size={14} /></span>
    <span className="block font-bold">{name}</span>
    <span className="price">{money(price)}</span>
  </button>
}

type Props={
  editWalls:()=>void
  images?:Record<Kind,string>, project:Project, add:(kind:Kind)=>void,
  change:(patch:Partial<Project>,group?:string)=>void, close:()=>void
}
export function Catalog({images,project,add,change,close,editWalls}:Props){
  const [tab,setTab]=useState(0)
  const [query,search]=useState('')
  const [group,filter]=useState('Все')
  const {room}=project
  const {points,openings}=editableOutline(room)
  const {width:w,depth:d}=box(points)
  const results=kinds.filter(k=>(group==='Все'||catalog[k][2]===group) &&
    catalog[k][0].toLowerCase().includes(query.trim().toLowerCase()))
  return <>
    <div className="tabs flex">
      {tabs.map(([title,Icon],i)=><button key={title} aria-pressed={i===tab} onClick={()=>setTab(i)}>
        <Icon size={20}/>{title}</button>)}
      <button className="mobile-close" aria-label="Закрыть панель" onClick={close}><ChevronDown/></button>
    </div>
    {tab===0 && <>
      <div className="search flex items-center gap-2">
        <Search size={17}/><input aria-label="Поиск мебели" placeholder="Поиск мебели" value={query} onChange={e=>search(e.target.value)}/>
        {query && <button aria-label="Очистить поиск" onClick={()=>search('')}><X size={15}/></button>}
      </div>
      <div className="categories">
        <div onWheel={e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX))e.currentTarget.scrollLeft+=e.deltaY}}>
          {groups.map(name=><button key={name} onClick={()=>filter(name)} aria-pressed={name===group}>{name}</button>)}
        </div>
        <button aria-label="Другие категории" onClick={e=>{
          const el=e.currentTarget.previousElementSibling!
          el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-3?0:el.scrollLeft+165,behavior:'smooth'})
        }}><ChevronRight size={17}/></button>
      </div>
      <div className="tiles">
        {results.map(k=><Tile key={k} kind={k} image={images?.[k]} add={add}/>)}
        {!results.length && <div className="empty col-span-2 text-center">Ничего не найдено
          <button onClick={()=>{search('');filter('Все')}}>Сбросить фильтры</button></div>}
      </div>
    </>}
    {tab===1 && <div className="settings">
      <h2>Размеры комнаты</h2>
      <div className="room-diagram">
        <svg viewBox={[-w/2-.3,-d/2-.3,w+.6,d+.6].join(' ')} aria-label="Контур комнаты">
          <polygon points={points.map(p=>p.x+','+p.z).join(' ')}
            stroke="currentColor" fill="currentColor" fillOpacity=".14" strokeWidth=".14" strokeLinejoin="round"/>
        </svg>
        <b>{area(room).toLocaleString('ru-RU',{maximumFractionDigits:2})} м²</b>
      </div>
      <button className="custom edit-walls" onClick={editWalls}>Стены, окна и двери</button>
      {room.outline&&<p>{points.length} стен · {openings.length} проёмов · {w.toFixed(2)} × {d.toFixed(2)} м</p>}
      {dimensions.filter(([field])=>!room.outline||field==='height').map(([field,label,min,max])=><label key={field} className="measure">
        <span>{label}</span><b>{room[field].toLocaleString('ru-RU')}{field==='angle'?'°':' м'}</b>
        <input aria-label={label} type="range" min={room.outline?Math.max(min,...openings.map(o=>Math.ceil((o.sill+o.height+.1)*10-1e-6)/10)):min} max={max} step={field==='angle'?1:.1}
          value={room[field]} onChange={e=>change(reshape(project,{...room,[field]:+e.target.value}),field)}/>
      </label>)}
      <button className="custom" onClick={()=>change(reshape(project,{...defaultRoom,floor:room.floor}))}>{room.outline?'Вернуть стандартную комнату':'Сбросить размеры'}</button>
      {project.items.some(it=>bounds(it,room).scale<(it.scale??1)) &&
        <p>Крупные предметы временно уменьшены, чтобы поместиться в комнате.</p>}
    </div>}
    {tab===2 && <div className="settings">
      <h2>Цвет стен</h2>
      <p>{colors.find(([,hex])=>hex===project.wall)?.[0]??'Свой оттенок'} · {project.wall.toUpperCase()}</p>
      <div className="swatches grid grid-cols-4 gap-3">
        {colors.map(([name,color])=><button key={color} style={{background:color}} aria-label={name} title={name}
          aria-pressed={color===project.wall} onClick={()=>change({wall:color})}>
          {color===project.wall && <Check size={18}/>}</button>)}
      </div>
      <label className="custom"><Palette size={18}/>Свой цвет<input type="color" value={project.wall}
        onChange={e=>change({wall:e.target.value},'color')}/></label>
      <h3>Оттенок паркета</h3>
      <div className="woods">{floors.map(([title,floor])=><button key={title} aria-pressed={room.floor===floor}
        onClick={()=>change({room:{...room,floor}})}><i style={{backgroundColor:floor}}/>{title}</button>)}</div>
    </div>}
    {tab===3 && <div className="settings">
      <h2>Освещение</h2>
      <button className="custom" role="switch" aria-checked={project.lamps} onClick={()=>change({lamps:!project.lamps})}>
        <Lightbulb size={18}/>Светильники<i/></button>
      <h3>Время суток</h3>
      <div className="presets">
        {['Утро','День','Закат','Ночь'].map((name,i)=>{
          const hour=[7,14,19,23][i]
          return <button key={name} aria-pressed={project.hour===hour} onClick={()=>change({hour})}>
            <span/>{name}<small>{hour}:00</small></button>
        })}
      </div>
    </div>}
  </>
}
