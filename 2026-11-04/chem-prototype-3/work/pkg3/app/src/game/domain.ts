export type SubstanceId =
  | 'H2' | 'O2' | 'C' | 'N2' | 'Na' | 'Cl2'
  | 'H2O' | 'CO2' | 'NaCl' | 'Brine' | 'NaOH' | 'NH3'

export type DeviceId = 'dissolver' | 'electrolyzer' | 'compressor' | 'catalyst'
export type RecipeId = 'burnH' | 'burnC' | 'salt' | 'dissolve' | 'chlorAlkali' | 'waterSplit' | 'ammonia'
export type OrderId = 'water' | 'soda' | 'fuel' | 'disinfectant' | 'cell' | 'fertilizer' | 'caustic' | 'cleaning'
export type Difficulty = 'beginner' | 'standard' | 'hard'
export type Phase = 'title' | 'playing' | 'paused' | 'result'
export type Owner = 'player' | 'ai'

export interface CardInstance {
  uid: number
  type: SubstanceId
}

export interface Substance {
  name: string
  formula: string
  color: string
  ink: string
  state: '气' | '固' | '液'
  tier: '元素' | '化合物' | '中间品' | '产品'
}

export interface Recipe {
  id: RecipeId
  name: string
  inputs: Partial<Record<SubstanceId, number>>
  outputs: Partial<Record<SubstanceId, number>>
  cost: number
  refund: number
  device?: DeviceId
  note: string
}

export interface Order {
  id: OrderId
  name: string
  needs: Partial<Record<SubstanceId, number>>
  points: number
  icon: string
}

export interface Device {
  id: DeviceId
  name: string
  short: string
  description: string
}

export interface PlayerState {
  hand: CardInstance[]
  bench: CardInstance[]
  equipment: DeviceId[]
  energy: number
  score: number
}

export interface GameState {
  phase: Phase
  turn: Owner
  round: number
  player: PlayerState
  ai: PlayerState
  deck: CardInstance[]
  discard: CardInstance[]
  market: (DeviceId | null)[]
  deviceDeck: DeviceId[]
  orders: (OrderId | null)[]
  orderDeck: OrderId[]
  difficulty: Difficulty
  tutorialActive: boolean
  tutorialStep: number
  winner: Owner | null
  resultReason: string
  suddenDeath: boolean
  log: string[]
  notice: string
  effect: { kind: 'reaction' | 'delivery' | 'draw'; text: string; key: number } | null
  stats: { reactions: number; deliveries: number; devices: number }
}

export const SUBSTANCES: Record<SubstanceId, Substance> = {
  H2: { name: '氢气', formula: 'H₂', color: '#cceeff', ink: '#165c73', state: '气', tier: '元素' },
  O2: { name: '氧气', formula: 'O₂', color: '#b9d8ff', ink: '#214c85', state: '气', tier: '元素' },
  C: { name: '碳', formula: 'C', color: '#50585d', ink: '#ffffff', state: '固', tier: '元素' },
  N2: { name: '氮气', formula: 'N₂', color: '#c3d7d5', ink: '#315b60', state: '气', tier: '元素' },
  Na: { name: '钠', formula: 'Na', color: '#e7e9e7', ink: '#4a555b', state: '固', tier: '元素' },
  Cl2: { name: '氯气', formula: 'Cl₂', color: '#d9e88b', ink: '#526119', state: '气', tier: '元素' },
  H2O: { name: '水', formula: 'H₂O', color: '#a9e2e8', ink: '#155c68', state: '液', tier: '化合物' },
  CO2: { name: '二氧化碳', formula: 'CO₂', color: '#d9e0e4', ink: '#44545e', state: '气', tier: '化合物' },
  NaCl: { name: '食盐', formula: 'NaCl', color: '#f5f0df', ink: '#6c634c', state: '固', tier: '化合物' },
  Brine: { name: '食盐水', formula: 'NaCl(aq)', color: '#c7e7dc', ink: '#276457', state: '液', tier: '中间品' },
  NaOH: { name: '氢氧化钠', formula: 'NaOH', color: '#e8d4ef', ink: '#673b75', state: '固', tier: '产品' },
  NH3: { name: '氨', formula: 'NH₃', color: '#d4ddf8', ink: '#3b4d89', state: '气', tier: '产品' },
}

export const DEVICES: Record<DeviceId, Device> = {
  dissolver: { id: 'dissolver', name: '溶解槽', short: '溶解', description: '解锁食盐溶解，持续冒泡' },
  electrolyzer: { id: 'electrolyzer', name: '电解槽', short: '电解', description: '解锁氯碱电解与电解水' },
  compressor: { id: 'compressor', name: '压缩机', short: '加压', description: '解锁合成氨' },
  catalyst: { id: 'catalyst', name: '催化剂柱', short: '催化', description: '全部配方能耗 −1，最低为 0' },
}

export const RECIPES: Recipe[] = [
  { id: 'burnH', name: '燃烧·氢', inputs: { H2: 2, O2: 1 }, outputs: { H2O: 2 }, cost: 1, refund: 2, note: '2H₂ + O₂ → 2H₂O' },
  { id: 'burnC', name: '燃烧·碳', inputs: { C: 1, O2: 1 }, outputs: { CO2: 1 }, cost: 1, refund: 2, note: 'C + O₂ → CO₂' },
  { id: 'salt', name: '合成食盐', inputs: { Na: 2, Cl2: 1 }, outputs: { NaCl: 2 }, cost: 1, refund: 0, note: '2Na + Cl₂ → 2NaCl' },
  { id: 'dissolve', name: '溶解', inputs: { NaCl: 1 }, outputs: { Brine: 1 }, cost: 0, refund: 0, device: 'dissolver', note: 'NaCl → NaCl(aq)' },
  { id: 'chlorAlkali', name: '氯碱电解', inputs: { Brine: 1 }, outputs: { NaOH: 1, H2: 1, Cl2: 1 }, cost: 2, refund: 0, device: 'electrolyzer', note: '一次反应，三种产物' },
  { id: 'waterSplit', name: '电解水', inputs: { H2O: 2 }, outputs: { H2: 2, O2: 1 }, cost: 2, refund: 0, device: 'electrolyzer', note: '2H₂O → 2H₂ + O₂' },
  { id: 'ammonia', name: '合成氨', inputs: { N2: 1, H2: 3 }, outputs: { NH3: 2 }, cost: 1, refund: 0, device: 'compressor', note: 'N₂ + 3H₂ → 2NH₃' },
]

export const ORDERS: Record<OrderId, Order> = {
  water: { id: 'water', name: '饮用水', needs: { H2O: 2 }, points: 2, icon: '💧' },
  soda: { id: 'soda', name: '汽水', needs: { CO2: 1, H2O: 1 }, points: 2, icon: '🫧' },
  fuel: { id: 'fuel', name: '燃料补给', needs: { H2: 2 }, points: 2, icon: '🔥' },
  disinfectant: { id: 'disinfectant', name: '消毒剂', needs: { Cl2: 1 }, points: 2, icon: '🛡️' },
  cell: { id: 'cell', name: '燃料电池', needs: { H2: 1, O2: 1 }, points: 3, icon: '🔋' },
  fertilizer: { id: 'fertilizer', name: '化肥', needs: { NH3: 1 }, points: 3, icon: '🌱' },
  caustic: { id: 'caustic', name: '烧碱', needs: { NaOH: 1 }, points: 3, icon: '⚗️' },
  cleaning: { id: 'cleaning', name: '清洁套装', needs: { NaOH: 1, Cl2: 1 }, points: 4, icon: '✨' },
}

export const ELEMENT_COUNTS: Partial<Record<SubstanceId, number>> = { H2: 5, O2: 5, C: 2, N2: 2, Na: 2, Cl2: 2 }
export const ORDER_IDS = Object.keys(ORDERS) as OrderId[]
export const DEVICE_IDS = Object.keys(DEVICES) as DeviceId[]

export function formulaList(items: Partial<Record<SubstanceId, number>>): string {
  return (Object.entries(items) as [SubstanceId, number][])
    .map(([id, count]) => `${count > 1 ? `${count}×` : ''}${SUBSTANCES[id].formula}`)
    .join(' + ')
}

export interface TutorialStep {
  action: 'place' | 'open' | 'react' | 'buy' | 'deliver' | 'end'
  label: string
  recipe?: RecipeId
  device?: DeviceId
  order?: OrderId
  text: string
  voice: string
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  { action: 'place', label: '反应 1/7', recipe: 'burnH', text: '点高亮手牌，把 2 张 H₂ 和 1 张 O₂ 放入工作台。', voice: '第一步。把两张氢气和一张氧气放入工作台。' },
  { action: 'open', label: '反应 1/7', recipe: 'burnH', text: '原料齐了。打开配方栏，看看「料·备·能」三灯。', voice: '原料齐了。打开配方栏，查看料、备、能三盏条件灯。' },
  { action: 'react', label: '反应 1/7', recipe: 'burnH', text: '执行「燃烧·氢」：消耗 1⚡，生成 2 张 H₂O 并返还 2⚡。', voice: '执行燃烧氢。消耗一点能量，生成两张水，并返还两点能量。' },
  { action: 'buy', label: '设备 1/4', device: 'catalyst', text: '购买高亮的催化剂柱。最左设备免费，后续配方能耗 −1。', voice: '购买催化剂柱。最左侧设备免费。有了催化剂，后续配方的能耗降低一点。' },
  { action: 'place', label: '反应 2/7', recipe: 'burnC', text: '放入 C 和 O₂。注意：这次点燃所需能量已变为 0。', voice: '放入碳和氧气。注意，催化剂已经把这次点燃的能耗降为零。' },
  { action: 'react', label: '反应 2/7', recipe: 'burnC', text: '执行「燃烧·碳」，免费点燃并生成 CO₂，仍返还 2⚡。', voice: '执行燃烧碳。免费点燃，生成二氧化碳，仍然返还两点能量。' },
  { action: 'place', label: '反应 3/7', recipe: 'salt', text: '放入 2 张 Na 和 1 张 Cl₂，准备合成食盐。', voice: '放入两张钠和一张氯气，准备合成食盐。' },
  { action: 'react', label: '反应 3/7', recipe: 'salt', text: '执行「合成食盐」，得到 2 张 NaCl；其中一张留作后续原料。', voice: '执行合成食盐，得到两张食盐。其中一张会进入下游工艺。' },
  { action: 'buy', label: '设备 2/4', device: 'dissolver', text: '购买高亮的溶解槽，解锁「溶解」工艺。', voice: '购买溶解槽。设备就位后，溶解工艺就可以使用了。' },
  { action: 'place', label: '反应 4/7', recipe: 'dissolve', text: '放入 1 张 NaCl。设备条件灯现在也会亮起。', voice: '放入一张食盐。因为有了溶解槽，配方的设备条件灯也会亮起。' },
  { action: 'react', label: '反应 4/7', recipe: 'dissolve', text: '执行「溶解」，把 NaCl 变成食盐水，不消耗能量。', voice: '执行溶解，把食盐变成食盐水。这个工艺不消耗能量。' },
  { action: 'buy', label: '设备 3/4', device: 'electrolyzer', text: '购买高亮的电解槽，解锁两条电解配方。', voice: '购买电解槽，解锁氯碱电解和电解水两条配方。' },
  { action: 'place', label: '反应 5/7', recipe: 'chlorAlkali', text: '放入食盐水，准备观察一次反应产出三种物质。', voice: '放入食盐水，准备观察一次反应产出三种物质。' },
  { action: 'react', label: '反应 5/7', recipe: 'chlorAlkali', text: '执行「氯碱电解」：同时得到 NaOH、H₂ 和 Cl₂。', voice: '执行氯碱电解，同时得到氢氧化钠、氢气和氯气。副产物都能继续利用。' },
  { action: 'deliver', label: '订单 1/2', order: 'caustic', text: '交付高亮的「烧碱」订单，把 NaOH 变成 3 分。', voice: '点击烧碱订单，交付氢氧化钠，获得三分。' },
  { action: 'place', label: '反应 6/7', recipe: 'waterSplit', text: '放入之前生成的 2 张 H₂O，把它们拆回 H₂ 和 O₂。', voice: '放入之前生成的两张水，通过电解把它们拆回氢气和氧气。' },
  { action: 'react', label: '反应 6/7', recipe: 'waterSplit', text: '执行「电解水」，生成 2 张 H₂ 和 1 张 O₂。', voice: '执行电解水，生成两张氢气和一张氧气。' },
  { action: 'buy', label: '设备 4/4', device: 'compressor', text: '购买高亮的压缩机，解锁最后的「合成氨」。', voice: '购买压缩机，解锁最后一条配方，合成氨。' },
  { action: 'place', label: '反应 7/7', recipe: 'ammonia', text: '放入 N₂ 和 3 张 H₂。工作台最多 5 格，这次用 4 格。', voice: '放入氮气和三张氢气。工作台最多五格，这次使用四格。' },
  { action: 'react', label: '反应 7/7', recipe: 'ammonia', text: '执行「合成氨」，生成 2 张 NH₃，完成全部配方。', voice: '执行合成氨，生成两张氨。七条配方全部完成。' },
  { action: 'deliver', label: '订单 2/2', order: 'fertilizer', text: '交付高亮的「化肥」订单，再获得 3 分。', voice: '交付化肥订单，再获得三分。' },
  { action: 'end', label: '教学完成', text: '7 条配方、4 类设备都已完成！点「结束回合」进入自由对局。', voice: '全链教学完成。你已经实际操作了七条配方和四类设备。点击结束回合，进入自由对局。' },
]

export interface GameHint {
  kind: 'deliver' | 'recipe' | 'place' | 'return' | 'buy' | 'refresh' | 'end'
  message: string
  orderIndex?: number
  recipe?: RecipeId
  device?: DeviceId
  cardUids?: number[]
}
