import React, { useState } from 'react';
import { ArrowRight, Play, Compass } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useFarm } from '../../context/FarmContext';
import { useAuth } from '../../context/AuthContext';
import { MEKONG_ASSETS } from '../../assets/mekongAssets';

export function UnderwaterHeroScene() {
  const { lang, t } = useLanguage();
  const { navigate } = useFarm();
  const { mode } = useAuth();
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 14, y: ny * 8 });
  };

  return (
    <section
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative overflow-hidden bg-[#102F36] text-[#F5F8F3]"
    >
      {/* Full-bleed illustrated Mekong Delta 2.5D aquaculture world panorama */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <img
          src={MEKONG_ASSETS.heroWorld}
          alt={
            lang === 'vi'
              ? 'Toàn cảnh thế giới nuôi thủy sản Đồng bằng sông Cửu Long'
              : 'Illustrated Mekong Delta 2.5D aquaculture farm world'
          }
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-right will-change-transform"
          style={{
            transform: `scale(1.06) translate3d(${parallax.x * -0.75}px, ${parallax.y * -0.6}px, 0)`,
            transition: 'transform 220ms ease-out',
          }}
        />

        {/* Warm sunlight shimmer & living ambient river glint over the water zones */}
        <svg
          viewBox="0 0 1440 660"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id="mekongSunGlow" cx="78%" cy="18%" r="44%">
              <stop offset="0%" stopColor="#F5D79E" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#D79560" stopOpacity="0.10" />
              <stop offset="100%" stopColor="#102F36" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="mekongWaterShimmer" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#83C9B0" stopOpacity="0" />
              <stop offset="50%" stopColor="#F5F8F3" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#83C9B0" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect
            width="1440"
            height="660"
            fill="url(#mekongSunGlow)"
            className="animate-mekong-sun"
          />
          {/* Subtle animated sunlight ripples on pond & tanks */}
          <g className="animate-aqua-swim-slow" opacity="0.55">
            <rect x="875" y="425" width="76" height="2.4" rx="1.2" fill="url(#mekongWaterShimmer)" />
            <rect x="970" y="458" width="92" height="2.2" rx="1.1" fill="url(#mekongWaterShimmer)" />
            <rect x="1140" y="340" width="64" height="2.2" rx="1.1" fill="url(#mekongWaterShimmer)" />
          </g>
          <g className="animate-aqua-swim-left" opacity="0.45">
            <rect x="750" y="330" width="68" height="2" rx="1" fill="url(#mekongWaterShimmer)" />
            <rect x="1030" y="510" width="84" height="2.2" rx="1.1" fill="url(#mekongWaterShimmer)" />
          </g>
        </svg>

        {/* Seamless horizontal contrast scrim absorbing the left vignette completely */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(94deg, rgba(16,47,54,0.98) 0%, rgba(16,47,54,0.95) 26%, rgba(16,47,54,0.78) 40%, rgba(16,47,54,0.34) 56%, rgba(16,47,54,0.06) 76%, rgba(16,47,54,0.12) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-24"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,47,54,0) 0%, rgba(16,47,54,0.52) 100%)',
          }}
        />
      </div>

      {/* Foreground Hero Content — clean, spacious, world-first */}
      <div className="relative z-10 mx-auto flex min-h-[560px] max-w-[1440px] flex-col justify-between px-4 py-14 sm:px-6 md:min-h-[640px] md:py-20">
        <div className="my-auto max-w-xl space-y-6">
          <p className="text-sm font-medium tracking-wide text-[#83C9B0]">
            {t('brand.tagline')} ·{' '}
            {mode === 'preview' ? t('mode.preview') : t('mode.connected')}
          </p>

          <h1
            className="text-3xl font-bold leading-[1.12] tracking-tight text-white drop-shadow-xs sm:text-5xl"
            style={{ textWrap: 'balance' }}
          >
            {t('home.heroTitle')}
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-[#F5F8F3]/90 sm:text-lg">
            {t('home.heroSubtitle')}
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => navigate('farm')}
              className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-[#197E83] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#102F36]/45 transition-all duration-150 hover:bg-[#1E9298] whitespace-nowrap"
            >
              <Compass className="h-4 w-4 text-[#83C9B0]" />
              {t('home.ctaFarm')}
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('simulation', { simMode: 'new_trial' })}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#83C9B0]/45 bg-[#102F36]/75 px-6 py-3 text-sm font-semibold text-[#F5F8F3] backdrop-blur-sm transition-colors duration-150 hover:border-[#83C9B0] hover:bg-[#102F36]/95 whitespace-nowrap"
            >
              <Play className="h-4 w-4 text-[#D79560]" />
              {t('home.ctaSim')}
            </button>
          </div>
        </div>

        {/* Minimal grounded world waypoint strip at bottom edge */}
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-4 text-xs text-[#F5F8F3]/80">
          <span className="font-semibold text-[#83C9B0]">Mekong Living World</span>
          <span>
            {lang === 'vi'
              ? 'Bể lươn không bùn · Ao cá rô phi · Ao bạt tôm thẻ · Lồng bè cá tra'
              : 'Mud-free Eel Tanks · Tilapia Ponds · Lined Shrimp Ponds · River Cages'}
          </span>
        </div>
      </div>
    </section>
  );
}
