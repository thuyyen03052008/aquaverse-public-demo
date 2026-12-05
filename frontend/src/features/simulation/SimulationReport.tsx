import React from 'react';
import { AlertTriangle, RotateCcw, Save } from 'lucide-react';
import type { ScenarioAssumptions, ScenarioResult, SensitivityResponse } from '../../types/api';
import type { SimDecisionLog } from '../../types/domain';
import { useLanguage } from '../../context/LanguageContext';
import { formatNumber, formatVnd } from '../../i18n';

interface SimulationReportProps {
  speciesName: string;
  durationDays: number;
  assumptions: ScenarioAssumptions;
  result: ScenarioResult;
  decisionLogs: SimDecisionLog[];
  sensitivity: SensitivityResponse | null;
  onSaveScenario: () => void;
  onRestart: () => void;
}

export function SimulationReport({
  speciesName,
  durationDays,
  assumptions,
  result,
  decisionLogs,
  sensitivity,
  onSaveScenario,
  onRestart,
}: SimulationReportProps) {
  const { lang, t } = useLanguage();

  return (
    <div className="space-y-6 rounded-2xl border border-[#102F36]/15 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#102F36]/10 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#197E83]">
            {speciesName} · {durationDays} {t('common.days')}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[#102F36]">
            {t('sim.reportTitle')}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSaveScenario}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#197E83] px-4 text-xs font-semibold text-white hover:bg-[#126166]"
          >
            <Save className="h-4 w-4" />
            {t('sim.saveScenario')}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#102F36]/15 bg-white px-4 text-xs font-semibold text-[#102F36] hover:bg-[#EDF5F0]"
          >
            <RotateCcw className="h-4 w-4" />
            {t('sim.resetSim')}
          </button>
        </div>
      </div>

      {/* Prominent Mandatory Disclaimer */}
      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-[#D79560]/60 bg-[#F3EFE4] px-4 py-3.5 text-sm text-[#5A3F1B]"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B96A2D]" />
        <p className="font-semibold leading-snug">{t('sim.warningBanner')}</p>
      </div>

      {/* Final Modeled Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-4">
          <p className="text-xs text-[#4A666B]">{t('sim.biomass')}</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#102F36] tabular-nums">
            {formatNumber(result.harvest_biomass_kg, lang, 1)} kg
          </p>
          <p className="mt-0.5 text-xs text-[#4A666B] tabular-nums">
            {formatNumber(result.expected_surviving_animals, lang, 0)} /{' '}
            {formatNumber(result.stocked_count, lang, 0)} {t('common.animals')}
          </p>
        </div>
        <div className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-4">
          <p className="text-xs text-[#4A666B]">{t('sim.feedUsed')}</p>
          <p className="mt-1 font-mono text-xl font-bold text-[#102F36] tabular-nums">
            {formatNumber(result.estimated_feed_kg, lang, 1)} kg
          </p>
          <p className="mt-0.5 text-xs text-[#4A666B] tabular-nums">
            {formatVnd(result.feed_cost_vnd, lang)}
          </p>
        </div>
        <div className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-4">
          <p className="text-xs text-[#4A666B]">{t('sim.totalCost')}</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#102F36] tabular-nums">
            {formatVnd(result.total_cost_vnd, lang)}
          </p>
          <p className="mt-0.5 text-xs text-[#4A666B] tabular-nums">
            {t('sim.breakEven')}:{' '}
            {result.break_even_price_vnd_per_kg
              ? `${formatVnd(result.break_even_price_vnd_per_kg, lang)}/kg`
              : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[#197E83]/30 bg-[#EDF5F0] p-4">
          <p className="text-xs font-semibold text-[#197E83]">{t('sim.estBalance')}</p>
          <p
            className={`mt-1 font-mono text-lg font-bold tabular-nums ${
              result.estimated_balance_vnd >= 0 ? 'text-[#102F36]' : 'text-[#B54B24]'
            }`}
          >
            {formatVnd(result.estimated_balance_vnd, lang)}
          </p>
          <p className="mt-0.5 text-xs text-[#4A666B] tabular-nums">
            {t('sim.estRevenue')}: {formatVnd(result.estimated_revenue_vnd, lang)}
          </p>
        </div>
      </div>

      {/* Decisions & Sensitivity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-[#102F36]/10 p-4">
          <h3 className="text-sm font-bold text-[#102F36]">
            {t('sim.reportDecisions')}
          </h3>
          {decisionLogs.length === 0 ? (
            <p className="text-xs text-[#4A666B]">{t('common.noData')}</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {decisionLogs.map((log, i) => (
                <li
                  key={i}
                  className="rounded-lg bg-[#F5F8F3] px-3 py-2.5 text-[#102F36]"
                >
                  <span className="font-mono font-semibold text-[#197E83]">
                    {t('common.day')} {log.day}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold">
                    {lang === 'vi' ? log.eventTitleVi : log.eventTitleEn}
                  </span>
                  <p className="mt-0.5 text-[#4A666B]">
                    → {lang === 'vi' ? log.choiceLabelVi : log.choiceLabelEn}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-[#102F36]/10 p-4">
          <h3 className="text-sm font-bold text-[#102F36]">
            {t('sim.sensitivityTitle')}
          </h3>
          <p className="text-xs text-[#4A666B]">{t('sim.sensitivityNote')}</p>
          {sensitivity ? (
            <div className="space-y-2 text-xs">
              {sensitivity.factors.map((f) => {
                const factorLabel =
                  lang === 'vi'
                    ? f.label_vi
                    : f.parameter === 'selling_price_vnd_per_kg'
                      ? 'Selling Price'
                      : f.parameter === 'survival_percent'
                        ? 'Expected Survival'
                        : f.parameter === 'fcr_assumed'
                          ? 'Assumed FCR'
                          : f.parameter === 'feed_price_vnd_per_kg'
                            ? 'Feed Price'
                            : f.parameter === 'harvest_avg_weight_g'
                              ? 'Target Harvest Weight'
                              : f.label_vi;
                return (
                  <div
                    key={f.parameter}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#F5F8F3] px-3 py-2"
                  >
                    <span className="font-medium text-[#102F36]">{factorLabel}</span>
                    <span className="font-mono tabular-nums text-[#4A666B]">
                      {f.lower_delta_vnd >= 0 ? '+' : ''}
                      {formatNumber(f.lower_delta_vnd / 1_000_000, lang, 2)}M /{' '}
                      {f.upper_delta_vnd >= 0 ? '+' : ''}
                      {formatNumber(f.upper_delta_vnd / 1_000_000, lang, 2)}M VND
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#4A666B]">{t('common.noData')}</p>
          )}
        </div>
      </div>

      {/* Assumptions & Limitations */}
      <div className="grid gap-4 border-t border-[#102F36]/10 pt-5 text-xs text-[#4A666B] md:grid-cols-2">
        <div>
          <h3 className="font-bold text-[#102F36]">{t('sim.reportAssumptions')}</h3>
          <p className="mt-1.5 font-mono leading-relaxed tabular-nums">
            {assumptions.starting_avg_weight_g}g → {assumptions.harvest_avg_weight_g}g ·{' '}
            {t('sim.survivalShort')}: {assumptions.survival_percent}% · FCR:{' '}
            {assumptions.fcr_assumed} · {formatVnd(assumptions.feed_price_vnd_per_kg, lang)}/kg ·{' '}
            {formatVnd(assumptions.selling_price_vnd_per_kg, lang)}/kg
          </p>
        </div>
        <div>
          <h3 className="font-bold text-[#102F36]">{t('sim.reportLimitations')}</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 leading-relaxed">
            <li>{t('sim.reportLimitation1')}</li>
            <li>{t('sim.reportLimitation2')}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
