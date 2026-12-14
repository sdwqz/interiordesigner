import {box,signedArea,side,validOutline,type Outline} from './outline'
import {fits,polygonFit} from './polygonFit'

export const catalog = {
  sofa: ['Диван Лофт', 58900, 'Сиденья', 2.65, 1],
  chair: ['Кресло Лист', 24900, 'Сиденья', .96, .95],
  table: ['Столик Овал', 12400, 'Столы', 1.22, .7],
  plant: ['Стрелиция', 4900, 'Декор', .95, 1.05],
  floorlamp: ['Торшер Луч', 8900, 'Свет', .58, .58],
  console: ['Тумба Винил', 28900, 'Хранение', 1.85, .5],
  pouf: ['Пуф Мед', 6900, 'Сиденья', .64, .64],
  shelf: ['Стеллаж Ритм', 18900, 'Хранение', 1.1, .4],
  pendant: ['Подвес НЛО', 9500, 'Свет', .72, .72],
  rug: ['Ковёр Линии', 15900, 'Ковры', 2.95, 2.05],
  mushroom: ['Лампа Гриб', 7900, 'Свет', .5, .5],
  ficus: ['Фикус', 3600, 'Декор', .65, .65],
  desk: ['Стол Бюро', 21900, 'Столы', 1.4, .65],
  stool: ['Кашпо Флора', 3200, 'Декор', .45, .45],
  bed: ['Кровать Сон', 45900, 'Сон', 1.7, 2.1],
  roundrug: ['Ковёр Джут', 9900, 'Ковры', 2.2, 2.2],
  dining: ['Стол Круг', 23900, 'Столы', 1.15, 1.15],
  bent: ['Стул Вена', 7600, 'Сиденья', .51, .54],
  wardrobe: ['Шкаф Дуб', 42900, 'Хранение', 1.65, .63],
  nightstand: ['Тумба Сон', 8600, 'Хранение', .53, .45],
  loveseat: ['Диван Море', 38900, 'Сиденья', 1.8, .92],
  bench: ['Скамья Рейка', 12900, 'Сиденья', 1.42, .46],
  tv: ['ТВ и тумба', 56000, 'Техника', 1.65, .46],
  vanity: ['Трюмо Луна', 19400, 'Столы', 1.1, .48],
  cactus: ['Кактус', 3400, 'Декор', .55, .55],
  palm: ['Пальма', 6600, 'Декор', 1.15, 1.15],
  vase: ['Ваза Ветви', 3900, 'Декор', .48, .48],
  mirror: ['Зеркало Арка', 12700, 'Декор', .8, .46],
  rack: ['Вешалка', 5600, 'Хранение', .7, .7],
  speaker: ['Колонка', 16500, 'Техника', .4, .38],
  runner: ['Ковёр Восток', 17900, 'Ковры', 1.3, 2.7],
  basket: ['Корзина', 2500, 'Хранение', .52, .52],
} as const
export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
export type Item = {id:string, kind:Kind, x:number, z:number, angle:number, scale?:number, fittedScale?:number}
export const defaultRoom={width:6,depth:4.7,height:3.1,angle:90,cut:0,floor:'#ffffff'}
export type Room=typeof defaultRoom & {outline?:Outline}
export type Project = {name:string, wall:string, hour:number, lamps:boolean, items:Item[], room:Room}
export const slope=(r:Room)=>Math.tan((90-r.angle)*Math.PI/180)
export const area=(r:Room)=>r.outline?Math.abs(signedArea(r.outline.points)):r.width*r.depth-r.cut*r.cut/2
export function editableOutline(r:Room):Outline{
  if(r.outline)return r.outline
  const w=r.width/2,d=r.depth/2
  const point=(x:number,z:number)=>({x:x+slope(r)*z,z})
  const points=[point(-w,-d),point(w,-d),...(r.cut?[point(w,d-r.cut)]:[]),point(w-r.cut,d),point(-w,d)]
  const wall=points.length-1
  const length=side(points,wall).length
  return {points,openings:[{id:'original',kind:'window',wall,offset:length*2.7/4.7,
    width:length*2.86/4.7,height:r.height*2.18/3.1,sill:r.height*.6/3.1}]}
}
export function applyOutline(project:Project,outline:Outline,redrawn:boolean){
  const {width,depth,x,z}=box(outline.points)
  const points=outline.points.map(p=>({x:p.x-x,z:p.z-z}))
  const room:Room={...project.room,width,depth,cut:0,angle:90,outline:{points,openings:outline.openings}}
  if(redrawn)return reshape(project,room)
  return {room,items:project.items.map(it=>inside({...it,x:it.x-x,z:it.z-z},room))}
}
export const money = (n:number) => new Intl.NumberFormat('ru-RU').format(n)+' ₽'
export const clamp = (x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi))
export function bounds(item:Item,r:Room) {
  // Support of the rotated footprint along each wall normal, including the bevel.
  const [,,,w,d]=catalog[item.kind]
  const c=Math.cos(item.angle),s=Math.sin(item.angle), k=slope(r)
  const support=(a:number,b:number)=>(Math.abs(a*c-b*s)*w+Math.abs(a*s+b*c)*d)/2
  const uRadius=support(1,-k), zRadius=support(0,1), corner=support(1,1-k)
  const heights:Partial<Record<Kind,number>>={wardrobe:2.16,shelf:1.98,plant:1.95,palm:2.05,rack:1.95,mirror:1.9}
  const maxHeight=Math.min(1.4,r.height/(heights[item.kind]??1.7))
  const limit=r.outline?maxHeight:Math.min(maxHeight,r.width/(2*uRadius),r.depth/(2*zRadius),
    (r.width+r.depth-r.cut)/(uRadius+zRadius+corner))
  const scale=Math.min((r.outline?item.fittedScale:undefined)??item.scale??1,limit)
  return {scale,limit,rx:scale*support(1,0),rz:scale*zRadius,
    uMax:r.width/2-scale*uRadius,zMax:r.depth/2-scale*zRadius,
    diagonal:(r.width+r.depth)/2-r.cut-scale*corner}
}
export function inside(item: Item,r:Room=defaultRoom): Item {
  if(r.outline){
    const [,,,w,d]=catalog[item.kind]
    const scale=Math.min(item.scale??1,bounds(item,r).limit)
    const fit=polygonFit(r.outline.points,item.x,item.z,w,d,item.angle,scale)
    return {...item,x:fit.x,z:fit.z,fittedScale:fit.scale}
  }
  const {uMax,zMax,diagonal}=bounds(item,r)
  const k=slope(r)
  const z=clamp(item.z,-zMax,Math.min(zMax,diagonal+uMax))
  const u=clamp(item.x-k*z,-uMax,Math.min(uMax,diagonal-z))
  return {...item,x:u+k*z,z}
}
export function reshape(project:Project,room:Room) {
  const old=project.room
  const items=project.items.map(it=>{
    const z=it.z*room.depth/old.depth
    const x=(it.x-slope(old)*it.z)*room.width/old.width+slope(room)*z
    return inside({...it,x,z},room)
  })
  return {room,items}
}
// Rugs and ceiling lights can share a floor position with furniture.
function layer(k:Kind) {
  return k==='pendant'?'ceiling':catalog[k][2]==='Ковры'?'rug':'floor'
}
export function place(item:Item,items:Item[],room:Room) {
  const {rx,rz}=bounds(item,room)
  const obstacles=items.filter(o=>layer(o.kind)===layer(item.kind)).map(o=>{
    const {rx:w,rz:d}=bounds(o,room)
    return {...o,w,d}
  })
  let best=inside(item,room), score=Infinity
  for(let i=0;i<=30;i++)for(let j=0;j<=24;j++){
    const z=(j/12-1)*(room.depth/2-rz)
    const raw=(i/15-1)*room.width/2+slope(room)*z
    const {x,z:placedZ}=room.outline?{x:raw,z}:inside({...item,x:raw,z},room)
    if(room.outline && !fits(room.outline.points,x,z,catalog[item.kind][3],catalog[item.kind][4],item.angle,bounds(best,room).scale))continue
    if(Math.abs(placedZ-z)>.001)continue
    let cost=Math.hypot(x-item.x,z-item.z)
    for(const o of obstacles){
      const overlapX=Math.max(0,rx+o.w+.06-Math.abs(x-o.x))
      const overlapZ=Math.max(0,rz+o.d+.06-Math.abs(z-o.z))
      cost+=100*overlapX*overlapZ
    }
    if(cost<score){score=cost;best={...best,x,z}}
  }
  return best
}
export function make(kind:Kind,x=0,z=0,angle=0):Item {
  const id=crypto.getRandomValues(new Uint32Array(4)).join('-')
  return {id,kind,x,z,angle}
}
export const initial:Project = {
  name:'Гостиная', wall:'#f8eadd', hour:14, lamps:true, room:defaultRoom,
  items:[
    make('rug',.15,-.04), make('sofa',-.06,-1.69),
    make('plant',-2.27,-1.54), make('floorlamp',1.72,-1.87),
    make('table',.05,-.13), make('chair',1.94,.37,-1.34),
    make('console',-2.64,-.21,Math.PI/2), make('pendant',-.32,-.28),
    make('ficus',-2.46,1.76), make('pouf',-1.08,1.1),
  ]
}
export const storageKey='forma.v1'
export function restore():Project {
  try {
    const data=JSON.parse(localStorage.getItem(storageKey) || 'null')
    if(data && typeof data.name==='string' && Array.isArray(data.items)
      && data.items.every((it:Item)=>kinds.includes(it.kind) && [it.x,it.z,it.angle].every(Number.isFinite))
      && /^#[0-9a-f]{6}$/i.test(data.wall) && Number.isFinite(data.hour)){
      const room={...defaultRoom,...data.room}
      if(room.outline&&!validOutline(room.outline,room.height))return initial
      return {...data,room}
    }
  } catch { /* Local storage may be disabled. */ }
  return initial
}
