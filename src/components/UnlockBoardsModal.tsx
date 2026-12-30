import React, { useState } from 'react';
import { X, Trophy, CheckCircle2, Lock } from 'lucide-react';
import { UNLOCK_TILES, formatMoney, xpForNextLevel } from '../data/casinoData';
import type { PlayerSaveState, UnlockBoardId } from '../types/casino';

interface UnlockBoardsModalProps {
  state: PlayerSaveState;
  onClaimTile: (tileId: string) => void;
  onClose: () => void;
}

const BOARDS: { id: UnlockBoardId; title: string; subtitle: string; icon: string }[] = [
  { id: 'floor', title: 'Casino Floor Board', subtitle: 'Levels, high-limit wings & 100-line action', icon: '🎰' },
  { id: 'jackpots', title: 'Jackpot Hunter Board', subtitle: 'Bells, sirens, bonus boards & 3:00 AM wins', icon: '🚨' },
  { id: 'wardrobe', title: '80s VIP & Card Board', subtitle: 'Loyalty tiers, perks & hot streaks', icon: '🕶️' },
  { id: 'stamps', title: "Nana's Master Stamps", subtitle: 'Stamp every classic Vegas game on the floor', icon: '🏆' },
];

export const UnlockBoardsModal: React.FC<UnlockBoardsModalProps> = ({
  state,
  onClaimTile,
  onClose,
}) => {
  const [activeBoard, setActiveBoard] = useState<UnlockBoardId>('floor');
  const tiles = UNLOCK_TILES.filter((t) => t.boardId === activeBoard);
  const nextXp = xpForNextLevel(state.level);
  const xpPct = Math.min(100, Math.round((state.xp / nextXp) * 100));

  return (
    <div className="modal-backdrop">
      <div className="studio-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">LEVELS, TIERS & UNLOCK BOARDS</span>
            <h1>Nana Mania Progression Boards</h1>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Close
          </button>
        </header>

        {/* Level & Lifetime Stats Banner */}
        <div className="level-summary-strip">
          <div className="lvl-box">
            <span className="lvl-num">LVL {state.level}</span>
            <div className="lvl-bar-col">
              <small>
                XP: {state.xp.toLocaleString()} / {nextXp.toLocaleString()} ({xpPct}%)
              </small>
              <div className="bonus-meter-track">
                <div className="bonus-meter-fill" style={{ width: `${xpPct}%` }} />
              </div>
            </div>
          </div>
          <div className="mini-stat-pills">
            <span>Spins: <strong>{state.stats.totalSpins}</strong></span>
            <span>Tables: <strong>{state.stats.totalTableHands}</strong></span>
            <span>Jackpots: <strong>{state.stats.jackpotsWon}</strong></span>
            <span>Best Hit: <strong>{formatMoney(state.stats.biggestWin)}</strong></span>
            <span>3AM Wins: <strong>{state.stats.drawingsWon}</strong></span>
          </div>
        </div>

        {/* 4 Unlock Board Tabs */}
        <div className="board-tabs">
          {BOARDS.map((b) => {
            const boardTiles = UNLOCK_TILES.filter((t) => t.boardId === b.id);
            const ready = boardTiles.filter(
              (t) => !state.claimedBoardTiles.includes(t.id) && t.check(state)
            ).length;
            const claimed = boardTiles.filter((t) => state.claimedBoardTiles.includes(t.id)).length;
            return (
              <button
                key={b.id}
                type="button"
                className={`board-tab ${activeBoard === b.id ? 'active' : ''}`}
                onClick={() => setActiveBoard(b.id)}
              >
                <span className="bt-icon">{b.icon}</span>
                <div>
                  <strong>{b.title}</strong>
                  <small>
                    {claimed}/{boardTiles.length} Stamped
                  </small>
                </div>
                {ready > 0 && <span className="notif-dot">{ready}</span>}
              </button>
            );
          })}
        </div>

        {/* Stamp Grid */}
        <div className="unlock-board-grid">
          {tiles.map((tile) => {
            const isClaimed = state.claimedBoardTiles.includes(tile.id);
            const isReady = !isClaimed && tile.check(state);
            return (
              <div
                key={tile.id}
                className={`unlock-tile ${isClaimed ? 'claimed' : ''} ${isReady ? 'ready' : ''}`}
              >
                <div className="ut-top">
                  <span className="ut-icon">{tile.icon}</span>
                  {isClaimed ? (
                    <span className="ut-status claimed">
                      <CheckCircle2 size={14} /> STAMPED
                    </span>
                  ) : isReady ? (
                    <span className="ut-status ready">
                      <Trophy size={14} /> READY!
                    </span>
                  ) : (
                    <span className="ut-status locked">
                      <Lock size={14} /> LOCKED
                    </span>
                  )}
                </div>
                <h3>{tile.title}</h3>
                <p>{tile.requirementText}</p>
                <div className="ut-rewards">
                  <span>+{formatMoney(tile.rewardCredits)}</span>
                  <span>+{tile.rewardComps} Comps</span>
                </div>
                {tile.rewardUnlockItem && (
                  <div className="ut-unlock-note">Unlocks: {tile.rewardUnlockItem}</div>
                )}
                {isReady && (
                  <button
                    type="button"
                    className="btn-gold-sm"
                    onClick={() => onClaimTile(tile.id)}
                  >
                    STAMP & CLAIM REWARD!
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
