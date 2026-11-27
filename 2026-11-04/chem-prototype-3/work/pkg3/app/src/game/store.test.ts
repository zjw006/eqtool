import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ChemGame, countCards, hasCards } from './store'
import { RECIPES, TUTORIAL_STEPS, type CardInstance, type SubstanceId } from './domain'

let uid = 1000
const cards = (items: Partial<Record<SubstanceId, number>>): CardInstance[] => {
  const result: CardInstance[] = []
  for (const [type, count] of Object.entries(items) as [SubstanceId, number][]) {
    for (let i = 0; i < count; i++) result.push({ uid: uid++, type })
  }
  return result
}

describe('化学卡牌规则引擎', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('按定稿设置起手、后手补偿和公共资源', () => {
    const game = new ChemGame()
    game.start('standard')
    const s = game.debugState()
    expect(s.player.hand).toHaveLength(7)
    expect(s.ai.hand).toHaveLength(5)
    expect(s.player.energy).toBe(1)
    expect(s.ai.energy).toBe(2)
    expect(s.deck).toHaveLength(6)
    expect(s.market.filter(Boolean)).toHaveLength(3)
    expect(s.orders.filter(Boolean)).toHaveLength(3)
    expect(s.deviceDeck).toHaveLength(5)
    expect(s.orderDeck).toHaveLength(5)
    game.toTitle()
  })

  it('工作台可免费退回，且上限为 5', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    for (let i = 0; i < 5; i++) expect(game.moveToBench(s.player.hand[0].uid)).toBe(true)
    expect(s.player.bench).toHaveLength(5)
    expect(game.moveToBench(s.player.hand[0].uid)).toBe(false)
    const uid = s.player.bench[0].uid
    expect(game.returnToHand(uid)).toBe(true)
    expect(s.player.bench).toHaveLength(4)
    expect(s.player.hand.some((card) => card.uid === uid)).toBe(true)
    game.toTitle()
  })

  for (const recipe of RECIPES) {
    it(`正确执行配方：${recipe.name}`, () => {
      const game = new ChemGame()
      game.start()
      const s = game.debugState()
      s.player.bench = cards(recipe.inputs)
      s.player.hand = []
      s.player.energy = recipe.cost
      if (recipe.device) s.player.equipment = [recipe.device]
      expect(game.recipeConditions(recipe).ready).toBe(true)
      expect(game.executeRecipe(recipe.id)).toBe(true)
      expect(hasCards(s.player.hand, recipe.outputs)).toBe(true)
      expect(s.player.bench).toHaveLength(0)
      expect(s.player.energy).toBe(recipe.refund)
      game.toTitle()
    })
  }

  it('催化剂柱让所有配方能耗减 1，最低为 0', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    const recipe = RECIPES.find((item) => item.id === 'burnH')!
    s.player.bench = cards(recipe.inputs)
    s.player.equipment = ['catalyst']
    s.player.energy = 0
    expect(game.recipeCost(recipe)).toBe(0)
    expect(game.executeRecipe(recipe.id)).toBe(true)
    expect(s.player.energy).toBe(2)
    game.toTitle()
  })

  it('订单交付得分并补单，7 分立即结算', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['water', 'fuel', 'caustic']
    s.orderDeck = ['soda']
    s.player.hand = cards({ H2O: 2 })
    expect(game.deliverOrder(0)).toBe(true)
    expect(s.player.score).toBe(2)
    expect(s.orders[0]).toBe('soda')
    expect(s.player.hand).toHaveLength(0)
    const current = game.debugState()
    current.orders = ['cleaning', null, null]
    current.player.hand = cards({ NaOH: 1, Cl2: 1 })
    current.player.score = 3
    game.deliverOrder(0)
    expect(game.debugState().phase).toBe('result')
    expect(game.debugState().winner).toBe('player')
  })

  it('滑动市场按左侧牌数收费并补货', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.market = ['dissolver', 'electrolyzer', 'compressor']
    s.deviceDeck = ['catalyst']
    s.player.energy = 2
    expect(game.buyDevice(2)).toBe(true)
    expect(s.player.energy).toBe(0)
    expect(s.player.equipment).toEqual(['compressor'])
    expect(s.market).toEqual(['dissolver', 'electrolyzer', 'catalyst'])
    game.toTitle()
  })

  it('15 轮同分进入突然死亡并交还玩家回合', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.round = 15
    s.turn = 'ai'
    s.player.score = 3
    s.ai.score = 3
    game.endTurn('ai')
    expect(s.suddenDeath).toBe(true)
    expect(s.phase).toBe('playing')
    expect(s.turn).toBe('player')
    expect(s.round).toBe(16)
    game.toTitle()
  })

  it('元素牌耗尽时会洗回弃堆', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.player.hand = []
    s.deck = []
    s.discard = cards({ H2: 2 })
    s.turn = 'ai'
    game.endTurn('ai')
    expect(s.player.hand).toHaveLength(2)
    expect(s.discard).toHaveLength(0)
    expect(countCards(s.player.hand).H2).toBe(2)
    game.toTitle()
  })
})

describe('PVE 情境提示', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('优先交付最高分订单，即使已有可执行配方', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['water', 'fuel', 'cleaning']
    s.player.hand = cards({ H2O: 2, NaOH: 1, Cl2: 1 })
    s.player.bench = cards({ H2: 2, O2: 1 })
    s.player.energy = 1
    const hint = game.getHint()
    expect(hint.kind).toBe('deliver')
    expect(hint.orderIndex).toBe(2)
    expect(hint.message).toContain('4 分')
    game.toTitle()
  })

  it('优先执行已经点亮且产出有用的配方', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['water', null, null]
    s.player.hand = []
    s.player.bench = cards({ H2: 2, O2: 1 })
    s.player.energy = 1
    const hint = game.getHint()
    expect(hint.kind).toBe('recipe')
    expect(hint.recipe).toBe('burnH')
    game.toTitle()
  })

  it('推荐凑齐配方所需的具体手牌', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['water', null, null]
    s.player.hand = cards({ H2: 2, O2: 1 })
    s.player.bench = []
    s.player.energy = 1
    const hint = game.getHint()
    expect(hint.kind).toBe('place')
    expect(hint.recipe).toBe('burnH')
    expect(hint.cardUids).toHaveLength(3)
    expect(hint.cardUids?.every((uid) => s.player.hand.some((card) => card.uid === uid))).toBe(true)
    game.toTitle()
  })

  it('工作台满时先推荐退回无关原料', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['water', null, null]
    s.player.hand = cards({ O2: 1 })
    s.player.bench = cards({ H2: 2, C: 1, N2: 1, Na: 1 })
    s.player.energy = 1
    const removable = s.player.bench.find((card) => card.type === 'C')!
    const hint = game.getHint()
    expect(hint.kind).toBe('return')
    expect(hint.cardUids).toEqual([removable.uid])
    game.toTitle()
  })

  it('原料已齐但缺设备时推荐对应设备', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['caustic', null, null]
    s.market = ['dissolver', 'electrolyzer', 'compressor']
    s.player.hand = cards({ NaCl: 1 })
    s.player.bench = []
    s.player.energy = 0
    const hint = game.getHint()
    expect(hint.kind).toBe('buy')
    expect(hint.device).toBe('dissolver')
    game.toTitle()
  })

  it('没有顺畅工艺链时依次兜底刷新订单或结束回合', () => {
    const game = new ChemGame()
    game.start()
    const s = game.debugState()
    s.orders = ['water', null, null]
    s.market = [null, null, null]
    s.orderDeck = ['soda']
    s.player.hand = []
    s.player.bench = []
    s.player.energy = 1
    expect(game.getHint().kind).toBe('refresh')
    s.player.energy = 0
    expect(game.getHint().kind).toBe('end')
    game.toTitle()
  })
})

describe('全链教学', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('在一轮内真实完成 7 条配方、4 类设备与 2 张订单', () => {
    const game = new ChemGame()
    game.startTutorial()
    const initial = game.debugState()
    expect(initial.tutorialActive).toBe(true)
    expect(initial.orders.slice(0, 3)).toEqual(['caustic', 'fertilizer', 'soda'])
    expect(countCards(initial.player.hand).H2).toBe(5)
    expect(initial.deck.length + initial.player.hand.length + initial.ai.hand.length).toBe(18)

    let guard = 0
    while (game.debugState().tutorialActive && guard++ <= TUTORIAL_STEPS.length) {
      const s = game.debugState()
      const step = TUTORIAL_STEPS[s.tutorialStep]
      if (step.action === 'place') {
        const recipe = RECIPES.find((item) => item.id === step.recipe)!
        for (const [type, amount] of Object.entries(recipe.inputs) as [SubstanceId, number][]) {
          for (let i = 0; i < amount; i++) {
            const card = game.debugState().player.hand.find((item) => item.type === type)!
            expect(game.moveToBench(card.uid)).toBe(true)
          }
        }
      } else if (step.action === 'open') {
        game.openTutorialRecipes()
      } else if (step.action === 'react') {
        expect(game.executeRecipe(step.recipe!)).toBe(true)
      } else if (step.action === 'buy') {
        const index = s.market.findIndex((id) => id === step.device)
        expect(game.buyDevice(index)).toBe(true)
      } else if (step.action === 'deliver') {
        const index = s.orders.findIndex((id) => id === step.order)
        expect(game.deliverOrder(index)).toBe(true)
      } else if (step.action === 'end') {
        game.endTurn()
      }
    }
    const result = game.debugState()
    expect(guard).toBe(TUTORIAL_STEPS.length)
    expect(result.tutorialActive).toBe(false)
    expect(result.stats.reactions).toBe(7)
    expect(result.stats.devices).toBe(4)
    expect(result.stats.deliveries).toBe(2)
    expect(result.player.score).toBe(6)
    expect(result.turn).toBe('ai')
    game.toTitle()
  })

  it('可退出教学并保留自由对局', () => {
    const game = new ChemGame()
    game.startTutorial()
    game.exitTutorial()
    expect(game.debugState().tutorialActive).toBe(false)
    expect(game.debugState().phase).toBe('playing')
    expect(game.debugState().player.hand).toHaveLength(12)
    game.toTitle()
  })
})
