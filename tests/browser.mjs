import {chromium} from 'playwright-core'
import {existsSync,readdirSync} from 'node:fs'
import {homedir} from 'node:os'
// Any installed Chromium will do. Set CHROME_PATH to choose one.
const caches=[homedir()+'/Library/Caches/ms-playwright',homedir()+'/.cache/ms-playwright'].filter(existsSync)
const downloaded=caches.flatMap(dir=>readdirSync(dir).filter(n=>n.startsWith('chromium')).flatMap(n=>
  readdirSync(dir+'/'+n).flatMap(sub=>['chrome-headless-shell','chrome'].map(bin=>[dir,n,sub,bin].join('/')))))
const executablePath=[process.env.CHROME_PATH,chromium.executablePath(),'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium',...downloaded].find(path=>path&&existsSync(path))
export const skip=!executablePath&&'No Chromium found. Set CHROME_PATH to run the browser tests.'
export const launch=()=>chromium.launch({executablePath,args:['--enable-unsafe-swiftshader']})
