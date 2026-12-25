import {deflateSync,inflateSync,strToU8,strFromU8} from 'fflate'
import {initial,originalArt,validate} from './model.js'

// Shared designs can refer to unchanged paths from the bundled artwork.
// Keep these original path names and indices stable for existing links.
// A coordinate edit makes that path self-contained. JSON files are always
// completely self-contained, including all inactive local artwork.
import shapes from './assets/art.json' with {type:'json'}
import emblems from './assets/emblems.json' with {type:'json'}
const known=new Map(),byShape=new Map()
const templates={...shapes,...emblems}
for(const key of Object.keys(templates)){
  const art=key==='vines'||key==='moonvine'?templates[key]:
    originalArt({...initial,motif:key},templates)
  art.forEach((path,i)=>{
    const ref=key+':'+i,rounded=path.map(p=>p.map(n=>+n.toFixed(4)))
    known.set(ref,rounded)
    byShape.set(JSON.stringify(rounded),ref)
  })
}
function mapPaths(d,fn){
  if(!Number.isInteger(d?.v)||d.v<2||d.v>initial.v||!Array.isArray(d.overrides)||d.overrides.length!==5)return d
  function apply(record){
    const copy={...record}
    for(const name of ['custom','frameArt','fluteArt']){
      const paths=copy[name]
      if(!paths)continue
      if(!Array.isArray(paths)||paths.length>256)throw Error('Invalid vector artwork')
      copy[name]=paths.map(fn)
    }
    return copy
  }
  return {...apply(d),overrides:d.overrides.map(apply)}
}

export function encode(design){
  design=mapPaths(design,p=>byShape.get(JSON.stringify(p))??p)

  const data=deflateSync(strToU8(JSON.stringify(design)),{level:9})
  let bytes=''
  for(let i=0;i<data.length;i+=16384)bytes+=String.fromCharCode(...data.subarray(i,i+16384))
  return btoa(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decode(hash){
  if(hash.length>1500000)throw Error('Design too large')
  const data=Uint8Array.from(atob(hash.replaceAll('-','+').replaceAll('_','/')),v=>v.charCodeAt(0))
  const plain=inflateSync(data,{out:new Uint8Array(2*1024*1024)})
  const d=JSON.parse(strFromU8(plain))
  return validate(mapPaths(d,p=>typeof p==='string'?known.get(p):p))
}
// Send only the active geometry. Inactive local imports can be private.
export function forSharing(d){
  const shared={...d,overrides:d.overrides.map(o=>({...o}))}
  for(const [kind,file,masks] of [['motif','custom','motifMasks'],['frame','frameArt','frameMasks'],
    ['fluteMark','fluteArt','fluteMasks']]){
    let inherited=d[kind]==='custom'
    for(const o of shared.overrides){
      if((o[kind]??d[kind])!=='custom'){delete o[file];delete o[masks]}
      else if(!o[file])inherited=true
    }
    if(!inherited){shared[file]=null;shared[masks]=[]}
  }
  return shared
}
export function sharingURL(design){
  design=forSharing(design)
  const base=location.protocol==='file:'?SITE_URL:new URL(location.pathname,location.origin).href
  return base+'#design='+encode(design)
}
export function saveFile(content,type,filename){
  const a=document.createElement('a')
  const object=URL.createObjectURL(new Blob([content],{type}))
  a.href=object;a.download=filename
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(object),60000)
}
