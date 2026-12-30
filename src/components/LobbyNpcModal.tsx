import React, { useMemo, useState } from 'react';
import { X, Flame, Sparkles, Coins } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { SLOT_MACHINES, formatMoney, getFloorDef } from '../data/casinoData';
import type { CelebrationPayload, LobbyNpcDef, PlayerSaveState } from '../types/casino';

interface LobbyNpcModalProps {
  npc: LobbyNpcDef;
  state: PlayerSaveState;
  onClaimReward: (
    npcId: string,
    credits: number,
    comps: number,
    tickets: number,
    hotGameId?: string
  ) => void;
  onWalkToMachine: (machineId: string) => void;
  onGrandCelebration: (payload: Omit<CelebrationPayload, 'id'>) => void;
  onClose: () => void;
}

export const LobbyNpcModal: React.FC<LobbyNpcModalProps> = ({
  npc,
  state,
  onClaimReward,
  onWalkToMachine,
  onGrandCelebration,
  onClose,
}) => {
  const floorDef = getFloorDef(state.currentFloor);
  const cooldownUntil = state.npcCooldowns[npc.id] ?? 0;
  const onCooldown = Date.now() < cooldownUntil;
  const secsLeft = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));

  const suggestedMachine = useMemo(() => {
    const unlocked = SLOT_MACHINES.filter((m) => m.unlockLevel <= state.level || !m.vipOnly);
    return unlocked[Math.floor(Math.random() * unlocked.length)] ?? SLOT_MACHINES[0];
  }, [state.level]);

  const [greeting] = useState(
    () => npc.lines[Math.floor(Math.random() * npc.lines.length)]
  );
  const [result, setResult] = useState<{
    text: string;
    hotId?: string;
  } | null>(null);

  const handleHotTip = () => {
    if (onCooldown || result) return;
    const bonusComps = Math.floor(140 * floorDef.payoutMultiplier);
    const bonusCash = Math.floor(800 * floorDef.payoutMultiplier);
    casinoAudio.playBonusTrigger();
    onClaimReward(npc.id, bonusCash, bonusComps, 6, suggestedMachine.id);
    setResult({
      text: `🔥 HOT TIP LOCKED IN! "${suggestedMachine.name}" is running RED HOT for your next 10 spins (+25% Wilds & Jackpot Luck)! Plus +${formatMoney(bonusCash)} & +${bonusComps} Comps!`,
      hotId: suggestedMachine.id,
    });
  };

  const handleCoinFlip = (call: 'HEADS' | 'TAILS') => {
    if (onCooldown || result) return;
    casinoAudio.playCoinDrop(6);
    const flip = Math.random() < 0.58 ? call : call === 'HEADS' ? 'TAILS' : 'HEADS';
    if (flip === call) {
      const cash = Math.floor(2500 * floorDef.payoutMultiplier);
      const comps = Math.floor(320 * floorDef.payoutMultiplier);
      onClaimReward(npc.id, cash, comps, 10);
      onGrandCelebration({
        kind: 'random_bonus',
        badge: `🪙 ${npc.name.toUpperCase()} COIN FLIP WIN!`,
        title: `CALLED ${call} — PERFECT CALL!`,
        subtitle: `${npc.name} tossed you a stack of vintage Vegas chips & +${comps} Member Comps!`,
        amount: cash,
        bonusComps: comps,
      });
      setResult({
        text: `🪙 It landed ${flip}! You beat ${npc.name} and won +${formatMoney(cash)}, +${comps} Comps & +10 3:00 AM Tickets!`,
      });
    } else {
      const comps = Math.floor(90 * floorDef.payoutMultiplier);
      onClaimReward(npc.id, 300, comps, 5);
      setResult({
        text: `🪙 Landed ${flip}! Close one — ${npc.name} still slipped you +$300, +${comps} Comps & +5 Raffle Tickets for being a good sport!`,
      });
    }
  };

  const handleLobbyGift = () => {
    if (onCooldown || result) return;
    const cash = Math.floor(1200 * floorDef.payoutMultiplier);
    const comps = Math.floor(200 * floorDef.payoutMultiplier);
    casinoAudio.playWin('big');
    onClaimReward(npc.id, cash, comps, 8);
    setResult({
      text: `🎁 ${npc.name} shared a lobby VIP bonus: +${formatMoney(cash)}, +${comps} Member Comp Points & +8 3:00 AM Drawing Tickets!`,
    });
  };

  return (
    <div className="modal-backdrop">
      <div className="studio-modal npc-modal">
        <header className="modal-head">
          <div className="npc-head-row">
            <div
              className="npc-avatar-circle"
              style={{ borderColor: npc.accentColor, background: npc.outfitColor }}
            >
              {npc.avatarEmoji}
            </div>
            <div>
              <span className="era-pill">FLOOR {floorDef.floor} LOBBY STRANGER</span>
              <h1>{npc.name}</h1>
              <p className="cabinet-sub">{npc.role}</p>
            </div>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Bye
          </button>
        </header>

        <div className="npc-speech-bubble">
          &ldquo;{greeting}&rdquo;
        </div>

        {result ? (
          <div className="npc-result-box">
            <p className="gold-txt big-msg">{result.text}</p>
            <div className="bj-action-row">
              {result.hotId && (
                <button
                  type="button"
                  className="btn-gold-lg"
                  onClick={() => {
                    onClose();
                    onWalkToMachine(result.hotId!);
                  }}
                >
                  🔥 WALK STRAIGHT TO {suggestedMachine.name.toUpperCase()}!
                </button>
              )}
              <button type="button" className="btn-action cyan" onClick={onClose}>
                BACK TO LOBBY FLOOR
              </button>
            </div>
          </div>
        ) : onCooldown ? (
          <div className="npc-result-box">
            <p className="cyan-txt">
              {npc.name} just gave you a tip! Chat with another stranger in the lobby or check back in{' '}
              <strong>{secsLeft}s</strong>.
            </p>
            <button type="button" className="btn-action cyan" onClick={onClose}>
              KEEP EXPLORING LOBBY
            </button>
          </div>
        ) : (
          <div className="npc-actions-grid">
            <button type="button" className="npc-choice-card hot" onClick={handleHotTip}>
              <Flame size={22} />
              <strong>Ask Which Machine Is HOT!</strong>
              <small>
                Marks a cabinet 🔥 HOT (+25% luck for 10 spins) + free cash &amp; comps!
              </small>
            </button>

            <button type="button" className="npc-choice-card" onClick={() => handleCoinFlip('HEADS')}>
              <Coins size={22} />
              <strong>1982 Silver Dollar Flip (HEADS)</strong>
              <small>
                Win +{formatMoney(Math.floor(2500 * floorDef.payoutMultiplier))} &amp; +320 Comps!
              </small>
            </button>

            <button type="button" className="npc-choice-card" onClick={() => handleCoinFlip('TAILS')}>
              <Coins size={22} />
              <strong>1982 Silver Dollar Flip (TAILS)</strong>
              <small>
                Win +{formatMoney(Math.floor(2500 * floorDef.payoutMultiplier))} &amp; +320 Comps!
              </small>
            </button>

            <button type="button" className="npc-choice-card" onClick={handleLobbyGift}>
              <Sparkles size={22} />
              <strong>Trade Vegas Stories &amp; Comps</strong>
              <small>
                Guaranteed +{formatMoney(Math.floor(1200 * floorDef.payoutMultiplier))}, Comps &amp; 3AM Tickets!
              </small>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
