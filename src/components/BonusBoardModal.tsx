import React, { useMemo, useState } from 'react';
import { casinoAudio } from '../audio/casinoAudio';
import { formatMoney } from '../data/casinoData';
import type { JackpotPool, JackpotTier, SlotMachineDef } from '../types/casino';

interface BonusBoardModalProps {
  machine: SlotMachineDef;
  triggerBet: number;
  jackpots: JackpotPool;
  hasBonusBoost: boolean;
  onComplete: (totalWin: number, jackpotTier?: JackpotTier) => void;
}

export const BonusBoardModal: React.FC<BonusBoardModalProps> = ({
  machine,
  triggerBet,
  jackpots,
  hasBonusBoost,
  onComplete,
}) => {
  const boostMult = hasBonusBoost ? 1.35 : 1.0;

  return (
    <div className="bonus-overlay" role="region" aria-label={machine.bonusTitle}>
      <div className="bonus-card" style={{ borderColor: machine.neonPrimary }}>
        <div className="bonus-header">
          <span className="bonus-badge">✨ BIG BONUS BOARD ✨</span>
          <h2>{machine.bonusTitle}</h2>
          <p className="bonus-sub">
            {machine.name} • Base Bet {formatMoney(triggerBet)}
            {hasBonusBoost ? ' • 1.35x NANA CARD BOOST ACTIVE!' : ''}
          </p>
        </div>

        {machine.bonusType === 'vault_pick' && (
          <VaultPickBoard
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onComplete={onComplete}
          />
        )}
        {machine.bonusType === 'mega_wheel' && (
          <MegaWheelBoard
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onComplete={onComplete}
          />
        )}
        {machine.bonusType === 'hold_spin' && (
          <HoldSpinBoard
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onComplete={onComplete}
          />
        )}
        {machine.bonusType === 'trail_board' && (
          <TrailBonusBoard
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onComplete={onComplete}
          />
        )}
      </div>
    </div>
  );
};

// 1. PICK-A-PRIZE VAULT BOARD (15 Interactive Neon Vaults!)
const VaultPickBoard: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onComplete }) => {
  const tiles = useMemo(() => {
    const pool = [
      { label: '💀 EMPTY $0', kind: 'bust', val: 0 },
      { label: '💀 EMPTY $0', kind: 'bust', val: 0 },
      { label: '💀 WHAMMY', kind: 'bust', val: 0 },
      { label: '3x', kind: 'cash', val: 3 },
      { label: '5x', kind: 'cash', val: 5 },
      { label: '8x', kind: 'cash', val: 8 },
      { label: '10x', kind: 'cash', val: 10 },
      { label: '15x', kind: 'cash', val: 15 },
      { label: '25x', kind: 'cash', val: 25 },
      { label: '+2 PICKS', kind: 'picks', val: 2 },
      { label: '2x MULT', kind: 'mult', val: 2 },
      { label: 'MINI JP', kind: 'jp', tier: 'mini' as JackpotTier, val: 0 },
      { label: 'MINOR JP', kind: 'jp', tier: 'minor' as JackpotTier, val: 0 },
      { label: 'MAJOR JP', kind: 'jp', tier: 'major' as JackpotTier, val: 0 },
      { label: '50x NANA', kind: 'cash', val: 50 },
    ];
    return pool.sort(() => Math.random() - 0.5);
  }, []);

  const [revealed, setRevealed] = useState<number[]>([]);
  const [picksLeft, setPicksLeft] = useState(4);
  const [cashTotal, setCashTotal] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [wonJp, setWonJp] = useState<JackpotTier | undefined>(undefined);

  const pickTile = (idx: number) => {
    if (picksLeft <= 0 || revealed.includes(idx)) return;
    const tile = tiles[idx];
    setRevealed((r) => [...r, idx]);

    if (tile.kind === 'bust') {
      casinoAudio.playPitBossAlert();
      setPicksLeft((p) => p - 1);
    } else if (tile.kind === 'cash') {
      casinoAudio.playWin('small');
      setCashTotal((c) => c + Math.floor(baseBet * tile.val));
      setPicksLeft((p) => p - 1);
    } else if (tile.kind === 'picks') {
      casinoAudio.playBonusTrigger();
      setPicksLeft((p) => p + tile.val - 1);
    } else if (tile.kind === 'mult') {
      casinoAudio.playWin('big');
      setMultiplier((m) => m * tile.val);
      setPicksLeft((p) => p - 1);
    } else if (tile.kind === 'jp' && tile.tier) {
      casinoAudio.playWin('jackpot');
      setWonJp(tile.tier);
      setCashTotal((c) => c + jackpots[tile.tier!]);
      setPicksLeft((p) => p - 1);
    }
  };

  const finalWin = Math.floor(cashTotal * multiplier * boostMult);

  return (
    <div className="bonus-body">
      <div className="bonus-stats-row">
        <div className="bstat">
          <span>PICKS LEFT</span>
          <strong>{picksLeft}</strong>
        </div>
        <div className="bstat">
          <span>MULTIPLIER</span>
          <strong>{multiplier}x</strong>
        </div>
        <div className="bstat highlight">
          <span>BONUS WIN</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="vault-grid">
        {tiles.map((t, idx) => {
          const isOpen = revealed.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              className={`vault-tile ${isOpen ? 'open' : ''} ${t.kind === 'jp' && isOpen ? 'jp' : ''}`}
              disabled={isOpen || picksLeft <= 0}
              onClick={() => pickTile(idx)}
            >
              {isOpen ? (
                <>
                  <span className="vault-val">{t.label}</span>
                  {t.kind === 'cash' && <small>{formatMoney(baseBet * t.val)}</small>}
                </>
              ) : (
                <span className="vault-icon">🔐</span>
              )}
            </button>
          );
        })}
      </div>

      {picksLeft <= 0 && (
        <button
          type="button"
          className="btn-gold-lg"
          onClick={() => onComplete(finalWin, wonJp)}
        >
          {finalWin > 0 ? `COLLECT ${formatMoney(finalWin)}!` : 'EMPTY VAULTS ($0) — BACK TO MACHINE'}
        </button>
      )}
    </div>
  );
};

// 2. MEGA MULTIPLIER & JACKPOT WHEEL (Includes 💀 0x HOUSE wedges!)
const WHEEL_WEDGES = [
  { label: '💀 0x', mult: 0, color: '#141320' },
  { label: '15x', mult: 15, color: '#ff2e88' },
  { label: 'MINI JP', jp: 'mini' as JackpotTier, color: '#00a8cc' },
  { label: '💀 0x', mult: 0, color: '#141320' },
  { label: '25x', mult: 25, color: '#d97706' },
  { label: 'MINOR JP', jp: 'minor' as JackpotTier, color: '#10b981' },
  { label: '💀 0x', mult: 0, color: '#141320' },
  { label: '50x', mult: 50, color: '#db2777' },
  { label: 'MAJOR JP', jp: 'major' as JackpotTier, color: '#f59e0b' },
  { label: '10x', mult: 10, color: '#3b0764' },
  { label: '75x', mult: 75, color: '#ec4899' },
  { label: 'MEGA JP', jp: 'mega' as JackpotTier, color: '#ffd700' },
];

const MegaWheelBoard: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onComplete }) => {
  const [spinsLeft, setSpinsLeft] = useState(3);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonTotal, setWonTotal] = useState(0);
  const [lastMsg, setLastMsg] = useState('Spin the Mega Wheel 3 times for huge multipliers & jackpots!');
  const [wonJp, setWonJp] = useState<JackpotTier | undefined>(undefined);

  const spinWheel = () => {
    if (spinning || spinsLeft <= 0) return;
    setSpinning(true);
    casinoAudio.playLeverPull();

    // Weighted pick (slight bias against MEGA every spin, still generous!)
    const weights = [14, 12, 9, 14, 10, 7, 13, 8, 5, 11, 6, 2.5];
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    let pickIdx = 0;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        pickIdx = i;
        break;
      }
    }

    const sliceDeg = 360 / WHEEL_WEDGES.length;
    // Align selected wedge to top pointer (0 deg)
    const targetMod = (360 - (pickIdx * sliceDeg + sliceDeg / 2)) % 360;
    const nextRot = rotation + 360 * 5 + ((targetMod - (rotation % 360) + 360) % 360);
    setRotation(nextRot);

    let ticks = 0;
    const tickIv = window.setInterval(() => {
      ticks++;
      casinoAudio.playWheelTick();
      if (ticks > 16) window.clearInterval(tickIv);
    }, 115);

    window.setTimeout(() => {
      window.clearInterval(tickIv);
      const wedge = WHEEL_WEDGES[pickIdx];
      let prize = 0;
      if (wedge.jp) {
        prize = jackpots[wedge.jp];
        setWonJp(wedge.jp);
        casinoAudio.playWin('jackpot');
        setLastMsg(`🚨 ${wedge.label}! +${formatMoney(prize)}!`);
      } else {
        prize = Math.floor(baseBet * (wedge.mult ?? 10));
        casinoAudio.playWin(prize >= baseBet * 40 ? 'mega' : 'big');
        setLastMsg(`🎡 Landed on ${wedge.label} (+${formatMoney(prize)})!`);
      }
      setWonTotal((t) => t + prize);
      setSpinsLeft((s) => s - 1);
      setSpinning(false);
    }, 2400);
  };

  const finalWin = Math.floor(wonTotal * boostMult);

  return (
    <div className="bonus-body">
      <div className="bonus-stats-row">
        <div className="bstat">
          <span>WHEEL SPINS</span>
          <strong>{spinsLeft}</strong>
        </div>
        <div className="bstat highlight">
          <span>TOTAL WON</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="wheel-stage">
        <div className="wheel-pointer">▼</div>
        <svg
          viewBox="0 0 300 300"
          className="mega-wheel-svg"
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {WHEEL_WEDGES.map((w, idx) => {
            const n = WHEEL_WEDGES.length;
            const a1 = ((idx / n) * 360 - 90) * (Math.PI / 180);
            const a2 = (((idx + 1) / n) * 360 - 90) * (Math.PI / 180);
            const x1 = 150 + 142 * Math.cos(a1);
            const y1 = 150 + 142 * Math.sin(a1);
            const x2 = 150 + 142 * Math.cos(a2);
            const y2 = 150 + 142 * Math.sin(a2);
            const mid = (a1 + a2) / 2;
            const tx = 150 + 96 * Math.cos(mid);
            const ty = 150 + 96 * Math.sin(mid);
            const deg = (mid * 180) / Math.PI + 90;
            return (
              <g key={idx}>
                <path
                  d={`M150,150 L${x1},${y1} A142,142 0 0,1 ${x2},${y2} Z`}
                  fill={w.color}
                  stroke="#ffd700"
                  strokeWidth="2"
                />
                <text
                  x={tx}
                  y={ty}
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${deg} ${tx} ${ty})`}
                >
                  {w.label}
                </text>
              </g>
            );
          })}
          <circle cx="150" cy="150" r="28" fill="#1a0633" stroke="#ffd700" strokeWidth="4" />
          <text x="150" y="155" fill="#ffd700" fontSize="14" fontWeight="900" textAnchor="middle">
            NANA
          </text>
        </svg>
      </div>

      <p className="bonus-msg">{lastMsg}</p>

      {spinsLeft > 0 ? (
        <button type="button" className="btn-gold-lg" disabled={spinning} onClick={spinWheel}>
          {spinning ? 'SPINNING WHEEL...' : `SPIN MEGA WHEEL (${spinsLeft} LEFT)`}
        </button>
      ) : (
        <button
          type="button"
          className="btn-gold-lg"
          onClick={() => onComplete(finalWin, wonJp)}
        >
          COLLECT {formatMoney(finalWin)}!
        </button>
      )}
    </div>
  );
};

// 3. HOLD & SPIN LIGHTNING LOCK (15-Cell Grid, 3 Respins Reset!)
interface OrbCell {
  locked: boolean;
  label: string;
  amount: number;
  jp?: JackpotTier;
}

const HoldSpinBoard: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onComplete }) => {
  const makeOrb = (): OrbCell => {
    const r = Math.random();
    if (r < 0.03) return { locked: true, label: 'MAJOR', amount: jackpots.major, jp: 'major' };
    if (r < 0.09) return { locked: true, label: 'MINOR', amount: jackpots.minor, jp: 'minor' };
    if (r < 0.19) return { locked: true, label: 'MINI', amount: jackpots.mini, jp: 'mini' };
    const mults = [3, 5, 8, 10, 15, 20, 25, 40];
    const m = mults[Math.floor(Math.random() * mults.length)];
    return { locked: true, label: `${m}x`, amount: Math.floor(baseBet * m) };
  };

  const [cells, setCells] = useState<OrbCell[]>(() => {
    const arr: OrbCell[] = Array.from({ length: 15 }, () => ({ locked: false, label: '', amount: 0 }));
    const starterIndices = [2, 6, 8, 12];
    starterIndices.forEach((i) => {
      arr[i] = makeOrb();
    });
    return arr;
  });
  const [respins, setRespins] = useState(3);
  const [spinning, setSpinning] = useState(false);

  const lockedCount = cells.filter((c) => c.locked).length;
  const fullBoardGrand = lockedCount === 15;
  const orbSum = cells.reduce((acc, c) => acc + c.amount, 0) + (fullBoardGrand ? jackpots.grand : 0);
  const finalWin = Math.floor(orbSum * boostMult);
  const bestJp: JackpotTier | undefined = fullBoardGrand
    ? 'grand'
    : cells.find((c) => c.jp === 'major')?.jp ??
      cells.find((c) => c.jp === 'minor')?.jp ??
      cells.find((c) => c.jp === 'mini')?.jp;

  const doRespin = () => {
    if (spinning || respins <= 0 || fullBoardGrand) return;
    setSpinning(true);
    casinoAudio.playReelTick();

    window.setTimeout(() => {
      let landedAny = false;
      setCells((prev) =>
        prev.map((cell) => {
          if (cell.locked) return cell;
          if (Math.random() < 0.24) {
            landedAny = true;
            return makeOrb();
          }
          return cell;
        })
      );

      if (landedAny) {
        casinoAudio.playWin('big');
        setRespins(3);
      } else {
        casinoAudio.playReelStop(1);
        setRespins((r) => r - 1);
      }
      setSpinning(false);
    }, 520);
  };

  const isDone = respins <= 0 || fullBoardGrand;

  return (
    <div className="bonus-body">
      <div className="bonus-stats-row">
        <div className="bstat">
          <span>RESPINS</span>
          <strong>{respins}</strong>
        </div>
        <div className="bstat">
          <span>LOCKED ORBS</span>
          <strong>{lockedCount} / 15</strong>
        </div>
        <div className="bstat highlight">
          <span>LOCKED TOTAL</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="hold-grid">
        {cells.map((c, idx) => (
          <div
            key={idx}
            className={`hold-cell ${c.locked ? 'locked' : ''} ${c.jp ? 'jp' : ''} ${
              spinning && !c.locked ? 'spinning' : ''
            }`}
          >
            {c.locked ? (
              <>
                <span className="orb-badge">{c.label}</span>
                <small>{formatMoney(c.amount)}</small>
              </>
            ) : (
              <span className="orb-empty">⚡</span>
            )}
          </div>
        ))}
      </div>

      {fullBoardGrand && (
        <p className="bonus-msg gold">👑 FULL BOARD! GRAND JACKPOT +{formatMoney(jackpots.grand)}!</p>
      )}

      {!isDone ? (
        <button type="button" className="btn-gold-lg" disabled={spinning} onClick={doRespin}>
          {spinning ? 'DROPPING LIGHTNING ORBS...' : `RESPIN (${respins} LEFT)`}
        </button>
      ) : (
        <button
          type="button"
          className="btn-gold-lg"
          onClick={() => onComplete(finalWin, bestJp)}
        >
          COLLECT {formatMoney(finalWin)}!
        </button>
      )}
    </div>
  );
};

// 4. CASINO TRAIL BONUS BOARD (16-Space Neon Vegas Board!)
const TRAIL_SPACES = [
  { label: 'START', mult: 5, icon: '🏁' },
  { label: '10x', mult: 10, icon: '🪙' },
  { label: '15x', mult: 15, icon: '🍒' },
  { label: '+1 ROLL', mult: 8, extraRoll: true, icon: '🎲' },
  { label: 'MINI JP', jp: 'mini' as JackpotTier, icon: '🔔' },
  { label: '20x', mult: 20, icon: '💎' },
  { label: '2x ALL', mult: 10, doubleTotal: true, icon: '⚡' },
  { label: '25x', mult: 25, icon: '🍸' },
  { label: 'MINOR JP', jp: 'minor' as JackpotTier, icon: '🌟' },
  { label: '30x', mult: 30, icon: '🎰' },
  { label: '+1 ROLL', mult: 12, extraRoll: true, icon: '🎲' },
  { label: '45x', mult: 45, icon: '💵' },
  { label: 'MAJOR JP', jp: 'major' as JackpotTier, icon: '🚨' },
  { label: '60x', mult: 60, icon: '🏎️' },
  { label: '100x', mult: 100, icon: '🔥' },
  { label: 'PENTHOUSE', jp: 'mega' as JackpotTier, icon: '👑' },
];

const TrailBonusBoard: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onComplete }) => {
  const [pos, setPos] = useState(0);
  const [rollsLeft, setRollsLeft] = useState(5);
  const [lastDice, setLastDice] = useState<number | null>(null);
  const [bank, setBank] = useState(Math.floor(baseBet * 5));
  const [wonJp, setWonJp] = useState<JackpotTier | undefined>(undefined);
  const [msg, setMsg] = useState('Roll the neon Vegas die to climb the Bonus Trail!');

  const rollDie = () => {
    if (rollsLeft <= 0) return;
    casinoAudio.playDiceRoll();
    const d = 1 + Math.floor(Math.random() * 6);
    setLastDice(d);
    const nextPos = Math.min(TRAIL_SPACES.length - 1, pos + d);
    setPos(nextPos);
    const tile = TRAIL_SPACES[nextPos];

    let nextRolls = rollsLeft - 1;
    if (tile.extraRoll) nextRolls += 1;

    if (tile.jp) {
      casinoAudio.playWin('jackpot');
      setWonJp(tile.jp);
      setBank((b) => b + jackpots[tile.jp!]);
      setMsg(`🚨 Rolled ${d} → ${tile.label}! +${formatMoney(jackpots[tile.jp!])}!`);
    } else if (tile.doubleTotal) {
      casinoAudio.playWin('mega');
      setBank((b) => b * 2);
      setMsg(`⚡ Rolled ${d} → 2x ALL BONUS CREDITS DOUBLED!`);
    } else {
      const add = Math.floor(baseBet * (tile.mult ?? 10));
      casinoAudio.playWin('big');
      setBank((b) => b + add);
      setMsg(`🎲 Rolled ${d} → ${tile.label} (+${formatMoney(add)})${tile.extraRoll ? ' + EXTRA ROLL!' : ''}`);
    }

    if (nextPos === TRAIL_SPACES.length - 1) {
      setRollsLeft(0);
    } else {
      setRollsLeft(nextRolls);
    }
  };

  const finalWin = Math.floor(bank * boostMult);

  return (
    <div className="bonus-body">
      <div className="bonus-stats-row">
        <div className="bstat">
          <span>ROLLS LEFT</span>
          <strong>{rollsLeft}</strong>
        </div>
        <div className="bstat">
          <span>LAST DIE</span>
          <strong>{lastDice ?? '-'}</strong>
        </div>
        <div className="bstat highlight">
          <span>TRAIL BANK</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="trail-grid">
        {TRAIL_SPACES.map((sp, i) => (
          <div
            key={i}
            className={`trail-cell ${i === pos ? 'current' : ''} ${i < pos ? 'passed' : ''} ${
              sp.jp ? 'jp' : ''
            }`}
          >
            <span className="trail-icon">{sp.icon}</span>
            <span className="trail-lbl">{sp.label}</span>
          </div>
        ))}
      </div>

      <p className="bonus-msg">{msg}</p>

      {rollsLeft > 0 ? (
        <button type="button" className="btn-gold-lg" onClick={rollDie}>
          🎲 ROLL NEON DIE ({rollsLeft} LEFT)
        </button>
      ) : (
        <button
          type="button"
          className="btn-gold-lg"
          onClick={() => onComplete(finalWin, wonJp)}
        >
          COLLECT {formatMoney(finalWin)}!
        </button>
      )}
    </div>
  );
};
