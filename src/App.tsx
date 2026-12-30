import React, { useCallback, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  Compass,
  CreditCard,
  Flame,
  Grid,
  Settings,
  Sparkles,
  User,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { casinoAudio } from './audio/casinoAudio';
import { BuffetModal } from './components/BuffetModal';
import { CasinoCardModal } from './components/CasinoCardModal';
import { CharacterBuilderModal } from './components/CharacterBuilderModal';
import { DrawingEventModal, DrawingsAndSettingsModal } from './components/DrawingEventModal';
import { ElevatorModal } from './components/ElevatorModal';
import { GrandCelebrationOverlay, RandomLobbyBonusModal } from './components/GrandCelebrationOverlay';
import { LobbyNpcModal } from './components/LobbyNpcModal';
import { SideBonusGamesModal } from './components/SideBonusGamesModal';
import { SlotMachineModal } from './components/SlotMachineModal';
import { TableGameModal } from './components/TableGameModal';
import { UnlockBoardsModal } from './components/UnlockBoardsModal';
import { WaitMachineModal } from './components/WaitMachineModal';
import {
  LOBBY_NPCS,
  SLOT_MACHINES,
  TABLE_GAMES,
  formatClock,
  formatMoney,
  getCardTier,
  getFloorDef,
  xpForNextLevel,
} from './data/casinoData';
import { useCasinoState } from './state/useCasinoState';
import { CasinoFloor3D, type FloorInteractTarget } from './three/CasinoFloor3D';
import type { ActiveInteraction } from './types/casino';

export function App() {
  const [interaction, setInteraction] = useState<ActiveInteraction>({ kind: 'none' });
  const isInActiveGame =
    interaction.kind === 'slot' ||
    interaction.kind === 'table' ||
    interaction.kind === 'side_bonus';
  const activeSlotId = interaction.kind === 'slot' ? interaction.machineId : null;

  const {
    state,
    occupiedSlots,
    nudgeOccupiedSlot,
    buyBuffetItem,
    toasts,
    activeDrawing,
    setActiveDrawing,
    activeRandomBonus,
    claimRandomBonus,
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
  } = useCasinoState(isInActiveGame, activeSlotId);

  const [nearby, setNearby] = useState<FloorInteractTarget | null>(null);
  const [walkToId, setWalkToId] = useState<string | null>(null);
  const [showFloorDir, setShowFloorDir] = useState(false);
  const [celebrateBurst, setCelebrateBurst] = useState(0);

  const hasVipPass =
    state.ownedPerks.includes('high_roller_pass') || state.lifetimeCompPoints >= 10000;
  const tier = getCardTier(state.lifetimeCompPoints);
  const floorDef = getFloorDef(state.currentFloor);
  const nextXp = xpForNextLevel(state.level);
  const xpPct = Math.min(100, Math.round((state.xp / nextXp) * 100));

  const triggerCelebrate = useCallback(() => {
    setCelebrateBurst((n) => n + 1);
  }, []);

  const openTargetIfUnlocked = useCallback(
    (target: FloorInteractTarget) => {
      casinoAudio.unlock();
      if (target.kind === 'elevator') {
        casinoAudio.playElevatorChime();
        setWalkToId(null);
        setInteraction({ kind: 'elevator' });
        return;
      }
      if (target.kind === 'buffet') {
        casinoAudio.playClick();
        setWalkToId(null);
        setInteraction({ kind: 'buffet' });
        return;
      }
      if (target.kind === 'side_bonus') {
        casinoAudio.playChip();
        setWalkToId(null);
        setInteraction({ kind: 'side_bonus' });
        return;
      }
      if (target.kind === 'npc') {
        casinoAudio.playClick();
        setWalkToId(null);
        setInteraction({ kind: 'npc', npcId: target.id });
        return;
      }

      const lockedByLevel = state.level < target.unlockLevel && !(target.vipOnly && hasVipPass);
      const lockedByVip = Boolean(target.vipOnly) && state.level < target.unlockLevel && !hasVipPass;

      if (lockedByLevel || lockedByVip) {
        casinoAudio.playClick();
        pushToast(
          `🔒 ${target.name} Locked`,
          `Reach Level ${target.unlockLevel} or get the VIP Velvet Rope Pass on your Members Card!`,
          'pink'
        );
        setWalkToId(null);
        return;
      }

      // Real casino queue! If another 3D gambler is sitting at this slot machine, watch & wait!
      if (target.kind === 'slot' && occupiedSlots[target.id]) {
        casinoAudio.playClick();
        setWalkToId(null);
        setInteraction({ kind: 'wait_slot', machineId: target.id });
        return;
      }

      casinoAudio.playChip();
      setWalkToId(null);
      if (target.kind === 'slot') {
        setInteraction({ kind: 'slot', machineId: target.id });
      } else {
        setInteraction({ kind: 'table', tableId: target.id });
      }
    },
    [state.level, hasVipPass, occupiedSlots, pushToast]
  );

  const seatedTargetId =
    interaction.kind === 'slot'
      ? interaction.machineId
      : interaction.kind === 'table'
      ? interaction.tableId
      : null;

  const activeSlot = useMemo(
    () =>
      interaction.kind === 'slot'
        ? SLOT_MACHINES.find((m) => m.id === interaction.machineId) ?? null
        : null,
    [interaction]
  );

  const waitingSlot = useMemo(
    () =>
      interaction.kind === 'wait_slot'
        ? SLOT_MACHINES.find((m) => m.id === interaction.machineId) ?? null
        : null,
    [interaction]
  );

  const activeTable = useMemo(
    () =>
      interaction.kind === 'table'
        ? TABLE_GAMES.find((t) => t.id === interaction.tableId) ?? null
        : null,
    [interaction]
  );

  const activeNpc = useMemo(
    () =>
      interaction.kind === 'npc'
        ? LOBBY_NPCS.find((n) => n.id === interaction.npcId) ?? null
        : null,
    [interaction]
  );

  const requestWalkTo = (id: string) => {
    casinoAudio.unlock();
    casinoAudio.playClick();
    setShowFloorDir(false);
    setWalkToId(id);
  };

  return (
    <div className="casino-app" onPointerDown={() => casinoAudio.unlock()}>
      {/* Fullscreen Walkable Crowded 20-Floor 3D Casino Lobby */}
      <CasinoFloor3D
        character={state.character}
        currentFloorDef={floorDef}
        occupiedSlots={occupiedSlots}
        playerEnergy={state.energy}
        hotGameId={state.hotGameId}
        playerLevel={state.level}
        hasVipPass={hasVipPass}
        floorSpinCam={state.settings.floorSpinCam}
        celebrateBurst={celebrateBurst}
        seatedTargetId={seatedTargetId}
        walkToTargetId={walkToId}
        onWalkComplete={openTargetIfUnlocked}
        onSelectTarget={openTargetIfUnlocked}
        onNearbyChange={setNearby}
      />

      {/* Top Retro Neon Casino HUD */}
      <header className="hud-top">
        <div className="hud-brand-pill">
          <div className="brand-crest">👑</div>
          <div>
            <div className="brand-name">NANA MANIA</div>
            <div className="brand-sub">
              {state.character.name} • LVL {state.level} ({xpPct}%) • {tier.name}
            </div>
          </div>
        </div>

        <div className="hud-bankroll-cluster">
          <button
            type="button"
            className={`hud-stat-btn ${isNextFloorReady ? 'promo-pulse' : 'cyan'}`}
            onClick={() => {
              casinoAudio.playElevatorChime();
              setInteraction({ kind: 'elevator' });
            }}
          >
            <small>🛗 FLOOR ({floorDef.payoutMultiplier}x)</small>
            <strong>
              F{state.currentFloor}/20 {isNextFloorReady ? '⬆️' : ''}
            </strong>
          </button>

          <button
            type="button"
            className={`hud-stat-btn ${state.energy <= 20 ? 'pink promo-pulse' : 'green-btn'}`}
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'buffet' });
            }}
          >
            <small>⚡ ENERGY • 🍽️ BUFFET</small>
            <strong className={state.energy <= 20 ? 'pink-txt' : 'green-txt'}>
              {state.energy}%{state.lossStreak >= 3 ? ' 🥶' : ''}
            </strong>
          </button>

          <button
            type="button"
            className="hud-stat-btn gold"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'card' });
            }}
          >
            <small>CREDITS</small>
            <strong>{formatMoney(state.credits)}</strong>
          </button>

          <button
            type="button"
            className="hud-stat-btn pink"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'drawings' });
            }}
          >
            <small>SUPER NANA JP</small>
            <strong>{formatMoney(state.jackpots.superNana)}</strong>
          </button>

          <button
            type="button"
            className="hud-stat-btn cyan"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'drawings' });
            }}
          >
            <small>🔔 3AM • 🎟️ {state.drawingTickets}</small>
            <strong>{formatClock(state.casinoClockMinutes)}</strong>
          </button>
        </div>

        <div className="hud-top-utils">
          <button
            type="button"
            className="hud-icon-btn"
            aria-label="Toggle sound"
            onClick={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
          >
            {state.settings.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button
            type="button"
            className="hud-icon-btn"
            aria-label="Open settings and 3:00 AM drawings"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'drawings' });
            }}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Proximity Action Prompt */}
      {interaction.kind === 'none' && nearby && (
        <div className="proximity-prompt">
          <button
            type="button"
            className="sit-play-cta"
            onClick={() => openTargetIfUnlocked(nearby)}
          >
            <Sparkles size={18} />
            <div>
              <strong>
                {nearby.kind === 'npc'
                  ? `💬 TALK TO ${nearby.name}`
                  : nearby.kind === 'elevator'
                  ? '🛗 STEP INTO GOLDEN ELEVATOR (20 FLOORS)'
                  : nearby.kind === 'buffet'
                  ? "🍽️ ENTER NANA'S 1988 BUFFET & BAR"
                  : nearby.kind === 'side_bonus'
                  ? '🎡 PLAY HIGH-RISK 3D SIDE BONUS GAMES'
                  : nearby.kind === 'slot' && occupiedSlots[nearby.id]
                  ? `⏳ OCCUPIED — WATCH & WAIT: ${nearby.name}`
                  : `SIT & PLAY: ${nearby.name}`}
              </strong>
              <small>{nearby.subtitle}</small>
            </div>
          </button>
        </div>
      )}

      {/* Walk Hint */}
      {interaction.kind === 'none' && !nearby && !showFloorDir && (
        <div className="walk-hint-pill">
          🕹️ Weave through the crowded 3D floor! Check ⏳ occupied slots, 🍽️ Buffet, 🎡 Side Games &amp; 🛗 Elevator!
        </div>
      )}

      {/* Collapsible Floor Directory */}
      {showFloorDir && interaction.kind === 'none' && (
        <aside className="floor-directory-drawer" aria-label="Casino Floor Directory">
          <div className="dir-section">
            <h3>🎰 SLOT MACHINES (1 LINE → 100 LINES • LIVE OCCUPANCY)</h3>
            <div className="dir-grid">
              {SLOT_MACHINES.map((m) => {
                const locked = state.level < m.unlockLevel && !(m.vipOnly && hasVipPass);
                const isHot = state.hotGameId === m.id && state.hotGameSpinsLeft > 0;
                const occ = occupiedSlots[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`dir-item ${locked ? 'locked' : ''}`}
                    style={{ borderColor: occ ? '#ff9e2c' : isHot ? '#ffd700' : m.neonPrimary }}
                    onClick={() => requestWalkTo(m.id)}
                  >
                    <strong>
                      {occ ? '⏳ ' : isHot ? '🔥 ' : locked ? '🔒 ' : ''}
                      {m.name}
                    </strong>
                    <small>
                      {occ
                        ? `Occupied by ${occ.npcName} (${occ.spinsRemaining} spins)`
                        : `${m.maxLines} Line${m.maxLines > 1 ? 's' : ''} • ${m.volatility}`}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dir-section">
            <h3>🃏 3D CLASSIC TABLES (3D DICE, 3D ROULETTE, 3D CARDS • NO SPORTS BETTING)</h3>
            <div className="dir-grid">
              {TABLE_GAMES.map((t) => {
                const locked = state.level < t.unlockLevel && !hasVipPass;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`dir-item ${locked ? 'locked' : ''}`}
                    style={{ borderColor: t.accentColor }}
                    onClick={() => requestWalkTo(t.id)}
                  >
                    <strong>
                      {locked ? '🔒 ' : ''}
                      {t.name}
                    </strong>
                    <small>{t.era} • Min ${t.minBet}</small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dir-section">
            <h3>🍽️ BUFFET, 🎡 SIDE GAMES, 🛗 ELEVATOR &amp; 💬 STRANGERS</h3>
            <div className="dir-grid">
              <button
                type="button"
                className="dir-item"
                style={{ borderColor: '#38ff8c' }}
                onClick={() => requestWalkTo('nana_buffet')}
              >
                <strong>🍽️ Nana&apos;s 1988 Buffet &amp; Bar</strong>
                <small>Restore ⚡ Energy ({state.energy}%) &amp; Clear Tilt</small>
              </button>
              <button
                type="button"
                className="dir-item"
                style={{ borderColor: '#ff2e93' }}
                onClick={() => requestWalkTo('side_bonus_kiosk')}
              >
                <strong>🎡 High-Risk Side Bonus Games</strong>
                <small>3D Bonus Roulette &amp; 5-Tier Vault (Win Big or $0!)</small>
              </button>
              <button
                type="button"
                className="dir-item"
                style={{ borderColor: '#ffd700' }}
                onClick={() => requestWalkTo('golden_elevator')}
              >
                <strong>🛗 Golden Tower Elevator</strong>
                <small>Step Inside • Floor {state.currentFloor}/20</small>
              </button>
              {LOBBY_NPCS.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className="dir-item"
                  style={{ borderColor: n.accentColor }}
                  onClick={() => requestWalkTo(n.id)}
                >
                  <strong>
                    {n.avatarEmoji} {n.name}
                  </strong>
                  <small>{n.role}</small>
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Retro Navigation Dock */}
      {interaction.kind === 'none' && (
        <nav className="hud-bottom-dock" aria-label="Casino navigation">
          <button
            type="button"
            className={`dock-btn ${showFloorDir ? 'active' : ''}`}
            onClick={() => {
              casinoAudio.playClick();
              setShowFloorDir((v) => !v);
            }}
          >
            <Compass size={17} />
            <span>Floor Map</span>
          </button>

          <button
            type="button"
            className={`dock-btn ${isNextFloorReady ? 'gold' : ''}`}
            onClick={() => {
              casinoAudio.playElevatorChime();
              setInteraction({ kind: 'elevator' });
            }}
          >
            <Building2 size={17} />
            <span>Floor {state.currentFloor}</span>
            {isNextFloorReady && <span className="notif-dot">UP</span>}
          </button>

          <button
            type="button"
            className={`dock-btn ${state.energy <= 20 ? 'pink' : ''}`}
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'buffet' });
            }}
          >
            <UtensilsCrossed size={17} />
            <span>Buffet</span>
          </button>

          <button
            type="button"
            className="dock-btn pink"
            onClick={() => {
              casinoAudio.playChip();
              setInteraction({ kind: 'side_bonus' });
            }}
          >
            <Flame size={17} />
            <span>Side Games</span>
          </button>

          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'character' });
            }}
          >
            <User size={17} />
            <span>3D Avatar</span>
          </button>

          <button
            type="button"
            className="dock-btn gold"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'card' });
            }}
          >
            <CreditCard size={17} />
            <span>Card</span>
          </button>

          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'boards' });
            }}
          >
            <Grid size={17} />
            <span>Boards</span>
            {claimableTileCount > 0 && <span className="notif-dot">{claimableTileCount}</span>}
          </button>

          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'drawings' });
            }}
          >
            <Bell size={17} />
            <span>3AM</span>
          </button>
        </nav>
      )}

      {/* Active Slot Machine Cabinet */}
      {activeSlot && (
        <SlotMachineModal
          machine={activeSlot}
          state={state}
          onPlaceWager={placeWager}
          onRecordPayout={recordPayout}
          onCelebrate={triggerCelebrate}
          onGrandCelebration={launchCelebration}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Watch & Wait Behind Occupied Slot Machine */}
      {waitingSlot && (
        <WaitMachineModal
          machine={waitingSlot}
          occupant={occupiedSlots[waitingSlot.id] ?? null}
          onNudge={() => nudgeOccupiedSlot(waitingSlot.id)}
          onSitNow={() => setInteraction({ kind: 'slot', machineId: waitingSlot.id })}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Active 3D Classic Casino Table */}
      {activeTable && (
        <TableGameModal
          table={activeTable}
          state={state}
          onPlaceWager={placeWager}
          onRecordPayout={recordPayout}
          onPitBossOutsmart={recordPitBossOutsmart}
          onCelebrate={triggerCelebrate}
          onGrandCelebration={launchCelebration}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Nana's 1988 Vegas Buffet & Bar */}
      {interaction.kind === 'buffet' && (
        <BuffetModal
          state={state}
          onBuyItem={buyBuffetItem}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* High-Risk 3D Side Bonus Games (Bonus Roulette & 5-Tier Vault) */}
      {interaction.kind === 'side_bonus' && (
        <SideBonusGamesModal
          state={state}
          onPlaceWager={placeWager}
          onRecordPayout={recordPayout}
          onGrandCelebration={launchCelebration}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Interactive Walk-In Brass 20-Floor Elevator Cab */}
      {interaction.kind === 'elevator' && (
        <ElevatorModal
          state={state}
          isNextFloorReady={isNextFloorReady}
          onPromoteNext={promoteToNextFloor}
          onTravelToFloor={travelToFloor}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Lobby Stranger Conversation & Hot Tip Modal */}
      {activeNpc && (
        <LobbyNpcModal
          npc={activeNpc}
          state={state}
          onClaimReward={claimNpcInteraction}
          onWalkToMachine={requestWalkTo}
          onGrandCelebration={launchCelebration}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* 3D Character Studio Modeler */}
      {interaction.kind === 'character' && (
        <CharacterBuilderModal
          character={state.character}
          ownedPerks={state.ownedPerks}
          lifetimeComps={state.lifetimeCompPoints}
          onSave={updateCharacter}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Virtual Nana Mania Members Card & Perks */}
      {interaction.kind === 'card' && (
        <CasinoCardModal
          state={state}
          onClaimCashback={claimCashback}
          onClaimDaily={claimDailyReload}
          onBuyPerk={buyPerk}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Levels, Tiers & 4 Unlock Boards */}
      {interaction.kind === 'boards' && (
        <UnlockBoardsModal
          state={state}
          onClaimTile={claimBoardTile}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* 3:00 AM Drawings Center & Offline Save / Settings */}
      {interaction.kind === 'drawings' && (
        <DrawingsAndSettingsModal
          state={state}
          onTriggerDrawing={(type) => triggerDrawing(type, true)}
          onUpdateSettings={updateSettings}
          onExportSave={exportSaveJson}
          onImportSave={importSaveJson}
          onReset={resetProgress}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Live 3:00 AM / Hot-Seat Floor Drawing Bell Modal */}
      {activeDrawing && (
        <DrawingEventModal
          drawing={activeDrawing}
          onResolve={(d) => {
            resolveDrawing(d);
            if (d.isPlayerWinner) {
              triggerCelebrate();
              launchCelebration({
                kind: 'drawing_win',
                badge: `🔔 ${d.clockLabel} FLOOR DRAWING WINNER!`,
                title: `${d.winnerName.toUpperCase()} CALLED OVER THE PA!`,
                subtitle: 'The whole Nana Mania tower is ringing the bells for you!',
                amount: d.prizePool,
                bonusComps: d.bonusComps,
              });
            }
          }}
          onDismiss={() => setActiveDrawing(null)}
        />
      )}

      {/* Random Out-of-Nowhere Lobby Bonus (Strictly NEVER mid-game!) */}
      {activeRandomBonus && !isInActiveGame && (
        <RandomLobbyBonusModal
          bonus={activeRandomBonus}
          onClaim={(b) => {
            triggerCelebrate();
            claimRandomBonus(b);
          }}
        />
      )}

      {/* BIG ELABORATE FULLSCREEN CELEBRATION */}
      {celebration && (
        <GrandCelebrationOverlay
          payload={celebration}
          onClose={() => setCelebration(null)}
        />
      )}

      {/* Stackable Retro Vegas Toast Feed */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-card accent-${t.accent}`}>
            <strong>{t.title}</strong>
            <span>{t.detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
