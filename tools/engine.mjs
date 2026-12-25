// The geometry engine for Node, used by the tests.
import init from 'manifold-3d'
import {readFileSync} from 'node:fs'
import {createEngine} from '../src/geometry.js'
export const mod=await init()
mod.setup()
export const build=createEngine(mod,Uint8Array.from(readFileSync(new URL('../src/assets/core.bin',import.meta.url))).buffer)
