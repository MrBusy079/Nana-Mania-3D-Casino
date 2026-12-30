import React, { useEffect, useRef, useState } from 'react';
import { casinoAudio } from '../audio/casinoAudio';
import { vegasAnnouncer } from '../audio/vegasAnnouncer';
import { formatMoney } from '../data/casinoData';
import type { CelebrationPayload, QueuedRandomBonus } from '../types/casino';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  kind: 'confetti' | 'coin' | 'spark';
  rot: number;
  vRot: number;
}

export const GrandCelebrationOverlay: React.FC<{
  payload: CelebrationPayload;
  onClose: () => void;
}> = ({ payload, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [displayAmount, setDisplayAmount] = useState(0);

  // Rolling Vegas cash counter + live vocal announcer + crowd roar + heavy steel coin hopper!
  useEffect(() => {
    casinoAudio.playGrandCelebration();
    if (payload.kind === 'jackpot') {
      vegasAnnouncer.announceYouWin('jackpot', payload.amount);
    } else if (payload.kind === 'bonus_board' || payload.kind === 'random_bonus') {
      vegasAnnouncer.announceYouWin('mega', payload.amount);
    } else if (payload.kind === 'floor_unlock') {
      vegasAnnouncer.playCrowdCheer('roar');
      vegasAnnouncer.playHeavyCoinHopper(1800);
      vegasAnnouncer.speak(`CONGRATULATIONS! ${payload.badge}! WELCOME UPSTAIRS!`, 'hype');
    } else {
      vegasAnnouncer.announceYouWin('big', payload.amount);
    }
    const target = Math.max(0, Math.floor(payload.amount));
    const duration = Math.min(2600, Math.max(1100, target > 50000 ? 2400 : 1500));
    const start = performance.now();
    let raf = 0;
    let lastTick = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      // Ease-out cubic roll up
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayAmount(Math.floor(target * eased));
      if (now - lastTick > 110 && p < 0.98) {
        lastTick = now;
        casinoAudio.playCoinDrop(2);
      }
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplayAmount(target);
        casinoAudio.playCasinoBell(3);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [payload]);

  // 60fps Fireworks + Falling 3D Gold Coins + Neon Confetti + Sweeping Spotlights!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const colors = ['#ffd700', '#ff2e93', '#00f5ff', '#38ff8c', '#ff9e2c', '#ffffff', '#d946ef'];
    const particles: Particle[] = [];

    const spawnFirework = () => {
      const cx = canvas.width * (0.15 + Math.random() * 0.7);
      const cy = canvas.height * (0.12 + Math.random() * 0.42);
      const baseColor = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 42; i++) {
        const a = (i / 42) * Math.PI * 2 + Math.random() * 0.15;
        const spd = 2.4 + Math.random() * 5.8;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.5 + Math.random() * 3,
          color: Math.random() < 0.35 ? '#ffd700' : baseColor,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.012,
          kind: 'spark',
          rot: 0,
          vRot: 0,
        });
      }
    };

    const spawnCoinOrConfetti = () => {
      const isCoin = Math.random() < 0.45;
      particles.push({
        x: Math.random() * canvas.width,
        y: -20,
        vx: (Math.random() - 0.5) * 2.4,
        vy: isCoin ? 3.8 + Math.random() * 3.8 : 2.0 + Math.random() * 2.6,
        size: isCoin ? 11 + Math.random() * 6 : 7 + Math.random() * 6,
        color: isCoin ? '#ffd700' : colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        decay: 0.0025,
        kind: isCoin ? 'coin' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
      });
    };

    // Initial dramatic burst!
    spawnFirework();
    spawnFirework();
    for (let i = 0; i < 48; i++) spawnCoinOrConfetti();

    let frame = 0;
    let raf = 0;

    const render = () => {
      raf = requestAnimationFrame(render);
      frame++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Sweeping 1980s Vegas Spotlights from bottom corners
      const t = frame * 0.03;
      const drawBeam = (originX: number, sweep: number, rgba: string) => {
        ctx.save();
        ctx.translate(originX, canvas.height + 40);
        ctx.rotate(sweep);
        const grad = ctx.createLinearGradient(0, 0, 0, -canvas.height * 1.35);
        grad.addColorStop(0, rgba);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-140, -canvas.height * 1.35);
        ctx.lineTo(140, -canvas.height * 1.35);
        ctx.lineTo(24, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawBeam(canvas.width * 0.15, Math.sin(t) * 0.55 + 0.25, 'rgba(255, 215, 0, 0.22)');
      drawBeam(canvas.width * 0.85, Math.cos(t * 1.1) * 0.55 - 0.25, 'rgba(255, 46, 147, 0.22)');
      drawBeam(canvas.width * 0.5, Math.sin(t * 0.85) * 0.65, 'rgba(0, 245, 255, 0.18)');

      if (frame % 34 === 0) spawnFirework();
      if (frame % 2 === 0) spawnCoinOrConfetti();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        p.alpha -= p.decay;

        if (p.kind === 'spark') {
          p.vy += 0.065;
          p.vx *= 0.985;
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'coin') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.scale(Math.max(0.2, Math.abs(Math.cos(p.rot))), 1);
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = '#ffd700';
          ctx.strokeStyle = '#fff5b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#7a4b00';
          ctx.font = `900 ${Math.floor(p.size)}px system-ui`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', 0, 1);
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
          ctx.restore();
        }

        if (p.alpha <= 0 || p.y > canvas.height + 40) {
          particles.splice(i, 1);
        }
      }
      ctx.globalAlpha = 1;
    };

    render();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const icon =
    payload.kind === 'floor_unlock'
      ? '🛗👑'
      : payload.kind === 'jackpot'
      ? '🚨👑🚨'
      : payload.kind === 'drawing_win'
      ? '🔔🎉🔔'
      : payload.kind === 'random_bonus'
      ? '🎁✨💰'
      : '🎡🏆🎡';

  return (
    <div className="grand-celebration-overlay" role="dialog" aria-label={payload.title}>
      <canvas ref={canvasRef} className="celebration-canvas" />
      <div className="celebration-stage-card">
        <div className="marquee-bulbs top" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className={`bulb ${i % 2 === 0 ? 'a' : 'b'}`} />
          ))}
        </div>

        <div className="cel-trophy">{icon}</div>
        <span className="cel-badge">{payload.badge}</span>
        <h1 className="cel-title">{payload.title}</h1>
        <p className="cel-sub">{payload.subtitle}</p>

        <div className="cel-odometer">
          <span>TOTAL PRIZE AWARDED</span>
          <strong>+{formatMoney(displayAmount)}</strong>
          {payload.bonusComps ? (
            <small className="cel-comps">+{payload.bonusComps.toLocaleString()} MEMBER COMP POINTS!</small>
          ) : null}
        </div>

        <button type="button" className="btn-gold-lg cel-cta" onClick={onClose}>
          ✨ COLLECT &amp; CONTINUE ✨
        </button>

        <div className="marquee-bulbs bottom" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className={`bulb ${i % 2 === 0 ? 'b' : 'a'}`} />
          ))}
        </div>
      </div>
    </div>
  );
};

// SURPRISE OUT-OF-NOWHERE LOBBY BONUS POPUP (NEVER interrupts mid-game!)
export const RandomLobbyBonusModal: React.FC<{
  bonus: QueuedRandomBonus;
  onClaim: (bonus: QueuedRandomBonus) => void;
}> = ({ bonus, onClaim }) => {
  return (
    <div className="modal-backdrop drawing-backdrop">
      <div className="drawing-bell-card winner-glow">
        <div className="bell-anim">🎁</div>
        <span className="era-pill">✨ SURPRISE OUT-OF-NOWHERE LOBBY BONUS! ✨</span>
        <h1>{bonus.title}</h1>
        <p className="bonus-msg">{bonus.subtitle}</p>

        <div className="raffle-drum locked">
          <small>MYSTERY LOBBY REWARD WAITING FOR YOU</small>
          <div className="drum-name">{formatMoney(bonus.amount)}</div>
          <small className="cyan-txt">
            +{bonus.comps} Comp Points • +{bonus.tickets} 3:00 AM Raffle Tickets
          </small>
        </div>

        <button type="button" className="btn-gold-lg" onClick={() => onClaim(bonus)}>
          🎉 OPEN SURPRISE BONUS &amp; CELEBRATE!
        </button>
      </div>
    </div>
  );
};
