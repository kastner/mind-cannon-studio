import {deflateSync,inflateSync,strToU8,strFromU8} from 'fflate'
import {layers,validate} from './model.js'
import art from './assets/art.json' with {type:'json'}
import {symbols} from './symbols.js'
import {versions} from './versions.js'

// Links name the built-in paths instead of spelling them out. Keep these
// names and their order, or links made from edited artwork will break.
const paths=new Map(),names=new Map()
const groups={...art,...Object.fromEntries(Object.entries(symbols).map(([k,s])=>['symbol-'+k,[...s.base,...s.parts??s.phases]])),...versions}
for(const [key,loops] of Object.entries(groups))loops.forEach((path,i)=>{
  paths.set(key+':'+i,path)
  names.set(JSON.stringify(path),key+':'+i)
})
function swap(d,fn){
  const one=o=>{
    const copy={...o}
    for(const name of layers)if(Array.isArray(copy[name+'Art']))copy[name+'Art']=copy[name+'Art'].slice(0,300).map(fn)
    return copy
  }
  return {...one(d),overrides:Array.isArray(d.overrides)?d.overrides.map(one):d.overrides}
}

export function encode(design){
  const bytes=deflateSync(strToU8(JSON.stringify(swap(design,p=>names.get(JSON.stringify(p))??p))),{level:9})
  let text=''
  for(const b of bytes)text+=String.fromCharCode(b)
  return btoa(text).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decode(text){
  if(text.length>1500000)throw Error('This link is too long.')
  const bytes=Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  const d=JSON.parse(strFromU8(inflateSync(bytes,{out:new Uint8Array(2*1024*1024)})))
  return validate(swap(d,p=>typeof p==='string'?paths.get(p):p))
}
// Leave out drawings that no chamber shows. They may be private.
export function shownOnly(d){
  const shared={...d,overrides:d.overrides.map(o=>({...o}))}
  for(const name of layers){
    let base=d[name]==='custom'
    for(const own of shared.overrides){
      if((own[name]??d[name])!=='custom'){delete own[name+'Art'];delete own[name+'Masks']}
      else if(!own[name+'Art'])base=true
    }
    if(!base)Object.assign(shared,{[name+'Art']:null,[name+'Masks']:[]})
  }
  return shared
}
export function link(design){
  const page=location.protocol==='file:'?SITE_URL:location.origin+location.pathname
  return page+'#design='+encode(shownOnly(design))
}
export function saveFile(content,type,filename){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([content],{type}))
  a.download=filename
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
