import React, { useState } from 'react';
import { X, Skull, Trophy, Flame } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { formatMoney, getFloorDef } from '../data/casinoData';
import { RouletteWheel3DStage } from '../three/TableGame3DStage';
import type { CelebrationPayload, JackpotTier, PlayerSaveState } from '../types/casino';

interface SideBonusGamesModalProps {
  state: PlayerSaveState;
  onPlaceWager: (amount: number, gameId: string, isSlot: boolean) => boolean;
  onRecordPayout: (
    payout: number,
    wagered: number,
    opts?: { jackpotTier?: JackpotTier; skipFloorScale?: boolean }
  ) => void;
  onGrandCelebration: (payload: Omit<CelebrationPayload, 'id'>) => void;
  onClose: () => void;
}

// High-risk Bonus Roulette pockets — over HALF pay $0 (real Vegas house risk!)
const BONUS_ROULETTE_OUTCOMES = [
  { label: '💀 HOUSE WINS ($0)', mult: 0, isBust: true },
  { label: '💀 EMPTY POCKET ($0)', mult: 0, isBust: true },
  { label: '💀 BUSTED ($0)', mult: 0, isBust: true },
  { label: '💀 ZERO PAY ($0)', mult: 0, isBust: true },
  { label: '💀 HOUSE EDGE ($0)', mult: 0, isBust: true },
  { label: '💀 NO BONUS ($0)', mult: 0, isBust: true },
  { label: '💀 WHAMMY ($0)', mult: 0, isBust: true },
  { label: '✨ 2x RETURN', mult: 2, isBust: false },
  { label: '✨ 2x RETURN', mult: 2, isBust: false },
  { label: '🔥 4x BONUS', mult: 4, isBust: false },
  { label: '💎 8x HIGH-TIER', mult: 8, isBust: false },
  { label: '👑 18x SUPER WHEEL', mult: 18, isBust: false },
  { label: '🚨 MINI JACKPOT!', mult: 0, jp: 'mini' as JackpotTier, isBust: false },
];

const VAULT_TIERS = [
  { tier: 1, name: 'Bronze Vault', mult: 1.8, safeDoors: 2 },
  { tier: 2, name: 'Silver Vault', mult: 3.4, safeDoors: 2 },
  { tier: 3, name: 'Gold High-Tier', mult: 7.0, safeDoors: 2 },
  { tier: 4, name: 'Diamond Danger Tier', mult: 16.0, safeDoors: 1 },
  { tier: 5, name: 'NANA SKY VAULT (SUMMIT)', mult: 45.0, safeDoors: 1 },
];

export const SideBonusGamesModal: React.FC<SideBonusGamesModalProps> = ({
  state,
  onPlaceWager,
  onRecordPayout,
  onGrandCelebration,
  onClose,
}) => {
  const floorDef = getFloorDef(state.currentFloor);
  const [tab, setTab] = useState<'roulette' | 'vault'>('roulette');

  // Game 1: 3D High-Risk Bonus Roulette
  const [rStake, setRStake] = useState(500);
  const [rSpinning, setRSpinning] = useState(false);
  const [rNonce, setRNonce] = useState(0);
  const [rMsg, setRMsg] = useState(
    'Spin the 3D Bonus Roulette! Huge multipliers & Jackpots — OR land on 💀 HOUSE WINS ($0)!'
  );

  // Game 2: 5-Tier High-Risk Vault Climb (Can bust to $0 at any door!)
  const [vStake, setVStake] = useState(500);
  const [vActive, setVActive] = useState(false);
  const [vTierIdx, setVTierIdx] = useState(0);
  const [vPot, setVPot] = useState(0);
  const [vMsg, setVMsg] = useState(
    'Pick the right steel vault door to climb 5 High-Risk Tiers. Hit a Trap Door and lose EVERYTHING ($0)!'
  );

  const spinBonusRoulette = () => {
    if (rSpinning) return;
    if (state.credits < rStake) {
      setRMsg('Not enough credits! Lower your stake.');
      return;
    }
    if (!onPlaceWager(rStake, 'side-bonus-roulette', false)) return;

    setRSpinning(true);
    setRNonce((n) => n + 1);
    casinoAudio.playLeverPull();

    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks++;
      casinoAudio.playWheelTick();
      if (ticks > 14) window.clearInterval(iv);
    }, 130);

    window.setTimeout(() => {
      window.clearInterval(iv);
      const outcome =
        BONUS_ROULETTE_OUTCOMES[Math.floor(Math.random() * BONUS_ROULETTE_OUTCOMES.length)];

      if (outcome.isBust) {
        casinoAudio.playPitBossAlert();
        onRecordPayout(0, rStake);
        setRMsg(`💀 ${outcome.label} — You won NOTHING ($0)! Real Vegas risk!`);
      } else if (outcome.jp) {
        const win = state.jackpots.mini;
        onRecordPayout(win, rStake, { jackpotTier: 'mini' });
        onGrandCelebration({
          kind: 'jackpot',
          badge: '🎡 3D BONUS ROULETTE JACKPOT!',
          title: 'MINI JACKPOT POCKET HIT!',
          subtitle: `The 3D ivory ball dropped straight into gold on Floor ${floorDef.floor}!`,
          amount: Math.floor(win * floorDef.payoutMultiplier),
        });
        setRMsg(`🚨 HIT ${outcome.label}!`);
      } else {
        const win = Math.floor(rStake * outcome.mult);
        onRecordPayout(win, rStake);
        const scaled = Math.floor(win * floorDef.payoutMultiplier);
        if (outcome.mult >= 8) {
          onGrandCelebration({
            kind: 'bonus_board',
            badge: '🎡 3D BONUS ROULETTE BIG HIT!',
            title: `${outcome.label}!`,
            subtitle: `High-risk spin paid off massively on Floor ${floorDef.floor}!`,
            amount: scaled,
          });
        } else {
          casinoAudio.playWin('big');
        }
        setRMsg(`🎉 ${outcome.label} → WON ${formatMoney(scaled)}!`);
      }
      setRSpinning(false);
    }, 2200);
  };

  const startVaultClimb = () => {
    if (vActive) return;
    if (state.credits < vStake) {
      setVMsg('Not enough credits to enter the Vault Climb!');
      return;
    }
    if (!onPlaceWager(vStake, 'side-vault-climb', false)) return;
    casinoAudio.playChip();
    setVActive(true);
    setVTierIdx(0);
    setVPot(0);
    setVMsg('Tier 1 (Bronze Vault): Pick 1 of the 3 Steel Doors! Watch out for the Trap Door ($0)!');
  };

  const pickVaultDoor = (doorNum: number) => {
    if (!vActive) return;
    const cfg = VAULT_TIERS[vTierIdx];
    // 2/3 safe on Tiers 1-3, brutal 1/3 safe on Tiers 4-5!
    const safeRoll = Math.random() < cfg.safeDoors / 3;
    if (!safeRoll) {
      casinoAudio.playPitBossAlert();
      onRecordPayout(0, vStake);
      setVActive(false);
      setVPot(0);
      setVMsg(
        `💀 DOOR #${doorNum} WAS A HOUSE TRAP! Your entire Vault Climb wiped out to $0!`
      );
      return;
    }

    const nextPot = Math.floor(vStake * cfg.mult);
    casinoAudio.playWin('big');
    if (vTierIdx === VAULT_TIERS.length - 1) {
      // Conquered Tier 5 Summit!!
      const finalScaled = Math.floor(nextPot * floorDef.payoutMultiplier);
      onRecordPayout(nextPot, vStake);
      setVActive(false);
      setVPot(0);
      onGrandCelebration({
        kind: 'jackpot',
        badge: '👑 5-TIER VAULT SUMMIT CONQUERED!',
        title: 'NANA SKY VAULT 45x CLEAR!',
        subtitle: `Unbelievable nerve! Beat all 5 high-risk vault tiers on Floor ${floorDef.floor}!`,
        amount: finalScaled,
        bonusComps: 500,
      });
      setVMsg(`👑 CONQUERED ALL 5 TIERS! WON ${formatMoney(finalScaled)}!`);
    } else {
      setVPot(nextPot);
      setVTierIdx((i) => i + 1);
      setVMsg(
        `✅ Door #${doorNum} SAFE! Vault Pot is now ${formatMoney(
          Math.floor(nextPot * floorDef.payoutMultiplier)
        )}. CASH OUT NOW or risk Tier ${vTierIdx + 2}!`
      );
    }
  };

  const cashOutVault = () => {
    if (!vActive || vPot <= 0) return;
    const scaled = Math.floor(vPot * floorDef.payoutMultiplier);
    onRecordPayout(vPot, vStake);
    setVActive(false);
    setVPot(0);
    if (scaled >= vStake * 4) {
      onGrandCelebration({
        kind: 'bonus_board',
        badge: '💰 SMART HIGH-TIER CASHOUT!',
        title: 'VAULT CLIMB PAYOUT!',
        subtitle: 'You walked away before hitting a House Trap!',
        amount: scaled,
      });
    } else {
      casinoAudio.playWin('big');
    }
    setVMsg(`💰 Cashed out safely with ${formatMoney(scaled)}!`);
  };

  return (
    <div className="modal-backdrop">
      <div className="studio-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">⚠️ HIGH-RISK SIDE BONUS GAMES • WIN HUGE OR $0!</span>
            <h1>3D Bonus Roulette &amp; Multi-Tier Vault Climb</h1>
          </div>
          <div className="cabinet-header-actions">
            <div className="bankroll-pill">
              <span>BANKROLL</span>
              <strong>{formatMoney(state.credits)}</strong>
            </div>
            <button type="button" className="icon-pill-btn danger" onClick={onClose}>
              <X size={18} /> Floor
            </button>
          </div>
        </header>

        <div className="pill-row">
          <button
            type="button"
            className={`ctrl-pill ${tab === 'roulette' ? 'active' : ''}`}
            disabled={vActive || rSpinning}
            onClick={() => setTab('roulette')}
          >
            🎡 3D BONUS ROULETTE
          </button>
          <button
            type="button"
            className={`ctrl-pill ${tab === 'vault' ? 'active' : ''}`}
            disabled={rSpinning}
            onClick={() => setTab('vault')}
          >
            🪜 5-TIER VAULT CLIMB
          </button>
        </div>

        {tab === 'roulette' ? (
          <div className="side-bonus-body">
            <RouletteWheel3DStage
              spinning={rSpinning}
              winningNumber={null}
              spinNonce={rNonce}
              bonusMode
            />
            <div className="table-status-banner">{rMsg}</div>
            <div className="chip-bar">
              {[250, 500, 1000, 2500, 5000, 10000].map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={rSpinning}
                  className={`casino-chip ${rStake === v ? 'selected' : ''}`}
                  onClick={() => {
                    casinoAudio.playChip();
                    setRStake(v);
                  }}
                >
                  ${v >= 1000 ? `${v / 1000}K` : v}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn-gold-lg"
              disabled={rSpinning}
              onClick={spinBonusRoulette}
            >
              {rSpinning
                ? '3D WHEEL SPINNING...'
                : `🎡 SPIN 3D BONUS ROULETTE (${formatMoney(rStake)})`}
            </button>
          </div>
        ) : (
          <div className="side-bonus-body">
            <div className="vault-ladder">
              {VAULT_TIERS.map((t, idx) => (
                <div
                  key={t.tier}
                  className={`vl-rung ${vActive && idx === vTierIdx ? 'current' : ''} ${
                    vActive && idx < vTierIdx ? 'cleared' : ''
                  }`}
                >
                  <strong>
                    Tier {t.tier}: {t.name}
                  </strong>
                  <span>
                    {t.mult}x ({t.safeDoors}/3 Safe)
                  </span>
                </div>
              ))}
            </div>

            <div className="table-status-banner">{vMsg}</div>

            {vActive ? (
              <>
                <div className="vault-doors-row">
                  {[1, 2, 3].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="steel-door-btn"
                      onClick={() => pickVaultDoor(d)}
                    >
                      <span className="door-emoji">🚪</span>
                      <strong>VAULT DOOR #{d}</strong>
                      <small>
                        <Flame size={12} /> Risk or <Skull size={12} /> Bust ($0)
                      </small>
                    </button>
                  ))}
                </div>
                {vPot > 0 && (
                  <button type="button" className="btn-action green" onClick={cashOutVault}>
                    <Trophy size={16} /> CASH OUT SAFE (
                    {formatMoney(Math.floor(vPot * floorDef.payoutMultiplier))})
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="chip-bar">
                  {[500, 1000, 2500, 5000, 10000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`casino-chip ${vStake === v ? 'selected' : ''}`}
                      onClick={() => {
                        casinoAudio.playChip();
                        setVStake(v);
                      }}
                    >
                      ${v >= 1000 ? `${v / 1000}K` : v}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn-gold-lg" onClick={startVaultClimb}>
                  🪜 ENTER 5-TIER VAULT CLIMB ({formatMoney(vStake)})
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
