import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  Atom, Beaker, BookOpen, Check, ChevronRight, CircleHelp, Cpu, FlaskConical,
  Layers3, Lightbulb, PackageOpen, Pause, Play, RefreshCw, RotateCcw, ShoppingCart,
  Sparkles, TestTubes, Trophy, Volume2, VolumeX, X, Zap,
} from 'lucide-react'
import {
  audioMuted, game, speakHint, speakTutorial, startGame, stopGame, stopTutorialSpeech,
  toggleAudio, tutorialVoiceSupported,
} from '@/game/boot'
import {
  DEVICES, ORDERS, RECIPES, SUBSTANCES, TUTORIAL_STEPS, formulaList,
  type CardInstance, type DeviceId, type Difficulty, type GameHint, type OrderId,
} from '@/game/domain'

function ScorePips({ score, dark = false }: { score: number; dark?: boolean }) {
  return <div className={`score-pips ${dark ? 'dark' : ''}`} aria-label={`${score} / 7 分`}>
    {Array.from({ length: 7 }, (_, i) => <i key={i} className={i < score ? 'filled' : ''} />)}
  </div>
}

function SubstanceCard({ card, onClick, small = false, bench = false, highlight = false, hinted = false }: {
  card: CardInstance; onClick?: () => void; small?: boolean; bench?: boolean; highlight?: boolean; hinted?: boolean
}) {
  const substance = SUBSTANCES[card.type]
  return <button
    className={`substance-card ${small ? 'small' : ''} ${bench ? 'on-bench' : ''} ${highlight ? 'tutorial-target' : ''} ${hinted ? 'hint-target' : ''}`}
    style={{ '--card-color': substance.color, '--card-ink': substance.ink } as React.CSSProperties}
    onClick={onClick} aria-label={`${substance.name} ${substance.formula}${bench ? '，点击退回手牌' : '，点击放入工作台'}`}
  >
    <span className="card-tier">{substance.tier}</span>
    <span className="state-chip">{substance.state}</span>
    <strong>{substance.formula}</strong>
    <span className="substance-name">{substance.name}</span>
    {bench && <span className="return-label">退回</span>}
  </button>
}

function OrderCard({ id, index, canDeliver, onDeliver, highlight = false, hinted = false }: {
  id: OrderId | null; index: number; canDeliver: boolean; onDeliver: () => void; highlight?: boolean; hinted?: boolean
}) {
  if (!id) return <div className="order-card empty"><PackageOpen size={20} /><span>订单已清空</span></div>
  const order = ORDERS[id]
  return <button className={`order-card ${canDeliver ? 'deliverable' : ''} ${highlight ? 'tutorial-target' : ''} ${hinted ? 'hint-target' : ''}`} onClick={onDeliver} disabled={!canDeliver}>
    <span className="order-index">0{index + 1}</span>
    <span className="order-icon">{order.icon}</span>
    <strong>{order.name}</strong>
    <span className="order-needs">{formulaList(order.needs)}</span>
    <span className="order-points">+{order.points}</span>
    {canDeliver && <span className="deliver-stamp"><Check size={11} /> 可交付</span>}
  </button>
}

function DeviceIcon({ id, size = 25 }: { id: DeviceId; size?: number }) {
  if (id === 'dissolver') return <Beaker size={size} />
  if (id === 'electrolyzer') return <Zap size={size} />
  if (id === 'compressor') return <TestTubes size={size} />
  return <Sparkles size={size} />
}

function DeviceCard({ id, index, energy, onBuy, highlight = false, hinted = false }: {
  id: DeviceId | null; index: number; energy: number; onBuy: () => void; highlight?: boolean; hinted?: boolean
}) {
  if (!id) return <div className="device-card sold-out">已售罄</div>
  const device = DEVICES[id]
  return <button className={`device-card ${energy >= index ? 'affordable' : ''} ${highlight ? 'tutorial-target' : ''} ${hinted ? 'hint-target' : ''}`} onClick={onBuy} disabled={energy < index}>
    <span className="device-cost"><Zap size={10} />{index}</span>
    <span className={`device-illustration ${id}`}><DeviceIcon id={id} /></span>
    <strong>{device.name}</strong>
    <small>{device.short}</small>
  </button>
}

function TitleScreen({ onStart, onTutorial }: { onStart: (difficulty: Difficulty) => void; onTutorial: () => void }) {
  const [difficulty, setDifficulty] = useState<Difficulty>(game.getSnapshot().difficulty)
  const preview: CardInstance[] = [{ uid: -1, type: 'H2' }, { uid: -2, type: 'O2' }, { uid: -3, type: 'Cl2' }]
  const labels: Record<Difficulty, string> = { beginner: '入门', standard: '标准', hard: '困难' }
  return <main className="title-screen">
    <div className="title-topline"><span><FlaskConical size={15} /> 链式反应实验室</span><span>PROTOTYPE 0.2</span></div>
    <section className="hero">
      <div className="atom-mark"><Atom size={54} strokeWidth={1.2} /><i /><i /><i /></div>
      <p className="eyebrow">一场关于物质与选择的实验</p>
      <h1>化学卡牌</h1>
      <p className="hero-subtitle">让每一份副产物，<br />都成为下一次反应的起点。</p>
    </section>
    <div className="hero-cards" aria-hidden="true">
      {preview.map((card, i) => <div key={card.uid} style={{ '--i': i } as React.CSSProperties}><SubstanceCard card={card} /></div>)}
      <div className="reaction-line"><span>2H₂ + O₂</span><ChevronRight size={17} /><span>2H₂O + 2⚡</span></div>
    </div>
    <section className="start-panel">
      <div className="difficulty-label"><Cpu size={15} /> 选择实验助手难度</div>
      <div className="difficulty-picker">
        {(['beginner', 'standard', 'hard'] as Difficulty[]).map((level) => <button
          key={level} className={difficulty === level ? 'selected' : ''} onClick={() => setDifficulty(level)}
        >{labels[level]}</button>)}
      </div>
      <button className="primary-button start-button" onClick={() => onStart(difficulty)}>
        <Play size={19} fill="currentColor" /> 开始实验 <ChevronRight size={19} />
      </button>
      <button className="tutorial-button" onClick={onTutorial}><BookOpen size={15} /> 全链教学 <span>7 配方 · 4 设备 · 中文语音</span></button>
      <div className="feature-row"><span>7 条真实配方</span><i /> <span>公共市场</span><i /> <span>先到 7 分</span></div>
    </section>
  </main>
}

function RecipeDrawer({ onClose, hintedRecipe = null }: { onClose: () => void; hintedRecipe?: GameHint['recipe'] | null }) {
  const state = game.getSnapshot()
  const player = state.player
  const readyCount = RECIPES.filter((recipe) => game.recipeConditions(recipe).ready).length
  return <div className="modal-layer recipe-layer" onClick={onClose}>
    <section className="recipe-drawer" onClick={(event) => event.stopPropagation()}>
      <div className="drawer-handle" />
      <header><div><span className="section-kicker">REACTION MANUAL</span><h2>配方工作台</h2></div><button className="icon-button" onClick={onClose}><X size={20} /></button></header>
      <p className="drawer-intro">原料需先放入工作台。三灯全亮，即可发生反应。</p>
      <div className="recipe-list">
        {RECIPES.map((recipe) => {
          const conditions = game.recipeConditions(recipe)
          return <button key={recipe.id} className={`recipe-row ${conditions.ready ? 'ready' : ''} ${state.tutorialActive && TUTORIAL_STEPS[state.tutorialStep].action === 'react' && TUTORIAL_STEPS[state.tutorialStep].recipe === recipe.id ? 'tutorial-target' : ''} ${hintedRecipe === recipe.id ? 'hint-target' : ''}`} onClick={() => game.executeRecipe(recipe.id)} disabled={!conditions.ready}>
            <div className="recipe-main"><strong>{recipe.name}</strong><span>{recipe.note}</span><small>→ {formulaList(recipe.outputs)}{recipe.refund ? ` + ${recipe.refund}⚡` : ''}</small></div>
            <div className="condition-lights">
              <span className={conditions.material ? 'lit' : ''}><i />料</span>
              <span className={conditions.device ? 'lit' : ''}><i />备</span>
              <span className={conditions.energy ? 'lit' : ''}><i />能<sup>{conditions.cost}</sup></span>
            </div>
          </button>
        })}
      </div>
      <footer><span>{readyCount} 条配方已点亮</span><span>催化剂柱可使能耗 −1</span></footer>
      {!player.equipment.length && <div className="drawer-tip">提示：无设备配方也能完成首轮交付。</div>}
    </section>
  </div>
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return <div className="modal-layer" onClick={onClose}><section className="paper-modal help-modal" onClick={(e) => e.stopPropagation()}>
    <header><div><span className="section-kicker">FIELD NOTES</span><h2>实验员速查</h2></div><button className="icon-button" onClick={onClose}><X size={20} /></button></header>
    <div className="help-steps">
      <div><b>01</b><span><strong>抽元素，凑原料</strong>每轮抽 2 张。点手牌放入 5 格工作台，点工作台卡牌可免费退回。</span></div>
      <div><b>02</b><span><strong>用设备，跑工艺</strong>配方栏的料／备／能三灯全亮即可合成。燃烧会返还能量，副产物别急着丢。</span></div>
      <div><b>03</b><span><strong>交订单，先到 7 分</strong>产物在手牌中即可交付。公共订单、设备和牌堆都是双方争抢的资源。</span></div>
    </div>
    <div className="help-rule"><Zap size={17} /><span>每轮结束 +1⚡　·　弃单刷新 1⚡　·　15 轮后高分胜</span></div>
    <button className="secondary-button" onClick={() => { onClose(); game.startTutorial() }}><BookOpen size={16} /> 重玩全链教学</button>
    <button className="primary-button" onClick={onClose}>明白了，继续实验</button>
  </section></div>
}

function PauseModal() {
  return <div className="modal-layer"><section className="paper-modal pause-modal">
    <div className="modal-symbol"><Pause size={30} /></div><span className="section-kicker">EXPERIMENT ON HOLD</span><h2>实验已暂停</h2>
    <p>反应会等你回来。当前对局保留在此页面中。</p>
    <button className="primary-button" onClick={() => game.togglePause()}><Play size={18} /> 继续实验</button>
    <button className="secondary-button" onClick={() => game.restart()}><RotateCcw size={16} /> 重新开始</button>
    <button className="text-button" onClick={() => game.toTitle()}>返回标题</button>
  </section></div>
}

function ResultModal() {
  const state = game.getSnapshot()
  const won = state.winner === 'player'
  return <div className="modal-layer result-layer"><section className={`paper-modal result-modal ${won ? 'won' : 'lost'}`}>
    <div className="result-burst"><Trophy size={37} /></div>
    <span className="section-kicker">EXPERIMENT COMPLETE</span>
    <h2>{won ? '漂亮的产业链！' : '差一点，再试一条链'}</h2>
    <p>{state.resultReason}</p>
    <div className="final-score"><div><strong>{state.player.score}</strong><span>你的得分</span></div><i>:</i><div><strong>{state.ai.score}</strong><span>对手得分</span></div></div>
    <div className="result-stats"><span><b>{state.stats.reactions}</b> 次反应</span><span><b>{state.stats.deliveries}</b> 张订单</span><span><b>{state.stats.devices}</b> 台设备</span></div>
    <button className="primary-button" onClick={() => game.restart()}><RotateCcw size={18} /> 再做一次实验</button>
    <button className="text-button" onClick={() => game.toTitle()}>调整难度并返回</button>
  </section></div>
}

function GameScreen() {
  const state = game.getSnapshot()
  const [showRecipes, setShowRecipes] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const [hint, setHint] = useState<GameHint | null>(null)
  const [muted, setMuted] = useState(audioMuted())
  const handRef = useRef<HTMLDivElement>(null)
  const player = state.player
  const playerTurn = state.turn === 'player' && state.phase === 'playing'
  const readyRecipes = RECIPES.filter((recipe) => game.recipeConditions(recipe).ready)
  const lesson = TUTORIAL_STEPS[state.tutorialStep]
  const lessonRecipe = lesson.recipe ? RECIPES.find((recipe) => recipe.id === lesson.recipe) : null
  const lessonAction = state.tutorialActive ? lesson.action : null
  const canAnyDeliver = state.orders.some((id, index) => game.canDeliver(index) && (!state.tutorialActive || (lesson.action === 'deliver' && lesson.order === id)))
  const voiceSupported = tutorialVoiceSupported()
  const requestHint = () => {
    const nextHint = game.getHint()
    setHint(nextHint)
    if (nextHint.kind === 'recipe') setShowRecipes(true)
    if (!muted && voiceSupported) speakHint(nextHint.message)
  }
  useEffect(() => {
    setHint(null)
    if (!state.tutorialActive) stopTutorialSpeech()
  }, [state])
  useEffect(() => {
    if (hint?.kind === 'place') {
      handRef.current?.querySelector('.hint-target')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }, [hint])
  useEffect(() => {
    if (!state.tutorialActive) return
    if (lesson.action === 'react') setShowRecipes(true)
    else if (lesson.action !== 'open') setShowRecipes(false)
  }, [state.tutorialActive, state.tutorialStep])
  useEffect(() => {
    if (state.tutorialActive && lesson.action === 'place') {
      handRef.current?.querySelector('.tutorial-target')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }, [state.tutorialActive, state.tutorialStep])
  useEffect(() => {
    if (state.tutorialActive && state.phase === 'playing' && !muted) {
      speakTutorial(lesson.voice)
    } else {
      stopTutorialSpeech()
    }
    return () => stopTutorialSpeech()
  }, [state.tutorialActive, state.tutorialStep, state.phase, muted])

  return <main className={`game-screen ${playerTurn ? '' : 'ai-active'} ${state.tutorialActive ? 'has-tutorial' : ''} ${hint ? 'has-hint' : ''}`}>
    <header className="game-header">
      <div className="brand-mini"><FlaskConical size={17} /><strong>化学卡牌</strong></div>
      <div className="round-label">第 {state.round}<small>/15</small> 轮{state.suddenDeath && <b>骤死</b>}</div>
      <div className="header-actions">
        {!state.tutorialActive && <button className="hint-button" onClick={requestHint} disabled={!playerTurn} aria-label="提示" title="根据当前局面给出建议"><Lightbulb size={16} /><span>提示</span></button>}
        <button className="icon-button" onClick={() => { setMuted(toggleAudio()) }} aria-label={muted ? '开启声音' : '静音'}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        <button className="icon-button" onClick={() => game.togglePause()} aria-label="暂停"><Pause size={18} /></button>
      </div>
    </header>

    <section className="opponent-strip">
      <div className="ai-avatar"><Cpu size={19} /></div>
      <div className="opponent-meta"><span>实验助手 · {state.difficulty === 'beginner' ? '入门' : state.difficulty === 'standard' ? '标准' : '困难'}</span><ScorePips score={state.ai.score} /></div>
      <strong className="ai-score">{state.ai.score}<small>/7</small></strong>
      <span className="energy-chip"><Zap size={13} />{state.ai.energy}</span>
    </section>

    {state.tutorialActive && <section className="tutorial-coach">
      <div className="coach-step"><BookOpen size={14} /><b>{lesson.label}</b><small>{state.tutorialStep + 1}/{TUTORIAL_STEPS.length}</small></div>
      <p>{lesson.text}</p>
      <div className="coach-actions">
        <button className="voice-replay" onClick={() => speakTutorial(lesson.voice)} disabled={muted || !voiceSupported} aria-label="重播教学语音" title={!voiceSupported ? '当前浏览器不支持语音' : muted ? '请先开启声音' : '重播教学语音'}>
          {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
        </button>
        <button onClick={() => game.exitTutorial()}>退出</button>
      </div>
    </section>}

    <div className="table-scroll">
      <section className="shared-section orders-section">
        <div className="section-heading"><span><PackageOpen size={14} /> 公共订单</span><button className={hint?.kind === 'refresh' ? 'hint-target' : ''} onClick={() => game.refreshOrder()} disabled={!playerTurn || player.energy < 1 || !state.orderDeck.length}><RefreshCw size={12} /> 刷新首单 <b>1⚡</b></button></div>
        <div className="orders-row">
          {state.orders.map((id, index) => <OrderCard key={id ? `${id}-${index}` : `empty-${index}`} id={id} index={index} canDeliver={playerTurn && game.canDeliver(index) && (!state.tutorialActive || (lesson.action === 'deliver' && lesson.order === id))} onDeliver={() => game.deliverOrder(index)} highlight={lessonAction === 'deliver' && lesson.order === id} hinted={hint?.kind === 'deliver' && hint.orderIndex === index} />)}
        </div>
      </section>

      <section className="shared-section market-section">
        <div className="section-heading"><span><ShoppingCart size={14} /> 设备市场 <small>左侧更便宜</small></span><span className="deck-count"><Layers3 size={12} /> 元素 {state.deck.length}<i />弃 {state.discard.length}</span></div>
        <div className="market-row">
          {state.market.map((id, index) => <DeviceCard key={`${id}-${index}`} id={id} index={index} energy={playerTurn ? player.energy : 0} onBuy={() => game.buyDevice(index)} highlight={lessonAction === 'buy' && lesson.device === id} hinted={hint?.kind === 'buy' && hint.device === id} />)}
        </div>
        <div className="owned-devices">
          <span>我的设备</span>{player.equipment.length ? player.equipment.map((id, i) => <i key={`${id}-${i}`} title={DEVICES[id].description} className={id}><DeviceIcon id={id} size={14} />{DEVICES[id].short}</i>) : <small>尚未购置 · 左侧设备本轮免费</small>}
        </div>
      </section>

      <section className="player-section">
        <div className="player-status">
          <div className="my-score"><span>我的实验</span><strong>{player.score}<small>/7</small></strong></div>
          <ScorePips score={player.score} dark />
          <div className="my-energy"><Zap size={18} fill="currentColor" /><strong>{player.energy}</strong><span>能量</span></div>
          <button className={`end-turn-button ${lessonAction === 'end' ? 'tutorial-target' : ''} ${hint?.kind === 'end' ? 'hint-target' : ''}`} onClick={() => game.endTurn()} disabled={!playerTurn}>结束回合<ChevronRight size={15} /></button>
        </div>

        {hint && <div className="hint-panel" aria-live="polite">
          <Lightbulb size={16} />
          <span>{hint.message}</span>
          <button onClick={() => { setHint(null); stopTutorialSpeech() }} aria-label="关闭提示"><X size={13} /></button>
        </div>}

        <div className="bench-heading"><span><Beaker size={14} /> 工作台 <b>{player.bench.length}/5</b></span><small>点卡牌退回手牌</small></div>
        <div className={`workbench ${lessonAction === 'place' ? 'tutorial-soft-target' : ''}`}>
          {Array.from({ length: 5 }, (_, index) => {
            const card = player.bench[index]
            return <div className={`bench-slot ${card ? 'occupied' : ''}`} key={card?.uid ?? `slot-${index}`}>
              {card ? <SubstanceCard card={card} bench small hinted={hint?.kind === 'return' && !!hint.cardUids?.includes(card.uid)} onClick={() => game.returnToHand(card.uid)} /> : <span>{index + 1}</span>}
            </div>
          })}
        </div>

        <button className={`recipe-dock ${readyRecipes.length ? 'has-ready' : ''} ${lessonAction === 'open' ? 'tutorial-target' : ''}`} onClick={() => { game.openTutorialRecipes(); setShowRecipes(true) }}>
          <span className="recipe-dock-icon"><FlaskConical size={21} /></span>
          <span><strong>{readyRecipes.length ? `${readyRecipes.length} 条配方可反应` : '查看 7 条配方'}</strong><small>{readyRecipes.length ? readyRecipes.map((r) => r.name).join(' · ') : '料 · 备 · 能，三灯全亮即可合成'}</small></span>
          <ChevronRight size={18} />
        </button>

        <div className="hand-heading"><span>手牌 <b>{player.hand.length}</b></span><small>点按放入工作台</small><button onClick={() => setShowHelp(true)}><CircleHelp size={14} /> 规则</button></div>
        <div className="hand-scroll" ref={handRef}>
          {player.hand.map((card) => <SubstanceCard key={card.uid} card={card} small highlight={lessonAction === 'place' && !!lessonRecipe && (lessonRecipe.inputs[card.type] ?? 0) > 0} hinted={hint?.kind === 'place' && !!hint.cardUids?.includes(card.uid)} onClick={() => game.moveToBench(card.uid)} />)}
          {!player.hand.length && <div className="empty-hand">手牌已用完，结束回合抽新牌</div>}
        </div>
      </section>
    </div>

    <div className={`turn-notice ${canAnyDeliver ? 'positive' : ''}`} aria-live="polite">
      <span>{playerTurn ? state.notice || (canAnyDeliver ? '有订单可以交付' : '规划你的反应链') : '对手正在规划产业链…'}</span>
      <button onClick={() => setShowLog(!showLog)}>记录</button>
    </div>
    {showLog && <div className="game-log">{state.log.map((line, i) => <p key={`${line}-${i}`}>{line}</p>)}</div>}
    {state.effect && <div className={`effect-toast ${state.effect.kind}`} key={state.effect.key}><Sparkles size={21} /><strong>{state.effect.text}</strong></div>}
    {showRecipes && <RecipeDrawer onClose={() => setShowRecipes(false)} hintedRecipe={hint?.kind === 'recipe' ? hint.recipe : null} />}
    {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    {state.phase === 'paused' && <PauseModal />}
    {state.phase === 'result' && <ResultModal />}
  </main>
}

export default function Home() {
  const state = useSyncExternalStore(game.subscribe, game.getSnapshot, game.getSnapshot)
  useEffect(() => { startGame(); return () => stopGame() }, [])
  return <div id="game-root">{state.phase === 'title' ? <TitleScreen onStart={(level) => game.start(level)} onTutorial={() => game.startTutorial()} /> : <GameScreen />}</div>
}
