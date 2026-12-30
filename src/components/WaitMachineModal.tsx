import React from 'react';
import { Clock, Play, X } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import type { OccupiedSlotInfo, SlotMachineDef } from '../types/casino';

interface WaitMachineModalProps {
  machine: SlotMachineDef;
  occupant: OccupiedSlotInfo | null;
  onNudge: () => void;
  onSitNow: () => void;
  onClose: () => void;
}

export const WaitMachineModal: React.FC<WaitMachineModalProps> = ({
  machine,
  occupant,
  onNudge,
  onSitNow,
  onClose,
}) => {
  const isOpenNow = !occupant;

  return (
    <div className="modal-backdrop">
      <div className="studio-modal wait-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">
              {isOpenNow ? '✅ STOOL JUST OPENED UP!' : '⏳ MACHINE OCCUPIED — WATCHING PLAYER'}
            </span>
            <h1>{machine.name}</h1>
            <p className="cabinet-sub">
              {machine.maxLines} Lines • {machine.era} • Real Vegas Floor Queue
            </p>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Leave
          </button>
        </header>

        {isOpenNow ? (
          <div className="wait-open-box">
            <div className="cel-trophy">🎰✨</div>
            <h2>The Player Just Cashed Out &amp; Walked Away!</h2>
            <p className="muted">
              Grab the stool fast before another casino guest sits down!
            </p>
            <button
              type="button"
              className="btn-gold-lg"
              onClick={() => {
                casinoAudio.playChip();
                onSitNow();
              }}
            >
              <Play size={18} /> GRAB THE STOOL &amp; PLAY {machine.name.toUpperCase()}!
            </button>
          </div>
        ) : (
          <div className="wait-busy-box">
            <div className="npc-head-row">
              <div
                className="npc-avatar-circle"
                style={{ background: occupant.outfitColor, borderColor: '#ffd700' }}
              >
                {occupant.npcEmoji}
              </div>
              <div>
                <h2 style={{ margin: 0 }}>{occupant.npcName} is Playing This Machine</h2>
                <p className="cyan-txt" style={{ margin: '4px 0 0', fontWeight: 800 }}>
                  <Clock size={14} style={{ verticalAlign: 'middle' }} /> Estimated{' '}
                  <strong>{occupant.spinsRemaining}</strong> spin
                  {occupant.spinsRemaining > 1 ? 's' : ''} remaining…
                </p>
              </div>
            </div>

            <div className="npc-speech-bubble">{occupant.lastActionText}</div>

            <p className="muted">
              Just like a real crowded Vegas floor, you can stand behind and watch until they cash out — or walk over to an open cabinet.
            </p>

            <div className="bj-action-row">
              <button
                type="button"
                className="btn-action gold"
                onClick={() => {
                  casinoAudio.playClick();
                  onNudge();
                }}
              >
                👋 Politely Ask &ldquo;Almost Done?&rdquo; (Speed Up)
              </button>
              <button type="button" className="btn-action cyan" onClick={onClose}>
                Find Another Open Machine
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
