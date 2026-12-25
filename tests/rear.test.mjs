import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import init from 'manifold-3d'
import {rearMarks} from '../src/rear.js'
import {applyTrim} from '../src/model.js'

const mod=await init()
mod.setup()
function load(key,trim=0){
  const file=new URL('../src/assets/'+key+'.bin',import.meta.url)
  const b=Uint8Array.from(readFileSync(file)).buffer,[v,f]=new Uint32Array(b,0,2)
  const xyz=new Float32Array(b,8,3*v)
  if(trim)applyTrim(xyz,trim)
  return new mod.Manifold(new mod.Mesh({numProp:3,vertProperties:xyz,triVerts:new Uint32Array(b,8+12*v,3*f)}))
}
const dots=load('pips')
const marks=rearMarks(mod,dots)
after(()=>dots.delete())

test('The default reuses the printed rear mesh, zero hides it, and invalid counts fail',()=>{
  const unused=()=>assert.fail('Unexpected temporary')
  assert.equal(marks([1,2,3,4,5],unused),dots)
  assert.equal(marks([0,0,0,0,0],unused),null)
  for(const n of [[],[1,2,3,4,6],[0,0,0,0,-1],[1,0,3.2,4,0],['1',2,3,4,5],null])
    assert.throws(()=>marks(n,unused),/rear dots/)
})

test('Pip layouts follow the 72° chamber order, including mixed, repeated and blank sectors',t=>{
  const temps=[],keep=m=>{temps.push(m);return m}
  t.after(()=>temps.reverse().forEach(m=>m.delete()))
  const bodies=[-10,0,10].map(trim=>keep(load('core',trim)))
  const counts=[[5,0,3,1,2],[0,4,0,0,0],[2,1,4,3,5]]
  for(let n=1;n<=5;n++)counts.push(Array(5).fill(n))
  for(const pattern of counts){
    const result=marks(pattern,keep)
    const total=pattern.reduce((a,b)=>a+b,0)
    assert.equal(result.status(),'NoError')
    assert.ok(Math.abs(result.volume()-total*dots.volume()/15)<1e-5)
    assert.ok(Math.abs(result.boundingBox().max[2]-.52)<1e-6)
    assert.equal(result.boundingBox().min[2],0)
    const actual=Array(5).fill(0)
    for(const pip of result.decompose().map(keep)){
      const {min,max}=pip.boundingBox()
      const x=(min[0]+max[0])/2,y=(min[1]+max[1])/2
      const sector=Math.round(Math.atan2(y,x)/(2*Math.PI/5))
      actual[(sector+5)%5]++
      // The original seats have outer radius <10 mm. Leave at least
      // 0.5 mm of solid material between each seat and its closest dot.
      const a=sector*2*Math.PI/5
      assert.ok(Math.hypot(x-18*Math.cos(a),y-18*Math.sin(a))-.65>10.5)
    }
    assert.deepEqual(actual,pattern)
    for(const body of bodies)assert.ok(keep(result.subtract(body)).isEmpty())
  }
})
