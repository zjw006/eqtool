// 用假 AudioContext / HTMLAudio 验证音效与采样 BGM（不发声，只记录节点和调用）
// 用法：node audio-test.js
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const rec = { gains: [], oscs: [], noise: [], ramps: [], media: [] };

class P {
  constructor(node, name, v) { this.node = node; this.name = name; this.value = v; }
  setValueAtTime(v, t) { this.value = v; rec.ramps.push({ name: this.name, v, t, kind: "set" }); return this; }
  exponentialRampToValueAtTime(v, t) { rec.ramps.push({ name: this.name, v, t, kind: "exp" }); return this; }
  linearRampToValueAtTime(v, t) { this.value = v; rec.ramps.push({ name: this.name, v, t, kind: "lin" }); return this; }
  cancelScheduledValues() { return this; }
}
class N {
  constructor(kind) {
    this.kind = kind;
    this.gain = new P(this, "gain", 1);
    this.frequency = new P(this, "frequency", 440);
    this.detune = new P(this, "detune", 0);
    this.Q = new P(this, "Q", 1);
    this.threshold = new P(this, "threshold", 0);
    this.knee = new P(this, "knee", 0);
    this.ratio = new P(this, "ratio", 1);
    this.attack = new P(this, "attack", 0);
    this.release = new P(this, "release", 0);
    this.type = "";
    this.starts = [];
  }
  connect() { return this; }
  start(t) { this.starts.push(t || 0); }
  stop() {}
}
class Ctx {
  constructor() {
    this.state = "running";
    this.sampleRate = 48000;
    this.currentTime = 0;
    this.destination = new N("dest");
  }
  createGain() { const n = new N("gain"); rec.gains.push(n); return n; }
  createOscillator() { const n = new N("osc"); rec.oscs.push(n); return n; }
  createBiquadFilter() { return new N("filter"); }
  createDynamicsCompressor() { return new N("comp"); }
  createBufferSource() { const n = new N("src"); rec.noise.push(n); return n; }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  resume() { this.state = "running"; }
}
class FakeAudio {
  constructor(src) {
    this.src = src;
    this.loop = false;
    this.preload = "";
    this.volume = 1;
    this.paused = true;
    this.currentTime = 0;
    this.duration = 149.493;
    this.playCount = 0;
    this.pauseCount = 0;
    rec.media.push(this);
  }
  play() { this.paused = false; this.playCount++; return Promise.resolve(); }
  pause() { this.paused = true; this.pauseCount++; }
}

// canPlayType 探测器：audio.js 用它选 Ogg / MP3，这里用假元素替代真 DOM
class Probe {
  constructor(caps) { this.caps = caps || { "audio/ogg; codecs=vorbis": "probably", "audio/mpeg": "probably" }; }
  canPlayType(type) { return this.caps[type] || ""; }
}
class Doc {
  constructor(caps) { this.caps = caps; }
  createElement(tag) { return tag === "audio" ? new Probe(this.caps) : {}; }
}

const sandbox = { console, Math, Promise, setTimeout, Date, Audio: FakeAudio, document: new Doc() };
sandbox.window = sandbox;
sandbox.AudioContext = Ctx;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, "audio.js"), "utf8"), sandbox, { filename: "audio.js" });

const A = sandbox.GameAudio;
const out = [];
const ok = (name, cond) => out.push((cond ? "PASS " : "FAIL ") + name);

ok("未 init 前 ready=false", A.ready === false);
A.init();
ok("init 后 ready=true", A.ready === true);

const before = { osc: rec.oscs.length, noise: rec.noise.length };
A.ui(); A.hover(); A.bond(1); A.full(); A.deliver(); A.impact("wall"); A.shatter(); A.clear(); A.tick(2);
ok("音效创建振荡器", rec.oscs.length > before.osc);
ok("音效创建噪声源", rec.noise.length > before.noise);

rec.oscs.length = 0;
rec.noise.length = 0;
A.setTier(2);
A.startMusic();
const media = rec.media[0];
ok("BGM 创建且只创建一个 HTMLAudio", rec.media.length === 1 && !!media);
ok("BGM 使用 Ogg 转码（可播时优先）", media && media.src === "audio/bgm_normal.ogg");
ok("BGM 自动预载并循环", media && media.preload === "auto" && media.loop === true && A.musicLoop === true);
ok("BGM 音量为 0.80", media && Math.abs(A.musicVolume - 0.80) < 1e-9);
ok("BGM 已调用播放", media && media.playCount === 1 && A.musicPaused === false);
ok("BGM 不新增合成振荡器", rec.oscs.length === 0);
ok("BGM 不新增合成噪声源", rec.noise.length === 0);
A.startMusic();
ok("重复启动不重复播放", media && media.playCount === 1 && rec.media.length === 1);

A.setMuted(true);
ok("静音状态可读", A.isMuted() === true);
ok("静音将 BGM 音量设为 0", Math.abs(A.musicVolume) < 1e-9);
A.setMuted(false);
ok("取消静音恢复 BGM 音量", Math.abs(A.musicVolume - 0.80) < 1e-9);
media.currentTime = 42;
A.stopMusic(true);
ok("暂停 BGM 保留播放位置", media && media.pauseCount === 1 && A.musicPaused === true && A.musicTime === 42);
A.startMusic();
ok("继续跑酷从暂停位置续播", media && media.playCount === 2 && A.musicPaused === false && A.musicTime === 42);
A.stopMusic();
ok("退出 BGM 停播并归零", media && media.pauseCount === 2 && A.musicPaused === true && A.musicTime === 0);
A.stopMusic();
ok("重复停播不重复暂停媒体", media && media.pauseCount === 2);

// ── 只在 Ogg 不支持时回退 MP3（模拟老版 Safari 内核）──
{
  const mp3Only = { console, Math, Promise, setTimeout, Date, Audio: FakeAudio,
    document: new Doc({ "audio/mpeg": "probably" }) };
  mp3Only.window = mp3Only;
  mp3Only.AudioContext = Ctx;
  mp3Only.globalThis = mp3Only;
  vm.createContext(mp3Only);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "audio.js"), "utf8"), mp3Only, { filename: "audio.js" });
  const B = mp3Only.GameAudio;
  B.init();
  B.startMusic();
  ok("不支持 Ogg 时回退 MP3", B.musicSrc === "audio/bgm_normal.mp3");
}

// ── 转码文件本身：Ogg Vorbis 与 MP3 的头部、声道、采样率、时长 ──
const ogg = fs.readFileSync(path.join(__dirname, "audio", "bgm_normal.ogg"));
{
  const vorbisId = Buffer.concat([Buffer.from([1]), Buffer.from("vorbis", "latin1")]);
  const idx = ogg.indexOf(vorbisId);
  const channels = idx >= 0 ? ogg[idx + 11] : 0;
  const sampleRate = idx >= 0 ? ogg.readUInt32LE(idx + 12) : 0;
  let last = ogg.length - 4;
  while (last > 0 && ogg.toString("latin1", last, last + 4) !== "OggS") last--;
  const granule = last > 0 ? Number(ogg.readBigUInt64LE(last + 6)) : 0;
  const duration = sampleRate ? granule / sampleRate : 0;
  ok("Ogg 文件以 OggS 页开始", ogg.toString("latin1", 0, 4) === "OggS");
  ok("Ogg 内含 Vorbis 识别头", idx > 0);
  ok("Ogg 为 44100Hz 单声道", sampleRate === 44100 && channels === 1);
  ok("Ogg 时长约 149.493 秒", Math.abs(duration - 149.493) < 0.05);
  ok("Ogg 体积小于 2MB", ogg.length < 2 * 1024 * 1024);
}

const mp3 = fs.readFileSync(path.join(__dirname, "audio", "bgm_normal.mp3"));
{
  let off = 0;
  if (mp3.toString("latin1", 0, 3) === "ID3") {
    const size = ((mp3[6] & 0x7f) << 21) | ((mp3[7] & 0x7f) << 14) | ((mp3[8] & 0x7f) << 7) | (mp3[9] & 0x7f);
    off = 10 + size + ((mp3[5] & 0x10) ? 10 : 0);
  }
  while (off < mp3.length - 4 && !(mp3[off] === 0xff && (mp3[off + 1] & 0xe0) === 0xe0)) off++;
  const header = mp3.readUInt32BE(off);
  const mpeg1 = ((header >> 19) & 3) === 3;
  const layer3 = ((header >> 17) & 3) === 1;
  const bitrateIdx = (header >> 12) & 0xf;
  const sampleRateIdx = (header >> 10) & 3;
  const channelMode = (header >> 6) & 3;
  const bitrate = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320][bitrateIdx] * 1000;
  const sampleRate = [44100, 48000, 32000][sampleRateIdx];
  const duration = (mp3.length - off) * 8 / bitrate;
  ok("MP3 帧头为 MPEG1 Layer III", mpeg1 && layer3);
  ok("MP3 为 44100Hz 单声道", sampleRate === 44100 && channelMode === 3);
  ok("MP3 时长约 149.493 秒", Math.abs(duration - 149.493) < 0.5);
  ok("MP3 体积小于 3MB", mp3.length < 3 * 1024 * 1024);
}

console.log(out.join("\n"));
const failed = out.filter((l) => l.startsWith("FAIL")).length;
console.log(`\n${out.length - failed}/${out.length} passed`);
process.exit(failed ? 1 : 0);
