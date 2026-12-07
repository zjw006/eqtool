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
  let musicOn = false, musicEl = null;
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
  function ensureMusic() {
    if (musicEl) return;
    musicEl = new Audio(pickBgmUrl());
    musicEl.loop = true;
    musicEl.preload = "auto";
    musicEl.volume = muted ? 0 : BGM_VOLUME;
  }

  function startMusic() {
    init();
    if (!ctx || musicOn) return;
    ensureMusic();
    musicOn = true;
    musicEl.volume = muted ? 0 : BGM_VOLUME;
    const playing = musicEl.play();
    if (playing && typeof playing.catch === "function") {
      playing.catch((err) => {
        musicOn = false;
        // 无交互的调试定格会被浏览器拒绝自动播放；下次真实点击会重试，不当作运行错误。
        if (!err || err.name !== "NotAllowedError") console.error("BGM 播放失败", err);
      });
    }
  }

  function stopMusic(keepPosition = false) {
    musicOn = false;
    if (!musicEl) return;
    if (!musicEl.paused) musicEl.pause();
    // 暂停续播保留进度；退出地图、重进介绍或结算后，下次从头播放。
    if (!keepPosition) musicEl.currentTime = 0;
  }

  // 保留原有关卡调用接口；采样原曲不再做合成升档。
  function setTier(_) {}

  function setMuted(m) {
    muted = !!m;
    if (musicEl) musicEl.volume = muted ? 0 : BGM_VOLUME;
    if (!ctx) return;
    const t = now();
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(muted ? 0.0001 : 0.85, t + 0.12);
  }
  const isMuted = () => muted;

  return { init, ui, hover, bond, full, deliver, impact, shatter, clear, tick, startMusic, stopMusic, setTier, setMuted, isMuted,
           get ready() { return !!ctx; },
           get musicSrc() { return musicEl ? musicEl.src : ""; },
           get musicLoop() { return musicEl ? musicEl.loop : false; },
           get musicVolume() { return musicEl ? musicEl.volume : 0; },
           get musicPaused() { return musicEl ? musicEl.paused : true; },
           get musicTime() { return musicEl ? musicEl.currentTime : 0; },
           get musicDuration() { return musicEl ? musicEl.duration : 0; } };
})();

window.GameAudio = GameAudio;
})();
