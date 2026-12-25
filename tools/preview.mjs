import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const executablePath=[process.env.CHROME_PATH,chromium.executablePath(),'/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(x=>x&&existsSync(x))
const browser=await chromium.launch({executablePath,headless:true})
try{
const page=await browser.newPage()
page.on('pageerror',e=>console.log(e.message.slice(0,250),e.stack?.slice(0,300)))
page.on('console',msg=>console.log(msg.type(),msg.text().slice(0,450)))
await page.goto(pathToFileURL(resolve('dist/index.html')).href)
await page.waitForSelector('#export:enabled',{timeout:3800}).catch(()=>{})
for(const arg of process.argv.slice(2)){
  if(arg.startsWith('#')||arg.startsWith('[')){await page.locator(arg).first().click();continue}
  const [width,height]=arg.split('x').map(Number)
  await page.setViewportSize({width,height});await page.waitForTimeout(600)
  await page.screenshot({path:'/tmp/studio-'+arg+'.png'})
  console.log(await page.locator('#busy').isVisible(),await page.locator('#message').textContent())
}
}finally{await browser.close()}
