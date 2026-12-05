import React from 'react';
import { Bot } from 'lucide-react';
import type { ScenarioRead } from '../../types/api';
import { useLanguage } from '../../context/LanguageContext';
import { formatNumber, formatVnd } from '../../i18n';

interface ScenarioComparisonProps {
  scenarios: ScenarioRead[];
  leftId: number | null;
  rightId: number | null;
  onSelectLeft: (id: number) => void;
  onSelectRight: (id: number) => void;
  onAskMentorExplain: (left: ScenarioRead, right: ScenarioRead) => void;
}

export function ScenarioComparison({
  scenarios,
  leftId,
  rightId,
  onSelectLeft,
  onSelectRight,
  onAskMentorExplain,
}: ScenarioComparisonProps) {
  const { lang, t } = useLanguage();

  if (scenarios.length < 2) {
    return (
      <div className="rounded-2xl border border-[#102F36]/12 bg-white p-8 text-center">
        <p className="text-sm text-[#4A666B]">{t('sim.noSavedScenarios')}</p>
      </div>
    );
  }

  const left = scenarios.find((s) => s.id === leftId) ?? scenarios[0];
  const right =
    scenarios.find((s) => s.id === rightId && s.id !== left.id) ??
    scenarios.find((s) => s.id !== left.id) ??
    scenarios[1];

  const rows: Array<{
    label: string;
    a: string;
    b: string;
    diff: string;
    diffNumeric: number;
  }> = [
    {
      label: t('sim.biomass'),
      a: `${formatNumber(left.results.harvest_biomass_kg, lang, 1)} kg`,
      b: `${formatNumber(right.results.harvest_biomass_kg, lang, 1)} kg`,
      diff: `${right.results.harvest_biomass_kg - left.results.harvest_biomass_kg >= 0 ? '+' : ''}${formatNumber(
        right.results.harvest_biomass_kg - left.results.harvest_biomass_kg,
        lang,
        1
      )} kg`,
      diffNumeric: right.results.harvest_biomass_kg - left.results.harvest_biomass_kg,
    },
    {
      label: t('sim.feedUsed'),
      a: `${formatNumber(left.results.estimated_feed_kg, lang, 1)} kg`,
      b: `${formatNumber(right.results.estimated_feed_kg, lang, 1)} kg`,
      diff: `${right.results.estimated_feed_kg - left.results.estimated_feed_kg >= 0 ? '+' : ''}${formatNumber(
        right.results.estimated_feed_kg - left.results.estimated_feed_kg,
        lang,
        1
      )} kg`,
      diffNumeric: left.results.estimated_feed_kg - right.results.estimated_feed_kg,
    },
    {
      label: t('sim.totalCost'),
      a: formatVnd(left.results.total_cost_vnd, lang),
      b: formatVnd(right.results.total_cost_vnd, lang),
      diff: `${right.results.total_cost_vnd - left.results.total_cost_vnd >= 0 ? '+' : ''}${formatVnd(
        right.results.total_cost_vnd - left.results.total_cost_vnd,
        lang
      )}`,
      diffNumeric: left.results.total_cost_vnd - right.results.total_cost_vnd,
    },
    {
      label: t('sim.estRevenue'),
      a: formatVnd(left.results.estimated_revenue_vnd, lang),
      b: formatVnd(right.results.estimated_revenue_vnd, lang),
      diff: `${right.results.estimated_revenue_vnd - left.results.estimated_revenue_vnd >= 0 ? '+' : ''}${formatVnd(
        right.results.estimated_revenue_vnd - left.results.estimated_revenue_vnd,
        lang
      )}`,
      diffNumeric: right.results.estimated_revenue_vnd - left.results.estimated_revenue_vnd,
    },
    {
      label: t('sim.estBalance'),
      a: formatVnd(left.results.estimated_balance_vnd, lang),
      b: formatVnd(right.results.estimated_balance_vnd, lang),
      diff: `${right.results.estimated_balance_vnd - left.results.estimated_balance_vnd >= 0 ? '+' : ''}${formatVnd(
        right.results.estimated_balance_vnd - left.results.estimated_balance_vnd,
        lang
      )}`,
      diffNumeric: right.results.estimated_balance_vnd - left.results.estimated_balance_vnd,
    },
    {
      label: t('sim.breakEven'),
      a: left.results.break_even_price_vnd_per_kg
        ? `${formatVnd(left.results.break_even_price_vnd_per_kg, lang)}/kg`
        : '—',
      b: right.results.break_even_price_vnd_per_kg
        ? `${formatVnd(right.results.break_even_price_vnd_per_kg, lang)}/kg`
        : '—',
      diff:
        left.results.break_even_price_vnd_per_kg && right.results.break_even_price_vnd_per_kg
          ? `${right.results.break_even_price_vnd_per_kg - left.results.break_even_price_vnd_per_kg >= 0 ? '+' : ''}${formatVnd(
              right.results.break_even_price_vnd_per_kg - left.results.break_even_price_vnd_per_kg,
              lang
            )}/kg`
          : '—',
      diffNumeric:
        (left.results.break_even_price_vnd_per_kg ?? 0) -
        (right.results.break_even_price_vnd_per_kg ?? 0),
    },
  ];

  return (
    <div className="space-y-5 rounded-2xl border border-[#102F36]/12 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="compare-left" className="mb-1 block text-xs font-semibold text-[#102F36]">
              {t('sim.compareLeft')}
            </label>
            <select
              id="compare-left"
              value={left.id}
              onChange={(e) => onSelectLeft(Number(e.target.value))}
              className="w-full rounded-lg border border-[#102F36]/20 bg-[#F5F8F3] px-3 py-2 text-sm font-medium text-[#102F36]"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="compare-right" className="mb-1 block text-xs font-semibold text-[#102F36]">
              {t('sim.compareRight')}
            </label>
            <select
              id="compare-right"
              value={right.id}
              onChange={(e) => onSelectRight(Number(e.target.value))}
              className="w-full rounded-lg border border-[#102F36]/20 bg-[#F5F8F3] px-3 py-2 text-sm font-medium text-[#102F36]"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onAskMentorExplain(left, right)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#102F36] px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#17414B]"
        >
          <Bot className="h-4 w-4 text-[#83C9B0]" />
          {t('sim.askMentorExplain')}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#102F36]/12 text-xs text-[#4A666B]">
              <th className="py-2.5 pr-4 font-semibold">{t('sim.reportAssumptions')} / KPI</th>
              <th className="py-2.5 px-4 font-semibold text-[#102F36]">{left.name}</th>
              <th className="py-2.5 px-4 font-semibold text-[#102F36]">{right.name}</th>
              <th className="py-2.5 pl-4 font-semibold text-[#197E83]">
                {t('sim.difference')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#102F36]/8">
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="py-3 pr-4 text-xs font-medium text-[#4A666B]">
                  {r.label}
                </td>
                <td className="py-3 px-4 font-mono text-xs text-[#102F36] tabular-nums">
                  {r.a}
                </td>
                <td className="py-3 px-4 font-mono text-xs text-[#102F36] tabular-nums">
                  {r.b}
                </td>
                <td
                  className={`py-3 pl-4 font-mono text-xs font-semibold tabular-nums ${
                    r.diffNumeric >= 0 ? 'text-[#197E83]' : 'text-[#B54B24]'
                  }`}
                >
                  {r.diff}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 border-t border-[#102F36]/10 pt-4 text-xs sm:grid-cols-2">
        {[left, right].map((sc) => (
          <div key={sc.id} className="rounded-xl bg-[#F5F8F3] p-4">
            <p className="font-semibold text-[#102F36]">{sc.name}</p>
            <p className="mt-1.5 font-mono text-[#4A666B] tabular-nums">
              {sc.assumptions.starting_avg_weight_g}g → {sc.assumptions.harvest_avg_weight_g}g ·{' '}
              {sc.assumptions.survival_percent}% · FCR {sc.assumptions.fcr_assumed} ·{' '}
              {formatVnd(sc.assumptions.selling_price_vnd_per_kg, lang)}/kg
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
