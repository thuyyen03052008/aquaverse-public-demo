import React, { useEffect, useRef } from 'react';
import { Droplets, Flag, Utensils } from 'lucide-react';
import type { SpeciesGroupId } from '../../types/api';
import type { SimDailyState, SimDecisionEvent } from '../../types/domain';
import { useLanguage } from '../../context/LanguageContext';
import { formatNumber } from '../../i18n';
import { MEKONG_ASSETS } from '../../assets/mekongAssets';

interface SimTankCanvasProps {
  isActive?: boolean;
  speciesGroup: SpeciesGroupId;
  speciesLabel: string;
  state: SimDailyState;
  startWeightG: number;
  targetWeightG: number;
  isPlaying: boolean;
  feedPulseCount: number;
  waterFlushCount: number;
  calculating?: boolean;
  activeEvent?: SimDecisionEvent | null;
  onResolveEvent?: (
    ev: SimDecisionEvent,
    opt: SimDecisionEvent['options'][number]
  ) => void;
  onHotspotFeed?: () => void;
  onHotspotWater?: () => void;
  onHotspotHarvest?: () => void;
}

interface Creature {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  depth: number;
}

interface Pellet {
  x: number;
  y: number;
  vy: number;
  vx: number;
  life: number;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  fromInlet?: boolean;
}

export function SimTankCanvas({
  isActive = true,
  speciesGroup,
  speciesLabel,
  state,
  startWeightG,
  targetWeightG,
  isPlaying,
  feedPulseCount,
  waterFlushCount,
  calculating = false,
  activeEvent = null,
  onResolveEvent,
  onHotspotFeed,
  onHotspotWater,
  onHotspotHarvest,
}: SimTankCanvasProps) {
  const { lang, t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    speciesGroup,
    avgWeightG: state.avgWeightG,
    startWeightG,
    targetWeightG,
    waterClarity: state.waterClarity,
    isPlaying,
  });

  stateRef.current = {
    speciesGroup,
    avgWeightG: state.avgWeightG,
    startWeightG,
    targetWeightG,
    waterClarity: state.waterClarity,
    isPlaying,
  };

  const pelletsRef = useRef<Pellet[]>([]);
  const flushTimerRef = useRef<number>(0);
  const lastFeedPulseRef = useRef<number>(feedPulseCount);
  const lastWaterFlushRef = useRef<number>(waterFlushCount);

  useEffect(() => {
    if (feedPulseCount > lastFeedPulseRef.current) {
      lastFeedPulseRef.current = feedPulseCount;
      // Cascade realistic pellets from near the feed bag on the right rim toward center
      for (let i = 0; i < 22; i += 1) {
        pelletsRef.current.push({
          x: 0.42 + Math.random() * 0.34,
          y: 0.22 + Math.random() * 0.06,
          vx: -0.02 + Math.random() * 0.04,
          vy: 0.14 + Math.random() * 0.11,
          life: 1,
        });
      }
      if (pelletsRef.current.length > 56) {
        pelletsRef.current.splice(0, pelletsRef.current.length - 56);
      }
    }
  }, [feedPulseCount]);

  useEffect(() => {
    if (waterFlushCount > lastWaterFlushRef.current) {
      lastWaterFlushRef.current = waterFlushCount;
      flushTimerRef.current = 2.6;
    }
  }, [waterFlushCount]);

  useEffect(() => {
    if (!isActive) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Representative biological group (10 articulated creatures)
    const creatures: Creature[] = Array.from({ length: 10 }, (_, i) => ({
      x: 0.16 + ((i * 0.085) % 0.68),
      y:
        speciesGroup === 'shrimp_prawn'
          ? 0.72 + (i % 3) * 0.06
          : 0.42 + ((i * 0.11) % 0.38),
      vx: (i % 2 === 0 ? 1 : -1) * (0.045 + (i % 3) * 0.014),
      vy: (i % 2 === 0 ? 1 : -1) * 0.008,
      phase: i * 1.18,
      depth: 0.78 + (i % 3) * 0.13,
    }));

    const bubbles: Bubble[] = Array.from({ length: 18 }, (_, i) => ({
      x: 0.12 + ((i * 0.067) % 0.76),
      y: 0.34 + ((i * 0.08) % 0.54),
      r: 2 + (i % 3) * 1.2,
      speed: 0.045 + (i % 4) * 0.018,
      fromInlet: i < 6,
    }));

    let width = container.clientWidth || 960;
    let height = container.clientHeight || 460;
    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let redrawAfterResize: (() => void) | null = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = container.clientWidth || 960;
      const nextHeight = container.clientHeight || 460;
      const targetW = Math.round(nextWidth * dpr);
      const targetH = Math.round(nextHeight * dpr);
      width = nextWidth;
      height = nextHeight;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        redrawAfterResize?.();
      }
    };
    resize();

    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const drawEel = (
      cx: number,
      cy: number,
      dir: number,
      s: number,
      phase: number,
      isFeeding: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(dir, 1);

      const segments = 9;
      const stepLen = 7.4 * s;
      const amp = (isFeeding ? 4.4 : 2.6) * s;
      const freq = isFeeding ? 6.2 : 3.9;
      const pts: Array<{ x: number; y: number }> = [];

      for (let i = 0; i < segments; i += 1) {
        const px = 26 * s - i * stepLen;
        const py = Math.sin(elapsed * freq + phase - i * 0.62) * amp * (0.45 + i * 0.11);
        pts.push({ x: px, y: py });
      }

      // Soft drop shadow beneath eel
      ctx.strokeStyle = 'rgba(10, 32, 36, 0.24)';
      ctx.lineWidth = Math.max(3, 8.5 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 4 * s);
      for (let i = 1; i < segments; i += 1) {
        ctx.lineTo(pts[i].x, pts[i].y + 4 * s);
      }
      ctx.stroke();

      // Articulated earthy olive-amber body with smooth tapering
      for (let i = 0; i < segments - 1; i += 1) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const radius = Math.max(1.8, (5.4 - i * 0.42) * s);

        ctx.strokeStyle = i < 3 ? '#A67A39' : i < 6 ? '#8F6A31' : '#745628';
        ctx.lineWidth = radius * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Pale golden ventral belly stripe
        ctx.strokeStyle = '#EAD196';
        ctx.lineWidth = Math.max(1.1, radius * 0.72);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y + radius * 0.4);
        ctx.lineTo(p2.x, p2.y + radius * 0.4);
        ctx.stroke();

        // Subtle dark dorsal mottling
        if (i > 0 && i < 6) {
          ctx.fillStyle = 'rgba(54, 42, 20, 0.55)';
          ctx.beginPath();
          ctx.ellipse(p1.x, p1.y - radius * 0.35, 2.4 * s, 1.1 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Head, blunt snout, gill fold & eye
      const head = pts[0];
      ctx.fillStyle = '#9D7336';
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(head.x + 3.2 * s, head.y, 7.6 * s, 4.9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#332712';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(head.x - 1.5 * s, head.y - 2 * s);
      ctx.quadraticCurveTo(head.x, head.y + 1 * s, head.x - 1.5 * s, head.y + 3.2 * s);
      ctx.stroke();

      ctx.fillStyle = '#102F36';
      ctx.beginPath();
      ctx.arc(head.x + 6 * s, head.y - 1.5 * s, Math.max(1.4, 1.7 * s), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5F8F3';
      ctx.beginPath();
      ctx.arc(head.x + 6.5 * s, head.y - 1.9 * s, Math.max(0.5, 0.6 * s), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawFish = (
      cx: number,
      cy: number,
      dir: number,
      s: number,
      phase: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(dir, 1);

      const bodyLen = 21 * s;
      const bodyH = 11 * s;
      const wag = Math.sin(elapsed * 5.8 + phase) * 4.5 * s;

      // Caudal fin
      ctx.fillStyle = '#2E8687';
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-bodyLen * 0.78, 0);
      ctx.lineTo(-bodyLen * 1.42, -9 * s + wag * 0.45);
      ctx.lineTo(-bodyLen * 1.24, wag * 0.25);
      ctx.lineTo(-bodyLen * 1.42, 9 * s + wag * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dorsal fin
      ctx.fillStyle = '#247378';
      ctx.beginPath();
      ctx.moveTo(-bodyLen * 0.45, -bodyH * 0.72);
      ctx.quadraticCurveTo(0, -bodyH * 1.55, bodyLen * 0.48, -bodyH * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sculpted fish body
      const grad = ctx.createLinearGradient(0, -bodyH, 0, bodyH);
      grad.addColorStop(0, '#197E83');
      grad.addColorStop(0.55, '#62B8AE');
      grad.addColorStop(1, '#DCEFE7');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, bodyLen, bodyH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pectoral fin & operculum
      ctx.fillStyle = '#83C9B0';
      ctx.beginPath();
      ctx.ellipse(bodyLen * 0.14, bodyH * 0.34, 5.2 * s, 2.8 * s, 0.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(bodyLen * 0.35, 0, bodyH * 0.62, -0.75, 0.75);
      ctx.stroke();

      // Eye with warm golden iris
      ctx.fillStyle = '#D79560';
      ctx.beginPath();
      ctx.arc(bodyLen * 0.56, -2.2 * s, Math.max(2.1, 2.7 * s), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#102F36';
      ctx.beginPath();
      ctx.arc(bodyLen * 0.58, -2.2 * s, Math.max(1.3, 1.7 * s), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5F8F3';
      ctx.beginPath();
      ctx.arc(bodyLen * 0.61, -2.6 * s, Math.max(0.5, 0.6 * s), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawShrimp = (
      cx: number,
      cy: number,
      dir: number,
      s: number,
      phase: number
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(dir, 1);

      const len = 17 * s;

      // Sweeping antennae
      ctx.strokeStyle = '#F3C7A6';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(len * 0.8, -2 * s);
      ctx.quadraticCurveTo(
        len * 1.5,
        -11 * s + Math.sin(elapsed * 4 + phase) * 2.5,
        len * 2.25,
        -8 * s
      );
      ctx.moveTo(len * 0.8, 0);
      ctx.quadraticCurveTo(len * 1.45, -2 * s, len * 2.1, 3 * s);
      ctx.stroke();

      // Tail fan
      ctx.fillStyle = '#C96640';
      ctx.beginPath();
      ctx.moveTo(-len * 0.85, 1 * s);
      ctx.lineTo(-len * 1.4, -4 * s);
      ctx.lineTo(-len * 1.35, 5 * s);
      ctx.closePath();
      ctx.fill();

      // Segmented arched carapace
      ctx.fillStyle = '#DE8459';
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, 6 * s, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Segment highlights
      ctx.strokeStyle = '#FCE4D4';
      ctx.lineWidth = 1;
      for (const sx of [-6, -1, 4]) {
        ctx.beginPath();
        ctx.moveTo(sx * s, -4.8 * s);
        ctx.lineTo((sx - 1.5) * s, 4.8 * s);
        ctx.stroke();
      }

      // Animated bottom-walking legs
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.05;
      for (let l = -5; l <= 7; l += 3.2) {
        const step = Math.sin(elapsed * 7 + phase + l) * 2.2 * s;
        ctx.beginPath();
        ctx.moveTo(l * s, 4.5 * s);
        ctx.lineTo(l * s + step, 10.5 * s);
        ctx.stroke();
      }

      // Stalked eye
      ctx.fillStyle = '#102F36';
      ctx.beginPath();
      ctx.arc(len * 0.65, -2.1 * s, Math.max(1.4, 1.8 * s), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawFrame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      const dt = Math.min(rawDt, 0.05);
      lastTime = now;
      if (!prefersReducedMotion) {
        elapsed += dt;
        if (flushTimerRef.current > 0) {
          flushTimerRef.current = Math.max(0, flushTimerRef.current - dt);
        }
      }

      const cur = stateRef.current;
      const weightSpan = Math.max(1, cur.targetWeightG - cur.startWeightG);
      const growthRatio = Math.min(
        1,
        Math.max(0, (cur.avgWeightG - cur.startWeightG) / weightSpan)
      );
      const sizeScale = 0.64 + growthRatio * 0.68;

      ctx.clearRect(0, 0, width, height);

      const waterTop = height * 0.30;

      // For non-eel systems (ponds / shrimp), paint a sunlit Mekong earthen/lined pond cutaway backdrop
      if (cur.speciesGroup !== 'eel') {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, waterTop);
        skyGrad.addColorStop(0, '#DCECE4');
        skyGrad.addColorStop(1, '#B8D9CD');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, width, waterTop);

        const waterGrad = ctx.createLinearGradient(0, waterTop, 0, height);
        if (cur.speciesGroup === 'shrimp_prawn') {
          waterGrad.addColorStop(0, '#228783');
          waterGrad.addColorStop(0.65, '#165E61');
          waterGrad.addColorStop(1, '#0F3C44');
        } else {
          waterGrad.addColorStop(0, '#1D8B8E');
          waterGrad.addColorStop(0.65, '#135D67');
          waterGrad.addColorStop(1, '#0C3A45');
        }
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, waterTop, width, height - waterTop);

        // Sandy/earthen pond bed
        const bedY = height - 48;
        ctx.fillStyle = cur.speciesGroup === 'shrimp_prawn' ? '#C5B99E' : '#8A7B5C';
        ctx.beginPath();
        ctx.moveTo(0, bedY);
        ctx.quadraticCurveTo(width * 0.5, bedY - 12, width, bedY + 4);
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        ctx.fill();

        // Swaying freshwater vegetation
        [0.12, 0.21, 0.81, 0.89].forEach((px, idx) => {
          const bx = width * px;
          const sway = Math.sin(elapsed * 1.5 + idx) * 7;
          ctx.strokeStyle = '#6F8E64';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx, bedY + 8);
          ctx.quadraticCurveTo(bx + sway, bedY - 40, bx + sway * 1.4, bedY - 82);
          ctx.stroke();
        });
      }

      // Soft animated sunlight rays descending through the water column
      ctx.save();
      const rayGrad = ctx.createLinearGradient(0, waterTop, 0, height);
      rayGrad.addColorStop(0, 'rgba(245, 248, 243, 0.18)');
      rayGrad.addColorStop(1, 'rgba(131, 201, 176, 0)');
      ctx.fillStyle = rayGrad;
      for (let i = 0; i < 3; i += 1) {
        const sx = width * (0.24 + i * 0.24) + Math.sin(elapsed * 0.55 + i) * 16;
        ctx.beginPath();
        ctx.moveTo(sx, waterTop);
        ctx.lineTo(sx + 68, waterTop);
        ctx.lineTo(sx + 140, height - 18);
        ctx.lineTo(sx + 26, height - 18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Animated water inflow stream when user clicks the water valve hotspot
      if (flushTimerRef.current > 0) {
        const alpha = Math.min(1, flushTimerRef.current / 0.8);
        ctx.save();
        ctx.globalAlpha = alpha * 0.82;
        const streamGrad = ctx.createLinearGradient(width * 0.14, height * 0.22, width * 0.2, height * 0.62);
        streamGrad.addColorStop(0, '#F5F8F3');
        streamGrad.addColorStop(0.45, '#83C9B0');
        streamGrad.addColorStop(1, 'rgba(131, 201, 176, 0)');
        ctx.strokeStyle = streamGrad;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(width * 0.15, height * 0.24);
        ctx.quadraticCurveTo(
          width * 0.19 + Math.sin(elapsed * 18) * 3,
          height * 0.38,
          width * 0.21,
          height * 0.58
        );
        ctx.stroke();
        ctx.restore();
      }

      // Gentle animated surface shimmer line
      ctx.beginPath();
      ctx.moveTo(width * 0.08, waterTop);
      for (let x = width * 0.08; x <= width * 0.92; x += 26) {
        const wy = waterTop + Math.sin(x * 0.022 + elapsed * 2.1) * 2.5;
        ctx.lineTo(x, wy);
      }
      ctx.strokeStyle = 'rgba(220, 248, 238, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Rising oxygen bubbles
      ctx.strokeStyle = 'rgba(245, 248, 243, 0.55)';
      ctx.fillStyle = 'rgba(245, 248, 243, 0.14)';
      ctx.lineWidth = 1.1;
      for (const b of bubbles) {
        if (!prefersReducedMotion) {
          const boost = b.fromInlet && flushTimerRef.current > 0 ? 2.4 : 1;
          b.y -= b.speed * boost * dt;
          if (b.y < 0.31) {
            b.y = 0.86;
            b.x = b.fromInlet
              ? 0.14 + Math.random() * 0.12
              : 0.14 + Math.random() * 0.72;
          }
        }
        ctx.beginPath();
        ctx.arc(
          b.x * width + Math.sin(elapsed * 2 + b.y * 12) * 2.5,
          b.y * height,
          b.r,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
      }

      // Falling feed pellets
      const activePellets = pelletsRef.current;
      for (let i = activePellets.length - 1; i >= 0; i -= 1) {
        const p = activePellets[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 0.36;
        if (p.life <= 0 || p.y > 0.85) {
          activePellets.splice(i, 1);
          continue;
        }
        ctx.fillStyle = '#D79560';
        ctx.strokeStyle = '#6B3D18';
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = Math.min(1, p.life * 1.5);
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Update & draw articulated aquatic animals
      const speedMult = cur.isPlaying ? 1.35 : 0.72;
      const isFeeding = activePellets.length > 0;
      for (const c of creatures) {
        if (!prefersReducedMotion) {
          if (isFeeding) {
            const target = activePellets[0];
            c.vx += (target.x - c.x) * 0.22 * dt;
            c.vy += (target.y - c.y) * 0.18 * dt;
            const mag = Math.hypot(c.vx, c.vy) || 0.05;
            const maxSpd = 0.16;
            if (mag > maxSpd) {
              c.vx = (c.vx / mag) * maxSpd;
              c.vy = (c.vy / mag) * maxSpd;
            }
          }

          c.x += c.vx * dt * speedMult;
          c.y += c.vy * dt * speedMult;

          if (c.x < 0.13) {
            c.x = 0.13;
            c.vx = Math.abs(c.vx);
          } else if (c.x > 0.87) {
            c.x = 0.87;
            c.vx = -Math.abs(c.vx);
          }

          const minY = cur.speciesGroup === 'shrimp_prawn' ? 0.66 : 0.38;
          const maxY = cur.speciesGroup === 'shrimp_prawn' ? 0.84 : 0.79;
          if (c.y < minY) {
            c.y = minY;
            c.vy = Math.abs(c.vy);
          } else if (c.y > maxY) {
            c.y = maxY;
            c.vy = -Math.abs(c.vy);
          }
        }

        const cx = c.x * width;
        const cy = c.y * height;
        const dir = c.vx >= 0 ? 1 : -1;
        const s = sizeScale * c.depth;

        if (cur.speciesGroup === 'eel') {
          drawEel(cx, cy, dir, s, c.phase, isFeeding);
        } else if (cur.speciesGroup === 'shrimp_prawn') {
          drawShrimp(cx, cy, dir, s, c.phase);
        } else {
          drawFish(cx, cy, dir, s, c.phase);
        }
      }

      if (!prefersReducedMotion) {
        animId = window.requestAnimationFrame(drawFrame);
      }
    };

    redrawAfterResize = () => {
      drawFrame(performance.now());
    };

    drawFrame(performance.now());

    return () => {
      redrawAfterResize = null;
      window.cancelAnimationFrame(animId);
      observer.disconnect();
    };
  }, [speciesGroup, isActive]);

  return (
    <div
      ref={containerRef}
      data-testid="sim-tank-stage"
      data-day={state.day}
      data-playing={isPlaying ? 'true' : 'false'}
      className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-[#102F36]/20 bg-[#102F36] shadow-lg sm:h-[460px] lg:h-[510px]"
    >
      {/* Illustrated Mekong Mud-Free Concrete Eel Tank Cutaway Background */}
      {speciesGroup === 'eel' && (
        <img
          src={MEKONG_ASSETS.simCutaway}
          alt={
            lang === 'vi'
              ? 'Mặt cắt bể xi măng nuôi lươn không bùn Đồng bằng sông Cửu Long'
              : 'Illustrated 2D cutaway of mud-free concrete eel tank'
          }
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Animated Creatures, Pellets & Water Motion Layer */}
      <canvas ref={canvasRef} className="relative z-10 block h-full w-full" />

      {/* Top Perimeter Game HUD (World-first: leaves central visual stage wide open) */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="mekong-hud-dark rounded-xl px-3.5 py-2 text-xs font-semibold text-[#F5F8F3]">
          <span className="text-[#83C9B0]">{speciesLabel}</span>
          <span aria-hidden="true" className="mx-2 text-white/35">·</span>
          <span className="font-mono text-white tabular-nums">
            {t('sim.dayProgress', { current: state.day, total: state.totalDays })}
          </span>
        </div>

        <div className="mekong-hud-dark flex items-center gap-3 rounded-xl px-3.5 py-2 font-mono text-xs text-white tabular-nums">
          <span>
            {formatNumber(state.avgWeightG, lang, 1)} {t('common.g')}
          </span>
          <span aria-hidden="true" className="text-[#83C9B0]">·</span>
          <span>
            {formatNumber(state.biomassKg, lang, 1)} {t('common.kg')}
          </span>
          <span aria-hidden="true" className="hidden text-[#83C9B0] sm:inline">·</span>
          <span className="hidden text-[#D79560] sm:inline">
            {formatNumber(state.survivingAnimals, lang, 0)} {t('common.animals')}
          </span>
        </div>
      </div>

      {/* Direct Clickable In-Scene Equipment Hotspots */}
      {!activeEvent && (
        <>
          {onHotspotWater && (
            <button
              type="button"
              data-testid="sim-hotspot-water"
              onClick={onHotspotWater}
              className="mekong-hud-dark absolute top-[21%] left-3 z-20 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-[#F5F8F3] transition-transform duration-150 hover:scale-[1.03] hover:border-[#83C9B0] sm:left-5"
            >
              <Droplets className="h-3.5 w-3.5 text-[#83C9B0]" />
              <span>{t('sim.hotspotWater')}</span>
            </button>
          )}

          {onHotspotFeed && (
            <button
              type="button"
              data-testid="sim-hotspot-feed"
              disabled={calculating}
              onClick={onHotspotFeed}
              className="absolute top-[19%] right-3 z-20 inline-flex items-center gap-1.5 rounded-xl border border-[#F5F8F3]/30 bg-[#D79560] px-3.5 py-2 text-xs font-bold text-[#102F36] shadow-lg transition-transform duration-150 hover:scale-[1.03] hover:bg-[#E4A774] disabled:opacity-60 sm:right-5"
            >
              <Utensils className="h-3.5 w-3.5" />
              <span>{t('sim.hotspotFeed')}</span>
            </button>
          )}

          {onHotspotHarvest && state.day >= Math.round(state.totalDays * 0.5) && (
            <button
              type="button"
              onClick={onHotspotHarvest}
              className="mekong-hud-dark absolute right-3 bottom-3 z-20 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#83C9B0] transition-colors hover:bg-[#197E83] hover:text-white sm:right-5"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{t('sim.hotspotHarvest')}</span>
            </button>
          )}
        </>
      )}

      {/* Subtle Bottom-Left Interaction Cue */}
      {!activeEvent && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden rounded-lg bg-[#102F36]/75 px-3 py-1.5 text-[11px] text-[#F5F8F3]/85 sm:block">
          {t('sim.interactiveHint')}
        </div>
      )}

      {/* In-Scene Paused Decision Event Overlay */}
      {activeEvent && onResolveEvent && (
        <div
          role="region"
          aria-label={t('sim.decisionEventTitle')}
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#102F36]/72 p-4 backdrop-blur-[3px]"
        >
          <div className="max-h-full w-full max-w-xl space-y-3 overflow-y-auto rounded-2xl border border-[#D79560]/60 bg-[#F5F8F3] p-5 text-[#102F36] shadow-2xl">
            <div>
              <p className="font-mono text-xs font-semibold text-[#A65A22]">
                {t('sim.decisionEventTitle')} · {t('common.day')} {state.day}
              </p>
              <h3 className="mt-1 text-lg font-bold text-[#102F36]">
                {lang === 'vi' ? activeEvent.titleVi : activeEvent.titleEn}
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-[#102F36]/90">
              {lang === 'vi' ? activeEvent.descriptionVi : activeEvent.descriptionEn}
            </p>
            <p className="text-xs text-[#4A666B]">
              {lang === 'vi' ? activeEvent.noteVi : activeEvent.noteEn}
            </p>
            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              {activeEvent.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onResolveEvent(activeEvent, opt)}
                  className="flex flex-col items-start rounded-xl border border-[#102F36]/15 bg-white p-3.5 text-left transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
                >
                  <span className="text-xs font-bold text-[#102F36]">
                    {lang === 'vi' ? opt.labelVi : opt.labelEn}
                  </span>
                  <span className="mt-1 text-[11px] text-[#4A666B]">
                    {lang === 'vi' ? opt.effectSummaryVi : opt.effectSummaryEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
