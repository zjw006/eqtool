# 化学原型接入报告 · 2026-11-03

## 一、结论：两个独立原型，不是同一原型的两个版本

| 包 | 原型 | 形态 | 判断依据 |
| --- | --- | --- | --- |
| `Kimi_Agent_游戏原型.zip` | 反应炉 · 化学卡牌对战（Reactor） | 原生 HTML/CSS/JS 多文件静态应用 | 独立 `app/`（index.html + css + 6 个 js），自有引擎、AI、语音与 12 条反应数据 |
| `Kimi_Agent_原型修改进度.zip` | 化学分子合成 · 黑白实验台 | React + TypeScript + Vite 工程 | 另一套 React 工程与设计定稿 v2/v3；玩法为 7×7 连线合成，与卡牌对战无任何共用代码 |

两包主题、技术栈、玩法、美术方向全部不同，因此**两个都接入**，各自成为一个页面。

## 二、落地页面

| 页面 | 入口 | 说明 |
| --- | --- | --- |
| 反应炉 · 化学卡牌对战 | [`chem-reactor/index.html`](../../../chem-reactor/index.html) | 多文件原型整体放入 `chem-reactor/`（index.html、`css/`、`js/`）。未改玩法与脚本，只新增一层 `css/site-frame.css` 做外框适配：宽屏下桌面留白改为纸张底、标题/暂停层收进 430px 游戏画框、仅在宽屏显示「← 返回书馆」胶囊，手机端不遮挡游戏顶栏。 |
| 化学分子合成 · 黑白实验台 | [`chem-molecule-synthesis/index.html`](../../../chem-molecule-synthesis/index.html) | Vite 生产构建产物（`index.html` + `assets/`，base `./`）。为在子目录访问，源码路由由 `BrowserRouter` 改为 `HashRouter` 后重新构建；构建后入口追加宽屏「← 返回书馆」链接。 |

两页均无外部 CDN、图片、音频或字体依赖（反应炉图标为内联 SVG、语音为浏览器 `speechSynthesis`；分子合成字体为系统字体回退），全离线资源。

## 三、index.html 变更

- 化学分类新增 2 张卡片，插在 `chem-energy-conversion.html` 之后：
  - `反应炉 — 化学卡牌对战` → `./chem-reactor/`
  - `化学分子合成 — 黑白实验台` → `./chem-molecule-synthesis/`
- 卡片复用现有 `game-card` + `cat-chem-energy`、`data-cat="chem-energy"`、`data-subject="chemistry"`、`data-title-zh/en`、`data-desc-zh/en` 与 `data-i18n-card` 结构，颜色沿用 `--chem` / `--chem-dim`，并未新增分类，所以「13 个分类」保持不变。
- 计数同步：
  - 化学 `cntSubjectChemistry`：**(1) → (3)**
  - 全部 `cntSubjectAll`：**(39) → (41)**
  - 首屏「模块」`statTotal`：**39 → 41**
  - 页面 JS 启动后按 DOM 重新计算，实际显示与静态值一致。

## 四、验证结果（本机 HTTP 服务 + Chrome DevTools 实测）

| 项目 | 结果 |
| --- | --- |
| `index.html?subject=chemistry` | 化学页签下恰好 3 张卡：原化学能页 + 反应炉 + 分子合成；全部页签 41；无横向溢出 |
| 学科互不串页 | 切到物理页签仅显示 2 张物理卡，新卡不出现 |
| 中英文切换 | EN 下新卡标题/简介正确切换为 `Reactor — Chemistry Card Duel` / `Molecule Synthesis — Monochrome Lab` |
| 反应炉 | 200 加载，标题页正常；点「PVE 人机对战」进入第 1 回合，手牌 3 张，无控制台报错 |
| 分子合成 | 200 加载，标题页正常；点「开始实验」进入第 01 关「生命之源」，7×7 棋盘与公式栏渲染，`window.__GAME_READY__` 为 true，无控制台报错 |
| 链接/资源 | 本地卡片链接全部存在；两个新页面资源请求均 200（唯一 404 为站点全局 `favicon.ico`，原有问题，与本次改动无关） |
| 移动端 375×667 | 门户、反应炉、分子合成均无横向/纵向溢出；反应炉返回按钮按设计隐藏 |
| JS 语法 | 反应炉 6 个 js 全部通过 `node --check` |

## 五、遗留问题

1. **分子合成需经 HTTP 访问**：构建产物使用 ES module，`file://` 双击打开会被浏览器 CORS 拦截。仓库既有的 `transforms-app/`、`quantum-educator/` 也是同样形态，按现有惯例由站点服务器/GitHub Pages 提供即可；反应炉则 `file://` 也能直接运行。
2. **分子合成提示文案与规则不一致（原型自身）**：第 1 关提示写「按住原料，沿直线滑动」，但 v3 设计与底栏均为「横竖折线」路径。属原型文案问题，本次未改动玩法与文案。
3. **反应炉宽屏适配为新增外层样式**：桌面端标题页与暂停页收进 430px 画框，手机端保持原型原样；游戏内配色、动效、语音均未改动。
4. 未执行 `git commit`。

## 六、过程文件

- 原始解压：`2026-11-03/chem-prototypes/work/pkg1`（反应炉）、`pkg2`（分子合成）
- 构建源码与依赖：`work/pkg2/app`（已 `npm install`，含 `dist/`）
- 重建命令：`cd 2026-11-03/chem-prototypes/work/pkg2/app && npm install && npm run build`，将 `dist/*` 覆盖到 `chem-molecule-synthesis/`
- 本地校验服务：`work/serve.mjs`（`node work/serve.mjs d:/GitHub/eqtool 8765`）
