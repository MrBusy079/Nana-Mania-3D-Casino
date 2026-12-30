import React, { useEffect, useState } from 'react';
import { Bell, X, Download, Upload, RotateCcw } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { formatClock, formatMoney, getCardTier } from '../data/casinoData';
import type { ActiveDrawingModal, CasinoSettings, PlayerSaveState } from '../types/casino';

// LIVE 3:00 AM / SURPRISE FLOOR BELL DRAWING RAFFLE MODAL
export const DrawingEventModal: React.FC<{
  drawing: ActiveDrawingModal;
  onResolve: (drawing: ActiveDrawingModal) => void;
  onDismiss: () => void;
}> = ({ drawing, onResolve, onDismiss }) => {
  const [spinIdx, setSpinIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const onResolveRef = React.useRef(onResolve);
  const drawingRef = React.useRef(drawing);
  onResolveRef.current = onResolve;
  drawingRef.current = drawing;

  useEffect(() => {
    setRevealed(false);
    setSpinIdx(0);
    let tick = 0;
    const totalTicks = 22;
    const iv = window.setInterval(() => {
      tick++;
      casinoAudio.playWheelTick();
      if (tick >= totalTicks) {
        window.clearInterval(iv);
        setRevealed(true);
        onResolveRef.current(drawingRef.current);
      } else {
        setSpinIdx((i) => (i + 1) % drawingRef.current.candidates.length);
      }
    }, 95);

    return () => window.clearInterval(iv);
  }, [drawing.id]);

  const shownName = revealed ? drawing.winnerName : drawing.candidates[spinIdx];

  return (
    <div className="modal-backdrop drawing-backdrop">
      <div className={`drawing-bell-card ${revealed && drawing.isPlayerWinner ? 'winner-glow' : ''}`}>
        <div className="bell-anim">🔔</div>
        <span className="era-pill">
          {drawing.type === '3am_grand'
            ? '🕒 3:00 AM GRAND CASINO DRAWING!'
            : '⚡ SURPRISE CASINO FLOOR BELL DRAWING!'}
        </span>
        <h1>ATTENTION NANA MANIA PLAYERS!</h1>
        <p className="drawing-prize">
          FLOOR PRIZE POOL: <strong>{formatMoney(drawing.prizePool)}</strong>
        </p>

        <div className={`raffle-drum ${revealed ? 'locked' : ''}`}>
          <small>{revealed ? 'WINNING NAME DRAWN:' : 'SPINNING THE RAFFLE DRUM...'}</small>
          <div className="drum-name">{shownName}</div>
        </div>

        {revealed && (
          <div className="drawing-outcome">
            {drawing.isPlayerWinner ? (
              <p className="gold-txt big-msg">
                🎉 THAT&apos;S YOU! THE BELLS ARE GOING WILD! +{formatMoney(drawing.prizePool)} &amp; +
                {drawing.bonusComps} COMPS CREDITED!
              </p>
            ) : (
              <p className="cyan-txt">
                {drawing.winnerName} took the {drawing.clockLabel} drawing — you earned +5 Bonus Raffle Tickets for the next 3:00 AM bell!
              </p>
            )}
            <button type="button" className="btn-gold-lg" onClick={onDismiss}>
              BACK TO CASINO FLOOR
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// DRAWINGS CENTER + OFFLINE SAVE & SETTINGS MODAL
export const DrawingsAndSettingsModal: React.FC<{
  state: PlayerSaveState;
  onTriggerDrawing: (type: '3am_grand' | 'hot_seat') => void;
  onUpdateSettings: (partial: Partial<CasinoSettings>) => void;
  onExportSave: () => string;
  onImportSave: (json: string) => boolean;
  onReset: () => void;
  onClose: () => void;
}> = ({
  state,
  onTriggerDrawing,
  onUpdateSettings,
  onExportSave,
  onImportSave,
  onReset,
  onClose,
}) => {
  const [importText, setImportText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  const tier = getCardTier(state.lifetimeCompPoints);
  const minsUntil3am = (180 - state.casinoClockMinutes + 1440) % 1440;
  const hrs = Math.floor(minsUntil3am / 60);
  const mins = minsUntil3am % 60;

  const handleCopySave = () => {
    const json = onExportSave();
    navigator.clipboard?.writeText(json).catch(() => {});
    setImportText(json);
    setSaveNotice('Save JSON copied & shown below — keep it offline anywhere!');
  };

  const handleRestore = () => {
    const ok = onImportSave(importText);
    setSaveNotice(ok ? 'Save imported successfully!' : 'Invalid save JSON format.');
  };

  return (
    <div className="modal-backdrop">
      <div className="studio-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">3:00 AM DRAWINGS &amp; OFFLINE SAVE</span>
            <h1>Floor Drawings, Audio &amp; Progress</h1>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Close
          </button>
        </header>

        <div className="drawing-center-grid">
          {/* 3:00 AM Drawing Panel */}
          <section className="panel-card">
            <h2>
              <Bell size={18} /> 3:00 AM Grand Casino Drawings
            </h2>
            <p className="panel-desc">
              Just like real 1980s Vegas casinos, Nana Mania rings the floor bell every night at{' '}
              <strong>3:00 AM</strong> (plus surprise Hot-Seat bells!) and draws a lucky player&apos;s name.
            </p>
            <div className="drawing-kpi-row">
              <div>
                <small>CASINO CLOCK</small>
                <strong>{formatClock(state.casinoClockMinutes)}</strong>
              </div>
              <div>
                <small>NEXT 3:00 AM</small>
                <strong>
                  {hrs}h {mins}m
                </strong>
              </div>
              <div>
                <small>YOUR TICKETS</small>
                <strong>🎟️ {state.drawingTickets} ({tier.drawingWeightBonus}x)</strong>
              </div>
            </div>

            <button
              type="button"
              className="btn-gold-lg"
              onClick={() => {
                onClose();
                onTriggerDrawing('3am_grand');
              }}
            >
              🔔 RING 3:00 AM DRAWING BELL NOW!
            </button>

            <div className="drawing-history-list">
              <h3>Recent Floor Winners</h3>
              {state.drawingHistory.length === 0 ? (
                <p className="muted">No drawings yet — keep spinning or ring the bell above!</p>
              ) : (
                state.drawingHistory.slice(0, 6).map((h) => (
                  <div key={h.id} className={`dh-row ${h.isPlayer ? 'me' : ''}`}>
                    <span>
                      {h.clockLabel} • <strong>{h.winnerName}</strong>
                    </span>
                    <strong className="gold-txt">{formatMoney(h.prizeAmount)}</strong>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Settings & Offline Save Panel */}
          <section className="panel-card">
            <h2>⚙️ Casino Experience &amp; Offline Save</h2>
            <div className="toggle-list">
              <label className="toggle-row">
                <span>🔊 Retro 80s Bells, Sirens &amp; Reel SFX</span>
                <input
                  type="checkbox"
                  checked={state.settings.soundEnabled}
                  onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                />
              </label>
              <label className="toggle-row">
                <span>🎹 Neon Casino Ambient Synth Hum</span>
                <input
                  type="checkbox"
                  checked={state.settings.ambienceEnabled}
                  onChange={(e) => onUpdateSettings({ ambienceEnabled: e.target.checked })}
                />
              </label>
              <label className="toggle-row">
                <span>🌀 Spinning 3D Casino Floor Camera Orbit</span>
                <input
                  type="checkbox"
                  checked={state.settings.floorSpinCam}
                  onChange={(e) => onUpdateSettings({ floorSpinCam: e.target.checked })}
                />
              </label>
              <label className="toggle-row">
                <span>⚡ Default Turbo Slot Spins</span>
                <input
                  type="checkbox"
                  checked={state.settings.turboDefault}
                  onChange={(e) => onUpdateSettings({ turboDefault: e.target.checked })}
                />
              </label>
              <label className="toggle-row">
                <span>📳 Android Vibration Haptics</span>
                <input
                  type="checkbox"
                  checked={state.settings.hapticsEnabled}
                  onChange={(e) => onUpdateSettings({ hapticsEnabled: e.target.checked })}
                />
              </label>
            </div>

            <div className="offline-save-box">
              <h3>💾 100% Offline Progress Backup</h3>
              <p className="muted">
                Progress auto-saves locally on your device every action. Export or restore your save anytime:
              </p>
              <div className="pill-row">
                <button type="button" className="ctrl-pill" onClick={handleCopySave}>
                  <Download size={14} /> Export Save
                </button>
                <button type="button" className="ctrl-pill" onClick={handleRestore}>
                  <Upload size={14} /> Import JSON
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    className="ctrl-pill danger"
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} /> Reset Progress
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ctrl-pill danger active"
                    onClick={() => {
                      onReset();
                      setConfirmReset(false);
                    }}
                  >
                    CONFIRM RESET?
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="Paste exported save JSON here to restore..."
              />
              {saveNotice && <small className="cyan-txt">{saveNotice}</small>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
