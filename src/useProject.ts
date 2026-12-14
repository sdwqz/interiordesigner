import {useCallback,useState} from 'react'
import {restore, type Project} from './project'

type Timeline={past:Project[],current:Project,future:Project[],group?:string}
export function useProject(){
  const [history,set]=useState<Timeline>(()=>({past:[],current:restore(),future:[]}))
  const change=useCallback((patch:Partial<Project>|((p:Project)=>Partial<Project>),group?:string)=>{
    set(({past,current,group:prev})=>({
      past:group && group===prev ? past : [...past.slice(-59),current],
      current:{...current,...(typeof patch==='function'?patch(current):patch)},future:[],group
    }))
  },[])
  const undo=()=>set(h=>h.past.length?{
    past:h.past.slice(0,-1),current:h.past.at(-1)!,future:[h.current,...h.future]
  }:h)
  const redo=()=>set(h=>h.future.length?{
    past:[...h.past,h.current],current:h.future[0],future:h.future.slice(1)
  }:h)
  return {project:history.current,change,undo,redo,canUndo:!!history.past.length,canRedo:!!history.future.length}
}
