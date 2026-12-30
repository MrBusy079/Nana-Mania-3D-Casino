import React from 'react';
import { X } from 'lucide-react';
import { formatMoney } from '../data/casinoData';
import type { JackpotTier, PlayerSaveState, TableGameDef } from '../types/casino';
import { BlackjackGame } from './tables/BlackjackGame';
import { RouletteGame } from './tables/RouletteGame';
import { VideoPokerGame } from './tables/VideoPokerGame';
import { BaccaratGame, CrapsGame, MoneyWheelGame } from './tables/CrapsBaccaratWheel';

interface TableGameModalProps {
  table: TableGameDef;
  state: PlayerSaveState;
  onPlaceWager: (amount: number, gameId: string, isSlot: boolean) => boolean;
  onRecordPayout: (payout: number, wagered: number, opts?: { jackpotTier?: JackpotTier }) => void;
  onCelebrate: () => void;
  onClose: () => void;
}

export const TableGameModal: React.FC<TableGameModalProps> = ({
  table,
  state,
  onPlaceWager,
  onRecordPayout,
  onCelebrate,
  onClose,
}) => {
  const commonProps = {
    gameId: table.id,
    credits: state.credits,
    miniJackpot: state.jackpots.mini,
    onPlaceWager,
    onRecordPayout,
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
            <span className="era-pill">{table.era} • CLASSIC CASINO TABLE</span>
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

        {table.type === 'blackjack' && <BlackjackGame {...commonProps} />}
        {table.type === 'roulette' && <RouletteGame {...commonProps} />}
        {table.type === 'videopoker' && <VideoPokerGame {...commonProps} />}
        {table.type === 'craps' && <CrapsGame {...commonProps} />}
        {table.type === 'baccarat' && <BaccaratGame {...commonProps} />}
        {table.type === 'moneywheel' && <MoneyWheelGame {...commonProps} />}
      </div>
    </div>
  );
};
