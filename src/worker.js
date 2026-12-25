import init from 'manifold-3d'
import {inflateSync} from 'fflate'
import {createEngine} from './geometry.js'
import {write3MF,printHours} from './threeMF.js'
import {core,wasm} from 'bundled:assets'

const unpack=text=>inflateSync(Uint8Array.from(atob(text),c=>c.charCodeAt(0)))
const engine=init({locateFile:()=>'manifold.wasm',wasmBinary:unpack(wasm)}).then(mod=>{
  mod.setup()
  return createEngine(mod,unpack(core).buffer)
})
self.onmessage=async({data:{design,save}})=>{
  try{
    const {parts}=(await engine)(design)
    self.postMessage(save?{file:write3MF(parts,design),title:design.title}:{parts,lengthMm:design.lengthMm,hours:printHours(parts,design.lengthMm)})
  }catch(e){
    self.postMessage({error:e.message||'Could not build this design.'})
  }
}
