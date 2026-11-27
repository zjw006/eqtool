# 碳途纪元替换报告（2026-11-10）

## 一、结论

- 用同一游戏的新版本替换旧页面：旧「碳途纪元 — 分子音律跑酷」（`carbon-path-era.html`，Canvas 2D 三轨 750×1624）→ 新「碳途纪元 — 球面三轨跑酷」（`carbon-path-era/index.html`，Three.js r160 球面 3D，球面灰盒 v2.2）。
- 计数维持：化学 5、全部 43、模块 43、分类 13。
- 验证全部通过（详见第五节）。
- 旧文件 `carbon-path-era.html` 已删除，根目录 `tone.min.js` 已移入新目录（内容未变，仍被需要）。

## 二、包内内容判断与依据

包名 `Kimi_Agent_项目概览删稿.zip`，解压到 `work/app/`：

| 文件 | 大小 | 用途 |
|---|---|---|
| index.html | 12,274 B | 页面骨架、HUD、标题/暂停/失败/错误面板 |
| sphere.js | 61,977 B | 游戏主逻辑（ES module，`import * as THREE`） |
| three.module.min.js | 670,681 B | three.js r160 |
| Tone.min.js | 346,011 B | Tone.js 15.0.4，与仓库现有根目录版本 SHA256 完全一致 |
| THREE-LICENSE.txt | 1,081 B | three.js MIT 许可 |
| README.md / RULES.md / PROGRESS.md 等 6 个 md | — | 设计、规则、进度文档 |

判断为「同一游戏的新版本」而非另一个原型，依据：

1. 标题与品牌一致：`<title>碳途纪元 · 球面灰盒 v2.2`，HUD brand 为「碳途纪元」。
2. 核心玩法一致：三车道换道 → 吸附 H／H／O → 凑齐 H₂O → 撞门交付得分；撞墙掉一个原子、空手撞墙湮灭。与旧版元素、目标分子、失败条件相同。
3. 同一存储命名空间：`localStorage` 用 `ctjy_sphere_best` / `ctjy_sphere_muted`，沿用旧版 `ctjy_` 前缀。
4. 文档自身声明：README 写明「平面七章 v2.1 保留为回退版本」「球面灰盒 v2.2」，即从 2D 平面版迁移到 3D 球面版。
5. 技术形态改变：由 Canvas 2D 单文件改为 three.js 3D + 模块化多文件，故不再适用单文件部署约定。

## 三、落地方式

按仓库约定「多文件/构建产物放子目录」：

```
carbon-path-era/
├── index.html            12,934 B（原始 + 站点适配）
├── sphere.js             61,977 B（未改）
├── three.module.min.js  670,681 B（未改）
├── Tone.min.js          346,011 B（由仓库根目录移入，SHA256 一致）
└── THREE-LICENSE.txt      1,081 B（未改）
```

未纳入站点的包内文件：6 个 md 文档（设计/规则/进度资料，非运行所需），保留在 `2026-11-10/carbon-path-era-replace/work/app/` 本地。

### 对 index.html 的唯一改动（站点一致性）

1. 新增桌面端返回链接（与 chem-card-lab 等页面同款纸张色胶囊），路径按子目录调整为 `../index.html?subject=chemistry`：

```html
<a class="back-to-library" href="../index.html?subject=chemistry">← 返回书馆</a>
```

2. 新增 `.back-to-library` 样式，默认 `display:none`，仅 `min-width:820px` 显示；位置在左侧垂直居中（`top:50%`），避免遮挡 HUD 左上角 brand 与左下角运行信息。

```css
.back-to-library{display:none;}
@media (min-width:820px){
  .back-to-library{position:fixed;left:24px;top:50%;transform:translateY(-50%);z-index:9999; ...}
  .back-to-library:hover{... transform:translateY(calc(-50% - 1px));}
}
```

不修改的：three.js 渲染、球面几何、相机、手势与键盘输入、HUD 布局、配色、程序化 BGM/音效逻辑、错误兜底面板。

### 依赖离线可用性

- `three.module.min.js`、`Tone.min.js` 均为本地文件，页面内相对路径 `./` 引用。
- 页面无 Google Fonts / CDN 脚本 / 外链图片；字体走系统字体栈（PingFang SC / Microsoft YaHei / Noto Sans CJK SC）。
- 全包扫描到的 `http(s)://` 仅出现在注释与文档中的参考链接，无运行期请求。
- favicon 为 `data:,`，不会产生 `/favicon.ico` 404。

## 四、门户 index.html 变更

碳途纪元卡片位置、`cat-chem-energy`、`data-subject="chemistry"`、🎵 图标、`.game-tag` 配色均保持不变，仅替换链接与中英文案：

| 项 | 旧 | 新 |
|---|---|---|
| href | `./carbon-path-era.html` | `./carbon-path-era/index.html` |
| 中文标题 | 碳途纪元 — 分子音律跑酷 | 碳途纪元 — 球面三轨跑酷 |
| 英文标题 | Carbon Path Era — Molecular Rhythm Run | Carbon Path Era — Spherical Runner |
| 简介 | 三轨滑行捡 H/O、终点门、抢氧门/电解墙/能垒、128 BPM 谱线配乐 | 半径 2800 球面三车道、撞门交付 H₂O、撞墙掉原子、空手撞墙湮灭、球面遮挡 + 贴身第三人称相机、程序化 BGM 与事件音效 |

计数未改（替换而非新增）：`#statTotal` 43、`#cntSubjectAll` (43)、`#cntSubjectChemistry` (5)、`#statCats` 13。

## 五、实测记录

本地服务：`node 2026-11-03/chem-prototypes/work/serve.mjs d:\GitHub\eqtool 8799`

### 资源可达性

| 路径 | 结果 |
|---|---|
| `/index.html?subject=chemistry` | 200，83,150 B |
| `/carbon-path-era/index.html` | 200，12,934 B |
| `/carbon-path-era/sphere.js` | 200，61,977 B，`text/javascript` |
| `/carbon-path-era/three.module.min.js` | 200，670,681 B |
| `/carbon-path-era/Tone.min.js` | 200，346,011 B |
| `/carbon-path-era.html` | 404（旧页面已删除，无引用） |
| `/tone.min.js` | 404（根目录旧文件已移走，无引用） |

### 游戏运行（Chrome，1280×900）

- 加载后无错误面板，`window.__CAPTURE_ERROR__` 为 `null`。
- 点击「开始球面跑酷」后：HUD 显示、标题层隐藏、`弧长` 递增（44 → 119 → 168 → 492 u）、出现「H 吸附 / O 吸附」提示、槽位与「还需 N 个原子」正确刷新。
- `window.__GAME_READY__ === true`，FPS 约 117，`drawCalls 158 / triangles 42580`。
- `window.__gameProbe()` 摘要：`version v2.2-sphere`、`mode play`、`radius 2800`、`score 2 / deliveries 2`、`wallHits 1`、`lane 2`、`playerVisible true`。

### 音频（Tone.js 15.0.4）

- `audio.ready = true`、`context = running`、`transport = started`、`bpm 128`、`events 44`、`lastSound deliver`。
- 音乐步进 `step 170`；事件计数 kick 43 / snare 21 / hat 85 / bass 22 / strings 11 / arp 85 / piano 29 / gate 6 / glide 27。
- 鼓总线实测电平 `drumRms 0.0141`、`drumPeak 0.0275`（非零，确认有实际音频输出）。
- 首次需用户手势（点击开始按钮）解锁 AudioContext，符合浏览器自动播放策略；解锁后无报错。

### 控制台与网络

- 控制台：首屏与开始游戏后均为 `<no console messages found>`（无 error / warn）。
- 网络：`index.html`、`sphere.js`、`three.module.min.js` 全部 200；开始游戏后再加载 `Tone.min.js` 200。

### 门户页签与计数

| 页签 | 卡片数 | data-subject | 是否含碳途纪元 |
|---|---|---|---|
| 物理 | 2 | physics | 否 |
| 数学 | 32（含 1 张无 href 的禁用卡） | math | 否 |
| 化学 | 5 | chemistry | 是 |
| 全部 | 44（43 个有效链接 + 1 张禁用卡） | 全学科 | 是 |

- 计数 DOM：模块 43、全部 (43)、化学 (5)、分类 13。
- 中英文切换：中文为「碳途纪元 — 球面三轨跑酷」+ 中文简介 + 标签「化学」；英文为「Carbon Path Era — Spherical Runner」+ 英文简介 + 标签「CHEMISTRY」。
- 卡片链接检查：44 个唯一 href 中仅 `javascript:void(0)`（既有禁用卡）无法 fetch，其余全部 200；三个新资源亦 200。

### 移动端 375×667

- 游戏页：`innerWidth 375`、`scrollWidth 375`、无横向溢出；返回链接 `display:none`；HUD 全部可见，左右换道按钮可点。
- 门户页：`scrollWidth 375`、溢出 0；化学页签 5 张；计数 43 / (43) / (5) / 13。

## 六、旧资产处置

| 旧文件 | 处置 | 原因 |
|---|---|---|
| `carbon-path-era.html` | 删除 | 新版本已替代，无任何页面引用（全仓 grep 仅命中自身） |
| `tone.min.js`（根目录） | 移入 `carbon-path-era/Tone.min.js` | 新版本仍需要 Tone.js；git 识别为 100% rename，内容与旧版 SHA256 一致 |

无死链、无孤立文件残留。

## 七、Git

- 分支 `main`，提交 `f867070`「碳途纪元替换为球面三轨跑酷版本」。
- 变更 7 个文件：删除 `carbon-path-era.html`；新增 `carbon-path-era/{index.html,sphere.js,three.module.min.js,THREE-LICENSE.txt}`；`tone.min.js → carbon-path-era/Tone.min.js`（rename 100%）；修改 `index.html`。
- 排除项：`2026-11-03/`、`2026-11-04/`、`2026-11-07/`、`2026-11-10/`、`trae-voice-broadcast/`、`.trae/`、`.trae-html-share-packages/*`、`node_modules`。
- 推送状态：**已推送** `22843ea..f867070  main -> main`；推送后 `git rev-parse HEAD` 与 `git ls-remote origin refs/heads/main` 均为 `f8670701f094d5e9ea60eb3d2c17ca9d30dc2933`（一致）。推送首次因 github.com:443 不可达失败，网络恢复后重试成功。

## 八、遗留问题

1. 包内 6 个设计/规则文档未上站，仅在本地 `work/app/` 保留。
2. 该版本为「球面灰盒 v2.2」，文档自述七章关卡、抓氧、拆键、激发态、原子链等尚未迁移；画面与玩法仍是验证空间感的最小闭环。
3. 音频需首次点击解锁，属浏览器策略。
4. `Math` 页签 32 张含 1 张 `javascript:void(0)` 禁用卡，为历史既有状态，本次未改动。
