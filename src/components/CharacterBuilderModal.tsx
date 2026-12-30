import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { X, Sparkles, Check } from 'lucide-react';
import { casinoAudio } from '../audio/casinoAudio';
import { animateCharacterRig, buildCharacterRig } from '../three/buildCharacterMesh';
import type {
  AuraOption,
  CharacterConfig,
  EyewearOption,
  HairStyle,
  HatOption,
  OutfitStyle,
} from '../types/casino';

interface CharacterBuilderModalProps {
  character: CharacterConfig;
  ownedPerks: string[];
  lifetimeComps: number;
  onSave: (char: CharacterConfig) => void;
  onClose: () => void;
}

const SKIN_TONES = ['#f5d0b5', '#e4b28d', '#d99b72', '#b97a52', '#8c5534', '#57321d'];
const HAIR_COLORS = ['#1b1411', '#4a2b17', '#c78c36', '#f2d36b', '#b82525', '#ff2ef5', '#00f5ff', '#e8e8f0'];
const OUTFIT_COLORS = ['#ff2e93', '#00c2ff', '#ffd700', '#7c2ae8', '#10b981', '#dc2626', '#181829', '#f8fafc'];

export const CharacterBuilderModal: React.FC<CharacterBuilderModalProps> = ({
  character,
  ownedPerks,
  lifetimeComps,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<CharacterConfig>({ ...character });
  const [previewSeated, setPreviewSeated] = useState(false);
  const previewHostRef = useRef<HTMLDivElement>(null);
  const draftRef = useRef(draft);
  const seatedRef = useRef(previewSeated);
  draftRef.current = draft;
  seatedRef.current = previewSeated;

  const hasCrownUnlock = ownedPerks.includes('crown_style') || lifetimeComps >= 2500;
  const hasGoldAura = lifetimeComps >= 2500 || ownedPerks.includes('crown_style');

  const rigParentRef = useRef<THREE.Group | null>(null);
  const rigObjRef = useRef<ReturnType<typeof buildCharacterRig> | null>(null);

  // Live 3D rotating character studio preview!
  useEffect(() => {
    const host = previewHostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#130626');

    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 40);
    camera.position.set(0, 1.45, 3.6);
    camera.lookAt(0, 1.05, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    host.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#d4b8ff', 1.1));
    const key = new THREE.DirectionalLight('#fff2cc', 1.6);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.PointLight('#ff2e93', 18, 12);
    rim.position.set(-2.5, 2.2, -2);
    scene.add(rim);
    const rim2 = new THREE.PointLight('#00f5ff', 18, 12);
    rim2.position.set(2.5, 2.2, -2);
    scene.add(rim2);

    // Pedestal turntable
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.2, 32),
      new THREE.MeshStandardMaterial({ color: '#2b0d47', metalness: 0.6, roughness: 0.3 })
    );
    ped.position.y = -0.1;
    scene.add(ped);

    const pedRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.97, 0.03, 8, 36),
      new THREE.MeshBasicMaterial({ color: '#ffd700' })
    );
    pedRim.rotation.x = Math.PI / 2;
    scene.add(pedRim);

    const holder = new THREE.Group();
    scene.add(holder);
    rigParentRef.current = holder;

    const firstRig = buildCharacterRig(draftRef.current);
    holder.add(firstRig.root);
    rigObjRef.current = firstRig;

    const clock = new THREE.Clock();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();
      holder.rotation.y = t * 0.65;
      if (rigObjRef.current) {
        animateCharacterRig(
          rigObjRef.current,
          t,
          seatedRef.current ? 0 : 0.8,
          seatedRef.current,
          draftRef.current.aura === 'nana_rainbow'
        );
      }
      renderer.render(scene, camera);
    };
    loop();

    const onResize = () => {
      if (!host) return;
      camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild 3D rig whenever user clicks a customization option
  useEffect(() => {
    const holder = rigParentRef.current;
    if (!holder) return;
    if (rigObjRef.current) holder.remove(rigObjRef.current.root);
    const next = buildCharacterRig(draft);
    holder.add(next.root);
    rigObjRef.current = next;
  }, [draft]);

  const setField = <K extends keyof CharacterConfig>(key: K, val: CharacterConfig[K]) => {
    casinoAudio.playClick();
    setDraft((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="modal-backdrop">
      <div className="studio-modal">
        <header className="modal-head">
          <div>
            <span className="era-pill">3D CHARACTER STUDIO</span>
            <h1>Model Your Vegas High-Roller</h1>
          </div>
          <button type="button" className="icon-pill-btn danger" onClick={onClose}>
            <X size={18} /> Close
          </button>
        </header>

        <div className="char-builder-grid">
          {/* Live 3D Model Preview */}
          <div className="char-preview-col">
            <div ref={previewHostRef} className="char-3d-canvas" />
            <div className="preview-controls">
              <button
                type="button"
                className={`ctrl-pill ${!previewSeated ? 'active' : ''}`}
                onClick={() => setPreviewSeated(false)}
              >
                WALK POSE
              </button>
              <button
                type="button"
                className={`ctrl-pill ${previewSeated ? 'active' : ''}`}
                onClick={() => setPreviewSeated(true)}
              >
                SEATED AT MACHINE
              </button>
            </div>
            <div className="name-input-box">
              <label htmlFor="char-name-input">PLAYER NAME (Called in 3:00 AM Drawings!)</label>
              <input
                id="char-name-input"
                type="text"
                maxLength={20}
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Enter your casino name..."
              />
            </div>
          </div>

          {/* Customization Controls */}
          <div className="char-options-col">
            <section className="opt-sec">
              <h3>Body Build</h3>
              <div className="pill-row">
                {(['slim', 'classic', 'bold'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    className={`ctrl-pill ${draft.build === b ? 'active' : ''}`}
                    onClick={() => setField('build', b)}
                  >
                    {b.toUpperCase()}
                  </button>
                ))}
              </div>
            </section>

            <section className="opt-sec">
              <h3>Skin Tone</h3>
              <div className="swatch-row">
                {SKIN_TONES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${draft.skinTone === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setField('skinTone', c)}
                    aria-label={`Skin tone ${c}`}
                  />
                ))}
              </div>
            </section>

            <section className="opt-sec">
              <h3>1980s / 1990s Hairstyle</h3>
              <div className="pill-row">
                {([
                  ['pompadour', 'Pompadour'],
                  ['big_perm', '80s Big Perm'],
                  ['flat_top', 'Flat Top'],
                  ['sleek_bob', 'Sleek Bob'],
                  ['mohawk', 'Punk Mohawk'],
                  ['classic_wave', 'Classic Wave'],
                ] as [HairStyle, string][]).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    className={`ctrl-pill ${draft.hairStyle === id ? 'active' : ''}`}
                    onClick={() => setField('hairStyle', id)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="swatch-row">
                {HAIR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch ${draft.hairColor === c ? 'active' : ''}`}
                    style={{ background: c }}
                    onClick={() => setField('hairColor', c)}
                    aria-label={`Hair color ${c}`}
                  />
                ))}
              </div>
            </section>

            <section className="opt-sec">
              <h3>Retro Outfit & Colors</h3>
              <div className="pill-row">
                {([
                  ['miami_suit', 'Miami Suit'],
                  ['velvet_tux', 'Velvet Tux'],
                  ['sequin_dress', 'Sequin Dress'],
                  ['neon_bomber', 'Neon Bomber'],
                  ['gold_blazer', 'Gold Blazer'],
                ] as [OutfitStyle, string][]).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    className={`ctrl-pill ${draft.outfitStyle === id ? 'active' : ''}`}
                    onClick={() => setField('outfitStyle', id)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="dual-swatch">
                <div>
                  <small>Main Outfit</small>
                  <div className="swatch-row">
                    {OUTFIT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-swatch ${draft.primaryColor === c ? 'active' : ''}`}
                        style={{ background: c }}
                        onClick={() => setField('primaryColor', c)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <small>Neon Accent</small>
                  <div className="swatch-row">
                    {OUTFIT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-swatch ${draft.accentColor === c ? 'active' : ''}`}
                        style={{ background: c }}
                        onClick={() => setField('accentColor', c)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="opt-sec">
              <h3>Hats, Shades & Bling</h3>
              <div className="pill-row">
                {([
                  ['none', 'No Hat'],
                  ['fedora', 'Fedora'],
                  ['visor', 'Dealer Visor'],
                  ['cowboy', 'Vegas Stetson'],
                  ['vegas_crown', hasCrownUnlock ? '👑 Vegas Crown' : '🔒 Crown (Perk)'],
                ] as [HatOption, string][]).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={id === 'vegas_crown' && !hasCrownUnlock}
                    className={`ctrl-pill ${draft.hat === id ? 'active' : ''}`}
                    onClick={() => setField('hat', id)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="pill-row">
                {([
                  ['none', 'No Shades'],
                  ['aviators', 'Aviators'],
                  ['neon_shades', 'Neon Shades'],
                  ['gold_frames', 'Gold Frames'],
                ] as [EyewearOption, string][]).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    className={`ctrl-pill ${draft.eyewear === id ? 'active' : ''}`}
                    onClick={() => setField('eyewear', id)}
                  >
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  className={`ctrl-pill ${draft.goldChain ? 'active' : ''}`}
                  onClick={() => setField('goldChain', !draft.goldChain)}
                >
                  🪙 Gold Chain: {draft.goldChain ? 'ON' : 'OFF'}
                </button>
              </div>
            </section>

            <section className="opt-sec">
              <h3>
                <Sparkles size={14} /> VIP Floor Aura
              </h3>
              <div className="pill-row">
                {([
                  ['none', 'None'],
                  ['cyan_pulse', 'Cyan Pulse'],
                  ['magenta_glam', 'Magenta Glam'],
                  ['gold_vip', hasGoldAura ? 'Gold VIP' : '🔒 Gold VIP'],
                  ['nana_rainbow', hasCrownUnlock ? '🌈 Nana Rainbow' : '🔒 Rainbow (Perk)'],
                ] as [AuraOption, string][]).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={
                      (id === 'gold_vip' && !hasGoldAura) ||
                      (id === 'nana_rainbow' && !hasCrownUnlock)
                    }
                    className={`ctrl-pill ${draft.aura === id ? 'active' : ''}`}
                    onClick={() => setField('aura', id)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </section>

            <button
              type="button"
              className="btn-gold-lg"
              onClick={() => {
                onSave({ ...draft, name: draft.name.trim() || 'Nana VIP' });
                onClose();
              }}
            >
              <Check size={18} /> SAVE 3D CHARACTER & HIT THE FLOOR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
