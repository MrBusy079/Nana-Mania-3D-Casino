import React from 'react';
import { X, Zap, UtensilsCrossed, Coffee } from 'lucide-react';
import { BUFFET_MENU, formatMoney, getCardTier } from '../data/casinoData';
import type { BuffetItemDef, PlayerSaveState } from '../types/casino';

interface BuffetModalProps {
  state: PlayerSaveState;
  onBuyItem: (item: BuffetItemDef, payWithComps: boolean) => boolean;
  onClose: () => void;
}

export const BuffetModal: React.FC<BuffetModalProps> = ({ state, onBuyItem, onClose }) => {
  const tier = getCardTier(state.lifetimeCompPoints);
  const discount =
    tier.id === 'diamond' || tier.id === 'nana_royale'
      ? 0
      : tier.id === 'platinum'
      ? 0.5
      : tier.id === 'gold'
      ? 0.75
      : 1.0;

  const discountLabel =
    discount === 0
      ? `👑 ${tier.name} VIP PERK: 100% COMPED FREE BUFFET!`
      : discount === 0.5
      ? `💎 ${tier.name} PERK: 50% OFF ALL FOOD & DRINKS!`
      : discount === 0.75
      ? `⭐ ${tier.name} PERK: 25% OFF ALL FOOD & DRINKS!`
      : 'Upgrade your Members Card to Gold/Platinum/Diamond for Comped Free Buffet!';

  return (
    <div className="modal-backdrop">
      <div className="studio-modal buffet-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">🍽️ NANA&apos;S 1988 VEGAS BUFFET &amp; LOUNGE</span>
            <h1>Food, Beverages &amp; Energy Recharge</h1>
            <p className="cabinet-sub">{discountLabel}</p>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Back to Floor
          </button>
        </header>

        {/* Live Energy & Tilt Readout */}
        <div className="buffet-status-strip">
          <div className="energy-gauge-box">
            <div className="req-lbl">
              <span>
                <Zap size={14} /> YOUR ENERGY LEVEL
              </span>
              <strong className={state.energy <= 20 ? 'pink-txt' : 'green-txt'}>
                {state.energy}% / {state.maxEnergy}%
              </strong>
            </div>
            <div className="bonus-meter-track">
              <div
                className="energy-bar-fill"
                style={{
                  width: `${state.energy}%`,
                  background:
                    state.energy <= 20
                      ? 'linear-gradient(90deg, #ff2e63, #ff8800)'
                      : 'linear-gradient(90deg, #10b981, #38ff8c, #00f5ff)',
                }}
              />
            </div>
          </div>

          <div className="mini-stat-pills">
            <span>
              Bankroll: <strong className="gold-txt">{formatMoney(state.credits)}</strong>
            </span>
            <span>
              Comps: <strong className="cyan-txt">{state.compPoints.toLocaleString()} pts</strong>
            </span>
            {state.lossStreak >= 3 && (
              <span className="pink-txt">
                🥶 Cold Streak Tilt ({state.lossStreak}L) — Drink a Cooler or Prime Rib to clear!
              </span>
            )}
          </div>
        </div>

        <div className="buffet-menu-grid">
          {BUFFET_MENU.map((item) => {
            const cashPrice = Math.floor(item.costCredits * discount);
            const compPrice = Math.floor(item.costComps * discount);
            const fullEnergy = state.energy >= state.maxEnergy && !(item.clearsTilt && state.lossStreak > 0);
            return (
              <div key={item.id} className="buffet-item-card">
                <div className="buffet-icon">{item.icon}</div>
                <div className="buffet-info">
                  <div className="buffet-cat">
                    {item.category === 'beverage' ? <Coffee size={12} /> : <UtensilsCrossed size={12} />}{' '}
                    {item.category.toUpperCase()} • +{item.energyRestore}% ENERGY
                  </div>
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                </div>
                <div className="buffet-buy-col">
                  <button
                    type="button"
                    className="btn-gold-sm"
                    disabled={fullEnergy || state.credits < cashPrice}
                    onClick={() => onBuyItem(item, false)}
                  >
                    {cashPrice === 0 ? 'FREE VIP!' : formatMoney(cashPrice)}
                  </button>
                  <button
                    type="button"
                    className="ctrl-pill"
                    disabled={fullEnergy || state.compPoints < compPrice}
                    onClick={() => onBuyItem(item, true)}
                  >
                    {compPrice === 0 ? '0 COMPS' : `${compPrice} COMPS`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
