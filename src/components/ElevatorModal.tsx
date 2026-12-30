import React from 'react';
import { X, Lock, CheckCircle2, ArrowUpCircle } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { CASINO_FLOORS, formatMoney, getFloorDef } from '../data/casinoData';
import type { PlayerSaveState } from '../types/casino';

interface ElevatorModalProps {
  state: PlayerSaveState;
  isNextFloorReady: boolean;
  onPromoteNext: () => boolean;
  onTravelToFloor: (floorNum: number) => boolean;
  onClose: () => void;
}

export const ElevatorModal: React.FC<ElevatorModalProps> = ({
  state,
  isNextFloorReady,
  onPromoteNext,
  onTravelToFloor,
  onClose,
}) => {
  const currentDef = getFloorDef(state.currentFloor);
  const hasNext = state.highestUnlockedFloor < CASINO_FLOORS.length;
  const nextDef = hasNext ? getFloorDef(state.highestUnlockedFloor + 1) : null;

  const pct = (val: number, req: number) =>
    req <= 0 ? 100 : Math.min(100, Math.round((val / req) * 100));

  return (
    <div className="modal-backdrop">
      <div className="studio-modal elevator-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">🛗 GOLDEN TOWER ELEVATOR • 20 FLOORS</span>
            <h1>
              Currently on Floor {currentDef.floor}: {currentDef.name}
            </h1>
            <p className="cabinet-sub">
              Earn your way upstairs one floor at a time — revisit any unlocked floor (1–{state.highestUnlockedFloor}) anytime!
            </p>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Close
          </button>
        </header>

        {/* Next Floor Promotion Gate */}
        {nextDef ? (
          <section className={`promotion-gate-card ${isNextFloorReady ? 'ready' : ''}`}>
            <div className="promo-head">
              <div>
                <span className="era-pill">NEXT FLOOR TO EARN: FLOOR {nextDef.floor}</span>
                <h2>
                  {nextDef.name} ({nextDef.payoutMultiplier}x Floor Payouts!)
                </h2>
                <p className="muted">{nextDef.subtitle}</p>
              </div>
              <div className="promo-bonus-badge">
                <small>PROMOTION BONUS</small>
                <strong>+{formatMoney(nextDef.promotionBonus)}</strong>
              </div>
            </div>

            <div className="promo-req-grid">
              <div className="promo-req">
                <div className="req-lbl">
                  <span>Casino Level</span>
                  <strong>
                    {state.level} / {nextDef.minLevelReq}
                  </strong>
                </div>
                <div className="bonus-meter-track">
                  <div
                    className="bonus-meter-fill"
                    style={{ width: `${pct(state.level, nextDef.minLevelReq)}%` }}
                  />
                </div>
              </div>

              <div className="promo-req">
                <div className="req-lbl">
                  <span>Lifetime Wagered</span>
                  <strong>
                    {formatMoney(state.totalWagered)} / {formatMoney(nextDef.minWageredReq)}
                  </strong>
                </div>
                <div className="bonus-meter-track">
                  <div
                    className="bonus-meter-fill"
                    style={{ width: `${pct(state.totalWagered, nextDef.minWageredReq)}%` }}
                  />
                </div>
              </div>

              <div className="promo-req">
                <div className="req-lbl">
                  <span>Lifetime Won</span>
                  <strong>
                    {formatMoney(state.totalWon)} / {formatMoney(nextDef.minWinsReq)}
                  </strong>
                </div>
                <div className="bonus-meter-track">
                  <div
                    className="bonus-meter-fill"
                    style={{ width: `${pct(state.totalWon, nextDef.minWinsReq)}%` }}
                  />
                </div>
              </div>
            </div>

            {isNextFloorReady ? (
              <button
                type="button"
                className="btn-gold-lg"
                onClick={() => {
                  casinoAudio.playElevatorChime();
                  onPromoteNext();
                  onClose();
                }}
              >
                <ArrowUpCircle size={20} /> UNLOCK &amp; RIDE UP TO FLOOR {nextDef.floor}! (+
                {formatMoney(nextDef.promotionBonus)})
              </button>
            ) : (
              <div className="locked-gate-note">
                <Lock size={15} /> Keep playing slots, table games &amp; lobby bonuses to earn your Floor {nextDef.floor} key!
              </div>
            )}
          </section>
        ) : (
          <div className="promotion-gate-card ready">
            <h2>👑 SUMMIT CONQUERED — ALL 20 FLOORS UNLOCKED!</h2>
            <p className="muted">
              You have mastered the entire Nana Mania Tower! Ride freely to any floor 1–20 anytime.
            </p>
          </div>
        )}

        {/* 20-Floor Brass Elevator Button Panel (Top Floor 20 down to Floor 1) */}
        <div className="elevator-floor-grid">
          {[...CASINO_FLOORS].reverse().map((fl) => {
            const unlocked = fl.floor <= state.highestUnlockedFloor;
            const isHere = fl.floor === state.currentFloor;
            return (
              <button
                key={fl.floor}
                type="button"
                disabled={!unlocked}
                className={`elevator-btn ${isHere ? 'here' : ''} ${unlocked ? 'unlocked' : 'locked'}`}
                style={
                  unlocked
                    ? { borderColor: isHere ? '#ffd700' : fl.neonPrimary }
                    : undefined
                }
                onClick={() => {
                  if (!unlocked) return;
                  casinoAudio.playElevatorChime();
                  onTravelToFloor(fl.floor);
                  onClose();
                }}
              >
                <div className="eb-top">
                  <span className="eb-num">F{fl.floor}</span>
                  {isHere ? (
                    <span className="eb-tag here">HERE</span>
                  ) : unlocked ? (
                    <CheckCircle2 size={15} color="#38ff8c" />
                  ) : (
                    <Lock size={14} color="#9ca3af" />
                  )}
                </div>
                <strong>{fl.name}</strong>
                <small>
                  {fl.payoutMultiplier}x Payouts • Lvl {fl.minLevelReq}+
                </small>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
