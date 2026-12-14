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
} as const
export type Kind = keyof typeof catalog
export const kinds = Object.keys(catalog) as Kind[]
export type Item = {id:string, kind:Kind, x:number, z:number, angle:number}
export type Project = {name:string, wall:string, hour:number, lamps:boolean, items:Item[]}
export const money = (n:number) => new Intl.NumberFormat('ru-RU').format(n)+' ₽'
export const clamp = (x:number,lo:number,hi:number)=>Math.max(lo,Math.min(x,hi))
function footprint(item:Item) {
  const [,,,w,d] = catalog[item.kind]
  const c=Math.abs(Math.cos(item.angle)), s=Math.abs(Math.sin(item.angle))
  return [(w*c+d*s)/2,(w*s+d*c)/2]
}
export function inside(item: Item): Item {
  const [rx,rz]=footprint(item)
  const a=3-rx, b=2.35-rz
  return {...item,x:clamp(item.x,-a,a),z:clamp(item.z,-b,b)}
}
// Rugs and ceiling lights can share a floor position with furniture.
function layer(k:Kind) {
  return k==='pendant'?'ceiling':catalog[k][2]==='Ковры'?'rug':'floor'
}
export function place(item:Item,items:Item[]) {
  const [rx,rz]=footprint(item)
  const obstacles=items.filter(o=>layer(o.kind)===layer(item.kind)).map(o=>{
    const [w,d]=footprint(o)
    return {...o,w,d}
  })
  let best=item, score=Infinity
  for(let i=0;i<=30;i++)for(let j=0;j<=24;j++){
    const x=(i/15-1)*(3-rx), z=(j/12-1)*(2.35-rz)
    let cost=Math.hypot(x-item.x,z-item.z)
    for(const o of obstacles){
      const overlapX=Math.max(0,rx+o.w+.06-Math.abs(x-o.x))
      const overlapZ=Math.max(0,rz+o.d+.06-Math.abs(z-o.z))
      cost+=100*overlapX*overlapZ
    }
    if(cost<score){score=cost;best={...item,x,z}}
  }
  return best
}
export function make(kind:Kind,x=0,z=0,angle=0):Item {
  const id=crypto.getRandomValues(new Uint32Array(4)).join('-')
  return inside({id,kind,x,z,angle})
}
export const initial:Project = {
  name:'Гостиная', wall:'#f8eadd', hour:14, lamps:true,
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
      && /^#[0-9a-f]{6}$/i.test(data.wall) && Number.isFinite(data.hour)) return data
  } catch { /* Local storage may be disabled. */ }
  return initial
}
