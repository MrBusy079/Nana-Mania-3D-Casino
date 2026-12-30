import React, { useEffect, useRef, useState } from 'react';
import { casinoAudio } from '../../audio/casinoAudio';
import { vegasAnnouncer } from '../../audio/vegasAnnouncer';
import { formatMoney } from '../../data/casinoData';
import {
  BigSixWheel3DStage,
  CardsTable3DStage,
  CrapsDice3DStage,
} from '../../three/TableGame3DStage';
import type { TableCommonProps } from './BlackjackGame';

// =====================================================================
// 1. 3D HIGH-ROLLERS CRAPS (BIG 3D DICE + SHAKE PHONE TO ROLL!)
// =====================================================================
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
  const [shaking, setShaking] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [rollNonce, setRollNonce] = useState(0);
  const [msg, setMsg] = useState(
    'Shake your Android phone OR hold the SHAKE & ROLL button to throw the BIG 3D Dice!'
  );

  const shootRef = useRef<() => void>(() => {});
  const shakeTimerRef = useRef<number | null>(null);

  const releaseAndRoll = () => {
    setShaking(false);
    if (rolling) return;
    if (credits < bet) {
      setMsg('Not enough credits!');
      return;
    }
    if (!onPlaceWager(bet, gameId, false)) return;

    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    setDice([d1, d2]);
    setRolling(true);
    setRollNonce((n) => n + 1);
    casinoAudio.playDiceRoll();
    vegasAnnouncer.announceTableCall(
      point === null ? 'COMING OUT! DICE ARE OUT!' : `SHOOTER ROLLING FOR POINT ${point}!`
    );
    if (navigator.vibrate) navigator.vibrate([30, 25, 40]);

    window.setTimeout(() => {
      const sum = d1 + d2;
      let payout = 0;
      let nextPoint = point;
      let text = `🎲 3D Dice settled on ${d1} + ${d2} = ${sum}. `;

      if (betType === 'field') {
        if ([3, 4, 9, 10, 11].includes(sum)) {
          payout = bet * 2;
          text += `FIELD WIN +${formatMoney(payout)}!`;
        } else if (sum === 2 || sum === 12) {
          payout = bet * 3;
          text += `🔥 DOUBLE FIELD (${sum}) +${formatMoney(payout)}!`;
        } else {
          text += 'House takes the Field.';
        }
      } else if (betType === 'any7') {
        if (sum === 7) {
          payout = bet * 5;
          text += `🎯 BIG RED 7! Pays 4:1 (+${formatMoney(payout)})!`;
        } else {
          text += 'Missed 7 — House wins.';
        }
      } else if (betType === 'hard8') {
        if (d1 === 4 && d2 === 4) {
          payout = bet * 10;
          text += `💥 HARD EIGHT (4-4)! Pays 9:1 (+${formatMoney(payout)})!`;
        } else {
          text += 'Missed Hard 8.';
        }
      } else {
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
            payout = bet;
            text += `POINT IS ON (${sum})! Shake again to hit ${sum} before 7!`;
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
              text += 'Seven Out! House sweeps Pass Line.';
            }
          } else {
            payout = bet;
            text += `Point stays ON (${point}) — Shake & roll again!`;
          }
        }
      }

      setPoint(nextPoint);
      onRecordPayout(payout, bet);
      if (payout > bet) {
        casinoAudio.playWin(payout >= bet * 5 ? 'mega' : 'big');
        vegasAnnouncer.announceYouWin(payout >= bet * 5 ? 'mega' : 'big', payout);
        if (payout >= bet * 5) onCelebrate();
      } else if (payout === 0) {
        vegasAnnouncer.announceTableCall(sum === 7 ? 'SEVEN OUT! LINE AWAY!' : `${sum}! HOUSE TAKES IT.`);
      }
      setMsg(text);
      setRolling(false);
    }, 980);
  };

  shootRef.current = releaseAndRoll;

  // Real Android Device Shake Detection (Accelerometer `devicemotion`)!
  useEffect(() => {
    let lastShakeMs = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      if (mag > 18.5) {
        const now = Date.now();
        if (now - lastShakeMs > 180) {
          lastShakeMs = now;
          setShaking(true);
          casinoAudio.playReelTick();
          if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
          shakeTimerRef.current = window.setTimeout(() => {
            shootRef.current();
          }, 420);
        }
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  return (
    <div className="table-felt craps-felt">
      <div className="craps-puck-row">
        <span className={`puck ${point ? 'on' : 'off'}`}>
          {point ? `ON • POINT ${point}` : 'OFF • COME-OUT'}
        </span>
        <span className="era-pill">📳 SHAKE DEVICE OR HOLD BUTTON TO ROLL 3D DICE</span>
      </div>

      {/* Live Three.js BIG 3D Casino Dice Stage */}
      <CrapsDice3DStage dice={dice} shaking={shaking} rolling={rolling} rollNonce={rollNonce} />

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
        <button
          type="button"
          className="btn-gold-lg"
          disabled={rolling}
          onPointerDown={() => {
            if (!rolling) {
              setShaking(true);
              casinoAudio.playDiceRoll();
            }
          }}
          onPointerUp={releaseAndRoll}
          onPointerLeave={() => {
            if (shaking) releaseAndRoll();
          }}
        >
          {shaking
            ? '📳 SHAKING BIG 3D DICE — RELEASE TO THROW!'
            : rolling
            ? '🎲 3D DICE TUMBLING...'
            : `🎲 HOLD TO SHAKE & THROW 3D DICE (${formatMoney(bet)})`}
        </button>
      </div>
    </div>
  );
};

// =====================================================================
// 2. 3D VELVET BACCARAT SALON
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
  const [msg, setMsg] = useState('Welcome to 3D Velvet Baccarat Salon — Bet Player, Banker, or Tie (8:1)!');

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
    else if (outcome === 'T' && pick !== 'tie') payout = bet;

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
        <span style={{ marginLeft: 'auto' }}>
          BANKER: <strong>{bCards.length ? sumMod(bCards) : '-'}</strong> | PLAYER:{' '}
          <strong>{pCards.length ? sumMod(pCards) : '-'}</strong>
        </span>
      </div>

      {/* Live 3D Crimson Velvet Card Table */}
      <CardsTable3DStage
        topCards={bCards.map((c) => ({ rank: c.label, suit: c.suit }))}
        bottomCards={pCards.map((c) => ({ rank: c.label, suit: c.suit }))}
        feltColor="#5c0c24"
        chipCount={Math.max(2, Math.min(10, Math.floor(bet / 100)))}
      />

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
          DEAL 3D BACCARAT ({formatMoney(bet)})
        </button>
      </div>
    </div>
  );
};

// =====================================================================
// 3. 3D NANA'S BIG SIX MONEY WHEEL
// =====================================================================
const BIG_SIX_SLICES = [
  { id: '1', label: '$1', mult: 2 },
  { id: '2', label: '$2', mult: 3 },
  { id: '1', label: '$1', mult: 2 },
  { id: '5', label: '$5', mult: 6 },
  { id: '1', label: '$1', mult: 2 },
  { id: '10', label: '$10', mult: 11 },
  { id: '2', label: '$2', mult: 3 },
  { id: '1', label: '$1', mult: 2 },
  { id: '20', label: '$20', mult: 21 },
  { id: '1', label: '$1', mult: 2 },
  { id: '2', label: '$2', mult: 3 },
  { id: '5', label: '$5', mult: 6 },
  { id: '1', label: '$1', mult: 2 },
  { id: 'joker', label: 'JOKER 40x', mult: 41 },
  { id: '2', label: '$2', mult: 3 },
  { id: 'nana', label: '👑 NANA 50x', mult: 51 },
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
  const [spinning, setSpinning] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);
  const [msg, setMsg] = useState("Bet on a wedge and spin Nana's giant 3D Big Six Money Wheel!");

  const spin = () => {
    if (spinning) return;
    if (credits < bet) {
      setMsg('Not enough credits!');
      return;
    }
    if (!onPlaceWager(bet, gameId, false)) return;
    setSpinning(true);
    setSpinNonce((n) => n + 1);
    casinoAudio.playLeverPull();

    let t = 0;
    const iv = window.setInterval(() => {
      t++;
      casinoAudio.playWheelTick();
      if (t > 16) window.clearInterval(iv);
    }, 125);

    window.setTimeout(() => {
      window.clearInterval(iv);
      const idx = Math.floor(Math.random() * BIG_SIX_SLICES.length);
      const landed = BIG_SIX_SLICES[idx];
      if (landed.id === pick) {
        const isNana = landed.id === 'nana';
        const win = bet * landed.mult + (isNana ? miniJackpot : 0);
        onRecordPayout(win, bet, isNana ? { jackpotTier: 'mini' } : undefined);
        casinoAudio.playWin(landed.mult >= 20 ? 'jackpot' : 'big');
        if (landed.mult >= 10) onCelebrate();
        setMsg(`🎡 3D WHEEL LANDED ON ${landed.label}! YOU WON ${formatMoney(win)}!`);
      } else {
        onRecordPayout(0, bet);
        setMsg(`3D Wheel stopped on ${landed.label}. House keeps stake.`);
      }
      setSpinning(false);
    }, 2200);
  };

  return (
    <div className="table-felt wheel-felt">
      {/* Live Giant Upright 3D Money Wheel */}
      <BigSixWheel3DStage spinning={spinning} spinNonce={spinNonce} />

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
          {spinning ? '3D WHEEL SPINNING...' : `🎡 SPIN 3D BIG SIX (${formatMoney(bet)})`}
        </button>
      </div>
    </div>
  );
};
