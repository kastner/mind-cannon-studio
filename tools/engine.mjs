import init from 'manifold-3d'
import {readFileSync,existsSync} from 'node:fs'
import {createEngine} from '../src/geometry.js'
const file=key=>new URL('../src/assets/'+key,import.meta.url)
const binary=Object.fromEntries(['core','paws','pips','words'].map(k=>[k,Uint8Array.from(readFileSync(file(k+'.bin'))).buffer]))
export const art=Object.assign({},...['art.json','emblems.json'].filter(k=>existsSync(file(k))).map(k=>JSON.parse(readFileSync(file(k)))))
export const mod=await init()
mod.setup()
export const make=createEngine(mod,binary,art)
