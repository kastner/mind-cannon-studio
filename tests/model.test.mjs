import test from 'node:test'
import assert from 'node:assert/strict'
import {make,mod,art} from '../tools/engine.mjs'
import {initial,palette,keys,validate,transform,applyTrim} from '../src/model.js'
import {readFileSync} from 'node:fs'
import {encode,decode} from '../src/share.js'

test('A design link restores coordinates, colors, and independent chamber choices',()=>{
  for(const item of [initial,{...initial,custom:art.bear,motif:'custom',panels:21,turn:123,title:'My art 🌙'}])
    assert.deepEqual(decode(encode(item)),item)
  for(const override of [{colors:[]},{trim:11},{motif:'__proto__'},{panels:32},{scale:0},{turn:360},{custom:[[[1,0],[0,'x'],[2,3]]]}])
    assert.throws(()=>validate({...initial,...override}))
})

test('Artwork remains inside both protected axial lands and between flutes',()=>{
  for(const motif of keys) for(const pair of [true,false]) for(let turn=-180;turn<=180;turn+=15){
    const {loops}=transform({...initial,offset:19,turn,pair,scale:145,motif},art)
    for(const ring of loops) for(const [x,y] of ring){
      assert.ok(Math.abs(x)<27.801 && Math.abs(y)<11.651)
    }
  }
})

test('Only bore vertices move at the two trim limits',()=>{
  const buf=Uint8Array.from(readFileSync('src/assets/core.bin')).buffer
  const a=new Float32Array(buf,8,new Uint32Array(buf)[0]*3)
  for(const trim of [-10,10]){
    const b=a.slice()
    applyTrim(b,trim)
    const counts=[0,0,0,0,0]
    for(let j=0;j<a.length;j+=3){
      assert.equal(a[j+2],b[j+2])
      if(a[j]===b[j]&&a[j+1]===b[j+1]) continue
      const i=(5+Math.round(Math.atan2(a[j+1],a[j])*5/(2*Math.PI)))%5
      counts[i]++
      const x=18*Math.cos(i*2*Math.PI/5),y=18*Math.sin(i*2*Math.PI/5)
      const r=v=>Math.hypot(v[j]-x,v[j+1]-y)
      assert.ok(r(a)<7.3 && r(a)>6.2)
      assert.ok(Math.abs(r(b)-r(a)-trim/200)<.00001)
    }
    assert.ok(counts.every(c=>c>=720&&c<=730))
  }
})

test('All built-ins export, overlapping art is trimmed, equal colors merge',()=>{
  for(const [i,motif] of keys.entries()){
    const d={...initial,motif}
    if(i){
      Object.assign(d,{pair:i%2===1,turn:i*21,panels:i+8,scale:80+i*5,boreMm:null,trim:i%2?10:-10,
        flip:i%2===1,offset:-9,frame:['moonvine','vines','none'][i%3]})
      if(i===1)d.colors=palette[4].slice(1)
      if(i===3)d.colors=Array(4).fill('#363638')
      if(i===5)d.colors[3]='#FFEBDD'
      if(i===6){d.paw=d.lettering=false;d.dots=false}
    }
    const {parts,volume}=make(d,true)
    assert.ok(i?volume>108000&&volume<112000:volume>113000&&volume<116000)
    assert.equal(parts.length,new Set(d.colors.filter((_,k)=>k===2?d.frame!=='none':k!==3||d.paw||d.dots)).size)
    for(const {vertices,indices} of parts){
      const m=new mod.Manifold(new mod.Mesh({numProp:3,vertProperties:vertices,triVerts:indices}))
      assert.equal(m.status(),'NoError')
      assert.ok(m.volume()>0)
      m.delete()
    }
  }
})

test('All 15 rear dots and 20 paw parts survive separation',()=>{
  const {parts}=make(initial,true)
  const p=parts.find(p=>p.name.includes('marks'))
  const m=new mod.Manifold(new mod.Mesh({numProp:3,vertProperties:p.vertices,triVerts:p.indices}))
  const dots=m.slice(.1), above=m.slice(.6)
  assert.equal(dots.toPolygons().length,15)
  assert.equal(above.toPolygons().length,0)
  dots.delete();above.delete();m.delete()
})
