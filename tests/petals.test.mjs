import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,validate,rows,changes,fluteShape,fluteRecess,patternPaths} from '../src/model.js'
import {encode,decode} from '../src/share.js'
import {patternArt} from '../src/patterns.js'
import {art} from '../tools/engine.mjs'

const bloom={...initial,fluteMark:'flower',fluteStage:-1,pips:-3}
const masks=d=>rows(d).map(a=>a.petals)
test('Bloom grows clockwise from twelve, with legacy flowers preserved as local edits',()=>{
  const [, ...petals]=patternArt('flower',5)
  petals.forEach((loop,i)=>{
    const x=loop.reduce((n,p)=>n+p[0],0),y=loop.reduce((n,p)=>n+p[1],0)
    const angle=(360+Math.atan2(x,y)*180/Math.PI)%360
    assert.ok(Math.abs(angle-i*72)<.01 || i===0&&360-angle<.01)
  })
  assert.deepEqual(masks(bloom),[1,3,7,15,31])
  const {petals:unused,...old}=bloom
  const saved=decode(encode({...old,v:4}))
  assert.deepEqual(masks(saved),[1,9,13,15,31])
  assert.deepEqual(masks({...saved,...changes(saved,-1,{petals:-1})}),masks(bloom))
  assert.deepEqual(masks(validate({...old,v:4,fluteStage:-2})),[31,15,13,9,1])
  for(const petals of [-2,.1,32,'3'])assert.throws(()=>validate({...bloom,petals}))
})

test('All 32 petal patterns separate the engraved and colored paths at arbitrary rotations',()=>{
  const [seed,...petals]=fluteShape({...bloom,petals:31,fluteTurn:37,fluteScale:84},art)
  for(let bits=0;bits<32;bits++){
    const d={...bloom,petals:bits,fluteTurn:37,fluteScale:84}
    const a=rows(d)[4]
    const lit=petals.filter((_,i)=>bits&1<<i)
    const inactive=petals.filter((_,i)=>!(bits&1<<i))
    assert.equal(a.pips,lit.length)
    assert.deepEqual(fluteShape(a,art),[seed,...lit])
    assert.deepEqual(fluteRecess(a,art),inactive)
    assert.deepEqual(fluteRecess({...a,fluteEtch:false},art),[])
  }
})

test('A manual Bloom becomes editable SVG paths with the same per-chamber layout',()=>{
  const d={...bloom,overrides:[0,17,3,30,5].map(petals=>({petals}))}
  const {loops,masks}=patternPaths(d,art)
  const asSVG={...d,fluteMark:'custom',fluteArt:loops,fluteMasks:masks}
  const ink=a=>fluteShape(a,art).map(loop=>JSON.stringify(loop)).sort()
  assert.deepEqual(rows(decode(encode(asSVG))).map(ink),rows(d).map(ink))
})
