import React, { useCallback, useMemo, useState } from 'react';
import {
  Bell,
  Compass,
  CreditCard,
  Grid,
  Settings,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { casinoAudio } from './audio/casinoAudio';
import { CasinoCardModal } from './components/CasinoCardModal';
import { CharacterBuilderModal } from './components/CharacterBuilderModal';
import { DrawingEventModal, DrawingsAndSettingsModal } from './components/DrawingEventModal';
import { SlotMachineModal } from './components/SlotMachineModal';
import { TableGameModal } from './components/TableGameModal';
import { UnlockBoardsModal } from './components/UnlockBoardsModal';
import {
  SLOT_MACHINES,
  TABLE_GAMES,
  formatClock,
  formatMoney,
  getCardTier,
  xpForNextLevel,
} from './data/casinoData';
import { useCasinoState } from './state/useCasinoState';
import { CasinoFloor3D, type FloorInteractTarget } from './three/CasinoFloor3D';
import type { ActiveInteraction } from './types/casino';

export function App() {
  const {
    state,
    toasts,
    activeDrawing,
    setActiveDrawing,
    triggerDrawing,
    resolveDrawing,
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
  } = useCasinoState();

  const [interaction, setInteraction] = useState<ActiveInteraction>({ kind: 'none' });
  const [nearby, setNearby] = useState<FloorInteractTarget | null>(null);
  const [walkToId, setWalkToId] = useState<string | null>(null);
  const [showFloorDir, setShowFloorDir] = useState(false);
  const [celebrateBurst, setCelebrateBurst] = useState(0);

  const hasVipPass =
    state.ownedPerks.includes('high_roller_pass') || state.lifetimeCompPoints >= 10000;
  const tier = getCardTier(state.lifetimeCompPoints);
  const nextXp = xpForNextLevel(state.level);
  const xpPct = Math.min(100, Math.round((state.xp / nextXp) * 100));

  const triggerCelebrate = useCallback(() => {
    setCelebrateBurst((n) => n + 1);
  }, []);

  const openTargetIfUnlocked = useCallback(
    (target: FloorInteractTarget) => {
      casinoAudio.unlock();
      const lockedByLevel = state.level < target.unlockLevel && !(target.vipOnly && hasVipPass);
      const lockedByVip = Boolean(target.vipOnly) && state.level < target.unlockLevel && !hasVipPass;

      if (lockedByLevel || lockedByVip) {
        casinoAudio.playClick();
        pushToast(
          `🔒 ${target.name} Locked`,
          `Reach Level ${target.unlockLevel} or get the VIP Velvet Rope Pass on your Nana Card!`,
          'pink'
        );
        setWalkToId(null);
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
    [state.level, hasVipPass, pushToast]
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

  const activeTable = useMemo(
    () =>
      interaction.kind === 'table'
        ? TABLE_GAMES.find((t) => t.id === interaction.tableId) ?? null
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
    <div
      className="casino-app"
      onPointerDown={() => casinoAudio.unlock()}
    >
      {/* Fullscreen Walkable 1980s/90s 3D Casino Floor */}
      <CasinoFloor3D
        character={state.character}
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
              {state.character.name} • LVL {state.level} ({xpPct}%)
            </div>
          </div>
        </div>

        <div className="hud-bankroll-cluster">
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
            <small>🔔 3AM CLOCK • 🎟️ {state.drawingTickets}</small>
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

      {/* Proximity "SIT & PLAY" Floating Action Prompt */}
      {interaction.kind === 'none' && nearby && (
        <div className="proximity-prompt">
          <button
            type="button"
            className="sit-play-cta"
            onClick={() => openTargetIfUnlocked(nearby)}
          >
            <Sparkles size={18} />
            <div>
              <strong>SIT &amp; PLAY: {nearby.name}</strong>
              <small>{nearby.subtitle}</small>
            </div>
          </button>
        </div>
      )}

      {/* Subtle Walk Hint (when not seated & not near machine) */}
      {interaction.kind === 'none' && !nearby && !showFloorDir && (
        <div className="walk-hint-pill">
          🕹️ Use joystick, WASD, or tap any 3D slot / table to walk over &amp; sit down!
        </div>
      )}

      {/* Collapsible Floor Directory (Walk directly to any Slot or Classic Table!) */}
      {showFloorDir && interaction.kind === 'none' && (
        <aside className="floor-directory-drawer" aria-label="Casino Floor Directory">
          <div className="dir-section">
            <h3>🎰 SLOT MACHINES (1 LINE → 100 LINES)</h3>
            <div className="dir-grid">
              {SLOT_MACHINES.map((m) => {
                const locked = state.level < m.unlockLevel && !(m.vipOnly && hasVipPass);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`dir-item ${locked ? 'locked' : ''}`}
                    style={{ borderColor: m.neonPrimary }}
                    onClick={() => requestWalkTo(m.id)}
                  >
                    <strong>
                      {locked ? '🔒 ' : ''}
                      {m.name}
                    </strong>
                    <small>
                      {m.maxLines} Line{m.maxLines > 1 ? 's' : ''} • {m.volatility}
                    </small>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dir-section">
            <h3>🃏 CLASSIC 80s/90s TABLES (NO SPORTS BETTING)</h3>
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
            <Compass size={18} />
            <span>Floor Map</span>
          </button>

          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'character' });
            }}
          >
            <User size={18} />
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
            <CreditCard size={18} />
            <span>{tier.name.split(' ')[0]} Card</span>
          </button>

          <button
            type="button"
            className="dock-btn"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'boards' });
            }}
          >
            <Grid size={18} />
            <span>Boards</span>
            {claimableTileCount > 0 && <span className="notif-dot">{claimableTileCount}</span>}
          </button>

          <button
            type="button"
            className="dock-btn pink"
            onClick={() => {
              casinoAudio.playClick();
              setInteraction({ kind: 'drawings' });
            }}
          >
            <Bell size={18} />
            <span>3AM Bell</span>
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
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Active Classic Casino Table */}
      {activeTable && (
        <TableGameModal
          table={activeTable}
          state={state}
          onPlaceWager={placeWager}
          onRecordPayout={recordPayout}
          onCelebrate={triggerCelebrate}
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

      {/* Virtual Nana Mania Casino Card & Perks */}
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
          onTriggerDrawing={triggerDrawing}
          onUpdateSettings={updateSettings}
          onExportSave={exportSaveJson}
          onImportSave={importSaveJson}
          onReset={resetProgress}
          onClose={() => setInteraction({ kind: 'none' })}
        />
      )}

      {/* Live Surprise 3:00 AM / Hot-Seat Floor Drawing Bell Modal */}
      {activeDrawing && (
        <DrawingEventModal
          drawing={activeDrawing}
          onResolve={(d) => {
            resolveDrawing(d);
            if (d.isPlayerWinner) triggerCelebrate();
          }}
          onDismiss={() => setActiveDrawing(null)}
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
