// 用假 AudioContext / 假 fetch 验证音效与采样 BGM（不发声，只记录节点和调用）
// 用法：node audio-test.js
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const rec = { gains: [], oscs: [], noise: [], ramps: [], media: [], decodes: 0, fetchUrls: [], ctxs: [] };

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
    // 采样源（BGM 与噪声共用）
    this.buffer = null;
    this.loop = false;
    this.loopStart = 0;
    this.loopEnd = 0;
    this.stopCount = 0;
    this.disconnectCount = 0;
  }
  connect() { return this; }
  start(t, offset) { this.starts.push({ when: t || 0, offset: offset || 0 }); }
  stop() { this.stopCount++; }
  disconnect() { this.disconnectCount++; }
}
class Ctx {
  constructor() {
    this.state = "running";
    this.sampleRate = 48000;
    this.currentTime = 0;
    this.destination = new N("dest");
    rec.ctxs.push(this);
  }
  createGain() { const n = new N("gain"); rec.gains.push(n); return n; }
  createOscillator() { const n = new N("osc"); rec.oscs.push(n); return n; }
  createBiquadFilter() { return new N("filter"); }
  createDynamicsCompressor() { return new N("comp"); }
  createBufferSource() { const n = new N("src"); rec.noise.push(n); return n; }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  decodeAudioData(_bytes, ok) {
    rec.decodes++;
    const buffer = { duration: 149.493, sampleRate: 44100, numberOfChannels: 1, length: 6592663 };
    if (ok) ok(buffer);
    return Promise.resolve(buffer);
  }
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

function makeFetch(ok = true) {
  return (url) => {
    rec.fetchUrls.push(url);
    if (!ok) return Promise.resolve({ ok: false, status: 404, arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)) });
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(16)) });
  };
}

function makeSandbox(opts = {}) {
  const consoleLike = opts.quiet ? { ...console, warn() {}, error() {} } : console;
  const sandbox = { console: consoleLike, Math, Promise, setTimeout, Date, Audio: FakeAudio,
    document: new Doc(opts.caps), fetch: makeFetch(opts.fetchOk !== false) };
  sandbox.window = sandbox;
  sandbox.AudioContext = opts.failing ? class FailingCtx extends Ctx {
    decodeAudioData() { rec.decodes++; return Promise.reject(new Error("decode failed")); }
  } : Ctx;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "audio.js"), "utf8"), sandbox, { filename: "audio.js" });
  return sandbox;
}

const settle = () => new Promise((r) => setTimeout(r, 0));

(async () => {
  const A = makeSandbox().GameAudio;
  const out = [];
  const ok = (name, cond) => out.push((cond ? "PASS " : "FAIL ") + name);

  ok("未 init 前 ready=false", A.ready === false);
  A.init();
  ok("init 后 ready=true", A.ready === true);

  const before = { osc: rec.oscs.length, noise: rec.noise.length };
  A.ui(); A.hover(); A.bond(1); A.full(); A.deliver(); A.impact("wall"); A.shatter(); A.clear(); A.tick(2);
  ok("音效创建振荡器", rec.oscs.length > before.osc);
  ok("音效创建噪声源", rec.noise.length > before.noise);

  // ── 背景音：解码后按循环区采样级循环 ──
  rec.oscs.length = 0;
  rec.noise.length = 0;
  A.setTier(2);
  A.startMusic();
  ok("BGM 先异步取文件（不阻塞起播）", rec.fetchUrls.length === 1);
  await settle(); await settle();
  const src = rec.noise[rec.noise.length - 1];
  ok("BGM 解码一次", rec.decodes === 1);
  ok("BGM 使用 Ogg 转码（可播时优先）", rec.fetchUrls[0] === "audio/bgm_normal.ogg" && A.musicSrc === "audio/bgm_normal.ogg");
  ok("BGM 走 WebAudio 采样源而不是 <audio>", rec.media.length === 0 && !!src && src.buffer && src.buffer.duration === 149.493);
  ok("BGM 循环（loop=true，跳过首尾静音 0.12→148.99）",
    src.loop === true && Math.abs(src.loopStart - 0.12) < 1e-9 && Math.abs(src.loopEnd - 148.99) < 1e-9);
  ok("循环长度为音乐本体 148.87s", Math.abs(A.musicDuration - 148.87) < 1e-6);
  ok("BGM 音量为 0.80", Math.abs(A.musicVolume - 0.80) < 1e-9);
  ok("BGM 已开始播放", A.musicPaused === false && A.musicLoop === true);
  ok("起播落在循环区起点", Math.abs(src.starts[0].offset - 0.12) < 1e-6);
  ok("BGM 不新增合成振荡器", rec.oscs.length === 0);
  ok("BGM 只建一个采样源", rec.noise.length === 1);

  A.startMusic();
  await settle();
  ok("重复启动不重复建源、不重复解码", rec.noise.length === 1 && rec.decodes === 1);

  // 时间推进与回绕
  const ctx = rec.ctxs[0];
  ctx.currentTime = 1.5;
  ok("音乐时间随播放推进", Math.abs(A.musicTime - (0.12 + 1.5)) < 1e-6);
  ctx.currentTime = 200;
  ok("越过圈点后时间回绕在循环区内", A.musicTime >= 0.12 && A.musicTime < 148.99 && Math.abs(A.musicTime - (0.12 + 200 % 148.87)) < 1e-6);
  ctx.currentTime = 42;

  A.setMuted(true);
  ok("静音状态可读", A.isMuted() === true);
  ok("静音将 BGM 音量设为 0", Math.abs(A.musicVolume) < 1e-9);
  A.setMuted(false);
  ok("取消静音恢复 BGM 音量", Math.abs(A.musicVolume - 0.80) < 1e-9);

  A.stopMusic(true);
  ok("暂停 BGM 保留播放位置", A.musicPaused === true && src.stopCount === 1 && Math.abs(A.musicTime - 42.12) < 1e-6);
  A.startMusic();
  await settle();
  const resumed = rec.noise[rec.noise.length - 1];
  ok("继续跑酷新建采样源并续播到暂停位置", resumed !== src && A.musicPaused === false && Math.abs(resumed.starts[0].offset - 42.12) < 1e-6);
  A.stopMusic();
  ok("退出 BGM 停播并回到循环起点", A.musicPaused === true && Math.abs(A.musicTime - 0.12) < 1e-6);
  const stopsBefore = resumed.stopCount;
  A.stopMusic();
  ok("重复停播不重复停止媒体", resumed.stopCount === stopsBefore);

  // ── 只在 Ogg 不支持时回退 MP3（模拟老版 Safari 内核）──
  {
    rec.fetchUrls.length = 0;
    const B = makeSandbox({ caps: { "audio/mpeg": "probably" } }).GameAudio;
    B.init();
    B.startMusic();
    await settle(); await settle();
    ok("不支持 Ogg 时回退 MP3", rec.fetchUrls[0] === "audio/bgm_normal.mp3" && B.musicSrc === "audio/bgm_normal.mp3");
  }

  // ── 解码失败 / 取文件失败时安静降级，不影响整局 ──
  {
    const C = makeSandbox({ failing: true, quiet: true }).GameAudio;
    C.init();
    let threw = false;
    try { C.startMusic(); await settle(); await settle(); } catch (e) { threw = true; }
    ok("BGM 解码失败不抛异常且保持静音", threw === false && C.musicPaused === true);
  }
  {
    const D = makeSandbox({ fetchOk: false, quiet: true }).GameAudio;
    D.init();
    let threw = false;
    try { D.startMusic(); await settle(); await settle(); } catch (e) { threw = true; }
    ok("BGM 取文件失败不抛异常且保持静音", threw === false && D.musicPaused === true);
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
})();
