# 碳途纪元 整合报告（2026-11-07）

## 结论

- 新原型「碳途纪元 · 原型 v0.4」是**独立新原型**，与 `chem-reactor`（反应炉卡牌对战）、`chem-molecule-synthesis`（分子合成连线）、`chem-card-lab`（化学卡牌链式反应）在主题与玩法上均不重复。
- 已作为单文件页面落到仓库根目录：`carbon-path-era.html`；配套本地化 `tone.min.js`（Tone.js v14.7.77，349 KB）于根目录。
- 已在 `index.html` 化学页签新增卡片「碳途纪元 — 分子音律跑酷」，计数同步为：化学 **5**、全部 **43**、模块 **43**，分类保持 **13**。
- 实测通过：HTTP 可进入并开始游戏、无控制台报错、化学页签 5 张卡、其他学科不串页、375×667 无横向溢出、43 个本地卡片链接全部 200、中英文文案切换正确。
- 未执行 `git commit`（按要求）。

## 一、原型识别

| 项 | 内容 |
|---|---|
| 主题 | 化学 / 分子结构（H₂O）+ 音律节奏 |
| 形态 | 单文件 HTML（130 KB），`<canvas>` 全屏渲染，设计分辨率 750×1624 竖屏 |
| 玩法 | 三条透视轨道，上下滑动或换道收集 H / O 原子，按 1 O + 2 H 拼出 H₂O，再穿过终点门通关；含抢氧门、电解三墙、能垒上坡、链式反应连击 |
| 关卡结构 | 序章区段：落单 → 成双 → 抢氧·门口 → 电解；终点门通过判定胜利，结构不齐撞门即湮灭 |
| 技术依赖 | `<script src="Tone.min.js">`（Tone.js 14.x）做 128 BPM 背景音乐与音效；Canvas 2D 渲染，无框架 |
| 存档 | `localStorage['ctjy_best']` 保存历史最佳成绩 |
| 结论 | 与已有三个化学原型均不同，确认为**独立新原型** |

## 二、落地位置与站点适配

### 部署文件

```
carbon-path-era.html   131.6 KB   # 原型主文件（改名：碳途纪元-原型-v0.4.html → carbon-path-era.html）
tone.min.js            349.8 KB   # Tone.js v14.7.77，从 jsDelivr 取回本地化
```

- 命名遵循仓库小写连字符习惯。
- 原型自带的 `Tone.min.js` 未随附件提供，原页面会 404 且失去全部音乐/音效。已下载官方 `tone@14.7.77/build/Tone.min.js` 放到根目录，并将引用改为 `tone.min.js`，保证**离线可用、无 404**。

### 只做的必要适配（未改玩法与配色）

1. **宽屏返回书馆**：新增 `.back-to-library` 链接 `← 返回书馆`，指向 `./index.html?subject=chemistry`；`@media (min-width:820px)` 下显示为纸张色胶囊（左上角），手机端 `display:none`，不挡画面。
2. **favicon**：内联 data-URI（深底青色圆点），消除全站共有的 `favicon.ico` 404，且不新增文件。
3. 其余保持原样：全屏 Canvas 自绘背景与青/红/绿配色、`touch-action:none` 手势、调试 hash 快捷参数、`localStorage` 成绩均未改动。

## 三、index.html 变更

新增卡片（插在「化学卡牌 — 链式反应实验室」之后）：

- href：`./carbon-path-era.html`
- 分类：`cat-chem-energy` / `data-cat="chem-energy"` / `data-subject="chemistry"`
- 图标：🎵
- 中文标题：`碳途纪元 — 分子音律跑酷`
- 英文标题：`Carbon Path Era — Molecular Rhythm Run`
- 简介（中/英）描述三轨收集 H/O、拼 H₂O 过门、抢氧门/电解墙/能垒、链式反应连击与 128 BPM 化学谱线配乐、本地最佳成绩

计数同步：

| 位置 | 原值 | 新值 |
|---|---|---|
| `#cntSubjectChemistry` | (4) | **(5)** |
| `#cntSubjectAll` | (42) | **(43)** |
| `#statTotal`（模块） | 42 | **43** |
| `#statCats`（分类） | 13 | 13（不变） |

## 四、实测验证

本地静态服务器：`http://127.0.0.1:8799/`（复用 `2026-11-03/chem-prototypes/work/serve.mjs`），Chrome DevTools 实际操作。

| 验证项 | 结果 |
|---|---|
| `carbon-path-era.html` / `tone.min.js` | 200 / 200 |
| 进入游戏 | 标题页点按后进入三轨游戏画面，H/O 原子、玩家、HUD 正常 |
| 控制台 | 无 error；仅 Tone.js 启动日志 + AudioContext 需用户手势、ScriptProcessorNode 弃用提示（库本身提示，非报错） |
| 化学页签 | 可见 5 张卡：化学能转化 / 反应炉 / 分子合成 / 化学卡牌 / 碳途纪元 |
| 其他学科 | 物理页签仅 2 张，无串页 |
| 计数 | 全部(43)、化学(5)、模块 43、分类 13 |
| 375×667 | `scrollWidth = 375`，无横向溢出；返回书馆链接隐藏 |
| 桌面 1920×889 | 游戏居中、左右黑边 letterbox，左上返回书馆胶囊显示正常 |
| 卡片链接 | 43 个唯一本地链接全部 200 |
| 语言切换 | 切 EN 后标题/简介/标签为 `Carbon Path Era — Molecular Rhythm Run` / 英文简介 / `CHEMISTRY` |

## 五、遗留问题

1. **宽屏左右黑边**：原型为固定 750×1624 画布全屏自绘，桌面宽屏按比例居中，左右留黑边（未改渲染逻辑，属原型设计）。
2. **Tone.js 控制台提示**：`The ScriptProcessorNode is deprecated`、首次 `AudioContext was not allowed to start` 为 Tone 14 与浏览器自动播放策略的正常提示，点击页面后音频即启动，不影响可玩性。
3. **根目录新增 vendor 文件**：`tone.min.js` 为共享音频库，后续若其他页面需要可直接复用；如不希望根目录出现该文件，可改为内联进 HTML 或放入独立目录。
4. **未提交 git**：按要求未 commit，改动仅存在工作区。
5. 过程文件位于 `2026-11-07/chem-prototype-4/work/`（原始文件备份 `carbon-path-era.original.html`、`Tone.min.js`），未纳入站点。

## 六、复现命令

```powershell
# 启动本地静态服务器
node "d:\GitHub\eqtool\2026-11-03\chem-prototypes\work\serve.mjs" "d:\GitHub\eqtool" 8799

# 访问
# http://127.0.0.1:8799/index.html?subject=chemistry
# http://127.0.0.1:8799/carbon-path-era.html
```
