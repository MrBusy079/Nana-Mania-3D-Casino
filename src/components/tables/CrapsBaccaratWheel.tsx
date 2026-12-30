import React, { useState } from 'react';
import { casinoAudio } from '../../audio/casinoAudio';
import { formatMoney } from '../../data/casinoData';
import type { TableCommonProps } from './BlackjackGame';

// =====================================================================
// 1. HIGH-ROLLERS CRAPS
// =====================================================================
const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export const CrapsGame: React.FC<TableCommonProps> = ({
  gameId,
  credits,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
}) => {
  const [bet, setBet] = useState(50);
  const [betType, setBetType] = useState<'pass' | 'dont_pass' | 'field' | 'any7' | 'hard8'>('pass');
  const [point, setPoint] = useState<number | null>(null);
  const [dice, setDice] = useState<[number, number]>([4, 3]);
  const [rolling, setRolling] = useState(false);
  const [msg, setMsg] = useState('Choose Pass Line, Field, Any 7, or Hard 8 & SHOOT THE DICE!');

  const shoot = () => {
    if (rolling) return;
    if (credits < bet) {
      setMsg('Not enough credits!');
      return;
    }
    if (!onPlaceWager(bet, gameId, false)) return;
    setRolling(true);
    casinoAudio.playDiceRoll();

    window.setTimeout(() => {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const sum = d1 + d2;
      setDice([d1, d2]);

      let payout = 0;
      let nextPoint = point;
      let text = `Rolled ${d1} + ${d2} = ${sum}. `;

      if (betType === 'field') {
        if ([3, 4, 9, 10, 11].includes(sum)) {
          payout = bet * 2;
          text += `FIELD WIN +${formatMoney(payout)}!`;
        } else if (sum === 2 || sum === 12) {
          payout = bet * 3;
          text += `🔥 DOUBLE FIELD (${sum}) +${formatMoney(payout)}!`;
        } else {
          text += 'Field misses.';
        }
      } else if (betType === 'any7') {
        if (sum === 7) {
          payout = bet * 5;
          text += `🎯 BIG RED 7! Pays 4:1 (+${formatMoney(payout)})!`;
        } else {
          text += 'No 7 on the roll.';
        }
      } else if (betType === 'hard8') {
        if (d1 === 4 && d2 === 4) {
          payout = bet * 10;
          text += `💥 HARD EIGHT (4-4)! Pays 9:1 (+${formatMoney(payout)})!`;
        } else {
          text += 'Missed Hard 8.';
        }
      } else {
        // Pass Line / Don't Pass with live Point Puck!
        const isPass = betType === 'pass';
        if (point === null) {
          if (sum === 7 || sum === 11) {
            if (isPass) {
              payout = bet * 2;
              text += `NATURAL WINNER! +${formatMoney(payout)}!`;
            } else {
              text += `Come-out ${sum} beats Don't Pass.`;
            }
          } else if ([2, 3, 12].includes(sum)) {
            if (!isPass) {
              payout = sum === 12 ? bet : bet * 2;
              text += sum === 12 ? '12 Push on Don\'t Pass!' : `CRAPS! Don't Pass wins +${formatMoney(payout)}!`;
            } else {
              text += 'Craps! Pass Line loses.';
            }
          } else {
            nextPoint = sum;
            payout = bet; // Refund stake while point establishes so player can keep shooting seamlessly
            text += `POINT IS NOW ON: ${sum}! Shoot again to hit ${sum} before 7!`;
          }
        } else {
          if (sum === point) {
            nextPoint = null;
            if (isPass) {
              payout = bet * 2;
              text += `🔥 HIT THE POINT ${sum}! WINNER +${formatMoney(payout)}!`;
            } else {
              text += `Shooter made Point ${sum}.`;
            }
          } else if (sum === 7) {
            nextPoint = null;
            if (!isPass) {
              payout = bet * 2;
              text += `SEVEN OUT! Don't Pass wins +${formatMoney(payout)}!`;
            } else {
              text += 'Seven Out! Puck is OFF.';
            }
          } else {
            payout = bet;
            text += `No decision — Point stays ON (${point})! Roll again!`;
          }
        }
      }

      setPoint(nextPoint);
      onRecordPayout(payout, bet);
      if (payout > bet) {
        casinoAudio.playWin(payout >= bet * 5 ? 'mega' : 'big');
        if (payout >= bet * 5) onCelebrate();
      }
      setMsg(text);
      setRolling(false);
    }, 620);
  };

  return (
    <div className="table-felt craps-felt">
      <div className="craps-puck-row">
        <span className={`puck ${point ? 'on' : 'off'}`}>
          {point ? `ON • POINT ${point}` : 'OFF • COME-OUT'}
        </span>
        <div className={`dice-tray ${rolling ? 'shaking' : ''}`}>
          <span className="die-glyph">{DIE_FACES[dice[0] - 1]}</span>
          <span className="die-glyph">{DIE_FACES[dice[1] - 1]}</span>
        </div>
      </div>

      <div className="table-status-banner">{msg}</div>

      <div className="craps-bet-grid">
        {([
          ['pass', 'PASS LINE (1:1)'],
          ['dont_pass', "DON'T PASS (1:1)"],
          ['field', 'FIELD 2-12 (Up to 2:1)'],
          ['any7', 'ANY SEVEN (4:1)'],
          ['hard8', 'HARD EIGHT 4-4 (9:1)'],
        ] as const).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            className={`felt-pick-btn ${betType === id ? 'selected' : ''}`}
            onClick={() => {
              casinoAudio.playChip();
              setBetType(id);
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="table-bet-controls">
        <div className="chip-bar">
          {[10, 25, 50, 100, 500, 1000].map((v) => (
            <button
              key={v}
              type="button"
              className={`casino-chip ${bet === v ? 'selected' : ''}`}
              onClick={() => {
                casinoAudio.playChip();
                setBet(v);
              }}
            >
              ${v}
            </button>
          ))}
        </div>
        <button type="button" className="btn-gold-lg" disabled={rolling} onClick={shoot}>
          {rolling ? 'ROLLING DICE...' : `🎲 SHOOT DICE (${formatMoney(bet)})`}
        </button>
      </div>
    </div>
  );
};

// =====================================================================
// 2. VELVET BACCARAT SALON
// =====================================================================
interface BCard {
  label: string;
  suit: '♠' | '♥' | '♦' | '♣';
  val: number;
}
function drawBCard(): BCard {
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const suits: BCard['suit'][] = ['♠', '♥', '♦', '♣'];
  const r = ranks[Math.floor(Math.random() * ranks.length)];
  const val = r === 'A' ? 1 : ['10', 'J', 'Q', 'K'].includes(r) ? 0 : Number(r);
  return { label: r, suit: suits[Math.floor(Math.random() * 4)], val };
}

export const BaccaratGame: React.FC<TableCommonProps> = ({
  gameId,
  credits,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
}) => {
  const [bet, setBet] = useState(100);
  const [pick, setPick] = useState<'player' | 'banker' | 'tie'>('player');
  const [pCards, setPCards] = useState<BCard[]>([]);
  const [bCards, setBCards] = useState<BCard[]>([]);
  const [road, setRoad] = useState<('P' | 'B' | 'T')[]>(['P', 'B', 'B', 'P', 'T']);
  const [msg, setMsg] = useState('Welcome to Velvet Baccarat Salon — Bet Player, Banker, or Tie (8:1)!');

  const deal = () => {
    if (credits < bet) {
      setMsg('Not enough credits!');
      return;
    }
    if (!onPlaceWager(bet, gameId, false)) return;
    casinoAudio.playCardDeal();

    const p = [drawBCard(), drawBCard()];
    const b = [drawBCard(), drawBCard()];
    let pTot = (p[0].val + p[1].val) % 10;
    let bTot = (b[0].val + b[1].val) % 10;

    // Authentic Punto Banco third-card draw rule
    if (pTot < 8 && bTot < 8) {
      let pThird: number | null = null;
      if (pTot <= 5) {
        const c = drawBCard();
        p.push(c);
        pThird = c.val;
        pTot = (pTot + c.val) % 10;
      }
      if (pThird === null) {
        if (bTot <= 5) {
          const c = drawBCard();
          b.push(c);
          bTot = (bTot + c.val) % 10;
        }
      } else {
        const bankerDraws =
          bTot <= 2 ||
          (bTot === 3 && pThird !== 8) ||
          (bTot === 4 && pThird >= 2 && pThird <= 7) ||
          (bTot === 5 && pThird >= 4 && pThird <= 7) ||
          (bTot === 6 && (pThird === 6 || pThird === 7));
        if (bankerDraws) {
          const c = drawBCard();
          b.push(c);
          bTot = (bTot + c.val) % 10;
        }
      }
    }

    setPCards(p);
    setBCards(b);
    const outcome: 'P' | 'B' | 'T' = pTot > bTot ? 'P' : bTot > pTot ? 'B' : 'T';
    setRoad((r) => [outcome, ...r].slice(0, 14));

    let payout = 0;
    if (outcome === 'P' && pick === 'player') payout = bet * 2;
    else if (outcome === 'B' && pick === 'banker') payout = Math.floor(bet * 1.95);
    else if (outcome === 'T' && pick === 'tie') payout = bet * 9;
    else if (outcome === 'T' && pick !== 'tie') payout = bet; // Push on Tie for Player/Banker

    onRecordPayout(payout, bet);
    if (payout > bet) {
      casinoAudio.playWin(pick === 'tie' ? 'mega' : 'big');
      if (pick === 'tie') onCelebrate();
      setMsg(`Player ${pTot} vs Banker ${bTot} → YOU WON ${formatMoney(payout)}!`);
    } else if (payout === bet) {
      setMsg(`TIE ${pTot}-${bTot} — Bet Pushed!`);
    } else {
      setMsg(`Player ${pTot} vs Banker ${bTot} — ${outcome === 'P' ? 'Player' : outcome === 'B' ? 'Banker' : 'Tie'} Wins.`);
    }
  };

  const sumMod = (arr: BCard[]) => arr.reduce((a, c) => a + c.val, 0) % 10;

  return (
    <div className="table-felt baccarat-felt">
      <div className="road-strip">
        <span>BEAD ROAD:</span>
        {road.map((r, i) => (
          <span key={i} className={`road-dot ${r}`}>
            {r}
          </span>
        ))}
      </div>

      <div className="bac-hands-row">
        <div className="bac-side">
          <div className="zone-label">PLAYER ({pCards.length ? sumMod(pCards) : '-'})</div>
          <div className="card-row">
            {pCards.map((c, i) => (
              <div key={i} className={`playing-card ${c.suit === '♥' || c.suit === '♦' ? 'red' : 'black'}`}>
                <span className="card-rank">{c.label}</span>
                <span className="card-suit">{c.suit}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bac-side">
          <div className="zone-label">BANKER ({bCards.length ? sumMod(bCards) : '-'})</div>
          <div className="card-row">
            {bCards.map((c, i) => (
              <div key={i} className={`playing-card ${c.suit === '♥' || c.suit === '♦' ? 'red' : 'black'}`}>
                <span className="card-rank">{c.label}</span>
                <span className="card-suit">{c.suit}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="table-status-banner">{msg}</div>

      <div className="craps-bet-grid">
        <button
          type="button"
          className={`felt-pick-btn ${pick === 'player' ? 'selected' : ''}`}
          onClick={() => setPick('player')}
        >
          PLAYER (1:1)
        </button>
        <button
          type="button"
          className={`felt-pick-btn ${pick === 'banker' ? 'selected' : ''}`}
          onClick={() => setPick('banker')}
        >
          BANKER (0.95:1)
        </button>
        <button
          type="button"
          className={`felt-pick-btn ${pick === 'tie' ? 'selected' : ''}`}
          onClick={() => setPick('tie')}
        >
          TIE (8:1)
        </button>
      </div>

      <div className="table-bet-controls">
        <div className="chip-bar">
          {[25, 100, 500, 1000, 5000].map((v) => (
            <button
              key={v}
              type="button"
              className={`casino-chip ${bet === v ? 'selected' : ''}`}
              onClick={() => {
                casinoAudio.playChip();
                setBet(v);
              }}
            >
              ${v >= 1000 ? `${v / 1000}K` : v}
            </button>
          ))}
        </div>
        <button type="button" className="btn-gold-lg" onClick={deal}>
          DEAL BACCARAT ({formatMoney(bet)})
        </button>
      </div>
    </div>
  );
};

// =====================================================================
// 3. NANA'S BIG SIX MONEY WHEEL
// =====================================================================
const BIG_SIX_SLICES = [
  { id: '1', label: '$1', mult: 2, color: '#0ea5e9' },
  { id: '2', label: '$2', mult: 3, color: '#10b981' },
  { id: '1', label: '$1', mult: 2, color: '#0ea5e9' },
  { id: '5', label: '$5', mult: 6, color: '#f59e0b' },
  { id: '1', label: '$1', mult: 2, color: '#0ea5e9' },
  { id: '10', label: '$10', mult: 11, color: '#ec4899' },
  { id: '2', label: '$2', mult: 3, color: '#10b981' },
  { id: '1', label: '$1', mult: 2, color: '#0ea5e9' },
  { id: '20', label: '$20', mult: 21, color: '#8b5cf6' },
  { id: '1', label: '$1', mult: 2, color: '#0ea5e9' },
  { id: '2', label: '$2', mult: 3, color: '#10b981' },
  { id: '5', label: '$5', mult: 6, color: '#f59e0b' },
  { id: '1', label: '$1', mult: 2, color: '#0ea5e9' },
  { id: 'joker', label: 'JOKER 40x', mult: 41, color: '#ef4444' },
  { id: '2', label: '$2', mult: 3, color: '#10b981' },
  { id: 'nana', label: '👑 NANA 50x', mult: 51, color: '#ffd700' },
];

export const MoneyWheelGame: React.FC<TableCommonProps> = ({
  gameId,
  credits,
  miniJackpot,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
}) => {
  const [bet, setBet] = useState(50);
  const [pick, setPick] = useState('1');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [msg, setMsg] = useState("Bet on a wedge and spin Nana's iconic 1980s Big Six Money Wheel!");

  const spin = () => {
    if (spinning) return;
    if (credits < bet) {
      setMsg('Not enough credits!');
      return;
    }
    if (!onPlaceWager(bet, gameId, false)) return;
    setSpinning(true);
    casinoAudio.playLeverPull();

    const idx = Math.floor(Math.random() * BIG_SIX_SLICES.length);
    const sliceDeg = 360 / BIG_SIX_SLICES.length;
    const targetMod = (360 - (idx * sliceDeg + sliceDeg / 2)) % 360;
    const nextAngle = angle + 360 * 5 + ((targetMod - (angle % 360) + 360) % 360);
    setAngle(nextAngle);

    let t = 0;
    const iv = window.setInterval(() => {
      t++;
      casinoAudio.playWheelTick();
      if (t > 16) window.clearInterval(iv);
    }, 120);

    window.setTimeout(() => {
      window.clearInterval(iv);
      const landed = BIG_SIX_SLICES[idx];
      if (landed.id === pick) {
        const isNana = landed.id === 'nana';
        const win = bet * landed.mult + (isNana ? miniJackpot : 0);
        onRecordPayout(win, bet, isNana ? { jackpotTier: 'mini' } : undefined);
        casinoAudio.playWin(landed.mult >= 20 ? 'jackpot' : 'big');
        if (landed.mult >= 10) onCelebrate();
        setMsg(`🎡 LANDED ON ${landed.label}! YOU WON ${formatMoney(win)}!`);
      } else {
        onRecordPayout(0, bet);
        setMsg(`Wheel stopped on ${landed.label}. Spin again!`);
      }
      setSpinning(false);
    }, 2400);
  };

  return (
    <div className="table-felt wheel-felt">
      <div className="wheel-stage compact">
        <div className="wheel-pointer">▼</div>
        <svg viewBox="0 0 260 260" className="mega-wheel-svg small" style={{ transform: `rotate(${angle}deg)` }}>
          {BIG_SIX_SLICES.map((s, i) => {
            const n = BIG_SIX_SLICES.length;
            const a1 = ((i / n) * 360 - 90) * (Math.PI / 180);
            const a2 = (((i + 1) / n) * 360 - 90) * (Math.PI / 180);
            const x1 = 130 + 122 * Math.cos(a1);
            const y1 = 130 + 122 * Math.sin(a1);
            const x2 = 130 + 122 * Math.cos(a2);
            const y2 = 130 + 122 * Math.sin(a2);
            const mid = (a1 + a2) / 2;
            const tx = 130 + 84 * Math.cos(mid);
            const ty = 130 + 84 * Math.sin(mid);
            const deg = (mid * 180) / Math.PI + 90;
            return (
              <g key={i}>
                <path
                  d={`M130,130 L${x1},${y1} A122,122 0 0,1 ${x2},${y2} Z`}
                  fill={s.color}
                  stroke="#ffd700"
                  strokeWidth="1.8"
                />
                <text
                  x={tx}
                  y={ty}
                  fill={s.id === 'nana' ? '#1a0633' : '#ffffff'}
                  fontSize="9.5"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${deg} ${tx} ${ty})`}
                >
                  {s.label}
                </text>
              </g>
            );
          })}
          <circle cx="130" cy="130" r="24" fill="#1a0633" stroke="#ffd700" strokeWidth="3" />
          <text x="130" y="134" fill="#ffd700" fontSize="11" fontWeight="900" textAnchor="middle">
            BIG 6
          </text>
        </svg>
      </div>

      <div className="table-status-banner">{msg}</div>

      <div className="craps-bet-grid">
        {[
          ['1', '$1 (1:1)'],
          ['2', '$2 (2:1)'],
          ['5', '$5 (5:1)'],
          ['10', '$10 (10:1)'],
          ['20', '$20 (20:1)'],
          ['joker', 'JOKER (40:1)'],
          ['nana', '👑 NANA (50:1 + MINI JP)'],
        ].map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            className={`felt-pick-btn ${pick === id ? 'selected' : ''}`}
            onClick={() => {
              casinoAudio.playChip();
              setPick(id);
            }}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="table-bet-controls">
        <div className="chip-bar">
          {[5, 25, 50, 100, 500, 1000].map((v) => (
            <button
              key={v}
              type="button"
              className={`casino-chip ${bet === v ? 'selected' : ''}`}
              onClick={() => {
                casinoAudio.playChip();
                setBet(v);
              }}
            >
              ${v}
            </button>
          ))}
        </div>
        <button type="button" className="btn-gold-lg" disabled={spinning} onClick={spin}>
          {spinning ? 'WHEEL SPINNING...' : `🎡 SPIN BIG SIX (${formatMoney(bet)})`}
        </button>
      </div>
    </div>
  );
};
