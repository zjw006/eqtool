# 化学原型 3 接入报告 · 2026-11-04

## 一、原型识别：独立新原型，非已接入版本的重复

上传包为 **《化学卡牌 · 玩法策划文档 v0.2》** 对应的竖屏单人卡牌游戏，与已接入的两个化学原型均不同：

| 已接入 | 玩法 | 本包 |
| --- | --- | --- |
| `chem-reactor` 反应炉 | 双人卡牌对战，公共反应釜、12 条连锁反应、PVE/热座 PVP | 不同 |
| `chem-molecule-synthesis` 分子合成 | 7×7 连线合成、30 关闯关 | 不同 |
| **本包 化学卡牌** | 单人抽元素 / 买设备 / 跑 7 条配方 / 交付订单，先到 7 分；18 张元素牌、4 类设备、8 张订单、三档 AI、22 步全链教学 | 新原型 |

代码结构、规则引擎、素材与文档均为独立一套，故作为新项目接入。

## 二、落地页面

| 项目 | 内容 |
| --- | --- |
| 页面 | 化学卡牌 — 链式反应实验室 |
| 部署目录 | [`chem-card-lab/`](../../../chem-card-lab/index.html) |
| 形态 | React 19 + TypeScript + Vite 生产构建产物（`index.html` + `assets/` 两个文件） |
| 路由适配 | 源码 `main.tsx` 由 `BrowserRouter` 改为 `HashRouter`，使子目录部署不再依赖根路径；`vite.config.ts` 原本即为 `base: './'` |
| 站内适配 | 构建后入口加入宽屏「← 返回书馆」胶囊（≥820px 显示，手机端隐藏，不挡顶栏），页面本体未改玩法、配色与交互 |
| 外部依赖 | 无 CDN、图片、音频、字体；图标为 `lucide-react` 打包进 bundle，音效为 Web Audio 合成，标题页 favicon 为内联 data URI |

## 三、index.html 变更

- 化学分类新增卡片（位于 `chem-molecule-synthesis` 之后）：
  - 标题：`化学卡牌 — 链式反应实验室` / `Chemistry Cards — Chain Reaction Lab`
  - 链接：`./chem-card-lab/index.html`
  - 结构：`game-card cat-chem-energy`、`data-cat="chem-energy"`、`data-subject="chemistry"`、`data-title-zh/en`、`data-desc-zh/en`
- 计数同步：

| 位置 | 变更 |
| --- | --- |
| 化学 `cntSubjectChemistry` | (3) → **(4)** |
| 全部 `cntSubjectAll` | (41) → **(42)** |
| 首屏「模块」`statTotal` | 41 → **42** |
| 分类数 | 保持 13（复用既有 chemo-energy 分类） |

## 四、实测验证（本机 HTTP + Chrome DevTools）

| 项目 | 结果 |
| --- | --- |
| `index.html?subject=chemistry` | 化学页签显示 4 张卡，计数 (4)/(42)/42，与 DOM 重算一致 |
| 学科不串页 | 切物理页签只显示 2 张物理卡，新卡不出现 |
| 新页面加载 | `chem-card-lab/index.html` 200，标题页正常，无控制台报错 |
| 开始游戏 | 点「开始实验」进入第 1/15 轮：手牌 7 张、3 张公共订单、3 个设备位，规则栏正常 |
| 移动端 375×667 | 门户、游戏页均无横向/纵向溢出；游戏画面 375×667 满屏，返回按钮按设计隐藏 |
| 链接与资源 | 全部 42 个本地卡片链接可解析；`assets/index-BFeylHHJ.js`、`assets/index-BxeNkZxk.css` 均存在并 200 |
| 构建 | `npm run build`（tsc -b + vite build）通过，输出 3 个文件 |

## 五、遗留问题

1. **需 HTTP 访问**：ES module 构建产物，`file://` 直接双击会被 CORS 拦截；与仓库既有 `transforms-app/`、`chem-molecule-synthesis/` 一致，由站点服务器 / GitHub Pages 提供即可。
2. 手机端手牌为横向滚动条（原型设计如此，第 7 张在窄屏下露出半张，可横向滑动），非布局溢出。
3. 原型自身范围：仅本地保存难度/静音偏好，不含 PvP、账号与云存档，刷新会丢失进行中的对局。
4. 未执行 `git commit`（用户未要求）。

## 六、过程文件与重建

- 原始解压与文档：`2026-11-04/chem-prototype-3/work/pkg3/`
- 构建源码与依赖：`work/pkg3/app/`（含 `node_modules/`、`dist/`）
- 重建命令：
  ```bash
  cd 2026-11-04/chem-prototype-3/work/pkg3/app
  npm install
  npm run build
  # 将 dist/* 覆盖到仓库根目录 chem-card-lab/
  ```
- 本地校验：沿用 `2026-11-03/chem-prototypes/work/serve.mjs`（`node serve.mjs d:/GitHub/eqtool 8765`）
