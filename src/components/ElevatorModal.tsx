import React, { useState } from 'react';
import { X, Lock, ArrowUpCircle } from 'lucide-react';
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
  const [selectedFloor, setSelectedFloor] = useState<number>(state.currentFloor);
  const [riding, setRiding] = useState(false);
  const [doorsClosed, setDoorsClosed] = useState(false);
  const [ledFloor, setLedFloor] = useState(state.currentFloor);
  const [direction, setDirection] = useState<'UP' | 'DOWN' | 'IDLE'>('IDLE');

  const currentDef = getFloorDef(state.currentFloor);
  const previewDef = getFloorDef(selectedFloor);
  const hasNext = state.highestUnlockedFloor < CASINO_FLOORS.length;
  const nextDef = hasNext ? getFloorDef(state.highestUnlockedFloor + 1) : null;

  const pct = (val: number, req: number) =>
    req <= 0 ? 100 : Math.min(100, Math.round((val / req) * 100));

  const pressRideButton = (targetFloor: number, isPromotion = false) => {
    if (riding) return;
    if (!isPromotion && (targetFloor < 1 || targetFloor > state.highestUnlockedFloor)) return;
    if (!isPromotion && targetFloor === state.currentFloor) {
      onClose();
      return;
    }

    casinoAudio.playClick();
    setSelectedFloor(targetFloor);
    setRiding(true);
    setDoorsClosed(true);
    setDirection(targetFloor > state.currentFloor ? 'UP' : 'DOWN');

    // Step LED indicator from currentFloor -> targetFloor!
    const startF = state.currentFloor;
    const stepDir = targetFloor > startF ? 1 : -1;
    let cur = startF;

    const iv = window.setInterval(() => {
      if (cur === targetFloor) {
        window.clearInterval(iv);
        casinoAudio.playElevatorChime();
        setDirection('IDLE');
        setDoorsClosed(false);
        window.setTimeout(() => {
          setRiding(false);
          if (isPromotion) {
            onPromoteNext();
          } else {
            onTravelToFloor(targetFloor);
          }
          onClose();
        }, 480);
      } else {
        cur += stepDir;
        setLedFloor(cur);
        casinoAudio.playReelTick();
      }
    }, Math.max(120, Math.min(280, 900 / Math.max(1, Math.abs(targetFloor - startF)))));
  };

  return (
    <div className="modal-backdrop">
      <div className="studio-modal elevator-cab-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">🛗 INSIDE GOLDEN TOWER ELEVATOR • 20 FLOORS</span>
            <h1>
              Floor {currentDef.floor}: {currentDef.name}
            </h1>
            <p className="cabinet-sub">
              Press any lit brass floor button (1–{state.highestUnlockedFloor}) to ride, or insert your earned promotion key upstairs!
            </p>
          </div>
          <button type="button" className="icon-pill-btn danger" disabled={riding} onClick={onClose}>
            <X size={18} /> Step Out
          </button>
        </header>

        {/* Interactive 3D-Styled Brass Elevator Cab Window + LED Floor Counter */}
        <div className="elevator-cab-stage">
          <div className="elevator-led-strip">
            <span className="led-dir">
              {direction === 'UP' ? '▲ GOING UP' : direction === 'DOWN' ? '▼ GOING DOWN' : '● STOPPED'}
            </span>
            <strong className="led-num">F{String(ledFloor).padStart(2, '0')}</strong>
            <span className="led-name">{getFloorDef(ledFloor).name}</span>
          </div>

          <div className="elevator-doors-frame">
            <div className="elevator-interior-preview" style={{ background: previewDef.carpetPrimary }}>
              <span className="era-pill">{previewDef.eraTag}</span>
              <h2>{previewDef.name}</h2>
              <p>
                {previewDef.payoutMultiplier}x Floor Payouts • {previewDef.subtitle}
              </p>
              {selectedFloor !== state.currentFloor && selectedFloor <= state.highestUnlockedFloor && !riding && (
                <button
                  type="button"
                  className="btn-gold-lg"
                  onClick={() => pressRideButton(selectedFloor, false)}
                >
                  🛗 CLOSE DOORS &amp; RIDE TO FLOOR {selectedFloor}!
                </button>
              )}
            </div>
            <div className={`brass-door left ${doorsClosed ? 'closed' : ''}`}>
              <span>NANA</span>
            </div>
            <div className={`brass-door right ${doorsClosed ? 'closed' : ''}`}>
              <span>MANIA</span>
            </div>
          </div>
        </div>

        {/* Interactive Brass 1–20 Push-Button Wall Panel */}
        <div className="brass-button-panel">
          <div className="panel-title">PRESS FLOOR BUTTON (1–20) — EARN YOUR WAY UP!</div>
          <div className="elevator-push-grid">
            {CASINO_FLOORS.map((fl) => {
              const unlocked = fl.floor <= state.highestUnlockedFloor;
              const isSelected = fl.floor === selectedFloor;
              const isHere = fl.floor === state.currentFloor;
              return (
                <button
                  key={fl.floor}
                  type="button"
                  disabled={!unlocked || riding}
                  className={`brass-push-btn ${unlocked ? 'lit' : 'locked'} ${
                    isSelected ? 'selected' : ''
                  } ${isHere ? 'here' : ''}`}
                  onClick={() => {
                    casinoAudio.playChip();
                    setSelectedFloor(fl.floor);
                    if (fl.floor !== state.currentFloor) {
                      pressRideButton(fl.floor, false);
                    }
                  }}
                >
                  <span className="push-circle">{unlocked ? fl.floor : <Lock size={12} />}</span>
                  <small>{fl.payoutMultiplier}x</small>
                </button>
              );
            })}
          </div>
        </div>

        {/* Earn-Your-Way-Up Next Floor Keycard Promotion Gate */}
        {nextDef ? (
          <section className={`promotion-gate-card ${isNextFloorReady ? 'ready' : ''}`}>
            <div className="promo-head">
              <div>
                <span className="era-pill">KEYCARD PROMOTION GATE: FLOOR {nextDef.floor}</span>
                <h2>
                  {nextDef.name} ({nextDef.payoutMultiplier}x Payouts)
                </h2>
              </div>
              <div className="promo-bonus-badge">
                <small>PROMOTION BONUS</small>
                <strong>+{formatMoney(nextDef.promotionBonus)}</strong>
              </div>
            </div>

            <div className="promo-req-grid">
              <div className="promo-req">
                <div className="req-lbl">
                  <span>Level</span>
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
                  <span>Wagered</span>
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
                  <span>Won</span>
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
                disabled={riding}
                onClick={() => pressRideButton(nextDef.floor, true)}
              >
                <ArrowUpCircle size={20} /> SWIPE KEYCARD &amp; RIDE UP TO FLOOR {nextDef.floor}!
              </button>
            ) : (
              <div className="locked-gate-note">
                <Lock size={15} /> Earn the milestones above to unlock Floor {nextDef.floor} — you can always revisit unlocked floors below!
              </div>
            )}
          </section>
        ) : (
          <div className="promotion-gate-card ready">
            <h2>👑 ALL 20 FLOORS UNLOCKED! RIDE FREELY TO ANY FLOOR!</h2>
          </div>
        )}
      </div>
    </div>
  );
};
