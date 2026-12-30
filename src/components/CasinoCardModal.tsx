import React from 'react';
import { X, Gift, Sparkles, CheckCircle2 } from 'lucide-react';
import {
  CARD_TIERS,
  CASINO_PERKS,
  formatMoney,
  getCardTier,
  getNextCardTier,
} from '../data/casinoData';
import type { PlayerSaveState } from '../types/casino';

interface CasinoCardModalProps {
  state: PlayerSaveState;
  onClaimCashback: () => void;
  onClaimDaily: () => void;
  onBuyPerk: (perkId: string) => void;
  onClose: () => void;
}

export const CasinoCardModal: React.FC<CasinoCardModalProps> = ({
  state,
  onClaimCashback,
  onClaimDaily,
  onBuyPerk,
  onClose,
}) => {
  const tier = getCardTier(state.lifetimeCompPoints);
  const nextTier = getNextCardTier(tier.id);
  const progressPct = nextTier
    ? Math.min(
        100,
        Math.round(
          ((state.lifetimeCompPoints - tier.minLifetimeComps) /
            Math.max(1, nextTier.minLifetimeComps - tier.minLifetimeComps)) *
            100
        )
      )
    : 100;

  return (
    <div className="modal-backdrop">
      <div className="studio-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">VIRTUAL PLAYERS CLUB CARD</span>
            <h1>Nana Mania Casino Card & Perks</h1>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Close
          </button>
        </header>

        <div className="card-modal-layout">
          {/* Interactive Metallic Virtual Casino Card */}
          <div
            className="virtual-casino-card"
            style={{
              background: tier.gradient,
              borderColor: tier.borderColor,
              color: tier.textColor,
            }}
          >
            <div className="vcc-top">
              <div>
                <span className="vcc-brand">★ NANA MANIA CASINO ★</span>
                <div className="vcc-tier">{tier.name}</div>
              </div>
              <div className="vcc-chip-emblem">VIP</div>
            </div>

            <div className="vcc-mid">
              <div className="vcc-member-name">{state.character.name.toUpperCase()}</div>
              <div className="vcc-member-num">CARD #NM-1988-{String(state.level).padStart(2, '0')}77</div>
            </div>

            <div className="vcc-bottom">
              <div>
                <small>COMP POINTS</small>
                <strong>{state.compPoints.toLocaleString()} PTS</strong>
              </div>
              <div>
                <small>XP / COMP RATE</small>
                <strong>{tier.compMultiplier}x</strong>
              </div>
              <div>
                <small>3:00 AM ODDS</small>
                <strong>{tier.drawingWeightBonus}x WEIGHT</strong>
              </div>
            </div>
          </div>

          {/* Tier Progress & Instant Rewards */}
          <div className="card-actions-box">
            <div className="tier-progress-block">
              <div className="tp-labels">
                <span>Tier: <strong>{tier.name}</strong></span>
                <span>
                  {nextTier
                    ? `${state.lifetimeCompPoints.toLocaleString()} / ${nextTier.minLifetimeComps.toLocaleString()} Comps to ${nextTier.name}`
                    : 'MAX TIER — NANA ROYALE LEGEND!'}
                </span>
              </div>
              <div className="bonus-meter-track">
                <div className="bonus-meter-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <div className="perk-quick-actions">
              <button
                type="button"
                className="btn-action green"
                disabled={state.cashbackPool <= 0}
                onClick={onClaimCashback}
              >
                <Gift size={16} /> Claim {Math.round(tier.cashbackRate * 100)}% Cashback ({formatMoney(state.cashbackPool)})
              </button>
              <button type="button" className="btn-action gold" onClick={onClaimDaily}>
                <Sparkles size={16} /> Daily / Bailout Reload ({formatMoney(tier.dailyReload)})
              </button>
            </div>

            <div className="tier-ladder">
              {CARD_TIERS.map((t) => {
                const active = t.id === tier.id;
                const unlocked = state.lifetimeCompPoints >= t.minLifetimeComps;
                return (
                  <div key={t.id} className={`tier-chip ${active ? 'current' : ''} ${unlocked ? 'unlocked' : ''}`}>
                    <strong>{t.name}</strong>
                    <small>{t.minLifetimeComps.toLocaleString()} pts • {Math.round(t.cashbackRate * 100)}% back</small>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Comp Points Permanent Perk Shop */}
        <section className="perk-shop-section">
          <h2>💎 Comp Points Casino Perk Shop (Balance: {state.compPoints.toLocaleString()} Comps)</h2>
          <div className="perk-shop-grid">
            {CASINO_PERKS.map((perk) => {
              const owned = state.ownedPerks.includes(perk.id);
              const canAfford = state.compPoints >= perk.costComps;
              return (
                <div key={perk.id} className={`perk-card ${owned ? 'owned' : ''}`}>
                  <div className="perk-icon">{perk.icon}</div>
                  <div className="perk-info">
                    <h3>{perk.name}</h3>
                    <p>{perk.description}</p>
                  </div>
                  {owned ? (
                    <span className="owned-badge">
                      <CheckCircle2 size={15} /> ACTIVE
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-perk-buy"
                      disabled={!canAfford}
                      onClick={() => onBuyPerk(perk.id)}
                    >
                      {perk.costComps.toLocaleString()} COMPS
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
