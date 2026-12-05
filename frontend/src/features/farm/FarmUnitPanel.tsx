import React, { useEffect, useState } from 'react';
import {
  Utensils,
  Droplets,
  Scale,
  Wallet,
  Wrench,
  Sliders,
  Bot,
  FileText,
  Pencil,
  Plus,
  Eye,
  X,
} from 'lucide-react';
import type { FarmMapUnit } from '../../types/api';
import { loadCycleJournal, type CycleJournalBundle } from '../../api/journals';
import { useAuth } from '../../context/AuthContext';
import { useFarm } from '../../context/FarmContext';
import { useLanguage } from '../../context/LanguageContext';
import { daysSince, formatDate, formatNumber, formatVnd } from '../../i18n';
import { SpeciesIllustration } from '../../components/SpeciesArtwork';
import { ErrorPanel, LoadingPanel } from '../../components/UiPrimitives';

export type JournalActionType =
  | 'feeding'
  | 'water'
  | 'growth'
  | 'expense'
  | 'care';

interface FarmUnitPanelProps {
  unit: FarmMapUnit | null;
  onOpenJournalAction: (action: JournalActionType) => void;
  onOpenEditUnit: () => void;
  onOpenStartCycle: () => void;
  onOpenCloseUp?: () => void;
  onCloseDrawer?: () => void;
  onBundleLoaded?: (bundle: CycleJournalBundle | null) => void;
}

export function FarmUnitPanel({
  unit,
  onOpenJournalAction,
  onOpenEditUnit,
  onOpenStartCycle,
  onOpenCloseUp,
  onCloseDrawer,
  onBundleLoaded,
}: FarmUnitPanelProps) {
  const { lang, t } = useLanguage();
  const { mode, formatApiError } = useAuth();
  const { navigate, speciesCatalog, journalRevision } = useFarm();

  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
  const [bundle, setBundle] = useState<CycleJournalBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cycle = unit?.latest_cycle ?? null;

  useEffect(() => {
    if (!cycle) {
      setBundle(null);
      onBundleLoaded?.(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    loadCycleJournal(mode, cycle.id)
      .then((res) => {
        if (active) {
          setBundle(res);
          onBundleLoaded?.(res);
        }
      })
      .catch((err) => {
        if (active) setError(formatApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, cycle?.id, journalRevision, formatApiError, onBundleLoaded]);

  if (!unit) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-[#102F36]/12 bg-white p-6 text-center">
        <p className="text-sm text-[#4A666B]">{t('farm.selectUnitHint')}</p>
      </div>
    );
  }

  const species = cycle
    ? speciesCatalog.find((s) => s.id === cycle.species_id)
    : null;
  const speciesDisplay = species
    ? lang === 'vi'
      ? species.common_name_vi
      : species.common_name_en
    : cycle?.species_id ?? '';

  const systemLabel =
    unit.culture_system_id === 'mudfree_tank'
      ? t('farm.systemMudfree')
      : t('farm.systemGeneric');

  const latestFeeding = bundle?.feedings[bundle.feedings.length - 1] ?? null;
  const latestWater = bundle?.waters[bundle.waters.length - 1] ?? null;
  const latestGrowth = bundle?.growths[bundle.growths.length - 1] ?? null;

  const statusLabel = cycle
    ? cycle.status === 'active'
      ? t('farm.statusActive')
      : cycle.status === 'harvesting'
        ? t('farm.statusHarvesting')
        : cycle.status === 'completed'
          ? t('farm.statusCompleted')
          : t('farm.statusArchived')
    : '';

  return (
    <aside
      aria-label={unit.name}
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#102F36]/15 bg-[#F5F8F3] shadow-xl"
    >
      {/* Unit Header */}
      <div className="border-b border-[#102F36]/10 bg-[#102F36] px-5 py-4 text-[#F5F8F3]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white">
              {unit.name} — {systemLabel}
            </h2>
            {cycle && (
              <p className="mt-1 text-xs text-[#F5F8F3]/80">
                <span>{speciesDisplay}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {t('farm.stockingDay', { day: daysSince(cycle.start_date) })}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-medium text-[#83C9B0]">{statusLabel}</span>
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenEditUnit}
              aria-label={`${t('common.edit')} ${unit.name}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-[#F5F8F3] transition-colors hover:bg-white/20"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label={t('common.close')}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-[#F5F8F3] transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {cycle && species && (
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
            <div>
              <p className="text-[#83C9B0]">{t('farm.stockedCount')}</p>
              <p className="font-mono text-base font-semibold text-white tabular-nums">
                {formatNumber(cycle.stocked_count, lang, 0)} {t('common.animals')}
              </p>
            </div>
            <SpeciesIllustration group={species.group_id} className="h-9 w-16" />
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-white p-4">
        {onOpenCloseUp && (
          <button
            type="button"
            onClick={onOpenCloseUp}
            className="flex w-full min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#197E83]/35 bg-[#EDF5F0] px-3 py-2 text-xs font-semibold text-[#102F36] transition-colors hover:bg-[#DCEFE7]"
          >
            <Eye className="h-4 w-4 text-[#197E83]" />
            {t('farm.inspectUnit')}
          </button>
        )}

        {!cycle ? (
          <div className="space-y-4 rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-5 text-center">
            <p className="text-sm font-medium text-[#102F36]">
              {t('farm.noActiveCycle')}
            </p>
            <button
              type="button"
              onClick={onOpenStartCycle}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#197E83] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#126166]"
            >
              <Plus className="h-4 w-4" />
              {t('farm.startNewCycle')}
            </button>
          </div>
        ) : loading ? (
          <LoadingPanel />
        ) : error ? (
          <ErrorPanel message={error} />
        ) : (
          <>
            {/* Direct Farm Actions */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenJournalAction('feeding')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#197E83] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#126166]"
              >
                <Utensils className="h-3.5 w-3.5" />
                {t('journal.recordFeeding')}
              </button>
              <button
                type="button"
                onClick={() => onOpenJournalAction('water')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-[#F5F8F3] px-3 py-2 text-xs font-semibold text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
              >
                <Droplets className="h-3.5 w-3.5 text-[#197E83]" />
                {t('journal.recordWater')}
              </button>
              <button
                type="button"
                onClick={() => onOpenJournalAction('growth')}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3 py-2 text-xs font-medium text-[#102F36] transition-colors hover:bg-[#EDF5F0]"
              >
                <Scale className="h-3.5 w-3.5 text-[#197E83]" />
                {t('journal.recordGrowth')}
              </button>
              <button
                type="button"
                onClick={() => onOpenJournalAction('expense')}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3 py-2 text-xs font-medium text-[#102F36] transition-colors hover:bg-[#EDF5F0]"
              >
                <Wallet className="h-3.5 w-3.5 text-[#197E83]" />
                {t('journal.recordExpense')}
              </button>
              <button
                type="button"
                onClick={() => onOpenJournalAction('care')}
                className="col-span-2 inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3 py-1.5 text-xs font-medium text-[#4A666B] transition-colors hover:bg-[#EDF5F0] hover:text-[#102F36]"
              >
                <Wrench className="h-3.5 w-3.5" />
                {t('journal.recordCare')}
              </button>
            </div>

            {/* Segmented Tab: Overview vs Full Journal */}
            <div className="flex rounded-lg bg-[#EDF5F0] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`flex-1 rounded-md py-1.5 transition-colors ${
                  activeTab === 'overview'
                    ? 'bg-white text-[#102F36] shadow-xs'
                    : 'text-[#4A666B] hover:text-[#102F36]'
                }`}
              >
                {t('journal.tabOverview')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`flex-1 rounded-md py-1.5 transition-colors ${
                  activeTab === 'history'
                    ? 'bg-white text-[#102F36] shadow-xs'
                    : 'text-[#4A666B] hover:text-[#102F36]'
                }`}
              >
                {t('journal.tabHistory')}
              </button>
            </div>

            {activeTab === 'overview' && bundle ? (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-3">
                    <p className="text-[11px] text-[#4A666B]">
                      {t('journal.totalFeed')}
                    </p>
                    <p className="mt-1 font-mono text-base font-bold text-[#102F36] tabular-nums">
                      {formatNumber(bundle.summary.feed_total_kg, lang, 1)} kg
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#4A666B]">
                      {bundle.summary.feeding_entries} {t('journal.feedLogsCount')}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-3">
                    <p className="text-[11px] text-[#4A666B]">
                      {t('journal.totalExpenses')}
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-[#102F36] tabular-nums">
                      {formatVnd(bundle.summary.recorded_expenses_vnd, lang)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#4A666B]">
                      {bundle.summary.expense_entries} {t('journal.expenseRecordsCount')}
                    </p>
                  </div>
                </div>

                {/* Latest Observations */}
                <div className="divide-y divide-[#102F36]/10 rounded-xl border border-[#102F36]/10 bg-white text-xs">
                  <div className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#102F36]">
                        {t('journal.latestFeeding')}
                      </span>
                      {latestFeeding && (
                        <span className="text-[#4A666B]">
                          {formatDate(latestFeeding.recorded_on, lang)}
                        </span>
                      )}
                    </div>
                    {latestFeeding ? (
                      <p className="mt-1 text-[#102F36] tabular-nums">
                        <span className="font-mono font-semibold">
                          {formatNumber(latestFeeding.amount_kg, lang, 2)} kg
                        </span>{' '}
                        · {latestFeeding.feed_name}
                      </p>
                    ) : (
                      <p className="mt-1 text-[#4A666B]">{t('common.noData')}</p>
                    )}
                  </div>

                  <div className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#102F36]">
                        {t('journal.latestWater')}
                      </span>
                      {latestWater && (
                        <span className="text-[#4A666B]">
                          {formatDate(latestWater.recorded_on, lang)}
                        </span>
                      )}
                    </div>
                    {latestWater ? (
                      <p className="mt-1 font-mono text-[#102F36] tabular-nums">
                        {latestWater.temperature_c ?? '—'}°C · pH{' '}
                        {latestWater.ph ?? '—'} · DO{' '}
                        {latestWater.dissolved_oxygen_mg_l ?? '—'} mg/L
                      </p>
                    ) : (
                      <p className="mt-1 text-[#4A666B]">{t('common.noData')}</p>
                    )}
                  </div>

                  <div className="p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#102F36]">
                        {t('journal.latestGrowth')}
                      </span>
                      {latestGrowth && (
                        <span className="text-[#4A666B]">
                          {formatDate(latestGrowth.recorded_on, lang)}
                        </span>
                      )}
                    </div>
                    {latestGrowth ? (
                      <>
                        <p className="mt-1 font-mono text-[#102F36] tabular-nums">
                          {formatNumber(latestGrowth.avg_weight_g, lang, 1)} g ({latestGrowth.sample_count}{' '}
                          {t('common.animals')})
                        </p>
                        <p className="mt-1 text-[11px] text-[#4A666B]">
                          {t('journal.growthSampleDisclaimer')}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-[#4A666B]">{t('common.noData')}</p>
                    )}
                  </div>
                </div>
              </div>
            ) : bundle ? (
              <div className="space-y-3 text-xs">
                <p className="font-semibold text-[#102F36]">
                  {t('journal.recentActivity')}
                </p>
                {bundle.feedings.length === 0 &&
                bundle.waters.length === 0 &&
                bundle.growths.length === 0 &&
                bundle.expenses.length === 0 &&
                bundle.cares.length === 0 ? (
                  <p className="text-[#4A666B]">{t('common.noData')}</p>
                ) : (
                  <ul className="space-y-2">
                    {[
                      ...bundle.feedings.map((f) => ({
                        id: `f-${f.id}`,
                        date: f.recorded_on,
                        label: t('journal.recordFeeding'),
                        text: `${formatNumber(f.amount_kg, lang, 2)} kg · ${f.feed_name}`,
                      })),
                      ...bundle.waters.map((w) => ({
                        id: `w-${w.id}`,
                        date: w.recorded_on,
                        label: t('journal.recordWater'),
                        text: `${w.temperature_c ?? '—'}°C · pH ${w.ph ?? '—'} · DO ${w.dissolved_oxygen_mg_l ?? '—'}`,
                      })),
                      ...bundle.growths.map((g) => ({
                        id: `g-${g.id}`,
                        date: g.recorded_on,
                        label: t('journal.recordGrowth'),
                        text: `${formatNumber(g.avg_weight_g, lang, 1)} g (${g.sample_count} ${t('common.animals')})`,
                      })),
                      ...bundle.expenses.map((ex) => ({
                        id: `e-${ex.id}`,
                        date: ex.recorded_on,
                        label: t('journal.recordExpense'),
                        text: `${formatVnd(ex.amount_vnd, lang)} · ${ex.category}`,
                      })),
                      ...bundle.cares.map((c) => ({
                        id: `c-${c.id}`,
                        date: c.recorded_on,
                        label: t('journal.recordCare'),
                        text: c.notes,
                      })),
                    ]
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 12)
                      .map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] px-3 py-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#4A666B]">
                            <span className="font-semibold text-[#197E83]">
                              {entry.label}
                            </span>
                            <span className="tabular-nums">
                              {formatDate(entry.date, lang)}
                            </span>
                          </div>
                          <p className="mt-1 text-[#102F36]">{entry.text}</p>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            ) : null}

            {/* Cross-Module Navigation Actions */}
            <div className="space-y-2 border-t border-[#102F36]/10 pt-3.5">
              <button
                type="button"
                onClick={() =>
                  navigate('simulation', { simMode: 'from_farm_cycle' })
                }
                className="flex w-full min-h-[38px] items-center justify-between rounded-xl border border-[#102F36]/15 bg-[#F5F8F3] px-3.5 py-2 text-xs font-semibold text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
              >
                <span className="inline-flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-[#197E83]" />
                  {t('journal.openSim')}
                </span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate('mentor', { mentorAttachContext: true })
                }
                className="flex w-full min-h-[38px] items-center justify-between rounded-xl border border-[#102F36]/15 bg-[#F5F8F3] px-3.5 py-2 text-xs font-semibold text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
              >
                <span className="inline-flex items-center gap-2">
                  <Bot className="h-4 w-4 text-[#197E83]" />
                  {t('journal.askMentor')}
                </span>
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('passport')}
                className="flex w-full min-h-[38px] items-center justify-between rounded-xl border border-[#102F36]/15 bg-[#F5F8F3] px-3.5 py-2 text-xs font-semibold text-[#102F36] transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
              >
                <span className="inline-flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#197E83]" />
                  {t('journal.openPassport')}
                </span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
