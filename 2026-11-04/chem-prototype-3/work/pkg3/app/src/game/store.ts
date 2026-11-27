import {
  DEVICE_IDS, DEVICES, ELEMENT_COUNTS, ORDERS, ORDER_IDS, RECIPES, SUBSTANCES, TUTORIAL_STEPS, formulaList,
  type CardInstance, type DeviceId, type Difficulty, type GameHint, type GameState, type OrderId,
  type Owner, type PlayerState, type Recipe, type RecipeId, type SubstanceId,
} from './domain'

type Listener = () => void
export type SoundName = 'move' | 'hit' | 'pickup' | 'ui' | 'explosion' | 'win' | 'lose'

const emptyPlayer = (energy: number): PlayerState => ({ hand: [], bench: [], equipment: [], energy, score: 0 })

function initialState(): GameState {
  return {
    phase: 'title', turn: 'player', round: 1,
    player: emptyPlayer(1), ai: emptyPlayer(2), deck: [], discard: [],
    market: [null, null, null], deviceDeck: [], orders: [null, null, null], orderDeck: [],
    difficulty: 'standard', tutorialActive: false, tutorialStep: 0, winner: null, resultReason: '', suddenDeath: false,
    log: [], notice: '', effect: null, stats: { reactions: 0, deliveries: 0, devices: 0 },
  }
}

export function countCards(cards: CardInstance[]): Partial<Record<SubstanceId, number>> {
  const result: Partial<Record<SubstanceId, number>> = {}
  for (const card of cards) result[card.type] = (result[card.type] ?? 0) + 1
  return result
}

export function hasCards(cards: CardInstance[], needs: Partial<Record<SubstanceId, number>>): boolean {
  const counts = countCards(cards)
  return (Object.entries(needs) as [SubstanceId, number][]).every(([id, n]) => (counts[id] ?? 0) >= n)
}

export class ChemGame {
  private state: GameState = initialState()
  private listeners = new Set<Listener>()
  private uid = 1
  private effectSeq = 1
  private seed = 1
  private aiToken = 0
  private aiTimer: ReturnType<typeof setTimeout> | null = null
  onSound: (name: SoundName) => void = () => {}

  constructor() {
    const querySeed = typeof window !== 'undefined' ? Number(new URLSearchParams(window.location.search).get('seed')) : 0
    this.seed = Number.isFinite(querySeed) && querySeed > 0 ? querySeed : Date.now() >>> 0
    try {
      const saved = localStorage.getItem('chem.difficulty') as Difficulty | null
      if (saved && ['beginner', 'standard', 'hard'].includes(saved)) this.state.difficulty = saved
    } catch { /* settings are optional */ }
  }

  subscribe = (listener: Listener) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  getSnapshot = () => this.state
  private commit() {
    this.state = { ...this.state }
    this.listeners.forEach((listener) => listener())
  }
  private random() {
    this.seed |= 0
    this.seed = (this.seed + 0x6D2B79F5) | 0
    let t = this.seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  private shuffle<T>(items: T[]): T[] {
    const result = [...items]
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1))
      ;[result[i], result[j]] = [result[j], result[i]]
    }
    return result
  }
  private card(type: SubstanceId): CardInstance { return { uid: this.uid++, type } }
  private player(owner: Owner): PlayerState { return owner === 'player' ? this.state.player : this.state.ai }
  private log(text: string) {
    this.state.log = [text, ...this.state.log].slice(0, 8)
    this.state.notice = text
  }
  private sound(name: SoundName) { this.onSound(name) }
  private tutorial() { return TUTORIAL_STEPS[this.state.tutorialStep] }
  private advanceTutorial() {
    if (this.state.tutorialStep < TUTORIAL_STEPS.length - 1) this.state.tutorialStep++
    this.state.notice = this.tutorial().text
  }

  start(difficulty: Difficulty = this.state.difficulty, tutorial = false) {
    this.cancelAi()
    this.uid = 1
    this.effectSeq = 1
    const deck: CardInstance[] = []
    for (const [type, count] of Object.entries(ELEMENT_COUNTS) as [SubstanceId, number][]) {
      for (let i = 0; i < count; i++) deck.push(this.card(type))
    }
    const deviceDeck = this.shuffle(DEVICE_IDS.flatMap((id) => [id, id]))
    const orderDeck = this.shuffle([...ORDER_IDS])
    this.state = {
      ...initialState(), phase: 'playing', difficulty, tutorialActive: tutorial, tutorialStep: 0,
      player: emptyPlayer(1), ai: emptyPlayer(2), deck: this.shuffle(deck),
      market: deviceDeck.splice(0, 3), deviceDeck,
      orders: orderDeck.splice(0, 3), orderDeck,
    }
    for (let i = 0; i < 5; i++) { this.draw('player', 1); this.draw('ai', 1) }
    this.draw('player', 2)
    if (tutorial) {
      const all = this.shuffle([...this.state.deck, ...this.state.player.hand, ...this.state.ai.hand])
      const take = (type: SubstanceId) => {
        const index = all.findIndex((card) => card.type === type)
        return all.splice(index, 1)[0]
      }
      this.state.player.hand = (['H2', 'H2', 'H2', 'H2', 'H2', 'O2', 'O2', 'C', 'N2', 'Na', 'Na', 'Cl2'] as SubstanceId[]).map(take)
      this.state.ai.hand = all.splice(0, 5)
      this.state.deck = all
      this.state.orders = ['caustic', 'fertilizer', 'soda']
      this.state.orderDeck = this.shuffle(ORDER_IDS.filter((id) => !['caustic', 'fertilizer', 'soda'].includes(id)))
      this.state.market = ['catalyst', 'dissolver', 'electrolyzer']
      this.state.deviceDeck = ['compressor', 'catalyst', 'dissolver', 'electrolyzer', 'compressor']
      this.state.log = ['全链教学开始：一轮内实际操作 7 条配方与 4 类设备。']
      this.state.notice = TUTORIAL_STEPS[0].text
    } else {
      this.state.log = ['实验开始：轮到你了，先规划这一轮的产业链。']
      this.state.notice = '抽 2 张元素牌，开始行动'
    }
    try { localStorage.setItem('chem.difficulty', difficulty) } catch { /* optional */ }
    this.sound('pickup')
    this.commit()
  }

  startTutorial() { this.start('beginner', true) }
  restart() { this.start(this.state.difficulty, this.state.tutorialActive) }
  exitTutorial() {
    this.state.tutorialActive = false
    this.state.tutorialStep = 0
    this.state.notice = '已退出教学，继续自由实验'
    this.commit()
  }
  openTutorialRecipes() {
    if (this.state.tutorialActive && this.tutorial().action === 'open') {
      this.advanceTutorial()
      this.commit()
    }
  }
  toTitle() { this.cancelAi(); this.state = { ...initialState(), difficulty: this.state.difficulty }; this.commit() }

  togglePause() {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused'
      this.cancelAi()
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing'
      if (this.state.turn === 'ai') this.scheduleAi()
    }
    this.sound('ui')
    this.commit()
  }

  private draw(owner: Owner, amount: number) {
    const target = this.player(owner)
    for (let i = 0; i < amount; i++) {
      if (this.state.deck.length === 0 && this.state.discard.length > 0) {
        this.state.deck = this.shuffle(this.state.discard)
        this.state.discard = []
      }
      const card = this.state.deck.pop()
      if (!card) break
      target.hand.push(card)
    }
  }

  private canAct(owner: Owner = 'player') {
    return this.state.phase === 'playing' && this.state.turn === owner
  }

  moveToBench(uid: number, owner: Owner = 'player'): boolean {
    if (!this.canAct(owner)) return false
    const p = this.player(owner)
    const index = p.hand.findIndex((card) => card.uid === uid)
    if (owner === 'player' && this.state.tutorialActive) {
      const lesson = this.tutorial()
      const recipe = lesson.recipe ? RECIPES.find((item) => item.id === lesson.recipe) : null
      const type = index >= 0 ? p.hand[index].type : null
      const needed = type && recipe ? recipe.inputs[type] ?? 0 : 0
      const placed = type ? p.bench.filter((card) => card.type === type).length : 0
      if (lesson.action !== 'place' || !recipe || !needed || placed >= needed) {
        this.state.notice = `教学：${lesson.text}`
        this.sound('hit'); this.commit(); return false
      }
    }
    if (index < 0 || p.bench.length >= 5) {
      if (owner === 'player') { this.state.notice = '工作台已满，先退回一张原料'; this.sound('hit'); this.commit() }
      return false
    }
    p.bench.push(...p.hand.splice(index, 1))
    if (owner === 'player' && this.state.tutorialActive) {
      const recipe = RECIPES.find((item) => item.id === this.tutorial().recipe)
      if (this.tutorial().action === 'place' && recipe && hasCards(p.bench, recipe.inputs)) this.advanceTutorial()
    } else if (owner === 'player') this.state.notice = '原料已放入工作台'
    this.sound('move')
    this.commit()
    return true
  }

  returnToHand(uid: number, owner: Owner = 'player'): boolean {
    if (!this.canAct(owner)) return false
    if (owner === 'player' && this.state.tutorialActive && this.tutorial().action !== 'place') {
      this.state.notice = '教学：原料已齐，继续完成当前高亮步骤'
      this.sound('hit'); this.commit(); return false
    }
    const p = this.player(owner)
    const index = p.bench.findIndex((card) => card.uid === uid)
    if (index < 0) return false
    p.hand.push(...p.bench.splice(index, 1))
    if (owner === 'player') this.state.notice = '原料已退回手牌'
    this.sound('move')
    this.commit()
    return true
  }

  recipeCost(recipe: Recipe, owner: Owner = 'player') {
    const discount = this.player(owner).equipment.includes('catalyst') ? 1 : 0
    return Math.max(0, recipe.cost - discount)
  }

  recipeConditions(recipe: Recipe, owner: Owner = 'player') {
    const p = this.player(owner)
    const cost = this.recipeCost(recipe, owner)
    return {
      material: hasCards(p.bench, recipe.inputs),
      device: !recipe.device || p.equipment.includes(recipe.device),
      energy: p.energy >= cost,
      cost,
      ready: hasCards(p.bench, recipe.inputs) && (!recipe.device || p.equipment.includes(recipe.device)) && p.energy >= cost,
    }
  }

  canDeliver(index: number, owner: Owner = 'player') {
    const id = this.state.orders[index]
    return !!id && hasCards(this.player(owner).hand, ORDERS[id].needs)
  }

  private consume(cards: CardInstance[], needs: Partial<Record<SubstanceId, number>>): CardInstance[] {
    const removed: CardInstance[] = []
    for (const [type, amount] of Object.entries(needs) as [SubstanceId, number][]) {
      for (let n = 0; n < amount; n++) {
        const index = cards.findIndex((card) => card.type === type)
        if (index >= 0) removed.push(...cards.splice(index, 1))
      }
    }
    return removed
  }

  private recycle(cards: CardInstance[]) {
    for (const card of cards) if (ELEMENT_COUNTS[card.type]) this.state.discard.push(card)
  }

  private addOutputs(owner: Owner, outputs: Partial<Record<SubstanceId, number>>) {
    const hand = this.player(owner).hand
    for (const [type, amount] of Object.entries(outputs) as [SubstanceId, number][]) {
      for (let i = 0; i < amount; i++) hand.push(this.card(type))
    }
  }

  executeRecipe(id: RecipeId, owner: Owner = 'player'): boolean {
    const recipe = RECIPES.find((item) => item.id === id)
    if (owner === 'player' && this.state.tutorialActive && (this.tutorial().action !== 'react' || this.tutorial().recipe !== id)) {
      this.state.notice = `教学：${this.tutorial().text}`
      this.sound('hit'); this.commit(); return false
    }
    if (!recipe || !this.canAct(owner) || !this.recipeConditions(recipe, owner).ready) {
      if (owner === 'player') { this.state.notice = '还未满足料、备、能三项条件'; this.sound('hit'); this.commit() }
      return false
    }
    const p = this.player(owner)
    const cost = this.recipeCost(recipe, owner)
    const used = this.consume(p.bench, recipe.inputs)
    p.energy += -cost + recipe.refund
    this.recycle(used)
    this.addOutputs(owner, recipe.outputs)
    if (owner === 'player') {
      this.state.stats.reactions++
      this.state.effect = { kind: 'reaction', text: recipe.name, key: this.effectSeq++ }
      if (this.state.tutorialActive) this.advanceTutorial()
    }
    this.log(`${owner === 'player' ? '你' : '对手'}完成「${recipe.name}」${recipe.refund ? `，返还 ${recipe.refund}⚡` : ''}`)
    this.sound(recipe.id === 'chlorAlkali' || recipe.id === 'waterSplit' ? 'hit' : recipe.id.startsWith('burn') ? 'explosion' : 'pickup')
    this.commit()
    return true
  }

  buyDevice(index: number, owner: Owner = 'player'): boolean {
    if (!this.canAct(owner)) return false
    if (owner === 'player' && this.state.tutorialActive && (this.tutorial().action !== 'buy' || this.state.market[index] !== this.tutorial().device)) {
      this.state.notice = `教学：${this.tutorial().text}`
      this.sound('hit'); this.commit(); return false
    }
    const device = this.state.market[index]
    const p = this.player(owner)
    if (!device || p.energy < index) {
      if (owner === 'player') { this.state.notice = `购买需要 ${index}⚡`; this.sound('hit'); this.commit() }
      return false
    }
    p.energy -= index
    p.equipment.push(device)
    const replacement = this.state.deviceDeck.shift() ?? null
    this.state.market.splice(index, 1)
    this.state.market.push(replacement)
    if (owner === 'player') {
      this.state.stats.devices++
      this.state.effect = { kind: 'reaction', text: `${DEVICES[device].name}已就位`, key: this.effectSeq++ }
      if (this.state.tutorialActive) this.advanceTutorial()
    }
    this.log(`${owner === 'player' ? '你' : '对手'}购入「${DEVICES[device].name}」`)
    this.sound('ui')
    this.commit()
    return true
  }

  deliverOrder(index: number, owner: Owner = 'player'): boolean {
    if (owner === 'player' && this.state.tutorialActive && (this.tutorial().action !== 'deliver' || this.state.orders[index] !== this.tutorial().order)) {
      this.state.notice = `教学：${this.tutorial().text}`
      this.sound('hit'); this.commit(); return false
    }
    if (!this.canAct(owner) || !this.canDeliver(index, owner)) return false
    const id = this.state.orders[index]!
    const order = ORDERS[id]
    const p = this.player(owner)
    const used = this.consume(p.hand, order.needs)
    this.recycle(used)
    p.score += order.points
    this.state.orders[index] = this.state.orderDeck.shift() ?? null
    if (owner === 'player') {
      this.state.stats.deliveries++
      this.state.effect = { kind: 'delivery', text: `+${order.points} 分 · ${order.name}`, key: this.effectSeq++ }
      if (this.state.tutorialActive) this.advanceTutorial()
    }
    this.log(`${owner === 'player' ? '你' : '对手'}交付「${order.name}」，获得 ${order.points} 分`)
    this.sound('pickup')
    if (!this.checkScoreWin(owner)) this.commit()
    return true
  }

  refreshOrder(owner: Owner = 'player'): boolean {
    const p = this.player(owner)
    if (owner === 'player' && this.state.tutorialActive) {
      this.state.notice = '教学：本轮先不用刷新订单'
      this.sound('hit'); this.commit(); return false
    }
    if (!this.canAct(owner) || p.energy < 1 || !this.state.orders[0] || this.state.orderDeck.length === 0) {
      if (owner === 'player') { this.state.notice = '弃单刷新需要 1⚡与可补入的订单'; this.sound('hit'); this.commit() }
      return false
    }
    p.energy--
    const old = this.state.orders[0]!
    this.state.orderDeck.push(old)
    this.state.orders[0] = this.state.orderDeck.shift() ?? null
    this.log(`${owner === 'player' ? '你' : '对手'}刷新了最左侧订单`)
    this.sound('ui')
    this.commit()
    return true
  }

  private checkScoreWin(owner: Owner): boolean {
    const p = this.player(owner)
    if (p.score < 7 && !this.state.suddenDeath) return false
    this.finish(owner, this.state.suddenDeath && p.score < 7 ? '突然死亡：率先得分' : '率先达到 7 分')
    return true
  }

  private finish(winner: Owner, reason: string) {
    this.cancelAi()
    this.state.phase = 'result'
    this.state.winner = winner
    this.state.resultReason = reason
    this.log(`${winner === 'player' ? '你' : '对手'}赢得本场实验`)
    this.sound(winner === 'player' ? 'win' : 'lose')
    this.commit()
  }

  endTurn(owner: Owner = 'player') {
    if (!this.canAct(owner)) return
    if (owner === 'player' && this.state.tutorialActive && this.tutorial().action !== 'end') {
      this.state.notice = '教学：先完成当前高亮步骤，再结束回合'
      this.sound('hit'); this.commit(); return
    }
    const p = this.player(owner)
    p.energy++
    if (owner === 'player') {
      if (this.state.tutorialActive) {
        this.state.tutorialActive = false
        this.state.tutorialStep = 0
        this.state.effect = { kind: 'reaction', text: '教学完成 · 开始自由实验', key: this.effectSeq++ }
        try { localStorage.setItem('chem.tutorialDone', '1') } catch { /* optional */ }
      }
      this.state.turn = 'ai'
      this.log('回合结束，供能 +1⚡；对手开始行动')
      this.sound('ui')
      this.commit()
      this.scheduleAi()
    } else {
      if (this.resolveRoundEnd()) return
      this.state.round++
      this.state.turn = 'player'
      this.draw('player', 2)
      this.log(`第 ${this.state.round} 轮：抽 2 张牌，供能已结算`)
      this.state.notice = '轮到你了'
      this.commit()
    }
  }

  private resolveRoundEnd(): boolean {
    if (this.state.suddenDeath) {
      const { player, ai } = this.state
      if (player.score !== ai.score) {
        this.finish(player.score > ai.score ? 'player' : 'ai', '15 轮后比分领先')
        return true
      }
      if (player.equipment.length !== ai.equipment.length) {
        this.finish(player.equipment.length > ai.equipment.length ? 'player' : 'ai', '突然死亡仍未分胜负：设备数量领先')
        return true
      }
      this.finish('player', '完全同分：按规则由先手获胜')
      return true
    }
    if (this.state.round < 15) return false
    const { player, ai } = this.state
    if (player.score !== ai.score) {
      this.finish(player.score > ai.score ? 'player' : 'ai', '15 轮结束，比分领先')
      return true
    }
    this.state.suddenDeath = true
    this.log('15 轮同分，进入突然死亡：下一次得分立即获胜')
    return false
  }

  scheduleAi() {
    this.cancelAi()
    if (this.state.phase !== 'playing' || this.state.turn !== 'ai') return
    const token = this.aiToken
    this.draw('ai', 2)
    this.commit()
    this.aiTimer = setTimeout(() => this.aiStep(token, 0), 500)
  }

  private cancelAi() {
    this.aiToken++
    if (this.aiTimer) clearTimeout(this.aiTimer)
    this.aiTimer = null
  }

  private aiStep(token: number, steps: number) {
    if (token !== this.aiToken || this.state.phase !== 'playing' || this.state.turn !== 'ai') return
    if (steps >= 18) { this.endTurn('ai'); return }

    const deliverable = this.state.orders
      .map((id, index) => ({ id, index }))
      .filter((item) => item.id && this.canDeliver(item.index, 'ai'))
      .sort((a, b) => ORDERS[b.id!].points - ORDERS[a.id!].points)[0]
    if (deliverable) {
      this.deliverOrder(deliverable.index, 'ai')
      if (this.state.phase === 'playing') this.aiTimer = setTimeout(() => this.aiStep(token, steps + 1), 420)
      return
    }

    if (this.state.difficulty !== 'beginner') {
      if (this.state.difficulty === 'hard' && steps === 0 && this.aiBuyUsefulDevice()) {
        this.aiTimer = setTimeout(() => this.aiStep(token, steps + 1), 420)
        return
      }
      const recipe = this.chooseAiRecipe()
      if (recipe && this.prepareAiRecipe(recipe)) {
        this.executeRecipe(recipe.id, 'ai')
        this.aiTimer = setTimeout(() => this.aiStep(token, steps + 1), 420)
        return
      }
      if (this.state.ai.energy >= 4 && this.state.orderDeck.length > 0 && !this.state.orders.some((_, i) => this.canDeliver(i, 'ai'))) {
        this.refreshOrder('ai')
        this.aiTimer = setTimeout(() => this.aiStep(token, steps + 1), 420)
        return
      }
    }
    this.endTurn('ai')
  }

  private outputValue(type: SubstanceId): number {
    let value = 0
    for (const id of this.state.orders) {
      if (!id) continue
      const order = ORDERS[id]
      if (order.needs[type]) value += order.points * order.needs[type]!
    }
    if (type === 'Brine') value += this.state.orders.some((id) => id === 'caustic' || id === 'cleaning') ? 5 : 0
    if (type === 'NaCl') value += 1
    return value
  }

  private chooseAiRecipe(): Recipe | null {
    const allowed = this.state.difficulty === 'hard'
      ? RECIPES
      : RECIPES.filter((recipe) => recipe.id === 'burnH' || recipe.id === 'burnC')
    const p = this.state.ai
    const combined = [...p.hand, ...p.bench]
    let best: { recipe: Recipe; score: number } | null = null
    for (const recipe of allowed) {
      if (!hasCards(combined, recipe.inputs)) continue
      if (recipe.device && !p.equipment.includes(recipe.device)) continue
      if (p.energy < this.recipeCost(recipe, 'ai')) continue
      let score = (Object.entries(recipe.outputs) as [SubstanceId, number][])
        .reduce((sum, [type, amount]) => sum + this.outputValue(type) * amount, 0)
      if (recipe.refund && p.energy <= 2) score += 2
      if (recipe.id === 'waterSplit') score -= 2
      if (!best || score > best.score) best = { recipe, score }
    }
    return best && best.score > 0 ? best.recipe : null
  }

  private prepareAiRecipe(recipe: Recipe): boolean {
    const p = this.state.ai
    if (!hasCards([...p.hand, ...p.bench], recipe.inputs)) return false
    if (!hasCards(p.bench, recipe.inputs)) {
      for (const card of [...p.bench]) {
        const neededElsewhere = (recipe.inputs[card.type] ?? 0) > p.bench.filter((c) => c.type === card.type).length - 1
        if (!neededElsewhere) this.returnToHand(card.uid, 'ai')
      }
      for (const [type, amount] of Object.entries(recipe.inputs) as [SubstanceId, number][]) {
        const onBench = p.bench.filter((card) => card.type === type).length
        for (let i = onBench; i < amount; i++) {
          const card = p.hand.find((item) => item.type === type)
          if (card) this.moveToBench(card.uid, 'ai')
        }
      }
    }
    return hasCards(p.bench, recipe.inputs)
  }

  private aiBuyUsefulDevice(): boolean {
    const wanted: DeviceId[] = []
    if (this.state.orders.some((id) => id === 'caustic' || id === 'cleaning')) wanted.push('electrolyzer', 'dissolver')
    if (this.state.orders.includes('fertilizer')) wanted.push('compressor')
    wanted.push('catalyst')
    for (const device of wanted) {
      const index = this.state.market.indexOf(device)
      if (index >= 0 && this.state.ai.energy >= index + 1 && !this.state.ai.equipment.includes(device)) {
        return this.buyDevice(index, 'ai')
      }
    }
    return false
  }

  getHint(): GameHint {
    const p = this.state.player
    const deliverable = this.state.orders
      .map((id, index) => ({ id, index }))
      .filter((item) => item.id && this.canDeliver(item.index))
      .sort((a, b) => ORDERS[b.id!].points - ORDERS[a.id!].points)[0]
    if (deliverable) {
      const order = ORDERS[deliverable.id!]
      return { kind: 'deliver', orderIndex: deliverable.index, message: `先交付「${order.name}」，立即获得 ${order.points} 分。` }
    }

    const recipeScore = (recipe: Recipe) => {
      const output = (Object.entries(recipe.outputs) as [SubstanceId, number][])
        .reduce((sum, [type, amount]) => sum + this.outputValue(type) * amount, 0)
      return output + (recipe.refund && p.energy <= 2 ? 3 : 0) + (recipe.id === 'chlorAlkali' ? 2 : 0)
    }
    const ready = RECIPES.filter((recipe) => this.recipeConditions(recipe).ready && recipeScore(recipe) > 0)
      .sort((a, b) => recipeScore(b) - recipeScore(a))[0]
    if (ready) return { kind: 'recipe', recipe: ready.id, message: `「${ready.name}」三灯已亮，执行后可得 ${formulaList(ready.outputs)}。` }

    const combined = [...p.hand, ...p.bench]
    const candidates = RECIPES.filter((recipe) => {
      if (!hasCards(combined, recipe.inputs) || recipeScore(recipe) <= 0) return false
      if (recipe.device && !p.equipment.includes(recipe.device)) return false
      return p.energy >= this.recipeCost(recipe)
    }).sort((a, b) => recipeScore(b) - recipeScore(a))

    for (const recipe of candidates) {
      const missing: Partial<Record<SubstanceId, number>> = {}
      const benchCounts = countCards(p.bench)
      for (const [type, amount] of Object.entries(recipe.inputs) as [SubstanceId, number][]) {
        const lack = amount - (benchCounts[type] ?? 0)
        if (lack > 0) missing[type] = lack
      }
      const cardUids: number[] = []
      for (const [type, amount] of Object.entries(missing) as [SubstanceId, number][]) {
        const cards = p.hand.filter((card) => card.type === type).slice(0, amount)
        cardUids.push(...cards.map((card) => card.uid))
      }
      if (p.bench.length >= 5 && cardUids.length) {
        const removable = p.bench.find((card) => (recipe.inputs[card.type] ?? 0) <= 0)
          ?? p.bench.find((card) => (benchCounts[card.type] ?? 0) > (recipe.inputs[card.type] ?? 0))
        if (removable) return { kind: 'return', cardUids: [removable.uid], message: `工作台已满，先退回 ${SUBSTANCES[removable.type].formula}，再为「${recipe.name}」腾位置。` }
      }
      if (cardUids.length) return { kind: 'place', recipe: recipe.id, cardUids, message: `为「${recipe.name}」放入 ${formulaList(missing)}，就能点亮原料条件。` }
    }

    const wanted: DeviceId[] = []
    for (const recipe of RECIPES) {
      if (recipe.device && !p.equipment.includes(recipe.device) && hasCards(combined, recipe.inputs) && recipeScore(recipe) > 0) wanted.push(recipe.device)
    }
    if (this.state.orders.some((id) => id === 'caustic' || id === 'cleaning')) wanted.push('dissolver', 'electrolyzer')
    if (this.state.orders.includes('fertilizer')) wanted.push('compressor')
    wanted.push('catalyst')
    for (const device of wanted) {
      const index = this.state.market.indexOf(device)
      if (index >= 0 && p.energy >= index && !p.equipment.includes(device)) {
        return { kind: 'buy', device, message: `购买「${DEVICES[device].name}」可打开后续工艺链，本次需要 ${index}⚡。` }
      }
    }
    if (p.energy >= 1 && this.state.orderDeck.length > 0) {
      return { kind: 'refresh', message: '当前缺少顺畅的交付链，可花 1⚡刷新最左订单，寻找更合适的路线。' }
    }
    return { kind: 'end', message: '本轮没有更高效的动作，结束回合补充 1⚡并抽 2 张元素牌。' }
  }

  /** Deterministic browser smoke-test hooks; not shown in the interface. */
  debugState() { return this.state }
  debugWin() {
    if (this.state.phase !== 'playing') this.start('standard')
    this.state.player.score = 7
    this.finish('player', '原型验证：达到 7 分')
  }
  debugLose() {
    if (this.state.phase !== 'playing') this.start('standard')
    this.state.ai.score = 7
    this.finish('ai', '原型验证：对手达到 7 分')
  }
}
