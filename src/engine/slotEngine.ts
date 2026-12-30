import type { JackpotPool, JackpotTier, SlotMachineDef, SlotSymbolDef } from '../types/casino';

export interface WinningLineResult {
  lineIndex: number; // 1-based line number
  path: number[]; // row index per reel
  symbol: SlotSymbolDef;
  count: number;
  payout: number;
}

export interface SlotSpinOutcome {
  grid: SlotSymbolDef[][]; // [reel][row]
  winningLines: WinningLineResult[];
  scatterCount: number;
  scatterPayout: number;
  totalLinePayout: number;
  jackpotHit: { tier: JackpotTier; amount: number } | null;
  totalPayout: number;
  triggerBonusBoard: boolean;
  bonusChargeAdded: number;
}

// Deterministically generate up to 100 distinct payline paths for a given (reels, rows) grid
const PAYLINE_CACHE = new Map<string, number[][]>();

export function getPaylines(reels: number, rows: number, count: number): number[][] {
  const key = `${reels}x${rows}`;
  let all = PAYLINE_CACHE.get(key);
  if (!all) {
    all = [];
    const seen = new Set<string>();
    const pushPath = (p: number[]) => {
      const k = p.join(',');
      if (!seen.has(k) && p.length === reels && p.every((r) => r >= 0 && r < rows)) {
        seen.add(k);
        all!.push(p);
      }
    };

    if (reels === 3 && rows === 3) {
      // Classic 1-line center first, then horizontals & diagonals
      pushPath([1, 1, 1]);
      pushPath([0, 0, 0]);
      pushPath([2, 2, 2]);
      pushPath([0, 1, 2]);
      pushPath([2, 1, 0]);
    } else if (reels === 5 && rows === 3) {
      // Classic 25-line casino standard set first
      const presets: number[][] = [
        [1, 1, 1, 1, 1],
        [0, 0, 0, 0, 0],
        [2, 2, 2, 2, 2],
        [0, 1, 2, 1, 0],
        [2, 1, 0, 1, 2],
        [0, 0, 1, 0, 0],
        [2, 2, 1, 2, 2],
        [1, 0, 0, 0, 1],
        [1, 2, 2, 2, 1],
        [0, 1, 1, 1, 0],
        [2, 1, 1, 1, 2],
        [1, 0, 1, 0, 1],
        [1, 2, 1, 2, 1],
        [0, 1, 0, 1, 0],
        [2, 1, 2, 1, 2],
        [1, 1, 0, 1, 1],
        [1, 1, 2, 1, 1],
        [0, 2, 0, 2, 0],
        [2, 0, 2, 0, 2],
        [0, 2, 2, 2, 0],
        [2, 0, 0, 0, 2],
        [0, 0, 2, 0, 0],
        [2, 2, 0, 2, 2],
        [1, 0, 2, 0, 1],
        [1, 2, 0, 2, 1],
      ];
      presets.forEach(pushPath);
    } else if (reels === 5 && rows === 4) {
      // Core straight lines + V/W/wave patterns first
      const presets: number[][] = [
        [1, 1, 1, 1, 1],
        [2, 2, 2, 2, 2],
        [0, 0, 0, 0, 0],
        [3, 3, 3, 3, 3],
        [0, 1, 2, 1, 0],
        [3, 2, 1, 2, 3],
        [0, 1, 2, 3, 2],
        [3, 2, 1, 0, 1],
        [1, 0, 1, 2, 1],
        [2, 3, 2, 1, 2],
        [0, 0, 1, 2, 3],
        [3, 3, 2, 1, 0],
        [1, 2, 3, 2, 1],
        [2, 1, 0, 1, 2],
        [0, 2, 0, 2, 0],
        [3, 1, 3, 1, 3],
        [1, 3, 1, 3, 1],
        [2, 0, 2, 0, 2],
        [0, 1, 1, 1, 0],
        [3, 2, 2, 2, 3],
      ];
      presets.forEach(pushPath);
    }

    // Fill up to 100+ distinct valid smooth/stepped paylines deterministically
    for (let r0 = 0; r0 < rows; r0++) {
      for (let r1 = 0; r1 < rows; r1++) {
        if (Math.abs(r1 - r0) > 2) continue;
        for (let r2 = 0; r2 < rows; r2++) {
          if (Math.abs(r2 - r1) > 2) continue;
          for (let r3 = 0; r3 < rows; r3++) {
            if (Math.abs(r3 - r2) > 2) continue;
            for (let r4 = 0; r4 < rows; r4++) {
              if (Math.abs(r4 - r3) > 2) continue;
              if (all.length >= 120) break;
              if (reels === 5) pushPath([r0, r1, r2, r3, r4]);
            }
          }
        }
      }
    }
    PAYLINE_CACHE.set(key, all);
  }
  return all.slice(0, Math.min(count, all.length));
}

function pickWeightedSymbol(
  symbols: SlotSymbolDef[],
  volatility: SlotMachineDef['volatility'],
  hasLuckyCharm: boolean
): SlotSymbolDef {
  // Realistic Vegas reel strip weighting (rarer premiums, authentic dry spells!)
  let total = 0;
  const weights = symbols.map((s, idx) => {
    let w = s.weight;
    // Lower-tier filler symbols dominate realistic Vegas reel strips
    if (!s.isJackpot && !s.isWild && !s.isScatter && idx >= symbols.length - 3) {
      w *= volatility === 'LOW' ? 1.45 : volatility === 'EXTREME' ? 2.1 : 1.75;
    }
    if (s.isWild) w *= hasLuckyCharm ? 0.72 : 0.52;
    if (s.isScatter) w *= hasLuckyCharm ? 0.78 : 0.58;
    if (s.isJackpot) w *= hasLuckyCharm ? 0.65 : 0.45;
    total += w;
    return w;
  });

  let roll = Math.random() * total;
  for (let i = 0; i < symbols.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return symbols[i];
  }
  return symbols[symbols.length - 1];
}

export function spinSlotMachine(
  machine: SlotMachineDef,
  activeLines: number,
  betPerLine: number,
  jackpots: JackpotPool,
  currentBonusCharge: number,
  ownedPerks: string[],
  isHotMachine = false
): SlotSpinOutcome {
  const hasLuckyCharm = ownedPerks.includes('lucky_clover') || isHotMachine;
  const hasJackpotMagnet = ownedPerks.includes('jackpot_magnet') || isHotMachine;
  const totalBet = activeLines * betPerLine;

  // Realistic Vegas house edge: ~48-60% of spins are clean non-winning spins depending on volatility
  const deadSpinBias =
    machine.volatility === 'LOW'
      ? 0.25
      : machine.volatility === 'MEDIUM'
      ? 0.36
      : machine.volatility === 'HIGH'
      ? 0.45
      : 0.54;
  const forceColdReel = Math.random() < (isHotMachine ? deadSpinBias * 0.75 : deadSpinBias);

  // Build reel grid [reel][row]
  const grid: SlotSymbolDef[][] = [];
  for (let c = 0; c < machine.reels; c++) {
    const col: SlotSymbolDef[] = [];
    for (let r = 0; r < machine.rows; r++) {
      let sym = pickWeightedSymbol(machine.symbols, machine.volatility, hasLuckyCharm);
      // On a cold reel break, ensure reel 2 breaks left-to-right runs realistically
      if (forceColdReel && c === 1 && grid[0]) {
        const prevIds = new Set(grid[0].map((s) => s.id));
        const nonMatching = machine.symbols.filter(
          (s) => !prevIds.has(s.id) && !s.isWild && !s.isScatter && !s.isJackpot
        );
        if (nonMatching.length > 0) {
          sym = nonMatching[Math.floor(Math.random() * nonMatching.length)];
        }
      }
      col.push(sym);
    }
    grid.push(col);
  }

  // Evaluate active paylines
  const paylines = getPaylines(machine.reels, machine.rows, activeLines);
  const winningLines: WinningLineResult[] = [];
  let totalLinePayout = 0;

  paylines.forEach((path, idx) => {
    const lineSymbols = path.map((rowIdx, reelIdx) => grid[reelIdx][rowIdx]);
    const firstNonWild = lineSymbols.find((s) => !s.isWild && !s.isScatter);
    const target = firstNonWild ?? lineSymbols[0];
    if (target.isScatter) return;

    let matchCount = 0;
    for (let i = 0; i < lineSymbols.length; i++) {
      const sym = lineSymbols[i];
      if (sym.id === target.id || sym.isWild) {
        matchCount++;
      } else {
        break;
      }
    }

    if (matchCount >= 3) {
      const mult =
        matchCount === 5
          ? target.payouts[5] ?? target.payouts[4] ?? target.payouts[3]
          : matchCount === 4
          ? target.payouts[4] ?? target.payouts[3]
          : target.payouts[3];
      if (mult && mult > 0) {
        // Scale per-line multiplier sensibly on high-line machines so 100-line payouts stay realistic
        const lineScale = activeLines >= 50 ? 0.55 : activeLines >= 25 ? 0.72 : 1.0;
        const lineWin = Math.max(1, Math.floor(mult * betPerLine * lineScale));
        totalLinePayout += lineWin;
        winningLines.push({
          lineIndex: idx + 1,
          path,
          symbol: target,
          count: matchCount,
          payout: lineWin,
        });
      }
    }
  });

  // Evaluate Bonus Scatters anywhere on the reels
  let scatterCount = 0;
  let jackpotSymCount = 0;
  let scatterDef: SlotSymbolDef | null = null;
  for (let c = 0; c < machine.reels; c++) {
    for (let r = 0; r < machine.rows; r++) {
      const sym = grid[c][r];
      if (sym.isScatter) {
        scatterCount++;
        scatterDef = sym;
      }
      if (sym.isJackpot) {
        jackpotSymCount++;
      }
    }
  }

  let scatterPayout = 0;
  if (scatterCount >= 3 && scatterDef) {
    const mult = scatterCount >= 5 ? 8 : scatterCount === 4 ? 3 : 1.5;
    scatterPayout = Math.floor(totalBet * mult);
  }

  // Bonus charge builds gradually (~16–22 spins to charge if scatters don't hit naturally)
  const bonusChargeAdded = Math.floor(
    (3 + scatterCount * 6 + (winningLines.length > 0 ? 2 : 1)) * (hasLuckyCharm ? 1.25 : 1)
  );
  const triggerBonusBoard = scatterCount >= 3 || currentBonusCharge + bonusChargeAdded >= 100;

  // Realistic Vegas Progressive & Mystery Jackpot Checks (rarer, truly earned!)
  let jackpotHit: { tier: JackpotTier; amount: number } | null = null;
  const magnetMult = hasJackpotMagnet ? 1.35 : 1.0;
  const betWeight = Math.min(2.4, Math.max(0.4, Math.log10(Math.max(10, totalBet)) * 0.55));

  const hit5JackpotLine = winningLines.some(
    (w) => w.symbol.isJackpot && w.count >= (machine.reels === 3 ? 3 : 5)
  );
  const hit4JackpotLine = winningLines.some((w) => w.symbol.isJackpot && w.count === 4);

  if (hit5JackpotLine) {
    const tier: JackpotTier = Math.random() < 0.2 ? 'superNana' : 'grand';
    jackpotHit = { tier, amount: jackpots[tier] };
  } else if (hit4JackpotLine || jackpotSymCount >= 5) {
    const tier: JackpotTier = Math.random() < 0.25 ? 'mega' : 'major';
    jackpotHit = { tier, amount: jackpots[tier] };
  } else {
    const roll = Math.random();
    if (roll < 0.00012 * betWeight * magnetMult) {
      jackpotHit = { tier: 'superNana', amount: jackpots.superNana };
    } else if (roll < 0.00045 * betWeight * magnetMult) {
      jackpotHit = { tier: 'grand', amount: jackpots.grand };
    } else if (roll < 0.0014 * betWeight * magnetMult) {
      jackpotHit = { tier: 'mega', amount: jackpots.mega };
    } else if (roll < 0.004 * betWeight * magnetMult) {
      jackpotHit = { tier: 'major', amount: jackpots.major };
    } else if (roll < 0.01 * betWeight * magnetMult) {
      jackpotHit = { tier: 'minor', amount: jackpots.minor };
    } else if (roll < 0.022 * betWeight * magnetMult) {
      jackpotHit = { tier: 'mini', amount: jackpots.mini };
    }
  }

  const totalPayout = totalLinePayout + scatterPayout + (jackpotHit ? jackpotHit.amount : 0);

  return {
    grid,
    winningLines,
    scatterCount,
    scatterPayout,
    totalLinePayout,
    jackpotHit,
    totalPayout,
    triggerBonusBoard,
    bonusChargeAdded,
  };
}
