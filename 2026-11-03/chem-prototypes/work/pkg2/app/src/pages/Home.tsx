import { useEffect, useRef, useState } from "react";
import {
  ArrowRight, BookOpen, Check, ChevronLeft, FlaskConical, Lightbulb, LockKeyhole,
  Pause, Play, RotateCcw, Settings2, Shuffle, Sparkles, Star, Volume2, VolumeX, X,
} from "lucide-react";
import { startGame, stopGame } from "@/game/boot";
import type { AudioSystem } from "@/game/audio";
import type { SpeechSystem } from "@/game/speech";
import { CHAPTERS, LEVELS, getLevel, scoreFor, starFor, tokenSpec } from "@/game/chemistry";
import {
  BOARD_SIZE, createBoard, findRecipeLine, isOrthogonalPath, resolveSelection, selectionMatches,
  type BoardTile,
} from "@/game/board";
import { completeLevel, loadProgress, saveProgress, totalScore, type PlayerProgress } from "@/game/progress";

type Screen = "title" | "chapters" | "game";
type Overlay = "pause" | "codex" | "settlement" | "settings" | null;
type Phase = "idle" | "resolving" | "falling";

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return <span className="stars" aria-label={`${value} 星`}>
    {[1, 2, 3].map((star) => <Star key={star} size={size} strokeWidth={1.6} className={star <= value ? "star filled" : "star"} />)}
  </span>;
}

function ChapterSign({ chapter, small = false }: { chapter: number; small?: boolean }) {
  const data = CHAPTERS[chapter - 1];
  return <span className={`chapter-sign ${data.color} ${small ? "small" : ""}`}>
    <i />{small ? `第 ${chapter} 章` : data.name}
  </span>;
}

function MoleculeEmblem() {
  return <svg className="molecule-emblem" viewBox="0 0 280 210" role="img" aria-label="分子结构示意图">
    <g className="emblem-bonds" fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M65 132L121 78L192 105L218 48M121 78L145 24M121 78L93 36M65 132L117 174L192 105M117 174L181 176L192 105" />
      <path className="dash-bond" d="M65 132L28 79L93 36M181 176L239 145L218 48" />
    </g>
    {[[65,132,24],[121,78,32],[192,105,27],[218,48,17],[145,24,13],[93,36,16],[28,79,12],[117,174,19],[181,176,14],[239,145,18]].map(([cx,cy,r], i) =>
      <g key={i} className={`emblem-atom atom-${i}`}><circle cx={cx} cy={cy} r={r} fill="var(--paper)" stroke="currentColor" strokeWidth="1.5" /><circle cx={cx} cy={cy} r="2.2" fill="currentColor" /></g>)}
  </svg>;
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("title");
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [codexReturn, setCodexReturn] = useState<Overlay>(null);
  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const [muted, setMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [levelId, setLevelId] = useState(1);
  const [board, setBoard] = useState<BoardTile[]>(() => createBoard(getLevel(1), getLevel(1).formulas[0], 1009));
  const [targetIndex, setTargetIndex] = useState(0);
  const [judgements, setJudgements] = useState(0);
  const [selection, setSelection] = useState<number[]>([]);
  const [errorCells, setErrorCells] = useState<number[]>([]);
  const [hintPath, setHintPath] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [shuffles, setShuffles] = useState(3);
  const [settlementStars, setSettlementStars] = useState(3);
  const [chapterIntro, setChapterIntro] = useState<number | null>(null);

  const audioRef = useRef<AudioSystem | null>(null);
  const speechRef = useRef<SpeechSystem | null>(null);
  const boardRef = useRef(board);
  const selectionRef = useRef<number[]>([]);
  const phaseRef = useRef<Phase>(phase);
  const overlayRef = useRef<Overlay>(overlay);
  const screenRef = useRef<Screen>(screen);
  const timersRef = useRef<number[]>([]);
  const hintTimerRef = useRef<number | null>(null);

  const level = getLevel(levelId);
  const target = level.formulas[targetIndex] ?? level.formulas[0];
  const predictedStars = starFor(judgements, level.formulas.length);
  const currentChapter = CHAPTERS[level.chapter - 1];

  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { overlayRef.current = overlay; }, [overlay]);
  useEffect(() => { screenRef.current = screen; }, [screen]);

  const updateSelection = (next: number[]) => {
    selectionRef.current = next;
    setSelection(next);
  };

  const clearTimers = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  };
  const schedule = (callback: () => void, delay: number) => {
    const timer = window.setTimeout(callback, delay);
    timersRef.current.push(timer);
  };
  const clearHint = () => {
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    hintTimerRef.current = null;
    setHintPath([]);
  };

  useEffect(() => {
    const systems = startGame();
    audioRef.current = systems.audio;
    speechRef.current = systems.speech;
    setMuted(systems.audio.muted);
    setVoiceEnabled(systems.speech.enabled);
    return () => {
      clearTimers();
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
      stopGame();
      audioRef.current = null;
      speechRef.current = null;
    };
  }, []);

  const beginLevel = (id: number) => {
    clearTimers();
    clearHint();
    speechRef.current?.cancel();
    const nextLevel = getLevel(id);
    const nextBoard = createBoard(nextLevel, nextLevel.formulas[0], id * 1009 + 17);
    setLevelId(id);
    setBoard(nextBoard);
    boardRef.current = nextBoard;
    setTargetIndex(0);
    setJudgements(0);
    updateSelection([]);
    setErrorCells([]);
    setShuffles(3);
    setPhase("idle");
    phaseRef.current = "idle";
    setOverlay(null);
    setScreen("game");
    let seenChapter: string | null = null;
    try { seenChapter = sessionStorage.getItem(`chem-chapter-${nextLevel.chapter}`); } catch { /* storage may be unavailable */ }
    setChapterIntro(seenChapter ? null : nextLevel.chapter);
    if (!seenChapter) {
      try { sessionStorage.setItem(`chem-chapter-${nextLevel.chapter}`, "1"); } catch { /* storage may be unavailable */ }
      schedule(() => setChapterIntro(null), 1500);
    }
    const nextProgress = { ...progress, currentLevel: id };
    setProgress(nextProgress);
    saveProgress(nextProgress);
    audioRef.current?.ui();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Space" && screenRef.current === "title" && !overlayRef.current) {
        event.preventDefault();
        beginLevel(progress.currentLevel);
      }
      if (event.code === "Escape" && screenRef.current === "game") {
        event.preventDefault();
        if (overlayRef.current === "codex") setOverlay(codexReturn);
        else if (overlayRef.current === "settings") setOverlay(null);
        else if (overlayRef.current === "settlement") return;
        else if (phaseRef.current === "idle") setOverlay(overlayRef.current === "pause" ? null : "pause");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [progress, codexReturn]);

  const finishLevel = (finalJudgements: number) => {
    const stars = starFor(finalJudgements, level.formulas.length);
    const nextProgress = completeLevel(progress, levelId, stars);
    setProgress(nextProgress);
    setSettlementStars(stars);
    setPhase("idle");
    phaseRef.current = "idle";
    setOverlay("settlement");
    audioRef.current?.stars(stars);
    schedule(() => audioRef.current?.unlockCodex(), 420);
    schedule(() => speechRef.current?.speak(level.molecule, level.fact), 720);
  };

  const judgeSelection = () => {
    const picked = selectionRef.current;
    if (!picked.length || phaseRef.current !== "idle" || overlayRef.current) return;
    const nextJudgements = judgements + 1;
    const oldRating = starFor(judgements, level.formulas.length);
    const newRating = starFor(nextJudgements, level.formulas.length);
    setJudgements(nextJudgements);
    if (newRating < oldRating) audioRef.current?.ratingDrop();

    if (selectionMatches(boardRef.current, picked, target)) {
      setPhase("resolving");
      phaseRef.current = "resolving";
      audioRef.current?.bond(picked.length, tokenSpec(boardRef.current[picked[0]].token).kind);
      audioRef.current?.success();
      schedule(() => {
        const nextIndex = targetIndex + 1;
        const isFinal = nextIndex >= level.formulas.length;
        const seed = levelId * 1009 + nextJudgements * 97 + nextIndex * 31 + (3 - shuffles) * 100003;
        const nextBoard = resolveSelection(boardRef.current, picked, level, isFinal ? null : level.formulas[nextIndex], seed);
        setBoard(nextBoard);
        boardRef.current = nextBoard;
        setTargetIndex(nextIndex);
        updateSelection([]);
        setPhase("falling");
        phaseRef.current = "falling";
        audioRef.current?.fall();
        schedule(() => {
          if (isFinal) finishLevel(nextJudgements);
          else {
            setPhase("idle");
            phaseRef.current = "idle";
          }
        }, 390);
      }, 540);
    } else {
      setErrorCells(picked);
      updateSelection([]);
      setPhase("resolving");
      phaseRef.current = "resolving";
      audioRef.current?.error();
      schedule(() => {
        setErrorCells([]);
        setPhase("idle");
        phaseRef.current = "idle";
      }, 260);
    }
  };

  const cellAtPoint = (x: number, y: number): number | null => {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-cell-index]");
    if (!element) return null;
    const index = Number(element.dataset.cellIndex);
    return Number.isInteger(index) ? index : null;
  };

  const onBoardPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || phaseRef.current !== "idle" || overlayRef.current) return;
    const index = cellAtPoint(event.clientX, event.clientY);
    if (index === null) return;
    event.preventDefault();
    clearHint();
    event.currentTarget.setPointerCapture(event.pointerId);
    updateSelection([index]);
    audioRef.current?.select();
  };

  const onBoardPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const picked = selectionRef.current;
    if (!picked.length || phaseRef.current !== "idle") return;
    event.preventDefault();
    const index = cellAtPoint(event.clientX, event.clientY);
    if (index === null || index === picked[picked.length - 1]) return;
    if (picked.length > 1 && index === picked[picked.length - 2]) {
      updateSelection(picked.slice(0, -1));
      audioRef.current?.backtrack();
      return;
    }
    if (picked.includes(index)) return;
    const next = [...picked, index];
    if (!isOrthogonalPath(next)) return;
    updateSelection(next);
    const kind = tokenSpec(boardRef.current[index].token).kind;
    if (kind === "atom") audioRef.current?.select();
    else audioRef.current?.bond(1, kind);
  };

  const onBoardPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    judgeSelection();
  };

  const onBoardPointerCancel = () => updateSelection([]);

  const showHint = () => {
    if (phaseRef.current !== "idle" || overlayRef.current) return;
    const path = findRecipeLine(boardRef.current, target);
    if (!path) return;
    clearHint();
    setHintPath(path);
    audioRef.current?.ui();
    hintTimerRef.current = window.setTimeout(() => {
      setHintPath([]);
      hintTimerRef.current = null;
    }, 2200);
  };

  const reshuffleBoard = () => {
    if (shuffles <= 0 || phaseRef.current !== "idle" || overlayRef.current) return;
    clearHint();
    updateSelection([]);
    setPhase("resolving");
    phaseRef.current = "resolving";
    audioRef.current?.shuffle();
    schedule(() => {
      const revision = 4 - shuffles;
      const nextBoard = createBoard(level, target, levelId * 1009 + revision * 7919 + judgements * 43);
      setBoard(nextBoard);
      boardRef.current = nextBoard;
      setShuffles((count) => count - 1);
      setPhase("falling");
      phaseRef.current = "falling";
      schedule(() => {
        setPhase("idle");
        phaseRef.current = "idle";
      }, 330);
    }, 160);
  };

  const openCodex = () => {
    setCodexReturn(overlay === "settlement" ? "settlement" : overlay === "pause" ? "pause" : null);
    setOverlay("codex");
    audioRef.current?.ui();
  };

  const toggleMute = () => {
    const next = audioRef.current?.toggleMute() ?? false;
    setMuted(next);
  };

  const toggleVoice = () => {
    const next = speechRef.current?.toggle() ?? false;
    setVoiceEnabled(next);
  };

  const remainingText = predictedStars === 3
    ? `${Math.max(0, level.formulas.length + 2 - judgements)} 次内可获 3★`
    : predictedStars === 2
      ? `${Math.max(0, level.formulas.length + 6 - judgements)} 次内可获 2★`
      : "完成即得 1★";

  const bondPoints = selection.map((index) => {
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    return `${((col + 0.5) / BOARD_SIZE) * 100},${((row + 0.5) / BOARD_SIZE) * 100}`;
  }).join(" ");
  const hintBondPoints = hintPath.map((index) => {
    const row = Math.floor(index / BOARD_SIZE);
    const col = index % BOARD_SIZE;
    return `${((col + 0.5) / BOARD_SIZE) * 100},${((row + 0.5) / BOARD_SIZE) * 100}`;
  }).join(" ");
  const turnPoints = selection.flatMap((index, i) => {
    if (i === 0 || i === selection.length - 1) return [];
    const previous = selection[i - 1];
    const next = selection[i + 1];
    const incomingRow = Math.floor(index / BOARD_SIZE) - Math.floor(previous / BOARD_SIZE);
    const incomingCol = (index % BOARD_SIZE) - (previous % BOARD_SIZE);
    const outgoingRow = Math.floor(next / BOARD_SIZE) - Math.floor(index / BOARD_SIZE);
    const outgoingCol = (next % BOARD_SIZE) - (index % BOARD_SIZE);
    if (incomingRow === outgoingRow && incomingCol === outgoingCol) return [];
    return [{
      x: ((index % BOARD_SIZE + 0.5) / BOARD_SIZE) * 100,
      y: ((Math.floor(index / BOARD_SIZE) + 0.5) / BOARD_SIZE) * 100,
    }];
  });

  const collectedCount = Object.keys(progress.stars).filter((key) => Number(progress.stars[key]) > 0).length;

  return <main id="game-root" className="chem-app">
    <div className="paper-grain" aria-hidden="true" />

    {screen === "title" && <section className="title-screen screen" data-screen="title">
      <header className="title-header"><span>MOLECULAR LAB</span><span>NO. 030</span></header>
      <div className="title-emblem-wrap"><MoleculeEmblem /><span className="specimen-note">样品 · 分子与晶体</span></div>
      <div className="title-copy">
        <p className="eyebrow">黑白实验台 · 化学连线合成</p>
        <h1>化学分子<br />合成</h1>
        <p className="title-subtitle">连接元素，让分子显现。</p>
      </div>
      <div className="title-actions">
        <button className="primary-button start-button" onClick={() => beginLevel(progress.currentLevel)}>
          <span>{progress.currentLevel > 1 ? `继续 · 第 ${progress.currentLevel} 关` : "开始实验"}</span><ArrowRight size={19} />
        </button>
        <div className="title-secondary-row">
          <button className="text-button" onClick={() => { setScreen("chapters"); audioRef.current?.ui(); }}><FlaskConical size={17} />章节与关卡</button>
          <button className="text-button" onClick={openCodex}><BookOpen size={17} />分子图鉴 <span>{collectedCount}/30</span></button>
        </div>
      </div>
      <footer className="title-footer"><span>30 关 · 6 章 · 无限尝试</span><span>实验记录仅存于此浏览器</span></footer>
    </section>}

    {screen === "chapters" && <section className="chapter-screen screen" data-screen="chapters">
      <header className="page-header">
        <button className="icon-button" aria-label="返回首页" onClick={() => setScreen("title")}><ChevronLeft size={21} /></button>
        <div><p className="eyebrow">实验档案</p><h2>章节与关卡</h2></div>
        <div className="score-block"><b>{totalScore(progress)}</b><span>总分</span></div>
      </header>
      <div className="chapter-list">
        {CHAPTERS.map((chapter) => <section className="chapter-group" key={chapter.id}>
          <div className="chapter-group-heading"><ChapterSign chapter={chapter.id} /><span>{chapter.range}</span></div>
          <div className="level-grid">
            {LEVELS.filter((item) => item.chapter === chapter.id).map((item) => {
              const unlocked = item.id <= progress.unlocked;
              const stars = Number(progress.stars[String(item.id)]) || 0;
              return <button key={item.id} className={`level-button ${stars ? "completed" : ""} ${item.id === progress.currentLevel ? "current" : ""}`}
                disabled={!unlocked} onClick={() => beginLevel(item.id)} aria-label={unlocked ? `第 ${item.id} 关 ${item.name}` : `第 ${item.id} 关未解锁`}>
                <span className="level-number">{String(item.id).padStart(2, "0")}</span>
                <span className="level-name">{unlocked ? item.name : "未解锁"}</span>
                {unlocked ? <Stars value={stars} size={11} /> : <LockKeyhole size={13} />}
              </button>;
            })}
          </div>
        </section>)}
      </div>
    </section>}

    {screen === "game" && <section className={`game-screen screen chapter-${currentChapter.color}`} data-screen="game" data-level={levelId} data-target={target.formula}>
      <header className="game-header">
        <button className="icon-button" aria-label="暂停" disabled={phase !== "idle"} onClick={() => setOverlay("pause")}><Pause size={18} /></button>
        <div className="level-heading"><span>第 {String(levelId).padStart(2, "0")} 关</span><b>{level.name}</b></div>
        <div className="score-block compact"><b>{totalScore(progress)}</b><span>总分</span></div>
      </header>

      <section className="formula-status" aria-label="本关公式序列">
        <i className="chapter-color-tag" />
        <div className="formula-track">
          {level.formulas.map((formula, index) => <span key={formula.formula} className={`formula-chip ${index < targetIndex ? "done" : ""} ${index === targetIndex ? "current" : ""}`}>
            {index < targetIndex && <Check size={12} />}{formula.formula}{index === level.formulas.length - 1 && <b>★</b>}
          </span>)}
        </div>
      </section>

      <section className="rating-strip">
        <span className="judgement-count">判定 <b>{judgements}</b></span>
        <div className="rating-prediction"><Stars value={predictedStars} size={14} /><span>{remainingText}</span></div>
      </section>

      <section className={`sequence-strip ${errorCells.length ? "error" : ""}`} aria-live="polite">
        {selection.length ? <div className="sequence-tokens">{selection.map((index, i) => <span key={`${index}-${i}`}>{tokenSpec(board[index]?.token ?? "").label}</span>)}</div>
          : <span className="sequence-placeholder">{phase === "resolving" && !errorCells.length ? "正在成键…" : "按住原料，沿直线滑动"}</span>}
      </section>

      <section className="board-area">
        {chapterIntro && <div className="chapter-intro"><ChapterSign chapter={chapterIntro} /><b>{currentChapter.name}</b><span>{currentChapter.range}</span></div>}
        <div className={`board-shell phase-${phase} ${errorCells.length ? "has-error" : ""}`}>
          <div className="board" role="grid" aria-label="7 乘 7 化学原料棋盘"
            onPointerDown={onBoardPointerDown} onPointerMove={onBoardPointerMove}
            onPointerUp={onBoardPointerUp} onPointerCancel={onBoardPointerCancel}>
            {board.map((tile, index) => {
              const spec = tokenSpec(tile.token);
              const selected = selection.includes(index);
              const error = errorCells.includes(index);
              const hinted = hintPath.includes(index);
              return <button type="button" tabIndex={-1} role="gridcell" aria-label={spec.label} key={tile.id}
                data-cell-index={index} data-token={tile.token}
                className={`cell kind-${spec.kind} ${selected ? "selected" : ""} ${error ? "error" : ""} ${hinted ? "hinted" : ""}`}
                style={{ "--stagger": `${(index % BOARD_SIZE) * 20}ms` } as React.CSSProperties}>
                <span className="sample-ring" />
                <span className="cell-label">{spec.label}</span>
                {spec.kind === "group" && <i className="group-dot" />}
                {spec.kind === "molecule" && <i className="crystal-corner" />}
              </button>;
            })}
            {hintPath.length > 1 && <svg className="hint-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={hintBondPoints} fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2.5 2.5" vectorEffect="non-scaling-stroke" />
            </svg>}
            {selection.length > 1 && <svg className="bond-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polyline points={bondPoints} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
            </svg>}
            {turnPoints.length > 0 && <svg className="turn-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {turnPoints.map((point, index) => <circle key={index} className="turn-node" cx={point.x} cy={point.y} r="0.48" fill="currentColor" stroke="var(--paper)" strokeWidth="0.2" />)}
            </svg>}
          </div>
        </div>
        {levelId === 1 && targetIndex === 0 && judgements === 0 && <div className="tutorial-hint"><span>01</span>按住 H，横向滑过另一个 H，松手合成 H₂</div>}
      </section>

      <footer className="tool-bar">
        <button className="tool-button" onClick={reshuffleBoard} disabled={!shuffles || phase !== "idle"}><Shuffle size={18} /><span>重排棋盘</span><b>×{shuffles}</b></button>
        <button className="tool-button hint-button" onClick={showHint} disabled={phase !== "idle"}><Lightbulb size={18} /><span>连线提示</span></button>
        <button className="tool-settings" aria-label="声音与朗读设置" onClick={() => setOverlay("settings")}><Settings2 size={16} /><span>横竖折线</span></button>
        <button className="tool-button" onClick={openCodex}><BookOpen size={18} /><span>图鉴</span><b>{collectedCount}/30</b></button>
      </footer>
    </section>}

    {overlay === "pause" && <div className="overlay" data-overlay="pause">
      <button className="scrim" aria-label="继续游戏" onClick={() => setOverlay(null)} />
      <section className="bottom-sheet pause-sheet">
        <div className="sheet-handle" />
        <header className="sheet-header"><div><p className="eyebrow">第 {levelId} 关 · {level.name}</p><h2>实验暂停</h2></div><button className="icon-button" aria-label="继续" onClick={() => setOverlay(null)}><X size={20} /></button></header>
        <div className="pause-formula"><span>当前目标</span><b>{target.formula}</b></div>
        <button className="primary-button" onClick={() => setOverlay(null)}><Play size={18} />继续实验</button>
        <div className="sheet-action-grid">
          <button className="secondary-button" onClick={() => beginLevel(levelId)}><RotateCcw size={17} />重新开始</button>
          <button className="secondary-button" onClick={toggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}{muted ? "开启声音" : "关闭声音"}</button>
        </div>
        <button className="text-button centered" onClick={() => { setOverlay(null); setScreen("chapters"); }}><FlaskConical size={17} />返回章节与关卡</button>
      </section>
    </div>}

    {overlay === "settings" && <div className="overlay" data-overlay="settings">
      <button className="scrim" aria-label="关闭设置" onClick={() => setOverlay(null)} />
      <section className="bottom-sheet settings-sheet">
        <div className="sheet-handle" />
        <header className="sheet-header"><div><p className="eyebrow">LAB PREFERENCES</p><h2>声音与朗读</h2></div><button className="icon-button" aria-label="关闭设置" onClick={() => setOverlay(null)}><X size={20} /></button></header>
        <button className="setting-row" onClick={toggleMute}>
          <span className="setting-icon">{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</span>
          <span><b>实验音效</b><small>选格、成键与结算反馈</small></span><i className={`switch ${!muted ? "on" : ""}`}><u /></i>
        </button>
        <button className="setting-row" onClick={toggleVoice}>
          <span className="setting-icon"><BookOpen size={19} /></span>
          <span><b>语音朗读</b><small>结算自动朗读，图鉴点按重播</small></span><i className={`switch ${voiceEnabled ? "on" : ""}`}><u /></i>
        </button>
        <p className="settings-note">选路规则：横竖折线 · 边相邻 · 不重复 · 回划撤销</p>
      </section>
    </div>}

    {overlay === "settlement" && <div className="overlay settlement-overlay" data-overlay="settlement">
      <div className="scrim" />
      <section className="bottom-sheet settlement-sheet">
        <div className="sheet-handle" />
        <div className="settlement-kicker"><ChapterSign chapter={level.chapter} small /><span>第 {String(levelId).padStart(2, "0")} 关 · 合成完成</span></div>
        <div className="molecule-card">
          <span className="card-index">MOLECULE / {String(levelId).padStart(2, "0")}</span>
          <h2>{level.formulas[level.formulas.length - 1].formula}</h2>
          <h3>{level.molecule}</h3>
          <div className="settlement-stars"><Stars value={settlementStars} size={28} /></div>
          <p>{level.fact}</p>
          <span className="codex-unlocked"><Sparkles size={14} />已收入图鉴</span>
        </div>
        <div className="score-award"><span>本关评价得分</span><b>+{scoreFor(settlementStars)}</b></div>
        <button className="primary-button" onClick={() => levelId < LEVELS.length ? beginLevel(levelId + 1) : (setOverlay(null), setScreen("chapters"))}>
          {levelId < LEVELS.length ? `下一关 · ${getLevel(levelId + 1).name}` : "完成战役 · 查看章节"}<ArrowRight size={18} />
        </button>
        <button className="secondary-button full-width" onClick={openCodex}><BookOpen size={17} />查看分子图鉴</button>
      </section>
    </div>}

    {overlay === "codex" && <div className="overlay" data-overlay="codex">
      <button className="scrim" aria-label="关闭图鉴" onClick={() => setOverlay(codexReturn)} />
      <section className="bottom-sheet codex-sheet">
        <div className="sheet-handle" />
        <header className="sheet-header codex-header">
          <div><p className="eyebrow">MOLECULE ARCHIVE</p><h2>分子图鉴</h2></div>
          <div className="codex-count"><b>{collectedCount}</b><span>/ 30</span></div>
          <button className="icon-button" aria-label="关闭图鉴" onClick={() => setOverlay(codexReturn)}><X size={20} /></button>
        </header>
        <div className="codex-scroll">
          {CHAPTERS.map((chapter) => <section className="codex-chapter" key={chapter.id}>
            <div className="codex-chapter-title"><ChapterSign chapter={chapter.id} small /><span>{chapter.name}</span></div>
            <div className="codex-grid">
              {LEVELS.filter((item) => item.chapter === chapter.id).map((item) => {
                const stars = Number(progress.stars[String(item.id)]) || 0;
                const unlocked = stars > 0;
                return <button type="button" disabled={!unlocked} aria-label={unlocked ? `重播 ${item.molecule} 图鉴朗读` : `第 ${item.id} 关未解锁`}
                  onClick={() => unlocked && speechRef.current?.speak(item.molecule, item.fact)}
                  className={`codex-card ${unlocked ? "unlocked" : "locked"}`} key={item.id}>
                  {unlocked ? <>
                    <Volume2 className="codex-voice-icon" size={10} />
                    <span className="codex-formula">{item.formulas[item.formulas.length - 1].formula}</span>
                    <span className="codex-name">{item.molecule}</span>
                    <Stars value={stars} size={10} />
                    {item.id >= 26 && item.id <= 28 && Boolean(progress.stars["1"]) && <i className="molecule-available">H₂O 块可用</i>}
                  </> : <><LockKeyhole size={13} /><span>第 {item.id} 关 · ?</span></>}
                </button>;
              })}
            </div>
          </section>)}
        </div>
        <p className="codex-footnote">完成压轴分子即可收藏 · 第 26 关起，水分子将反哺晶体合成</p>
      </section>
    </div>}

    <div className="rotate-notice"><RotateCcw size={28} /><b>请旋转手机</b><span>化学实验台仅支持竖屏操作</span></div>
  </main>;
}
