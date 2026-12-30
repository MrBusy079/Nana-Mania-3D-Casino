import React, { useState } from 'react';
import { X, ShieldAlert, CreditCard, Sparkles } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { vegasAnnouncer } from '../audio/vegasAnnouncer';
import {
  PIT_BOSSES,
  TABLE_DEALERS,
  formatMoney,
  getCardTier,
  getFloorDef,
} from '../data/casinoData';
import type {
  CelebrationPayload,
  JackpotTier,
  PitBossDef,
  PlayerSaveState,
  TableGameDef,
} from '../types/casino';
import { BlackjackGame } from './tables/BlackjackGame';
import { RouletteGame } from './tables/RouletteGame';
import { VideoPokerGame } from './tables/VideoPokerGame';
import { BaccaratGame, CrapsGame, MoneyWheelGame } from './tables/CrapsBaccaratWheel';

interface TableGameModalProps {
  table: TableGameDef;
  state: PlayerSaveState;
  onPlaceWager: (amount: number, gameId: string, isSlot: boolean) => boolean;
  onRecordPayout: (
    payout: number,
    wagered: number,
    opts?: { jackpotTier?: JackpotTier; skipFloorScale?: boolean }
  ) => void;
  onPitBossOutsmart: (bonusComps: number, bonusCredits: number) => void;
  onCelebrate: () => void;
  onGrandCelebration: (payload: Omit<CelebrationPayload, 'id'>) => void;
  onClose: () => void;
}

export const TableGameModal: React.FC<TableGameModalProps> = ({
  table,
  state,
  onPlaceWager,
  onRecordPayout,
  onPitBossOutsmart,
  onCelebrate,
  onGrandCelebration,
  onClose,
}) => {
  const dealer = TABLE_DEALERS[table.type];
  const tier = getCardTier(state.lifetimeCompPoints);
  const floorDef = getFloorDef(state.currentFloor);

  const [dealerLine, setDealerLine] = useState(
    dealer.greetings[Math.floor(Math.random() * dealer.greetings.length)]
  );
  const [dealerMood, setDealerMood] = useState<'idle' | 'happy' | 'tense'>('idle');
  const [pitHeat, setPitHeat] = useState(18);
  const [activePitBoss, setActivePitBoss] = useState<PitBossDef | null>(null);
  const [tableModifier, setTableModifier] = useState<{
    mult: number;
    label: string;
    handsLeft: number;
  } | null>(null);

  // Intercept table payouts so Dealer reacts vocally, Pit Boss Heat rises on wins, and Modifiers apply!
  const wrappedRecordPayout = (
    payout: number,
    wagered: number,
    opts?: { jackpotTier?: JackpotTier }
  ) => {
    let adjusted = payout;
    if (tableModifier && payout > 0) {
      adjusted = Math.floor(payout * tableModifier.mult);
    }
    if (tableModifier) {
      setTableModifier((prev) =>
        prev && prev.handsLeft > 1 ? { ...prev, handsLeft: prev.handsLeft - 1 } : null
      );
    }

    onRecordPayout(adjusted, wagered, opts);

    const floorScaled = Math.floor(adjusted * floorDef.payoutMultiplier);
    if (opts?.jackpotTier || (floorScaled >= Math.max(5000, wagered * 8) && floorScaled > 0)) {
      onGrandCelebration({
        kind: opts?.jackpotTier ? 'jackpot' : 'mega_win',
        badge: opts?.jackpotTier ? `🚨 ${opts.jackpotTier.toUpperCase()} TABLE JACKPOT!` : '🔥 HIGH-ROLLER TABLE HIT!',
        title: `${table.name.toUpperCase()} BIG PAYOUT!`,
        subtitle: `${dealer.name} slides your winning stack across Floor ${floorDef.floor}!`,
        amount: floorScaled,
      });
    } else if (adjusted > wagered) {
      vegasAnnouncer.playCrowdCheer('small');
      vegasAnnouncer.announceTableCall(
        table.type === 'blackjack'
          ? 'WINNER AT THE TABLE! PAY THE PLAYER!'
          : table.type === 'craps'
          ? 'WINNER ON THE LINE! PAY THE SHOOTER!'
          : table.type === 'roulette'
          ? 'WINNER ON THE WHEEL!'
          : 'YOU WIN! NICE PLAY!'
      );
    }

    if (adjusted > wagered) {
      setDealerMood('happy');
      setDealerLine(dealer.winQuips[Math.floor(Math.random() * dealer.winQuips.length)]);
      const heatGain = 26 + Math.floor(Math.random() * 20);
      setPitHeat((h) => {
        const next = Math.min(100, h + heatGain);
        if (next >= 100 && !activePitBoss) {
          const boss = PIT_BOSSES[Math.floor(Math.random() * PIT_BOSSES.length)];
          window.setTimeout(() => {
            casinoAudio.playPitBossAlert();
            vegasAnnouncer.announceTableCall(`WATCH OUT! ${boss.name} IS AT YOUR TABLE!`);
            setDealerMood('tense');
            setDealerLine(`Uh-oh… ${boss.name} is walking straight over to our table!`);
            setActivePitBoss(boss);
          }, 420);
        }
        return next;
      });
    } else if (wagered > 0) {
      setDealerMood('idle');
      setDealerLine(dealer.loseQuips[Math.floor(Math.random() * dealer.loseQuips.length)]);
      setPitHeat((h) => Math.max(8, h - 10));
    }
  };

  // Counter-Move 1: Flash Nana Members Card
  const handleFlashCard = () => {
    if (!activePitBoss) return;
    const bonusChance = state.ownedPerks.includes('high_roller_pass') ? 0.2 : 0;
    const success = Math.random() < Math.min(1, tier.pitBossResistance + bonusChance);
    if (success) {
      casinoAudio.playWin('big');
      onPitBossOutsmart(200, 0);
      setDealerMood('happy');
      setDealerLine(
        `Nice move! ${activePitBoss.name} saw your ${tier.name} Card and backed right off (+200 Comps)!`
      );
      setTableModifier({ mult: 1.15, label: 'VIP RESPECT (+15% NEXT WIN)', handsLeft: 2 });
    } else {
      casinoAudio.playClick();
      setDealerMood('tense');
      setDealerLine(
        `${activePitBoss.name} scoffed at ${tier.name} — Cold Deck applied (-15% on next win). Upgrade your Members Card!`
      );
      setTableModifier({ mult: 0.85, label: 'PIT BOSS COLD DECK (-15% NEXT WIN)', handsLeft: 1 });
    }
    setPitHeat(15);
    setActivePitBoss(null);
  };

  // Counter-Move 2: Tip the Dealer ($150)
  const handleTipDealer = () => {
    if (!activePitBoss) return;
    const tip = Math.min(150, state.credits);
    if (tip > 0) onPlaceWager(tip, table.id, false);
    casinoAudio.playChip();
    onPitBossOutsmart(120, 0);
    setDealerMood('happy');
    setDealerLine(
      `Appreciate the tip! I told ${activePitBoss.name} you’re cool — +25% Hot Table Boost active!`
    );
    setTableModifier({ mult: 1.25, label: 'DEALER FAVOR (+25% NEXT WIN)', handsLeft: 2 });
    setPitHeat(0);
    setActivePitBoss(null);
  };

  // Counter-Move 3: High-Roller Bluff Challenge!
  const handleBluffPitBoss = () => {
    if (!activePitBoss) return;
    const wonBluff = Math.random() < 0.55;
    if (wonBluff) {
      const reward = Math.floor(2500 * floorDef.payoutMultiplier);
      onPitBossOutsmart(300, reward);
      onCelebrate();
      onGrandCelebration({
        kind: 'mega_win',
        badge: '🕵️ PIT BOSS OUTSMARTED!',
        title: `YOU CALLED ${activePitBoss.nickname}'S BLUFF!`,
        subtitle: `The whole pit cheered! +${formatMoney(reward)} Bonus & 2x Payout on your next win!`,
        amount: reward,
        bonusComps: 300,
      });
      setDealerMood('happy');
      setDealerLine(`LEGENDARY! ${activePitBoss.name} stormed off — 2x BUSTER MULTIPLIER armed!`);
      setTableModifier({ mult: 2.0, label: '🔥 PIT BOSS BUSTER (2x NEXT WIN!)', handsLeft: 1 });
    } else {
      casinoAudio.playPitBossAlert();
      setDealerMood('tense');
      setDealerLine(
        `${activePitBoss.name} called your bluff and imposed a -20% Pit Tax for 2 hands!`
      );
      setTableModifier({ mult: 0.8, label: '⚠️ PIT BOSS TAX (-20% FOR 2 HANDS)', handsLeft: 2 });
    }
    setPitHeat(10);
    setActivePitBoss(null);
  };

  const commonProps = {
    gameId: table.id,
    credits: state.credits,
    miniJackpot: state.jackpots.mini,
    onPlaceWager,
    onRecordPayout: wrappedRecordPayout,
    onCelebrate,
  };

  return (
    <div
      className="game-sheet"
      style={{ '--neon-a': table.accentColor, '--neon-b': '#ffd700' } as React.CSSProperties}
    >
      <div className="slot-cabinet-frame table-frame">
        <header className="cabinet-header">
          <div>
            <span className="era-pill">
              FLOOR {floorDef.floor} ({floorDef.payoutMultiplier}x) • {table.era} • CLASSIC TABLE
            </span>
            <h1 className="cabinet-title">{table.name}</h1>
            <p className="cabinet-sub">{table.subtitle}</p>
          </div>
          <div className="cabinet-header-actions">
            <div className="bankroll-pill">
              <span>BANKROLL</span>
              <strong>{formatMoney(state.credits)}</strong>
            </div>
            <button type="button" className="icon-pill-btn danger" onClick={onClose}>
              <X size={18} /> Stand Up
            </button>
          </div>
        </header>

        {/* Live Animated Vegas Dealer & Pit Boss Surveillance Bar */}
        <div className={`dealer-pitboss-bar mood-${dealerMood}`}>
          <div className="dealer-badge">
            <div className="dealer-avatar">{dealer.avatarEmoji}</div>
            <div>
              <strong>
                {dealer.name} <small>({dealer.title})</small>
              </strong>
              <p className="dealer-speech">&ldquo;{dealerLine}&rdquo;</p>
            </div>
          </div>

          <div className="pitboss-meter-box">
            <div className="pb-meter-top">
              <span>
                <ShieldAlert size={13} /> PIT BOSS HEAT
              </span>
              <strong className={pitHeat >= 75 ? 'pink-txt' : 'gold-txt'}>{pitHeat}%</strong>
            </div>
            <div className="bonus-meter-track">
              <div
                className="pit-heat-fill"
                style={{ width: `${pitHeat}%` }}
              />
            </div>
            {tableModifier && (
              <span className={`modifier-tag ${tableModifier.mult >= 1 ? 'good' : 'bad'}`}>
                {tableModifier.label} ({tableModifier.handsLeft}h)
              </span>
            )}
          </div>
        </div>

        {/* Active Classic Table Game */}
        {table.type === 'blackjack' && <BlackjackGame {...commonProps} />}
        {table.type === 'roulette' && <RouletteGame {...commonProps} />}
        {table.type === 'videopoker' && <VideoPokerGame {...commonProps} />}
        {table.type === 'craps' && <CrapsGame {...commonProps} />}
        {table.type === 'baccarat' && <BaccaratGame {...commonProps} />}
        {table.type === 'moneywheel' && <MoneyWheelGame {...commonProps} />}
      </div>

      {/* PIT BOSS INTERVENTION MODAL (Watch out at the tables!) */}
      {activePitBoss && (
        <div className="bonus-overlay" role="dialog" aria-label="Pit Boss Table Inspection">
          <div className="pitboss-alert-card">
            <div className="pb-portrait">{activePitBoss.avatarEmoji}</div>
            <span className="era-pill danger-pill">🚨 PIT BOSS WATCHING YOUR TABLE!</span>
            <h2>{activePitBoss.name}</h2>
            <p className="pb-taunt">&ldquo;{activePitBoss.taunt}&rdquo;</p>
            <div className="pb-threat-box">
              <strong>THREAT:</strong> {activePitBoss.threatLabel}
            </div>

            <div className="pb-choices">
              <button type="button" className="btn-action gold" onClick={handleFlashCard}>
                <CreditCard size={16} />
                Flash {tier.name} Card ({Math.round(Math.min(1, tier.pitBossResistance + (state.ownedPerks.includes('high_roller_pass') ? 0.2 : 0)) * 100)}% Deflect)
              </button>
              <button type="button" className="btn-action cyan" onClick={handleTipDealer}>
                <Sparkles size={16} />
                Tip Dealer $150 (+25% Next Win &amp; Clear Heat)
              </button>
              <button type="button" className="btn-action pink" onClick={handleBluffPitBoss}>
                🎲 High-Roller Bluff (55%: Win 2x Buster + Bonus!)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
