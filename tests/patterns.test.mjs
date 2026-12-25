import test from 'node:test'
import assert from 'node:assert/strict'
import {patternArt} from '../src/patterns.js'
import {mod,art} from '../tools/engine.mjs'
import {fluteSolids} from '../src/flute.js'

import {initial,validate,rows,changes,fluteShape,fluteRecess,patternPaths} from '../src/model.js'
import {encode,decode} from '../src/share.js'

const stages=[1,2,3,4,5]
const area=path=>path.reduce((sum,[x,y],i)=>{
  const [u,v]=path[(i+1)%path.length]
  return sum+(x*v-y*u)/2
},0)

test('Bloom and Spark add exactly one independent contour per stage around a fixed center',()=>{
  for(const name of ['flower','star']){
    const full=patternArt(name,5)
    for(const stage of stages){
      const count=stage+(name==='flower'?1:0)
      assert.deepEqual(patternArt(name,stage),full.slice(0,count))
    }
  }
})

test('Moon grows from the right to full and shrinks to the left, with opposite phases reflected',()=>{
  const paths=stages.map(i=>patternArt('moon',i)[0])
  const [crescent,half,full]=paths.map(area)
  assert.ok(crescent>0&&crescent<half&&Math.abs(2*half-full)<.001)
  for(const i of [0,1]){
    assert.ok(paths[i].every(([x])=>x>=0))
    const opposite=paths[4-i]
    assert.equal(paths[i].length,opposite.length)
    paths[i].forEach(([x,y],j)=>{
      const [u,v]=opposite.at(-1-j)
      assert.ok(x+u===0&&y===v)
    })
  }
})

test('All fifteen marks fit at any rotation and remain separate through the curved inlay operation',()=>{
  const owned=[],keep=obj=>(owned.push(obj),obj)
  try{
    for(const name of ['flower','moon','star'])for(const stage of stages){
      const mark=patternArt(name,stage)
      for(const path of mark){
        assert.ok(area(path)>0)
        assert.ok(path.every(([x,y])=>Math.hypot(x,y)<=2.65))
      }
      const drawing=keep(new mod.CrossSection(mark))
      // A 0.4 mm stroke must fit in each shape and between neighbors.
      for(const d of [-.2,.2])assert.equal(keep(drawing.offset(d)).numContour(),mark.length)
      const {ink}=fluteSolids(mod,keep,art,{paw:true,mark})
      assert.equal(ink.status(),'NoError')
      assert.equal(ink.decompose().map(keep).length,mark.length)
    }
  }finally{
    for(const obj of owned.reverse())obj.delete()
  }
})

test('Classic symbols in v3 files and links stay static until a pattern is chosen',()=>{
  const old={...initial,v:3,fluteMark:'moon',pips:-3,toes:7,overrides:[{fluteMark:'flower'},{},{},{},{fluteMark:'star'}]}
  delete old.fluteStage
  delete old.fluteEtch
  const current=decode(encode(old))
  assert.equal(current.v,initial.v)
  for(const r of rows(current)){
    assert.equal(r.fluteStage,0)
    assert.equal(r.pips,3)
    assert.deepEqual(fluteRecess(r,art),[])
    assert.deepEqual(fluteShape(r,art),fluteShape({...initial,fluteMark:r.fluteMark},art))
  }
  for(const bad of [{fluteStage:6},{fluteStage:-3},{fluteStage:2.5},{fluteEtch:1}])
    assert.throws(()=>validate({...current,...bad}))
})

test('Reverse, pinned stages, independent rear dots and optional engraving survive shared designs',()=>{
  for(const fluteMark of ['flower','star','moon']){
    let d={...initial,fluteMark,fluteStage:-2,pips:-3,fluteTurn:49,fluteScale:90}
    d={...d,...changes(d,1,{fluteStage:1,fluteEtch:false})}
    d={...d,...changes(d,2,{pips:5})}
    const chambers=rows(decode(encode(d)))
    assert.deepEqual(chambers.map(c=>c.fluteStage),[5,1,3,2,1])
    assert.deepEqual(chambers.map(c=>c.pips),[5,1,5,2,1])
    assert.deepEqual(chambers.map(c=>fluteRecess(c,art).length),fluteMark==='moon'?[1,0,0,1,1]:[0,0,2,3,4])
    const {loops,masks}=patternPaths(d,art)
    const edited={...d,fluteMark:'custom',fluteArt:loops,fluteMasks:masks}
    assert.deepEqual(rows(edited).map(c=>fluteShape(c,art)),chambers.map(c=>fluteShape(c,art)))
  }
})
