const vscode = require("vscode");
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const MAX_CHARS = 1500;
const CLIPBOARD_POLL_MS = 1200;

let toggleItem;
let speakItem;
let autoItem;
let activeProc = null;
let tempFiles = [];
let clipboardTimer = null;
let lastClipboard = "";
let speaking = false;

function activate(context) {
  toggleItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  toggleItem.command = "traeVoice.toggle";
  toggleItem.tooltip = "点击开启或关闭语音播报";
  toggleItem.show();

  speakItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 91);
  speakItem.command = "traeVoice.speak";
  speakItem.tooltip = "朗读当前选中的文本；未选中时朗读剪贴板内容（先在对话里复制 AI 回复）";
  speakItem.show();

  autoItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 92);
  autoItem.command = "traeVoice.toggleAutoRead";
  autoItem.tooltip = "开启后，复制内容（如 AI 回复）会自动朗读";
  autoItem.show();

  updateStatusBar();
  syncWatcher();

  context.subscriptions.push(
    toggleItem,
    speakItem,
    autoItem,
    vscode.commands.registerCommand("traeVoice.toggle", toggle),
    vscode.commands.registerCommand("traeVoice.speak", speakCurrentContext),
    vscode.commands.registerCommand("traeVoice.toggleAutoRead", toggleAutoRead),
    vscode.commands.registerCommand("traeVoice.stop", stopPlayback),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("traeVoice")) {
        updateStatusBar();
        syncWatcher();
      }
    }),
    { dispose: disposeAll }
  );
}

function config() {
  return vscode.workspace.getConfiguration("traeVoice");
}

function isEnabled() {
  return config().get("enabled", true);
}

function isAutoRead() {
  return config().get("autoReadClipboard", false);
}

function updateStatusBar() {
  const enabled = isEnabled();
  toggleItem.text = enabled ? "$(unmute) 语音播报 开" : "$(mute) 语音播报 关";
  toggleItem.backgroundColor = enabled
    ? undefined
    : new vscode.ThemeColor("statusBarItem.warningBackground");
  speakItem.text = "$(comment-discussion) 播报对话";
  speakItem.show();
  const auto = enabled && isAutoRead();
  autoItem.text = auto ? "$(clippy) 自动播报 开" : "$(clippy) 自动播报 关";
  autoItem.backgroundColor = auto
    ? new vscode.ThemeColor("statusBarItem.prominentBackground")
    : undefined;
  autoItem.show();
}

async function toggle() {
  const next = !isEnabled();
  await config().update("enabled", next, vscode.ConfigurationTarget.Global);
  if (!next) stopPlayback();
  updateStatusBar();
  syncWatcher();
  vscode.window.showInformationMessage(next ? "语音播报已开启" : "语音播报已关闭");
}

async function toggleAutoRead() {
  if (!isEnabled()) {
    vscode.window.showInformationMessage("请先开启语音播报，再启用自动朗读。");
    return;
  }
  const next = !isAutoRead();
  await config().update("autoReadClipboard", next, vscode.ConfigurationTarget.Global);
  updateStatusBar();
  syncWatcher();
  vscode.window.showInformationMessage(
    next ? "自动朗读已开启：复制内容后会自动播报" : "自动朗读已关闭"
  );
}

/** 根据开关状态启动或停止剪贴板轮询 */
function syncWatcher() {
  const active = isEnabled() && isAutoRead();
  if (active && !clipboardTimer) {
    // 先记录当前剪贴板，避免一开启就朗读旧内容
    vscode.env.clipboard.readText().then((text) => {
      lastClipboard = text || "";
      clipboardTimer = setInterval(pollClipboard, CLIPBOARD_POLL_MS);
    }).catch(() => {
      lastClipboard = "";
      clipboardTimer = setInterval(pollClipboard, CLIPBOARD_POLL_MS);
    });
  } else if (!active && clipboardTimer) {
    clearInterval(clipboardTimer);
    clipboardTimer = null;
  }
}

async function pollClipboard() {
  if (speaking || !isEnabled() || !isAutoRead()) return;
  // 只在 Trae 窗口处于焦点时朗读，避免复制其他应用内容时被念出来
  if (!vscode.window.state.focused) return;

  let raw;
  try {
    raw = await vscode.env.clipboard.readText();
  } catch {
    return;
  }
  if (!raw || raw === lastClipboard) return;
  lastClipboard = raw;

  const text = cleanText(raw);
  if (text.length < 4) return;

  speakItem.text = "$(sync~spin) 自动播报…";
  try {
    await speak(text);
  } catch {
    // 自动模式下不弹错误提示，避免打断
  } finally {
    if (speakItem) speakItem.text = "$(comment-discussion) 播报对话";
  }
}

async function speakCurrentContext() {
  if (!isEnabled()) {
    vscode.window.showInformationMessage("语音播报已关闭：点击状态栏“语音播报 关”可开启。");
    return;
  }

  const editor = vscode.window.activeTextEditor;
  let text = "";
  let source = "剪贴板";

  if (editor && !editor.selection.isEmpty) {
    text = editor.document.getText(editor.selection);
    source = "选中文本";
  }
  if (!text) {
    text = await vscode.env.clipboard.readText();
  }

  text = cleanText(text || "");
  if (!text) {
    vscode.window.showWarningMessage(
      "没有可播报的内容：请先选中文本，或在对话中复制 AI 回复后再点击播报。"
    );
    return;
  }

  speakItem.text = "$(sync~spin) 正在播报…";
  try {
    await speak(text);
  } catch (err) {
    vscode.window.showErrorMessage(`语音播报失败：${err && err.message ? err.message : err}`);
  } finally {
    if (speakItem) speakItem.text = "$(comment-discussion) 播报对话";
  }
}

/** 去掉 Markdown 标记，避免把符号念出来 */
function cleanText(raw) {
  let text = raw
    .replace(/```[\s\S]*?```/g, " 代码块 ")
    .replace(/`[^`\n]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^[#>*\-+]+\s?/gm, "")
    .replace(/[*_~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length > MAX_CHARS) {
    text = text.slice(0, MAX_CHARS);
    const cut = Math.max(text.lastIndexOf("。"), text.lastIndexOf("！"), text.lastIndexOf("？"));
    if (cut > 200) text = text.slice(0, cut + 1);
  }
  return text;
}

async function speak(text) {
  speaking = true;
  stopPlayback();
  const voice = config().get("voice", "zh-CN-XiaoxiaoNeural");
  const rate = Number(config().get("rate", 0)) || 0;
  const mp3 = path.join(os.tmpdir(), `trae-voice-${Date.now()}.mp3`);
  tempFiles.push(mp3);

  try {
    await runEdgeTts(text, voice, rate, mp3);
    await playAudio(mp3);
  } catch (err) {
    // edge-tts 不可用（未安装 / 断网）时退回系统语音
    await speakWithSapi(text);
  } finally {
    cleanupTempFiles();
    speaking = false;
  }
}

function runEdgeTts(text, voice, rate, outFile) {
  const rateArg = `${rate >= 0 ? "+" : ""}${rate}%`;
  const args = [
    "--text", text,
    "--voice", voice,
    "--rate", rateArg,
    "--write-media", outFile,
  ];
  return new Promise((resolve, reject) => {
    const proc = spawn("edge-tts", args, { stdio: ["ignore", "ignore", "pipe"] });
    activeProc = proc;
    let stderr = "";
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", (err) => {
      activeProc = null;
      reject(err);
    });
    proc.on("close", (code) => {
      activeProc = null;
      if (code === 0 && fs.existsSync(outFile) && fs.statSync(outFile).size > 0) resolve();
      else reject(new Error(`edge-tts 退出码 ${code}${stderr ? "：" + stderr.slice(0, 200) : ""}`));
    });
  });
}

function playAudio(filePath) {
  const safePath = filePath.replace(/'/g, "''");
  const script = [
    "Add-Type -AssemblyName PresentationCore;",
    "$p = New-Object System.Windows.Media.MediaPlayer;",
    `$p.Open([uri]'${safePath}');`,
    "$p.Play();",
    "Start-Sleep -Milliseconds 500;",
    "$deadline = (Get-Date).AddSeconds(90);",
    "while ((Get-Date) -lt $deadline) {",
    "  if ($p.NaturalDuration.HasTimeSpan -and $p.Position -ge $p.NaturalDuration.TimeSpan) { break }",
    "  Start-Sleep -Milliseconds 150 }",
    "$p.Close();",
  ].join(" ");

  return new Promise((resolve, reject) => {
    const proc = spawn("powershell", ["-NoProfile", "-Command", script], { stdio: "ignore" });
    activeProc = proc;
    proc.on("error", (err) => {
      activeProc = null;
      reject(err);
    });
    proc.on("close", (code) => {
      activeProc = null;
      if (code === 0) resolve();
      else reject(new Error(`播放失败，PowerShell 退出码 ${code}`));
    });
  });
}

function speakWithSapi(text) {
  const safeText = text.replace(/'/g, "''").replace(/\r?\n/g, " ");
  const script = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Speak('${safeText}');`;
  return new Promise((resolve, reject) => {
    const proc = spawn("powershell", ["-NoProfile", "-Command", script], { stdio: "ignore" });
    activeProc = proc;
    proc.on("error", (err) => {
      activeProc = null;
      reject(err);
    });
    proc.on("close", (code) => {
      activeProc = null;
      if (code === 0) resolve();
      else reject(new Error(`系统语音播报失败，退出码 ${code}`));
    });
  });
}

function stopPlayback() {
  if (activeProc) {
    try {
      activeProc.kill();
    } catch {
      // 进程已结束时忽略
    }
    activeProc = null;
  }
  cleanupTempFiles();
}

function cleanupTempFiles() {
  for (const file of tempFiles) {
    try {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {
      // 文件被占用时留给系统临时目录清理
    }
  }
  tempFiles = [];
}

function disposeAll() {
  if (clipboardTimer) {
    clearInterval(clipboardTimer);
    clipboardTimer = null;
  }
  stopPlayback();
}

module.exports = { activate, deactivate: disposeAll };
