/* 碳途纪元 · 网页版音频
 * 音效：Web Audio 程序化合成（打击三层 + 成键/交付/湮灭/UI）。
 * 背景音：播放 Godot 原曲（149.493 秒循环）的网页转码 audio/bgm_normal.ogg，老内核回退 mp3。
 * 浏览器策略：AudioContext 在首次交互解锁；HTMLAudio 只在实际跑酷中启动。
 */
(() => {
"use strict";

const GameAudio = (() => {
  let ctx = null, master = null, comp = null, sfxBus = null, noiseBuf = null;
  let muted = false;
  let musicOn = false;
  // 背景音：Godot 原曲是 12.9MB 的 44.1kHz 单声道 16bit PCM，网页里改放同一份母带的转码：
  // Ogg Vorbis（优先，1.6MB）与 MP3（Safari 等老内核回退，2.3MB）。
  const BGM_SOURCES = [
    { url: "audio/bgm_normal.ogg", type: "audio/ogg; codecs=vorbis" },
    { url: "audio/bgm_normal.mp3", type: "audio/mpeg" },
  ];
  let bgmUrl = "";
  const BGM_VOLUME = 0.80;

  function makeProbe() {
    try {
      if (typeof document !== "undefined" && typeof document.createElement === "function") {
        return document.createElement("audio");
      }
    } catch (e) { /* fall through */ }
    try {
      if (typeof Audio === "function") return new Audio();
    } catch (e) { /* ignore */ }
    return null;
  }

  // 按浏览器可播类型选一种，结果缓存，避免每次进跑酷都探测。
  function pickBgmUrl() {
    if (bgmUrl) return bgmUrl;
    const probe = makeProbe();
    const can = (type) => {
      try { return !!(probe && typeof probe.canPlayType === "function" && probe.canPlayType(type)); }
      catch (e) { return false; }
    };
    const chosen = BGM_SOURCES.find((s) => can(s.type)) || BGM_SOURCES[BGM_SOURCES.length - 1];
    bgmUrl = chosen.url;
    return bgmUrl;
  }

  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 3.2;
    comp.attack.value = 0.004; comp.release.value = 0.24;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.95;
    sfxBus.connect(master);
    master.connect(comp); comp.connect(ctx.destination);
    // 1 秒白噪声，仅供事件音效复用；BGM 不经过 Web Audio 合成。
    const n = Math.floor(ctx.sampleRate);
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  // ───────── 基础积木 ─────────
  function tone(bus, t0, dur, type, f0, f1, peak, attack = 0.004) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(bus);
    o.start(t0); o.stop(t0 + dur + 0.02);
    // 播完必须断开：只 stop() 的话节点仍挂在音频图上，长时间游玩会越积越多（D-93）
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function noise(bus, t0, dur, type, freq, q, peak, sweepTo) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(bus);
    src.start(t0); src.stop(t0 + dur + 0.02);
    // 同上：播完断开三层节点，避免音频图随游玩时长增长（D-93）
    src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // ───────── 音效 ─────────
  function ui() {
    if (!ctx) return;
    const t = now();
    tone(sfxBus, t, 0.05, "square", 880, 660, 0.08);
  }

  function hover() {
    if (!ctx) return;
    const t = now();
    tone(sfxBus, t, 0.035, "sine", 1180, 1420, 0.035, 0.003);
  }

  function bond(index = 0) {
    if (!ctx) return;
    const t = now();
    const base = 392.0 * Math.pow(2, (index * 2) / 12);
    tone(sfxBus, t, 0.20, "triangle", base, base * 1.5, 0.20);
    tone(sfxBus, t, 0.16, "sine", base / 2, base / 2, 0.16);
    noise(sfxBus, t, 0.06, "bandpass", 3200, 2.0, 0.05, 5200);
  }

  function full() {
    if (!ctx) return;
    const t = now();
    [523.25, 659.25, 783.99].forEach((f, i) => {
      tone(sfxBus, t + i * 0.055, 0.34, "triangle", f, f, 0.16);
    });
    noise(sfxBus, t, 0.18, "highpass", 4200, 1.2, 0.05, 9000);
  }

  function deliver() {
    if (!ctx) return;
    const t = now();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(sfxBus, t + i * 0.07, 0.42, "sine", f, f * 1.01, 0.18);
      tone(sfxBus, t + i * 0.07, 0.30, "triangle", f * 2, f * 2, 0.05);
    });
    noise(sfxBus, t + 0.02, 0.34, "bandpass", 700, 1.1, 0.10, 5200);
  }

  function impact(kind = "wall") {
    if (!ctx) return;
    const t = now();
    const heavy = kind === "wall";
    tone(sfxBus, t, heavy ? 0.42 : 0.16, "sine", heavy ? 150 : 220, heavy ? 42 : 90, heavy ? 0.42 : 0.20);
    noise(sfxBus, t, heavy ? 0.30 : 0.10, "bandpass", heavy ? 900 : 2200, 1.4, heavy ? 0.26 : 0.14, heavy ? 180 : 700);
    noise(sfxBus, t, 0.22, "highpass", 3600, 0.9, heavy ? 0.14 : 0.07, 8000);
  }

  function shatter() { impact("atom"); }

  function clear() {
    if (!ctx) return;
    const t = now();
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    seq.forEach((f, i) => tone(sfxBus, t + i * 0.09, 0.5, "triangle", f, f, 0.16));
  }

  function tick(digit = 3) {
    if (!ctx) return;
    const t = now();
    tone(sfxBus, t, 0.09, "sine", 520 + (3 - digit) * 120, 520 + (3 - digit) * 120, 0.14);
  }

  // ───────── 背景音：Godot 原曲的 Ogg / MP3 转码 ─────────
  // 用 WebAudio 解码后循环播放，而不是 <audio loop>：
  // 1) 采样级无缝循环，不会在圈接处塞进媒体元素的重新起播空隙；
  // 2) 不依赖服务器支持 HTTP Range —— 媒体元素读不到文件末尾的 granule 时会按码率估算时长
  //    （实测把 149.5s 的曲子报成 136.2s，于是循环点提前 13 秒把尾巴切掉）；
  // 3) 可以只循环音乐本体：文件首尾各有静音（0.12s / 0.50s），直接整段循环等于每圈静音 0.6 秒。
  const BGM_LOOP_START = 0.12;
  const BGM_LOOP_END = 148.99;
  let bgmBuffer = null, bgmLoading = null, bgmSource = null, musicBus = null;
  let bgmOffset = 0;      // 停播后保留的播放位置（相对循环区起点，秒）
  let bgmStartedAt = 0;   // 本次起播的 ctx.currentTime

  function ensureMusicBus() {
    if (musicBus) return musicBus;
    musicBus = ctx.createGain();
    musicBus.gain.value = muted ? 0 : BGM_VOLUME;
    musicBus.connect(ctx.destination);
    return musicBus;
  }

  function decodeBgm(bytes) {
    return new Promise((resolve, reject) => {
      try {
        const maybe = ctx.decodeAudioData(bytes, resolve, reject);
        if (maybe && typeof maybe.then === "function") maybe.then(resolve, reject);
      } catch (e) { reject(e); }
    });
  }

  function loadBgm() {
    if (bgmBuffer) return Promise.resolve(bgmBuffer);
    if (bgmLoading) return bgmLoading;
    bgmLoading = fetch(pickBgmUrl())
      .then((res) => {
        if (!res.ok) throw new Error(`BGM HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((bytes) => decodeBgm(bytes))
      .then((buffer) => { bgmBuffer = buffer; return buffer; })
      .catch((err) => { bgmLoading = null; throw err; });
    return bgmLoading;
  }

  function loopRange() {
    const dur = bgmBuffer ? bgmBuffer.duration : BGM_LOOP_END;
    const start = Math.min(BGM_LOOP_START, Math.max(0, dur - 1));
    const end = Math.min(BGM_LOOP_END, dur);
    return { start, end, length: Math.max(0.1, end - start) };
  }

  function currentBgmTime() {
    const r = loopRange();
    const elapsed = bgmOffset + (bgmSource ? Math.max(0, ctx.currentTime - bgmStartedAt) : 0);
    return r.start + (elapsed % r.length);
  }

  function startMusic() {
    init();
    if (!ctx || musicOn) return;
    musicOn = true;
    ensureMusicBus();
    const begin = () => {
      if (!musicOn || !bgmBuffer) return;
      try {
        const r = loopRange();
        const src = ctx.createBufferSource();
        src.buffer = bgmBuffer;
        src.loop = true;
        src.loopStart = r.start;
        src.loopEnd = r.end;
        src.connect(ensureMusicBus());
        // 位置限制在循环区内，避免从尾部静音区起播
        const at = ((bgmOffset % r.length) + r.length) % r.length;
        src.start(0, r.start + at);
        bgmStartedAt = ctx.currentTime;
        bgmSource = src;
      } catch (err) {
        musicOn = false;
        console.error("BGM 播放失败", err);
      }
    };
    if (bgmBuffer) { begin(); return; }
    loadBgm().then(begin, (err) => {
      musicOn = false;
      console.warn("BGM 解码失败，本局无背景乐", err);
    });
  }

  function stopMusic(keepPosition = false) {
    if (musicOn && bgmSource) {
      // 暂停保留进度；退出地图、重进介绍或结算后，下次从头播放。
      bgmOffset = keepPosition ? (ctx.currentTime - bgmStartedAt) + bgmOffset : 0;
    } else {
      bgmOffset = 0;
    }
    musicOn = false;
    if (bgmSource) {
      try { bgmSource.stop(); } catch (e) { /* 已停止 */ }
      try { bgmSource.disconnect(); } catch (e) { /* 已断开 */ }
      bgmSource = null;
    }
  }

  // 保留原有关卡调用接口；采样原曲不再做合成升档。
  function setTier(_) {}

  function setMuted(m) {
    muted = !!m;
    if (musicBus) {
      const t = now();
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(musicBus.gain.value, t);
      musicBus.gain.linearRampToValueAtTime(muted ? 0 : BGM_VOLUME, t + 0.12);
    }
    if (!ctx) return;
    const t = now();
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(muted ? 0.0001 : 0.85, t + 0.12);
  }
  const isMuted = () => muted;

  return { init, ui, hover, bond, full, deliver, impact, shatter, clear, tick, startMusic, stopMusic, setTier, setMuted, isMuted,
           get ready() { return !!ctx; },
           get musicSrc() { return pickBgmUrl(); },
           get musicLoop() { return true; },
           get musicVolume() { return musicBus ? musicBus.gain.value : 0; },
           get musicPaused() { return !(musicOn && bgmSource); },
           get musicTime() { return bgmBuffer ? currentBgmTime() : 0; },
           get musicDuration() { return bgmBuffer ? loopRange().length : 0; },
           get musicLoaded() { return !!bgmBuffer; } };
})();

window.GameAudio = GameAudio;
})();
