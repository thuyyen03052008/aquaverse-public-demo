import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Map as MapIcon,
  ChevronDown,
  ChevronUp,
  Plus,
  ShieldAlert,
  Sliders,
  Utensils,
  Droplets,
  Scale,
  Wrench,
  Sparkles,
  Flag,
} from 'lucide-react';
import type {
  CyclePassportResponse,
  PassportTimelineEvent,
  ScenarioRead,
} from '../../types/api';
import {
  downloadPassportPdf,
  getCyclePassport,
  recordPassportHarvest,
} from '../../api/passports';
import { listCycleScenarios } from '../../api/simulation';
import { listGameScenarios } from '../../api/game';
import { useAuth } from '../../context/AuthContext';
import { useFarm } from '../../context/FarmContext';
import { useLanguage } from '../../context/LanguageContext';
import { daysSince, formatDate, formatNumber, formatVnd } from '../../i18n';
import { AquaverseMark, SpeciesIllustration } from '../../components/SpeciesArtwork';
import { ErrorPanel, LoadingPanel, Modal } from '../../components/UiPrimitives';
import { MEKONG_ASSETS } from '../../assets/mekongAssets';

function TimelineKindIcon({ kind }: { kind: PassportTimelineEvent['kind'] }) {
  switch (kind) {
    case 'feeding':
      return <Utensils className="h-3.5 w-3.5 text-white" />;
    case 'water':
      return <Droplets className="h-3.5 w-3.5 text-white" />;
    case 'growth':
      return <Scale className="h-3.5 w-3.5 text-white" />;
    case 'care':
      return <Wrench className="h-3.5 w-3.5 text-white" />;
    case 'harvest':
      return <Flag className="h-3.5 w-3.5 text-white" />;
    default:
      return <Sparkles className="h-3.5 w-3.5 text-white" />;
  }
}

export function PassportWorld() {
  const { lang, t } = useLanguage();
  const { mode, pushToast, formatApiError } = useAuth();
  const {
    farmMap,
    selectedUnit,
    selectedCycle,
    setSelectedUnitId,
    navigate,
    journalRevision,
    bumpJournalRevision,
  } = useFarm();

  const [passport, setPassport] = useState<CyclePassportResponse | null>(null);
  const [planningScenarios, setPlanningScenarios] = useState<ScenarioRead[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [kindFilter, setKindFilter] = useState<'all' | PassportTimelineEvent['kind']>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [harvestModalOpen, setHarvestModalOpen] = useState(false);
  const [harvestDate, setHarvestDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [harvestQty, setHarvestQty] = useState('35');
  const [harvestNotes, setHarvestNotes] = useState('');

  const loadPassport = useCallback(async () => {
    if (!selectedCycle) {
      setPassport(null);
      setPlanningScenarios([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [p, scenarios] = await Promise.all([
        getCyclePassport(mode, selectedCycle.id),
        (mode === 'connected'
          ? listGameScenarios().then(rows => rows.filter(row => row.cycle_id === selectedCycle.id))
          : listCycleScenarios(mode, selectedCycle.id)).catch(() => [] as ScenarioRead[]),
      ]);
      setPassport(p);
      setPlanningScenarios(scenarios);
    } catch (err) {
      setError(formatApiError(err));
      setPassport(null);
    } finally {
      setLoading(false);
    }
  }, [mode, selectedCycle, formatApiError]);

  useEffect(() => {
    void loadPassport();
  }, [loadPassport, journalRevision]);

  const handleExportPdf = async () => {
    if (!selectedCycle || !passport) return;
    setExporting(true);
    try {
      const res = await downloadPassportPdf(mode, selectedCycle.id);
      if (res.mode === 'connected' && res.blob) {
        const url = URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aquaverse-passport-cycle-${selectedCycle.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        pushToast('success', t('passport.exportSuccess'));
      } else {
        const htmlContent = `<!doctype html><html><head><meta charset="utf-8"><title>AQUAVERSE Passport #${passport.cycle.id}</title><style>body{font-family:sans-serif;max-width:760px;margin:32px auto;color:#102F36;line-height:1.5}h1{color:#102F36}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #d5e4df;padding:8px;text-align:left;font-size:13px}.warn{background:#F3EFE4;padding:12px;border-radius:8px;margin:16px 0;font-size:12px}</style></head><body><h1>AQUAVERSE — Stock Passport #${passport.cycle.id}</h1><p>${passport.farm.name} · ${passport.unit.name} · ${passport.species.common_name_vi} (${passport.species.scientific_name ?? ''})</p><div class="warn">${t('passport.officialDisclaimer')} (${t('common.syntheticTag')})</div><table><thead><tr><th>Date</th><th>Event</th><th>Summary</th></tr></thead><tbody>${passport.timeline
          .map(
            (ev) =>
              `<tr><td>${ev.date}</td><td>${lang === 'vi' ? ev.title_vi : ev.title_en}</td><td>${lang === 'vi' ? ev.summary_vi : ev.summary_en}</td></tr>`
          )
          .join('')}</tbody></table></body></html>`;
        const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aquaverse-preview-passport-cycle-${selectedCycle.id}.html`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        pushToast('info', t('passport.exportPreviewNote'));
      }
    } catch (err) {
      pushToast('error', formatApiError(err));
    } finally {
      setExporting(false);
    }
  };

  const handleRecordHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCycle) return;
    const qty = Number(harvestQty);
    if (!(qty > 0)) return;
    try {
      await recordPassportHarvest(mode, selectedCycle.id, {
        recorded_on: harvestDate,
        quantity_kg: qty,
        notes: harvestNotes.trim(),
      });
      setHarvestModalOpen(false);
      setHarvestNotes('');
      bumpJournalRevision();
      pushToast('success', t('passport.harvestSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const unitsWithCycles = (farmMap?.units ?? []).filter((u) => u.latest_cycle);

  const visibleTimeline = (passport?.timeline ?? []).filter(
    (item) => kindFilter === 'all' || item.kind === kindFilter
  );

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 pt-5 pb-24 sm:px-6 md:pb-12">
      {/* Header & Cycle Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#102F36] sm:text-2xl">
            {t('passport.title')}
          </h1>
          <p className="mt-0.5 text-sm text-[#4A666B]">{t('passport.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unitsWithCycles.length > 0 && (
            <select
              aria-label={t('common.selectUnit')}
              value={selectedUnit?.id ?? ''}
              onChange={(e) => setSelectedUnitId(Number(e.target.value) || null)}
              className="h-10 rounded-xl border border-[#102F36]/15 bg-white px-3 text-xs font-semibold text-[#102F36]"
            >
              {unitsWithCycles.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · #{u.latest_cycle?.id}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => navigate('farm')}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#102F36]/15 bg-white px-3.5 text-xs font-semibold text-[#102F36] whitespace-nowrap hover:bg-[#EDF5F0]"
          >
            <MapIcon className="h-4 w-4 text-[#197E83]" />
            {t('passport.viewInFarm')}
          </button>

          {passport && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportPdf()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#102F36] px-4 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#17414B] disabled:opacity-50"
            >
              <Download className="h-4 w-4 text-[#83C9B0]" />
              {exporting ? t('passport.exporting') : t('passport.exportPdf')}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingPanel />
      ) : error ? (
        <ErrorPanel message={error} onRetry={() => void loadPassport()} />
      ) : !passport ? (
        <div className="rounded-2xl border border-[#102F36]/12 bg-white p-10 text-center">
          <p className="text-sm text-[#4A666B]">{t('common.noCycleSelected')}</p>
          <button
            type="button"
            onClick={() => navigate('farm')}
            className="mt-4 rounded-xl bg-[#197E83] px-5 py-2.5 text-sm font-semibold text-white"
          >
            {t('passport.viewInFarm')}
          </button>
        </div>
      ) : (
        <>
          {/* Illustrated Mekong Stock Passport Identity Card */}
          <section
            aria-label={t('passport.overviewTitle')}
            className="overflow-hidden rounded-2xl border border-[#102F36]/18 bg-white shadow-sm"
          >
            <div className="relative overflow-hidden bg-[#102F36] px-6 py-7 text-white">
              <img
                src={MEKONG_ASSETS.passportBanner}
                alt={
                  lang === 'vi'
                    ? 'Phong cảnh kênh rạch và trang trại thủy sản Mekong'
                    : 'Mekong Delta aquaculture waterway landscape'
                }
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#102F36]/95 via-[#102F36]/75 to-[#102F36]/45"
              />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <AquaverseMark className="h-10 w-10 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-[#83C9B0]">
                      AQUAVERSE · {t('passport.overviewTitle')}
                    </p>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      {lang === 'vi'
                        ? passport.species.common_name_vi
                        : passport.species.common_name_en}
                    </h2>
                    {passport.species.scientific_name && (
                      <p className="text-xs italic text-[#F5F8F3]/80">
                        {passport.species.scientific_name}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {passport.species.id === 'monopterus_albus' ? (
                    <div className="h-14 w-22 overflow-hidden rounded-xl border border-[#83C9B0]/45 bg-[#102F36] shadow-md">
                      <img
                        src={MEKONG_ASSETS.speciesEel}
                        alt={passport.species.common_name_en}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <SpeciesIllustration
                      group={passport.species.group_id}
                      className="h-12 w-22"
                    />
                  )}
                  <div className="text-right">
                    <p className="text-[11px] text-[#83C9B0]">
                      {t('passport.batchCode')}
                    </p>
                    <p className="font-mono text-sm font-bold text-white tabular-nums">
                      {passport.batches[0]?.batch_code ?? `CYCLE-${passport.cycle.id}`}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 border-b border-[#102F36]/10 p-6 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <p className="text-xs text-[#4A666B]">{t('nav.farm')}</p>
                <p className="mt-1 text-sm font-semibold text-[#102F36]">
                  {passport.farm.name}
                </p>
                {passport.farm.region && (
                  <p className="text-xs text-[#4A666B]">{passport.farm.region}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-[#4A666B]">{t('farm.unitName')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#102F36]">
                  {passport.unit.name}
                </p>
                <p className="text-xs text-[#4A666B]">
                  {passport.unit.culture_system_id === 'mudfree_tank'
                    ? t('farm.systemMudfree')
                    : t('farm.systemGeneric')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#4A666B]">{t('farm.startDate')}</p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#102F36] tabular-nums">
                  {formatDate(passport.cycle.start_date, lang)}
                </p>
                <p className="text-xs text-[#4A666B] tabular-nums">
                  {t('farm.stockingDay', {
                    day: daysSince(passport.cycle.start_date),
                  })}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#4A666B]">{t('farm.stockedCount')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#102F36] tabular-nums">
                  {formatNumber(passport.cycle.stocked_count, lang, 0)}{' '}
                  {t('common.animals')}
                </p>
                <p className="text-xs text-[#4A666B] tabular-nums">
                  {t('journal.totalFeed')}:{' '}
                  {formatNumber(passport.summary.feed_total_kg, lang, 1)} kg
                </p>
              </div>
              <div>
                <p className="text-xs text-[#4A666B]">{t('journal.totalExpenses')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#102F36] tabular-nums">
                  {formatVnd(passport.summary.recorded_expenses_vnd, lang)}
                </p>
                <p className="text-xs font-medium text-[#197E83]">
                  {passport.provenance === 'synthetic_demo'
                    ? t('passport.provenanceDemo')
                    : t('passport.provenanceRecorded')}
                </p>
              </div>
            </div>

            {/* Honest Non-Certification Disclaimer */}
            <div className="flex items-start gap-3 bg-[#F3EFE4] px-6 py-3.5 text-xs text-[#5A3F1B]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B96A2D]" />
              <p className="leading-relaxed">{t('passport.officialDisclaimer')}</p>
            </div>
          </section>

          {/* Actual Production Timeline (Illustrated Chronological Journey) */}
          <section className="space-y-4 rounded-2xl border border-[#102F36]/12 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#102F36]">
                  {t('passport.timelineTitle')}
                </h2>
                <p className="text-xs text-[#4A666B]">
                  {passport.provenance === 'synthetic_demo'
                    ? t('common.syntheticTag')
                    : t('common.recordedTag')}{' '}
                  · {passport.timeline.length} {t('passport.eventsCount')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap gap-1 rounded-lg bg-[#EDF5F0] p-1 text-xs font-medium">
                  {(
                    [
                      ['all', 'passport.timelineFilterAll'],
                      ['feeding', 'journal.recordFeeding'],
                      ['water', 'journal.recordWater'],
                      ['growth', 'journal.recordGrowth'],
                      ['care', 'journal.recordCare'],
                      ['harvest', 'passport.recordHarvest'],
                    ] as const
                  ).map(([k, labelKey]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKindFilter(k)}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        kindFilter === k
                          ? 'bg-white text-[#102F36] shadow-xs'
                          : 'text-[#4A666B] hover:text-[#102F36]'
                      }`}
                    >
                      {t(labelKey)}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setHarvestModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#197E83] px-3.5 text-xs font-semibold text-white hover:bg-[#126166]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('passport.recordHarvest')}
                </button>
              </div>
            </div>

            {/* Vertical Interactive Illustrated Milestone Timeline */}
            <ol className="relative space-y-3 border-l-2 border-[#197E83]/25 pl-8">
              {visibleTimeline.map((ev) => {
                const expanded = Boolean(expandedIds[ev.id]);
                const nodeColor =
                  ev.kind === 'harvest'
                    ? 'bg-[#D79560]'
                    : ev.kind === 'water'
                      ? 'bg-[#197E83]'
                      : ev.kind === 'growth'
                        ? 'bg-[#6F8E64]'
                        : 'bg-[#102F36]';
                return (
                  <li key={ev.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-[43px] top-3 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-xs ${nodeColor}`}
                    >
                      <TimelineKindIcon kind={ev.kind} />
                    </span>
                    <div className="rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs text-[#4A666B] tabular-nums">
                            {formatDate(ev.date, lang)}
                          </p>
                          <h3 className="mt-0.5 text-sm font-bold text-[#102F36]">
                            {lang === 'vi' ? ev.title_vi : ev.title_en}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#102F36]/85">
                            {lang === 'vi' ? ev.summary_vi : ev.summary_en}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setExpandedIds((prev) => ({
                              ...prev,
                              [ev.id]: !prev[ev.id],
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#102F36]/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#102F36] hover:bg-[#EDF5F0]"
                        >
                          {expanded
                            ? t('passport.collapseDetails')
                            : t('passport.expandDetails')}
                          {expanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>

                      {expanded && (
                        <dl className="mt-3 grid gap-2 border-t border-[#102F36]/10 pt-3 text-xs sm:grid-cols-3">
                          {Object.entries(ev.details)
                            .filter(([, val]) => val !== null && val !== '')
                            .map(([k, val]) => (
                              <div key={k} className="rounded-lg bg-white px-3 py-2">
                                <dt className="text-[11px] text-[#4A666B]">{k}</dt>
                                <dd className="mt-0.5 font-mono font-medium text-[#102F36] tabular-nums">
                                  {String(val)}
                                </dd>
                              </div>
                            ))}
                        </dl>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Strictly Separated Planning Scenarios Section */}
          <section className="space-y-4 rounded-2xl border border-[#C5B99E]/60 bg-[#F3EFE4]/75 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#102F36]">
                  {t('passport.planningSectionTitle')}
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5A3F1B]">
                  {t('passport.planningSectionDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate('simulation', { simMode: 'from_farm_cycle' })
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3.5 text-xs font-semibold text-[#102F36] hover:bg-[#EDF5F0]"
              >
                <Sliders className="h-3.5 w-3.5 text-[#197E83]" />
                {t('passport.openSimForCycle')}
              </button>
            </div>

            {planningScenarios.length === 0 ? (
              <p className="text-xs text-[#5A3F1B]">
                {t('passport.noPlanningScenarios')}
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {planningScenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-xl border border-[#102F36]/12 bg-white p-4 text-xs"
                  >
                    <p className="font-bold text-[#102F36]">{sc.name}</p>
                    <p className="mt-1 font-mono text-[#4A666B] tabular-nums">
                      {t('sim.biomass')}:{' '}
                      {formatNumber(sc.results.harvest_biomass_kg, lang, 1)} kg ·{' '}
                      {t('sim.estBalance')}:{' '}
                      {formatVnd(sc.results.estimated_balance_vnd, lang)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Record Harvest Modal */}
      <Modal
        open={harvestModalOpen}
        onClose={() => setHarvestModalOpen(false)}
        title={t('passport.recordHarvest')}
      >
        <form onSubmit={handleRecordHarvest} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="harvest-date" className="mb-1 block text-xs font-semibold text-[#102F36]">
                {t('journal.date')}
              </label>
              <input
                id="harvest-date"
                type="date"
                required
                value={harvestDate}
                onChange={(e) => setHarvestDate(e.target.value)}
                className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="harvest-qty" className="mb-1 block text-xs font-semibold text-[#102F36]">
                {t('passport.harvestQty')} *
              </label>
              <input
                id="harvest-qty"
                type="number"
                step="any"
                min="0.1"
                required
                value={harvestQty}
                onChange={(e) => setHarvestQty(e.target.value)}
                className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
              />
            </div>
          </div>
          <div>
            <label htmlFor="harvest-notes" className="mb-1 block text-xs font-semibold text-[#102F36]">
              {t('journal.notes')}
            </label>
            <textarea
              id="harvest-notes"
              rows={2}
              value={harvestNotes}
              onChange={(e) => setHarvestNotes(e.target.value)}
              className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setHarvestModalOpen(false)}
              className="rounded-lg border border-[#102F36]/15 px-4 py-2 text-xs font-medium text-[#4A666B]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#197E83] px-4 py-2 text-xs font-semibold text-white hover:bg-[#126166]"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
