import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, X, Zap, Info, Sparkles, Flame } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { vegasAnnouncer } from '../audio/vegasAnnouncer';
import { formatMoney, getCardTier, getFloorDef } from '../data/casinoData';
import { spinSlotMachine, type SlotSpinOutcome } from '../engine/slotEngine';
import { SlotCabinet3D } from '../three/SlotCabinet3D';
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
  const [pullLeverNonce, setPullLeverNonce] = useState(0);
  const [stoppedReels, setStoppedReels] = useState<number>(machine.reels);
  const [turbo, setTurbo] = useState(state.settings.turboDefault);
  const [autoSpins, setAutoSpins] = useState(0);
  const [showPaytable, setShowPaytable] = useState(false);
  const [bonusCharge, setBonusCharge] = useState(28);
  const [activeBonusBet, setActiveBonusBet] = useState<number | null>(null);
  const [vocalCallout, setVocalCallout] = useState<string | null>(null);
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

  const activeLines = machine.lineOptions[linesIdx] ?? machine.maxLines;
  const betPerLine = scaledBets[betIdx] ?? scaledBets[0];
  const totalBet = activeLines * betPerLine;

  const spinRef = useRef<() => void>(() => {});
  const tickIntervalRef = useRef<number | null>(null);
  const calloutTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = vegasAnnouncer.subscribe((phrase) => {
      setVocalCallout(phrase);
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
      calloutTimerRef.current = window.setTimeout(() => setVocalCallout(null), 3200);
    });
    return () => {
      unsub();
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
      if (calloutTimerRef.current) window.clearTimeout(calloutTimerRef.current);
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

    // Yank physical 3D chrome pull handle on the Bally S2000 cabinet!
    setPullLeverNonce((n) => n + 1);

    casinoAudio.playLeverPull();
    setSpinning(true);
    setStoppedReels(0);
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
    const baseDelay = turbo ? 280 : 620;
    const stepDelay = turbo ? 140 : 300;

    for (let r = 0; r < machine.reels; r++) {
      window.setTimeout(() => {
        casinoAudio.playReelStop(r);
        setGrid((prev) => {
          const next = [...prev];
          next[r] = outcome.grid[r];
          return next;
        });
        setStoppedReels(r + 1);
        if (state.settings.hapticsEnabled && navigator.vibrate) {
          navigator.vibrate(20);
        }
      }, baseDelay + r * stepDelay);
    }

    const finishMs = baseDelay + machine.reels * stepDelay + 180;
    window.setTimeout(() => {
      if (tickIntervalRef.current) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
      setLastOutcome(outcome);
      setSpinning(false);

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
          vegasAnnouncer.announceYouWin('big', floorScaledWin);
          setBanner({ title: '✨ BIG WIN! YOU WIN! ✨', amount: floorScaledWin, tone: 'cyan' });
        } else {
          casinoAudio.playWin('small');
          vegasAnnouncer.announceYouWin('win', floorScaledWin);
          setBanner({ title: 'YOU WIN!', amount: floorScaledWin, tone: 'green' });
        }
      } else {
        onRecordPayout(0, totalBet);
      }

      if (outcome.triggerBonusBoard) {
        casinoAudio.playBonusTrigger();
        vegasAnnouncer.announceBonusTime(machine.bonusTitle);
        setBanner({ title: `⚡ BONUS TIME!! ${machine.bonusTitle.toUpperCase()} ⚡`, amount: 0, tone: 'gold' });
        setBonusCharge(0);
        setAutoSpins(0);
        window.setTimeout(() => {
          setActiveBonusBet(totalBet);
        }, 760);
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
    }, turbo ? 420 : 960);
    return () => window.clearTimeout(t);
  }, [autoSpins, spinning, activeBonusBet, turbo]);

  const handleBonusFinish = (bonusWin: number, jp?: JackpotTier) => {
    setActiveBonusBet(null);
    const finalScaled = Math.floor(bonusWin * floorDef.payoutMultiplier);
    onRecordPayout(bonusWin, 0, { jackpotTier: jp, isBonusBoard: true });

    if (finalScaled <= 0 && !jp) {
      vegasAnnouncer.announceTableCall('TOUGH BREAK ON THE BONUS BOARD! BETTER LUCK NEXT SPIN!');
      setBanner({
        title: '💥 BONUS BUSTED ($0) — HOUSE WINS THIS BONUS!',
        amount: 0,
        tone: 'pink',
      });
      return;
    }

    onCelebrate();
    // Always trigger an ELABORATE GRAND CELEBRATION when winning on a Bonus Board!
    onGrandCelebration({
      kind: 'bonus_board',
      badge: jp ? `🚨 ${jp.toUpperCase()} + BONUS BOARD!` : '🎡 BONUS BOARD CHAMPION!',
      title: machine.bonusTitle.toUpperCase(),
      subtitle: `${machine.name} • Floor ${floorDef.floor} (${floorDef.payoutMultiplier}x Bonus Payout!)`,
      amount: finalScaled,
      bonusComps: Math.max(100, Math.floor(finalScaled / 250)),
    });
  };

  const lastWinScaled = lastOutcome
    ? Math.floor(lastOutcome.totalPayout * floorDef.payoutMultiplier)
    : 0;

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
            <span>{machine.bonusTitle} Meter ({bonusCharge}%) — 3 Scatters OR 100% Launches Real-Life 3D Bonus!</span>
          </div>
          <div className="bonus-meter-track">
            <div className="bonus-meter-fill" style={{ width: `${bonusCharge}%` }} />
          </div>
        </div>

        {/* Live Vegas Floor Announcer PA Strip */}
        {vocalCallout && (
          <div className="slot-announcer-ribbon" role="status" aria-live="polite">
            <Volume2 size={14} /> <span>“{vocalCallout}”</span>
          </div>
        )}

        {/* REAL 3D BALLY'S / BINION'S CYLINDRICAL ROTATING REEL CABINET + 3D PULL HANDLE */}
        <div className="slot-cabinet-3d-shell">
          <SlotCabinet3D
            machine={machine}
            targetGrid={grid}
            spinning={spinning}
            stoppedReels={stoppedReels}
            winningLines={lastOutcome?.winningLines ?? []}
            winAmount={lastWinScaled}
            turbo={turbo}
            pullLeverNonce={pullLeverNonce}
            onPullLever={handleSpin}
          />
          <div className="slot-3d-hint">
            🎰 REAL 3D MECHANICAL REEL DRUMS • TAP 3D RED PULL HANDLE OR SPIN BELOW
          </div>

          {banner && (
            <div className={`slot-win-banner tone-${banner.tone}`}>
              <span>{banner.title}</span>
              {banner.amount > 0 && <strong>+{formatMoney(banner.amount)}</strong>}
            </div>
          )}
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
