// Static, single-document build. The worker, CAD kernel, fonts, artwork and
// mesh inputs all stay local, including when launched from a file URL.
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {deflateRawSync} from 'node:zlib'
const text=path=>readFileSync(path,'utf8')
const b64=path=>readFileSync(path).toString('base64')
const pack=path=>deflateRawSync(readFileSync(path),{level:9}).toString('base64')
const files=Object.fromEntries(['core','pips','paws','words'].map(k=>[k,pack('src/assets/'+k+'.bin')]))
files.wasm=pack('node_modules/manifold-3d/manifold.wasm')
const modules={assets:files}
const plugin={name:'inline',setup(b){
  b.onResolve({filter:/^bundled:/},a=>({path:a.path.slice(8),namespace:'inline'}))
  b.onLoad({filter:/.*/,namespace:'inline'},a=>({contents:'export default '+JSON.stringify(modules[a.path])}))
}}
async function compile(file){
  const result=await build({entryPoints:['src/'+file+'.js'],bundle:true,format:'iife',platform:'browser',
    target:'es2022',write:false,plugins:[plugin],minify:true,legalComments:'none',external:['node:module'],
    define:{SITE_URL:JSON.stringify('https://mind-cannon-studio.meshedhen2.chatgpt.site/'),'import.meta.url':'self.location.href'}})
  return result.outputFiles[0].text
}
modules.worker=await compile('worker')
const js=await compile('main')
let css=text('src/style.css')+'\n'+text('src/pathEditor.css')
for(const [name,dir] of [['dm','dm-sans'],['space','space-grotesk']]){
  const file='node_modules/@fontsource-variable/'+dir+'/files/'+dir+'-latin-wght-normal.woff2'
  css=css.replace(name+'.woff2','data:font/woff2;base64,'+b64(file))
}
const deps=['three','lucide','manifold-3d','fflate','@fontsource-variable/dm-sans','@fontsource-variable/space-grotesk']
const notices=deps.map(n=>n+'\n'+text('node_modules/'+n+'/LICENSE')).join('\n\n')
const html=text('src/index.html').replace('/*CSS*/',()=>css).replace('/*APP*/',()=>js.replace(/<\/script/gi,'<\\/script'))
  .replace('</body>',()=>'<script type="text/plain" id="third-party-licenses">'+notices+'</script>\n</body>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
console.log('Offline HTML · '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
