/** Mobile card-game smoke test: real DOM interactions + rules + key-state screenshots. */
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, mkdirSync } from 'node:fs'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const DIST = existsSync(join(ROOT, 'dist/public/index.html')) ? join(ROOT, 'dist/public') : join(ROOT, 'dist')
if (!existsSync(join(DIST, 'index.html'))) throw new Error('No build output. Run npm run build first.')
const SHOTS = join(ROOT, 'verification-shots')
mkdirSync(SHOTS, { recursive: true })
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' }
const server = createServer(async (req, res) => {
  try {
    const pathname = req.url.split('?')[0]
    const raw = pathname === '/' ? '/index.html' : pathname
    const file = resolve(DIST, '.' + decodeURIComponent(raw))
    if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return }
    const data = await readFile(file)
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch { res.writeHead(404).end() }
})
await new Promise((resolve) => server.listen(0, resolve))
const port = server.address().port
let browser
for (const executablePath of [undefined, process.env.CHROMIUM_PATH, '/usr/bin/chromium', '/opt/gchrome/opt/google/chrome/chrome'].filter((v, i, a) => i === 0 || v && a.indexOf(v) === i)) {
  try { browser = await chromium.launch(executablePath ? { executablePath, args: ['--no-sandbox'] } : {}); break } catch { /* next candidate */ }
}
if (!browser) { server.close(); throw new Error('No usable Chromium browser found.') }
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
await page.addInitScript(() => {
  const calls = []
  window.__speechCalls = calls
  class FakeUtterance { constructor(text) { this.text = text } }
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: FakeUtterance, configurable: true })
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    speak: (utterance) => calls.push({ type: 'speak', text: utterance.text, lang: utterance.lang }),
    cancel: () => calls.push({ type: 'cancel' }),
    getVoices: () => [{ lang: 'zh-CN', name: 'Verification Chinese Voice' }],
  } })
})
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
page.on('pageerror', (error) => errors.push(String(error)))

try {
  await page.goto(`http://127.0.0.1:${port}/?seed=42`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__GAME_READY__ === true)
  await page.screenshot({ path: join(SHOTS, '01-title.png') })
  await page.getByRole('button', { name: /开始实验/ }).click()
  const state = () => page.evaluate(() => window.__chemGame.state())
  const spoken = () => page.evaluate(() => window.__speechCalls.filter((call) => call.type === 'speak'))
  const moveType = async (type) => {
    const current = await state()
    const index = current.player.hand.findIndex((card) => card.type === type)
    assert(index >= 0, `Expected ${type} in hand`)
    await page.locator('.hand-scroll .substance-card').nth(index).click()
  }

  // Contextual hint points to a real target and expires after the board changes.
  const hintButton = page.getByRole('button', { name: '提示', exact: true })
  assert(await hintButton.isVisible())
  await hintButton.click()
  assert(await page.locator('.hint-panel').isVisible())
  assert((await page.locator('.hint-target').count()) > 0)
  const hintSpeech = await spoken()
  assert.equal(hintSpeech.length, 1)
  assert.equal(hintSpeech[0].lang, 'zh-CN')
  assert.equal(hintSpeech[0].text, await page.locator('.hint-panel > span').textContent())

  // Complete a real reaction and delivery through visible controls.
  await moveType('H2')
  await page.locator('.hint-panel').waitFor({ state: 'detached' })
  await moveType('H2'); await moveType('O2')
  assert.equal((await state()).player.bench.length, 3)
  await hintButton.click()
  await page.locator('.recipe-drawer').waitFor({ state: 'visible' })
  assert(await page.locator('.recipe-row.hint-target').filter({ hasText: '燃烧·氢' }).isVisible())
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(SHOTS, '02-recipes.png') })
  const burn = page.locator('.recipe-row').filter({ hasText: '燃烧·氢' })
  assert(await burn.isEnabled())
  await burn.click()
  let current = await state()
  assert.equal(current.player.hand.filter((card) => card.type === 'H2O').length, 2)
  assert.equal(current.player.energy, 2)
  await page.locator('.recipe-drawer .icon-button').click()
  await hintButton.click()
  assert(await page.locator('.order-card.hint-target').filter({ hasText: '饮用水' }).isVisible())
  const water = page.locator('.order-card').filter({ hasText: '饮用水' })
  assert(await water.isEnabled())
  await water.click()
  assert.equal((await state()).player.score, 2)

  // Market, refresh, AI turn, pause/resume, mute.
  await page.locator('.device-card').nth(0).click()
  assert.equal((await state()).player.equipment.length, 1)
  await page.getByRole('button', { name: /刷新首单/ }).click()
  assert.equal((await state()).player.energy, 1)
  await page.waitForTimeout(900)
  await page.screenshot({ path: join(SHOTS, '03-gameplay.png') })
  await page.getByRole('button', { name: /结束回合/ }).click()
  await page.waitForFunction(() => window.__chemGame.state().turn === 'player', null, { timeout: 15000 })
  assert.equal((await state()).round, 2)
  await page.getByRole('button', { name: '暂停' }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(SHOTS, '04-paused.png') })
  await page.getByRole('button', { name: /继续实验/ }).click()
  await page.getByRole('button', { name: '静音' }).click()
  assert(await page.getByRole('button', { name: '开启声音' }).isVisible())
  const mutedVoiceBefore = (await spoken()).length
  await hintButton.click()
  assert.equal((await spoken()).length, mutedVoiceBefore)
  await page.getByRole('button', { name: '关闭提示' }).click()
  await page.getByRole('button', { name: '开启声音' }).click()

  // Result and restart leave no old-run residue.
  await page.evaluate(() => window.__chemGame.win())
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(SHOTS, '05-result.png') })
  await page.getByRole('button', { name: /再做一次实验/ }).click()
  current = await state()
  assert.equal(current.player.score, 0)
  assert.equal(current.player.equipment.length, 0)
  assert.equal(current.round, 1)
  await page.setViewportSize({ width: 360, height: 640 })
  await hintButton.click()
  await page.waitForTimeout(200)
  assert(await page.locator('.hint-panel').isVisible())
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await page.screenshot({ path: join(SHOTS, '06-small.png') })

  // Full-chain tutorial: all seven recipes, four devices, two orders and voice.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`http://127.0.0.1:${port}/?seed=42`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /全链教学/ }).click()
  assert.equal(await hintButton.count(), 0)
  assert.equal((await state()).tutorialStep, 0)
  assert.equal((await state()).player.hand.length, 12)
  assert.equal((await spoken()).length, 1)
  assert.equal((await spoken())[0].lang, 'zh-CN')
  await page.getByRole('button', { name: '重播教学语音' }).click()
  assert.equal((await spoken()).length, 2)
  await page.getByRole('button', { name: '暂停' }).click()
  await page.getByRole('button', { name: /继续实验/ }).click()
  assert.equal((await spoken()).length, 3)

  const tutorialScript = [
    ['place', { H2: 2, O2: 1 }], ['open'], ['react', '燃烧·氢'], ['buy', '催化剂柱'],
    ['place', { C: 1, O2: 1 }], ['react', '燃烧·碳'],
    ['place', { Na: 2, Cl2: 1 }], ['react', '合成食盐'], ['buy', '溶解槽'],
    ['place', { NaCl: 1 }], ['react', '溶解'], ['buy', '电解槽'],
    ['place', { Brine: 1 }], ['react', '氯碱电解'], ['deliver', '烧碱'],
    ['place', { H2O: 2 }], ['react', '电解水'], ['buy', '压缩机'],
    ['place', { N2: 1, H2: 3 }], ['react', '合成氨'], ['deliver', '化肥'], ['end'],
  ]
  for (let stepIndex = 0; stepIndex < tutorialScript.length; stepIndex++) {
    const [action, payload] = tutorialScript[stepIndex]
    assert.equal((await state()).tutorialStep, stepIndex)
    const voiceBefore = (await spoken()).length
    if (action === 'place') {
      for (const [type, amount] of Object.entries(payload)) {
        for (let i = 0; i < amount; i++) await moveType(type)
      }
    } else if (action === 'open') {
      await page.locator('.recipe-dock').click()
    } else if (action === 'react') {
      const row = page.locator('.recipe-row').filter({ hasText: payload })
      await row.waitFor({ state: 'visible' })
      assert(await row.isEnabled())
      await row.click()
    } else if (action === 'buy') {
      await page.locator('.device-card').filter({ hasText: payload }).click()
    } else if (action === 'deliver') {
      await page.locator('.order-card').filter({ hasText: payload }).click()
    } else {
      await page.getByRole('button', { name: /结束回合/ }).click()
    }
    if (action === 'end') break
    await page.waitForFunction((index) => window.__chemGame.state().tutorialStep === index + 1, stepIndex)
    await page.waitForFunction((count) => window.__speechCalls.filter((call) => call.type === 'speak').length > count, voiceBefore)
    if (stepIndex === 18) await page.screenshot({ path: join(SHOTS, '07-full-chain.png') })
  }
  await page.waitForFunction(() => window.__chemGame.state().turn === 'player', null, { timeout: 15000 })
  current = await state()
  assert.equal(current.tutorialActive, false)
  assert.equal(current.round, 2)
  assert.equal(current.stats.reactions, 7)
  assert.equal(current.stats.devices, 4)
  assert.equal(current.stats.deliveries, 2)
  assert.equal(current.player.score, 6)

  assert.deepEqual(errors, [], `Console errors: ${errors.join('\n')}`)
  console.log('VERIFY OK: core loop/hints/AI/pause/mute/result/restart/mobile/tutorial/voice/console all passed.')
} finally {
  await browser.close()
  server.close()
}
