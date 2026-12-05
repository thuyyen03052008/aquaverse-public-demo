import React, { useState } from 'react';
import { ArrowRight, EyeOff, MessageSquare, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useFarm } from '../../context/FarmContext';
import { AquiCompanion, AquiPortrait } from './AquiCompanion';

interface FloatingMentorCompanionProps {
  contextLabel?: string;
  suggestions?: string[];
}

/**
 * Optional, unobtrusive floating full-body AQUI companion inside AquaFarm & AquaSim.
 * - Gentle idle aquatic animation without blocking farm or simulation controls.
 * - Includes an explicit minimize/hide toggle with a discreet restore pill.
 * - Clicking AQUI opens a compact contextual helper or launches AquaMentor with active farm context.
 */
export function FloatingMentorCompanion({
  contextLabel,
  suggestions,
}: FloatingMentorCompanionProps) {
  const { t } = useLanguage();
  const { navigate, selectedUnit, selectedCycle } = useFarm();
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);

  const defaultSuggestions = suggestions ?? [
    t('mentor.suggest2'),
    t('mentor.suggest3'),
    t('mentor.suggest5'),
  ];

  const activeContext =
    contextLabel ??
    (selectedUnit
      ? `${selectedUnit.name}${selectedCycle ? ` · #${selectedCycle.id}` : ''}`
      : t('mentor.contextNone'));

  if (minimized) {
    return (
      <div className="fixed right-3 bottom-20 z-30 md:right-5 md:bottom-5">
        <button
          type="button"
          data-testid="aqui-floating-show"
          onClick={() => setMinimized(false)}
          aria-label={t('mentor.aquiShow')}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#83C9B0]/60 bg-[#102F36]/92 px-3 py-1.5 text-[11px] font-semibold text-[#F5F8F3] shadow-lg backdrop-blur-xs transition-colors hover:border-[#D79560] hover:bg-[#143B44]"
        >
          <AquiPortrait size="xs" />
          <span>{t('mentor.aquiName')}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed right-3 bottom-20 z-30 flex flex-col items-end md:right-5 md:bottom-5">
      {open && (
        <div
          role="dialog"
          aria-label={t('mentor.floatingTitle')}
          className="mb-2.5 w-[306px] overflow-hidden rounded-2xl border border-[#102F36]/20 bg-[#F5F8F3] shadow-2xl sm:w-[336px]"
        >
          <div className="flex items-center justify-between gap-3 bg-[#102F36] px-4 py-3 text-[#F5F8F3]">
            <div className="flex min-w-0 items-center gap-2.5">
              <AquiPortrait size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {t('mentor.floatingTitle')}
                </p>
                <p className="truncate text-[11px] text-[#83C9B0]">
                  {activeContext}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('common.close')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#83C9B0] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5 p-3.5">
            <p className="text-[11px] text-[#4A666B]">
              {t('mentor.floatingHint')}
            </p>
            <div className="space-y-1.5">
              {defaultSuggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('mentor', {
                      mentorAttachContext: true,
                      mentorPrefill: q,
                    });
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#102F36]/12 bg-white px-3 py-2 text-left text-xs text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
                >
                  <span className="line-clamp-2">{q}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#197E83]" />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('mentor', { mentorAttachContext: true });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#197E83] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#126166]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t('mentor.openFullChat')}
            </button>
          </div>
        </div>
      )}

      {/* Unobtrusive Full-Body Floating AQUI + Minimize Control */}
      <div className="relative flex items-end gap-1">
        <button
          type="button"
          data-testid="aqui-floating-hide"
          onClick={() => {
            setOpen(false);
            setMinimized(true);
          }}
          aria-label={t('mentor.aquiHide')}
          title={t('mentor.aquiHide')}
          className="mb-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#102F36]/20 bg-[#F5F8F3]/95 text-[#4A666B] shadow-sm transition-colors hover:border-[#197E83] hover:text-[#102F36]"
        >
          <EyeOff className="h-3 w-3" />
        </button>

        <button
          type="button"
          data-testid="aqui-floating-trigger"
          onClick={() => setOpen((v) => !v)}
          aria-label={t('mentor.floatingTitle')}
          aria-expanded={open}
          className="group relative flex flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <div className="drop-shadow-[0_6px_14px_rgba(16,47,54,0.32)] transition-transform duration-150 group-hover:scale-105">
            <AquiCompanion
              state={open ? 'greeting' : 'idle'}
              size="sm"
              interactive={false}
              label={t('mentor.floatingTitle')}
            />
          </div>
          <span className="-mt-1.5 rounded-full border border-[#83C9B0]/60 bg-[#102F36]/92 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#F5F8F3] shadow-md">
            {t('mentor.aquiName')}
          </span>
        </button>
      </div>
    </div>
  );
}
