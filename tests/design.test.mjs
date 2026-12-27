import {test} from 'node:test'
import assert from 'node:assert/strict'
import {library,filamentOf} from '../src/filaments.js'
import {initial,layers,choices,ranges,validate,edit,chamber,chambers,removeColor,place,template,editable,fitImport,checkDrawing,useEmoji,spellOut} from '../src/model.js'
import {symbols,litMask,symbolShapes,countBits} from '../src/symbols.js'
import {families,versions,familyOf} from '../src/versions.js'
import {caption,cleanText,smallEmoji,missingEmoji} from '../src/lettering.js'
import {drawEmoji,emojiIn,emojiName,searchEmoji} from '../src/emoji.js'
import {area} from '../src/drawing.js'
import {encode,decode,shownOnly} from '../src/share.js'

const triangle=[[[0,0],[2,0],[0,2]]]
const custom=(name,masks=[])=>({[name]:'custom',[name+'Art']:[...triangle,[[-2,-2],[-1,-2],[-2,-1]]],[name+'Masks']:masks})
const size=loops=>[0,1].map(axis=>Math.max(...loops.flat().map(p=>Math.abs(p[axis]))))

useEmoji(drawEmoji)
test('the starting design is the cylinder that was printed and fired',()=>{
  assert.deepEqual(validate(initial),initial)
  assert.equal(initial.lengthMm,73.5)
  assert.equal(initial.boreMm,13)
  assert.deepEqual(initial.colors,['#000000','#c52c18'])
  assert.deepEqual(chambers(initial).map(a=>a.dots),[1,2,3,4,5])
})
test('editing one chamber leaves the rest alone, and editing all clears it',()=>{
  const one=edit(initial,2,{motif:'owl',left:'NO #'})
  assert.deepEqual(chambers(one).map(a=>a.motif),['bear','bear','owl','bear','bear'])
  assert.equal(chamber(one,2).left,'NO 3')
  assert.deepEqual(edit(one,2,{motif:'bear'}).overrides[2],{left:'NO #'})
  const all=edit(one,-1,{motif:'moth'})
  assert.ok(chambers(all).every(a=>a.motif==='moth'))
  assert.deepEqual(all.overrides[2],{left:'NO #'})
})
test('symbols count up, count down and take any mix of parts',()=>{
  for(const name of Object.keys(symbols)){
    const up=[0,1,2,3,4].map(i=>litMask(name,-1,i)),down=[0,1,2,3,4].map(i=>litMask(name,-2,i))
    assert.deepEqual(up.map(countBits),[1,2,3,4,5])
    assert.deepEqual(down,[...up].reverse())
    for(let mask=0;mask<32;mask++){
      const {on,off}=symbolShapes(name,mask)
      assert.ok([...on,...off].flat().every(([x,y])=>Math.hypot(x,y)<3.2))
      if(symbols[name].parts)assert.equal(on.length+off.length,5+symbols[name].base.length)
    }
  }
})
test('automatic dots follow the lit parts, or the chamber number without them',()=>{
  assert.equal(chamber(edit(initial,0,{lit:0b10110}),0).dots,3)
  assert.equal(chamber(edit(initial,-1,{symbol:'none'}),3).dots,4)
  assert.equal(chamber(edit(initial,-1,{dots:0}),3).dots,0)
})
test('drawings stay in their space at any setting',()=>{
  for(const [name,w,h] of [['motif',27.8,11.65],['frame',27.85,11.811],['symbol',3.15,2.65]])for(const kind of [...Object.keys(choices[name]),...name==='motif'?Object.keys(versions):[],'custom'])
    for(const Turn of [0,-90,35])for(const more of name==='symbol'?[{}]:[{},{Shift:19},{Pair:true}]){
      const patch=Object.fromEntries(Object.entries({'':kind,Scale:ranges[name+'Scale'][1],Turn,Flip:true,...more}).map(([k,v])=>[name+k,v]))
      const d=validate(edit({...initial,...custom(name)},-1,patch)),{on,limit}=place(chamber(d,4),name),[x,y]=size(on)
      assert.ok(x<=w+.001&&y<=h+.001,[name,kind,x,y].join(' '))
      assert.ok(limit<=1)
    }
})
test('hiding a path on one chamber does not move the others',()=>{
  const d=validate(edit(initial,-1,custom('motif',[31,0b10111])))
  const [full,part]=[0,3].map(i=>place(chamber(d,i),'motif').on)
  assert.equal(full.length,2)
  assert.deepEqual(part,full.slice(0,1))
})
test('every chamber can have its own version of a motif, all at one scale',()=>{
  assert.equal(Object.keys(versions).length,28)
  assert.deepEqual([familyOf('moon-3'),familyOf('moon'),familyOf('custom')],['moon','moon','custom'])
  for(const [family,{names,order,drawings}] of Object.entries(families)){
    assert.deepEqual([names.length,new Set(order).size,new Set(drawings.map(d=>JSON.stringify(d))).size],Array(3).fill(drawings.length))
    for(const size of [20,67,160])for(const picked of [order.slice(0,5),order.slice(-5)]){
      const d=validate(picked.reduce((d,n,i)=>edit(d,i,{motif:family+'-'+n}),edit(initial,-1,{motif:family,motifScale:size})))
      assert.deepEqual(decode(encode(d)),d)
      const drawn=chambers(d).map(a=>place(a,'motif'))
      assert.equal(new Set(drawn.map(p=>p.limit)).size,1)
      // Edited together, each chamber still shows the same drawing.
      const {loops,masks}=editable(d,'motif'),custom=validate(edit(d,-1,{motif:'custom',motifArt:loops,motifMasks:masks}))
      const sorted=on=>on.map(l=>JSON.stringify(l)).sort()
      chambers(custom).forEach((a,i)=>assert.deepEqual(sorted(place(a,'motif').on),sorted(drawn[i].on)))
      assert.ok(encode(custom).length<1200)
    }
  }
  assert.throws(()=>validate({...initial,motif:'moon-9'}))
  assert.throws(()=>validate({...initial,frame:'moon-1'}))
})
test('editing a counting symbol keeps which chamber has which part',()=>{
  const {loops,masks}=editable(edit(initial,4,{lit:0b00011}),'symbol')
  // The seed and four petals. The fifth petal is off everywhere.
  assert.deepEqual(loops,template(initial,'symbol').slice(0,5))
  assert.deepEqual(masks,[31,31,0b11110,0b01100,0b01000])
})
test('imports are fitted to their space',()=>{
  for(const [name,w,h] of [['motif',9,9],['frame',27.85,11.811],['symbol',3.15,2.65]]){
    const [x,y]=size(fitImport([[[-9,-3],[9,-3],[0,3]]],name))
    assert.ok(Math.abs(x-w)<.001||Math.abs(y-h)<.001)
    assert.ok(x<=w+.001&&y<=h+.001)
  }
})
test('lettering fits the flute in every direction and warns about thin strokes',()=>{
  for(const textTurn of [0,-90,90,180,-30])for(const [l,r] of [['MIND','CANNON'],['WWWWWWWW','WWWWWWWW'],['Mind','gypjqQ/#'],['','A'],['','']]){
    const {left,right,center}=caption(l,r,150,textTurn),points=[...left,...right].flat()
    assert.ok(points.every(([x,y])=>x>-14.5&&x<28.85&&Math.abs(y)<4.001),[textTurn,l])
    assert.ok(left.flat().every(([x])=>x<center-3.9)&&right.flat().every(([x])=>x>center+3.9))
  }
  assert.equal(caption('MIND','CANNON',100,-90).thin,false)
  assert.equal(caption('WWWWWWWW','WWWWWWWW',50,-90).thin,true)
  assert.equal(cleanText('É♥“x” 1234567'),'E♥x 1234')
  assert.equal(cleanText('Mind'),'Mind')
  assert.equal(cleanText('abcdefgh')+cleanText('ijklmnop')+cleanText('qrstuvwx')+cleanText('yz'),'abcdefghijklmnopqrstuvwxyz')
})
test('any emoji can be a motif',()=>{
  const all=searchEmoji('face',9999).concat('💀','👩‍🚀','🏴‍☠','⚔','🇺🇸','1⃣')
  assert.ok(all.length>100)
  for(const e of all){
    const loops=checkDrawing(drawEmoji(e)),[x,y]=size(loops)
    assert.ok(loops.reduce((s,l)=>s+area(l),0)>5&&Math.abs(Math.max(x,y)-9)<.1,e)
  }
  assert.deepEqual([emojiIn('ok 👍🏽!'),emojiIn('❤️'),emojiIn('cat 5'),emojiName('💀')],['👍','❤',null,'skull'])
  assert.equal(searchEmoji('cat',3).length,3)
  assert.deepEqual(searchEmoji('c',3),[])
  const d=validate(edit(edit(initial,-1,{motif:'🐙'}),2,{motif:'⚔'}))
  assert.deepEqual(decode(encode(d)),d)
  assert.throws(()=>validate({...initial,frame:'🐙'}))
  assert.throws(()=>validate({...initial,motif:'octopus'}))
  // The 3D engine gets the same shapes as plain drawings.
  const spelled=validate(spellOut(edit(d,4,custom('motif'))))
  assert.ok(chambers(spelled).every(a=>a.motif==='custom'))
  for(const i of [0,2])assert.deepEqual(place(chamber(spelled,i),'motif').on,place(chamber(d,i),'motif').on)
  assert.deepEqual(spellOut(initial).motif,'bear')
})
test('bold emoji fit in with the letters',()=>{
  assert.equal(smallEmoji.length,32)
  assert.equal(cleanText('💀Hi ❤️☠️🦖'),'💀Hi ♥💀')
  assert.equal(cleanText('💀'.repeat(9)),'💀'.repeat(8))
  assert.deepEqual([missingEmoji('💀Hi❤️'),missingEmoji('Hi 🦖')],[undefined,'🦖'])
  for(const e of smallEmoji){
    assert.equal(cleanText(e),e)
    assert.ok(emojiName(e))
    for(const turn of [0,-90,35])assert.ok(caption('A'+e,e+e,150,turn).right.flat().every(([x,y])=>x<28.85&&Math.abs(y)<4.001))
  }
  validate({...initial,left:'💀Mind🔥',right:'👻'.repeat(8)})
})
test('removing a filament moves its parts to one that is left',()=>{
  const d=edit({...initial,colors:['#000000','#111111','#222222'],frameInk:2,leftInk:-1},1,{motifInk:2})
  const last=removeColor(d,2),middle=removeColor(d,1)
  assert.deepEqual([last.frameInk,chamber(last,1).motifInk,last.leftInk],[1,1,-1])
  assert.deepEqual([middle.colors,middle.frameInk,middle.motifInk],[['#000000','#222222'],1,1])
  validate(last);validate(middle)
  assert.equal(validate(removeColor(middle,1)).motifInk,0)
  // Nothing is left behind that still marks the chamber as different.
  assert.deepEqual(removeColor(edit(initial,0,{motifInk:0}),1).overrides[0],{})
})
test('links carry the whole design and skip drawings nobody sees',()=>{
  const d=validate({...edit({...initial,...custom('motif'),motif:'owl',boreMm:12.85},2,custom('symbol')),title:'Näme & more'})
  assert.deepEqual(decode(encode(d)),d)
  const shared=decode(encode(shownOnly(d)))
  assert.equal(shared.motifArt,null)
  assert.deepEqual(shared.overrides[2],d.overrides[2])
  // Built-in paths travel by name, so an edited copy still makes a short link.
  assert.ok(encode({...initial,frame:'custom',frameArt:template(initial,'frame')}).length<700)
})
test('bad designs are turned away',()=>{
  assert.throws(()=>validate({...initial,v:9}),/older version/)
  for(let mm=12.8;mm<13.21;mm+=.05)validate({...initial,boreMm:Math.round(mm*20)/20})
  const bad=[null,{},{v:10},{...initial,lengthMm:70},{...initial,boreMm:12},{...initial,boreMm:13.01},{...initial,boreMm:'13'},{...initial,colors:[]},{...initial,colors:['red']},
    {...initial,motif:'constructor'},{...initial,motif:'custom'},{...initial,symbol:['paw']},{...initial,motifInk:2},{...initial,leftInk:-2},{...initial,left:'too long to fit'},{...initial,left:'é'},
    {...initial,lit:32},{...initial,dots:6},{...initial,overrides:[]},{...initial,overrides:[{title:'x'},{},{},{},{}]},{...initial,overrides:[{motifInk:3},{},{},{},{}]},
    {...initial,motifArt:[[[0,0],[1,1]]]},{...initial,motifArt:[[[0,0],[99,0],[0,9]]]},{...initial,...custom('frame',[1])},{...initial,motifShift:.5}]
  for(const d of bad)assert.throws(()=>validate(d),/not a Cylinder Studio design|too complex/,JSON.stringify(d)?.slice(0,90))
  assert.ok(layers.length===3)
})
test('every filament on hand has its own valid color',()=>{
  const colors=Object.values(library).flat().map(([,,color])=>color)
  assert.equal(new Set(colors).size,colors.length)
  assert.equal(Object.keys(filamentOf).length,30)
  validate({...initial,colors:colors.slice(0,4)})
  assert.ok(colors.every(c=>/^#[\da-f]{6}$/.test(c)))
})
