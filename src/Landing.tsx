"use client"
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {animate,motion,useReducedMotion} from 'motion/react'
import {ArrowRight,ArrowUpRight,ArrowLeft,ArrowDown,Sunrise,Sun,Sunset,Moon,Rotate3D,Plus,Move3d,Armchair,ImageDown} from 'lucide-react'
import {initial,catalog,kinds,money,type Kind} from './project'
import {studio} from './studio'
import '@fontsource/lora/cyrillic-500-italic.css'
import '@fontsource/lora/latin-500-italic.css'
import './landing.css'

const periods=[['Утро',7,Sunrise],['День',14,Sun],['Вечер',18.5,Sunset],['Ночь',23,Moon]] as const
const steps=[
  [Move3d,'Начертите комнату','Расставьте углы на плане, добавьте окна и двери. Длины стен и площадь комнаты обновятся сразу.'],
  [Armchair,'Расставьте мебель','Перетаскивайте предметы, подбирайте оттенки стен и паркета. Проверьте освещение в разное время суток.'],
  [ImageDown,'Сохраните результат','Посмотрите примерную стоимость обстановки. Сохраните проект в браузере или скачайте изображение в PNG.']
] as const
const questions=[
  ['Нужна ли регистрация?', 'Нет. Откройте редактор прямо в браузере. Начните с готовой гостиной или выберите «Очистить комнату» в смете.'],
  ['Можно ли вернуться к проекту позже?', 'Нажмите «Сохранить» в редакторе. При следующем открытии на том же устройстве в том же браузере загрузится последний сохранённый проект. Новое сохранение заменяет предыдущее.'],
  ['Как считается стоимость?', 'Смета складывается из примерных цен предметов в комнате и обновляется при каждом добавлении и удалении. Доставка и отделочные работы в неё не входят.'],
  ['Как поделиться интерьером?', 'Выберите ракурс в 3D или откройте план сверху. Нажмите «Экспорт PNG», чтобы скачать изображение 2400 × 1900 пикселей и отправить его кому угодно.']
]
const motionTokens={enter:.65,assemble:1.05,light:.75,step:.09,distance:23,ease:[.22,1,.36,1] as const}

export function Landing({themeSwitch}:{themeSwitch:ReactNode}){
  const reduced=useReducedMotion()
  const ref=useRef<HTMLCanvasElement>(null)
  const scene=useRef<ReturnType<typeof studio>|null>(null)
  const hour=useRef(initial.hour)
  const [images,setImages]=useState<Record<Kind,string>>()
  const [error,setError]=useState(false)
  const [period,setPeriod]=useState(1)
  const gallery=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    try{
      const noop=()=>{}
      const view=studio(ref.current!,{move:noop,select:noop,zoom:noop},true)
      scene.current=view
      setImages(view.images)
      view.update(initial,null,false,1)
      const intro=reduced?null:animate(0,1,{duration:motionTokens.assemble,ease:'linear',onUpdate:view.assemble})
      return ()=>{intro?.stop();view.dispose();scene.current=null}
    }catch(err){console.error(err);setError(true)}
  },[reduced])
  useEffect(()=>{
    const to=periods[period][1]
    const change=(value:number)=>{
      hour.current=value
      scene.current?.update({...initial,hour:value},null,false,1)
    }
    if(reduced||hour.current===to){change(to);return}
    const anim=animate(hour.current,to,{duration:motionTokens.light,ease:motionTokens.ease,onUpdate:change})
    return ()=>anim.stop()
  },[period,reduced])
  const enter=(index:number)=>reduced?{}:{
    initial:{opacity:0,y:motionTokens.distance},
    whileInView:{opacity:1,y:0},viewport:{once:true},
    transition:{duration:motionTokens.enter,ease:motionTokens.ease,delay:index*motionTokens.step}
  }
  function scroll(direction:number){
    const row=gallery.current!
    row.scrollBy({left:direction*row.clientWidth*.85,behavior:reduced?'instant':'smooth'})
  }
  const logo=<a className="brand" href="#home"><img src="/forma.svg" alt=""/>Forma</a>
  return <div className="landing" id="home">
    <div className="landing-nav wrap">
      {logo}
      <nav>
        <a href="#features">Как это работает</a>
        <a href="#collection">Каталог</a>
        <a href="#faq">Вопросы</a>
      </nav>
      <div>{themeSwitch}<a className="open-editor" href="#editor">В конструктор <ArrowUpRight size={17}/></a></div>
    </div>
    <section className="hero wrap">
      <div className="intro">
        <motion.div {...enter(0)} className="eyebrow">3D-конструктор интерьера</motion.div>
        <motion.h1 {...enter(1)}>Ваша комната<br/><em>в новом свете.</em></motion.h1>
        <motion.p {...enter(2)}>Расставьте мебель, подберите цвета и посмотрите, как меняется свет в течение дня. Всё в одной 3D-комнате.</motion.p>
        <motion.div {...enter(3)} className="start-row">
          <a className="start" href="#editor">Создать интерьер <ArrowRight size={21}/></a>
          <a className="learn" href="#features"><ArrowDown size={17}/>Как это работает</a>
        </motion.div>
      </div>
      <div className={'showcase period-'+period}>
        <div className="preview">
          <canvas ref={ref} aria-label="Интерактивная гостиная. Потяните в сторону, чтобы повернуть комнату."/>
          {error?<p>Для просмотра нужен WebGL 2</p>:!images&&<p>Собираем комнату…</p>}
          <button type="button" className="spin" onClick={()=>scene.current?.reset()} title="Вернуть исходный ракурс" aria-label="Вернуть исходный ракурс"><Rotate3D size={20}/></button>
        </div>
        <motion.div {...enter(4)} className="periods" aria-label="Время суток">
          {periods.map(([title,,Icon],i)=><button onClick={()=>setPeriod(i)} aria-pressed={i===period} key={title}>
            <Icon size={18}/>{title}
          </button>)}
        </motion.div>
      </div>
    </section>
    <section className="chapter wrap" id="features">
      <h2>Как это работает</h2>
      <div className="steps">{steps.map(([Icon,title,description],i)=>
        <motion.article key={title} {...enter(i)}><div><Icon size={30}/>0{i+1}</div><h3>{title}</h3><p>{description}</p></motion.article>
      )}</div>
    </section>
    <section className="chapter wrap" id="collection">
      <div className="chapter-head"><h2>Мебель и декор <sup>{kinds.length}</sup></h2>
        <button aria-label="Назад по каталогу" onClick={()=>scroll(-1)}><ArrowLeft/></button>
        <button aria-label="Вперёд по каталогу" onClick={()=>scroll(1)}><ArrowRight/></button>
      </div>
      <div className="gallery" ref={gallery}>{kinds.map(k=><div key={k}>
        <img alt="" src={images?.[k]} loading="lazy"/><strong>{catalog[k][0]}</strong><span>{money(catalog[k][1])}</span>
      </div>)}</div>
    </section>
    <section className="chapter wrap" id="faq">
      <h2>Частые вопросы</h2>
      <div>{questions.map(([q,a])=><details key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}</div>
    </section>
    <footer className="wrap">{logo}<a className="start" href="#editor">Создать интерьер <ArrowRight size={20}/></a></footer>
  </div>
}
