import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,validate,rows,chamber,changes,markCount,fluteShape,fluteRecess,patternPaths} from '../src/model.js'
import {encode,decode,forSharing} from '../src/share.js'
import {patternArt} from '../src/patterns.js'
import {art} from '../tools/engine.mjs'

const spark={...initial,fluteMark:'star',fluteStage:-1,pips:-3}
const masks=d=>rows(d).map(a=>a.sparks)

test('Existing Spark sequences, pinned stages and Classic survive v5 links',()=>{
  const {sparks,leftInk,rightInk,...legacy}=spark
  const d=decode(encode({...legacy,v:5,fluteStage:-2,overrides:[{},{fluteStage:1},{},{},{fluteStage:0}]}))
  assert.equal(d.v,initial.v)
  assert.equal(d.sparks,-1)
  assert.deepEqual(masks(d).slice(0,4),[31,1,7,3])
  for(const a of rows(d).slice(0,4)){
    assert.deepEqual(fluteShape(a,art),patternArt('star',a.fluteStage))
    assert.equal(a.pips,a.fluteStage)
  }
  const classic=chamber({...d,sparks:0},4)
  assert.deepEqual(fluteShape(classic,art),fluteShape({...initial,fluteMark:'star'},art))
  assert.deepEqual(fluteRecess(classic,art),[])
})

test('All 32 Spark selections preserve rotated positions, including a dark center or an empty pattern',()=>{
  const quadrant=loop=>[0,1].map(axis=>Math.round(loop.reduce((n,p)=>n+p[axis],0)/loop.length)||0)
  assert.deepEqual(patternArt('star',5).map(quadrant),[[0,0],[1,1],[-1,-1],[-1,1],[1,-1]])
  const d={...spark,fluteTurn:-53,fluteScale:78}
  const stars=fluteShape(chamber(d,4),art)
  assert.equal(stars.length,5)
  for(let sparks=0;sparks<32;sparks++){
    const a=chamber({...d,sparks},1)
    const lit=stars.filter((_,i)=>sparks&1<<i)
    const dark=stars.filter((_,i)=>!(sparks&1<<i))
    assert.equal(markCount(a),lit.length)
    assert.equal(a.pips,lit.length)
    assert.deepEqual(fluteShape(a,art),lit)
    assert.deepEqual(fluteRecess(a,art),dark)
    assert.deepEqual(fluteRecess({...a,fluteEtch:false},art),[])
  }
})

test('Shared and per-chamber Spark edits keep other settings and reject invalid bit masks',()=>{
  const one={...spark,...changes(spark,1,{sparks:18,fluteEtch:false,pips:4,petals:12})}
  const d=decode(encode(forSharing(one)))
  assert.deepEqual(masks(d),[1,18,7,15,31])
  assert.deepEqual(fluteShape(chamber(d,1),art),[1,4].map(i=>patternArt('star',5)[i]))
  const all={...d,...changes(d,-1,{sparks:0})}
  assert.deepEqual(masks(all),[0,0,0,0,0])
  assert.deepEqual(rows(all).map(a=>a.pips),[0,4,0,0,0])
  assert.deepEqual(all.overrides[1],{fluteEtch:false,pips:4,petals:12})
  assert.deepEqual(masks({...all,...changes(all,-1,{sparks:-1})}),[1,3,7,15,31])
  for(const sparks of [-2,.5,32,'3']){
    assert.throws(()=>validate({...spark,sparks}))
    assert.throws(()=>validate({...spark,...changes(spark,2,{sparks})}))
  }
})

test('Converting Spark to a custom SVG retains each chamber’s selected stars',()=>{
  const d={...spark,overrides:[0,18,9,16,14].map(sparks=>({sparks}))}
  const {loops,masks}=patternPaths(d,art)
  const svg={...d,fluteMark:'custom',fluteArt:loops,fluteMasks:masks}
  const paths=a=>fluteShape(a,art).map(loop=>JSON.stringify(loop)).sort()
  assert.deepEqual(rows(decode(encode(forSharing(svg)))).map(paths),rows(d).map(paths))
})
