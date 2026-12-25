import init from 'manifold-3d'
import {inflateSync} from 'fflate'
import {createEngine} from './geometry.js'
import {write3MF} from './threeMF.js'
import art from './assets/art.json'
import emblems from './assets/emblems.json'
import assets from 'bundled:assets'

function unpack(string){
  const bytes=Uint8Array.from(atob(string),s=>s.charCodeAt(0))
  return inflateSync(bytes)
}
const engine=init({locateFile:()=>"manifold.wasm",wasmBinary:unpack(assets.wasm)}).then(mod=>{
  mod.setup()
  const blobs={}
  for(const key of ['core','words','paws','pips'])blobs[key]=unpack(assets[key]).buffer
  return createEngine(mod,blobs,{...art,...emblems})
})
self.onmessage=async({data:{id,design,output}})=>{
  try{
    const make=await engine
    const progress=step=>self.postMessage({id,step})
    if(output){
      const {parts}=make(design,true,progress)
      progress('Packing 3MF')
      const data=write3MF(parts,design.title,design.lengthMm)
      self.postMessage({id,data,output},[data.buffer])
    }else{
      const {meshes}=make(design)
      self.postMessage({id,meshes,lengthMm:design.lengthMm})
    }
  }catch(err){
    self.postMessage({id,output,error:err.message||'Could not build this design.'})
  }
}
