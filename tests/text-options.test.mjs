import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,validate,changes,rows} from '../src/model.js'
import {encode,decode,forSharing} from '../src/share.js'

const edit=(d,i,patch)=>({...d,...changes(d,i,patch)})

test('Version 6 files and shared links keep colored text, artwork and overrides at original size and angle',()=>{
  const current=edit({...initial,boreMm:null,turn:90,fluteTurn:-32,leftInk:1,fluteMark:'star',fluteStage:-1},
    2,{left:'NO #',rightInk:2,sparks:27})
  const {textScale,textTurn,textMode,...legacy}=current
  legacy.v=6
  assert.deepEqual([textScale,textTurn,textMode],[100,0,'letters'])
  assert.deepEqual(validate(legacy),current)
  assert.deepEqual(decode(encode(legacy)),current)
})

test('Lettering size, turn and mode share independently across chambers and leave motif rotation alone',()=>{
  const base={...initial,textScale:75,textTurn:90,turn:-90,fluteTurn:120,step:30,left:'NO #'}
  const one=edit(base,1,{textScale:125,textMode:'words',textTurn:-90,rightInk:2})
  const two=edit(one,3,{textTurn:0})
  const d=decode(encode(forSharing(two)))
  assert.deepEqual(d,two)
  assert.deepEqual(rows(d).map(a=>a.textTurn),[90,-90,90,0,90])
  assert.deepEqual(rows(d).map(a=>a.textMode),['letters','words','letters','letters','letters'])
  assert.deepEqual(rows(d).map(a=>a.turn),[-90,-60,-30,0,30])
  assert.deepEqual(rows(d).map(a=>a.left),['NO 1','NO 2','NO 3','NO 4','NO 5'])
  const all=edit(d,-1,{textTurn:45})
  assert.ok(rows(all).every(a=>a.textTurn===45&&a.fluteTurn===120))
  assert.deepEqual(rows(all).map(a=>a.textScale),[75,125,75,75,75])
  assert.deepEqual(all.overrides[1],{textScale:125,textMode:'words',rightInk:2})
  assert.deepEqual(all.overrides[3],{})
})

test('Global and per-chamber lettering options require integer percentages and degrees and a known mode',()=>{
  const edges=edit({...initial,textScale:50,textTurn:-180},4,{textScale:150,textTurn:180,textMode:'words'})
  assert.deepEqual(validate(edges),edges)
  for(const [key,invalid] of Object.entries({
    textScale:[49,151,99.5,'100',null],textTurn:[-181,181,45.5,'90',null],textMode:['word','',1,null]
  })){
    for(const value of invalid){
      assert.throws(()=>validate({...initial,[key]:value}),/Invalid design/)
      assert.throws(()=>validate(edit(initial,2,{[key]:value})),/Invalid design/)
    }
  }
})
