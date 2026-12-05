import React, { useEffect, useRef } from 'react';
import {
  Utensils,
  Droplets,
  Scale,
  Wallet,
  Wrench,
  Sliders,
  Plus,
  X,
} from 'lucide-react';
import type { FarmMapUnit } from '../../types/api';
import type { CycleJournalBundle } from '../../api/journals';
import { useLanguage } from '../../context/LanguageContext';
import { useFarm } from '../../context/FarmContext';
import { daysSince, formatDate, formatNumber, formatVnd } from '../../i18n';
import { MEKONG_ASSETS } from '../../assets/mekongAssets';
import type { JournalActionType } from './FarmUnitPanel';

interface TankInspectionSceneProps {
  open: boolean;
  unit: FarmMapUnit | null;
  bundle: CycleJournalBundle | null;
  onClose: () => void;
  onOpenJournalAction: (action: JournalActionType) => void;
  onOpenStartCycle: () => void;
}

/**
 * Interactive 2D Tank / Pond Close-Up Inspection Scene.
 * Layers illustrated Mekong culture environments with animated anatomical creatures
 * and real recorded metrics for the selected unit.
 */
export function TankInspectionScene({
  open,
  unit,
  bundle,
  onClose,
  onOpenJournalAction,
  onOpenStartCycle,
}: TankInspectionSceneProps) {
  const { lang, t } = useLanguage();
  const { navigate, speciesCatalog } = useFarm();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const cycle = unit?.latest_cycle ?? null;
  const species = cycle
    ? speciesCatalog.find((s) => s.id === cycle.species_id) ?? null
    : null;
  const speciesGroup = species?.group_id ?? 'eel';
  const speciesDisplay = species
    ? lang === 'vi'
      ? species.common_name_vi
      : species.common_name_en
    : cycle?.species_id ?? '';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Animated anatomical creatures inside the close-up water column
  useEffect(() => {
    if (!open || !unit || !cycle) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const count = Math.min(12, Math.max(5, Math.round(cycle.stocked_count / 160)));
    const creatures = Array.from({ length: count }, (_, i) => ({
      x: 90 + ((i * 83) % 580),
      y:
        speciesGroup === 'shrimp_prawn'
          ? 275 + (i % 4) * 16
          : 155 + ((i * 41) % 145),
      vx: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.16),
      vy: ((i % 3) - 1) * 0.14,
      phase: i * 1.15,
      scale: 0.85 + (i % 3) * 0.14,
    }));

    const bubbles = Array.from({ length: 14 }, (_, i) => ({
      x: 70 + ((i * 59) % 620),
      y: 120 + ((i * 37) % 210),
      r: 2 + (i % 3),
      speed: 0.35 + (i % 4) * 0.14,
    }));

    let frame = 0;
    let rafId = 0;

    const drawEel = (
      x: number,
      y: number,
      facingRight: boolean,
      phase: number,
      scale: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      if (!facingRight) ctx.scale(-1, 1);
      ctx.scale(scale, scale);

      const segments = 9;
      const pts: Array<{ x: number; y: number }> = [];
      for (let s = 0; s < segments; s++) {
        const px = 28 - s * 7.2;
        const py = Math.sin(phase - s * 0.65) * (2.2 + s * 0.48);
        pts.push({ x: px, y: py });
      }

      // Dorsal olive-amber body
      for (let s = 0; s < segments - 1; s++) {
        const p1 = pts[s];
        const p2 = pts[s + 1];
        const radius = Math.max(1.8, 5.2 - s * 0.42);
        ctx.strokeStyle = s < 3 ? '#A67A39' : '#856430';
        ctx.lineWidth = radius * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();

        // Warm golden underside highlight
        ctx.strokeStyle = '#E8CB87';
        ctx.lineWidth = Math.max(1, radius * 0.72);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y + radius * 0.38);
        ctx.lineTo(p2.x, p2.y + radius * 0.38);
        ctx.stroke();
      }

      // Recognizable head, eye & gill fold
      const head = pts[0];
      ctx.fillStyle = '#9D7438';
      ctx.beginPath();
      ctx.ellipse(head.x + 3, head.y, 7.5, 4.7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#102F36';
      ctx.beginPath();
      ctx.arc(head.x + 5.8, head.y - 1.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5F8F3';
      ctx.beginPath();
      ctx.arc(head.x + 6.3, head.y - 1.8, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawFish = (
      x: number,
      y: number,
      facingRight: boolean,
      phase: number,
      scale: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      if (!facingRight) ctx.scale(-1, 1);
      ctx.scale(scale, scale);
      const wag = Math.sin(phase * 1.4) * 4.5;

      // Tail fin
      ctx.fillStyle = '#338C8B';
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-27, -10 + wag * 0.4);
      ctx.lineTo(-23, wag * 0.2);
      ctx.lineTo(-27, 10 + wag * 0.4);
      ctx.closePath();
      ctx.fill();

      // Dorsal fin
      ctx.fillStyle = '#257376';
      ctx.beginPath();
      ctx.moveTo(-8, -9);
      ctx.quadraticCurveTo(2, -16, 10, -8);
      ctx.closePath();
      ctx.fill();

      // Body
      const grad = ctx.createLinearGradient(0, -11, 0, 11);
      grad.addColorStop(0, '#197E83');
      grad.addColorStop(0.6, '#65B9AE');
      grad.addColorStop(1, '#DCEFE7');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eye
      ctx.fillStyle = '#D79560';
      ctx.beginPath();
      ctx.arc(10.5, -2.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#102F36';
      ctx.beginPath();
      ctx.arc(10.8, -2.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawShrimp = (
      x: number,
      y: number,
      facingRight: boolean,
      phase: number,
      scale: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      if (!facingRight) ctx.scale(-1, 1);
      ctx.scale(scale, scale);

      // Antennae
      ctx.strokeStyle = '#F2C19E';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(13, -2);
      ctx.quadraticCurveTo(24, -10 + Math.sin(phase) * 2, 32, -8);
      ctx.moveTo(13, 0);
      ctx.quadraticCurveTo(22, -2, 30, 3);
      ctx.stroke();

      // Segmented curved body
      ctx.fillStyle = '#DE845A';
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Walking legs
      ctx.strokeStyle = '#102F36';
      ctx.lineWidth = 1;
      for (let l = -4; l <= 7; l += 3.5) {
        const step = Math.sin(phase * 1.8 + l) * 2.5;
        ctx.beginPath();
        ctx.moveTo(l, 4);
        ctx.lineTo(l + step, 10);
        ctx.stroke();
      }

      // Eye
      ctx.fillStyle = '#102F36';
      ctx.beginPath();
      ctx.arc(11, -2.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const render = () => {
      frame += 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Gentle underwater sunbeams
      ctx.save();
      const rayGrad = ctx.createLinearGradient(0, 75, 0, h);
      rayGrad.addColorStop(0, 'rgba(245, 248, 243, 0.14)');
      rayGrad.addColorStop(1, 'rgba(131, 201, 176, 0)');
      ctx.fillStyle = rayGrad;
      for (let r = 0; r < 3; r++) {
        const rx = 140 + r * 200 + Math.sin(frame * 0.012 + r) * 14;
        ctx.beginPath();
        ctx.moveTo(rx, 80);
        ctx.lineTo(rx + 60, 80);
        ctx.lineTo(rx + 125, h);
        ctx.lineTo(rx + 25, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Rising micro-bubbles
      for (const b of bubbles) {
        if (!prefersReduced) {
          b.y -= b.speed;
          if (b.y < 105) b.y = h - 24;
        }
        ctx.strokeStyle = 'rgba(220, 245, 236, 0.55)';
        ctx.fillStyle = 'rgba(245, 248, 243, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x + Math.sin(frame * 0.04 + b.y * 0.05) * 3, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Animated creatures
      for (const c of creatures) {
        if (!prefersReduced) {
          c.x += c.vx;
          c.y += c.vy;
          c.phase += 0.085;
          if (c.x < 75 || c.x > w - 75) c.vx *= -1;
          const minY = speciesGroup === 'shrimp_prawn' ? 255 : 135;
          const maxY = h - 38;
          if (c.y < minY || c.y > maxY) c.vy *= -1;
        }
        if (speciesGroup === 'eel') {
          drawEel(c.x, c.y, c.vx >= 0, c.phase, c.scale);
        } else if (speciesGroup === 'shrimp_prawn') {
          drawShrimp(c.x, c.y, c.vx >= 0, c.phase, c.scale);
        } else {
          drawFish(c.x, c.y, c.vx >= 0, c.phase, c.scale);
        }
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [open, unit, cycle, speciesGroup]);

  if (!open || !unit) return null;

  const latestFeeding = bundle?.feedings[bundle.feedings.length - 1] ?? null;
  const latestWater = bundle?.waters[bundle.waters.length - 1] ?? null;
  const latestGrowth = bundle?.growths[bundle.growths.length - 1] ?? null;
  const isTank =
    unit.unit_type === 'tank' || unit.culture_system_id === 'mudfree_tank';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${t('farm.closeUpTitle')} — ${unit.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102F36]/70 p-3 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#83C9B0]/30 bg-[#F5F8F3] shadow-2xl">
        {/* Top Close-Up Header */}
        <div className="flex items-center justify-between gap-4 bg-[#102F36] px-5 py-3.5 text-[#F5F8F3]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-bold text-[#83C9B0]">
                {unit.name}
              </span>
              <span aria-hidden="true" className="text-white/35">·</span>
              <h2 className="truncate text-base font-semibold text-white">
                {t('farm.closeUpTitle')}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#F5F8F3]/75">
              {cycle
                ? `${speciesDisplay} · ${t('farm.stockingDay', { day: daysSince(cycle.start_date) })} · ${formatNumber(cycle.stocked_count, lang, 0)} ${t('common.animals')}`
                : t('farm.noActiveCycle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-[#F5F8F3] transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Main Illustrated 2D Cutaway Scene + Recorded Metrics */}
        <div className="overflow-y-auto">
          <div className="relative aspect-[16/9] max-h-[420px] w-full overflow-hidden bg-[#102F36]">
            {isTank ? (
              <img
                src={MEKONG_ASSETS.simCutaway}
                alt={`${unit.name} cutaway`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background:
                    unit.unit_type === 'cage'
                      ? 'linear-gradient(180deg, #CBE8DE 0%, #9BD2C6 22%, #197E83 25%, #125E66 72%, #0D3841 100%)'
                      : 'linear-gradient(180deg, #DCE7D4 0%, #B8CCA8 22%, #2B7E78 26%, #18575A 76%, #574B36 100%)',
                }}
              />
            )}

            {/* Animated anatomical creatures canvas overlay */}
            {cycle && (
              <canvas
                ref={canvasRef}
                width={760}
                height={360}
                className="pointer-events-none absolute inset-0 h-full w-full"
              />
            )}

            {/* Empty unit notice inside scene */}
            {!cycle && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#102F36]/55 p-6 text-center text-white backdrop-blur-[2px]">
                <p className="max-w-md text-sm font-medium">
                  {t('farm.closeUpEmptyWater')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenStartCycle();
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#197E83] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E9298]"
                >
                  <Plus className="h-4 w-4" />
                  {t('farm.startNewCycle')}
                </button>
              </div>
            )}

            {/* Floating Compact Real-Data HUD Strip (Bottom of Close-Up Scene) */}
            {cycle && (
              <div className="absolute inset-x-3 bottom-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="mekong-hud-dark rounded-xl px-3 py-2 text-[#F5F8F3]">
                  <p className="text-[10px] text-[#83C9B0]">{t('journal.latestWater')}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {latestWater
                      ? `${latestWater.temperature_c ?? '—'}°C · pH ${latestWater.ph ?? '—'} · DO ${latestWater.dissolved_oxygen_mg_l ?? '—'}`
                      : t('common.noData')}
                  </p>
                </div>
                <div className="mekong-hud-dark rounded-xl px-3 py-2 text-[#F5F8F3]">
                  <p className="text-[10px] text-[#83C9B0]">{t('journal.totalFeed')}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {bundle
                      ? `${formatNumber(bundle.summary.feed_total_kg, lang, 1)} kg`
                      : '—'}
                  </p>
                </div>
                <div className="mekong-hud-dark rounded-xl px-3 py-2 text-[#F5F8F3]">
                  <p className="text-[10px] text-[#83C9B0]">{t('journal.latestGrowth')}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {latestGrowth
                      ? `${formatNumber(latestGrowth.avg_weight_g, lang, 1)} g`
                      : t('common.noData')}
                  </p>
                </div>
                <div className="mekong-hud-dark rounded-xl px-3 py-2 text-[#F5F8F3]">
                  <p className="text-[10px] text-[#83C9B0]">{t('journal.totalExpenses')}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {bundle
                      ? formatVnd(bundle.summary.recorded_expenses_vnd, lang)
                      : '—'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Action Bar & Honest Provenance Note */}
          <div className="space-y-3 border-t border-[#102F36]/10 bg-white p-5">
            {cycle && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenJournalAction('feeding')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#197E83] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#126166]"
                >
                  <Utensils className="h-3.5 w-3.5" />
                  {t('journal.recordFeeding')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenJournalAction('water')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-[#F5F8F3] px-3.5 py-2 text-xs font-semibold text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
                >
                  <Droplets className="h-3.5 w-3.5 text-[#197E83]" />
                  {t('journal.recordWater')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenJournalAction('growth')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#102F36] transition-colors hover:bg-[#EDF5F0]"
                >
                  <Scale className="h-3.5 w-3.5 text-[#197E83]" />
                  {t('journal.recordGrowth')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenJournalAction('expense')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#102F36] transition-colors hover:bg-[#EDF5F0]"
                >
                  <Wallet className="h-3.5 w-3.5 text-[#197E83]" />
                  {t('journal.recordExpense')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenJournalAction('care')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3.5 py-2 text-xs font-medium text-[#102F36] transition-colors hover:bg-[#EDF5F0]"
                >
                  <Wrench className="h-3.5 w-3.5 text-[#197E83]" />
                  {t('journal.recordCare')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('simulation', { simMode: 'from_farm_cycle' });
                  }}
                  className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#102F36] px-4 py-2 text-xs font-semibold text-[#83C9B0] transition-colors hover:bg-[#17414B]"
                >
                  <Sliders className="h-3.5 w-3.5" />
                  {t('journal.openSim')}
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4A666B]">
              <span>{t('farm.closeUpWaterNote')}</span>
              {latestFeeding && (
                <span className="font-mono tabular-nums">
                  {t('journal.latestFeeding')}: {formatNumber(latestFeeding.amount_kg, lang, 2)} kg ({formatDate(latestFeeding.recorded_on, lang)})
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
