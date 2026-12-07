// 把 audio/audio/*.wav 打包成 audio.js（base64 内嵌），让页面在 file:// 下也能出声
// 用法：node tools/build-audio.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const srcDir = path.join(root, 'audio', 'audio');
const outFile = path.join(root, 'audio.js');

// 事件名 -> Lumina SFX 的 cue id。改这里就能换音效。
// 写成 'id#02' 表示用第 2 个变体（同一个音效的不同录音，避免和别的按钮撞声）
const MAP = {
  select:   'settings-focus-felt-tick',
  ui:       'settings-focus-felt-tick#02',   // 按钮点击：比"选原子"更轻更短
  hover:    'settings-focus-felt-tick#03',   // 鼠标划过按钮：最轻的一档
  panel:    'menu-cancel-felt-stop#02',      // 弹层开合：开高音、关低音
  deselect: 'menu-cancel-felt-stop',
  invalid:  'scoreboard-invalid-point',
  react:    'critical-hit-hard-ceramic-doublet',
  molecule: 'coin-pickup-chime',
  fizz:     'potion-bottle-fizz',
  combo:    'data-visualization-rising-accent',
  deadend:  'mana-depleted-note',
  ignite:   'craft-item-complete',
  zap:      'electrical-arc-snap',
};

const out = {};
const missing = [];
for (const [key, spec] of Object.entries(MAP)) {
  // 每个 cue 装了 3 个变体，默认取第一个（引擎里再用随机音高做变化）
  const [id, variant] = spec.split('#');
  const v = variant || '01';
  const file = path.join(srcDir, `${id}-${v}.wav`);
  if (!fs.existsSync(file)) { missing.push(`${key} -> ${file}`); continue; }
  const b64 = fs.readFileSync(file).toString('base64');
  out[key] = b64;
}

const banner = `// 自动生成，不要手改。来源：Lumina SFX（https://github.com/liustack/lumina-sfx 风格的本地音效库）
// 重新生成：node tools/build-audio.mjs
`;
const body = `window.SFX_B64 = ${JSON.stringify(out, null, 0)};\n`;
fs.writeFileSync(outFile, banner + body, 'utf8');

const kb = (Buffer.byteLength(banner + body) / 1024).toFixed(0);
console.log(`wrote ${outFile} (${Object.keys(out).length} cues, ${kb} KB)`);
if (missing.length) console.warn('missing:', missing.join(', '));
