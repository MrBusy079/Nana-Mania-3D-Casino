import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { casinoAudio } from '../audio/casinoAudio';
import { vegasAnnouncer } from '../audio/vegasAnnouncer';
import { formatMoney } from '../data/casinoData';
import type { JackpotPool, JackpotTier, SlotMachineDef } from '../types/casino';

export interface BonusBoardModalProps {
  machine: SlotMachineDef;
  triggerBet: number;
  jackpots: JackpotPool;
  hasBonusBoost: boolean;
  onComplete: (totalWin: number, jackpotTier?: JackpotTier) => void;
}

// ============================================================================
// SELF-CONTAINED VEGAS FLOOR BONUS STYLES (v4-bonus-* prefixed)
// ============================================================================
const V4_BONUS_STYLES = `
  @keyframes v4MarqueeFlash {
    0%, 100% { filter: brightness(1); text-shadow: 0 0 12px #ffd700, 0 0 28px #ff2e93; }
    50% { filter: brightness(1.35); text-shadow: 0 0 22px #fff6b0, 0 0 42px #ffae00; }
  }
  @keyframes v4BulbChaseA {
    0%, 49% { background: #fff6b8; box-shadow: 0 0 10px #ffd700, 0 0 18px #ff8c00; transform: scale(1.1); }
    50%, 100% { background: #5a3408; box-shadow: none; transform: scale(0.92); }
  }
  @keyframes v4BulbChaseB {
    0%, 49% { background: #5a3408; box-shadow: none; transform: scale(0.92); }
    50%, 100% { background: #ff4791; box-shadow: 0 0 10px #ff2e93, 0 0 18px #ff0066; transform: scale(1.1); }
  }
  @keyframes v4EqBounce {
    0%, 100% { transform: scaleY(0.32); }
    50% { transform: scaleY(1); }
  }
  @keyframes v4CoinSlam {
    0% { transform: scale(1.45) rotate(-8deg); filter: brightness(2.1); }
    55% { transform: scale(0.92) rotate(2deg); filter: brightness(1.25); }
    100% { transform: scale(1) rotate(0deg); filter: brightness(1); }
  }
  @keyframes v4LightningArc {
    0% { opacity: 0; }
    20% { opacity: 1; }
    45% { opacity: 0.35; }
    70% { opacity: 0.95; }
    100% { opacity: 0; }
  }
  @keyframes v4AlarmStrobe {
    0%, 100% { box-shadow: inset 0 0 18px rgba(255, 24, 54, 0.9), 0 0 18px rgba(255, 24, 54, 0.8); border-color: #ff2244; }
    50% { box-shadow: inset 0 0 6px rgba(255, 24, 54, 0.25), 0 0 4px rgba(255, 24, 54, 0.2); border-color: #771122; }
  }
  @keyframes v4Shake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-6px); }
    40% { transform: translateX(6px); }
    60% { transform: translateX(-4px); }
    80% { transform: translateX(4px); }
  }
  @keyframes v4ReelBlur {
    0% { background-position: 0 0; }
    100% { background-position: 0 120px; }
  }
  @keyframes v4TokenHop {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(-5px) scale(1.12); }
  }

  .v4-bonus-overlay {
    position: fixed;
    inset: 0;
    z-index: 65;
    background: radial-gradient(circle at 50% 25%, rgba(44, 12, 66, 0.94), rgba(5, 2, 12, 0.97));
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px;
    overflow-y: auto;
    backdrop-filter: blur(6px);
  }
  .v4-bonus-cabinet {
    width: min(720px, 100%);
    max-height: 95vh;
    overflow-y: auto;
    border-radius: 22px;
    background: linear-gradient(180deg, #1b0b2e 0%, #0d0518 55%, #160821 100%);
    border: 3px solid #ffd700;
    box-shadow: 0 0 54px rgba(255, 196, 0, 0.35), 0 18px 46px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 245, 190, 0.45);
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: #fff;
  }
  .v4-bonus-cabinet.v4-shake {
    animation: v4Shake 0.38s ease;
  }
  .v4-bonus-marquee {
    position: relative;
    border-radius: 16px;
    padding: 10px 14px 10px;
    background: linear-gradient(180deg, #4b0825 0%, #240417 65%, #14020f 100%);
    border: 2px solid #f5b942;
    box-shadow: inset 0 0 24px rgba(255, 180, 0, 0.22), 0 4px 18px rgba(0, 0, 0, 0.55);
    text-align: center;
    overflow: hidden;
  }
  .v4-bonus-bulbs {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 4px;
    margin-bottom: 6px;
  }
  .v4-bonus-bulb {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .v4-bonus-bulb.a { animation: v4BulbChaseA 0.7s infinite; }
  .v4-bonus-bulb.b { animation: v4BulbChaseB 0.7s infinite; }
  .v4-bonus-flash-tag {
    display: inline-block;
    font-size: 0.78rem;
    font-weight: 900;
    letter-spacing: 0.16em;
    color: #ffe875;
    animation: v4MarqueeFlash 0.9s infinite ease-in-out;
  }
  .v4-bonus-title {
    margin: 2px 0 2px;
    font-size: 1.32rem;
    font-weight: 900;
    letter-spacing: 0.04em;
    background: linear-gradient(180deg, #fffbe0 0%, #ffd24d 52%, #d98200 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    text-transform: uppercase;
  }
  .v4-bonus-sub {
    margin: 0;
    font-size: 0.76rem;
    color: #e4c8f5;
    opacity: 0.9;
  }
  .v4-bonus-announcer {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 12px;
    border-radius: 12px;
    background: linear-gradient(90deg, rgba(255, 215, 0, 0.16), rgba(255, 46, 147, 0.16));
    border: 1.5px solid rgba(255, 215, 0, 0.55);
    font-size: 0.8rem;
    font-weight: 800;
    color: #fff6c8;
  }
  .v4-bonus-eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 14px;
    flex-shrink: 0;
  }
  .v4-bonus-eq span {
    width: 3px;
    height: 14px;
    border-radius: 2px;
    background: #ffd700;
    transform-origin: bottom;
    animation: v4EqBounce 0.55s infinite ease-in-out;
  }
  .v4-bonus-eq span:nth-child(2) { animation-delay: 0.14s; background: #ff4791; }
  .v4-bonus-eq span:nth-child(3) { animation-delay: 0.28s; background: #00f5ff; }
  .v4-bonus-announcer-label {
    color: #ffd700;
    letter-spacing: 0.06em;
    flex-shrink: 0;
  }
  .v4-bonus-announcer-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .v4-bonus-body {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
    width: 100%;
  }
  .v4-bonus-hud {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: 8px;
  }
  .v4-bonus-stat {
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.08), rgba(0, 0, 0, 0.45));
    border: 1.5px solid rgba(255, 215, 0, 0.28);
    border-radius: 12px;
    padding: 7px 8px;
    text-align: center;
  }
  .v4-bonus-stat span {
    display: block;
    font-size: 0.62rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #c8b6de;
  }
  .v4-bonus-stat strong {
    font-size: 1.08rem;
    font-weight: 900;
    color: #fff;
  }
  .v4-bonus-stat.gold {
    border-color: #ffd700;
    background: linear-gradient(180deg, rgba(255, 200, 0, 0.2), rgba(70, 32, 0, 0.5));
  }
  .v4-bonus-stat.gold strong { color: #ffe159; }
  .v4-bonus-stat.danger strong { color: #ff5b73; }

  .v4-bonus-cta {
    width: 100%;
    padding: 13px 18px;
    border-radius: 14px;
    border: 2px solid #fff3b0;
    background: linear-gradient(180deg, #ffe066 0%, #f59e0b 55%, #b45309 100%);
    color: #1c0900;
    font-weight: 900;
    font-size: 1rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: 0 6px 20px rgba(245, 158, 11, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.75);
    transition: transform 0.12s ease, filter 0.12s ease;
  }
  .v4-bonus-cta:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
  .v4-bonus-cta:active:not(:disabled) { transform: translateY(1px); }
  .v4-bonus-cta:disabled { opacity: 0.58; cursor: not-allowed; }
  .v4-bonus-cta.crimson {
    background: linear-gradient(180deg, #ff5470 0%, #c8102e 60%, #7d061b 100%);
    color: #fff;
    border-color: #ffb3c1;
    box-shadow: 0 6px 20px rgba(200, 16, 46, 0.45);
  }

  /* 1. 3D WHEEL STAGE */
  .v4-bonus-wheel-wrap {
    width: 100%;
    height: min(320px, 46vh);
    min-height: 240px;
    border-radius: 16px;
    overflow: hidden;
    position: relative;
    border: 2px solid rgba(255, 215, 0, 0.55);
    background: radial-gradient(circle at 50% 42%, #2a0a3d, #090212);
    box-shadow: inset 0 0 36px rgba(0, 0, 0, 0.8);
  }
  .v4-bonus-wheel-canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  .v4-bonus-wheel-callout {
    position: absolute;
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    padding: 5px 14px;
    border-radius: 999px;
    background: rgba(12, 4, 24, 0.86);
    border: 1.5px solid #ffd700;
    font-size: 0.78rem;
    font-weight: 900;
    color: #ffe875;
    white-space: nowrap;
    max-width: 94%;
    overflow: hidden;
    text-overflow: ellipsis;
    pointer-events: none;
  }
  .v4-bonus-wheel-callout.bust {
    border-color: #ff2b4a;
    color: #ff6b81;
    background: rgba(55, 4, 14, 0.92);
  }

  /* 2. LIGHTNING HOLD & SPIN */
  .v4-bonus-jp-strip {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .v4-bonus-jp-plaque {
    border-radius: 10px;
    padding: 5px 4px;
    text-align: center;
    border: 1.5px solid rgba(255, 255, 255, 0.3);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
  }
  .v4-bonus-jp-plaque small {
    display: block;
    font-size: 0.56rem;
    font-weight: 900;
    letter-spacing: 0.1em;
    opacity: 0.92;
  }
  .v4-bonus-jp-plaque strong {
    font-size: 0.78rem;
    font-weight: 900;
    color: #fff;
  }
  .v4-bonus-jp-plaque.mini { background: linear-gradient(180deg, #067a99, #033a4e); border-color: #38e8ff; }
  .v4-bonus-jp-plaque.minor { background: linear-gradient(180deg, #0a8a4b, #054224); border-color: #4ade80; }
  .v4-bonus-jp-plaque.major { background: linear-gradient(180deg, #c2410c, #681c04); border-color: #fb923c; }
  .v4-bonus-jp-plaque.grand { background: linear-gradient(180deg, #b91c1c, #5c0615); border-color: #ffd700; }

  .v4-bonus-hold-frame {
    width: 100%;
    padding: 10px;
    border-radius: 16px;
    background: linear-gradient(180deg, #07070c 0%, #15101f 100%);
    border: 2.5px solid #e6b800;
    box-shadow: 0 0 28px rgba(255, 196, 0, 0.25), inset 0 0 26px rgba(0, 0, 0, 0.95);
    position: relative;
  }
  .v4-bonus-hold-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 7px;
  }
  .v4-bonus-hold-cell {
    position: relative;
    min-height: 74px;
    border-radius: 12px;
    background: linear-gradient(180deg, #161422 0%, #090811 100%);
    border: 1.5px solid rgba(255, 215, 0, 0.24);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .v4-bonus-hold-cell.spinning {
    background: repeating-linear-gradient(
      180deg,
      #141129 0px,
      #271f4d 14px,
      #0c0a1a 28px
    );
    background-size: 100% 120px;
    animation: v4ReelBlur 0.22s linear infinite;
    border-color: #38e8ff;
  }
  .v4-bonus-hold-cell.locked {
    border-color: #ffe27a;
    background: radial-gradient(circle at 50% 45%, #3d2200, #120902);
    box-shadow: inset 0 0 14px rgba(255, 188, 0, 0.35);
  }
  .v4-bonus-hold-cell.just-locked {
    animation: v4CoinSlam 0.36s cubic-bezier(0.2, 0.9, 0.3, 1.2);
  }
  .v4-bonus-coin-medallion {
    width: 62px;
    height: 62px;
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 32% 28%, #fff7b2 0%, #ffd23f 35%, #d98200 74%, #7a3e00 100%);
    border: 2.5px solid #fff3b0;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.75), inset 0 2px 5px rgba(255, 255, 255, 0.7), inset 0 -4px 6px rgba(95, 42, 0, 0.75);
    color: #2b1000;
    text-align: center;
    padding: 2px;
  }
  .v4-bonus-coin-medallion.orb-mini {
    background: radial-gradient(circle at 32% 28%, #d8ffff 0%, #00d9ff 40%, #006c94 78%, #022a3d 100%);
    border-color: #9bf6ff;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
  }
  .v4-bonus-coin-medallion.orb-minor {
    background: radial-gradient(circle at 32% 28%, #d4ffe0 0%, #10e06f 42%, #067a3b 80%, #023318 100%);
    border-color: #86efac;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
  }
  .v4-bonus-coin-medallion.orb-major {
    background: radial-gradient(circle at 32% 28%, #fff0b8 0%, #ff5722 45%, #a80d1d 82%, #47020a 100%);
    border-color: #ffd700;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95);
  }
  .v4-bonus-coin-val {
    font-size: 0.72rem;
    font-weight: 900;
    line-height: 1.05;
  }
  .v4-bonus-coin-sub {
    font-size: 0.56rem;
    font-weight: 800;
    line-height: 1.05;
    opacity: 0.92;
  }
  .v4-bonus-bolt-flash {
    position: absolute;
    inset: 0;
    pointer-events: none;
    animation: v4LightningArc 0.45s ease-out forwards;
  }
  .v4-bonus-respin-pips {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 4px;
  }
  .v4-bonus-pip {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #2b1d2e;
    border: 1.5px solid #6b5375;
    transition: all 0.2s ease;
  }
  .v4-bonus-pip.lit {
    background: radial-gradient(circle at 35% 35%, #fff5a8, #ff3b5c 70%);
    border-color: #ffd700;
    box-shadow: 0 0 12px #ff3b5c, 0 0 20px #ffd700;
  }

  /* 3. BINION'S STEEL BANK VAULT PICK */
  .v4-bonus-vault-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 9px;
    perspective: 900px;
  }
  .v4-bonus-vault-slot {
    position: relative;
    aspect-ratio: 1.06;
    border-radius: 12px;
    background: radial-gradient(circle at 50% 45%, #1c1926, #09080e);
    border: 2px solid #596070;
    box-shadow: inset 0 6px 18px rgba(0, 0, 0, 0.9);
    overflow: visible;
    padding: 0;
    cursor: pointer;
    color: #fff;
  }
  .v4-bonus-vault-slot:disabled { cursor: default; }
  .v4-bonus-vault-slot.alarm-hit {
    animation: v4AlarmStrobe 0.55s infinite;
    background: radial-gradient(circle at 50% 45%, #4a0814, #170207);
  }
  .v4-bonus-vault-slot.jp-hit {
    border-color: #ffd700;
    background: radial-gradient(circle at 50% 45%, #4d2f00, #1a0c02);
    box-shadow: 0 0 20px rgba(255, 215, 0, 0.55), inset 0 0 16px rgba(255, 200, 0, 0.35);
  }
  .v4-bonus-vault-slot.peek {
    opacity: 0.52;
  }
  .v4-bonus-vault-interior {
    position: absolute;
    inset: 0;
    border-radius: 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 4px;
    gap: 2px;
  }
  .v4-bonus-vault-door {
    position: absolute;
    inset: -1px;
    border-radius: 11px;
    background: linear-gradient(135deg, #8b95a5 0%, #525b6b 34%, #7a8394 56%, #39404d 100%);
    border: 2px solid #b8c2d1;
    box-shadow: inset 0 2px 3px rgba(255, 255, 255, 0.45), inset 0 -3px 6px rgba(0, 0, 0, 0.65), 0 4px 10px rgba(0, 0, 0, 0.6);
    transform-origin: left center;
    transition: transform 0.55s cubic-bezier(0.22, 0.88, 0.32, 1.05), opacity 0.45s ease;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 3;
    backface-visibility: hidden;
  }
  .v4-bonus-vault-slot:hover:not(:disabled) .v4-bonus-vault-door {
    border-color: #ffd700;
    box-shadow: 0 0 14px rgba(255, 215, 0, 0.5), inset 0 2px 3px rgba(255, 255, 255, 0.55);
  }
  .v4-bonus-vault-slot.open .v4-bonus-vault-door {
    transform: rotateY(-108deg);
    opacity: 0.14;
    pointer-events: none;
  }
  .v4-bonus-vault-num {
    position: absolute;
    top: 4px;
    right: 6px;
    font-size: 0.56rem;
    font-weight: 900;
    color: #ffe27a;
    letter-spacing: 0.06em;
    background: rgba(15, 18, 26, 0.72);
    padding: 1px 4px;
    border-radius: 4px;
  }
  .v4-bonus-vault-lbl {
    font-size: 0.7rem;
    font-weight: 900;
    color: #ffe46b;
    text-align: center;
    line-height: 1.05;
  }
  .v4-bonus-vault-lbl.alarm { color: #ff5c72; }
  .v4-bonus-vault-amt {
    font-size: 0.6rem;
    font-weight: 800;
    color: #d7f9e3;
  }

  /* 4. VEGAS STRIP 3D DICE TRAIL */
  .v4-bonus-dice-stage {
    width: 100%;
    height: 148px;
    border-radius: 14px;
    overflow: hidden;
    position: relative;
    border: 2px solid rgba(255, 215, 0, 0.55);
    background: #062919;
    box-shadow: inset 0 0 24px rgba(0, 0, 0, 0.75);
  }
  .v4-bonus-dice-canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  .v4-bonus-dice-badge {
    position: absolute;
    top: 8px;
    right: 10px;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(10, 4, 22, 0.85);
    border: 1.5px solid #ffd700;
    font-size: 0.72rem;
    font-weight: 900;
    color: #ffe66d;
  }
  .v4-bonus-trail-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .v4-bonus-trail-tile {
    position: relative;
    padding: 7px 5px;
    border-radius: 10px;
    background: linear-gradient(180deg, rgba(35, 16, 62, 0.92), rgba(14, 6, 28, 0.95));
    border: 1.5px solid rgba(255, 255, 255, 0.16);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 58px;
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  }
  .v4-bonus-trail-tile.jp {
    border-color: #ff4da6;
    background: linear-gradient(180deg, rgba(112, 16, 66, 0.9), rgba(38, 5, 26, 0.95));
  }
  .v4-bonus-trail-tile.hazard {
    border-color: #ef4444;
    background: linear-gradient(180deg, rgba(96, 12, 18, 0.92), rgba(36, 4, 8, 0.96));
  }
  .v4-bonus-trail-tile.passed {
    opacity: 0.56;
  }
  .v4-bonus-trail-tile.current {
    opacity: 1;
    border-color: #ffd700;
    background: linear-gradient(180deg, rgba(255, 200, 0, 0.34), rgba(84, 34, 0, 0.92));
    box-shadow: 0 0 18px rgba(255, 215, 0, 0.72);
    transform: scale(1.03);
    z-index: 2;
  }
  .v4-bonus-trail-num {
    position: absolute;
    top: 3px;
    left: 5px;
    font-size: 0.54rem;
    font-weight: 800;
    color: rgba(255, 255, 255, 0.5);
  }
  .v4-bonus-trail-stop {
    font-size: 0.62rem;
    font-weight: 900;
    line-height: 1.1;
    color: #fff;
    letter-spacing: 0.02em;
  }
  .v4-bonus-trail-reward {
    font-size: 0.66rem;
    font-weight: 900;
    color: #ffd700;
    margin-top: 2px;
  }
  .v4-bonus-trail-tile.hazard .v4-bonus-trail-reward { color: #ff7a8a; }
  .v4-bonus-horseshoe-token {
    position: absolute;
    top: -10px;
    right: -4px;
    width: 26px;
    height: 26px;
    filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.9)) drop-shadow(0 0 8px #ffd700);
    animation: v4TokenHop 0.85s infinite ease-in-out;
  }
  .v4-bonus-msg {
    margin: 0;
    font-size: 0.84rem;
    font-weight: 800;
    text-align: center;
    color: #fff3cc;
  }
  .v4-bonus-msg.danger { color: #ff6b81; }
  .v4-bonus-msg.gold { color: #ffd700; }

  @media (max-width: 520px) {
    .v4-bonus-vault-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .v4-bonus-coin-medallion { width: 52px; height: 52px; }
    .v4-bonus-hold-cell { min-height: 64px; }
  }
`;

// ============================================================================
// MAIN BONUS BOARD MODAL SHELL
// ============================================================================
export const BonusBoardModal: React.FC<BonusBoardModalProps> = ({
  machine,
  triggerBet,
  jackpots,
  hasBonusBoost,
  onComplete,
}) => {
  const boostMult = hasBonusBoost ? 1.35 : 1.0;
  const [announcerLine, setAnnouncerLine] = useState<string>(
    `BONUS TIME!! ${machine.bonusTitle.toUpperCase()}!`
  );
  const [cabinetShake, setCabinetShake] = useState(false);
  const interactedRef = useRef(false);

  const triggerShake = useCallback(() => {
    setCabinetShake(true);
    window.setTimeout(() => setCabinetShake(false), 400);
  }, []);

  const markInteracted = useCallback(() => {
    interactedRef.current = true;
  }, []);

  // Subscribe to live announcer callouts & launch entry Vegas fanfare
  useEffect(() => {
    const unsub = vegasAnnouncer.subscribe((phrase) => {
      setAnnouncerLine(phrase);
    });

    vegasAnnouncer.announceBonusTime(machine.bonusTitle);

    const introTimer = window.setTimeout(() => {
      if (interactedRef.current) return;
      if (machine.bonusType === 'mega_wheel') {
        vegasAnnouncer.announceSpinWheel();
      } else if (machine.bonusType === 'hold_spin') {
        vegasAnnouncer.announceHoldAndSpin();
      } else if (machine.bonusType === 'vault_pick') {
        vegasAnnouncer.announceVaultPick();
      } else {
        vegasAnnouncer.announceDiceTrail();
      }
    }, 1550);

    return () => {
      window.clearTimeout(introTimer);
      unsub();
    };
  }, [machine.bonusTitle, machine.bonusType]);

  const handleFinish = useCallback(
    (totalWin: number, jp?: JackpotTier) => {
      if (jp) {
        vegasAnnouncer.announceYouWin('jackpot', totalWin);
      } else if (totalWin >= triggerBet * 50) {
        vegasAnnouncer.announceYouWin('mega', totalWin);
      } else if (totalWin >= triggerBet * 18) {
        vegasAnnouncer.announceYouWin('big', totalWin);
      } else if (totalWin > 0) {
        vegasAnnouncer.announceYouWin('win', totalWin);
      }
      onComplete(totalWin, jp);
    },
    [onComplete, triggerBet]
  );

  const bulbs = useMemo(() => Array.from({ length: 18 }, (_, i) => i), []);

  return (
    <div className="v4-bonus-overlay" role="dialog" aria-modal="true" aria-label={machine.bonusTitle}>
      <style>{V4_BONUS_STYLES}</style>
      <div
        className={`v4-bonus-cabinet ${cabinetShake ? 'v4-shake' : ''}`}
        style={{ borderColor: machine.neonPrimary || '#ffd700' }}
      >
        {/* FLASHING BALLY'S / HARRAH'S MARQUEE HEADER */}
        <div className="v4-bonus-marquee">
          <div className="v4-bonus-bulbs" aria-hidden="true">
            {bulbs.map((i) => (
              <span key={i} className={`v4-bonus-bulb ${i % 2 === 0 ? 'a' : 'b'}`} />
            ))}
          </div>
          <span className="v4-bonus-flash-tag">⚡ BONUS TIME!! ⚡</span>
          <h2 className="v4-bonus-title">{machine.bonusTitle}</h2>
          <p className="v4-bonus-sub">
            {machine.name} • Base Bet {formatMoney(triggerBet)}
            {hasBonusBoost ? ' • 1.35x NANA CARD BOOST ACTIVE!' : ''}
          </p>
        </div>

        {/* LIVE VOCAL ANNOUNCER CALLOUT BANNER */}
        <div className="v4-bonus-announcer" aria-live="polite">
          <span className="v4-bonus-eq" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="v4-bonus-announcer-label">🔊 ANNOUNCER:</span>
          <span className="v4-bonus-announcer-text">{announcerLine}</span>
        </div>

        {machine.bonusType === 'mega_wheel' && (
          <TopBoxMegaWheelBonus
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onInteract={markInteracted}
            onHazard={triggerShake}
            onComplete={handleFinish}
          />
        )}

        {machine.bonusType === 'hold_spin' && (
          <LightningHoldSpinBonus
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onInteract={markInteracted}
            onComplete={handleFinish}
          />
        )}

        {machine.bonusType === 'vault_pick' && (
          <BinionsVaultPickBonus
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onInteract={markInteracted}
            onHazard={triggerShake}
            onComplete={handleFinish}
          />
        )}

        {machine.bonusType === 'trail_board' && (
          <VegasStripDiceTrailBonus
            baseBet={triggerBet}
            jackpots={jackpots}
            boostMult={boostMult}
            onInteract={markInteracted}
            onHazard={triggerShake}
            onComplete={handleFinish}
          />
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 1. BALLY'S / IGT 3D OVERHEAD TOP-BOX WHEEL OF FORTUNE (`mega_wheel`)
// ============================================================================
interface WheelWedge {
  label: string;
  sub: string;
  mult?: number;
  jp?: JackpotTier;
  bankrupt?: boolean;
  colorA: string;
  colorB: string;
  textColor: string;
  weight: number;
}

const TOP_BOX_WEDGES: WheelWedge[] = [
  { label: '10x', sub: 'CASH', mult: 10, colorA: '#1e40af', colorB: '#0f172a', textColor: '#ffffff', weight: 12 },
  { label: 'MINI JP', sub: 'JACKPOT', jp: 'mini', colorA: '#0891b2', colorB: '#083344', textColor: '#e0faff', weight: 8 },
  { label: '20x', sub: 'CASH', mult: 20, colorA: '#15803d', colorB: '#052e16', textColor: '#ffffff', weight: 11 },
  { label: 'BANKRUPT', sub: '0x', bankrupt: true, mult: 0, colorA: '#1f070c', colorB: '#070204', textColor: '#ff4d6d', weight: 11 },
  { label: '35x', sub: 'BIG HIT', mult: 35, colorA: '#7e22ce', colorB: '#2e1065', textColor: '#ffffff', weight: 9 },
  { label: 'MINOR JP', sub: 'JACKPOT', jp: 'minor', colorA: '#0d9488', colorB: '#042f2e', textColor: '#ccfbf1', weight: 6.5 },
  { label: '60x', sub: 'HIGH ROLL', mult: 60, colorA: '#be185d', colorB: '#500724', textColor: '#fff5f8', weight: 6 },
  { label: 'MAJOR JP', sub: 'JACKPOT', jp: 'major', colorA: '#ea580c', colorB: '#431407', textColor: '#fff7ed', weight: 4.5 },
  { label: '100x', sub: 'BIG MONEY', mult: 100, colorA: '#dc2626', colorB: '#450a0a', textColor: '#ffe875', weight: 4 },
  { label: 'BANKRUPT', sub: '0x', bankrupt: true, mult: 0, colorA: '#1f070c', colorB: '#070204', textColor: '#ff4d6d', weight: 11 },
  { label: '20x', sub: 'CASH', mult: 20, colorA: '#b45309', colorB: '#451a03', textColor: '#ffffff', weight: 10 },
  { label: 'MEGA JP', sub: 'TOP PRIZE', jp: 'mega', colorA: '#ffd700', colorB: '#92400e', textColor: '#1f0900', weight: 2.2 },
];

function createTopBoxWheelTexture(wedges: WheelWedge[]): THREE.CanvasTexture {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.475;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09030f';
  ctx.fillRect(0, 0, size, size);

  const count = wedges.length;
  const slice = (Math.PI * 2) / count;

  wedges.forEach((w, idx) => {
    const startA = idx * slice - Math.PI / 2;
    const endA = (idx + 1) * slice - Math.PI / 2;
    const midA = (startA + endA) / 2;

    // Wedge radial metallic gradient
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.14, cx, cy, radius);
    grad.addColorStop(0, w.colorB);
    grad.addColorStop(0.55, w.colorA);
    grad.addColorStop(1, w.colorB);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startA, endA);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // Diagonal warning hazard stripes for BANKRUPT wedges
    if (w.bankrupt) {
      ctx.strokeStyle = 'rgba(220, 20, 60, 0.32)';
      ctx.lineWidth = 18;
      for (let s = -size; s < size * 2; s += 44) {
        ctx.beginPath();
        ctx.moveTo(s, 0);
        ctx.lineTo(s - size, size);
        ctx.stroke();
      }
    } else if (w.jp) {
      // Shimmering radial highlight on Jackpot wedges
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, midA - slice * 0.22, midA + slice * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Metallic 24K gold spoke dividers
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(startA) * radius, cy + Math.sin(startA) * radius);
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 7;
    ctx.stroke();

    // Wedge typography rotated radially toward rim
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(midA + Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.shadowColor = w.jp === 'mega' ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = w.textColor;
    ctx.font = w.bankrupt ? '900 32px Impact, Arial Black, sans-serif' : '900 42px Impact, Arial Black, sans-serif';
    ctx.fillText(w.label, 0, -radius * 0.68);

    ctx.font = '800 22px Arial Black, sans-serif';
    ctx.fillStyle = w.bankrupt ? '#fca5a5' : w.jp === 'mega' ? '#3b1500' : '#fde68a';
    ctx.fillText(w.sub, 0, -radius * 0.48);

    // Decorative Vegas star dot near outer rim
    ctx.fillStyle = w.bankrupt ? '#ff2e4d' : '#fff4b8';
    ctx.beginPath();
    ctx.arc(0, -radius * 0.87, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Outer brass pinstripe rings
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffe27a';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#240b38';
  ctx.fill();
  ctx.strokeStyle = '#ffd700';
  ctx.lineWidth = 10;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const TopBoxWheel3D: React.FC<{
  spinNonce: number;
  targetIndex: number;
  celebrating: boolean;
  onSpinSettled: (index: number) => void;
}> = ({ spinNonce, targetIndex, celebrating, onSpinSettled }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ spinNonce, targetIndex, celebrating, onSpinSettled });
  stateRef.current = { spinNonce, targetIndex, celebrating, onSpinSettled };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#130421');

    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, -0.15, 8.6);
    camera.lookAt(0, 0.1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);

    // Warm Bally's top-box showcase lighting
    scene.add(new THREE.AmbientLight('#ffe8c8', 0.85));
    const keyLight = new THREE.DirectionalLight('#fff5d6', 2.0);
    keyLight.position.set(2.5, 4.5, 7.5);
    scene.add(keyLight);

    const magentaRim = new THREE.PointLight('#ff2e93', 22, 16);
    magentaRim.position.set(-4.5, 2.2, 4.0);
    scene.add(magentaRim);

    const goldRim = new THREE.PointLight('#ffd700', 22, 16);
    goldRim.position.set(4.5, -1.8, 4.0);
    scene.add(goldRim);

    // Static metallic top-box bezel behind wheel
    const housingGeo = new THREE.CylinderGeometry(2.82, 2.94, 0.42, 64);
    housingGeo.rotateX(Math.PI / 2);
    const housingMat = new THREE.MeshStandardMaterial({
      color: '#4c0d24',
      metalness: 0.72,
      roughness: 0.28,
    });
    const housing = new THREE.Mesh(housingGeo, housingMat);
    housing.position.z = -0.25;
    scene.add(housing);

    const outerGoldRingGeo = new THREE.TorusGeometry(2.74, 0.16, 18, 64);
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffd24c',
      metalness: 0.88,
      roughness: 0.2,
    });
    const outerGoldRing = new THREE.Mesh(outerGoldRingGeo, goldMat);
    outerGoldRing.position.z = 0.04;
    scene.add(outerGoldRing);

    // 24 Chasing Incandescent Marquee Bulbs around outer housing
    const bulbGeo = new THREE.SphereGeometry(0.085, 12, 12);
    const bulbMats: THREE.MeshStandardMaterial[] = [];
    const bulbCount = 24;
    for (let i = 0; i < bulbCount; i++) {
      const a = (i / bulbCount) * Math.PI * 2;
      const mat = new THREE.MeshStandardMaterial({
        color: '#fff4c2',
        emissive: i % 2 === 0 ? '#ffb700' : '#ff2e93',
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      bulbMats.push(mat);
      const bulb = new THREE.Mesh(bulbGeo, mat);
      bulb.position.set(Math.cos(a) * 2.74, Math.sin(a) * 2.74, 0.18);
      scene.add(bulb);
    }

    // Rotating Wheel Assembly
    const wheelGroup = new THREE.Group();
    scene.add(wheelGroup);

    const wheelTexture = createTopBoxWheelTexture(TOP_BOX_WEDGES);
    const faceGeo = new THREE.CircleGeometry(2.44, 64);
    const faceMat = new THREE.MeshStandardMaterial({
      map: wheelTexture,
      roughness: 0.34,
      metalness: 0.22,
    });
    const wheelFace = new THREE.Mesh(faceGeo, faceMat);
    wheelFace.position.z = 0.04;
    wheelGroup.add(wheelFace);

    // 12 Raised Chrome Brass Pegs between wedges
    const pegGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.26, 12);
    pegGeo.rotateX(Math.PI / 2);
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      metalness: 0.94,
      roughness: 0.12,
    });
    const sliceRad = (Math.PI * 2) / TOP_BOX_WEDGES.length;
    for (let i = 0; i < TOP_BOX_WEDGES.length; i++) {
      // Pegs sit on boundaries between wedges (canvas angle i*slice - PI/2 -> Three angle PI/2 - i*slice)
      const phi = Math.PI / 2 - i * sliceRad;
      const peg = new THREE.Mesh(pegGeo, chromeMat);
      peg.position.set(Math.cos(phi) * 2.38, Math.sin(phi) * 2.38, 0.14);
      wheelGroup.add(peg);
    }

    // Sculpted 3D Gold Center Hub with ruby jewel dome
    const hubBaseGeo = new THREE.CylinderGeometry(0.54, 0.62, 0.26, 32);
    hubBaseGeo.rotateX(Math.PI / 2);
    const hubBase = new THREE.Mesh(hubBaseGeo, goldMat);
    hubBase.position.z = 0.14;
    wheelGroup.add(hubBase);

    const hubRingGeo = new THREE.TorusGeometry(0.46, 0.06, 12, 32);
    const hubRing = new THREE.Mesh(hubRingGeo, chromeMat);
    hubRing.position.z = 0.26;
    wheelGroup.add(hubRing);

    const jewelGeo = new THREE.SphereGeometry(0.32, 24, 18);
    const jewelMat = new THREE.MeshStandardMaterial({
      color: '#e11d48',
      emissive: '#9f1239',
      emissiveIntensity: 0.65,
      roughness: 0.1,
      metalness: 0.35,
    });
    const jewel = new THREE.Mesh(jewelGeo, jewelMat);
    jewel.scale.set(1, 1, 0.55);
    jewel.position.z = 0.25;
    wheelGroup.add(jewel);

    // Top-Box Crown Mount + Flexing Chrome-and-Leather Clapper at 12 o'clock
    const bracketGeo = new THREE.BoxGeometry(0.7, 0.42, 0.38);
    const bracket = new THREE.Mesh(bracketGeo, goldMat);
    bracket.position.set(0, 2.94, 0.18);
    scene.add(bracket);

    const clapperPivot = new THREE.Group();
    clapperPivot.position.set(0, 2.86, 0.3);
    scene.add(clapperPivot);

    const clapperGeo = new THREE.ConeGeometry(0.18, 0.72, 4);
    clapperGeo.rotateZ(Math.PI);
    const clapperMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.4,
      metalness: 0.5,
      roughness: 0.25,
    });
    const clapperMesh = new THREE.Mesh(clapperGeo, clapperMat);
    clapperMesh.position.set(0, -0.34, 0);
    clapperPivot.add(clapperMesh);

    const clapperPinGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.16, 16);
    clapperPinGeo.rotateX(Math.PI / 2);
    const clapperPin = new THREE.Mesh(clapperPinGeo, chromeMat);
    clapperPivot.add(clapperPin);

    // Spin state
    let lastHandledNonce = 0;
    let isSpinning = false;
    let spinElapsed = 0;
    const spinDuration = 4.15;
    let startRotZ = 0;
    let targetRotZ = 0;
    let currentRotZ = 0;
    let activeTargetIndex = 0;
    let lastPegSector = 0;
    let clapperAngle = 0;
    let clapperVel = 0;

    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const { spinNonce: nonce, targetIndex: desiredIdx, celebrating: isCeleb } = stateRef.current;

      // Kick off a new spin cleanly whenever spinNonce increments
      if (nonce > lastHandledNonce) {
        lastHandledNonce = nonce;
        isSpinning = true;
        spinElapsed = 0;
        activeTargetIndex = desiredIdx;
        startRotZ = currentRotZ;

        // Exact angle math: wedge i midpoint lands at 12 o'clock when rotZ === (i + 0.5) * sliceRad (mod 2*PI)
        const targetMod = (desiredIdx + 0.5) * sliceRad;
        const twoPi = Math.PI * 2;
        const currentMod = ((currentRotZ % twoPi) + twoPi) % twoPi;
        // Spin clockwise (decreasing rotZ) for 5..6 full revolutions + slight suspenseful sub-slice jitter
        const cwDelta = ((currentMod - targetMod) + twoPi) % twoPi;
        const fullTurns = 5 + Math.floor(Math.random() * 2);
        const microJitter = (Math.random() - 0.5) * sliceRad * 0.28;
        targetRotZ = currentRotZ - fullTurns * twoPi - cwDelta + microJitter;
        lastPegSector = Math.floor(currentRotZ / sliceRad);
      }

      if (isSpinning) {
        spinElapsed += dt;
        const p = Math.min(1, spinElapsed / spinDuration);
        // Smooth Vegas wheel deceleration curve (quartic ease-out)
        const eased = 1 - Math.pow(1 - p, 4);
        const prevRot = currentRotZ;
        currentRotZ = startRotZ + (targetRotZ - startRotZ) * eased;
        wheelGroup.rotation.z = currentRotZ;

        // Detect peg passing 12 o'clock and deflect clapper + click audio!
        const sector = Math.floor(currentRotZ / sliceRad);
        if (sector !== lastPegSector) {
          lastPegSector = sector;
          const speedRatio = Math.min(1, Math.abs(currentRotZ - prevRot) / (dt * 12 + 0.001));
          clapperAngle = 0.52 + speedRatio * 0.28;
          clapperVel = -2.2;
          vegasAnnouncer.playWheelPegClick(speedRatio);
        }

        if (p >= 1) {
          isSpinning = false;
          currentRotZ = targetRotZ;
          wheelGroup.rotation.z = currentRotZ;
          stateRef.current.onSpinSettled(activeTargetIndex);
        }
      } else {
        // Gentle Vegas attract wobble while idle
        wheelGroup.rotation.z = currentRotZ + Math.sin(t * 1.4) * 0.008;
      }

      // Spring-damper clapper snap-back physics
      clapperVel += (-clapperAngle * 68 - clapperVel * 11) * dt;
      clapperAngle += clapperVel * dt;
      clapperPivot.rotation.z = clapperAngle;

      // Chasing incandescent marquee bulbs
      const chaseSpeed = isCeleb ? 18 : isSpinning ? 12 : 4.5;
      const activePhase = Math.floor(t * chaseSpeed);
      for (let i = 0; i < bulbCount; i++) {
        const lit = isCeleb ? (i + activePhase) % 2 === 0 : (i + activePhase) % 3 === 0;
        bulbMats[i].emissiveIntensity = lit ? 2.4 : 0.22;
      }

      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      wheelTexture.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      housingGeo.dispose();
      housingMat.dispose();
      outerGoldRingGeo.dispose();
      goldMat.dispose();
      chromeMat.dispose();
      pegGeo.dispose();
      hubBaseGeo.dispose();
      hubRingGeo.dispose();
      jewelGeo.dispose();
      jewelMat.dispose();
      bracketGeo.dispose();
      clapperGeo.dispose();
      clapperMat.dispose();
      clapperPinGeo.dispose();
      bulbGeo.dispose();
      bulbMats.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={hostRef} className="v4-bonus-wheel-canvas" />;
};

const TopBoxMegaWheelBonus: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onInteract: () => void;
  onHazard: () => void;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onInteract, onHazard, onComplete }) => {
  const [spinsLeft, setSpinsLeft] = useState(3);
  const [spinning, setSpinning] = useState(false);
  const [spinNonce, setSpinNonce] = useState(0);
  const [targetIdx, setTargetIdx] = useState(0);
  const [wonTotal, setWonTotal] = useState(0);
  const [wonJp, setWonJp] = useState<JackpotTier | undefined>(undefined);
  const [lastCallout, setLastCallout] = useState('PRESS SPIN TO LAUNCH THE 3D TOP-BOX WHEEL!');
  const [lastWasBust, setLastWasBust] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  const pickWeightedIndex = (): number => {
    const totalW = TOP_BOX_WEDGES.reduce((s, w) => s + w.weight, 0);
    let r = Math.random() * totalW;
    for (let i = 0; i < TOP_BOX_WEDGES.length; i++) {
      r -= TOP_BOX_WEDGES[i].weight;
      if (r <= 0) return i;
    }
    return 0;
  };

  const handleSpin = () => {
    if (spinning || spinsLeft <= 0) return;
    onInteract();
    const idx = pickWeightedIndex();
    setTargetIdx(idx);
    setSpinning(true);
    setCelebrating(false);
    setLastWasBust(false);
    setLastCallout('WHEEL IN MOTION... BIG MONEY! NO BANKRUPT!');
    casinoAudio.playLeverPull();
    vegasAnnouncer.announceSpinWheel();
    setSpinNonce((n) => n + 1);
  };

  const handleSettled = useCallback(
    (idx: number) => {
      const wedge = TOP_BOX_WEDGES[idx];
      if (!wedge) return;

      if (wedge.bankrupt) {
        setLastWasBust(true);
        setCelebrating(false);
        onHazard();
        vegasAnnouncer.playBrassStinger('alarm');
        vegasAnnouncer.speak('OH! BANKRUPT! ZERO ON THAT SPIN!', 'hype');
        setLastCallout('BANKRUPT! $0 ON THIS SPIN — WATCH OUT!');
      } else if (wedge.jp) {
        const prize = jackpots[wedge.jp];
        setWonJp(wedge.jp);
        setWonTotal((t) => t + prize);
        setCelebrating(true);
        casinoAudio.playWin('jackpot');
        vegasAnnouncer.announceYouWin('jackpot', prize);
        setLastCallout(`JACKPOT SLICE! ${wedge.label} +${formatMoney(prize)}!`);
      } else {
        const mult = wedge.mult ?? 10;
        const prize = Math.floor(baseBet * mult);
        setWonTotal((t) => t + prize);
        setCelebrating(true);
        if (mult >= 60) {
          casinoAudio.playWin('mega');
          vegasAnnouncer.playBrassStinger('fanfare');
          vegasAnnouncer.playCrowdCheer('roar');
          vegasAnnouncer.playHeavyCoinHopper(1500);
          vegasAnnouncer.speak(`BIG MONEY!! ${mult} TIMES BET! YOU WIN!`, 'hype');
          setLastCallout(`BIG MONEY!! ${wedge.label} (+${formatMoney(prize)})!`);
        } else {
          casinoAudio.playWin('big');
          vegasAnnouncer.announceYouWin('win', prize);
          setLastCallout(`WINNER! ${wedge.label} (+${formatMoney(prize)})!`);
        }
      }

      setSpinsLeft((s) => Math.max(0, s - 1));
      setSpinning(false);
    },
    [baseBet, jackpots, onHazard]
  );

  const finalWin = Math.floor(wonTotal * boostMult);

  return (
    <div className="v4-bonus-body">
      <div className="v4-bonus-hud">
        <div className="v4-bonus-stat">
          <span>WHEEL SPINS</span>
          <strong>{spinsLeft}</strong>
        </div>
        <div className="v4-bonus-stat">
          <span>HAZARDS</span>
          <strong>2× BANKRUPT</strong>
        </div>
        <div className="v4-bonus-stat gold">
          <span>WHEEL TOTAL</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="v4-bonus-wheel-wrap">
        <TopBoxWheel3D
          spinNonce={spinNonce}
          targetIndex={targetIdx}
          celebrating={celebrating}
          onSpinSettled={handleSettled}
        />
        <div className={`v4-bonus-wheel-callout ${lastWasBust ? 'bust' : ''}`}>{lastCallout}</div>
      </div>

      {spinsLeft > 0 ? (
        <button type="button" className="v4-bonus-cta" disabled={spinning} onClick={handleSpin}>
          {spinning ? 'SPINNING 3D TOP-BOX WHEEL...' : `SPIN THAT WHEEL! (${spinsLeft} LEFT)`}
        </button>
      ) : (
        <button
          type="button"
          className={`v4-bonus-cta ${finalWin === 0 ? 'crimson' : ''}`}
          onClick={() => onComplete(finalWin, wonJp)}
        >
          {finalWin > 0 ? `COLLECT ${formatMoney(finalWin)}!` : 'BANKRUPT RUN ($0) — RETURN TO FLOOR'}
        </button>
      )}
    </div>
  );
};

// ============================================================================
// 2. IGT / ARISTOCRAT 3D LIGHTNING LINK GOLD COIN HOLD & SPIN (`hold_spin`)
// ============================================================================
interface LightningOrbCell {
  locked: boolean;
  label: string;
  amount: number;
  jp?: JackpotTier;
  justLocked?: boolean;
}

const LightningArcSvg: React.FC = () => (
  <svg className="v4-bonus-bolt-flash" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path
      d="M12,4 L44,42 L28,48 L72,96 M88,8 L54,44 L68,52 L26,92"
      stroke="#fff9b0"
      strokeWidth="4"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M12,4 L44,42 L28,48 L72,96"
      stroke="#38e8ff"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
    />
  </svg>
);

const LightningHoldSpinBonus: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onInteract: () => void;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onInteract, onComplete }) => {
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const makeGoldOrb = useCallback((): LightningOrbCell => {
    const r = Math.random();
    if (r < 0.035) return { locked: true, label: 'MAJOR', amount: jackpots.major, jp: 'major', justLocked: true };
    if (r < 0.1) return { locked: true, label: 'MINOR', amount: jackpots.minor, jp: 'minor', justLocked: true };
    if (r < 0.2) return { locked: true, label: 'MINI', amount: jackpots.mini, jp: 'mini', justLocked: true };
    const mults = [3, 5, 8, 10, 15, 20, 25, 40];
    const m = mults[Math.floor(Math.random() * mults.length)];
    return { locked: true, label: `${m}x`, amount: Math.floor(baseBet * m), justLocked: true };
  }, [baseBet, jackpots.major, jackpots.mini, jackpots.minor]);

  const [cells, setCells] = useState<LightningOrbCell[]>(() => {
    const arr: LightningOrbCell[] = Array.from({ length: 15 }, () => ({
      locked: false,
      label: '',
      amount: 0,
    }));
    const starters = [1, 6, 8, 13];
    starters.forEach((i) => {
      arr[i] = { ...makeGoldOrb(), justLocked: false };
    });
    return arr;
  });

  const [respins, setRespins] = useState(3);
  const [spinning, setSpinning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('LOCK ANY GOLD COIN OR ORB TO RESET RESPINS BACK TO 3!');

  const lockedCount = cells.filter((c) => c.locked).length;
  const fullBoardGrand = lockedCount === 15;
  const orbSum = cells.reduce((acc, c) => acc + c.amount, 0) + (fullBoardGrand ? jackpots.grand : 0);
  const finalWin = Math.floor(orbSum * boostMult);
  const bestJp: JackpotTier | undefined = fullBoardGrand
    ? 'grand'
    : cells.find((c) => c.jp === 'major')?.jp ??
      cells.find((c) => c.jp === 'minor')?.jp ??
      cells.find((c) => c.jp === 'mini')?.jp;

  const isDone = respins <= 0 || fullBoardGrand;

  const handleRespin = () => {
    if (spinning || isDone) return;
    onInteract();
    setSpinning(true);
    setCells((prev) => prev.map((c) => ({ ...c, justLocked: false })));
    casinoAudio.playReelTick();
    setStatusMsg('LIGHTNING REELS SPINNING...');

    // Decide which unlocked cells land coins before staggered mechanical reveal
    const newDrops: { index: number; orb: LightningOrbCell }[] = [];
    cells.forEach((cell, idx) => {
      if (!cell.locked && Math.random() < 0.24) {
        newDrops.push({ index: idx, orb: makeGoldOrb() });
      }
    });

    const baseDelay = 480;
    if (newDrops.length === 0) {
      const t = window.setTimeout(() => {
        casinoAudio.playReelStop(2);
        const nextR = respins - 1;
        setRespins(nextR);
        setSpinning(false);
        if (nextR === 1) {
          setStatusMsg('ONE RESPIN LEFT! NEED ONE GOLD COIN TO KEEP ALIVE!');
          vegasAnnouncer.speak('LAST RESPIN! COME ON GOLD!', 'hype');
        } else if (nextR === 0) {
          setStatusMsg('NO MORE RESPINS! COLLECT YOUR LOCKED GOLD!');
          vegasAnnouncer.speak('BONUS COMPLETE! COLLECT THAT GOLD!', 'hype');
        } else {
          setStatusMsg(`NO LOCK — ${nextR} RESPINS REMAINING!`);
        }
      }, baseDelay);
      timersRef.current.push(t);
      return;
    }

    // Staggered mechanical slam for each newly locked gold coin!
    newDrops.forEach((drop, step) => {
      const t = window.setTimeout(() => {
        vegasAnnouncer.playLightningSlam();
        setCells((prev) =>
          prev.map((c, idx) => (idx === drop.index ? drop.orb : c))
        );
      }, baseDelay + step * 165);
      timersRef.current.push(t);
    });

    const endTimer = window.setTimeout(() => {
      const nextLocked = lockedCount + newDrops.length;
      const hitJpOrb = newDrops.some((d) => Boolean(d.orb.jp));
      setSpinning(false);

      if (nextLocked >= 15) {
        setRespins(0);
        setStatusMsg(`FULL BOARD 15/15!! GRAND JACKPOT +${formatMoney(jackpots.grand)}!!`);
        casinoAudio.playWin('jackpot');
        vegasAnnouncer.announceYouWin('jackpot', jackpots.grand);
      } else {
        setRespins(3);
        if (nextLocked === 14) {
          setStatusMsg('14 OF 15 LOCKED!! ONE MORE COIN FOR THE GRAND JACKPOT!!');
          vegasAnnouncer.playCrowdCheer('roar');
          vegasAnnouncer.speak('ONE MORE FOR GRAND JACKPOT!!', 'hype');
        } else if (hitJpOrb) {
          setStatusMsg('JACKPOT ORB LOCKED IN!! RESPINS RESET TO 3!');
          vegasAnnouncer.playBrassStinger('fanfare');
          vegasAnnouncer.playCrowdCheer('big');
          vegasAnnouncer.speak('JACKPOT ORB LOCKED IN! THREE MORE SPINS!', 'hype');
        } else if (newDrops.length >= 2) {
          setStatusMsg(`${newDrops.length} GOLD COINS LOCKED!! RESPINS RESET TO 3!`);
          vegasAnnouncer.playCrowdCheer('big');
          vegasAnnouncer.speak('LOCKED IN! THREE MORE SPINS!', 'hype');
        } else {
          setStatusMsg('GOLD COIN LOCKED!! RESPINS RESET TO 3!');
          vegasAnnouncer.speak('GOLD COIN! THREE MORE SPINS!', 'hype');
        }
      }
    }, baseDelay + newDrops.length * 165 + 90);
    timersRef.current.push(endTimer);
  };

  return (
    <div className="v4-bonus-body">
      {/* PROGRESSIVE JACKPOT HEADER PLAQUES */}
      <div className="v4-bonus-jp-strip">
        <div className="v4-bonus-jp-plaque mini">
          <small>MINI</small>
          <strong>{formatMoney(jackpots.mini)}</strong>
        </div>
        <div className="v4-bonus-jp-plaque minor">
          <small>MINOR</small>
          <strong>{formatMoney(jackpots.minor)}</strong>
        </div>
        <div className="v4-bonus-jp-plaque major">
          <small>MAJOR</small>
          <strong>{formatMoney(jackpots.major)}</strong>
        </div>
        <div className="v4-bonus-jp-plaque grand">
          <small>GRAND (15/15)</small>
          <strong>{formatMoney(jackpots.grand)}</strong>
        </div>
      </div>

      <div className="v4-bonus-hud">
        <div className="v4-bonus-stat">
          <span>RESPINS LEFT</span>
          <div className="v4-bonus-respin-pips" aria-label={`${respins} respins left`}>
            {[0, 1, 2].map((pip) => (
              <span key={pip} className={`v4-bonus-pip ${pip < respins ? 'lit' : ''}`} />
            ))}
          </div>
        </div>
        <div className="v4-bonus-stat">
          <span>LOCKED GOLD</span>
          <strong>{lockedCount} / 15</strong>
        </div>
        <div className="v4-bonus-stat gold">
          <span>LOCKED TOTAL</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="v4-bonus-hold-frame">
        <div className="v4-bonus-hold-grid">
          {cells.map((c, idx) => (
            <div
              key={idx}
              className={`v4-bonus-hold-cell ${c.locked ? 'locked' : ''} ${
                c.justLocked ? 'just-locked' : ''
              } ${spinning && !c.locked ? 'spinning' : ''}`}
            >
              {c.locked ? (
                <>
                  <div
                    className={`v4-bonus-coin-medallion ${
                      c.jp ? `orb-${c.jp}` : ''
                    }`}
                  >
                    <span className="v4-bonus-coin-val">{c.label}</span>
                    <span className="v4-bonus-coin-sub">{formatMoney(c.amount)}</span>
                  </div>
                  {c.justLocked && <LightningArcSvg />}
                </>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" opacity="0.28">
                  <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="#ffd700" />
                </svg>
              )}
            </div>
          ))}
        </div>
      </div>

      <p className={`v4-bonus-msg ${fullBoardGrand ? 'gold' : ''}`}>{statusMsg}</p>

      {!isDone ? (
        <button type="button" className="v4-bonus-cta" disabled={spinning} onClick={handleRespin}>
          {spinning ? 'SLAMMING LIGHTNING REELS...' : `HOLD & RESPIN (${respins} LEFT)`}
        </button>
      ) : (
        <button
          type="button"
          className="v4-bonus-cta"
          onClick={() => onComplete(finalWin, bestJp)}
        >
          COLLECT {formatMoney(finalWin)}!
        </button>
      )}
    </div>
  );
};

// ============================================================================
// 3. BINION'S HORSESHOE MILLION-DOLLAR STEEL BANK VAULT (`vault_pick`)
// ============================================================================
type VaultLootKind = 'cash' | 'bullion' | 'mult' | 'jp' | 'alarm';

interface VaultDoorItem {
  id: number;
  kind: VaultLootKind;
  label: string;
  multVal: number;
  tier?: JackpotTier;
}

const VaultDialSvg: React.FC = () => (
  <svg width="46" height="46" viewBox="0 0 64 64" aria-hidden="true">
    <defs>
      <radialGradient id="v4ChromeDial" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="45%" stopColor="#9ca3af" />
        <stop offset="100%" stopColor="#1f2937" />
      </radialGradient>
    </defs>
    <circle cx="32" cy="32" r="24" fill="#181c24" stroke="#cbd5e1" strokeWidth="3.5" />
    <circle cx="32" cy="32" r="18" fill="none" stroke="#ffd700" strokeWidth="1.5" strokeDasharray="3 4" />
    <circle cx="32" cy="32" r="13" fill="url(#v4ChromeDial)" stroke="#111827" strokeWidth="2" />
    <line x1="32" y1="19" x2="32" y2="45" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
    <line x1="19" y1="32" x2="45" y2="32" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
    <circle cx="32" cy="32" r="4.5" fill="#ffd700" />
  </svg>
);

const VaultLootGraphic: React.FC<{ item: VaultDoorItem }> = ({ item }) => {
  if (item.kind === 'cash') {
    // Crisp stacks of $100 greenbacks
    return (
      <svg width="54" height="36" viewBox="0 0 72 48" aria-hidden="true">
        <rect x="6" y="18" width="56" height="24" rx="4" fill="#14532d" stroke="#86efac" strokeWidth="2" />
        <rect x="10" y="12" width="56" height="24" rx="4" fill="#15803d" stroke="#bbf7d0" strokeWidth="2" />
        <rect x="14" y="6" width="54" height="24" rx="4" fill="#22c55e" stroke="#dcfce7" strokeWidth="2" />
        <rect x="33" y="6" width="14" height="24" fill="#fbbf24" />
        <text x="40" y="22" textAnchor="middle" fill="#1c1917" fontSize="11" fontWeight="900">
          $100
        </text>
      </svg>
    );
  }
  if (item.kind === 'bullion') {
    // Stacked 24K Gold Bullion Bars
    return (
      <svg width="56" height="38" viewBox="0 0 76 50" aria-hidden="true">
        <defs>
          <linearGradient id="v4GoldBar" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff8c4" />
            <stop offset="45%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>
        </defs>
        <polygon points="8,44 16,28 38,28 46,44" fill="url(#v4GoldBar)" stroke="#fef08a" strokeWidth="1.5" />
        <polygon points="32,44 40,28 62,28 70,44" fill="url(#v4GoldBar)" stroke="#fef08a" strokeWidth="1.5" />
        <polygon points="20,28 28,12 50,12 58,28" fill="url(#v4GoldBar)" stroke="#ffffff" strokeWidth="1.8" />
        <text x="39" y="24" textAnchor="middle" fill="#422006" fontSize="9" fontWeight="900">
          999.9
        </text>
      </svg>
    );
  }
  if (item.kind === 'mult') {
    // 2x Chrome-and-Gold Multiplier Star Badge
    return (
      <svg width="46" height="40" viewBox="0 0 64 56" aria-hidden="true">
        <polygon
          points="32,3 39,19 57,21 43,32 47,50 32,41 17,50 21,32 7,21 25,19"
          fill="#f59e0b"
          stroke="#fff7b2"
          strokeWidth="2.5"
        />
        <text x="32" y="34" textAnchor="middle" fill="#1e0a00" fontSize="16" fontWeight="900">
          2X
        </text>
      </svg>
    );
  }
  if (item.kind === 'jp') {
    // Jackpot Ruby-Gold Medallion
    return (
      <svg width="46" height="40" viewBox="0 0 64 56" aria-hidden="true">
        <circle cx="32" cy="28" r="23" fill="#be123c" stroke="#ffd700" strokeWidth="3.5" />
        <circle cx="32" cy="28" r="17" fill="none" stroke="#fff3b0" strokeWidth="1.4" strokeDasharray="3 3" />
        <text x="32" y="33" textAnchor="middle" fill="#ffe875" fontSize="14" fontWeight="900">
          JP
        </text>
      </svg>
    );
  }
  // Security Alarm Rotating Red Beacon
  return (
    <svg width="46" height="40" viewBox="0 0 64 56" aria-hidden="true">
      <path d="M18,40 L22,18 C24,10 40,10 42,18 L46,40 Z" fill="#ef4444" stroke="#fecaca" strokeWidth="2.2" />
      <rect x="13" y="40" width="38" height="9" rx="3" fill="#374151" stroke="#9ca3af" strokeWidth="1.5" />
      <line x1="8" y1="18" x2="15" y2="21" stroke="#ff5c72" strokeWidth="3" strokeLinecap="round" />
      <line x1="56" y1="18" x2="49" y2="21" stroke="#ff5c72" strokeWidth="3" strokeLinecap="round" />
      <line x1="32" y1="3" x2="32" y2="9" stroke="#ff5c72" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};

const BinionsVaultPickBonus: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onInteract: () => void;
  onHazard: () => void;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onInteract, onHazard, onComplete }) => {
  const vaults = useMemo<VaultDoorItem[]>(() => {
    const jpChoices: { label: string; tier: JackpotTier }[] = [
      { label: 'MINI JP', tier: 'mini' },
      { label: 'MINOR JP', tier: 'minor' },
      { label: 'MAJOR JP', tier: 'major' },
    ];
    const pickedJps = [...jpChoices].sort(() => Math.random() - 0.5).slice(0, 2);
    const pool: Omit<VaultDoorItem, 'id'>[] = [
      { kind: 'alarm', label: 'SECURITY ALARM!', multVal: 0 },
      { kind: 'alarm', label: 'SECURITY ALARM!', multVal: 0 },
      { kind: 'alarm', label: 'SECURITY ALARM!', multVal: 0 },
      { kind: 'cash', label: '8x CASH', multVal: 8 },
      { kind: 'cash', label: '12x CASH', multVal: 12 },
      { kind: 'cash', label: '18x CASH', multVal: 18 },
      { kind: 'cash', label: '25x CASH', multVal: 25 },
      { kind: 'bullion', label: '40x GOLD', multVal: 40 },
      { kind: 'bullion', label: '60x GOLD', multVal: 60 },
      { kind: 'mult', label: '2x MULTIPLIER', multVal: 2 },
      { kind: 'jp', label: pickedJps[0].label, multVal: 0, tier: pickedJps[0].tier },
      { kind: 'jp', label: pickedJps[1].label, multVal: 0, tier: pickedJps[1].tier },
    ];
    return pool
      .sort(() => Math.random() - 0.5)
      .map((item, idx) => ({ ...item, id: idx + 1 }));
  }, []);

  const [opened, setOpened] = useState<number[]>([]);
  const [picksLeft, setPicksLeft] = useState(4);
  const [cashBank, setCashBank] = useState(0);
  const [mult, setMult] = useState(1);
  const [wonJp, setWonJp] = useState<JackpotTier | undefined>(undefined);
  const [msg, setMsg] = useState('TAP ANY BRUSHED-STEEL SAFE TO CRACK IT OPEN! WATCH FOR ALARMS!');
  const [msgDanger, setMsgDanger] = useState(false);

  const openVault = (idx: number) => {
    if (picksLeft <= 0 || opened.includes(idx)) return;
    onInteract();
    const item = vaults[idx];
    setOpened((prev) => [...prev, idx]);
    setPicksLeft((p) => p - 1);

    if (item.kind === 'alarm') {
      setMsgDanger(true);
      onHazard();
      vegasAnnouncer.playVaultDoorOpen(true);
      vegasAnnouncer.speak('ALARM TRIGGERED! SECURITY LOCKOUT!', 'hype');
      setMsg('SECURITY ALARM! ZERO CREDITS IN SAFE #' + String(item.id).padStart(2, '0') + '!');
      return;
    }

    setMsgDanger(false);
    vegasAnnouncer.playVaultDoorOpen(false);

    if (item.kind === 'bullion') {
      const add = Math.floor(baseBet * item.multVal);
      setCashBank((c) => c + add);
      casinoAudio.playWin('big');
      vegasAnnouncer.playCrowdCheer('big');
      vegasAnnouncer.speak('SOLID GOLD!!', 'hype');
      setMsg(`SOLID 24K GOLD BULLION! +${formatMoney(add)}!`);
    } else if (item.kind === 'cash') {
      const add = Math.floor(baseBet * item.multVal);
      setCashBank((c) => c + add);
      casinoAudio.playWin('small');
      vegasAnnouncer.speak('STACKS OF CASH!', 'hype');
      setMsg(`STACKS OF $100 BILLS! +${formatMoney(add)}!`);
    } else if (item.kind === 'mult') {
      setMult((m) => m * item.multVal);
      casinoAudio.playWin('mega');
      vegasAnnouncer.playBrassStinger('fanfare');
      vegasAnnouncer.playCrowdCheer('big');
      vegasAnnouncer.speak('TWO X MULTIPLIER!!', 'hype');
      setMsg('2X VAULT MULTIPLIER! ALL VAULT LOOT DOUBLED!');
    } else if (item.kind === 'jp' && item.tier) {
      const jpAmt = jackpots[item.tier];
      setWonJp(item.tier);
      setCashBank((c) => c + jpAmt);
      casinoAudio.playWin('jackpot');
      vegasAnnouncer.announceYouWin('jackpot', jpAmt);
      setMsg(`${item.label} MEDALLION UNLOCKED!! +${formatMoney(jpAmt)}!`);
    }
  };

  const finalWin = Math.floor(cashBank * mult * boostMult);
  const done = picksLeft <= 0;

  return (
    <div className="v4-bonus-body">
      <div className="v4-bonus-hud">
        <div className="v4-bonus-stat">
          <span>SAFE PICKS</span>
          <strong>{picksLeft}</strong>
        </div>
        <div className="v4-bonus-stat">
          <span>VAULT MULT</span>
          <strong>{mult}x</strong>
        </div>
        <div className="v4-bonus-stat gold">
          <span>VAULT HAUL</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      <div className="v4-bonus-vault-grid">
        {vaults.map((v, idx) => {
          const isOpen = opened.includes(idx);
          const showPeek = done && !isOpen;
          return (
            <button
              key={v.id}
              type="button"
              className={`v4-bonus-vault-slot ${isOpen || showPeek ? 'open' : ''} ${
                isOpen && v.kind === 'alarm' ? 'alarm-hit' : ''
              } ${isOpen && v.kind === 'jp' ? 'jp-hit' : ''} ${showPeek ? 'peek' : ''}`}
              disabled={isOpen || done}
              onClick={() => openVault(idx)}
              aria-label={`Safe ${v.id}`}
            >
              {/* Interior Treasure Reveal */}
              <div className="v4-bonus-vault-interior">
                <VaultLootGraphic item={v} />
                <span className={`v4-bonus-vault-lbl ${v.kind === 'alarm' ? 'alarm' : ''}`}>
                  {v.label}
                </span>
                {(v.kind === 'cash' || v.kind === 'bullion') && (
                  <span className="v4-bonus-vault-amt">{formatMoney(baseBet * v.multVal)}</span>
                )}
                {v.kind === 'jp' && v.tier && (
                  <span className="v4-bonus-vault-amt">{formatMoney(jackpots[v.tier])}</span>
                )}
              </div>

              {/* Brushed-Steel Hinged Safe Door */}
              <div className="v4-bonus-vault-door">
                <span className="v4-bonus-vault-num">#{String(v.id).padStart(2, '0')}</span>
                <VaultDialSvg />
              </div>
            </button>
          );
        })}
      </div>

      <p className={`v4-bonus-msg ${msgDanger ? 'danger' : ''}`}>{msg}</p>

      {done && (
        <button
          type="button"
          className={`v4-bonus-cta ${finalWin === 0 ? 'crimson' : ''}`}
          onClick={() => onComplete(finalWin, wonJp)}
        >
          {finalWin > 0
            ? `COLLECT ${formatMoney(finalWin)} FROM THE VAULT!`
            : 'ALL ALARMS ($0) — BACK TO CASINO FLOOR'}
        </button>
      )}
    </div>
  );
};

// ============================================================================
// 4. BALLY'S BLAZING VEGAS STRIP 3D DICE BOARD (`trail_board`)
// ============================================================================
function createRubyDieTexture(pips: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(110, 100, 18, 128, 128, 175);
  grad.addColorStop(0, '#ff2e4c');
  grad.addColorStop(0.6, '#b90e2b');
  grad.addColorStop(1, '#580414');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255, 220, 110, 0.78)';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 240);

  const coords: Record<number, [number, number][]> = {
    1: [[128, 128]],
    2: [[68, 68], [188, 188]],
    3: [[68, 68], [128, 128], [188, 188]],
    4: [[68, 68], [188, 68], [68, 188], [188, 188]],
    5: [[68, 68], [188, 68], [128, 128], [68, 188], [188, 188]],
    6: [[68, 64], [188, 64], [68, 128], [188, 128], [68, 192], [188, 192]],
  };

  (coords[pips] ?? coords[1]).forEach(([x, y]) => {
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// BoxGeometry face order: [+x=3, -x=4, +y=1, -y=6, +z=2, -z=5]
function eulerForDieTop(face: number): THREE.Euler {
  switch (face) {
    case 1:
      return new THREE.Euler(0, 0, 0);
    case 6:
      return new THREE.Euler(Math.PI, 0, 0);
    case 2:
      return new THREE.Euler(-Math.PI / 2, 0, 0);
    case 5:
      return new THREE.Euler(Math.PI / 2, 0, 0);
    case 3:
      return new THREE.Euler(0, 0, Math.PI / 2);
    case 4:
      return new THREE.Euler(0, 0, -Math.PI / 2);
    default:
      return new THREE.Euler(0, 0, 0);
  }
}

const VegasTrailDie3D: React.FC<{
  dieValue: number;
  rollNonce: number;
  rolling: boolean;
}> = ({ dieValue, rollNonce, rolling }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ dieValue, rollNonce, rolling });
  stateRef.current = { dieValue, rollNonce, rolling };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#052517');

    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 40);
    camera.position.set(0, 4.4, 4.6);
    camera.lookAt(0, 0.45, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#d4ffe8', 0.95));
    const spot = new THREE.DirectionalLight('#fff3c4', 1.8);
    spot.position.set(2.5, 7.5, 4.2);
    spot.castShadow = true;
    scene.add(spot);

    const neonPink = new THREE.PointLight('#ff2e93', 14, 14);
    neonPink.position.set(-3.6, 2.4, 1.5);
    scene.add(neonPink);

    const neonGold = new THREE.PointLight('#ffd700', 14, 14);
    neonGold.position.set(3.6, 2.4, 1.5);
    scene.add(neonGold);

    // Classic Vegas craps pit green felt & mahogany rail
    const feltGeo = new THREE.BoxGeometry(8.6, 0.2, 4.6);
    const feltMat = new THREE.MeshStandardMaterial({ color: '#0c5c36', roughness: 0.88 });
    const felt = new THREE.Mesh(feltGeo, feltMat);
    felt.position.y = -0.1;
    felt.receiveShadow = true;
    scene.add(felt);

    const railGeo = new THREE.BoxGeometry(8.8, 0.95, 0.35);
    const railMat = new THREE.MeshStandardMaterial({ color: '#4a1e0e', roughness: 0.38, metalness: 0.25 });
    const backRail = new THREE.Mesh(railGeo, railMat);
    backRail.position.set(0, 0.42, -2.1);
    scene.add(backRail);

    const goldTrimGeo = new THREE.BoxGeometry(8.8, 0.1, 0.38);
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: '#ffd700', metalness: 0.85, roughness: 0.2 });
    const goldTrim = new THREE.Mesh(goldTrimGeo, goldTrimMat);
    goldTrim.position.set(0, 0.92, -2.1);
    scene.add(goldTrim);

    // Big glossy 3D Ruby Casino Precision Die
    const faceOrder = [3, 4, 1, 6, 2, 5];
    const textures = faceOrder.map((n) => createRubyDieTexture(n));
    const dieMats = textures.map(
      (tex) =>
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.15,
          metalness: 0.18,
        })
    );
    const dieGeo = new THREE.BoxGeometry(1.52, 1.52, 1.52);
    const dieMesh = new THREE.Mesh(dieGeo, dieMats);
    dieMesh.castShadow = true;
    dieMesh.position.set(0, 0.76, 0);
    scene.add(dieMesh);

    let lastNonce = 0;
    let rollProgress = 1;
    const restPos = new THREE.Vector3(0, 0.76, 0);
    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const { dieValue: val, rollNonce: nonce, rolling: isRolling } = stateRef.current;

      if (nonce !== lastNonce) {
        lastNonce = nonce;
        rollProgress = 0;
      }

      if (isRolling || rollProgress < 1) {
        rollProgress = Math.min(1, rollProgress + dt * 1.18);
        const bounce = Math.abs(Math.sin(rollProgress * Math.PI * 3.5)) * (1 - rollProgress) * 2.2;
        const slideX = -(1 - rollProgress) * 2.6 * Math.cos(rollProgress * 3.2);
        const slideZ = (1 - rollProgress) * 0.95;
        dieMesh.position.set(slideX, 0.76 + bounce, slideZ);

        const targetEuler = eulerForDieTop(val);
        const spinRemain = (1 - rollProgress) * Math.PI * 6;
        dieMesh.rotation.set(
          targetEuler.x + spinRemain,
          targetEuler.y + spinRemain * 0.72,
          targetEuler.z + spinRemain * 0.35
        );
      } else {
        const targetEuler = eulerForDieTop(val);
        dieMesh.position.lerp(restPos, 0.2);
        dieMesh.rotation.set(targetEuler.x, targetEuler.y + Math.sin(t * 1.5) * 0.14, targetEuler.z);
      }

      renderer.render(scene, camera);
    };
    animate();

    const resize = () => {
      if (!host) return;
      const rw = Math.max(1, host.clientWidth);
      const rh = Math.max(1, host.clientHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      textures.forEach((tx) => tx.dispose());
      dieMats.forEach((m) => m.dispose());
      dieGeo.dispose();
      feltGeo.dispose();
      feltMat.dispose();
      railGeo.dispose();
      railMat.dispose();
      goldTrimGeo.dispose();
      goldTrimMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={hostRef} className="v4-bonus-dice-canvas" />;
};

const GoldHorseshoeSvg: React.FC = () => (
  <svg className="v4-bonus-horseshoe-token" viewBox="0 0 64 64" aria-label="Gold Horseshoe Token">
    <defs>
      <linearGradient id="v4ShoeGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#fff9c4" />
        <stop offset="45%" stopColor="#ffd700" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <path
      d="M16,12 C10,20 10,36 16,46 C22,55 42,55 48,46 C54,36 54,20 48,12 L40,17 C44,23 44,34 40,40 C36,45 28,45 24,40 C20,34 20,23 24,17 Z"
      fill="url(#v4ShoeGold)"
      stroke="#fffbeb"
      strokeWidth="2.5"
    />
    <circle cx="17" cy="24" r="2.2" fill="#451a03" />
    <circle cx="18" cy="36" r="2.2" fill="#451a03" />
    <circle cx="47" cy="24" r="2.2" fill="#451a03" />
    <circle cx="46" cy="36" r="2.2" fill="#451a03" />
  </svg>
);

interface StripStop {
  name: string;
  rewardLabel: string;
  mult?: number;
  jp?: JackpotTier;
  extraRoll?: boolean;
  doubleBank?: boolean;
  taxPct?: number;
  pitBossTrap?: boolean;
}

const VEGAS_STRIP_STOPS: StripStop[] = [
  { name: 'FREMONT ST', rewardLabel: 'START 5x', mult: 5 },
  { name: "BINION'S HORSESHOE", rewardLabel: '12x CASH', mult: 12 },
  { name: 'GOLDEN NUGGET', rewardLabel: '18x GOLD', mult: 18 },
  { name: 'HOUSE TAX', rewardLabel: '-25% BANK', taxPct: 0.25 },
  { name: "BALLY'S JUBILEE", rewardLabel: 'MINI JP', jp: 'mini' },
  { name: "HARRAH'S CARNIVAL", rewardLabel: '+1 ROLL & 10x', mult: 10, extraRoll: true },
  { name: 'FLAMINGO', rewardLabel: '25x CASH', mult: 25 },
  { name: 'STARDUST', rewardLabel: '2x BANK!', doubleBank: true },
  { name: 'PIT BOSS TRAP', rewardLabel: 'CUT -20%', pitBossTrap: true, taxPct: 0.2 },
  { name: 'MIRAGE', rewardLabel: 'MINOR JP', jp: 'minor' },
  { name: 'CAESARS PALACE', rewardLabel: '35x VIP', mult: 35 },
  { name: 'SAHARA', rewardLabel: '+1 ROLL & 15x', mult: 15, extraRoll: true },
  { name: 'DUNES', rewardLabel: '50x GOLD', mult: 50 },
  { name: 'TROPICANA', rewardLabel: 'MAJOR JP', jp: 'major' },
  { name: 'EL CORTEZ VIP', rewardLabel: '80x HAUL', mult: 80 },
  { name: 'MILLION DOLLAR DISPLAY', rewardLabel: 'MEGA JP!', jp: 'mega' },
];

const VegasStripDiceTrailBonus: React.FC<{
  baseBet: number;
  jackpots: JackpotPool;
  boostMult: number;
  onInteract: () => void;
  onHazard: () => void;
  onComplete: (win: number, jp?: JackpotTier) => void;
}> = ({ baseBet, jackpots, boostMult, onInteract, onHazard, onComplete }) => {
  const [pos, setPos] = useState(0);
  const [rollsLeft, setRollsLeft] = useState(5);
  const [dieValue, setDieValue] = useState(6);
  const [rollNonce, setRollNonce] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [bank, setBank] = useState(Math.floor(baseBet * 5));
  const [wonJp, setWonJp] = useState<JackpotTier | undefined>(undefined);
  const [msg, setMsg] = useState('ROLL THE 3D RUBY CASINO DIE TO ADVANCE DOWN THE VEGAS STRIP!');
  const [msgDanger, setMsgDanger] = useState(false);

  const timersRef = useRef<number[]>([]);
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const handleRoll = () => {
    if (rolling || rollsLeft <= 0) return;
    onInteract();
    const rolled = 1 + Math.floor(Math.random() * 6);
    const startPos = pos;
    const targetPos = Math.min(VEGAS_STRIP_STOPS.length - 1, startPos + rolled);

    setDieValue(rolled);
    setRollNonce((n) => n + 1);
    setRolling(true);
    setMsgDanger(false);
    setMsg('SHOOTER ROLLING THE RUBY DIE...');
    casinoAudio.playDiceRoll();
    vegasAnnouncer.speak('ROLL THOSE DICE!', 'hype');

    // After 3D die settles, hop the Gold Horseshoe token stop-by-stop!
    const steps = targetPos - startPos;
    const settleDelay = 920;

    for (let s = 1; s <= steps; s++) {
      const hopTimer = window.setTimeout(() => {
        setPos(startPos + s);
        casinoAudio.playClick();
      }, settleDelay + s * 155);
      timersRef.current.push(hopTimer);
    }

    const resolveTimer = window.setTimeout(() => {
      const stop = VEGAS_STRIP_STOPS[targetPos];
      let nextRolls = rollsLeft - 1;
      if (stop.extraRoll) nextRolls += 1;

      if (stop.jp) {
        const prize = jackpots[stop.jp];
        setWonJp(stop.jp);
        setBank((b) => b + prize);
        casinoAudio.playWin('jackpot');
        vegasAnnouncer.announceYouWin('jackpot', prize);
        setMsg(`ROLLED ${rolled} → ${stop.name}!! ${stop.rewardLabel} +${formatMoney(prize)}!`);
      } else if (stop.pitBossTrap) {
        setMsgDanger(true);
        onHazard();
        casinoAudio.playPitBossAlert();
        vegasAnnouncer.playBrassStinger('alarm');
        vegasAnnouncer.speak('OH! PIT BOSS TRAP! TWENTY PERCENT TAX!', 'hype');
        setBank((b) => Math.max(0, Math.floor(b * (1 - (stop.taxPct ?? 0.2)))));
        setMsg(`ROLLED ${rolled} → PIT BOSS TRAP! TOOK 20% OFF THE TRAIL BANK!`);
      } else if (stop.taxPct) {
        setMsgDanger(true);
        onHazard();
        vegasAnnouncer.playBrassStinger('alarm');
        vegasAnnouncer.speak('HOUSE TAX! TWENTY FIVE PERCENT TO THE CAGE!', 'hype');
        setBank((b) => Math.max(0, Math.floor(b * (1 - stop.taxPct!))));
        setMsg(`ROLLED ${rolled} → HOUSE TAX! -25% TAKEN FROM TRAIL BANK!`);
      } else if (stop.doubleBank) {
        casinoAudio.playWin('mega');
        vegasAnnouncer.playBrassStinger('fanfare');
        vegasAnnouncer.playCrowdCheer('big');
        vegasAnnouncer.speak('STARDUST DOUBLE! YOUR BANK JUST DOUBLED!!', 'hype');
        setBank((b) => b * 2);
        setMsg(`ROLLED ${rolled} → STARDUST! TRAIL BANK DOUBLED 2X!`);
      } else {
        const add = Math.floor(baseBet * (stop.mult ?? 10));
        setBank((b) => b + add);
        casinoAudio.playWin('big');
        vegasAnnouncer.playHeavyCoinHopper(750);
        if (stop.extraRoll) {
          vegasAnnouncer.playCrowdCheer('big');
          vegasAnnouncer.speak(`EXTRA ROLL AT ${stop.name}! KEEP IT HOT!`, 'hype');
          setMsg(`ROLLED ${rolled} → ${stop.name}! +${formatMoney(add)} + EXTRA ROLL!`);
        } else {
          vegasAnnouncer.speak(`YOU WIN AT ${stop.name}!`, 'hype');
          setMsg(`ROLLED ${rolled} → ${stop.name}! +${formatMoney(add)}!`);
        }
      }

      setRollsLeft(targetPos === VEGAS_STRIP_STOPS.length - 1 ? 0 : nextRolls);
      setRolling(false);
    }, settleDelay + steps * 155 + 140);
    timersRef.current.push(resolveTimer);
  };

  const finalWin = Math.floor(bank * boostMult);

  return (
    <div className="v4-bonus-body">
      <div className="v4-bonus-hud">
        <div className="v4-bonus-stat">
          <span>ROLLS LEFT</span>
          <strong>{rollsLeft}</strong>
        </div>
        <div className="v4-bonus-stat">
          <span>STOP</span>
          <strong>{pos + 1} / 16</strong>
        </div>
        <div className="v4-bonus-stat gold">
          <span>STRIP BANK</span>
          <strong>{formatMoney(finalWin)}</strong>
        </div>
      </div>

      {/* LIVE THREE.JS 3D RUBY CASINO DIE PIT */}
      <div className="v4-bonus-dice-stage">
        <VegasTrailDie3D dieValue={dieValue} rollNonce={rollNonce} rolling={rolling} />
        <div className="v4-bonus-dice-badge">
          {rolling ? 'ROLLING...' : `3D DIE: ${dieValue}`}
        </div>
      </div>

      {/* 16 ICONIC LAS VEGAS STRIP & DOWNTOWN STOPS */}
      <div className="v4-bonus-trail-grid">
        {VEGAS_STRIP_STOPS.map((sp, i) => {
          const isHazard = Boolean(sp.taxPct || sp.pitBossTrap);
          return (
            <div
              key={sp.name}
              className={`v4-bonus-trail-tile ${i === pos ? 'current' : ''} ${
                i < pos ? 'passed' : ''
              } ${sp.jp ? 'jp' : ''} ${isHazard ? 'hazard' : ''}`}
            >
              <span className="v4-bonus-trail-num">{i + 1}</span>
              <span className="v4-bonus-trail-stop">{sp.name}</span>
              <span className="v4-bonus-trail-reward">{sp.rewardLabel}</span>
              {i === pos && <GoldHorseshoeSvg />}
            </div>
          );
        })}
      </div>

      <p className={`v4-bonus-msg ${msgDanger ? 'danger' : ''}`}>{msg}</p>

      {rollsLeft > 0 ? (
        <button type="button" className="v4-bonus-cta" disabled={rolling} onClick={handleRoll}>
          {rolling ? 'ROLLING 3D RUBY DIE...' : `ROLL 3D VEGAS DIE (${rollsLeft} LEFT)`}
        </button>
      ) : (
        <button
          type="button"
          className="v4-bonus-cta"
          onClick={() => onComplete(finalWin, wonJp)}
        >
          COLLECT {formatMoney(finalWin)}!
        </button>
      )}
    </div>
  );
};
