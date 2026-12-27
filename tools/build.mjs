// Builds dist/index.html: one page with everything inside, so it also works offline.
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {deflateRawSync} from 'node:zlib'
process.chdir(new URL('..',import.meta.url).pathname)
const SITE='https://mind-cannon-studio.meshedhen2.chatgpt.site/'
const text=path=>readFileSync(path,'utf8')
const pack=path=>deflateRawSync(readFileSync(path),{level:9}).toString('base64')
const modules={assets:'export const core='+JSON.stringify(pack('src/assets/core.bin'))+',wasm='+JSON.stringify(pack('node_modules/manifold-3d/manifold.wasm'))}
const inline={name:'inline',setup(b){
  b.onResolve({filter:/^bundled:/},a=>({path:a.path.slice(8),namespace:'inline'}))
  b.onLoad({filter:/.*/,namespace:'inline'},a=>({contents:modules[a.path]}))
}}
async function bundle(file){
  const {outputFiles}=await build({entryPoints:['src/'+file],bundle:true,format:'iife',platform:'browser',target:'es2022',
    write:false,plugins:[inline],minify:true,legalComments:'none',external:['node:module'],
    define:{SITE_URL:JSON.stringify(SITE),'import.meta.url':'self.location.href'}})
  return outputFiles[0].text
}
modules.worker='export default '+JSON.stringify(await bundle('worker.js'))
const js=(await bundle('main.js')).replace(/<\/script/gi,'<\\/script')
let css=text('src/style.css')+text('src/pathEditor.css')
for(const [name,font] of [['dm','dm-sans'],['space','space-grotesk']])css=css.replace(name+'.woff2',()=>
  'data:font/woff2;base64,'+readFileSync(`node_modules/@fontsource-variable/${font}/files/${font}-latin-wght-normal.woff2`).toString('base64'))
const licenses=['three','lucide','manifold-3d','fflate','@fontsource-variable/dm-sans','@fontsource-variable/space-grotesk']
  .map(n=>n+'\n'+text(`node_modules/${n}/LICENSE`)).concat('Noto Emoji\n'+text('src/assets/emoji-license.txt')).join('\n\n')
const html=text('src/index.html').replace('/*CSS*/',()=>css).replace('/*APP*/',()=>js).replace('/*LICENSES*/',()=>licenses)
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
console.log('dist/index.html',(html.length/1048576).toFixed(2)+' MB')
