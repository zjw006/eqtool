import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const DIST = join(ROOT, "dist");
const SHOTS = join(ROOT, "verification-shots");
mkdirSync(SHOTS, { recursive: true });
if (!existsSync(join(DIST, "index.html"))) throw new Error("Run npm run build first");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const server = createServer(async (req, res) => {
  try {
    const raw = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const file = resolve(DIST, "." + decodeURIComponent(raw));
    if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, resolve));
const port = server.address().port;

const candidates = [process.env.CHROMIUM_PATH, "/usr/bin/chromium", "/usr/bin/chromium-browser", "/opt/gchrome/opt/google/chrome/chrome"].filter(Boolean);
let browser;
for (const executablePath of [undefined, ...candidates]) {
  try { browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] }); break; } catch { /* next */ }
}
if (!browser) throw new Error("No Chromium browser available");
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
const errors = [];
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("pageerror", (error) => errors.push(String(error)));
page.on("response", (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const shot = (name) => page.screenshot({ path: join(SHOTS, name), fullPage: true });

async function tokens() {
  return page.locator("[data-cell-index]").evaluateAll((cells) => cells.map((cell) => cell.dataset.token));
}
function findLine(board, recipe) {
  for (let row = 0; row < 7; row += 1) for (let col = 0; col <= 7 - recipe.length; col += 1) {
    const line = Array.from({ length: recipe.length }, (_, i) => row * 7 + col + i);
    if (line.every((index, i) => board[index] === recipe[i])) return line;
  }
  for (let col = 0; col < 7; col += 1) for (let row = 0; row <= 7 - recipe.length; row += 1) {
    const line = Array.from({ length: recipe.length }, (_, i) => (row + i) * 7 + col);
    if (line.every((index, i) => board[index] === recipe[i])) return line;
  }
  throw new Error(`No line for ${recipe.join(",")}`);
}
async function dragLine(line, beforeRelease) {
  const boxes = [];
  for (const index of line) {
    const box = await page.locator(`[data-cell-index="${index}"]`).boundingBox();
    boxes.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  }
  await page.mouse.move(boxes[0].x, boxes[0].y);
  await page.mouse.down();
  for (const point of boxes.slice(1)) await page.mouse.move(point.x, point.y, { steps: 5 });
  if (beforeRelease) await beforeRelease();
  await page.mouse.up();
}
async function play(recipe) {
  const line = findLine(await tokens(), recipe);
  await dragLine(line);
  await page.waitForTimeout(1100);
}
function findTurnPath(board, recipe) {
  const neighbors = (index) => {
    const row = Math.floor(index / 7), col = index % 7;
    return [index - 7, index + 7, index - 1, index + 1].filter((next) => next >= 0 && next < 49
      && Math.abs(Math.floor(next / 7) - row) + Math.abs((next % 7) - col) === 1);
  };
  const visit = (path) => {
    const position = path.length;
    if (position === recipe.length) {
      if (path.length < 3) return null;
      for (let i = 1; i < path.length - 1; i += 1) {
        const a = path[i] - path[i - 1], b = path[i + 1] - path[i];
        if (a !== b) return path;
      }
      return null;
    }
    for (const next of neighbors(path[position - 1])) {
      if (path.includes(next) || board[next] !== recipe[position]) continue;
      const result = visit([...path, next]);
      if (result) return result;
    }
    return null;
  };
  for (let start = 0; start < 49; start += 1) {
    if (board[start] !== recipe[0]) continue;
    const result = visit([start]);
    if (result) return result;
  }
  throw new Error(`No turning path for ${recipe.join(",")}`);
}
async function playTurn(recipe) {
  const path = findTurnPath(await tokens(), recipe);
  await dragLine(path, async () => {
    assert(await page.locator(".turn-node").count() > 0, "Turning path must render a neutral turn node");
    await shot("03b-turn-path.png");
  });
  await page.waitForTimeout(1100);
}

await page.addInitScript(() => {
  window.__spoken = [];
  class MockUtterance {
    constructor(text) { this.text = text; }
  }
  const synthesis = {
    cancel() {},
    speak(utterance) {
      window.__spoken.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate, pitch: utterance.pitch });
      setTimeout(() => utterance.onstart?.(), 0);
      setTimeout(() => utterance.onend?.(), 40);
    },
  };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: synthesis });
  Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: MockUtterance });
});

try {
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__GAME_READY__ === true);
  await shot("01-title.png");
  await page.getByRole("button", { name: "开始实验" }).click();
  await page.waitForTimeout(1650);
  assert(await page.locator("[data-cell-index]").count() === 49, "Board must contain 49 cells");
  await shot("02-gameplay.png");

  const beforeHint = await tokens();
  await page.getByRole("button", { name: "连线提示" }).click();
  assert(await page.locator(".cell.hinted").count() === 2, "Hint must highlight the two cells of the current H₂ recipe");
  assert(await page.locator(".hint-layer").isVisible(), "Hint must draw its path");
  assert(JSON.stringify(await tokens()) === JSON.stringify(beforeHint), "Hint must not modify the board");
  assert((await page.locator(".judgement-count b").textContent()) === "0", "Hint must not count as a judgement");
  await shot("02b-hint.png");
  await page.waitForTimeout(2300);
  assert(await page.locator(".cell.hinted").count() === 0, "Hint must expire automatically");

  // A one-cell release is a failed judgement: red flash, no score penalty, board unchanged.
  const beforeError = await tokens();
  await dragLine([0]);
  await page.waitForTimeout(70);
  await shot("03-error.png");
  await page.waitForTimeout(300);
  assert((await page.locator(".judgement-count b").textContent()) === "1", "Failed release must count once");
  assert(JSON.stringify(await tokens()) === JSON.stringify(beforeError), "Error must not remove cells");

  await page.getByRole("button", { name: /重排棋盘/ }).click();
  await page.waitForTimeout(650);
  assert((await page.getByRole("button", { name: /重排棋盘/ }).textContent()).includes("×2"), "Shuffle count must decrease");
  await page.getByRole("button", { name: "暂停" }).click();
  await shot("04-pause.png");
  await page.getByRole("button", { name: "关闭声音" }).click();
  await page.getByRole("button", { name: "开启声音" }).click();
  await page.getByRole("button", { name: "继续实验" }).click();

  const beforeCodex = await tokens();
  await page.locator(".tool-bar").getByRole("button", { name: /图鉴/ }).click();
  await page.locator(".codex-sheet").waitFor();
  await page.locator(".codex-sheet .icon-button").click();
  assert(JSON.stringify(await tokens()) === JSON.stringify(beforeCodex), "Codex return must preserve board");

  await play(["H", "H"]);
  await play(["O", "O"]);
  await playTurn(["H", "H", "O"]);
  await page.locator('[data-overlay="settlement"]').waitFor();
  await page.waitForTimeout(750); // capture only after all three star animations have settled
  await shot("05-settlement.png");
  const spoken = await page.evaluate(() => window.__spoken);
  assert(spoken.length === 1 && spoken[0].text.includes("水") && spoken[0].text.includes("生命离不开它"), "Settlement must auto-read molecule name and trivia");
  assert(spoken[0].lang === "zh-CN" && spoken[0].rate === 0.95 && spoken[0].pitch === 1, "TTS voice parameters must match the specification");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("game.chem-synth-progress-v2")));
  assert(saved.unlocked === 2 && saved.stars["1"] === 3, "Completion must save unlock and best stars");
  await page.getByRole("button", { name: "查看分子图鉴" }).click();
  assert(await page.locator(".codex-card.unlocked").count() === 1, "Exactly one codex card unlocked");
  await page.getByRole("button", { name: "重播 水 图鉴朗读" }).click();
  assert((await page.evaluate(() => window.__spoken.length)) === 2, "Unlocked codex card must replay trivia");
  await shot("06-codex.png");
  await page.locator(".codex-sheet .icon-button").click();
  await page.getByRole("button", { name: /下一关/ }).click();
  await page.waitForTimeout(1600);
  assert((await page.locator(".game-screen").getAttribute("data-level")) === "2", "Next level must enter level 2");

  await page.getByRole("button", { name: "暂停" }).click();
  await page.getByRole("button", { name: "重新开始" }).click();
  assert((await page.locator(".judgement-count b").textContent()) === "0", "Restart must clear judgements");
  assert((await page.getByRole("button", { name: /重排棋盘/ }).textContent()).includes("×3"), "Restart must restore shuffles");
  await page.getByRole("button", { name: "声音与朗读设置" }).click();
  await page.locator(".setting-row").filter({ hasText: "语音朗读" }).click();
  assert((await page.evaluate(() => localStorage.getItem("game.chem-synth-voice"))) === "false", "Voice setting must persist");
  await page.locator(".settings-sheet .icon-button").click();
  await page.locator(".tool-bar").getByRole("button", { name: /图鉴/ }).click();
  await page.getByRole("button", { name: "重播 水 图鉴朗读" }).click();
  assert((await page.evaluate(() => window.__spoken.length)) === 2, "Disabled voice must keep codex replay silent");
  await page.locator(".codex-sheet .icon-button").click();
  await page.getByRole("button", { name: "声音与朗读设置" }).click();
  await page.locator(".setting-row").filter({ hasText: "语音朗读" }).click();
  assert((await page.evaluate(() => localStorage.getItem("game.chem-synth-voice"))) === "true", "Voice setting must be re-enabled");
  await page.waitForTimeout(200);
  await shot("04b-settings.png");
  await page.locator(".settings-sheet .icon-button").click();
  await page.getByRole("button", { name: "暂停" }).click();
  await page.getByRole("button", { name: "返回章节与关卡" }).click();
  assert(await page.locator(".level-button").count() === 30, "Chapter screen must list all 30 levels");
  assert(await page.locator(".level-button:disabled").count() === 28, "Only unlocked levels must be playable");
  await page.getByRole("button", { name: "第 2 关 呼吸之火" }).click();
  await page.getByRole("button", { name: "暂停" }).click();
  await page.getByRole("button", { name: "返回章节与关卡" }).click();
  await page.getByRole("button", { name: "返回首页" }).click();
  await page.locator(".title-secondary-row").getByRole("button", { name: /分子图鉴/ }).click();
  await page.locator(".codex-sheet .icon-button").click();

  // Open the molecule-block chapter with a valid browser-local test save.
  await page.evaluate(() => localStorage.setItem("game.chem-synth-progress-v2", JSON.stringify({ version: 2, unlocked: 30, currentLevel: 26, stars: { "1": 3 } })));
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /继续 · 第 26 关/ }).click();
  await page.waitForTimeout(1600);
  assert(await page.locator(".kind-molecule").count() >= 5, "Hydrate board must contain H₂O molecule blocks");
  await shot("07-molecule-blocks.png");
  await play(["Fe", "SO4"]);
  assert((await page.locator(".game-screen").getAttribute("data-target")) === "FeSO₄·7H₂O", "Level 26 must advance to hydrate");
  await shot("08-hydrate-target.png");

  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(150);
  const boardBox = await page.locator(".board").boundingBox();
  assert(boardBox.x >= 0 && boardBox.x + boardBox.width <= 360, "Small-screen board must fit horizontally");
  await shot("09-small-screen.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await play(["Fe", "SO4", "H2O", "H2O", "H2O", "H2O", "H2O"]);
  await page.locator('[data-overlay="settlement"]').waitFor();
  assert((await page.locator(".molecule-card h2").textContent()) === "FeSO₄·7H₂O", "Molecule blocks must complete the hydrate");
  await page.setViewportSize({ width: 844, height: 390 });
  assert(await page.locator(".rotate-notice").isVisible(), "Landscape phone must show rotate notice");

  if (errors.length) throw new Error(`Browser errors: ${errors.join(" | ")}`);
  console.log("VERIFY OK: turning-path synthesis and nodes, auto TTS, codex replay, voice switch, all v2 controls, hydrate synthesis, save/restart, small screen, landscape, zero console/HTTP errors");
} finally {
  await browser.close();
  server.close();
}
