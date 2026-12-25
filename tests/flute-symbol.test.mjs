import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,validate,changes,rows,fluteDefaults,fluteTemplate,fluteShape,fitFluteArt} from '../src/model.js'
import {forSharing,encode,decode} from '../src/share.js'
import {make,art} from '../tools/engine.mjs'

const edit=(d,index,patch)=>({...d,...changes(d,index,patch)})
const custom={fluteMark:'custom',fluteArt:fitFluteArt([
  [[-8,-2],[-4,-2],[-4,2],[-8,2]],
  [[-7,-1],[-7,1],[-5,1],[-5,-1]],
  [[0,-2],[8,-2],[8,2],[0,2]]
]),fluteMasks:[5,1,3]}

test('Existing links and JSON retain all lettering, toe counts and chamber overrides',()=>{
  const current=edit({...initial,boreMm:null},3,{paw:false,toes:7,right:'NO #',pips:2})
  const old={...current,v:2}
  for(const k in fluteDefaults)delete old[k]
  assert.deepEqual(validate(old),current)
  assert.deepEqual(decode(encode(old)),current)
  assert.ok(rows(current).every(a=>fluteShape(a,art)===null))
  assert.equal(fluteTemplate(initial,art).length,6)
})

test('Symbols fit in the lettering gap at every angle, before chamber masks are applied',()=>{
  for(const fluteTurn of [-180,-90,-37,0,45,91,180]){
    for(const symbol of [{fluteMark:'moon'},{fluteMark:'star'},{fluteMark:'flower'},custom]){
      const d={...initial,...symbol,fluteTurn,pips:-3}
      const shapes=rows(d).map(r=>fluteShape(r,art))
      assert.ok(shapes.flat(2).every(([x,y])=>Math.abs(x)<=3.15001&&Math.abs(y)<=2.65001))
      assert.deepEqual(rows(d).map(a=>a.pips),[1,2,3,4,5])
      if(symbol===custom){
        assert.deepEqual(shapes.map(s=>s.length),[3,1,1,0,0])
        assert.deepEqual(shapes[0][2],shapes[1][0])
        assert.deepEqual(shapes[0][0],shapes[2][0])
      }
    }
  }
})

test('Sharing includes local symbol edits and removes unused uploads, even after switching back to paw',()=>{
  const d=edit({...initial,...custom},2,{fluteMark:'star',fluteScale:65,fluteTurn:23})
  assert.deepEqual(decode(encode(forSharing(d))),d)
  const local=edit(d,-1,{fluteMark:'paw'})
  assert.equal(local.fluteArt,custom.fluteArt)
  const shared=forSharing(local)
  assert.deepEqual(shared.fluteMasks,[])
  assert.equal(shared.fluteArt,null)
  assert.deepEqual(decode(encode(shared)),shared)
  const single=edit(initial,4,custom)
  assert.deepEqual(decode(encode(forSharing(single))),single)
  const switched=edit(single,4,{fluteMark:'moon'})
  assert.equal(forSharing(switched).overrides[4].fluteArt,undefined)
  for(const bad of [{fluteMark:'bad'},{fluteMark:'custom',fluteArt:null},{fluteMasks:[1]},
    {fluteMasks:[0,1,32]},{fluteScale:200},{fluteTurn:181}]){
    assert.throws(()=>validate({...d,...bad}))
  }
})

test('A symbol change invalidates the original preview and a fully hidden SVG has no extra inlay',()=>{
  const plain={...initial,dots:false,frame:'none',motif:'none'}
  const key=d=>make(d).meshes[0].key
  const first=key(plain),moon={...plain,fluteMark:'moon'}
  assert.notEqual(key(moon),first)
  assert.equal(key(moon),key({...moon,title:'Same geometry'}))
  assert.notEqual(key(moon),key({...moon,fluteScale:80}))
  const invisible={...plain,...custom,fluteMasks:[0,0,0]}
  assert.ok(make(invisible).meshes.every(m=>m.role===0))
  assert.ok(make(plain).meshes.some(m=>m.role===3))
})
