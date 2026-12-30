import React, { useState } from 'react';
import { casinoAudio } from '../../audio/casinoAudio';
import { formatMoney } from '../../data/casinoData';
import { CardsTable3DStage } from '../../three/TableGame3DStage';
import type { TableCommonProps } from './BlackjackGame';

interface PCard {
  rank: number; // 2..14 (14 = Ace)
  suit: '♠' | '♥' | '♦' | '♣';
}

const SUITS: PCard['suit'][] = ['♠', '♥', '♦', '♣'];
const RANK_LABEL: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

function makeDeck(): PCard[] {
  const d: PCard[] = [];
  for (const suit of SUITS) {
    for (let rank = 2; rank <= 14; rank++) d.push({ rank, suit });
  }
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

function evaluatePoker(cards: PCard[], deucesWild: boolean): { name: string; mult: number } {
  const wilds = deucesWild ? cards.filter((c) => c.rank === 2).length : 0;
  const nonWild = deucesWild ? cards.filter((c) => c.rank !== 2) : cards;

  if (deucesWild && wilds === 4) return { name: 'FOUR DEUCES!', mult: 200 };

  const suits = new Set(nonWild.map((c) => c.suit));
  const isFlush = suits.size <= 1;

  const counts = new Map<number, number>();
  nonWild.forEach((c) => counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1));
  const freq = Array.from(counts.values()).sort((a, b) => b - a);
  const topCount = (freq[0] ?? 0) + wilds;
  const secondCount = freq[1] ?? 0;

  // Straight check
  const uniqRanks = Array.from(counts.keys()).sort((a, b) => a - b);
  let isStraight = false;
  let isRoyal = false;
  if (uniqRanks.length === nonWild.length) {
    const checkWindow = (start: number) => {
      const target = [start, start + 1, start + 2, start + 3, start + 4].map((r) => (r === 1 ? 14 : r));
      return uniqRanks.every((r) => target.includes(r));
    };
    for (let s = 1; s <= 10; s++) {
      if (checkWindow(s)) {
        isStraight = true;
        if (s === 10) isRoyal = true;
      }
    }
  }

  if (isFlush && isRoyal && wilds === 0) return { name: 'ROYAL FLUSH!', mult: 800 };
  if (deucesWild && isFlush && isRoyal && wilds > 0) return { name: 'WILD ROYAL FLUSH', mult: 25 };
  if (topCount >= 5) return { name: 'FIVE OF A KIND!', mult: 15 };
  if (isFlush && isStraight) return { name: 'STRAIGHT FLUSH', mult: 50 };
  if (topCount === 4) return { name: 'FOUR OF A KIND', mult: deucesWild ? 5 : 25 };
  if (topCount === 3 && secondCount === 2) return { name: 'FULL HOUSE', mult: deucesWild ? 3 : 9 };
  if (isFlush) return { name: 'FLUSH', mult: deucesWild ? 2 : 6 };
  if (isStraight) return { name: 'STRAIGHT', mult: deucesWild ? 2 : 4 };
  if (topCount === 3) return { name: 'THREE OF A KIND', mult: deucesWild ? 1 : 3 };

  if (!deucesWild) {
    if (topCount === 2 && secondCount === 2) return { name: 'TWO PAIR', mult: 2 };
    const highPair = Array.from(counts.entries()).some(([r, c]) => r >= 11 && c === 2);
    if (highPair) return { name: 'JACKS OR BETTER', mult: 1 };
  }

  return { name: 'NO WIN', mult: 0 };
}

export const VideoPokerGame: React.FC<TableCommonProps> = ({
  gameId,
  credits,
  miniJackpot,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
}) => {
  const [mode, setMode] = useState<'jacks' | 'deuces'>('jacks');
  const [bet, setBet] = useState(50);
  const [deck, setDeck] = useState<PCard[]>([]);
  const [hand, setHand] = useState<PCard[]>([]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [phase, setPhase] = useState<'bet' | 'hold' | 'done'>('bet');
  const [status, setStatus] = useState('Classic 1983 Bar-Top Video Poker — Choose bet & DEAL!');
  const [pendingDouble, setPendingDouble] = useState(0);

  const deal = () => {
    if (credits < bet) {
      setStatus('Not enough credits!');
      return;
    }
    if (!onPlaceWager(bet, gameId, false)) return;
    const d = makeDeck();
    const initial = d.splice(0, 5);
    casinoAudio.playCardDeal();
    setDeck(d);
    setHand(initial);
    setHeld([false, false, false, false, false]);
    setPendingDouble(0);
    setPhase('hold');
    setStatus('Tap cards to HOLD, then press DRAW!');
  };

  const toggleHold = (idx: number) => {
    if (phase !== 'hold') return;
    casinoAudio.playClick();
    setHeld((prev) => prev.map((v, i) => (i === idx ? !v : v)));
  };

  const draw = () => {
    if (phase !== 'hold') return;
    const d = [...deck];
    const finalHand = hand.map((c, i) => (held[i] ? c : d.pop()!));
    casinoAudio.playCardDeal();
    setHand(finalHand);
    setPhase('done');

    const res = evaluatePoker(finalHand, mode === 'deuces');
    if (res.mult > 0) {
      const isRoyal = res.name === 'ROYAL FLUSH!';
      const win = isRoyal ? Math.max(bet * res.mult, miniJackpot * 4) : bet * res.mult;
      if (isRoyal) {
        onRecordPayout(win, bet, { jackpotTier: 'minor' });
        casinoAudio.playWin('jackpot');
        onCelebrate();
        setStatus(`👑 ROYAL FLUSH JACKPOT! +${formatMoney(win)}!`);
      } else {
        setPendingDouble(win);
        onRecordPayout(win, bet);
        casinoAudio.playWin(res.mult >= 15 ? 'mega' : 'big');
        setStatus(`🎉 ${res.name} — WON ${formatMoney(win)}! (Try DOUBLE OR NOTHING!)`);
      }
    } else {
      onRecordPayout(0, bet);
      setStatus('No winning hand — Deal again!');
    }
  };

  const gambleDouble = () => {
    if (pendingDouble <= 0 || credits < pendingDouble) return;
    if (!onPlaceWager(pendingDouble, gameId, false)) return;
    const d = makeDeck();
    const dealerC = d[0];
    const playerC = d[1];
    casinoAudio.playCardDeal();
    if (playerC.rank >= dealerC.rank) {
      const won = pendingDouble * 2;
      onRecordPayout(won, pendingDouble);
      casinoAudio.playWin('big');
      setPendingDouble(won);
      setStatus(
        `🔥 DOUBLED! Your ${RANK_LABEL[playerC.rank]}${playerC.suit} beat ${RANK_LABEL[dealerC.rank]}${dealerC.suit} → ${formatMoney(won)}!`
      );
    } else {
      onRecordPayout(0, pendingDouble);
      setPendingDouble(0);
      setStatus(
        `Dealer's ${RANK_LABEL[dealerC.rank]}${dealerC.suit} beat your ${RANK_LABEL[playerC.rank]}${playerC.suit}.`
      );
    }
  };

  return (
    <div className="table-felt poker-felt">
      <div className="vp-mode-tabs">
        <button
          type="button"
          className={`ctrl-pill ${mode === 'jacks' ? 'active' : ''}`}
          disabled={phase === 'hold'}
          onClick={() => setMode('jacks')}
        >
          JACKS OR BETTER (9/6)
        </button>
        <button
          type="button"
          className={`ctrl-pill ${mode === 'deuces' ? 'active' : ''}`}
          disabled={phase === 'hold'}
          onClick={() => setMode('deuces')}
        >
          DEUCES WILD (2s WILD!)
        </button>
      </div>

      <div className="vp-paytable">
        <span>ROYAL FLUSH: 800x</span>
        <span>{mode === 'deuces' ? '4 DEUCES: 200x' : 'STR FLUSH: 50x'}</span>
        <span>4 OF A KIND: {mode === 'deuces' ? '5x' : '25x'}</span>
        <span>FULL HOUSE: {mode === 'deuces' ? '3x' : '9x'}</span>
        <span>FLUSH: {mode === 'deuces' ? '2x' : '6x'}</span>
        <span>STRAIGHT: {mode === 'deuces' ? '2x' : '4x'}</span>
      </div>

      <div className="table-status-banner">{status}</div>

      <CardsTable3DStage
        topCards={[]}
        bottomCards={hand.map((c) => ({ rank: RANK_LABEL[c.rank], suit: c.suit }))}
        feltColor="#10286b"
        chipCount={Math.max(2, Math.min(8, Math.floor(bet / 25)))}
      />

      <div className="vp-hand-grid">
        {(hand.length === 5 ? hand : Array.from({ length: 5 }, () => null)).map((c, idx) => {
          const isRed = c && (c.suit === '♥' || c.suit === '♦');
          return (
            <button
              key={idx}
              type="button"
              className={`vp-card-slot ${held[idx] ? 'held' : ''}`}
              onClick={() => toggleHold(idx)}
            >
              <span className="hold-ribbon">{held[idx] ? 'HELD' : phase === 'hold' ? 'TAP HOLD' : ''}</span>
              {c ? (
                <div className={`playing-card large ${isRed ? 'red' : 'black'}`}>
                  <span className="card-rank">{RANK_LABEL[c.rank]}</span>
                  <span className="card-suit">{c.suit}</span>
                </div>
              ) : (
                <div className="playing-card large card-back">
                  <span>♠</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="table-bet-controls">
        {phase !== 'hold' ? (
          <>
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
            <div className="bj-action-row">
              {pendingDouble > 0 && (
                <button type="button" className="btn-action pink" onClick={gambleDouble}>
                  DOUBLE OR NOTHING ({formatMoney(pendingDouble)})
                </button>
              )}
              <button type="button" className="btn-gold-lg" onClick={deal}>
                DEAL 5 CARDS ({formatMoney(bet)})
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn-gold-lg" onClick={draw}>
            DRAW REPLACEMENT CARDS
          </button>
        )}
      </div>
    </div>
  );
};
