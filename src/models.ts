import * as T from 'three'
import {furniture} from './furniture'
import {decor} from './decor'
import {catalog,kinds,type Kind} from './project'

function shadowTexture(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')!
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#331700bb')
  g.addColorStop(.52,'#31130274')
  g.addColorStop(1,'#37170300')
  ctx.fillStyle=g
  ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}

export function createModels(needed:Kind[]=kinds){
  const map=shadowTexture()
  const models={} as Record<Kind,T.Group>
  for(const k of needed){
    const model=['sofa','chair','table','console','shelf','pouf','bed','desk','dining','bent','wardrobe','nightstand','loveseat','bench','tv','vanity'].includes(k)?furniture(k):decor(k)
    const [,,category,w,d]=catalog[k]
    model.traverse(o=>{
      if(o instanceof T.Mesh){
        o.receiveShadow=true
        o.castShadow=category!=='Ковры'
      }
    })
    if(k!=='pendant' && category!=='Ковры'){
      const shadow=new T.Mesh(new T.PlaneGeometry(w*1.52,d*1.62),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.83}))
      shadow.name='contact'
      shadow.rotation.x=-Math.PI/2
      shadow.position.y=.016
      model.add(shadow)
    }
    models[k]=model
  }
  return models
}

let cached:Record<Kind,string>|undefined
export function previews(renderer:T.WebGLRenderer,models:ReturnType<typeof createModels>){
  if(cached)return cached
  const scene=new T.Scene()
  const key=new T.DirectionalLight('#fff4e8',2.45)
  key.position.set(-3,6,5)
  scene.add(new T.HemisphereLight('#fffaff','#e9d8d2',1.87),key)
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,30)
  const images={} as Record<Kind,string>
  renderer.setSize(300,216,false)
  for(const k of kinds){
    const model=models[k]
    const contact=model.getObjectByName('contact')
    if(contact)contact.visible=false
    scene.add(model)
    const box=new T.Box3()
    model.updateMatrixWorld()
    model.traverse(o=>{
      if(o instanceof T.Mesh && o.name!=='contact')box.expandByObject(o)
    })
    const center=box.getCenter(new T.Vector3())
    camera.position.copy(center).add(new T.Vector3(4,catalog[k][2]==='Ковры'?8:3.7,9))
    camera.lookAt(center)
    camera.updateMatrixWorld()
    const size=box.applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3())
    const h=Math.max(size.y,size.x*.72)*.51
    camera.top=h
    camera.bottom=-h
    camera.right=h/.72
    camera.left=-camera.right
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    images[k]=renderer.domElement.toDataURL()
    if(contact)contact.visible=true
    scene.remove(model)
  }
  cached=images
  return images
}
