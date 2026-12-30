import React, { useState } from 'react';
import { casinoAudio } from '../../audio/casinoAudio';
import { formatMoney } from '../../data/casinoData';
import type { TableCommonProps } from './BlackjackGame';

const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const CHIPS = [5, 25, 100, 500, 1000];

export const RouletteGame: React.FC<TableCommonProps> = ({
  gameId,
  credits,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
}) => {
  const [chip, setChip] = useState(25);
  const [bets, setBets] = useState<Record<string, number>>({});
  const [lastBets, setLastBets] = useState<Record<string, number>>({});
  const [spinning, setSpinning] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [history, setHistory] = useState<number[]>([17, 0, 32, 8, 23]);
  const [resultMsg, setResultMsg] = useState('Place chips on numbers or outside bets & SPIN!');

  const totalStake = Object.values(bets).reduce((a, b) => a + b, 0);

  const addBet = (key: string) => {
    if (spinning) return;
    if (credits < totalStake + chip) {
      setResultMsg('Not enough credits for that chip!');
      return;
    }
    casinoAudio.playChip();
    setBets((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + chip }));
  };

  const spin = () => {
    if (spinning || totalStake <= 0) return;
    if (!onPlaceWager(totalStake, gameId, false)) return;

    setLastBets(bets);
    setSpinning(true);
    casinoAudio.playLeverPull();

    const winIdx = Math.floor(Math.random() * WHEEL_ORDER.length);
    const winningNum = WHEEL_ORDER[winIdx];
    const degPer = 360 / WHEEL_ORDER.length;
    const targetRot = wheelAngle + 360 * 4 + (360 - winIdx * degPer);
    setWheelAngle(targetRot);

    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks++;
      casinoAudio.playWheelTick();
      if (ticks > 14) window.clearInterval(iv);
    }, 120);

    window.setTimeout(() => {
      window.clearInterval(iv);
      const isRed = RED_NUMS.has(winningNum);
      const isBlack = winningNum !== 0 && !isRed;
      let payout = 0;

      Object.entries(bets).forEach(([key, amt]) => {
        if (key === `n:${winningNum}`) payout += amt * 36;
        else if (key === 'RED' && isRed) payout += amt * 2;
        else if (key === 'BLACK' && isBlack) payout += amt * 2;
        else if (key === 'EVEN' && winningNum !== 0 && winningNum % 2 === 0) payout += amt * 2;
        else if (key === 'ODD' && winningNum % 2 === 1) payout += amt * 2;
        else if (key === '1-18' && winningNum >= 1 && winningNum <= 18) payout += amt * 2;
        else if (key === '19-36' && winningNum >= 19 && winningNum <= 36) payout += amt * 2;
        else if (key === '1ST12' && winningNum >= 1 && winningNum <= 12) payout += amt * 3;
        else if (key === '2ND12' && winningNum >= 13 && winningNum <= 24) payout += amt * 3;
        else if (key === '3RD12' && winningNum >= 25 && winningNum <= 36) payout += amt * 3;
      });

      onRecordPayout(payout, totalStake);
      setHistory((h) => [winningNum, ...h].slice(0, 12));

      const colorLbl = winningNum === 0 ? 'GREEN 0' : isRed ? `RED ${winningNum}` : `BLACK ${winningNum}`;
      if (payout > 0) {
        casinoAudio.playWin(payout >= totalStake * 10 ? 'mega' : 'big');
        if (payout >= totalStake * 10) onCelebrate();
        setResultMsg(`🎯 Ball landed on ${colorLbl} — WON ${formatMoney(payout)}!`);
      } else {
        setResultMsg(`Ball landed on ${colorLbl}. Better luck next spin!`);
      }
      setBets({});
      setSpinning(false);
    }, 2100);
  };

  return (
    <div className="table-felt roulette-felt">
      <div className="roulette-top-row">
        <div className="roulette-wheel-wrap">
          <div className="wheel-pointer small">▼</div>
          <svg
            viewBox="0 0 200 200"
            className="roulette-svg"
            style={{ transform: `rotate(${wheelAngle}deg)` }}
          >
            <circle cx="100" cy="100" r="95" fill="#3a1c0c" stroke="#ffd700" strokeWidth="5" />
            {WHEEL_ORDER.map((num, idx) => {
              const a1 = ((idx / WHEEL_ORDER.length) * 360 - 90) * (Math.PI / 180);
              const a2 = (((idx + 1) / WHEEL_ORDER.length) * 360 - 90) * (Math.PI / 180);
              const x1 = 100 + 88 * Math.cos(a1);
              const y1 = 100 + 88 * Math.sin(a1);
              const x2 = 100 + 88 * Math.cos(a2);
              const y2 = 100 + 88 * Math.sin(a2);
              const fill = num === 0 ? '#0d8a47' : RED_NUMS.has(num) ? '#c81d38' : '#141320';
              return (
                <path
                  key={num}
                  d={`M100,100 L${x1},${y1} A88,88 0 0,1 ${x2},${y2} Z`}
                  fill={fill}
                  stroke="#d4af37"
                  strokeWidth="0.8"
                />
              );
            })}
            <circle cx="100" cy="100" r="36" fill="#241038" stroke="#ffd700" strokeWidth="3" />
            <text x="100" y="106" textAnchor="middle" fill="#ffd700" fontSize="18" fontWeight="900">
              {history[0]}
            </text>
          </svg>
        </div>

        <div className="roulette-meta">
          <div className="history-strip">
            {history.map((n, i) => (
              <span
                key={i}
                className={`r-ball ${n === 0 ? 'g' : RED_NUMS.has(n) ? 'r' : 'b'}`}
              >
                {n}
              </span>
            ))}
          </div>
          <div className="table-status-banner">{resultMsg}</div>
        </div>
      </div>

      {/* Interactive Roulette Board */}
      <div className="roulette-board">
        <button
          type="button"
          className={`r-cell zero ${bets['n:0'] ? 'has-chip' : ''}`}
          onClick={() => addBet('n:0')}
        >
          0 {bets['n:0'] ? <small>${bets['n:0']}</small> : null}
        </button>
        <div className="r-numbers-grid">
          {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
            const key = `n:${n}`;
            return (
              <button
                key={n}
                type="button"
                className={`r-cell ${RED_NUMS.has(n) ? 'red' : 'black'} ${bets[key] ? 'has-chip' : ''}`}
                onClick={() => addBet(key)}
              >
                <span>{n}</span>
                {bets[key] ? <small>${bets[key]}</small> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="r-outside-row">
        {(['1ST12', '2ND12', '3RD12', '1-18', 'EVEN', 'RED', 'BLACK', 'ODD', '19-36'] as const).map(
          (k) => (
            <button
              key={k}
              type="button"
              className={`r-out-btn ${k === 'RED' ? 'red' : k === 'BLACK' ? 'black' : ''} ${
                bets[k] ? 'has-chip' : ''
              }`}
              onClick={() => addBet(k)}
            >
              {k} {bets[k] ? `($${bets[k]})` : ''}
            </button>
          )
        )}
      </div>

      <div className="table-bet-controls">
        <div className="chip-bar">
          {CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              className={`casino-chip ${chip === c ? 'selected' : ''}`}
              onClick={() => {
                casinoAudio.playChip();
                setChip(c);
              }}
            >
              ${c}
            </button>
          ))}
          <button type="button" className="ctrl-pill" onClick={() => setBets({})}>
            CLEAR
          </button>
          <button
            type="button"
            className="ctrl-pill"
            disabled={Object.keys(lastBets).length === 0}
            onClick={() => setBets(lastBets)}
          >
            REBET
          </button>
        </div>
        <button
          type="button"
          className="btn-gold-lg"
          disabled={spinning || totalStake <= 0}
          onClick={spin}
        >
          {spinning ? 'SPINNING WHEEL...' : `SPIN ROULETTE (${formatMoney(totalStake)})`}
        </button>
      </div>
    </div>
  );
};
