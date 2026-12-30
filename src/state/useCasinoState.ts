import { useCallback, useEffect, useRef, useState } from 'react';
import { casinoAudio } from '../audio/casinoAudio';
import {
  CASINO_FLOORS,
  CASINO_GUEST_NAMES,
  CASINO_PERKS,
  UNLOCK_TILES,
  createInitialSaveState,
  formatClock,
  getCardTier,
  getFloorDef,
  xpForNextLevel,
} from '../data/casinoData';
import type {
  ActiveDrawingModal,
  CasinoSettings,
  CelebrationPayload,
  CharacterConfig,
  JackpotTier,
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

function loadSavedState(): PlayerSaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    const base = createInitialSaveState();
    return {
      ...base,
      ...parsed,
      version: 2,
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

export function useCasinoState(isInActiveGame: boolean) {
  const [state, setState] = useState<PlayerSaveState>(loadSavedState);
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

  // Sync audio preferences
  useEffect(() => {
    casinoAudio.setEnabled(state.settings.soundEnabled);
    casinoAudio.setAmbience(state.settings.ambienceEnabled);
  }, [state.settings.soundEnabled, state.settings.ambienceEnabled]);

  // Persistent auto-save to localStorage
  useEffect(() => {
    try {
      const toSave = { ...state, lastSavedAt: Date.now() };
      localStorage.setItem(SAVE_KEY, JSON.stringify(toSave));
    } catch {
      // storage quota guard
    }
  }, [state]);

  // Build a Drawing Event — ONLY pop immediately if NOT in the middle of a game; otherwise queue for lobby!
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

      const effectiveTickets = s.drawingTickets + tier.drawingWeightBonus * 8;
      const winChance = Math.min(
        0.78,
        Math.max(0.32, effectiveTickets / (effectiveTickets + 35))
      );
      const isPlayerWinner = Math.random() < winChance;
      const winnerName = isPlayerWinner
        ? playerName
        : shuffledGuests[Math.floor(Math.random() * shuffledGuests.length)];

      const rawBase =
        type === '3am_grand'
          ? 25000 + s.level * 6500 + Math.floor(Math.random() * 45000)
          : type === 'hot_seat'
          ? 8000 + s.level * 2200 + Math.floor(Math.random() * 16000)
          : 5000 + Math.floor(Math.random() * 12000);
      const basePrize = Math.floor(rawBase * floorDef.payoutMultiplier);
      const bonusComps = Math.floor((type === '3am_grand' ? 400 : 150) * floorDef.payoutMultiplier);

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

      // NEVER interrupt mid-game unless explicitly triggered by the user clicking "Ring Bell Now"!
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
      if (s.settings.hapticsEnabled && navigator.vibrate) {
        navigator.vibrate([120, 60, 120, 60, 240]);
      }
      setActiveDrawing(modal);
    },
    [pushToast]
  );

  // Build a Surprise Out-of-Nowhere Lobby Bonus — strictly NEVER fires mid-game!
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
        base: 6500,
      },
      {
        kind: 'confetti_vault',
        title: 'VEGAS CONFETTI CASH SHOWER!',
        subtitle: 'The lobby chandeliers exploded with surprise bonus chips for Members!',
        base: 9000,
      },
      {
        kind: 'nana_spotlight',
        title: 'LUCKY SPOTLIGHT WINNER!',
        subtitle: `${s.character.name}, the golden lobby spotlight just locked right onto you!`,
        base: 12000,
      },
      {
        kind: 'vip_envelope',
        title: 'MYSTERY HIGH-ROLLER ENVELOPE!',
        subtitle: `Your ${tier.name} Card triggered an unannounced floor bonus reward!`,
        base: 8000,
      },
    ];
    const pick = presets[Math.floor(Math.random() * presets.length)];
    const amount = Math.floor(
      (pick.base + s.level * 1800 + Math.random() * 7500) * floorDef.payoutMultiplier
    );
    const comps = Math.floor((120 + tier.drawingWeightBonus * 35) * floorDef.payoutMultiplier);
    const bonus: QueuedRandomBonus = {
      id: `rnd-${Date.now()}`,
      kind: pick.kind,
      title: pick.title,
      subtitle: pick.subtitle,
      amount,
      comps,
      tickets: 8,
    };

    if (inGameRef.current) {
      // Wait quietly until player finishes their slot/table game!
      setQueuedRandomBonus(bonus);
    } else {
      casinoAudio.playBonusTrigger();
      setActiveRandomBonus(bonus);
    }
  }, []);

  // Deliver any queued 3:00 AM Drawing or Out-of-Nowhere Bonus the moment player returns to lobby!
  useEffect(() => {
    if (isInActiveGame) return;
    if (activeDrawing || activeRandomBonus || celebration) return;

    if (queuedDrawing) {
      const d = queuedDrawing;
      setQueuedDrawing(null);
      casinoAudio.playDrawingAnnouncement();
      setActiveDrawing(d);
    } else if (queuedRandomBonus) {
      const b = queuedRandomBonus;
      setQueuedRandomBonus(null);
      casinoAudio.playBonusTrigger();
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

  // Settle drawing once spinner completes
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
            drawingTickets: prev.drawingTickets + 5,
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
          `${drawing.winnerName} won $${drawing.prizePool.toLocaleString()}. You received +5 bonus tickets!`,
          'cyan'
        );
      }
    },
    [pushToast]
  );

  // Live Casino Heartbeat: ticks progressive jackpots + advances Vegas clock + queues surprise bonuses (lobby-only!)
  useEffect(() => {
    const interval = window.setInterval(() => {
      let shouldFire3AM = false;
      let shouldFireSurpriseBonus = false;

      setState((prev) => {
        const nextClock = (prev.casinoClockMinutes + 2) % 1440;
        if (prev.casinoClockMinutes < 180 && nextClock >= 180) {
          shouldFire3AM = true;
        } else if (!inGameRef.current && Math.random() < 0.018) {
          // Random out-of-nowhere bonus in the lobby (never mid-game!)
          shouldFireSurpriseBonus = true;
        }
        return {
          ...prev,
          casinoClockMinutes: nextClock,
          jackpots: {
            mini: prev.jackpots.mini + Math.floor(Math.random() * 6 + 2),
            minor: prev.jackpots.minor + Math.floor(Math.random() * 18 + 5),
            major: prev.jackpots.major + Math.floor(Math.random() * 55 + 15),
            mega: prev.jackpots.mega + Math.floor(Math.random() * 160 + 40),
            grand: prev.jackpots.grand + Math.floor(Math.random() * 450 + 120),
            superNana: prev.jackpots.superNana + Math.floor(Math.random() * 1100 + 350),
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

  // 20-Floor Tower Promotion Check (Can NEVER skip ahead; can always revisit 1..highestUnlockedFloor!)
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
      casinoAudio.playCasinoBell(1);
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

  // Lobby NPC Stranger reward & hot-game tip!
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

  // Place wager & earn XP, Comps, Drawing Tickets, Progressive contribution
  const placeWager = useCallback(
    (amount: number, gameId: string, isSlot: boolean): boolean => {
      const s = stateRef.current;
      if (amount <= 0 || s.credits < amount) return false;

      const tier = getCardTier(s.lifetimeCompPoints);
      const hasDoubleRaffle = s.ownedPerks.includes('double_raffle');
      const hasCompBoost = s.ownedPerks.includes('comp_booster');

      const rawComps = Math.max(
        1,
        Math.floor((amount / 18) * tier.compMultiplier * (hasCompBoost ? 1.5 : 1))
      );
      const rawXp = Math.max(6, Math.floor(Math.sqrt(amount) * 2.8 * tier.xpMultiplier));
      const newTickets = (amount >= 50 ? Math.ceil(amount / 100) : 1) * (hasDoubleRaffle ? 2 : 1);

      let leveledUpTo: number | null = null;

      setState((prev) => {
        if (prev.credits < amount) return prev;
        let xp = prev.xp + rawXp;
        let level = prev.level;
        let levelBonus = 0;
        while (xp >= xpForNextLevel(level)) {
          xp -= xpForNextLevel(level);
          level += 1;
          levelBonus += level * 2500;
          leveledUpTo = level;
        }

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
          hotGameSpinsLeft: nextHotLeft,
          hotGameId: nextHotLeft <= 0 ? null : prev.hotGameId,
          compPoints: prev.compPoints + rawComps,
          lifetimeCompPoints: prev.lifetimeCompPoints + rawComps,
          drawingTickets: prev.drawingTickets + newTickets,
          jackpots: {
            mini: prev.jackpots.mini + Math.max(1, Math.floor(amount * 0.015)),
            minor: prev.jackpots.minor + Math.max(2, Math.floor(amount * 0.025)),
            major: prev.jackpots.major + Math.max(5, Math.floor(amount * 0.04)),
            mega: prev.jackpots.mega + Math.max(10, Math.floor(amount * 0.06)),
            grand: prev.jackpots.grand + Math.max(20, Math.floor(amount * 0.08)),
            superNana: prev.jackpots.superNana + Math.max(35, Math.floor(amount * 0.12)),
          },
          stats: {
            ...prev.stats,
            totalSpins: prev.stats.totalSpins + (isSlot ? 1 : 0),
            totalTableHands: prev.stats.totalTableHands + (isSlot ? 0 : 1),
            gamesPlayedSet: played,
          },
        };
      });

      if (leveledUpTo !== null) {
        casinoAudio.playLevelUp();
        pushToast(
          `🌟 LEVEL UP! LEVEL ${leveledUpTo}`,
          `+$${(leveledUpTo * 2500).toLocaleString()} Level Bonus! Check the Golden Elevator for Floor Promotion!`,
          'pink'
        );
      }
      return true;
    },
    [pushToast]
  );

  // Record win / loss result (applies current floor payout multiplier on wins!)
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

      setState((prev) => {
        const tier = getCardTier(prev.lifetimeCompPoints);
        const netLoss = Math.max(0, wagered - scaledPayout);
        const cashbackEarned = Math.floor(netLoss * tier.cashbackRate);
        const won = scaledPayout > 0;
        const winStreak = won ? prev.stats.winStreak + 1 : 0;
        const bestWinStreak = Math.max(prev.stats.bestWinStreak, winStreak);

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
    },
    []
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
    pushToast('💳 Cashback Claimed!', `+$${amt.toLocaleString()} credited from your Nana Card!`, 'green');
  }, [pushToast]);

  const claimDailyReload = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const s = stateRef.current;
    const tier = getCardTier(s.lifetimeCompPoints);
    if (s.lastDailyClaimDate === today && s.credits >= 500) {
      pushToast(
        'Daily Reload Claimed',
        'Come back tomorrow — or drop below $500 for an emergency Nana Bailout!',
        'cyan'
      );
      return;
    }
    const amount =
      s.lastDailyClaimDate === today
        ? Math.max(2500, Math.floor(tier.dailyReload * 0.4))
        : tier.dailyReload;
    casinoAudio.playWin('big');
    setState((prev) => ({
      ...prev,
      credits: prev.credits + amount,
      lastDailyClaimDate: today,
      freeReloadsUsed: prev.freeReloadsUsed + 1,
    }));
    pushToast(
      s.lastDailyClaimDate === today ? '🎁 Nana Emergency Bailout!' : '🎁 Daily Comp Reload!',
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
    pushToast('🔄 Fresh Bankroll Started', 'Welcome back to Floor 1 of Nana Mania with $25,000!', 'cyan');
  }, [pushToast]);

  const claimableTileCount = UNLOCK_TILES.filter(
    (t) => !state.claimedBoardTiles.includes(t.id) && t.check(state)
  ).length;

  const isNextFloorReady = canPromoteNextFloor(state);

  return {
    state,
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
