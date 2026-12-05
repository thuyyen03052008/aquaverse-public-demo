import React from 'react';
import {
  Compass,
  Map as MapIcon,
  Sliders,
  Bot,
  FileText,
  UserCircle2,
} from 'lucide-react';
import type { RouteId } from '../types/domain';
import { useLanguage } from '../context/LanguageContext';
import { useFarm } from '../context/FarmContext';
import { useAuth } from '../context/AuthContext';
import { AquaverseMark } from './SpeciesArtwork';
import { LanguageSwitcher } from './LanguageSwitcher';

const NAV_ITEMS: Array<{
  id: RouteId;
  labelKey: 'nav.home' | 'nav.farm' | 'nav.simulation' | 'nav.mentor' | 'nav.passport';
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', labelKey: 'nav.home', icon: Compass },
  { id: 'farm', labelKey: 'nav.farm', icon: MapIcon },
  { id: 'simulation', labelKey: 'nav.simulation', icon: Sliders },
  { id: 'mentor', labelKey: 'nav.mentor', icon: Bot },
  { id: 'passport', labelKey: 'nav.passport', icon: FileText },
];

export function Navigation() {
  const { t } = useLanguage();
  const { route, navigate, selectedFarm, selectedUnit, selectedCycle } = useFarm();
  const { mode, user, setAccountModalOpen } = useAuth();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#102F36]/12 bg-[#F5F8F3]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 md:h-16 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex shrink-0 items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-2"
          >
            <AquaverseMark className="h-7 w-7 shrink-0" />
            <span className="text-base font-bold tracking-tight text-[#102F36] sm:text-lg">
              {t('brand.name')}
            </span>
          </button>

          {/* Zone 2: 5 Single-Line Primary Nav Links (Desktop) */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 md:flex lg:gap-8"
          >
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                    active
                      ? 'font-semibold text-[#102F36]'
                      : 'text-[#4A666B] hover:text-[#102F36]'
                  }`}
                >
                  {t(item.labelKey)}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-[2.5px] rounded-full bg-[#197E83]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: VI|EN Switcher + Account/Mode Control */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#102F36]/15 bg-white px-3 text-xs font-semibold text-[#102F36] whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[#197E83] hover:bg-[#EDF5F0]"
            >
              <UserCircle2 className="h-4 w-4 text-[#197E83]" />
              <span className="hidden max-w-[130px] truncate sm:inline">
                {mode === 'preview'
                  ? t('mode.preview')
                  : user?.display_name ?? t('auth.signIn')}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Quiet contextual strip on workspace pages (zero-pill typography) */}
      {route !== 'home' && (
        <div className="border-b border-[#102F36]/8 bg-[#EDF5F0]/85">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-1.5 text-xs text-[#102F36] sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#102F36]">
                {t('common.activeContext')}:
              </span>
              <span>{selectedFarm ? selectedFarm.name : t('common.noFarmSelected')}</span>
              {selectedUnit && (
                <>
                  <span aria-hidden="true" className="text-[#4A666B]">/</span>
                  <span className="font-medium text-[#197E83]">{selectedUnit.name}</span>
                </>
              )}
              {selectedCycle && (
                <>
                  <span aria-hidden="true" className="text-[#4A666B]">/</span>
                  <span className="font-mono tabular-nums text-[#4A666B]">
                    #{selectedCycle.id}
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="text-xs font-medium text-[#126166] underline-offset-2 hover:underline"
            >
              {mode === 'preview' ? t('mode.previewBadge') : t('mode.connectedBadge')}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (<= 64px height, >= 44px touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#102F36]/12 bg-[#F5F8F3]/98 px-1 pb-safe backdrop-blur-md md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1 text-[11px] font-medium transition-colors ${
                  active ? 'font-semibold text-[#197E83]' : 'text-[#4A666B]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
