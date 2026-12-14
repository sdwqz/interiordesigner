import assert from 'node:assert/strict'
import {mkdir,readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'

const server=await createServer({server:{host:'127.0.0.1',port:0,open:false}})
let browser
try {
  await mkdir('.qa',{recursive:true})
  await server.listen()
  browser=await chromium.launch({
    channel:process.env.BROWSER_CHANNEL || 'msedge',
    headless:true,args:['--enable-unsafe-swiftshader']
  })
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(10000)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const snap=async name=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    await page.screenshot({path:'.qa/'+name+'.png'})
  }
  const drag=async(x,y,x2,y2)=>{
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x2,y2,{steps:9})
    await page.mouse.up()
  }
  const cost=async()=>Number((await page.locator('.estimate strong').innerText()).replace(/\D/g,''))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('.thumb img')
  await page.evaluate(()=>document.fonts.ready)
  await snap('desktop')
  const base=await cost()
  // Move the coffee table in the initial orthographic view.
  await drag(896,547,958,643)
  assert.equal(await page.locator('.selection b').innerText(),'Столик Овал')
  await click('Повернуть вправо')
  await click('Дублировать')
  assert.equal(await cost(),base+12400)
  await click('Удалить')
  await drag(114,353,676,616)
  assert.equal(await cost(),base+58900)
  // MouseSensor suppresses the click following a drop for 50 ms.
  await page.waitForTimeout(70)
  await click('Отменить (Ctrl+Z)')
  assert.equal(await cost(),base)
  await click('Смета проекта')
  await click('Очистить комнату')
  assert.equal(await cost(),0)
  await page.keyboard.press('Control+z')
  assert.equal(await cost(),base)
  await click('Стены')
  await click('Шалфей')
  await click('Свет')
  await page.locator('.presets button').last().click()
  await click('Сохранить проект')
  await page.reload()
  await page.waitForSelector('.thumb img')
  assert.equal(await page.locator('output').innerText(),'23:00')
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('forma.v1')))
  assert.equal(saved.wall,'#c0cdb0')
  assert.ok(saved.items.find(it=>it.kind==='table').z>.1)
  await snap('night')
  const dl=page.waitForEvent('download')
  await click('Экспорт PNG')
  const file=await dl
  const png=await readFile(await file.path())
  assert.equal(png.toString('ascii',1,4),'PNG')
  assert.equal(png.readUInt32BE(16),2400)
  assert.equal(png.readUInt32BE(20),1900)
  await click('План')
  await snap('plan')
  await page.evaluate(()=>localStorage.removeItem('forma.v1'))
  await page.setViewportSize({width:390,height:844})
  await page.reload()
  await page.waitForSelector('.thumb img',{state:'attached'})
  await snap('mobile')
  await click('Каталог и настройки')
  await snap('drawer')
  await click('Стены')
  await snap('colors')
  await click('Мебель')
  await page.locator('.search input').fill('нетсовпадений')
  await click('Сбросить фильтры')
  await page.locator('.tile').first().click()
  assert.equal(await cost(),base+58900)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Tab')
  assert.ok(await page.locator('button:focus-visible').count())
  await snap('selected')
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('Storage disabled')}})
  await click('Сохранить проект')
  await page.getByText('Не удалось сохранить',{exact:false}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Editor scenarios passed')
} finally {
  await browser?.close()
  await server.close()
}
