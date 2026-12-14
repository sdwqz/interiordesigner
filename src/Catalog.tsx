import {useState} from 'react'
import {useDraggable} from '@dnd-kit/core'
import {Armchair,PaintRoller,Sun,Search,Plus,X,Check,Palette,Lightbulb,ChevronDown,ChevronRight} from 'lucide-react'
import {catalog,kinds,money,type Kind,type Project} from './project'

const colors = [
  ['Лён','#f8eadd'],['Фарфор','#fffdfa'],['Кашемир','#ecd4b5'],['Песок','#d7b892'],
  ['Абрикос','#ffc397'],['Терракота','#cc7960'],['Пудра','#efb7b7'],['Слива','#935972'],
  ['Шалфей','#c0cdb0'],['Олива','#97a073'],['Мята','#a9ddd1'],['Хвоя','#38645a'],
  ['Небо','#b1d5ed'],['Лаванда','#cbc2eb'],['Деним','#718ab1'],['Графит','#484658']
]
const groups=['Все',...new Set(kinds.map(k=>catalog[k][2]))]
const tabs=[['Мебель',Armchair],['Стены',PaintRoller],['Свет',Sun]] as const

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
  images?:Record<Kind,string>, project:Project, add:(kind:Kind)=>void,
  change:(patch:Partial<Project>,group?:string)=>void, close:()=>void
}
export function Catalog({images,project,add,change,close}:Props){
  const [tab,setTab]=useState(0)
  const [query,search]=useState('')
  const [group,filter]=useState('Все')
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
      <h2>Цвет стен</h2>
      <p>{colors.find(([,hex])=>hex===project.wall)?.[0]??'Свой оттенок'} · {project.wall.toUpperCase()}</p>
      <div className="swatches grid grid-cols-4 gap-3">
        {colors.map(([name,color])=><button key={color} style={{background:color}} aria-label={name} title={name}
          aria-pressed={color===project.wall} onClick={()=>change({wall:color})}>
          {color===project.wall && <Check size={18}/>}</button>)}
      </div>
      <label className="custom"><Palette size={18}/>Свой цвет<input type="color" value={project.wall}
        onChange={e=>change({wall:e.target.value},'color')}/></label>
    </div>}
    {tab===2 && <div className="settings">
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
