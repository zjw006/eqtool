/* ============================================================
   化学反应三消 · 数据表    《—— 你只需要改这个文件
   ------------------------------------------------------------
   改完保存，浏览器刷新就生效。不用碰 index.html。

   三个地方最常改：
     1. atoms        元素长什么样、刷出来的概率
     2. reactions    玩家选中的原子组合 → 生成什么分子、给多少能量
     3. cascade      分子和相邻原子自动连锁的规则
   ============================================================ */

window.GAME_DATA = {

  meta: {
    title: '化学反应三消',
    version: '0.1',
    subtitle: 'CPK 配色 · 符号优先'
  },

  board: { cols: 8, rows: 8 },

  /* ---------- 关卡（每局的任务） ----------
     goal.mol / goal.count : 要产出几个什么分子
     accept                : 算“合格产物”的分子；其余一律算杂质
     minPurity             : 过关纯度线（合格 / 全部产物）
     strictPurity          : 二星纯度线
     moves / parMoves      : 步数上限 / 三星步数
     oxygenSeed            : 开局保证盘面有多少个 O（用来做“氧气环境”）
  ------------------------------------------------------------ */
  levels: [
    {
      id: 1, name: '完全燃烧', brief: '氧气管够，把碳烧成 CO₂',
      goal: { mol: 'CO2', count: 2 },
      accept: ['CO2', 'H2O'],
      minPurity: 0.8, strictPurity: 1.0,
      moves: 10, parMoves: 5,
      skills: ['ignite'],
      oxygenSeed: 18,
      ensure: { minAtoms: { C: 4, O: 12 }, pairs: [['C','O', 3]] },
      tip: '氧气 {hot}≥14{/hot} 时 C+O+O 才是 CO₂；只给一个 O 会被拒绝，并告诉你还差几个。'
    },
    {
      id: 2, name: '不完全燃烧', brief: '氧气不够，这次只能拿到 CO',
      goal: { mol: 'CO', count: 2 },
      accept: ['CO'],
      minPurity: 0.8, strictPurity: 1.0,
      moves: 10, parMoves: 5,
      skills: ['ignite'],
      oxygenSeed: 10, oxygenMax: 10,
      ensure: { minAtoms: { C: 4 }, pairs: [['C','O', 3]] },
      tip: '氧气掉到 {hot}14 以下{/hot}，C+O 才成立；盘面氧气一变，同一个组合的答案就变了。'
    },
    {
      id: 3, name: '置换出氢气', brief: '制氢：氢加氢，或者让水碰钠',
      goal: { mol: 'H2', count: 2 },
      accept: ['H2', 'H2O', 'NaOH'],
      minPurity: 0.5, strictPurity: 0.7,
      moves: 14, parMoves: 8,
      skills: ['electrolysis'],
      oxygenSeed: 14,
      ensure: { minAtoms: { H: 10, Na: 3 }, pairs: [['H','O', 3], ['Na','Cl', 1]] },
      tip: '两条路：H+H 直接成氢；或者先造 H₂O，再让它挨着 Na 连锁出 NaOH+H₂。'
    },
    {
      id: 4, name: '氯碱工业', brief: '把死掉的盐电解成碱',
      goal: { mol: 'NaOH', count: 2 },
      // 过关只要 NaOH；但三星需要产氯气 —— 而氯气只有电解能出。
      // 这样两条路都能过关，但"学会用通电"是满分条件，不是门槛。
      bonus: { mol: 'Cl2', count: 1, note: '只有通电能产出' },
      // 注意：H₂O 是电解的原料（中间体），必须进合格清单，否则“正路”反而被罚
      accept: ['NaOH', 'H2', 'Cl2', 'H2O'],
      minPurity: 0.6, strictPurity: 0.85,
      moves: 12, parMoves: 7,
      skills: ['electrolysis'],
      oxygenSeed: 14,
      ensure: { minAtoms: { Na: 4, Cl: 4, H: 8, O: 8 }, pairs: [['Na','Cl', 2], ['H','O', 2]] },
      tip: '凑齐 {hot}2 个 NaCl + 2 个 H₂O{/hot}，点「通电」。盐不是死块 —— 它只是需要通电。'
    },
    {
      id: 5, name: '先造水', brief: '水是最基础的合成，也是后面所有关的原料',
      goal: { mol: 'H2O', count: 3 },
      bonus: { mol: 'H2', count: 1, note: '同样两个氢，可以成氢分子' },
      accept: ['H2O', 'H2'],
      minPurity: 0.8, strictPurity: 1.0,
      moves: 11, parMoves: 6,
      skills: [],
      oxygenSeed: 15,
      ensure: { minAtoms: { H: 12, O: 6 }, pairs: [['H','O', 4]] },
      tip: 'H+H+O → H₂O。但只要 {hot}H+H{/hot} 就成氢分子 —— 少给一个 O，产物完全不同。'
    },
    {
      id: 6, name: '先烧再氧化', brief: '缺氧盘面做不出 CO₂？先烧成 CO，再让它碰到氧气',
      goal: { mol: 'CO2', count: 2 },
      accept: ['CO2', 'CO', 'O2'],          // 这条路线必须经过中间体，三个都算合格
      minPurity: 0.5, strictPurity: 0.7,
      moves: 14, parMoves: 9,
      skills: [],
      oxygenSeed: 11, oxygenMax: 11,        // 全程缺氧：C+O+O 被锁死
      ensure: { minAtoms: { C: 4, O: 8 }, pairs: [['C','O', 3], ['O','O', 1]] },
      tip: '缺氧时 C+O+O 不成立。只能先做 {hot}CO{/hot}，再造 {hot}O₂{/hot}，让它们挨在一起自动氧化成 CO₂。'
    },
    {
      id: 7, name: '纯度挑战', brief: '同样的目标，但这次杂质几乎不许有',
      goal: { mol: 'CO2', count: 3 },
      accept: ['CO2'],                      // 只有目标产物算合格
      minPurity: 0.9, strictPurity: 1.0,
      moves: 12, parMoves: 7,
      skills: [],
      oxygenSeed: 20,
      ensure: { minAtoms: { C: 6, O: 14 }, pairs: [['C','O', 4]] },
      tip: '合格清单只有 CO₂ —— 顺手做 O₂、H₂O 都会拉低纯度。{hot}每一步都要为目标服务{/hot}。'
    },
    {
      id: 8, name: '副产物也要用', brief: '电解一次给你三样东西，别浪费',
      goal: { mol: 'Cl2', count: 1 },       // 氯气只有电解能出 → 强制用通电
      bonus: { mol: 'NaOH', count: 2, note: '电解同时产碱，别浪费' },
      accept: ['Cl2', 'NaOH', 'H2', 'H2O', 'NaCl'],
      minPurity: 0.6, strictPurity: 0.8,
      moves: 12, parMoves: 7,
      skills: ['electrolysis'],
      oxygenSeed: 14,
      ensure: { minAtoms: { Na: 6, Cl: 6, H: 8, O: 8 }, pairs: [['Na','Cl', 2], ['H','O', 2]] },
      tip: '氯气{hot}只有电解能出{/hot}：2NaCl + 2H₂O → 2NaOH + H₂ + Cl₂。一次反应同时满足两个目标。'
    },
    {
      id: 9, name: '批量燃烧', brief: '一次点着，比一个个凑快得多',
      goal: { mol: 'CO2', count: 5 },
      // 三星必须真的用一次点燃 —— 否则"手搓 5 次"也能满分，这一关就白教了
      bonus: { skill: 'ignite', count: 1, note: '这一关就是教它' },
      accept: ['CO2', 'H2O'],
      minPurity: 0.7, strictPurity: 1.0,
      moves: 9, parMoves: 5,
      skills: ['ignite'],
      oxygenSeed: 20,
      ensure: { minAtoms: { C: 9, O: 16 }, pairs: [['C','O', 4]] },
      tip: '一次选择只能出 {hot}1 个{/hot}产物；点燃一次烧 3 个碳 = 一步出 3 个，而且放热回能量。'
    },
    {
      id: 10, name: '缺氧也要批量', brief: '氧气不足时点燃，出来的是一氧化碳',
      goal: { mol: 'CO', count: 4 },
      bonus: { skill: 'ignite', count: 1, note: '缺氧时点一次火' },
      accept: ['CO'],
      minPurity: 0.6, strictPurity: 0.9,
      moves: 9, parMoves: 5,
      skills: ['ignite'],
      oxygenSeed: 10, oxygenMax: 10,
      ensure: { minAtoms: { C: 8 }, pairs: [['C','O', 4]] },
      tip: '盘面缺氧时点燃，烧出来的不是 CO₂ 而是 {hot}CO{/hot} —— 同一个动作，环境一变产物就变。'
    },
    {
      id: 11, name: '电解两轮', brief: '一次电解只给 2 个碱，目标要 4 个',
      goal: { mol: 'NaOH', count: 4 },
      bonus: { mol: 'Cl2', count: 2, note: '电解两次，氯气就会有 2 个' },
      accept: ['NaOH', 'H2', 'Cl2', 'H2O'],
      minPurity: 0.55, strictPurity: 0.75,
      moves: 13, parMoves: 8,
      skills: ['electrolysis'],
      oxygenSeed: 14,
      ensure: { minAtoms: { Na: 8, Cl: 8, H: 10, O: 10 }, pairs: [['Na','Cl', 3], ['H','O', 2]] },
      tip: '电解按 {hot}2NaCl + 2H₂O{/hot} 整批进行，一次出 2 个 NaOH；要做 4 个就得电解两轮。'
    },
    {
      id: 12, name: '条件实验室', brief: '同一张盘面，用两种条件各拿一套产物',
      goal: { mol: 'NaOH', count: 2 },
      // 两条都要：先用电解拿碱，再用点燃（富氧）烧出 CO₂ —— 手动凑 CO₂ 也算，但点燃更快且顺带满足技能条件
      bonus: [
        { skill: 'ignite', count: 1, note: '换个条件：点燃一次' },
        { mol: 'CO2', count: 2, note: '富氧燃烧的产物' }
      ],
      accept: ['NaOH', 'H2', 'Cl2', 'H2O', 'CO2', 'CO'],
      minPurity: 0.55, strictPurity: 0.8,
      moves: 14, parMoves: 8,
      skills: ['ignite','electrolysis'],
      oxygenSeed: 17,
      ensure: { minAtoms: { Na: 5, Cl: 5, C: 5, O: 12, H: 8 }, pairs: [['Na','Cl', 2], ['C','O', 3]] },
      tip: '通电跟氧气无关，点燃跟氧气有关。{hot}条件不同，产物就不同{/hot} —— 两个都要，就得两套操作。'
    },
    {
      id: 13, name: '制硫酸', brief: '烧硫得到 SO₃，再让它碰水',
      goal: { mol: 'H2SO4', count: 2 },
      accept: ['H2SO4', 'SO3', 'H2O'],
      minPurity: 0.6, strictPurity: 0.9,
      moves: 14, parMoves: 8,
      atoms: ['H', 'O', 'S'],                 // 这一关不需要碳和钠
      oxygenSeed: 8,
      ensure: { minAtoms: { S: 6, O: 14, H: 8 }, pairs: [['S','O', 3], ['H','O', 3]] },
      tip: '分两步：先 {hot}S+O+O+O → SO₃{/hot}（硫燃烧），再让 SO₃ 挨着 H₂O 自动生成 {hot}H₂SO₄{/hot}。工业上用浓硫酸吸收 SO₃，这里简化成水。'
    },
    {
      id: 14, name: '磷肥：矿石变可溶', brief: '磷矿撒地里没用 —— 不溶，植物吸不到',
      goal: { mol: 'SSP', count: 2 },
      // 硫酸和石膏都算合格：现实里过磷酸钙就是"磷酸二氢钙 + 石膏"的混合物
      accept: ['SSP', 'CaSO4', 'H2SO4'],
      minPurity: 0.5, strictPurity: 0.8,
      moves: 12, parMoves: 7,
      atoms: ['H', 'O'],                      // 这一关不用再自己造硫酸了
      oxygenSeed: 8,
      // 硫酸是上一关的产物，这里当成"厂里已经备好的原料"直接摆在盘上
      ensure: { minAtoms: { H: 8, O: 10 }, minMols: { PRock: 3, H2SO4: 4 } },
      acid: true,                             // 打开「酸处理」按钮
      tip: '矿石本身{hot}不溶于水{/hot}，撒进地里等于白撒。酸已经备好了：{hot}1 个磷矿 + 2 个硫酸 → 1 个过磷酸钙 + 2 个石膏{/hot}。'
    },
    {
      id: 15, name: '合成氨', brief: '氮气最稳，得按 1:3 硬配',
      goal: { mol: 'NH3', count: 3 },
      bonus: { mol: 'H2', count: 1, note: '氢源：先备几个氢' },
      accept: ['NH3', 'H2', 'H2O', 'O2'],
      minPurity: 0.6, strictPurity: 0.9,
      moves: 12, parMoves: 7,
      atoms: ['N', 'H', 'O'],                 // 这一关引入氮
      oxygenSeed: 10,
      ensure: { minAtoms: { N: 5, H: 14 }, pairs: [['N','H', 3]] },
      // 这一关整局都处在"高温高压 + 催化剂"环境里：只做表现，不给按钮
      env: { label: '高温 · 高压 · 催化', temp: '400~500℃', pressure: '200~300 atm', note: '铁催化' },
      // 催化床：4 块铁触媒，分散在四个象限，保证大部分区域都贴着它
      catalyst: [[2,2],[2,5],[5,2],[5,5]],
      // 提示要按要点走：把 NH₃ 造在催化床旁边
      hintRule: { product: 'NH3', to: null, nearCatalyst: true },
      tip: '合成氨要 {hot}1 个 N 配 3 个 H{/hot}。N≡N 三键极稳，所以要 {hot}高温高压 + 铁催化剂{/hot}才拆得开。'
    },
    {
      id: 16, name: '氨的氧化', brief: '氨被氧气氧化成一氧化氮',
      goal: { mol: 'NO', count: 1 },
      accept: ['NO', 'NO2', 'NH3', 'O2', 'H2O'],
      minPurity: 0.5, strictPurity: 0.75,
      moves: 14, parMoves: 8,
      atoms: ['N', 'H', 'O'],
      oxygenSeed: 12,
      ensure: { minAtoms: { N: 4, H: 10, O: 14 }, pairs: [['N','H', 3], ['O','O', 3]],
                // 盘上预置氧气：分子会沉底，预置在底部 3 行，产物才容易落在它旁边
                minMols: { O2: 5 }, molsBottom: true },
      // 先合成氨，所以反应釜里要装催化床（氨氧化车间用的是铂网，这里统一表示"催化剂"）
      catalyst: [[2,2],[2,5],[5,2],[5,5]],
      // 提示按要点走：NH₃ 要造在 O₂ 旁边（并且整组贴着催化床）
      hintRule: { product: 'NH3', to: 'O2', nearCatalyst: true },
      tip: '一步连锁：{hot}NH₃ + O₂ → NO{/hot}。诀窍是{hot}最后一个原子点在 O₂ 正上方{/hot} —— 氨就落在那里，立刻和下面的氧气反应。'
    },
    {
      id: 17, name: '硝酸的吸收', brief: '上一关的一氧化氮，在空气里自己变 NO₂',
      goal: { mol: 'HNO3', count: 1 },
      accept: ['HNO3', 'NO2', 'NO', 'NH3', 'O2', 'H2O'],
      minPurity: 0.5, strictPurity: 0.75,
      moves: 12, parMoves: 7,
      atoms: ['N', 'H', 'O'],
      oxygenSeed: 12,
      // 只接上一关的产物：NO（第 16 关的目标）。水要自己造 —— 这才是"吸收"要练的动作
      ensure: { minAtoms: { N: 3, H: 8, O: 14 }, minMols: { NO: 3 }, molsBottom: true },
      catalyst: [[2,2],[2,5],[5,2],[5,5]],
      // 提示按要点走：水要造在 NO₂ 旁边
      hintRule: { product: 'H2O', to: 'NO2', nearCatalyst: false,
                  note: '盘上还没有 NO₂：先随便消一组，NO 碰到游离的氧就会自动变成 NO₂，然后再在它旁边造水' },
      tip: '工业上叫"吸收塔"：{hot}NO₂ + H₂O → HNO₃{/hot}。盘上接着上一关的 NO，它碰到游离的氧就会自动变成红棕色的 NO₂。然后自己造水（H+H+O），{hot}让水落在 NO₂ 上{/hot} → HNO₃。'
    },
    {
      id: 18, name: '硝酸铵', brief: '酸 + 氨，直接成盐',
      goal: { mol: 'NH4NO3', count: 2 },
      accept: ['NH4NO3', 'NH3', 'HNO3'],
      minPurity: 0.55, strictPurity: 0.8,
      moves: 12, parMoves: 7,
      atoms: ['N', 'H', 'O'],
      oxygenSeed: 10,
      // 硝酸放在催化床的"斜对面"：这样它和催化床之间必定夹着一个空格，
      // 那个空格就是玩家该把 NH₃ 造上去的位置（既贴催化床、又贴硝酸）
      ensure: { minAtoms: { N: 6, H: 12 }, pairs: [['N','H', 3]],
                fixedMols: [['HNO3', 1, 1], ['HNO3', 6, 3], ['HNO3', 3, 6]] },
      // 这关也要先合成氨 → 反应釜里同样要有催化床
      catalyst: [[2,2],[2,5],[5,2],[5,5]],
      // 提示按要点走：把 NH₃ 造进"催化床和硝酸之间"的那一格
      hintRule: { product: 'NH3', to: 'HNO3', nearCatalyst: true },
      tip: '硝酸摆在催化床的斜对面，中间{hot}夹着一个空格{/hot}。把 N+H+H+H 造进那个空格 —— 它既贴着催化床（能合成氨），又贴着硝酸 → 当场变 {hot}NH₄NO₃{/hot}。'
    }
  ],

  /* ---------- 元素 ----------
     shape: circle 圆 / hex 六边形 / rrect 圆角方 / rect 直角方
     形状不是随便给的：碳=六边形（苯环/石墨），金属=圆角方（可延展），卤素=直角方（硬边）
     weight: 刷出来的概率权重
  ------------------------------------------------------------ */
  atoms: {
    H:  { shape:'circle', r:21, fill:'#F2F0EC', ink:'#1A1A1A', name:'氢', note:'非金属 · 最小', weight:28 },
    O:  { shape:'circle', r:26, fill:'#E03C31', ink:'#FFFFFF', name:'氧', note:'非金属',        weight:26 },
    C:  { shape:'hex',    r:27, fill:'#3D3D3D', ink:'#FFFFFF', name:'碳', note:'碳骨架',        weight:20 },
    Na: { shape:'rrect',  r:24, fill:'#9B59B6', ink:'#FFFFFF', name:'钠', note:'金属',          weight:13 },
    Cl: { shape:'rect',   r:24, fill:'#4FA85B', ink:'#FFFFFF', name:'氯', note:'卤素',          weight:13 },
    // 后面几关才启用的元素（每关用 level.atoms 指定池子，不会污染前面的关）
    N:  { shape:'circle', r:25, fill:'#4A6FD4', ink:'#FFFFFF', name:'氮', note:'非金属 · 空气里最多，但键最稳', weight:14 },
    S:  { shape:'rect',   r:23, fill:'#E8C33D', ink:'#1A1A1A', name:'硫', note:'非金属 · 黄色固体',            weight:12 }
  },

  /* ---------- 分子（反应产物，会占住格子） ---------- */
  molecules: {
    H2O:  { label:'H₂O',  name:'水',       energy:2 },
    CO2:  { label:'CO₂',  name:'二氧化碳', energy:4 },
    CO:   { label:'CO',   name:'一氧化碳', energy:1 },
    NaCl: { label:'NaCl', name:'氯化钠',   energy:3 },
    HCl:  { label:'HCl',  name:'氯化氢',   energy:3 },
    H2:   { label:'H₂',   name:'氢气',     energy:1, gas:true },
    O2:   { label:'O₂',   name:'氧气',     energy:1, gas:true },
    NaOH: { label:'NaOH', name:'氢氧化钠', energy:0 },
    Cl2:  { label:'Cl₂',  name:'氯气',     energy:0, gas:true, hazard:'有毒气体 · 工业上必须吸收处理' },

    /* --- 化肥线（第 13、14 关） --- */
    NH3:  { label:'NH₃',    name:'氨',       energy:3, gas:true, hazard:'刺激性气体 · 氮肥的起点' },
    SO3:  { label:'SO₃',    name:'三氧化硫', energy:3, hazard:'遇水生成硫酸，强腐蚀' },
    H2SO4:{ label:'H₂SO₄',  name:'硫酸',     energy:0, hazard:'强酸 · 工业上大量外购的原料' },
    PRock:{ label:'磷矿',    name:'磷酸钙矿石', energy:0, inert:true,
            hazard:'不溶于水 —— 直接撒到地里植物吸收不了' },
    SSP:  { label:'过磷酸钙', name:'磷酸二氢钙 Ca(H₂PO₄)₂', energy:0 },
    CaSO4:{ label:'CaSO₄',  name:'石膏',     energy:0 },

    /* --- 氮肥线（第 16、17 关） --- */
    NO:   { label:'NO',     name:'一氧化氮', energy:0, gas:true, hazard:'无色气体 · 遇空气立刻变红棕色' },
    NO2:  { label:'NO₂',    name:'二氧化氮', energy:0, gas:true, hazard:'红棕色有毒气体' },
    HNO3: { label:'HNO₃',   name:'硝酸',     energy:0, hazard:'强酸 · 下一步要和氨中和' },
    NH4NO3:{ label:'NH₄NO₃', name:'硝酸铵',   energy:0, hazard:'氮肥也是炸药 · 历史上出过事故' }
  },

  /* ---------- 主反应：选中 2~4 个相邻原子 ----------
     atoms: 选中的原子组合（顺序无所谓，个数必须完全对上）
     requires:
       "oxygen_rich" 只在氧气充足时成立
       "oxygen_poor" 只在氧气不足时成立
       省略 = 任何时候都成立
     heat / gas: 打开视觉语法（heat=放热波纹，gas=上浮气泡）
  ------------------------------------------------------------ */
  reactions: [
    { id:'h2o',  atoms:['H','H','O'], product:'H2O',  energy:2, heat:true },
    { id:'co2',  atoms:['C','O','O'], product:'CO2',  energy:4, requires:'oxygen_rich', heat:true,
      hint:'氧气充足 → 完全燃烧，生成 CO₂' },
    { id:'co',   atoms:['C','O'],     product:'CO',   energy:1, requires:'oxygen_poor', heat:true,
      hint:'氧气不足 → 不完全燃烧，只能生成 CO' },
    { id:'nacl', atoms:['Na','Cl'],   product:'NaCl', energy:3, hint:'1:1 离子化合物' },
    { id:'hcl',  atoms:['H','Cl'],    product:'HCl',  energy:3 },
    { id:'h2',   atoms:['H','H'],     product:'H2',   energy:1 },
    { id:'o2',   atoms:['O','O'],     product:'O2',   energy:1 },
    // 合成氨：1 个氮配 3 个氢，一个都不能少（真实工业要高温高压 + 催化剂）
    { id:'nh3',  atoms:['N','H','H','H'], product:'NH3', energy:5, heat:true, requires:'catalyst',
      hint:'合成氨：1 个 N 配 3 个 H，而且要挨着催化床' },
    // 制硫酸第一步：硫在氧气里烧成 SO₃
    { id:'so3',  atoms:['S','O','O','O'], product:'SO3', energy:4, heat:true,
      hint:'硫燃烧：1 个 S 要配 3 个 O 才是 SO₃' }
  ],

  /* ---------- 为什么这组不能反应（教学解释） ----------
     只在条件不满足时给玩家看，本身不会触发反应。
  ------------------------------------------------------------ */
  blocked: [
    { atoms:['C','O'], requires:'oxygen_rich',
      hint:'氧气充足时要 2 个 O 才能完全燃烧；只给 1 个 O 配不平，再补一个 O' },
    { atoms:['C','O','O'], requires:'oxygen_poor',
      hint:'氧气不足：现在只够不完全燃烧，C + 1 个 O 才能生成 CO' }
  ],

  /* ---------- 连锁：产物分子 + 相邻的原子/分子 自动反应 ----------
     gas: 有气体放出（会生成气体分子占住另一个格子，连锁能继续）
  ------------------------------------------------------------ */
  cascade: [
    { id:'na_water', inputs:['H2O','Na'], product:'NaOH', gas:'H2', energy:5, heat:true, violent:true,
      hint:'钠遇水剧烈反应，放热并放出氢气' },
    { id:'na_hcl',   inputs:['HCl','Na'], product:'NaCl', gas:'H2', energy:4, heat:true },
    { id:'h2_o2',    inputs:['H2','O2'],  product:'H2O',  energy:8, heat:true,
      hint:'氢气燃烧生成水（放热）' },
    { id:'co_o2',    inputs:['CO','O2'],  product:'CO2',  energy:6, heat:true,
      hint:'CO 继续氧化成 CO₂' },
    // 制硫酸第二步：SO₃ 遇水就是硫酸（工业上叫“吸收”）
    { id:'so3_water', inputs:['SO3','H2O'], product:'H2SO4', energy:7, heat:true, violent:true,
      hint:'SO₃ + H₂O → H₂SO₄：三氧化硫遇水就是硫酸' },

    /* --- 氮肥线的三级连锁（简化配平，用来体现"一步接一步"） --- */
    { id:'nh3_o2',    inputs:['NH3','O2'],  product:'NO',  energy:6, heat:true,
      hint:'氨被氧化成一氧化氮（工业用铂催化）' },
    { id:'no_o2',     inputs:['NO','O2'],   product:'NO2', energy:5,
      hint:'NO 遇氧立刻变红棕色的 NO₂' },
    // 单原子氧也能把 NO 氧化（NO + O → NO₂，配平成立）：盘上到处是 O，比等一个 O₂ 分子容易
    { id:'no_o',      inputs:['NO','O'],    product:'NO2', energy:4,
      hint:'NO 抓到游离的氧原子 → NO₂' },
    { id:'no2_water', inputs:['NO2','H2O'], product:'HNO3', energy:7, heat:true,
      hint:'NO₂ 被水吸收 → 硝酸（工业上叫"吸收塔"）' },
    { id:'nh3_hno3',  inputs:['NH3','HNO3'], product:'NH4NO3', energy:6, heat:true, violent:true,
      hint:'氨 + 硝酸 → 硝酸铵：酸碱中和成盐，放热' }
  ],

  /* ---------- 技能（消耗能量 + 1 步） ----------
     ignite 在引擎里写死（挑场上的 C 烧掉）；
     electrolysis 是数据驱动的：改 reactants / products 就在这里改。
     注意配平要整：reactants 与 products 的个数相等时，盘面密度不变。
  ------------------------------------------------------------ */
  skills: {
    ignite: {
      // 化学上讲得通的两段：先给一份"活化能"才点得着，点着之后燃烧放热、把能量还回来而且更多
      cost: 60, label: '点燃', burn: 3, release: 35,
      // 燃烧产物由氧气环境决定 —— 这就是第 1、2 关的第二条解法
      productIfRich: 'CO2',
      productIfPoor: 'CO'
    },

    electrolysis: {
      cost: 60,
      label: '通电',
      reactants: ['NaCl', 'NaCl', 'H2O', 'H2O'],
      products:  ['NaOH', 'NaOH', 'H2', 'Cl2'],
      equation: '2NaCl + 2H₂O --通电--> 2NaOH + H₂↑ + Cl₂↑',
      tip: '按计量比整批电解：4 个格子进、4 个格子出，盘面密度不变，死块却变成了活块。'
    },

    filter: {
      // 化学里的过滤/蒸馏：按"种类"分离，不是一个个挑
      cost: 40,
      label: '过滤',
      tip: '把场上最多的那种杂质一次性滤掉 —— 批量除杂，但只处理一种。'
    },

    acid: {
      // 磷肥的核心动作：用硫酸把"不溶的磷矿"变成"可溶的过磷酸钙"
      cost: 60,
      label: '酸处理',
      reactants: ['PRock', 'H2SO4', 'H2SO4'],
      products:  ['SSP', 'CaSO4', 'CaSO4'],
      equation: 'Ca₃(PO₄)₂ + 2H₂SO₄ → Ca(H₂PO₄)₂ + 2CaSO₄',
      tip: '磷矿 + 硫酸：把不溶的磷酸钙变成可溶的磷酸二氢钙（真实过磷酸钙里就混着石膏）。'
    }
  },

  /* ---------- 规则与手感 ---------- */
  rules: {
    maxSelect: 4,            // 最多同时选几个原子
    oxygenRichThreshold: 14, // 盘面 O 数量 ≥ 这个值算“氧气充足”
    comboWindowMs: 2200,     // 多久不出手算断连击
    energyCap: 100,          // 能量条上限
    igniteCost: 60,          // 点燃技能消耗（活化能）
    shufflesPerLevel: 2,     // 每关可以手动洗牌几次
    // 默认元素池：没写 level.atoms 的关卡只刷这五种，新元素不会漏到前面几关
    defaultAtoms: ['H', 'O', 'C', 'Na', 'Cl']
  },

  /* ---------- 文案 ---------- */
  text: {
    lead: '选中相邻的原子，按化学计量比组成一个稳定分子就能消除。',
    tipSelect: '点相邻的原子，凑成一个分子',
    tipTooFew: '至少要 2 个原子才能成键',
    tipNoMatch: '这组原子不能配平成一个稳定分子',
    tipNeedOne: '还差 1 个 {atom}',
    tipNeedMore: '还差 {n} 个 {atom}',
    deadendTitle: '死局',
    deadendBody: '盘面上已经没有能配平的组合了 —— 这很有信息量：是你前面的配方把局面锁死了。',
    ignite: '点燃',
    igniteHint: '消耗 100 能量，烧掉场上的碳'
  }
};
