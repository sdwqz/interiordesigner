import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {room} from './room'
import {polygonRoom} from './polygonRoom'
import {createModels,previews} from './models'
import {catalog,clamp,inside,bounds,defaultRoom,slope,type Item,type Project} from './project'

type Callbacks = {
  select:(id:string|null)=>void
  move:(it:Item)=>void
  zoom:(z:number)=>void
}

export function studio(canvas:HTMLCanvasElement, callbacks:Callbacks, demo=false){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
  let shell=room()
  function release(root:T.Object3D){
    const materials=new Set<T.Material & {map?:T.Texture}>()
    root.traverse(o=>{
      if(o instanceof T.Mesh||o instanceof T.LineSegments){
        o.geometry.dispose()
        for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
      }
    })
    for(const m of materials){m.map?.dispose();m.dispose()}
  }
  const models=createModels()
  const images=previews(renderer,models)
  const sun=new T.DirectionalLight()
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-5,right:5,bottom:-5,top:5,near:.1,far:25})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.012
  sun.shadow.bias=-.0002
  sun.shadow.radius=3
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const sky=new T.HemisphereLight('#fffaff','#e9cbb6')
  const fill=new T.DirectionalLight('#fff3e2')
  fill.position.set(3,6,5)
  const bulbs=Array.from({length:6},()=>new T.PointLight('#ffca87',0,4,1.55))
  scene.add(shell,sun,sky,fill,...bulbs)
  const objects=new Map<string,T.Group>()
  const selection=new T.LineSegments(new T.EdgesGeometry(new RoundedBoxGeometry(1,.018,1,2,.008)),
    new T.LineBasicMaterial({color:'#ff6d22',depthTest:false,transparent:true}))
  selection.renderOrder=10
  scene.add(selection)
  let azimuth=.68, zoom=1, plan=false, selected:string|null=null, project:Project
  let frame=0
  const draw=()=>{
    if(!frame) frame=requestAnimationFrame(()=>{
      frame=0
      renderer.render(scene,camera)
    })
  }
  function fit(width:number,height:number,scale:number){
    const elevation=plan?Math.PI/2-.0001:.53
    const a=plan?0:azimuth
    const r=project?.room??defaultRoom
    const k=slope(r), c=Math.cos(a), s=Math.sin(a)
    shell.userData.faceCamera?.(a,plan)
    const pad=r.outline ? .48 : .17
    const w=(r.width+pad)*Math.abs(c)+(r.depth+pad)*Math.abs(k*c-s)
    const depth=(r.width+pad)*Math.abs(s)+(r.depth+pad)*Math.abs(k*s+c)
    const h=depth*Math.sin(elevation)+(r.height+.22)*Math.cos(elevation)
    const half=Math.max(w*height/width,h)*.54/scale
    const offset=r.outline?0:-.07
    const center=new T.Vector3(offset,r.height/2-.1,offset)
    camera.far=Math.max(80,half*6+40)
    camera.position.setFromSphericalCoords(Math.max(22,half*2),Math.PI/2-elevation,a).add(center)
    camera.lookAt(center)
    camera.top=half
    camera.bottom=-half
    camera.right=half*width/height
    camera.left=-camera.right
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const ratio=Math.min(window.devicePixelRatio || 1,2)
    if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false)
    fit(w,h,zoom)
    draw()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  function position(it:Item){
    const o=objects.get(it.id)!
    const {scale}=bounds(it,project.room)
    o.scale.setScalar(scale)
    o.position.set(it.x,it.kind==='pendant'?project.room.height-3.1*scale:0,it.z)
    o.rotation.y=it.angle
    const light=bulbs.find(b=>b.userData.owner===it.id)
    if(light)light.position.set(it.x,light.position.y,it.z)
    if(it.id===selected){
      const [,,,w,d]=catalog[it.kind]
      selection.scale.set(w*scale+.07,1,d*scale+.07)
      selection.rotation.y=it.angle
      selection.position.set(it.x,it.kind==='pendant' && !plan?project.room.height-1.04*scale:.039,it.z)
    }
  }
  function update(data:Project,id:string|null,isPlan:boolean,level:number){
    if(project?.room!==data.room){
      const r=data.room
      if(r.outline!==project?.room.outline || (r.outline && project?.room.height!==r.height)){
        scene.remove(shell)
        release(shell)
        shell=r.outline?polygonRoom(r.outline.points,r.outline.openings,r.height):room()
        scene.add(shell)
        if(!r.outline)azimuth=.68
      }
      if(!r.outline){
        shell.matrixAutoUpdate=false
        shell.matrix.makeScale(r.width/6,r.height/3.1,r.depth/4.7)
        shell.matrix.elements[8]=slope(r)*r.depth/4.7
        shell.matrixWorldNeedsUpdate=true
        shell.userData.setCut(r.cut*6/r.width,r.cut*4.7/r.depth)
      }
      const side=Math.max(5,Math.hypot(r.width+Math.abs(slope(r))*r.depth,r.depth)*.56)
      Object.assign(sun.shadow.camera,{left:-side,right:side,top:side,bottom:-side,far:48+side*4})
      sun.shadow.camera.updateProjectionMatrix()
    }
    project=data
    selected=id
    plan=isPlan
    zoom=level
    const hour=data.hour
    const day=clamp(Math.sin((hour-5.7)*Math.PI/14)*2,0,1)
    const midday=clamp(1-Math.abs(hour-13)/6,0,1)
    sun.position.set(-8,2+midday*4.4,(hour-13)*1.25).multiplyScalar(Math.max(1.7,sun.shadow.camera.right*.2))
    sun.color.set('#ff9b50').lerp(new T.Color('#fff5df'),midday)
    sun.intensity=day*(2+midday)
    sky.color.set('#898fe7').lerp(new T.Color('#fffaff'),day)
    sky.groundColor.set('#785775').lerp(new T.Color('#e3c9b9'),day)
    sky.intensity=.86+day*.78
    fill.intensity=.13+day*.86
    shell.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      if(o.material.name==='wall')o.material.color.set(data.wall)
      if(o.material.name==='floor')o.material.color.set(data.room.floor)
      if(o.material.name==='sky')o.material.color.set('#172659').lerp(new T.Color('#ffffff'),day)
    })
    for(const [key,object] of objects){
      if(!data.items.some(it=>it.id===key)){
        scene.remove(object)
        objects.delete(key)
      }
    }
    selection.visible=!!id
    let index=0
    bulbs.forEach(b=>{b.intensity=0; delete b.userData.owner})
    for(const it of data.items){
      if(!objects.has(it.id)){
        const o=models[it.kind].clone()
        o.userData.id=it.id
        objects.set(it.id,o)
        scene.add(o)
      }
      const o=objects.get(it.id)!
      o.visible=!plan||it.kind!=='pendant'||id===it.id
      position(it)
      if(catalog[it.kind][2]==='Свет'){
        o.traverse(child=>{
          if(child instanceof T.Mesh && child.material.name==='bulb'){
            child.material.emissiveIntensity=data.lamps?1.1-.94*day:0
          }
        })
        if(data.lamps && index<bulbs.length){
          const lamp=bulbs[index++]
          lamp.userData.owner=it.id
          lamp.position.set(it.x,it.kind==='pendant'?data.room.height-1.17*o.scale.y:(it.kind==='floorlamp'?1.3:.66)*o.scale.y,it.z)
          lamp.intensity=(it.kind==='pendant'?5:2.4)*(1-day*.89)
        }
      }
    }
    resize()
  }

  const ray=new T.Raycaster()
  function point(x:number,y:number){
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera)
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0)),new T.Vector3())!
  }
  function pick(){
    for(const hit of ray.intersectObjects([...objects.values()],true)){
      if(hit.object.name==='contact')continue
      let obj:T.Object3D=hit.object
      while(obj.parent && obj.parent!==scene)obj=obj.parent
      if(obj.visible)return project.items.find(it=>it.id===obj.userData.id)
    }
  }
  let drag:{pointer:number,start:T.Vector3,x:number,y:number,angle:number,item?:Item,next?:Item}|null=null
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return
    const start=point(e.clientX,e.clientY)
    const item=demo?undefined:pick()
    canvas.setPointerCapture(e.pointerId)
    drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,start,angle:azimuth,item}
    callbacks.select(item?.id??null)
    canvas.style.cursor='grabbing'
  }
  canvas.onpointermove=e=>{
    const p=point(e.clientX,e.clientY)
    if(!drag){
      canvas.style.cursor=demo||pick()?'grab':plan?'default':'ew-resize'
      return
    }
    if(drag.pointer!==e.pointerId)return
    const dx=e.clientX-drag.x
    if(Math.hypot(dx,e.clientY-drag.y)<3)return
    const it=drag.item
    if(it && objects.has(it.id)){
      drag.next=inside({...it,x:it.x+p.x-drag.start.x,z:it.z+p.z-drag.start.z},project.room)
      position(drag.next)
      draw()
    }else if(!plan){
      azimuth=project.room.outline?drag.angle-dx*.006:clamp(drag.angle-dx*.006,0,Math.PI/2)
      fit(canvas.clientWidth,canvas.clientHeight,zoom)
      draw()
    }
  }
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
    if(drag?.pointer!==e.pointerId)return
    if(drag.next && e.type==='pointerup')callbacks.move(drag.next)
    else if(drag.item && objects.has(drag.item.id))position(drag.item)
    drag=null
    canvas.style.cursor='grab'
    draw()
  }
  canvas.onwheel=e=>{
    if(demo)return
    e.preventDefault()
    callbacks.zoom(zoom+(e.deltaY>0?-.1:.1))
  }
  function png(){
    selection.visible=false
    renderer.setPixelRatio(1)
    renderer.setSize(2400,1900,false)
    fit(2400,1900,1)
    renderer.render(scene,camera)
    const out=document.createElement('canvas')
    out.width=2400
    out.height=1900
    const ctx=out.getContext('2d')!
    ctx.fillStyle=project.hour<6||project.hour>=20?'#32334f':'#f6f5fb'
    ctx.fillRect(0,0,out.width,out.height)
    ctx.drawImage(canvas,0,0)
    selection.visible=!!selected
    resize()
    return out.toDataURL('image/png')
  }
  function assemble(progress:number){
    let order=0
    for(const obj of objects.values()){
      const t=clamp(progress*2-order++*.1,0,1)
      obj.position.y=(1-t)**3*1.1
      obj.scale.setScalar(1-(1-t)**4)
    }
    draw()
  }
  return {images,point,update,png,assemble,reset:()=>{azimuth=.68; resize()},dispose:()=>{
    observer.disconnect()
    cancelAnimationFrame(frame)
    sun.shadow.dispose()
    for(const root of [scene,...Object.values(models)])release(root)
    renderer.dispose()
  }}
}
