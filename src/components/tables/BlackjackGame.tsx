import React, { useState } from 'react';
import { casinoAudio } from '../../audio/casinoAudio';
import { vegasAnnouncer } from '../../audio/vegasAnnouncer';
import { formatMoney } from '../../data/casinoData';
import { CardsTable3DStage } from '../../three/TableGame3DStage';
import type { JackpotTier } from '../../types/casino';

interface Card {
  rank: string;
  suit: '♠' | '♥' | '♦' | '♣';
  val: number;
}

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS: Card['suit'][] = ['♠', '♥', '♦', '♣'];

function makeShoe(): Card[] {
  const deck: Card[] = [];
  for (let d = 0; d < 6; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        const val = rank === 'A' ? 11 : ['J', 'Q', 'K'].includes(rank) ? 10 : Number(rank);
        deck.push({ rank, suit, val });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handTotal(cards: Card[]): { total: number; soft: boolean } {
  let sum = 0;
  let aces = 0;
  for (const c of cards) {
    sum += c.val;
    if (c.rank === 'A') aces++;
  }
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces--;
  }
  return { total: sum, soft: aces > 0 };
}

export interface TableCommonProps {
  gameId: string;
  credits: number;
  miniJackpot: number;
  onPlaceWager: (amount: number, gameId: string, isSlot: boolean) => boolean;
  onRecordPayout: (payout: number, wagered: number, opts?: { jackpotTier?: JackpotTier }) => void;
  onCelebrate: () => void;
}

const CHIPS = [10, 25, 100, 500, 1000, 5000];

export const BlackjackGame: React.FC<TableCommonProps> = ({
  gameId,
  credits,
  miniJackpot,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
}) => {
  const [shoe, setShoe] = useState<Card[]>(makeShoe);
  const [bet, setBet] = useState(100);
  const [sideBet, setSideBet] = useState(false);
  const [phase, setPhase] = useState<'bet' | 'play' | 'done'>('bet');
  const [dealer, setDealer] = useState<Card[]>([]);
  const [hands, setHands] = useState<Card[][]>([]);
  const [handBets, setHandBets] = useState<number[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [message, setMessage] = useState('Place your Vegas 21 bet & tap DEAL!');

  const drawFrom = (currentShoe: Card[]): [Card, Card[]] => {
    const s = currentShoe.length < 25 ? makeShoe() : [...currentShoe];
    const card = s.pop()!;
    return [card, s];
  };

  const deal = () => {
    const sideCost = sideBet ? 25 : 0;
    const totalCost = bet + sideCost;
    if (credits < totalCost) {
      setMessage('Not enough credits! Lower your bet or claim a Nana Card reload.');
      return;
    }
    if (!onPlaceWager(totalCost, gameId, false)) return;

    let s = shoe;
    let p1: Card, d1: Card, p2: Card, d2: Card;
    [p1, s] = drawFrom(s);
    [d1, s] = drawFrom(s);
    [p2, s] = drawFrom(s);
    [d2, s] = drawFrom(s);
    setShoe(s);
    casinoAudio.playCardDeal();

    const pHand = [p1, p2];
    const dHand = [d1, d2];
    setDealer(dHand);
    setHands([pHand]);
    setHandBets([bet]);
    setActiveIdx(0);

    // Lucky 7s side bet check!
    let sideWinMsg = '';
    if (sideBet) {
      const sevens = pHand.filter((c) => c.rank === '7').length;
      if (sevens === 2 && d1.rank === '7') {
        onRecordPayout(miniJackpot, 0, { jackpotTier: 'mini' });
        casinoAudio.playWin('jackpot');
        vegasAnnouncer.announceYouWin('jackpot', miniJackpot);
        onCelebrate();
        sideWinMsg = ` 🚨 TRIPLE 7s MINI JACKPOT +${formatMoney(miniJackpot)}!`;
      } else if (sevens === 2) {
        onRecordPayout(625, 0);
        sideWinMsg = ' ✨ Pair of 7s Side Bet +$625!';
      } else if (sevens === 1) {
        onRecordPayout(75, 0);
        sideWinMsg = ' 🍀 Lucky 7 Side Bet +$75!';
      }
    }

    const pTot = handTotal(pHand).total;
    const dTot = handTotal(dHand).total;
    if (pTot === 21 || dTot === 21) {
      setPhase('done');
      if (pTot === 21 && dTot === 21) {
        onRecordPayout(bet, totalCost);
        vegasAnnouncer.announceTableCall('PUSH! BOTH HAVE TWENTY ONE.');
        setMessage(`Push — Both have Blackjack!${sideWinMsg}`);
      } else if (pTot === 21) {
        const pay = Math.floor(bet * 2.5);
        onRecordPayout(pay, totalCost);
        casinoAudio.playWin('mega');
        vegasAnnouncer.announceTableCall('BLACKJACK!! PAYS THREE TO TWO!!');
        vegasAnnouncer.playCrowdCheer('big');
        vegasAnnouncer.playHeavyCoinHopper(1100);
        onCelebrate();
        setMessage(`🃏 BLACKJACK! Pays 3:2 (+${formatMoney(pay)})!${sideWinMsg}`);
      } else {
        onRecordPayout(0, totalCost);
        vegasAnnouncer.announceTableCall('DEALER HAS BLACKJACK.');
        setMessage(`Dealer has Blackjack (21).${sideWinMsg}`);
      }
    } else {
      setPhase('play');
      setMessage(`Your turn — Total ${pTot}.${sideWinMsg}`);
    }
  };

  const finishDealer = (finalHands: Card[][], finalBets: number[], currentShoe: Card[]) => {
    let s = currentShoe;
    const d = [...dealer];
    const anyLive = finalHands.some((h) => handTotal(h).total <= 21);
    if (anyLive) {
      while (handTotal(d).total < 17) {
        let card: Card;
        [card, s] = drawFrom(s);
        d.push(card);
      }
    }
    setShoe(s);
    setDealer(d);

    const dTot = handTotal(d).total;
    let totalReturn = 0;
    const totalWagered = finalBets.reduce((a, b) => a + b, 0);
    const notes: string[] = [];

    finalHands.forEach((h, idx) => {
      const pTot = handTotal(h).total;
      const b = finalBets[idx];
      if (pTot > 21) {
        notes.push(`H${idx + 1}: Bust`);
      } else if (dTot > 21 || pTot > dTot) {
        totalReturn += b * 2;
        notes.push(`H${idx + 1}: WIN +${formatMoney(b * 2)}`);
      } else if (pTot === dTot) {
        totalReturn += b;
        notes.push(`H${idx + 1}: Push`);
      } else {
        notes.push(`H${idx + 1}: Dealer ${dTot}`);
      }
    });

    onRecordPayout(totalReturn, totalWagered);
    if (totalReturn > totalWagered) {
      casinoAudio.playWin(totalReturn >= totalWagered * 2 ? 'big' : 'small');
      if (dTot > 21) {
        vegasAnnouncer.announceTableCall('DEALER BUSTS! WINNER!');
        vegasAnnouncer.playCrowdCheer('small');
      } else {
        vegasAnnouncer.announceYouWin('win', totalReturn);
      }
    } else if (totalReturn === 0) {
      vegasAnnouncer.announceTableCall(`DEALER ${dTot}. HOUSE WINS.`);
    }
    setPhase('done');
    setMessage(`Dealer ${dTot > 21 ? 'BUSTS!' : dTot} • ${notes.join(' | ')}`);
  };

  const advanceHand = (nextHands: Card[][], nextBets: number[], nextShoe: Card[]) => {
    if (activeIdx + 1 < nextHands.length) {
      setActiveIdx(activeIdx + 1);
      setMessage(`Playing Split Hand #${activeIdx + 2}`);
    } else {
      finishDealer(nextHands, nextBets, nextShoe);
    }
  };

  const hit = () => {
    if (phase !== 'play') return;
    const [card, nextShoe] = drawFrom(shoe);
    casinoAudio.playCardDeal();
    const nextHands = hands.map((h, i) => (i === activeIdx ? [...h, card] : h));
    setShoe(nextShoe);
    setHands(nextHands);

    const tot = handTotal(nextHands[activeIdx]).total;
    if (tot >= 21) {
      advanceHand(nextHands, handBets, nextShoe);
    } else {
      setMessage(`Hand Total: ${tot}`);
    }
  };

  const stand = () => {
    if (phase !== 'play') return;
    casinoAudio.playClick();
    advanceHand(hands, handBets, shoe);
  };

  const doubleDown = () => {
    if (phase !== 'play') return;
    const currBet = handBets[activeIdx];
    if (credits < currBet) {
      setMessage('Not enough credits to Double Down!');
      return;
    }
    if (!onPlaceWager(currBet, gameId, false)) return;
    const [card, nextShoe] = drawFrom(shoe);
    casinoAudio.playCardDeal();
    const nextHands = hands.map((h, i) => (i === activeIdx ? [...h, card] : h));
    const nextBets = handBets.map((b, i) => (i === activeIdx ? b * 2 : b));
    setShoe(nextShoe);
    setHands(nextHands);
    setHandBets(nextBets);
    advanceHand(nextHands, nextBets, nextShoe);
  };

  const canSplit =
    phase === 'play' &&
    hands.length === 1 &&
    hands[0].length === 2 &&
    hands[0][0].val === hands[0][1].val &&
    credits >= handBets[0];

  const splitHand = () => {
    if (!canSplit) return;
    if (!onPlaceWager(handBets[0], gameId, false)) return;
    let s = shoe;
    let c1: Card, c2: Card;
    [c1, s] = drawFrom(s);
    [c2, s] = drawFrom(s);
    casinoAudio.playCardDeal();
    setShoe(s);
    setHands([
      [hands[0][0], c1],
      [hands[0][1], c2],
    ]);
    setHandBets([handBets[0], handBets[0]]);
    setActiveIdx(0);
    setMessage('Hands split! Playing Hand #1.');
  };

  const renderCard = (c: Card, hidden = false, idx = 0) => {
    if (hidden) {
      return (
        <div key={idx} className="playing-card card-back">
          <span>★</span>
        </div>
      );
    }
    const isRed = c.suit === '♥' || c.suit === '♦';
    return (
      <div key={idx} className={`playing-card ${isRed ? 'red' : 'black'}`}>
        <span className="card-rank">{c.rank}</span>
        <span className="card-suit">{c.suit}</span>
      </div>
    );
  };

  return (
    <div className="table-felt blackjack-felt">
      <CardsTable3DStage
        topCards={dealer.map((c, i) => ({
          rank: c.rank,
          suit: c.suit,
          hidden: phase === 'play' && i === 1,
        }))}
        bottomCards={(hands[activeIdx] ?? []).map((c) => ({ rank: c.rank, suit: c.suit }))}
        feltColor="#0c5c36"
        chipCount={Math.max(2, Math.min(10, Math.floor(bet / 50)))}
      />

      <div className="felt-zone">
        <div className="zone-label">
          DEALER{' '}
          {dealer.length > 0 &&
            (phase === 'play' ? `(${dealer[0].val}+?)` : `(${handTotal(dealer).total})`)}
        </div>
        <div className="card-row">
          {dealer.map((c, i) => renderCard(c, phase === 'play' && i === 1, i))}
        </div>
      </div>

      <div className="table-status-banner">{message}</div>

      <div className="felt-zone player-hands-wrap">
        {hands.map((h, hIdx) => (
          <div key={hIdx} className={`player-hand-box ${phase === 'play' && hIdx === activeIdx ? 'active-hand' : ''}`}>
            <div className="zone-label">
              YOU {hands.length > 1 ? `#${hIdx + 1}` : ''} ({handTotal(h).total}) • Bet {formatMoney(handBets[hIdx])}
            </div>
            <div className="card-row">{h.map((c, i) => renderCard(c, false, i))}</div>
          </div>
        ))}
      </div>

      {phase !== 'play' ? (
        <div className="table-bet-controls">
          <div className="chip-bar">
            {CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                className={`casino-chip ${bet === c ? 'selected' : ''}`}
                onClick={() => {
                  casinoAudio.playChip();
                  setBet(c);
                }}
              >
                ${c >= 1000 ? `${c / 1000}K` : c}
              </button>
            ))}
            <button
              type="button"
              className="ctrl-pill"
              onClick={() => {
                casinoAudio.playChip();
                setBet((b) => Math.min(25000, b * 2));
              }}
            >
              2x
            </button>
          </div>

          <div className="bj-deal-row">
            <label className="sidebet-toggle">
              <input
                type="checkbox"
                checked={sideBet}
                onChange={(e) => setSideBet(e.target.checked)}
              />
              <span>+$25 Lucky 7s Jackpot ({formatMoney(miniJackpot)})</span>
            </label>
            <button type="button" className="btn-gold-lg" onClick={deal}>
              DEAL ({formatMoney(bet + (sideBet ? 25 : 0))})
            </button>
          </div>
        </div>
      ) : (
        <div className="bj-action-row">
          <button type="button" className="btn-action cyan" onClick={hit}>
            HIT
          </button>
          <button type="button" className="btn-action gold" onClick={stand}>
            STAND
          </button>
          <button
            type="button"
            className="btn-action pink"
            disabled={hands[activeIdx]?.length !== 2}
            onClick={doubleDown}
          >
            DOUBLE
          </button>
          {canSplit && (
            <button type="button" className="btn-action green" onClick={splitHand}>
              SPLIT
            </button>
          )}
        </div>
      )}
    </div>
  );
};
