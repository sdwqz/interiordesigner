export type Point={x:number,z:number}
export type Opening={
  id:string,kind:'window'|'door',wall:number,
  /** Distance in metres from the start vertex to the centre of the opening. */
  offset:number,width:number,height:number,sill:number
}
export type Outline={points:Point[],openings:Opening[]}
export const gap=.1
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export const limit=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
export const round=(n:number)=>Math.round(n*100)/100
export function box(points:Point[]){
  const xs=points.map(p=>p.x), zs=points.map(p=>p.z)
  const left=Math.min(...xs),top=Math.min(...zs)
  const width=Math.max(...xs)-left,depth=Math.max(...zs)-top
  return {width,depth,x:left+width/2,z:top+depth/2}
}
export function side(points:Point[],i:number){
  const a=points[i],b=points[(i+1)%points.length]
  const length=distance(a,b)
  const x=(b.x-a.x)/(length||1), z=(b.z-a.z)/(length||1)
  const at=(d:number)=>({x:a.x+x*d,z:a.z+z*d})
  const project=(p:Point)=>limit((p.x-a.x)*x+(p.z-a.z)*z,0,length)
  return {a,b,length,x,z,at,project}
}
export function signedArea(points:Point[]){
  return points.reduce((sum,a,i)=>{
    const b=points[(i+1)%points.length]
    return sum+a.x*b.z-a.z*b.x
  },0)/2
}
const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
function intersects(a:Point,b:Point,c:Point,d:Point){
  for(const k of ['x','z'] as const){
    if(Math.max(a[k],b[k])<Math.min(c[k],d[k])-1e-7||Math.max(c[k],d[k])<Math.min(a[k],b[k])-1e-7)return false
  }
  return cross(a,b,c)*cross(a,b,d)<=1e-9 && cross(c,d,a)*cross(c,d,b)<=1e-9
}
export function problem(points:Point[],closed=true){
  const n=points.length
  if(closed && n<3)return 'Для комнаты нужны хотя бы три угла'
  const count=closed?n:n-1
  for(let i=0;i<count;i++){
    const a=points[i],b=points[(i+1)%n]
    if(distance(a,b)<.09999)return 'Минимальная длина стены — 10 см'
    if(closed||i+1<count){
      const c=points[(i+2)%n]
      const cosine=((a.x-b.x)*(c.x-b.x)+(a.z-b.z)*(c.z-b.z))/(distance(a,b)*distance(b,c))
      if(cosine>.999)return 'Стены почти накладываются друг на друга'
    }
    for(let j=i+2;j<count;j++){
      if(closed && i===0 && j===count-1)continue
      if(intersects(a,b,points[j],points[(j+1)%n]))return 'Стены не должны пересекаться'
    }
  }
  if(closed && Math.abs(signedArea(points))<.5)return 'Площадь должна быть не меньше 0,5 м²'
  return ''
}

// Each free interval includes clearance to frames and wall ends.
export function intervals(outline:Outline,wall:number,skip?:string){
  const occupied=outline.openings.filter(o=>o.wall===wall&&o.id!==skip).sort((a,b)=>a.offset-b.offset)
  const result:{lo:number,hi:number}[]=[]
  let lo=gap
  for(const o of occupied){
    result.push({lo,hi:o.offset-o.width/2-gap})
    lo=o.offset+o.width/2+gap
  }
  result.push({lo,hi:side(outline.points,wall).length-gap})
  return result
}
export function locate(outline:Outline,o:Opening){
  const slots=intervals(outline,o.wall,o.id)
    .filter(s=>s.hi-s.lo>=o.width-1e-6)
    .map(s=>limit(o.offset,s.lo+o.width/2,s.hi-o.width/2))
    .sort((a,b)=>Math.abs(a-o.offset)-Math.abs(b-o.offset))
  return slots.length?{...o,offset:slots[0]}:null
}

// Keep openings in order when walls shorten. Never silently remove or shrink them.
export function repack(points:Point[],openings:Opening[]):Outline|null {
  const packed:Opening[]=[]
  for(let i=0;i<points.length;i++){
    const row=openings.filter(o=>o.wall===i).sort((a,b)=>a.offset-b.offset)
    const length=side(points,i).length
    let need=row.reduce((sum,o)=>sum+o.width+gap,0)
    if(row.length && need+gap>length+1e-6)return null
    let left=gap
    for(const o of row){
      const offset=limit(o.offset,left+o.width/2,length-need+o.width/2)
      packed.push({...o,offset})
      left=offset+o.width/2+gap
      need-=o.width+gap
    }
  }
  return {points,openings:packed}
}
export function moveVertex(outline:Outline,i:number,p:Point){
  const points=outline.points.map((a,j)=>j===i?p:a)
  return repack(points,outline.openings.map(o=>{
    const ratio=side(points,o.wall).length/side(outline.points,o.wall).length
    return {...o,offset:o.offset*ratio}
  }))
}
export function splitWall(outline:Outline,i:number,offset:number){
  const points=outline.points.slice()
  points.splice(i+1,0,side(points,i).at(offset))
  const openings=outline.openings.map(o=>{
    if(o.wall===i && o.offset>offset)return {...o,wall:i+1,offset:o.offset-offset}
    return o.wall>i?{...o,wall:o.wall+1}:o
  })
  return repack(points,openings)
}
export function removeVertex(outline:Outline,i:number){
  const points=outline.points.filter((_,j)=>i!==j)
  const prev=(i+outline.points.length-1)%outline.points.length
  const openings=outline.openings.map(o=>{
    const wall=o.wall===i?prev:o.wall
    const next=wall>i?wall-1:wall
    if(wall!==prev)return {...o,wall:next}
    const p=side(outline.points,o.wall).at(o.offset)
    return {...o,wall:next,offset:side(points,next).project(p)}
  })
  return repack(points,openings)
}
export function validOutline(value:Outline,height:number){
  return Array.isArray(value.points)&&value.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))&&
    !problem(value.points)&&Array.isArray(value.openings)&&value.openings.every(o=>{
      if(!['door','window'].includes(o.kind)||!Number.isInteger(o.wall)||!value.points[o.wall]||
        typeof o.id!=='string'||![o.offset,o.width,o.height,o.sill].every(Number.isFinite)||
        o.width<.4||o.height<.4||o.sill<0||o.sill+o.height>height-.099)return false
      const slot=locate(value,o)
      return slot && Math.abs(slot.offset-o.offset)<1e-5
    })
}
