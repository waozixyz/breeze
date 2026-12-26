// Run from the checkout root with Playwright and Chromium installed.
const { chromium } = require('playwright')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { mkdirSync } = require('node:fs')
const { pathToFileURL } = require('node:url')

async function render() {
  mkdirSync('build/videos/shorts', {recursive:true})
  const browser = await chromium.launch({executablePath:'/usr/bin/chromium',
    args:['--allow-file-access-from-files','--enable-unsafe-swiftshader']})
  try {
    const page = await browser.newPage({viewport:{width:1080,height:1920}})
    page.on('pageerror',console.error)
    for (const film of ['bloom','sun','week']) {
      await page.goto(`${pathToFileURL(__dirname+'/index.html')}?${film}#shorts`)
      await page.waitForFunction(()=>typeof window.frame==='function')
      const video = spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30',
        '-i','pipe:0','-c:v','libx264','-threads','3','-preset','veryfast','-crf','12',
        '-pix_fmt','yuv420p',`build/videos/shorts/${film}.mp4`],{stdio:['pipe','inherit','inherit']})
      const done = once(video,'close')
      try {
        for (let i=0;i<420;i++) {
          await page.evaluate(t=>window.frame(t),i/30)
          const frame = await page.screenshot({type:'jpeg',quality:98})
          if (!video.stdin.write(frame)) await once(video.stdin,'drain')
        }
      } finally { video.stdin.end() }
      if ((await done)[0]) throw Error(film)
      console.log(film)
    }
  } finally { await browser.close() }
}
render()
