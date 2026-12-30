import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, X, Zap, Info, Sparkles, Flame } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { formatMoney, getCardTier, getFloorDef } from '../data/casinoData';
import { spinSlotMachine, type SlotSpinOutcome } from '../engine/slotEngine';
import type {
  CelebrationPayload,
  JackpotTier,
  PlayerSaveState,
  SlotMachineDef,
  SlotSymbolDef,
} from '../types/casino';
import { BonusBoardModal } from './BonusBoardModal';

interface SlotMachineModalProps {
  machine: SlotMachineDef;
  state: PlayerSaveState;
  onPlaceWager: (amount: number, gameId: string, isSlot: boolean) => boolean;
  onRecordPayout: (
    payout: number,
    wagered: number,
    opts?: { jackpotTier?: JackpotTier; isBonusBoard?: boolean; skipFloorScale?: boolean }
  ) => void;
  onCelebrate: () => void;
  onGrandCelebration: (payload: Omit<CelebrationPayload, 'id'>) => void;
  onClose: () => void;
}

const PAYLINE_COLORS = [
  '#ff2e93',
  '#00f5ff',
  '#ffd700',
  '#38ff8c',
  '#ff8a00',
  '#c066ff',
  '#ff4d6d',
  '#66e3ff',
];

export const SlotMachineModal: React.FC<SlotMachineModalProps> = ({
  machine,
  state,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
  onGrandCelebration,
  onClose,
}) => {
  const tier = getCardTier(state.lifetimeCompPoints);
  const floorDef = getFloorDef(state.currentFloor);
  const isHotMachine = state.hotGameId === machine.id && state.hotGameSpinsLeft > 0;

  const scaledBets = useMemo(
    () => machine.betOptions.map((b) => Math.floor(b * tier.maxBetMultiplier)),
    [machine.betOptions, tier.maxBetMultiplier]
  );

  const [linesIdx, setLinesIdx] = useState(machine.lineOptions.length - 1);
  const [betIdx, setBetIdx] = useState(Math.min(2, scaledBets.length - 1));
  const [spinning, setSpinning] = useState(false);
  const [leverPulled, setLeverPulled] = useState(false);
  const [stoppedReels, setStoppedReels] = useState<number>(machine.reels);
  const [justSlammedReel, setJustSlammedReel] = useState<number>(-1);
  const [turbo, setTurbo] = useState(state.settings.turboDefault);
  const [autoSpins, setAutoSpins] = useState(0);
  const [showPaytable, setShowPaytable] = useState(false);
  const [bonusCharge, setBonusCharge] = useState(28);
  const [activeBonusBet, setActiveBonusBet] = useState<number | null>(null);
  const [banner, setBanner] = useState<{ title: string; amount: number; tone: string } | null>(
    null
  );

  const [grid, setGrid] = useState<SlotSymbolDef[][]>(() =>
    Array.from({ length: machine.reels }, (_, c) =>
      Array.from(
        { length: machine.rows },
        (_, r) => machine.symbols[(c + r * 2) % machine.symbols.length]
      )
    )
  );
  const [lastOutcome, setLastOutcome] = useState<SlotSpinOutcome | null>(null);

  // Build long fast-scrolling dummy reel strip per reel so spinning looks genuinely fast & physical!
  const spinStrips = useMemo(() => {
    return Array.from({ length: machine.reels }, (_, c) =>
      Array.from(
        { length: 14 },
        (_, idx) => machine.symbols[(c * 3 + idx) % machine.symbols.length]
      )
    );
  }, [machine]);

  const activeLines = machine.lineOptions[linesIdx] ?? machine.maxLines;
  const betPerLine = scaledBets[betIdx] ?? scaledBets[0];
  const totalBet = activeLines * betPerLine;

  const spinRef = useRef<() => void>(() => {});
  const tickIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (spinning || activeBonusBet !== null) return;
    if (state.credits < totalBet) {
      setAutoSpins(0);
      setBanner({
        title: 'LOW CREDITS — LOWER BET OR CLAIM MEMBERS CARD RELOAD!',
        amount: 0,
        tone: 'pink',
      });
      return;
    }

    const paid = onPlaceWager(totalBet, machine.id, true);
    if (!paid) return;

    // Yank physical chrome pull lever!
    setLeverPulled(true);
    window.setTimeout(() => setLeverPulled(false), 360);

    casinoAudio.playLeverPull();
    setSpinning(true);
    setStoppedReels(0);
    setJustSlammedReel(-1);
    setBanner(null);
    setLastOutcome(null);

    // Rapid mechanical reel whirr ticks while spinning!
    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    tickIntervalRef.current = window.setInterval(() => {
      casinoAudio.playReelTick();
    }, turbo ? 55 : 75);

    const outcome = spinSlotMachine(
      machine,
      activeLines,
      betPerLine,
      state.jackpots,
      bonusCharge,
      state.ownedPerks,
      isHotMachine
    );

    // Hard staggered mechanical stops (Reel 1..5 slamming into lock!)
    const baseDelay = turbo ? 260 : 580;
    const stepDelay = turbo ? 130 : 280;

    for (let r = 0; r < machine.reels; r++) {
      window.setTimeout(() => {
        casinoAudio.playReelStop(r);
        setGrid((prev) => {
          const next = [...prev];
          next[r] = outcome.grid[r];
          return next;
        });
        setStoppedReels(r + 1);
        setJustSlammedReel(r);
        if (state.settings.hapticsEnabled && navigator.vibrate) {
          navigator.vibrate(18);
        }
      }, baseDelay + r * stepDelay);
    }

    const finishMs = baseDelay + machine.reels * stepDelay + 140;
    window.setTimeout(() => {
      if (tickIntervalRef.current) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
      setLastOutcome(outcome);
      setSpinning(false);
      setJustSlammedReel(-1);

      const floorScaledWin = Math.floor(outcome.totalPayout * floorDef.payoutMultiplier);

      if (outcome.totalPayout > 0 || outcome.jackpotHit) {
        onRecordPayout(outcome.totalPayout, totalBet, {
          jackpotTier: outcome.jackpotHit?.tier,
        });
        if (outcome.jackpotHit) {
          casinoAudio.playWin('jackpot');
          onCelebrate();
          setAutoSpins(0);
          onGrandCelebration({
            kind: 'jackpot',
            badge: `🚨 ${outcome.jackpotHit.tier.toUpperCase()} JACKPOT!`,
            title: `${machine.name.toUpperCase()} JACKPOT!`,
            subtitle: `Floor ${floorDef.floor} (${floorDef.payoutMultiplier}x) • Bells & Sirens going wild!`,
            amount: floorScaledWin,
          });
        } else if (floorScaledWin >= totalBet * 14) {
          casinoAudio.playWin('mega');
          onCelebrate();
          setAutoSpins(0);
          onGrandCelebration({
            kind: 'mega_win',
            badge: '🔥 MEGA SUPER WIN! 🔥',
            title: `${outcome.winningLines.length} WINNING LINES EXPLOSION!`,
            subtitle: `${machine.name} • Floor ${floorDef.floor} (${floorDef.payoutMultiplier}x Scale)`,
            amount: floorScaledWin,
          });
        } else if (floorScaledWin >= totalBet * 4) {
          casinoAudio.playWin('big');
          setBanner({ title: '✨ BIG WIN! ✨', amount: floorScaledWin, tone: 'cyan' });
        } else {
          casinoAudio.playWin('small');
          setBanner({ title: 'WINNER!', amount: floorScaledWin, tone: 'green' });
        }
      } else {
        onRecordPayout(0, totalBet);
      }

      if (outcome.triggerBonusBoard) {
        casinoAudio.playBonusTrigger();
        setBonusCharge(0);
        setAutoSpins(0);
        window.setTimeout(() => {
          setActiveBonusBet(totalBet);
        }, 560);
      } else {
        setBonusCharge((c) => Math.min(99, c + outcome.bonusChargeAdded));
      }
    }, finishMs);
  };

  spinRef.current = handleSpin;

  useEffect(() => {
    if (autoSpins <= 0 || spinning || activeBonusBet !== null) return;
    const t = window.setTimeout(() => {
      setAutoSpins((a) => Math.max(0, a - 1));
      spinRef.current();
    }, turbo ? 400 : 920);
    return () => window.clearTimeout(t);
  }, [autoSpins, spinning, activeBonusBet, turbo]);

  const winningCellSet = useMemo(() => {
    const s = new Set<string>();
    lastOutcome?.winningLines.forEach((wl) => {
      for (let c = 0; c < wl.count; c++) {
        s.add(`${c}-${wl.path[c]}`);
      }
    });
    return s;
  }, [lastOutcome]);

  const handleBonusFinish = (bonusWin: number, jp?: JackpotTier) => {
    setActiveBonusBet(null);
    const finalScaled = Math.floor(bonusWin * floorDef.payoutMultiplier);
    onRecordPayout(bonusWin, 0, { jackpotTier: jp, isBonusBoard: true });
    onCelebrate();
    // Always trigger an ELABORATE GRAND CELEBRATION when completing a Bonus Board!
    onGrandCelebration({
      kind: 'bonus_board',
      badge: jp ? `🚨 ${jp.toUpperCase()} + BONUS BOARD!` : '🎡 BONUS BOARD CHAMPION!',
      title: machine.bonusTitle.toUpperCase(),
      subtitle: `${machine.name} • Floor ${floorDef.floor} (${floorDef.payoutMultiplier}x Bonus Payout!)`,
      amount: finalScaled,
      bonusComps: Math.max(100, Math.floor(finalScaled / 250)),
    });
  };

  const cellHeight = machine.rows === 4 ? 62 : 78;
  const viewportHeight = machine.rows * cellHeight + (machine.rows - 1) * 6;

  return (
    <div
      className="game-sheet"
      style={{ '--neon-a': machine.neonPrimary, '--neon-b': machine.neonSecondary } as React.CSSProperties}
    >
      <div className={`slot-cabinet-frame ${spinning ? 'cabinet-active-spin' : ''}`}>
        {/* Top Chasing Cabinet Bulbs */}
        <div className={`marquee-bulbs top ${spinning || banner ? 'fast' : ''}`} aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i} className={`bulb ${i % 2 === 0 ? 'a' : 'b'}`} />
          ))}
        </div>

        {/* Top Cabinet Marquee */}
        <header className="cabinet-header">
          <div>
            <div className="pill-row">
              <span className="era-pill">
                FLOOR {floorDef.floor} ({floorDef.payoutMultiplier}x) • {machine.era} • {machine.volatility}
              </span>
              {isHotMachine && (
                <span className="hot-tip-pill">
                  <Flame size={13} /> HOT TIP ACTIVE ({state.hotGameSpinsLeft} SPINS LEFT!)
                </span>
              )}
            </div>
            <h1 className="cabinet-title">{machine.name}</h1>
            <p className="cabinet-sub">{machine.tagline}</p>
          </div>
          <div className="cabinet-header-actions">
            <button
              type="button"
              className="icon-pill-btn"
              onClick={() => {
                casinoAudio.playClick();
                setShowPaytable((v) => !v);
              }}
              aria-label="Toggle paytable"
            >
              <Info size={16} /> Paytable
            </button>
            <button
              type="button"
              className="icon-pill-btn danger"
              onClick={() => {
                setAutoSpins(0);
                onClose();
              }}
              aria-label="Stand up from slot machine"
            >
              <X size={18} /> Floor
            </button>
          </div>
        </header>

        {/* Live 6-Tier Progressive Jackpot Bar */}
        <div className="jackpot-strip">
          {([
            ['mini', 'MINI', '#00f5ff'],
            ['minor', 'MINOR', '#38ff8c'],
            ['major', 'MAJOR', '#ff9e2c'],
            ['mega', 'MEGA', '#ff2e93'],
            ['grand', 'GRAND', '#ffd700'],
            ['superNana', 'SUPER NANA', '#ff59ff'],
          ] as const).map(([key, label, color]) => (
            <div key={key} className="jp-meter" style={{ borderColor: color }}>
              <span style={{ color }}>{label}</span>
              <strong>{formatMoney(state.jackpots[key])}</strong>
            </div>
          ))}
        </div>

        {/* Bonus Board Charge Bar */}
        <div className="bonus-meter-bar">
          <div className="bonus-meter-label">
            <Sparkles size={14} />
            <span>{machine.bonusTitle} Meter ({bonusCharge}%) — 3 Scatters OR 100% Launches Big Bonus!</span>
          </div>
          <div className="bonus-meter-track">
            <div className="bonus-meter-fill" style={{ width: `${bonusCharge}%` }} />
          </div>
        </div>

        {/* Real-Life Mechanical Spinning Reel Window + Chrome Pull Lever */}
        <div className="slot-machine-body">
          <div className="reel-stage physical-reel-window">
            <div className="reel-glass-glare" aria-hidden="true" />
            <div
              className="reel-grid"
              style={{
                gridTemplateColumns: `repeat(${machine.reels}, minmax(0, 1fr))`,
                height: `${viewportHeight}px`,
              }}
            >
              {grid.map((col, cIdx) => {
                const isColSpinning = spinning && cIdx >= stoppedReels;
                const justSlammed = justSlammedReel === cIdx;
                return (
                  <div
                    key={cIdx}
                    className={`reel-drum-viewport ${isColSpinning ? 'is-spinning' : ''} ${
                      justSlammed ? 'reel-slam-bounce' : ''
                    }`}
                    style={{ height: `${viewportHeight}px` }}
                  >
                    {isColSpinning ? (
                      <div
                        className="fast-reel-strip"
                        style={{
                          animationDuration: `${turbo ? 0.14 : 0.2 + cIdx * 0.018}s`,
                        }}
                      >
                        {[...spinStrips[cIdx], ...spinStrips[cIdx]].map((sym, idx) => (
                          <div
                            key={idx}
                            className="reel-cell strip-cell"
                            style={{
                              height: `${cellHeight}px`,
                              background: sym.bg,
                              borderColor: 'rgba(255,255,255,0.16)',
                            }}
                          >
                            <span className="sym-glyph">{sym.glyph}</span>
                            <span className="sym-label" style={{ color: sym.color }}>
                              {sym.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="reel-column locked-col">
                        {col.map((sym, rIdx) => {
                          const isWinCell = !spinning && winningCellSet.has(`${cIdx}-${rIdx}`);
                          return (
                            <div
                              key={rIdx}
                              className={`reel-cell ${isWinCell ? 'win-glow' : ''} ${
                                sym.isJackpot ? 'jp-sym' : ''
                              }`}
                              style={{
                                height: `${cellHeight}px`,
                                background: sym.bg,
                                borderColor: isWinCell ? '#ffd700' : 'rgba(255,255,255,0.14)',
                              }}
                            >
                              <span className="sym-glyph">{sym.glyph}</span>
                              <span className="sym-label" style={{ color: sym.color }}>
                                {sym.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Neon SVG Winning Payline Beams */}
            {!spinning && lastOutcome && lastOutcome.winningLines.length > 0 && (
              <svg
                className="paylines-svg"
                viewBox={`0 0 ${machine.reels * 100} ${machine.rows * 100}`}
                preserveAspectRatio="none"
              >
                {lastOutcome.winningLines.slice(0, 16).map((wl, i) => {
                  const pts = wl.path
                    .map((rowIdx, reelIdx) => `${reelIdx * 100 + 50},${rowIdx * 100 + 50}`)
                    .join(' ');
                  return (
                    <polyline
                      key={wl.lineIndex}
                      points={pts}
                      fill="none"
                      stroke={PAYLINE_COLORS[i % PAYLINE_COLORS.length]}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.9"
                    />
                  );
                })}
              </svg>
            )}

            {banner && (
              <div className={`slot-win-banner tone-${banner.tone}`}>
                <span>{banner.title}</span>
                {banner.amount > 0 && <strong>+{formatMoney(banner.amount)}</strong>}
              </div>
            )}
          </div>

          {/* Physical Pull Lever Arm on Right Side of Cabinet */}
          <button
            type="button"
            className={`slot-pull-lever ${leverPulled ? 'pulled' : ''}`}
            disabled={spinning || activeBonusBet !== null}
            onClick={handleSpin}
            aria-label="Pull slot machine lever to spin"
            title="PULL LEVER TO SPIN!"
          >
            <div className="lever-mount" />
            <div className="lever-arm">
              <div className="lever-knob">PULL</div>
            </div>
          </button>
        </div>

        {/* Winning Lines Telemetry */}
        <div className="slot-telemetry-row">
          <div>
            <span>BANKROLL</span>
            <strong className="gold-txt">{formatMoney(state.credits)}</strong>
          </div>
          <div>
            <span>LAST WIN</span>
            <strong className="green-txt">
              {lastOutcome
                ? formatMoney(Math.floor(lastOutcome.totalPayout * floorDef.payoutMultiplier))
                : '$0'}
            </strong>
          </div>
          <div>
            <span>LINES HIT</span>
            <strong className="cyan-txt">
              {lastOutcome ? `${lastOutcome.winningLines.length} / ${activeLines}` : `0 / ${activeLines}`}
            </strong>
          </div>
          <div>
            <span>TOTAL BET</span>
            <strong className="pink-txt">{formatMoney(totalBet)}</strong>
          </div>
        </div>

        {/* Variable Bet & Line Controls */}
        <div className="slot-controls-panel">
          <div className="stepper-group">
            <div className="stepper-box">
              <span className="stepper-label">LINES (1–{machine.maxLines})</span>
              <div className="stepper-btns">
                <button
                  type="button"
                  disabled={spinning || linesIdx <= 0}
                  onClick={() => {
                    casinoAudio.playChip();
                    setLinesIdx((i) => Math.max(0, i - 1));
                  }}
                >
                  −
                </button>
                <strong>{activeLines}</strong>
                <button
                  type="button"
                  disabled={spinning || linesIdx >= machine.lineOptions.length - 1}
                  onClick={() => {
                    casinoAudio.playChip();
                    setLinesIdx((i) => Math.min(machine.lineOptions.length - 1, i + 1));
                  }}
                >
                  +
                </button>
              </div>
            </div>

            <div className="stepper-box">
              <span className="stepper-label">BET / LINE</span>
              <div className="stepper-btns">
                <button
                  type="button"
                  disabled={spinning || betIdx <= 0}
                  onClick={() => {
                    casinoAudio.playChip();
                    setBetIdx((i) => Math.max(0, i - 1));
                  }}
                >
                  −
                </button>
                <strong>{formatMoney(betPerLine)}</strong>
                <button
                  type="button"
                  disabled={spinning || betIdx >= scaledBets.length - 1}
                  onClick={() => {
                    casinoAudio.playChip();
                    setBetIdx((i) => Math.min(scaledBets.length - 1, i + 1));
                  }}
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="slot-action-bar">
            <button
              type="button"
              className="ctrl-pill"
              disabled={spinning}
              onClick={() => {
                casinoAudio.playClick();
                setBetIdx((i) => Math.max(0, i - 2));
              }}
            >
              LOW BET
            </button>
            <button
              type="button"
              className="ctrl-pill"
              disabled={spinning}
              onClick={() => {
                casinoAudio.playChip();
                setLinesIdx(machine.lineOptions.length - 1);
                setBetIdx(scaledBets.length - 1);
              }}
            >
              MAX BET
            </button>
            <button
              type="button"
              className={`ctrl-pill ${turbo ? 'active' : ''}`}
              onClick={() => {
                casinoAudio.playClick();
                setTurbo((t) => !t);
              }}
            >
              <Zap size={14} /> TURBO
            </button>
            <button
              type="button"
              className={`ctrl-pill ${autoSpins > 0 ? 'active' : ''}`}
              onClick={() => {
                casinoAudio.playClick();
                setAutoSpins((a) => (a > 0 ? 0 : 25));
              }}
            >
              {autoSpins > 0 ? `STOP (${autoSpins})` : 'AUTO 25'}
            </button>
            <button
              type="button"
              className="spin-big-btn"
              disabled={spinning || activeBonusBet !== null}
              onClick={handleSpin}
            >
              {spinning ? 'REELS SPINNING FAST...' : '🎰 SPIN REELS'}
            </button>
          </div>
        </div>

        {/* Collapsible Paytable */}
        {showPaytable && (
          <div className="paytable-drawer">
            <div className="paytable-head">
              <h3>
                <Volume2 size={16} /> {machine.name} — Paytable ({machine.yieldProfile} • RTP {machine.rtpTarget})
              </h3>
            </div>
            <div className="paytable-grid">
              {machine.symbols.map((sym) => (
                <div key={sym.id} className="paytable-item">
                  <span className="pt-glyph">{sym.glyph}</span>
                  <div>
                    <strong>{sym.label}</strong>
                    <small>
                      3x: {sym.payouts[3]}
                      {sym.payouts[4] ? ` • 4x: ${sym.payouts[4]}` : ''}
                      {sym.payouts[5] ? ` • 5x: ${sym.payouts[5]}` : ''}
                    </small>
                    {sym.isWild && <span className="tag-wild">WILD</span>}
                    {sym.isScatter && <span className="tag-scatter">BONUS BOARD</span>}
                    {sym.isJackpot && <span className="tag-jp">JACKPOT</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Big Bonus Board Overlay */}
      {activeBonusBet !== null && (
        <BonusBoardModal
          machine={machine}
          triggerBet={activeBonusBet}
          jackpots={state.jackpots}
          hasBonusBoost={state.ownedPerks.includes('bonus_multiplier')}
          onComplete={handleBonusFinish}
        />
      )}
    </div>
  );
};
