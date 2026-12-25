import test from 'node:test'
import assert from 'node:assert/strict'
import {make,mod,art} from '../tools/engine.mjs'
import {initial,validate,rows} from '../src/model.js'
import {fluteSolids} from '../src/flute.js'
import {patternArt} from '../src/patterns.js'

const plain={...initial,frame:'none',motif:'none',dots:false,
  colors:['#111111','#aa3333','#4444cc','#ffdd33']}

test('Older inscriptions stay engraved and invalid word colors are rejected',()=>{
  const {leftInk,rightInk,sparks,...old}=initial
  const legacy={...old,v:5,overrides:[{left:'SUN',right:'MOON'},{},{},{},{}]}
  assert.ok(rows(validate(legacy)).every(a=>a.leftInk===-1&&a.rightInk===-1))
  for(const key of ['leftInk','rightInk'])for(const slot of [-2,4,1.5,'2',null]){
    assert.throws(()=>validate({...initial,[key]:slot}))
    assert.throws(()=>validate({...initial,overrides:[{[key]:slot},{},{},{},{}]}))
  }
})

test('Lettering can mix engraving and inlays without moving either word or the symbol',()=>{
  const owned=[],keep=o=>(owned.push(o),o),cache=new Map()
  const row={left:'MIND',right:'CANNON',paw:true,mark:patternArt('star',5)}
  const render=patch=>fluteSolids(mod,keep,art,{...row,...patch},cache)
  const pieces=s=>s.decompose().map(keep).length
  try{
    const engraved=render({}), a=render({leftInk:0}), b=render({rightInk:1})
    const both=render({leftInk:2,rightInk:3})
    assert.equal(pieces(engraved.cuts),10)
    assert.equal(pieces(a.cuts),6)
    assert.equal(pieces(b.cuts),4)
    assert.equal(both.cuts,null)
    assert.deepEqual(both.inlays.map(([slot,s])=>[slot,pieces(s)]),[[2,4],[3,6]])
    assert.equal(a.inlays[0][1],both.inlays[0][1])
    assert.equal(b.inlays[0][1],both.inlays[1][1])
    assert.equal(both.ink,engraved.ink)
    for(const [,s] of both.inlays){
      assert.equal(s.status(),'NoError')
      assert.ok(keep(s.intersect(both.ink)).isEmpty())
    }
    const off=render({leftInk:1,mark:[],recess:row.mark})
    assert.equal(off.ink,null)
    assert.equal(pieces(off.cuts),6+5)
    assert.equal(off.inlays[0][1],a.inlays[0][1])
  }finally{
    for(const obj of owned.reverse())obj.delete()
  }
})

test('Preview updates with each swatch, ignores blank captions, and works without a symbol',()=>{
  const original=make(plain).meshes
  const left=make({...plain,leftInk:1}).meshes
  const other=make({...plain,leftInk:2}).meshes
  assert.notEqual(original[0].key,left[0].key)
  assert.notEqual(left[0].key,other[0].key)
  assert.equal(left.filter(m=>m.role===1).length,5)
  assert.equal(other.filter(m=>m.role===2).length,5)
  const d={...plain,paw:false,leftInk:1,rightInk:2,right:'   '}
  assert.deepEqual(make(d).meshes.map(m=>m.role),[0,1,1,1,1,1])
  assert.deepEqual(make({...d,lettering:false}).meshes.map(m=>m.role),[0])
})

test('Export separates the two words and spark pattern into non-overlapping filament volumes',()=>{
  const d={...plain,leftInk:1,rightInk:2,fluteMark:'star',fluteStage:-1,
    overrides:[{leftInk:2,rightInk:-1},{leftInk:0,rightInk:3},{lettering:false},{left:' '},{}]}
  const {parts}=make(d,true)
  assert.deepEqual(parts.map(p=>p.color),d.colors)
  const owned=[],keep=o=>(owned.push(o),o)
  try{
    const solids=parts.map(p=>keep(new mod.Manifold(new mod.Mesh({
      numProp:3,vertProperties:p.vertices,triVerts:p.indices
    }))))
    // The body includes raised lettering in its own color. The other slots
    // have one MIND, one MIND plus two CANNONs, and 15 sparks plus a CANNON.
    assert.deepEqual(solids.map(s=>s.decompose().map(keep).length),[1,4,16,21])
    for(const [i,s] of solids.entries()){
      assert.equal(s.status(),'NoError')
      for(const other of solids.slice(0,i))
        assert.ok(Math.abs(keep(s.intersect(other)).volume())<.0001)
    }
  }finally{
    for(const obj of owned.reverse())obj.delete()
  }
})
