import { useCallback, useEffect, useRef, useState } from 'react';
import { casinoAudio } from '../audio/casinoAudio';
import { vegasAnnouncer } from '../audio/vegasAnnouncer';
import {
  CASINO_FLOORS,
  CASINO_GUEST_NAMES,
  CASINO_PERKS,
  SLOT_MACHINES,
  UNLOCK_TILES,
  createInitialSaveState,
  formatClock,
  getCardTier,
  getFloorDef,
  xpForNextLevel,
} from '../data/casinoData';
import type {
  ActiveDrawingModal,
  BuffetItemDef,
  CasinoSettings,
  CelebrationPayload,
  CharacterConfig,
  JackpotTier,
  OccupiedSlotInfo,
  PlayerSaveState,
  QueuedRandomBonus,
} from '../types/casino';

const SAVE_KEY = 'nana_mania_3d_casino_save_v1';

export interface ToastNotice {
  id: string;
  title: string;
  detail: string;
  accent: 'gold' | 'pink' | 'cyan' | 'green';
}

const NPC_PALETTES = [
  { emoji: '🕶️', outfit: '#ff2e93', hair: '#1b1411', skin: '#d99b72' },
  { emoji: '💃', outfit: '#00a8cc', hair: '#f2d36b', skin: '#f5d0b5' },
  { emoji: '🕺', outfit: '#8b2be2', hair: '#4a2b17', skin: '#8c5534' },
  { emoji: '🎩', outfit: '#d97706', hair: '#e8e8f0', skin: '#e4b28d' },
  { emoji: '💎', outfit: '#10b981', hair: '#b82525', skin: '#b97a52' },
];

const NPC_SPIN_CHATTER = [
  '“Come on baby, show me triple sevens…”',
  '“Ugh, dead spin! Putting another twenty in.”',
  '“Ooh, two scatters! This machine is teasing me!”',
  '“Hit a little line pay — staying for a few more pulls!”',
  '“Almost out of credits on this one…”',
  '“Just a couple more spins and I’m heading to the buffet!”',
];

function createOccupiedEntry(machineId: string): OccupiedSlotInfo {
  const pal = NPC_PALETTES[Math.floor(Math.random() * NPC_PALETTES.length)];
  const name = CASINO_GUEST_NAMES[Math.floor(Math.random() * CASINO_GUEST_NAMES.length)];
  return {
    machineId,
    npcName: name,
    npcEmoji: pal.emoji,
    spinsRemaining: 3 + Math.floor(Math.random() * 6), // 3–8 spins
    lastActionText: '“Just sat down — warming up the reels!”',
    outfitColor: pal.outfit,
    hairColor: pal.hair,
    skinTone: pal.skin,
  };
}

function createInitialOccupancy(): Record<string, OccupiedSlotInfo> {
  // Occupy 3 popular machines right away so the floor feels realistically busy!
  const picks = ['miami-vice-20', 'midnight-disco-40', 'dragon-dynasty-50'];
  const map: Record<string, OccupiedSlotInfo> = {};
  picks.forEach((id) => {
    map[id] = createOccupiedEntry(id);
  });
  return map;
}

function loadSavedState(): PlayerSaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    const base = createInitialSaveState();
    return {
      ...base,
      ...parsed,
      version: 3,
      energy: typeof parsed.energy === 'number' ? parsed.energy : 100,
      maxEnergy: 100,
      lossStreak: parsed.lossStreak ?? 0,
      bailoutCooldownUntil: parsed.bailoutCooldownUntil ?? 0,
      currentFloor: parsed.currentFloor ?? 1,
      highestUnlockedFloor: parsed.highestUnlockedFloor ?? 1,
      hotGameId: parsed.hotGameId ?? null,
      hotGameSpinsLeft: parsed.hotGameSpinsLeft ?? 0,
      npcCooldowns: parsed.npcCooldowns ?? {},
      character: { ...base.character, ...(parsed.character ?? {}) },
      jackpots: { ...base.jackpots, ...(parsed.jackpots ?? {}) },
      stats: {
        ...base.stats,
        ...(parsed.stats ?? {}),
        jackpotsByTier: {
          ...base.stats.jackpotsByTier,
          ...(parsed.stats?.jackpotsByTier ?? {}),
        },
      },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createInitialSaveState();
  }
}

export function useCasinoState(isInActiveGame: boolean, activeSlotId: string | null) {
  const [state, setState] = useState<PlayerSaveState>(loadSavedState);
  const [occupiedSlots, setOccupiedSlots] = useState<Record<string, OccupiedSlotInfo>>(
    createInitialOccupancy
  );
  const [activeDrawing, setActiveDrawing] = useState<ActiveDrawingModal | null>(null);
  const [queuedDrawing, setQueuedDrawing] = useState<ActiveDrawingModal | null>(null);
  const [activeRandomBonus, setActiveRandomBonus] = useState<QueuedRandomBonus | null>(null);
  const [queuedRandomBonus, setQueuedRandomBonus] = useState<QueuedRandomBonus | null>(null);
  const [celebration, setCelebration] = useState<CelebrationPayload | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const inGameRef = useRef(isInActiveGame);
  inGameRef.current = isInActiveGame;
  const activeSlotRef = useRef(activeSlotId);
  activeSlotRef.current = activeSlotId;

  const pushToast = useCallback(
    (title: string, detail: string, accent: ToastNotice['accent'] = 'gold') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, detail, accent }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const launchCelebration = useCallback((payload: Omit<CelebrationPayload, 'id'>) => {
    setCelebration({ ...payload, id: `cel-${Date.now()}-${Math.random()}` });
  }, []);

  useEffect(() => {
    casinoAudio.setEnabled(state.settings.soundEnabled);
    casinoAudio.setAmbience(state.settings.ambienceEnabled);
    vegasAnnouncer.setEnabled(state.settings.soundEnabled);
  }, [state.settings.soundEnabled, state.settings.ambienceEnabled]);

  useEffect(() => {
    try {
      const toSave = { ...state, lastSavedAt: Date.now() };
      localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));
    } catch {
      // storage quota guard
    }
  }, [state]);

  // Simulate busy live casino crowd occupying & vacating slot machines every 3.2 seconds!
  useEffect(() => {
    const iv = window.setInterval(() => {
      setOccupiedSlots((prev) => {
        const next: Record<string, OccupiedSlotInfo> = {};
        for (const [mId, info] of Object.entries(prev)) {
          if (mId === activeSlotRef.current) continue; // never sit on player's active seat
          const rem = info.spinsRemaining - 1;
          if (rem > 0) {
            next[mId] = {
              ...info,
              spinsRemaining: rem,
              lastActionText:
                rem === 1
                  ? '“Last spin on this machine — almost done!”'
                  : NPC_SPIN_CHATTER[Math.floor(Math.random() * NPC_SPIN_CHATTER.length)],
            };
          }
        }
        // Maintain 3–4 occupied machines on the busy floor
        const keys = Object.keys(next);
        if (keys.length < 3) {
          const candidates = SLOT_MACHINES.map((m) => m.id).filter(
            (id) => !next[id] && id !== activeSlotRef.current
          );
          if (candidates.length > 0) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            next[pick] = createOccupiedEntry(pick);
          }
        }
        return next;
      });
    }, 3200);
    return () => window.clearInterval(iv);
  }, []);

  // Let a waiting player nudge an NPC (speeds up by 1 spin politely!)
  const nudgeOccupiedSlot = useCallback((machineId: string) => {
    setOccupiedSlots((prev) => {
      const cur = prev[machineId];
      if (!cur) return prev;
      const rem = cur.spinsRemaining - 1;
      if (rem <= 0) {
        const copy = { ...prev };
        delete copy[machineId];
        return copy;
      }
      return {
        ...prev,
        [machineId]: {
          ...cur,
          spinsRemaining: rem,
          lastActionText: `“Wrapping up! Only ${rem} spin${rem > 1 ? 's' : ''} left, friend!”`,
        },
      };
    });
  }, []);

  // Drawing Event — ONLY pop immediately when NOT mid-game
  const triggerDrawing = useCallback(
    (type: '3am_grand' | 'hot_seat' | 'mystery_bell', forceImmediate = false) => {
      const s = stateRef.current;
      const tier = getCardTier(s.lifetimeCompPoints);
      const floorDef = getFloorDef(s.currentFloor);
      const clockLabel =
        type === '3am_grand' ? '3:00 AM' : formatClock(s.casinoClockMinutes);

      const playerName = s.character.name.trim() || 'Nana VIP';
      const shuffledGuests = [...CASINO_GUEST_NAMES]
        .sort(() => Math.random() - 0.5)
        .slice(0, 7);
      const candidates = [playerName, ...shuffledGuests];

      // Realistic odds — you can lose drawings too!
      const effectiveTickets = s.drawingTickets + tier.drawingWeightBonus * 5;
      const winChance = Math.min(
        0.58,
        Math.max(0.18, effectiveTickets / (effectiveTickets + 55))
      );
      const isPlayerWinner = Math.random() < winChance;
      const winnerName = isPlayerWinner
        ? playerName
        : shuffledGuests[Math.floor(Math.random() * shuffledGuests.length)];

      const rawBase =
        type === '3am_grand'
          ? 20000 + s.level * 5500 + Math.floor(Math.random() * 35000)
          : type === 'hot_seat'
          ? 6500 + s.level * 1800 + Math.floor(Math.random() * 12000)
          : 4000 + Math.floor(Math.random() * 9000);
      const basePrize = Math.floor(rawBase * floorDef.payoutMultiplier);
      const bonusComps = Math.floor((type === '3am_grand' ? 350 : 120) * floorDef.payoutMultiplier);

      const modal: ActiveDrawingModal = {
        id: `draw-${Date.now()}`,
        type,
        clockLabel,
        prizePool: basePrize,
        candidates,
        winnerName,
        isPlayerWinner,
        bonusComps,
      };

      if (!forceImmediate && inGameRef.current) {
        setQueuedDrawing(modal);
        pushToast(
          '🔔 3:00 AM Floor Bell Queued!',
          'Finish your current game and step into the lobby for the live Drawing!',
          'gold'
        );
        return;
      }

      casinoAudio.playDrawingAnnouncement();
      vegasAnnouncer.announce3AMDrawing();
      if (s.settings.hapticsEnabled && navigator.vibrate) {
        navigator.vibrate([120, 60, 120, 60, 240]);
      }
      setActiveDrawing(modal);
    },
    [pushToast]
  );

  // Surprise Out-of-Nowhere Lobby Bonus — strictly NEVER fires mid-game!
  const queueSurpriseRandomBonus = useCallback(() => {
    const s = stateRef.current;
    const floorDef = getFloorDef(s.currentFloor);
    const tier = getCardTier(s.lifetimeCompPoints);
    const presets: Array<{
      kind: QueuedRandomBonus['kind'];
      title: string;
      subtitle: string;
      base: number;
    }> = [
      {
        kind: 'mystery_drop',
        title: "NANA'S SURPRISE VAULT DROP!",
        subtitle: `A neon golden vault just dropped out of nowhere on Floor ${s.currentFloor}!`,
        base: 5000,
      },
      {
        kind: 'confetti_vault',
        title: 'VEGAS CONFETTI CASH SHOWER!',
        subtitle: 'The lobby chandeliers exploded with surprise bonus chips for Members!',
        base: 7500,
      },
      {
        kind: 'nana_spotlight',
        title: 'LUCKY SPOTLIGHT WINNER!',
        subtitle: `${s.character.name}, the golden lobby spotlight just locked right onto you!`,
        base: 9500,
      },
      {
        kind: 'vip_envelope',
        title: 'MYSTERY HIGH-ROLLER ENVELOPE!',
        subtitle: `Your ${tier.name} Card triggered an unannounced floor bonus reward!`,
        base: 6000,
      },
    ];
    const pick = presets[Math.floor(Math.random() * presets.length)];
    const amount = Math.floor(
      (pick.base + s.level * 1400 + Math.random() * 5500) * floorDef.payoutMultiplier
    );
    const comps = Math.floor((100 + tier.drawingWeightBonus * 30) * floorDef.payoutMultiplier);
    const bonus: QueuedRandomBonus = {
      id: `rnd-${Date.now()}`,
      kind: pick.kind,
      title: pick.title,
      subtitle: pick.subtitle,
      amount,
      comps,
      tickets: 6,
    };

    if (inGameRef.current) {
      setQueuedRandomBonus(bonus);
    } else {
      casinoAudio.playBonusTrigger();
      vegasAnnouncer.announceBonusTime(bonus.title);
      setActiveRandomBonus(bonus);
    }
  }, []);

  useEffect(() => {
    if (isInActiveGame) return;
    if (activeDrawing || activeRandomBonus || celebration) return;

    if (queuedDrawing) {
      const d = queuedDrawing;
      setQueuedDrawing(null);
      casinoAudio.playDrawingAnnouncement();
      vegasAnnouncer.announce3AMDrawing();
      setActiveDrawing(d);
    } else if (queuedRandomBonus) {
      const b = queuedRandomBonus;
      setQueuedRandomBonus(null);
      casinoAudio.playBonusTrigger();
      vegasAnnouncer.announceBonusTime(b.title);
      setActiveRandomBonus(b);
    }
  }, [isInActiveGame, queuedDrawing, queuedRandomBonus, activeDrawing, activeRandomBonus, celebration]);

  const claimRandomBonus = useCallback(
    (bonus: QueuedRandomBonus) => {
      setActiveRandomBonus(null);
      setState((prev) => ({
        ...prev,
        credits: prev.credits + bonus.amount,
        totalWon: prev.totalWon + bonus.amount,
        compPoints: prev.compPoints + bonus.comps,
        lifetimeCompPoints: prev.lifetimeCompPoints + bonus.comps,
        drawingTickets: prev.drawingTickets + bonus.tickets,
        stats: {
          ...prev.stats,
          biggestWin: Math.max(prev.stats.biggestWin, bonus.amount),
        },
      }));
      casinoAudio.playWin('jackpot');
      launchCelebration({
        kind: 'random_bonus',
        badge: '✨ SURPRISE LOBBY BONUS ✨',
        title: bonus.title,
        subtitle: `${bonus.subtitle} (+${bonus.comps} Comps & +${bonus.tickets} 3AM Tickets!)`,
        amount: bonus.amount,
        bonusComps: bonus.comps,
      });
    },
    [launchCelebration]
  );

  const resolveDrawing = useCallback(
    (drawing: ActiveDrawingModal) => {
      setState((prev) => {
        const entry = {
          id: drawing.id,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          clockLabel: drawing.clockLabel,
          type: drawing.type,
          winnerName: drawing.winnerName,
          isPlayer: drawing.isPlayerWinner,
          prizeAmount: drawing.prizePool,
        };
        const nextHistory = [entry, ...prev.drawingHistory].slice(0, 20);
        if (!drawing.isPlayerWinner) {
          return {
            ...prev,
            drawingTickets: prev.drawingTickets + 4,
            drawingHistory: nextHistory,
          };
        }
        return {
          ...prev,
          credits: prev.credits + drawing.prizePool,
          totalWon: prev.totalWon + drawing.prizePool,
          compPoints: prev.compPoints + drawing.bonusComps,
          lifetimeCompPoints: prev.lifetimeCompPoints + drawing.bonusComps,
          drawingTickets: Math.max(5, Math.floor(prev.drawingTickets * 0.4)),
          drawingHistory: nextHistory,
          stats: {
            ...prev.stats,
            drawingsWon: prev.stats.drawingsWon + 1,
            biggestWin: Math.max(prev.stats.biggestWin, drawing.prizePool),
          },
        };
      });

      if (drawing.isPlayerWinner) {
        casinoAudio.playWin('jackpot');
        pushToast(
          `🔔 ${drawing.clockLabel} DRAWING WINNER!`,
          `Your name was called! +$${drawing.prizePool.toLocaleString()} & +${drawing.bonusComps} Comps!`,
          'gold'
        );
      } else {
        pushToast(
          `🔔 ${drawing.clockLabel} Floor Drawing`,
          `${drawing.winnerName} won $${drawing.prizePool.toLocaleString()}. Better luck next bell!`,
          'cyan'
        );
      }
    },
    [pushToast]
  );

  // Casino Heartbeat
  useEffect(() => {
    const interval = window.setInterval(() => {
      let shouldFire3AM = false;
      let shouldFireSurpriseBonus = false;

      setState((prev) => {
        const nextClock = (prev.casinoClockMinutes + 2) % 1440;
        if (prev.casinoClockMinutes < 180 && nextClock >= 180) {
          shouldFire3AM = true;
        } else if (!inGameRef.current && Math.random() < 0.012) {
          shouldFireSurpriseBonus = true;
        }
        return {
          ...prev,
          casinoClockMinutes: nextClock,
          jackpots: {
            mini: prev.jackpots.mini + Math.floor(Math.random() * 5 + 2),
            minor: prev.jackpots.minor + Math.floor(Math.random() * 14 + 4),
            major: prev.jackpots.major + Math.floor(Math.random() * 45 + 12),
            mega: prev.jackpots.mega + Math.floor(Math.random() * 130 + 35),
            grand: prev.jackpots.grand + Math.floor(Math.random() * 380 + 100),
            superNana: prev.jackpots.superNana + Math.floor(Math.random() * 900 + 280),
          },
        };
      });

      if (shouldFire3AM) {
        triggerDrawing('3am_grand');
      } else if (shouldFireSurpriseBonus) {
        queueSurpriseRandomBonus();
      }
    }, 2500);

    return () => window.clearInterval(interval);
  }, [triggerDrawing, queueSurpriseRandomBonus]);

  // 20-Floor Tower Promotion
  const canPromoteNextFloor = useCallback((s: PlayerSaveState): boolean => {
    if (s.highestUnlockedFloor >= CASINO_FLOORS.length) return false;
    const nextFloor = getFloorDef(s.highestUnlockedFloor + 1);
    return (
      s.level >= nextFloor.minLevelReq &&
      s.totalWagered >= nextFloor.minWageredReq &&
      s.totalWon >= nextFloor.minWinsReq
    );
  }, []);

  const promoteToNextFloor = useCallback(() => {
    const s = stateRef.current;
    if (!canPromoteNextFloor(s)) return false;
    const nextNum = s.highestUnlockedFloor + 1;
    const nextFloor = getFloorDef(nextNum);

    setState((prev) => ({
      ...prev,
      highestUnlockedFloor: nextNum,
      currentFloor: nextNum,
      credits: prev.credits + nextFloor.promotionBonus,
      compPoints: prev.compPoints + nextNum * 150,
      lifetimeCompPoints: prev.lifetimeCompPoints + nextNum * 150,
    }));

    casinoAudio.playWin('jackpot');
    launchCelebration({
      kind: 'floor_unlock',
      badge: `🛗 FLOOR ${nextNum} UNLOCKED!`,
      title: nextFloor.name.toUpperCase(),
      subtitle: `You earned your way upstairs! ${nextFloor.payoutMultiplier}x Floor Payouts now active!`,
      amount: nextFloor.promotionBonus,
      bonusComps: nextNum * 150,
    });
    return true;
  }, [canPromoteNextFloor, launchCelebration]);

  const travelToFloor = useCallback(
    (floorNum: number) => {
      const s = stateRef.current;
      if (floorNum < 1 || floorNum > s.highestUnlockedFloor) {
        pushToast(
          `🔒 Floor ${floorNum} Locked`,
          'You must earn your way upstairs floor-by-floor in the Golden Elevator!',
          'pink'
        );
        return false;
      }
      casinoAudio.playElevatorChime();
      const target = getFloorDef(floorNum);
      setState((prev) => ({ ...prev, currentFloor: floorNum }));
      pushToast(
        `🛗 Arrived at Floor ${floorNum}: ${target.name}`,
        `${target.payoutMultiplier}x Floor Payout Scale active!`,
        'cyan'
      );
      return true;
    },
    [pushToast]
  );

  // Buffet Food & Beverages Purchase (Restores Energy, Clears Cold-Streak Tilt!)
  const buyBuffetItem = useCallback(
    (item: BuffetItemDef, payWithComps: boolean): boolean => {
      const s = stateRef.current;
      const tier = getCardTier(s.lifetimeCompPoints);
      const discount =
        tier.id === 'diamond' || tier.id === 'nana_royale'
          ? 0
          : tier.id === 'platinum'
          ? 0.5
          : tier.id === 'gold'
          ? 0.75
          : 1.0;

      const finalCredits = Math.floor(item.costCredits * discount);
      const finalComps = Math.floor(item.costComps * discount);

      if (payWithComps) {
        if (s.compPoints < finalComps) {
          pushToast('Not Enough Comp Points', `You need ${finalComps} Comps for ${item.name}.`, 'pink');
          return false;
        }
      } else {
        if (s.credits < finalCredits) {
          pushToast('Not Enough Credits', `You need $${finalCredits} for ${item.name}.`, 'pink');
          return false;
        }
      }

      casinoAudio.playWin('small');
      setState((prev) => ({
        ...prev,
        credits: payWithComps ? prev.credits : prev.credits - finalCredits,
        compPoints: payWithComps ? prev.compPoints - finalComps : prev.compPoints,
        energy: Math.min(prev.maxEnergy, prev.energy + item.energyRestore),
        lossStreak: item.clearsTilt ? 0 : prev.lossStreak,
        hotGameSpinsLeft: item.luckBoostSpins
          ? Math.max(prev.hotGameSpinsLeft, item.luckBoostSpins)
          : prev.hotGameSpinsLeft,
      }));

      pushToast(
        `${item.icon} ${item.name} Enjoyed!`,
        `+${item.energyRestore}% Energy restored${item.clearsTilt ? ' • Cold-Streak Tilt Cleared!' : ''}`,
        'green'
      );
      return true;
    },
    [pushToast]
  );

  const claimNpcInteraction = useCallback(
    (
      npcId: string,
      rewardCredits: number,
      rewardComps: number,
      rewardTickets: number,
      hotGameId?: string
    ) => {
      setState((prev) => ({
        ...prev,
        credits: prev.credits + rewardCredits,
        compPoints: prev.compPoints + rewardComps,
        lifetimeCompPoints: prev.lifetimeCompPoints + rewardComps,
        drawingTickets: prev.drawingTickets + rewardTickets,
        hotGameId: hotGameId ?? prev.hotGameId,
        hotGameSpinsLeft: hotGameId ? 10 : prev.hotGameSpinsLeft,
        npcCooldowns: { ...prev.npcCooldowns, [npcId]: Date.now() + 90_000 },
        stats: {
          ...prev.stats,
          npcTalks: prev.stats.npcTalks + 1,
        },
      }));
    },
    []
  );

  const recordPitBossOutsmart = useCallback((bonusComps = 0, bonusCredits = 0) => {
    setState((prev) => ({
      ...prev,
      credits: prev.credits + bonusCredits,
      compPoints: prev.compPoints + bonusComps,
      lifetimeCompPoints: prev.lifetimeCompPoints + bonusComps,
      stats: {
        ...prev.stats,
        pitBossesOutsmarted: prev.stats.pitBossesOutsmarted + 1,
      },
    }));
  }, []);

  // Place wager — checks BOTH Credits AND Energy!
  const placeWager = useCallback(
    (amount: number, gameId: string, isSlot: boolean): boolean => {
      const s = stateRef.current;
      if (s.energy <= 0) {
        casinoAudio.playPitBossAlert();
        pushToast(
          '⚡ OUT OF ENERGY (0%)!',
          'You are exhausted! Head to Nana’s 3D Buffet & Bar to eat & recharge!',
          'pink'
        );
        return false;
      }
      if (amount <= 0 || s.credits < amount) return false;

      const tier = getCardTier(s.lifetimeCompPoints);
      const hasDoubleRaffle = s.ownedPerks.includes('double_raffle');
      const hasCompBoost = s.ownedPerks.includes('comp_booster');

      const rawComps = Math.max(
        1,
        Math.floor((amount / 22) * tier.compMultiplier * (hasCompBoost ? 1.5 : 1))
      );
      const rawXp = Math.max(5, Math.floor(Math.sqrt(amount) * 2.4 * tier.xpMultiplier));
      const newTickets = (amount >= 100 ? Math.ceil(amount / 150) : 1) * (hasDoubleRaffle ? 2 : 1);
      // Cold loss streaks drain extra stamina (realistic gambling fatigue!)
      const energyCost = s.lossStreak >= 3 ? 3 : 2;

      let leveledUpTo: number | null = null;
      let hitLowEnergy = false;

      setState((prev) => {
        if (prev.credits < amount || prev.energy <= 0) return prev;
        let xp = prev.xp + rawXp;
        let level = prev.level;
        let levelBonus = 0;
        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
          levelBonus += level * 2000;
          leveledUpTo = level;
        }

        const nextEnergy = Math.max(0, prev.energy - energyCost);
        if (prev.energy > 15 && nextEnergy <= 15) hitLowEnergy = true;

        const played = prev.stats.gamesPlayedSet.includes(gameId)
          ? prev.stats.gamesPlayedSet
          : [...prev.stats.gamesPlayedSet, gameId];

        const consumeHot = prev.hotGameId === gameId && prev.hotGameSpinsLeft > 0;
        const nextHotLeft = consumeHot ? prev.hotGameSpinsLeft - 1 : prev.hotGameSpinsLeft;

        return {
          ...prev,
          credits: prev.credits - amount + levelBonus,
          totalWagered: prev.totalWagered + amount,
          xp,
          level,
          energy: nextEnergy,
          hotGameSpinsLeft: nextHotLeft,
          hotGameId: nextHotLeft <= 0 ? null : prev.hotGameId,
          compPoints: prev.compPoints + rawComps,
          lifetimeCompPoints: prev.lifetimeCompPoints + rawComps,
          drawingTickets: prev.drawingTickets + newTickets,
          jackpots: {
            mini: prev.jackpots.mini + Math.max(1, Math.floor(amount * 0.012)),
            minor: prev.jackpots.minor + Math.max(2, Math.floor(amount * 0.02)),
            major: prev.jackpots.major + Math.max(4, Math.floor(amount * 0.03)),
            mega: prev.jackpots.mega + Math.max(8, Math.floor(amount * 0.05)),
            grand: prev.jackpots.grand + Math.max(16, Math.floor(amount * 0.07)),
            superNana: prev.jackpots.superNana + Math.max(28, Math.floor(amount * 0.1)),
          },
          stats: {
            ...prev.stats,
            totalSpins: prev.stats.totalSpins + (isSlot ? 1 : 0),
            totalTableHands: prev.stats.totalTableHands + (isSlot ? 0 : 1),
            gamesPlayedSet: played,
          },
        };
      });

      if (hitLowEnergy) {
        pushToast(
          '🍽️ Getting Hungry & Tired (Low Energy)!',
          'Grab food or espresso at Nana’s 3D Buffet before your energy hits 0%!',
          'pink'
        );
      }

      if (leveledUpTo !== null) {
        casinoAudio.playLevelUp();
        pushToast(
          `🌟 LEVEL UP! LEVEL ${leveledUpTo}`,
          `+$${(leveledUpTo * 2000).toLocaleString()} Level Bonus! Check the Golden Elevator for Floor Promotion!`,
          'pink'
        );
      }
      return true;
    },
    [pushToast]
  );

  // Record win / loss result (tracks realistic loss streaks & tilt consequences!)
  const recordPayout = useCallback(
    (
      payout: number,
      wagered: number,
      options?: { jackpotTier?: JackpotTier; isBonusBoard?: boolean; skipFloorScale?: boolean }
    ) => {
      const floorDef = getFloorDef(stateRef.current.currentFloor);
      const scaledPayout =
        payout > 0 && !options?.skipFloorScale
          ? Math.floor(payout * floorDef.payoutMultiplier)
          : Math.floor(payout);

      let triggeredTiltWarning = false;

      setState((prev) => {
        const tier = getCardTier(prev.lifetimeCompPoints);
        const netLoss = Math.max(0, wagered - scaledPayout);
        const cashbackEarned = Math.floor(netLoss * tier.cashbackRate);
        const wonNet = scaledPayout > wagered || (wagered === 0 && scaledPayout > 0);
        const winStreak = wonNet ? prev.stats.winStreak + 1 : 0;
        const bestWinStreak = Math.max(prev.stats.bestWinStreak, winStreak);
        const nextLossStreak = wonNet ? 0 : wagered > 0 ? prev.lossStreak + 1 : prev.lossStreak;
        if (nextLossStreak === 4) triggeredTiltWarning = true;

        const nextJackpots = { ...prev.jackpots };
        const nextJpCounts = { ...prev.stats.jackpotsByTier };
        let jpIncrement = 0;

        if (options?.jackpotTier) {
          jpIncrement = 1;
          nextJpCounts[options.jackpotTier] = (nextJpCounts[options.jackpotTier] || 0) + 1;
          const seeds: Record<JackpotTier, number> = {
            mini: 1000,
            minor: 5000,
            major: 25000,
            mega: 125000,
            grand: 500000,
            superNana: 1500000,
          };
          nextJackpots[options.jackpotTier] = seeds[options.jackpotTier];
        }

        return {
          ...prev,
          credits: prev.credits + scaledPayout,
          totalWon: prev.totalWon + scaledPayout,
          cashbackPool: prev.cashbackPool + cashbackEarned,
          lossStreak: nextLossStreak,
          jackpots: nextJackpots,
          stats: {
            ...prev.stats,
            biggestWin: Math.max(prev.stats.biggestWin, scaledPayout),
            jackpotsWon: prev.stats.jackpotsWon + jpIncrement,
            jackpotsByTier: nextJpCounts,
            bonusBoardsPlayed: prev.stats.bonusBoardsPlayed + (options?.isBonusBoard ? 1 : 0),
            winStreak,
            bestWinStreak,
          },
        };
      });

      if (triggeredTiltWarning) {
        pushToast(
          '🥶 Cold Streak Tilt!',
          '4 straight losses — Energy drains faster! Grab a Cooler or Prime Rib at the Buffet to reset!',
          'pink'
        );
      }
    },
    [pushToast]
  );

  const updateCharacter = useCallback(
    (char: CharacterConfig) => {
      setState((prev) => ({ ...prev, character: char }));
      pushToast('🕺 Character Saved!', `${char.name} is ready to hit the Nana Mania floor!`, 'cyan');
    },
    [pushToast]
  );

  const updateSettings = useCallback((partial: Partial<CasinoSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...partial } }));
  }, []);

  const claimCashback = useCallback(() => {
    const amt = stateRef.current.cashbackPool;
    if (amt <= 0) return;
    casinoAudio.playWin('big');
    setState((prev) => ({
      ...prev,
      credits: prev.credits + prev.cashbackPool,
      cashbackPool: 0,
    }));
    pushToast('💳 Cashback Claimed!', `+$${amt.toLocaleString()} credited from your Members Card!`, 'green');
  }, [pushToast]);

  const claimDailyReload = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const s = stateRef.current;
    const tier = getCardTier(s.lifetimeCompPoints);
    if (s.lastDailyClaimDate === today) {
      if (s.credits >= 300) {
        pushToast(
          'Daily Reload Already Claimed',
          'Come back tomorrow — emergency cashier bailouts only trigger below $300.',
          'cyan'
        );
        return;
      }
      if (Date.now() < s.bailoutCooldownUntil) {
        const secs = Math.ceil((s.bailoutCooldownUntil - Date.now()) / 1000);
        pushToast(
          '⏳ Cashier Bailout Cooldown',
          `Real casino stakes! Wait ${secs}s before requesting another emergency bailout.`,
          'pink'
        );
        return;
      }
    }

    const amount =
      s.lastDailyClaimDate === today
        ? Math.max(1200, Math.floor(tier.dailyReload * 0.25))
        : tier.dailyReload;
    casinoAudio.playWin('big');
    setState((prev) => ({
      ...prev,
      credits: prev.credits + amount,
      lastDailyClaimDate: today,
      bailoutCooldownUntil: Date.now() + 120_000, // 2-min real cooldown on bailouts
      freeReloadsUsed: prev.freeReloadsUsed + 1,
    }));
    pushToast(
      s.lastDailyClaimDate === today ? '🎁 Cashier Emergency Bailout' : '🎁 Daily Comp Reload!',
      `+$${amount.toLocaleString()} added to your bankroll!`,
      'gold'
    );
  }, [pushToast]);

  const buyPerk = useCallback(
    (perkId: string) => {
      const perk = CASINO_PERKS.find((p) => p.id === perkId);
      if (!perk) return;
      const s = stateRef.current;
      if (s.ownedPerks.includes(perkId)) return;
      if (s.compPoints < perk.costComps) {
        pushToast('Not Enough Comp Points', `You need ${perk.costComps.toLocaleString()} Comps.`, 'pink');
        return;
      }
      casinoAudio.playLevelUp();
      setState((prev) => ({
        ...prev,
        compPoints: prev.compPoints - perk.costComps,
        ownedPerks: [...prev.ownedPerks, perkId],
      }));
      pushToast(`${perk.icon} Perk Unlocked!`, `${perk.name} is now active on your Members Card!`, 'gold');
    },
    [pushToast]
  );

  const claimBoardTile = useCallback(
    (tileId: string) => {
      const tile = UNLOCK_TILES.find((t) => t.id === tileId);
      if (!tile) return;
      const s = stateRef.current;
      if (s.claimedBoardTiles.includes(tileId) || !tile.check(s)) return;
      casinoAudio.playWin('mega');
      setState((prev) => ({
        ...prev,
        credits: prev.credits + tile.rewardCredits,
        compPoints: prev.compPoints + tile.rewardComps,
        lifetimeCompPoints: prev.lifetimeCompPoints + tile.rewardComps,
        claimedBoardTiles: [...prev.claimedBoardTiles, tileId],
      }));
      launchCelebration({
        kind: 'bonus_board',
        badge: '🏆 UNLOCK BOARD STAMPED!',
        title: tile.title.toUpperCase(),
        subtitle: `Awarded +${tile.rewardComps.toLocaleString()} Member Comp Points!`,
        amount: tile.rewardCredits,
        bonusComps: tile.rewardComps,
      });
    },
    [launchCelebration]
  );

  const exportSaveJson = useCallback(() => JSON.stringify(stateRef.current, null, 2), []);

  const importSaveJson = useCallback(
    (jsonStr: string): boolean => {
      try {
        const parsed = JSON.parse(jsonStr) as PlayerSaveState;
        if (typeof parsed.credits !== 'number' || !parsed.character) return false;
        setState({ ...createInitialSaveState(), ...parsed, lastSavedAt: Date.now() });
        pushToast('💾 Save Restored!', 'Your Nana Mania casino progress was imported.', 'green');
        return true;
      } catch {
        return false;
      }
    },
    [pushToast]
  );

  const resetProgress = useCallback(() => {
    const fresh = createInitialSaveState();
    setState(fresh);
    localStorage.setItem(SAVE_KEY, JSON.stringify(fresh));
    pushToast('🔄 Fresh Bankroll Started', 'Welcome back to Floor 1 of Nana Mania with $15,000!', 'cyan');
  }, [pushToast]);

  const claimableTileCount = UNLOCK_TILES.filter(
    (t) => !state.claimedBoardTiles.includes(t.id) && t.check(state)
  ).length;

  const isNextFloorReady = canPromoteNextFloor(state);

  return {
    state,
    occupiedSlots,
    nudgeOccupiedSlot,
    buyBuffetItem,
    toasts,
    activeDrawing,
    setActiveDrawing,
    activeRandomBonus,
    setActiveRandomBonus,
    claimRandomBonus,
    queueSurpriseRandomBonus,
    celebration,
    setCelebration,
    launchCelebration,
    triggerDrawing,
    resolveDrawing,
    promoteToNextFloor,
    travelToFloor,
    isNextFloorReady,
    claimNpcInteraction,
    recordPitBossOutsmart,
    placeWager,
    recordPayout,
    updateCharacter,
    updateSettings,
    claimCashback,
    claimDailyReload,
    buyPerk,
    claimBoardTile,
    exportSaveJson,
    importSaveJson,
    resetProgress,
    pushToast,
    claimableTileCount,
  };
}
