import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Utensils,
  Save,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Flag,
  SlidersHorizontal,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type {
  ScenarioAssumptions,
  ScenarioRead,
  ScenarioResult,
  SensitivityResponse,
} from '../../types/api';
import type { SimDecisionEvent, SimDecisionLog } from '../../types/domain';
import {
  listCycleScenarios,
  previewCycleScenario,
  previewPublicSimulation,
  runCycleSensitivity,
  saveCycleScenario,
} from '../../api/simulation';
import {
  buildDailyTimeline,
  calculateScenarioResult,
  createDefaultDecisionEvents,
} from '../../utils/simulationMath';
import {
  runGameTimeline, listGameScenarios, saveGameScenario, getGameScenario,
  summarizeGame, gameDaysToVisualStates,
} from '../../api/game';
import type { GameTimeline, GameFeedAction, GamePriceEvent, GameScenarioInput } from '../../api/game';
import { useAuth } from '../../context/AuthContext';
import { useFarm } from '../../context/FarmContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatNumber, formatVnd } from '../../i18n';
import { ErrorPanel, Modal } from '../../components/UiPrimitives';
import { SpeciesIllustration } from '../../components/SpeciesArtwork';
import { MEKONG_ASSETS } from '../../assets/mekongAssets';
import { FloatingMentorCompanion } from '../mentor/FloatingMentorCompanion';
import { SimTankCanvas } from './SimTankCanvas';
import { ScenarioComparison } from './ScenarioComparison';
import { SimulationReport } from './SimulationReport';

const SPECIES_PRESETS: Record<
  string,
  { durationDays: number; stockedCount: number; assumptions: ScenarioAssumptions }
> = {
  monopterus_albus: {
    durationDays: 90,
    stockedCount: 1000,
    assumptions: {
      starting_avg_weight_g: 15,
      harvest_avg_weight_g: 220,
      survival_percent: 86,
      fcr_assumed: 1.45,
      feed_price_vnd_per_kg: 38000,
      seed_price_vnd_per_animal: 4500,
      other_cost_vnd: 3200000,
      quality_cost_vnd: 600000,
      selling_price_vnd_per_kg: 145000,
    },
  },
  oreochromis_niloticus: {
    durationDays: 120,
    stockedCount: 3000,
    assumptions: {
      starting_avg_weight_g: 20,
      harvest_avg_weight_g: 520,
      survival_percent: 88,
      fcr_assumed: 1.5,
      feed_price_vnd_per_kg: 21000,
      seed_price_vnd_per_animal: 800,
      other_cost_vnd: 5800000,
      quality_cost_vnd: 400000,
      selling_price_vnd_per_kg: 44000,
    },
  },
  litopenaeus_vannamei: {
    durationDays: 90,
    stockedCount: 15000,
    assumptions: {
      starting_avg_weight_g: 0.8,
      harvest_avg_weight_g: 22,
      survival_percent: 78,
      fcr_assumed: 1.35,
      feed_price_vnd_per_kg: 42000,
      seed_price_vnd_per_animal: 130,
      other_cost_vnd: 9500000,
      quality_cost_vnd: 1500000,
      selling_price_vnd_per_kg: 135000,
    },
  },
};

export function SimulationWorld({ isActive = true }: { isActive?: boolean }) {
  const { lang, t } = useLanguage();
  const { mode, user, pushToast, formatApiError } = useAuth();
  const {
    speciesCatalog,
    selectedUnit,
    selectedCycle,
    pendingIntent,
    consumeIntent,
    navigate,
  } = useFarm();

  const [simMode, setSimMode] = useState<'new_trial' | 'from_farm_cycle'>('new_trial');
  const [activeTab, setActiveTab] = useState<'play' | 'compare' | 'report'>('play');
  const [speciesId, setSpeciesId] = useState<string>('monopterus_albus');
  const [stockedCount, setStockedCount] = useState<number>(1000);
  const [durationDays, setDurationDays] = useState<number>(90);
  const [assumptions, setAssumptions] = useState<ScenarioAssumptions>(
    SPECIES_PRESETS.monopterus_albus.assumptions
  );

  // Guided Setup Wizard modal (keeps the living 2D game world dominant!)
  const [wizardOpen, setWizardOpen] = useState<boolean>(false);
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);

  // Authoritative ScenarioResult
  const [result, setResult] = useState<ScenarioResult>(() =>
    calculateScenarioResult(1000, SPECIES_PRESETS.monopterus_albus.assumptions)
  );
  const [sensitivity, setSensitivity] = useState<SensitivityResponse | null>(null);
  const [gameTimeline, setGameTimeline] = useState<GameTimeline | null>(null);
  const [feedActions, setFeedActions] = useState<GameFeedAction[]>([]);
  const [priceEvents, setPriceEvents] = useState<GamePriceEvent[]>([]);
  const [feedModalOpen, setFeedModalOpen] = useState(false);
  const [feedQuantity, setFeedQuantity] = useState('1');
  const [referenceDays, setReferenceDays] = useState(90);
  const [simError, setSimError] = useState<string | null>(null);
  const [calculating, setCalculating] = useState<boolean>(false);

  // Playback & interactive hotspot pulses
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [feedPulseCount, setFeedPulseCount] = useState<number>(0);
  const [waterFlushCount, setWaterFlushCount] = useState<number>(0);

  // Interactive Decision Events
  const [events, setEvents] = useState<SimDecisionEvent[]>(() =>
    createDefaultDecisionEvents(90, SPECIES_PRESETS.monopterus_albus.assumptions)
  );
  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [decisionLogs, setDecisionLogs] = useState<SimDecisionLog[]>([]);

  // Saved scenarios & comparison
  const [savedScenarios, setSavedScenarios] = useState<ScenarioRead[]>([]);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [scenarioName, setScenarioName] = useState('');
  const [compareLeftId, setCompareLeftId] = useState<number | null>(null);
  const [compareRightId, setCompareRightId] = useState<number | null>(null);

  const selectedSpeciesEntry = useMemo(
    () => speciesCatalog.find((s) => s.id === speciesId) ?? speciesCatalog[0],
    [speciesCatalog, speciesId]
  );

  const createGameInput = useCallback((
    sp: string, count: number, a: ScenarioAssumptions,
    source: number | null, duration: number, feeds: GameFeedAction[], prices: GamePriceEvent[],
    reference: number,
  ): GameScenarioInput => ({
    species_id: sp, stocked_count: count, duration_days: duration,
    reference_duration_days: reference, assumptions: a,
    price_events: prices, feed_actions: feeds, source_cycle_id: source,
  }), []);

  const recalculate = useCallback(
    async (
      nextSpeciesId: string,
      nextStocked: number,
      nextAssumptions: ScenarioAssumptions,
      useCycleId: number | null,
      nextDuration = durationDays,
      nextFeedActions = feedActions,
      nextPriceEvents = priceEvents,
      nextReferenceDays = referenceDays,
    ): Promise<boolean> => {
      setCalculating(true);
      setSimError(null);
      try {
        if (mode === 'connected') {
          // NO frontend-generated daily growth/survival values in Connected Mode.
          const input = createGameInput(nextSpeciesId, nextStocked, nextAssumptions,
            useCycleId, nextDuration, nextFeedActions, nextPriceEvents, nextReferenceDays);
          const game = await runGameTimeline(input);
          setGameTimeline(game);
          setResult(summarizeGame(game, input));
          setSensitivity(null); // Old sensitivity engine is not part of this timeline contract.
        } else {
          const res = useCycleId
            ? await previewCycleScenario(mode, useCycleId, nextAssumptions)
            : await previewPublicSimulation(mode, {
                species_id: nextSpeciesId, stocked_count: nextStocked,
                assumptions: nextAssumptions,
              });
          setResult(res);
          setGameTimeline(null);
          const sens = await runCycleSensitivity(mode, useCycleId, nextStocked,
            nextAssumptions, 10).catch(() => null);
          setSensitivity(sens);
        }
        return true;
      } catch (err) {
        // Keep the last confirmed timeline visible, with an explicit error banner.
        setSimError(formatApiError(err));
        return false;
      } finally {
        setCalculating(false);
      }
    },
    [mode, formatApiError, durationDays, feedActions, priceEvents, referenceDays, createGameInput]
  );

  const loadScenarios = useCallback(async () => {
    const targetCycleId = selectedCycle?.id ?? 102;
    try {
      const list = mode === 'connected'
        ? await listGameScenarios()
        : await listCycleScenarios(mode, targetCycleId);
      setSavedScenarios(list);
      if (list.length >= 2) {
        setCompareLeftId((prev) => prev ?? list[0].id);
        setCompareRightId((prev) => prev ?? list[1].id);
      }
    } catch (err) {
      if (mode === 'connected') setSimError(formatApiError(err));
    }
  }, [mode, selectedCycle, formatApiError]);

  useEffect(() => {
    if (mode === 'connected' && !user) {
      setSavedScenarios([]);
      setGameTimeline(null);
      setFeedActions([]);
      setPriceEvents([]);
      return;
    }
    void loadScenarios();
  }, [loadScenarios, mode, user?.id]);

  useEffect(() => {
    if (!pendingIntent?.simMode) return;
    if (pendingIntent.simMode === 'from_farm_cycle' && selectedCycle) {
      setSimMode('from_farm_cycle');
      const preset =
        SPECIES_PRESETS[selectedCycle.species_id] ??
        SPECIES_PRESETS.monopterus_albus;
      const importedAssumptions: ScenarioAssumptions = {
        ...preset.assumptions,
        starting_avg_weight_g:
          selectedCycle.stocked_avg_weight_g ?? preset.assumptions.starting_avg_weight_g,
      };
      setSpeciesId(selectedCycle.species_id);
      setStockedCount(selectedCycle.stocked_count);
      setDurationDays(preset.durationDays);
      setReferenceDays(preset.durationDays);
      setFeedActions([]);
      setPriceEvents([]);
      setAssumptions(importedAssumptions);
      setCurrentDay(1);
      setEvents(createDefaultDecisionEvents(preset.durationDays, importedAssumptions));
      setDecisionLogs([]);
      void recalculate(
        selectedCycle.species_id,
        selectedCycle.stocked_count,
        importedAssumptions,
        selectedCycle.id, preset.durationDays, [], [], preset.durationDays
      );
    }
    consumeIntent();
  }, [pendingIntent, selectedCycle, consumeIntent, recalculate]);

  useEffect(() => {
    if (mode === 'connected' && !user) return;
    void recalculate(
      speciesId,
      stockedCount,
      assumptions,
      simMode === 'from_farm_cycle' && selectedCycle ? selectedCycle.id : null
    );
    // Recheck after a successful login; do not query a protected API while logged out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, user?.id]);

  const timeline = useMemo(
    () => mode === 'connected'
      ? (gameTimeline ? gameDaysToVisualStates(gameTimeline) : [])
      : buildDailyTimeline(result, assumptions, durationDays),
    [mode, gameTimeline, result, assumptions, durationDays]
  );

  const currentDayState = timeline[Math.min(timeline.length - 1, Math.max(0, currentDay - 1))]
    ?? { day: 0, totalDays: durationDays, avgWeightG: 0, survivingAnimals: 0,
      biomassKg: 0, cumulativeFeedKg: 0, cumulativeCostVnd: 0,
      estimatedRevenueVnd: 0, estimatedBalanceVnd: 0, waterClarity: 1, feedingBoost: 0 };

  useEffect(() => {
    if (!isPlaying || activeEventId) return;
    const intervalMs = speed === 4 ? 140 : speed === 2 ? 260 : 480;
    const timer = window.setInterval(() => {
      setCurrentDay((prev) => {
        if (prev >= durationDays) {
          setIsPlaying(false);
          return durationDays;
        }
        const next = prev + 1;
        const triggered = events.find(
          (ev) => !ev.resolvedChoiceId && ev.triggerDay === next
        );
        if (triggered) {
          setIsPlaying(false);
          setActiveEventId(triggered.id);
        }
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, durationDays, events, activeEventId]);

  const handleSelectSpecies = (nextId: string) => {
    setSpeciesId(nextId);
    const preset = SPECIES_PRESETS[nextId] ?? SPECIES_PRESETS.monopterus_albus;
    setStockedCount(preset.stockedCount);
    setDurationDays(preset.durationDays);
    setReferenceDays(preset.durationDays);
    setFeedActions([]);
    setPriceEvents([]);
    setGameTimeline(null);
    setAssumptions(preset.assumptions);
    setCurrentDay(1);
    setIsPlaying(false);
    setActiveEventId(null);
    setDecisionLogs([]);
    setEvents(createDefaultDecisionEvents(preset.durationDays, preset.assumptions));
    void recalculate(nextId, preset.stockedCount, preset.assumptions, null, preset.durationDays, [], [], preset.durationDays);
  };

  const handleImportFarmCycle = () => {
    if (!selectedCycle) return;
    setSimMode('from_farm_cycle');
    const preset =
      SPECIES_PRESETS[selectedCycle.species_id] ?? SPECIES_PRESETS.monopterus_albus;
    const imported: ScenarioAssumptions = {
      ...preset.assumptions,
      starting_avg_weight_g:
        selectedCycle.stocked_avg_weight_g ?? preset.assumptions.starting_avg_weight_g,
    };
    setSpeciesId(selectedCycle.species_id);
    setStockedCount(selectedCycle.stocked_count);
    setDurationDays(preset.durationDays);
    setReferenceDays(preset.durationDays);
    setFeedActions([]);
    setPriceEvents([]);
    setAssumptions(imported);
    setCurrentDay(1);
    setIsPlaying(false);
    setEvents(createDefaultDecisionEvents(preset.durationDays, imported));
    setDecisionLogs([]);
    void recalculate(
      selectedCycle.species_id,
      selectedCycle.stocked_count,
      imported,
      selectedCycle.id, preset.durationDays, [], [], preset.durationDays
    );
  };

  const handlePourFeed = async () => {
    if (mode === 'connected') {
      // Require an explicit amount; do not pretend a decorative animation is real simulation data.
      setIsPlaying(false);
      setFeedModalOpen(true);
      return;
    }
    setFeedPulseCount(c => c + 1);
    setCurrentDay(d => Math.min(durationDays, d + 1));
    pushToast('info', lang === 'vi'
      ? 'Đây là thao tác minh họa trong bản xem trước.'
      : 'This is a visual interaction in Design Preview mode.');
  };

  const handleConfirmFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(feedQuantity);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      pushToast('error', lang === 'vi' ? 'Nhập khối lượng thức ăn hợp lệ.' : 'Enter a valid additional feed amount.');
      return;
    }
    if (feedActions.length >= 40) {
      pushToast('error', lang === 'vi' ? 'Tối đa 40 thao tác cho ăn bổ sung.' : 'Maximum 40 additional feeding actions.');
      return;
    }
    const nextFeeds = [...feedActions, {day: Math.max(1, currentDay), extra_feed_kg: amount}];
    const success = await recalculate(speciesId, stockedCount, assumptions,
      simMode === 'from_farm_cycle' && selectedCycle ? selectedCycle.id : null,
      durationDays, nextFeeds, priceEvents, referenceDays);
    if (!success) return;
    setFeedActions(nextFeeds);
    setFeedPulseCount(c => c + 1);
    setFeedModalOpen(false);
    pushToast('success', lang === 'vi'
      ? `Đã tính lại ${amount} kg thức ăn bổ sung trên mô hình giả định; lượng tăng trưởng không tự thay đổi.`
      : `Recalculated ${amount} kg additional feed in the assumption-based model; growth is unchanged.`);
  };

  const handleWaterFlush = () => {
    setWaterFlushCount((c) => c + 1);
    pushToast('info', lang === 'vi' ? 'Chỉ mô phỏng hình ảnh: chưa có công thức xử lý nước.' : 'Visual preview only: water exchange is not modeled by this engine.');
  };

  const handleResolveEvent = async (
    ev: SimDecisionEvent,
    option: SimDecisionEvent['options'][number]
  ) => {
    // A price shock is applied on its actual simulated day, not retroactively
    // to every day's base feed price.
    const isPriceChange = mode === 'connected' && ev.kind === 'feed_price_shock'
      && option.patch?.feed_price_vnd_per_kg !== undefined;
    const nextAssumptions: ScenarioAssumptions = isPriceChange ? assumptions
      : option.patch ? { ...assumptions, ...option.patch } : assumptions;
    const nextPriceEvents: GamePriceEvent[] = isPriceChange
      ? [...priceEvents.filter(p => p.day !== ev.triggerDay), {
          day: ev.triggerDay,
          change_percent: (option.patch!.feed_price_vnd_per_kg! / assumptions.feed_price_vnd_per_kg - 1) * 100,
        }]
      : priceEvents;
    const nextDuration = option.durationDeltaDays
      ? Math.min(365, durationDays + option.durationDeltaDays) : durationDays;
    const success = await recalculate(speciesId, stockedCount, nextAssumptions,
      simMode === 'from_farm_cycle' && selectedCycle ? selectedCycle.id : null,
      nextDuration, feedActions, nextPriceEvents, referenceDays);
    if (!success) return; // leave event unresolved until server confirms results
    setAssumptions(nextAssumptions);
    setPriceEvents(nextPriceEvents);
    setDurationDays(nextDuration);
    setEvents(prev => prev.map(item => item.id === ev.id
      ? { ...item, resolvedChoiceId: option.id } : item));
    setDecisionLogs(prev => [...prev, {
      day: currentDay, eventTitleVi: ev.titleVi, eventTitleEn: ev.titleEn,
      choiceLabelVi: option.labelVi, choiceLabelEn: option.labelEn,
    }]);
    setActiveEventId(null);
  };

  const handleSaveScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = scenarioName.trim();
    if (cleanName.length < 2 || calculating) return;
    try {
      const saved = mode === 'connected'
        ? await saveGameScenario(cleanName, createGameInput(speciesId, stockedCount, assumptions,
            simMode === 'from_farm_cycle' && selectedCycle ? selectedCycle.id : null,
            durationDays, feedActions, priceEvents, referenceDays))
        : await saveCycleScenario(mode, selectedCycle?.id ?? 102, {name: cleanName, assumptions},
            {durationDays, speciesId, stockedCount});
      setScenarioName('');
      setSaveModalOpen(false);
      await loadScenarios();
      setCompareRightId(saved.id);
      pushToast('success', t('sim.scenarioSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleLoadSavedScenario = async (sc: ScenarioRead) => {
    if (mode === 'connected') {
      try {
        const saved = await getGameScenario(sc.id);
        const input = saved.scenario;
        const game = saved.result;
        setAssumptions(input.assumptions);
        setSpeciesId(input.species_id);
        setStockedCount(input.stocked_count);
        setDurationDays(input.duration_days);
        setReferenceDays(input.reference_duration_days ?? input.duration_days);
        setFeedActions(input.feed_actions ?? []);
        setPriceEvents(input.price_events ?? []);
        setSimMode(input.source_cycle_id ? 'from_farm_cycle' : 'new_trial');
        setGameTimeline(game);
        setResult(summarizeGame(game, input));
        setDecisionLogs([]);
        setEvents(createDefaultDecisionEvents(input.duration_days, input.assumptions));
      } catch (err) {
        pushToast('error', formatApiError(err));
        return;
      }
    } else {
      setAssumptions(sc.assumptions);
      if (sc.duration_days) setDurationDays(sc.duration_days);
      if (sc.species_id) setSpeciesId(sc.species_id);
      setStockedCount(sc.results.stocked_count);
      setResult(sc.results);
    }
    setCurrentDay(1);
    setIsPlaying(false);
    setActiveTab('play');
  };

  const activeEvent = events.find((ev) => ev.id === activeEventId) ?? null;
  const speciesLabel = selectedSpeciesEntry
    ? lang === 'vi'
      ? selectedSpeciesEntry.common_name_vi
      : selectedSpeciesEntry.common_name_en
    : speciesId;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 px-3 pt-4 pb-24 sm:px-6 md:pb-10">
      {/* Compact Top Game Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-[#102F36] sm:text-2xl">
            {t('sim.title')}
          </h1>
          <p className="mt-0.5 text-xs text-[#4A666B]">{t('sim.warningBanner')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#102F36]/15 bg-white p-1 text-xs font-semibold">
            {(
              [
                ['play', 'sim.playTab'],
                ['compare', 'sim.compareTab'],
                ['report', 'sim.reportTab'],
              ] as const
            ).map(([tab, labelKey]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors ${
                  activeTab === tab
                    ? 'bg-[#102F36] text-white'
                    : 'text-[#4A666B] hover:text-[#102F36]'
                }`}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setWizardStep(1);
              setWizardOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-3.5 text-xs font-semibold text-[#102F36] whitespace-nowrap transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#197E83]" />
            {t('sim.configureWizard')}
          </button>

          <button
            type="button"
            onClick={() => {
              setScenarioName(
                `${speciesLabel} — ${durationDays} ${t('common.days')}`
              );
              setSaveModalOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#197E83] px-3.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#126166]"
          >
            <Save className="h-3.5 w-3.5" />
            {t('sim.saveScenario')}
          </button>
        </div>
      </div>

      {simError && <ErrorPanel message={simError} />}
      {mode === 'connected' && !gameTimeline && (
        <div role="status" className="rounded-xl border border-[#D79560]/40 bg-[#F3EFE4] px-4 py-2 text-xs text-[#5A3F1B]">
          {lang === 'vi'
            ? 'Chưa có timeline được máy chủ xác nhận. Số 0 chưa phải dữ liệu sản xuất; đăng nhập và tính lại kịch bản.'
            : 'No server-confirmed timeline yet. Zero values are not production data; sign in and calculate the scenario.'}
        </div>
      )}

      {activeTab === 'compare' ? (
        <ScenarioComparison
          scenarios={savedScenarios}
          leftId={compareLeftId}
          rightId={compareRightId}
          onSelectLeft={setCompareLeftId}
          onSelectRight={setCompareRightId}
          onAskMentorExplain={(left, right) => {
            const prompt =
              lang === 'vi'
                ? `Tại sao hai kịch bản nuôi "${left.name}" và "${right.name}" có kết quả chênh lệch khác nhau?`
                : `Why do simulation scenarios "${left.name}" and "${right.name}" produce different financial results?`;
            if (mode === 'connected' && (!selectedCycle || left.cycle_id !== selectedCycle.id || right.cycle_id !== selectedCycle.id)) {
              pushToast('warning', lang === 'vi'
                ? 'Chỉ so sánh với AI khi cả hai kịch bản thuộc vụ nuôi đang chọn.'
                : 'AI comparisons require two scenarios attached to the selected production cycle.');
              return;
            }
            navigate('mentor', {
              mentorPrefill: prompt,
              mentorAttachContext: true,
              ...(mode === 'connected' ? {mentorScenarioIds: [left.id, right.id] as [number, number]} : {}),
            });
          }}
        />
      ) : activeTab === 'report' && mode === 'connected' && !gameTimeline ? (
        <div role="alert" className="rounded-xl border border-[#D79560]/40 bg-[#F3EFE4] p-6 text-sm text-[#5A3F1B]">
          {lang === 'vi'
            ? 'Chưa có dữ liệu mô phỏng được máy chủ xác nhận. Hãy đăng nhập và tính lại kịch bản trước khi xem báo cáo.'
            : 'No server-confirmed simulation results. Sign in and recalculate before opening the report.'}
        </div>
      ) : activeTab === 'report' ? (
        <SimulationReport
          speciesName={speciesLabel}
          durationDays={durationDays}
          assumptions={assumptions}
          result={result}
          decisionLogs={decisionLogs}
          sensitivity={sensitivity}
          onSaveScenario={() => setSaveModalOpen(true)}
          onRestart={() => {
            setCurrentDay(1);
            setIsPlaying(false);
            setDecisionLogs([]);
            setEvents(createDefaultDecisionEvents(durationDays, assumptions));
            setActiveTab('play');
          }}
        />
      ) : (
        /* WORLD-FIRST FULL-WIDTH 2D AQUACULTURE GAME STAGE */
        <div className="space-y-4">
          {simMode === 'from_farm_cycle' && selectedUnit && selectedCycle && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#197E83]/25 bg-[#EDF5F0] px-4 py-2 text-xs text-[#102F36]">
              <span>
                <strong className="font-mono">
                  {selectedUnit.name} · #{selectedCycle.id}
                </strong>{' '}
                — {t('sim.fromFarmNote')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setWizardStep(1);
                  setWizardOpen(true);
                }}
                className="font-semibold text-[#197E83] hover:underline"
              >
                {t('sim.configureWizard')}
              </button>
            </div>
          )}

          {/* Dominant Illustrated 2D Cutaway Tank World */}
          <SimTankCanvas
            isActive={isActive}
            speciesGroup={selectedSpeciesEntry?.group_id ?? 'eel'}
            speciesLabel={speciesLabel}
            state={currentDayState}
            startWeightG={assumptions.starting_avg_weight_g}
            targetWeightG={assumptions.harvest_avg_weight_g}
            isPlaying={isPlaying}
            feedPulseCount={feedPulseCount}
            waterFlushCount={waterFlushCount}
            calculating={calculating}
            activeEvent={activeEvent}
            onResolveEvent={(ev, opt) => void handleResolveEvent(ev, opt)}
            onHotspotFeed={() => void handlePourFeed()}
            onHotspotWater={handleWaterFlush}
            onHotspotHarvest={() => {
              setCurrentDay(durationDays);
              setIsPlaying(false);
              setActiveTab('report');
            }}
          />

          {/* Compact Integrated Game HUD Bar */}
          <div className="rounded-2xl border border-[#102F36]/15 bg-[#102F36] p-4 text-[#F5F8F3] shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (currentDay >= durationDays) setCurrentDay(1);
                    setIsPlaying((p) => !p);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#197E83] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E9298]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4" />
                      {t('sim.pause')}
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      {t('sim.play')}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    const next = Math.min(durationDays, currentDay + 5);
                    setCurrentDay(next);
                    const triggered = events.find(
                      (ev) => !ev.resolvedChoiceId && ev.triggerDay <= next
                    );
                    if (triggered) setActiveEventId(triggered.id);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  <SkipForward className="h-3.5 w-3.5 text-[#83C9B0]" />
                  {t('sim.stepForward')}
                </button>

                <button
                  type="button"
                  onClick={() => void handlePourFeed()}
                  disabled={calculating}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D79560] px-3.5 py-2 text-xs font-bold text-[#102F36] transition-colors hover:bg-[#E4A774] disabled:opacity-50"
                >
                  <Utensils className="h-3.5 w-3.5" />
                  {t('sim.feedAction')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setCurrentDay(1);
                    setActiveEventId(null);
                  }}
                  aria-label={t('sim.resetSim')}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#83C9B0] hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              {/* Speed & Harvest */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#F5F8F3]/70">{t('sim.speed')}:</span>
                  {([1, 2, 4] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`rounded-md px-2 py-1 font-mono text-xs font-semibold ${
                        speed === sp
                          ? 'bg-[#83C9B0] text-[#102F36]'
                          : 'bg-white/10 text-[#F5F8F3] hover:bg-white/20'
                      }`}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCurrentDay(durationDays);
                    setIsPlaying(false);
                    setActiveTab('report');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#83C9B0]/45 bg-[#197E83]/30 px-3.5 py-1.5 text-xs font-semibold text-[#83C9B0] transition-colors hover:bg-[#197E83] hover:text-white"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {t('sim.harvestNow')}
                </button>
              </div>
            </div>

            {/* Timeline Scrubber */}
            <div className="mt-3">
              <div className="mb-1 flex justify-between font-mono text-[11px] text-[#83C9B0] tabular-nums">
                <span>{t('common.day')} 1</span>
                <span className="font-semibold text-white">
                  {t('sim.dayProgress', { current: currentDay, total: durationDays })}
                </span>
                <span>
                  {t('common.day')} {durationDays}
                </span>
              </div>
              <input
                type="range"
                aria-label={t('sim.durationDays')}
                min={1}
                max={durationDays}
                value={currentDay}
                onChange={(e) => {
                  setIsPlaying(false);
                  setCurrentDay(Number(e.target.value));
                }}
                className="w-full accent-[#83C9B0]"
              />
            </div>
          </div>

          {/* Compact Modeled Metrics & Saved Scenarios Strip */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-8">
              <div className="rounded-xl border border-[#102F36]/10 bg-white p-3.5">
                <p className="text-[11px] text-[#4A666B]">{t('sim.avgWeight')}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#102F36] tabular-nums">
                  {formatNumber(currentDayState.avgWeightG, lang, 1)} g
                </p>
              </div>
              <div className="rounded-xl border border-[#102F36]/10 bg-white p-3.5">
                <p className="text-[11px] text-[#4A666B]">{t('sim.biomass')}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#102F36] tabular-nums">
                  {formatNumber(currentDayState.biomassKg, lang, 1)} kg
                </p>
              </div>
              <div className="rounded-xl border border-[#102F36]/10 bg-white p-3.5">
                <p className="text-[11px] text-[#4A666B]">{t('sim.feedUsed')}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#102F36] tabular-nums">
                  {formatNumber(currentDayState.cumulativeFeedKg, lang, 1)} kg
                </p>
              </div>
              <div className="rounded-xl border border-[#102F36]/10 bg-white p-3.5">
                <p className="text-[11px] text-[#4A666B]">{t('sim.population')}</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#102F36] tabular-nums">
                  {formatNumber(currentDayState.survivingAnimals, lang, 0)}
                </p>
              </div>
              <div className="rounded-xl border border-[#102F36]/10 bg-white p-3.5">
                <p className="text-[11px] text-[#4A666B]">{t('sim.totalCost')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#102F36] tabular-nums">
                  {formatVnd(currentDayState.cumulativeCostVnd, lang)}
                </p>
              </div>
              <div className="rounded-xl border border-[#102F36]/10 bg-white p-3.5">
                <p className="text-[11px] text-[#4A666B]">{t('sim.estRevenue')}</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#102F36] tabular-nums">
                  {formatVnd(currentDayState.estimatedRevenueVnd, lang)}
                </p>
              </div>
              <div className="col-span-2 flex items-center justify-between rounded-xl border border-[#197E83]/25 bg-[#EDF5F0] p-3.5">
                <div>
                  <p className="text-[11px] font-semibold text-[#197E83]">
                    {t('sim.estBalance')}
                  </p>
                  <p
                    className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                      currentDayState.estimatedBalanceVnd >= 0
                        ? 'text-[#102F36]'
                        : 'text-[#B54B24]'
                    }`}
                  >
                    {formatVnd(currentDayState.estimatedBalanceVnd, lang)}
                  </p>
                </div>
                <div className="text-right text-[11px] text-[#4A666B] tabular-nums">
                  <p>{t('sim.breakEven')}</p>
                  <p className="font-mono font-semibold text-[#102F36]">
                    {result.break_even_price_vnd_per_kg
                      ? `${formatVnd(result.break_even_price_vnd_per_kg, lang)}/kg`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>

            {/* Saved Scenarios Panel */}
            <div className="space-y-3 rounded-2xl border border-[#102F36]/12 bg-white p-4 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#102F36]">
                  {t('sim.savedScenarios')}
                </h2>
                {savedScenarios.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('compare')}
                    className="text-xs font-semibold text-[#197E83] hover:underline"
                  >
                    {t('sim.compareTab')} →
                  </button>
                )}
              </div>

              {savedScenarios.length === 0 ? (
                <p className="text-xs text-[#4A666B]">{t('sim.noSavedScenarios')}</p>
              ) : (
                <ul className="max-h-[168px] space-y-2 overflow-y-auto">
                  {savedScenarios.map((sc) => (
                    <li key={sc.id}>
                      <button
                        type="button"
                        onClick={() => handleLoadSavedScenario(sc)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#102F36]/10 bg-[#F5F8F3] px-3 py-2 text-left transition-colors hover:border-[#197E83]"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#102F36]">
                            {sc.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#4A666B] tabular-nums">
                            {formatNumber(sc.results.harvest_biomass_kg, lang, 1)} kg ·{' '}
                            {formatVnd(sc.results.estimated_balance_vnd, lang)}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#197E83]">→</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Floating AquaMentor Companion */}
      <FloatingMentorCompanion
        contextLabel={`${speciesLabel} · ${t('sim.dayProgress', { current: currentDay, total: durationDays })}`}
        suggestions={[t('mentor.suggest4'), t('mentor.suggest1'), t('mentor.suggest5')]}
      />

      {/* Visually Guided 2-Step Setup Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title={t('sim.setupTitle')}
        subtitle={wizardStep === 1 ? t('sim.wizardStep1') : t('sim.wizardStep2')}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5">
          {/* Step Indicator */}
          <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setWizardStep(1)}
              className={`rounded-xl px-3 py-2 text-left transition-colors ${
                wizardStep === 1
                  ? 'bg-[#102F36] text-white'
                  : 'bg-[#EDF5F0] text-[#4A666B]'
              }`}
            >
              {t('sim.wizardStep1')}
            </button>
            <button
              type="button"
              onClick={() => setWizardStep(2)}
              className={`rounded-xl px-3 py-2 text-left transition-colors ${
                wizardStep === 2
                  ? 'bg-[#102F36] text-white'
                  : 'bg-[#EDF5F0] text-[#4A666B]'
              }`}
            >
              {t('sim.wizardStep2')}
            </button>
          </div>

          {wizardStep === 1 ? (
            <div className="space-y-4">
              {/* Source Mode */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#EDF5F0] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSimMode('new_trial')}
                  className={`rounded-lg py-2.5 transition-colors ${
                    simMode === 'new_trial'
                      ? 'bg-white text-[#102F36] shadow-xs'
                      : 'text-[#4A666B]'
                  }`}
                >
                  {t('sim.modeNewTrial')}
                </button>
                <button
                  type="button"
                  onClick={handleImportFarmCycle}
                  disabled={!selectedCycle}
                  className={`rounded-lg py-2.5 transition-colors disabled:opacity-45 ${
                    simMode === 'from_farm_cycle'
                      ? 'bg-white text-[#102F36] shadow-xs'
                      : 'text-[#4A666B]'
                  }`}
                >
                  {t('sim.modeFromFarm')}
                </button>
              </div>

              {/* Visual Species Cards */}
              <div>
                <p className="mb-2 text-xs font-semibold text-[#102F36]">
                  {t('sim.speciesSelect')}
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {speciesCatalog.map((sp) => {
                    const active = sp.id === speciesId;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => handleSelectSpecies(sp.id)}
                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-[#197E83] bg-[#EDF5F0] ring-1 ring-[#197E83]'
                            : 'border-[#102F36]/12 bg-white hover:border-[#197E83]/50'
                        }`}
                      >
                        {sp.id === 'monopterus_albus' ? (
                          <div className="h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-[#102F36]">
                            <img
                              src={MEKONG_ASSETS.speciesEel}
                              alt={lang === 'vi' ? sp.common_name_vi : sp.common_name_en}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <SpeciesIllustration
                            group={sp.group_id}
                            className="h-10 w-16 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#102F36]">
                            {lang === 'vi' ? sp.common_name_vi : sp.common_name_en}
                          </p>
                          <p className="truncate text-[11px] italic text-[#4A666B]">
                            {sp.scientific_name}
                          </p>
                          <p className="mt-0.5 text-[10px] font-medium text-[#197E83]">
                            {sp.support_level === 'operational_pilot'
                              ? t('home.speciesOperational')
                              : t('home.speciesCatalog')}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {selectedSpeciesEntry &&
                  selectedSpeciesEntry.support_level !== 'operational_pilot' && (
                    <p className="mt-2.5 flex items-start gap-1.5 text-[11px] text-[#6B4B1F]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      {t('sim.catalogOnlyNotice')}
                    </p>
                  )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#197E83] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#126166]"
                >
                  {t('sim.wizardNext')}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Step 2: Core Parameters */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sim-duration" className="mb-1 block text-xs font-medium text-[#4A666B]">
                    {t('sim.durationDays')}
                  </label>
                  <input
                    id="sim-duration"
                    type="number"
                    min={30}
                    max={240}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(30, Number(e.target.value)))}
                    className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sim-stocked" className="mb-1 block text-xs font-medium text-[#4A666B]">
                    {t('sim.stockedCount')}
                  </label>
                  <input
                    id="sim-stocked"
                    type="number"
                    min={10}
                    value={stockedCount}
                    onChange={(e) => setStockedCount(Math.max(10, Number(e.target.value)))}
                    className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sim-start-w" className="mb-1 block text-xs font-medium text-[#4A666B]">
                    {t('sim.startWeight')}
                  </label>
                  <input
                    id="sim-start-w"
                    type="number"
                    step="any"
                    min={0.1}
                    value={assumptions.starting_avg_weight_g}
                    onChange={(e) =>
                      setAssumptions({
                        ...assumptions,
                        starting_avg_weight_g: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sim-harvest-w" className="mb-1 block text-xs font-medium text-[#4A666B]">
                    {t('sim.harvestWeight')}
                  </label>
                  <input
                    id="sim-harvest-w"
                    type="number"
                    step="any"
                    min={1}
                    value={assumptions.harvest_avg_weight_g}
                    onChange={(e) =>
                      setAssumptions({
                        ...assumptions,
                        harvest_avg_weight_g: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sim-survival" className="mb-1 block text-xs font-medium text-[#4A666B]">
                    {t('sim.survival')}
                  </label>
                  <input
                    id="sim-survival"
                    type="number"
                    min={5}
                    max={100}
                    value={assumptions.survival_percent}
                    onChange={(e) =>
                      setAssumptions({
                        ...assumptions,
                        survival_percent: Math.min(100, Math.max(0, Number(e.target.value))),
                      })
                    }
                    className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sim-fcr" className="mb-1 block text-xs font-medium text-[#4A666B]">
                    {t('sim.fcr')}
                  </label>
                  <input
                    id="sim-fcr"
                    type="number"
                    step="any"
                    min={0.5}
                    max={5}
                    value={assumptions.fcr_assumed}
                    onChange={(e) =>
                      setAssumptions({
                        ...assumptions,
                        fcr_assumed: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Expandable Financial Assumptions */}
              <div className="border-t border-[#102F36]/10 pt-3">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  aria-expanded={advancedOpen}
                  className="flex w-full items-center justify-between text-xs font-semibold text-[#102F36]"
                >
                  <span>{t('sim.advancedAssumptions')}</span>
                  {advancedOpen ? (
                    <ChevronUp className="h-4 w-4 text-[#4A666B]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-[#4A666B]" />
                  )}
                </button>

                {advancedOpen && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="sim-feed-price" className="mb-1 block text-[11px] text-[#4A666B]">
                        {t('sim.feedPrice')}
                      </label>
                      <input
                        id="sim-feed-price"
                        type="number"
                        step="any"
                        min={0}
                        value={assumptions.feed_price_vnd_per_kg}
                        onChange={(e) =>
                          setAssumptions({
                            ...assumptions,
                            feed_price_vnd_per_kg: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-[#102F36]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-sell-price" className="mb-1 block text-[11px] text-[#4A666B]">
                        {t('sim.sellingPrice')}
                      </label>
                      <input
                        id="sim-sell-price"
                        type="number"
                        step="any"
                        min={0}
                        value={assumptions.selling_price_vnd_per_kg}
                        onChange={(e) =>
                          setAssumptions({
                            ...assumptions,
                            selling_price_vnd_per_kg: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-[#102F36]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-seed-price" className="mb-1 block text-[11px] text-[#4A666B]">
                        {t('sim.seedPrice')}
                      </label>
                      <input
                        id="sim-seed-price"
                        type="number"
                        step="any"
                        min={0}
                        value={assumptions.seed_price_vnd_per_animal}
                        onChange={(e) =>
                          setAssumptions({
                            ...assumptions,
                            seed_price_vnd_per_animal: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-[#102F36]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor="sim-other-cost" className="mb-1 block text-[11px] text-[#4A666B]">
                        {t('sim.otherCost')}
                      </label>
                      <input
                        id="sim-other-cost"
                        type="number"
                        step="any"
                        min={0}
                        value={assumptions.other_cost_vnd}
                        onChange={(e) =>
                          setAssumptions({
                            ...assumptions,
                            other_cost_vnd: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-[#102F36]/20 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setWizardStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#102F36]/15 bg-white px-4 py-2 text-xs font-semibold text-[#102F36]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {t('sim.wizardBack')}
                </button>
                <button
                  type="button"
                  disabled={calculating}
                  onClick={async () => {
                    const ok = await recalculate(
                      speciesId,
                      stockedCount,
                      assumptions,
                      simMode === 'from_farm_cycle' && selectedCycle
                        ? selectedCycle.id
                        : null
                    );
                    if (ok) setWizardOpen(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#197E83] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#126166] disabled:opacity-50"
                >
                  {t('sim.startTrial')}
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Connected-mode feed action: real backend timeline calculation, not decorative progress */}
      <Modal open={feedModalOpen} onClose={() => setFeedModalOpen(false)}
        title={lang === 'vi' ? 'Thêm thức ăn giả định' : 'Add simulated feed'}>
        <form onSubmit={handleConfirmFeed} className="space-y-4">
          <p className="text-sm text-[#4A666B]">
            {lang === 'vi'
              ? `Ngày ${currentDay}: lượng thức ăn bổ sung chỉ thay đổi tổng thức ăn và chi phí, không tự làm sinh vật tăng trưởng.`
              : `Day ${currentDay}: additional feed changes feed totals and costs, not animal growth.`}
          </p>
          <label className="block text-sm font-semibold text-[#102F36]" htmlFor="game-extra-feed">
            {lang === 'vi' ? 'Khối lượng bổ sung (kg)' : 'Additional feed (kg)'}
          </label>
          <input id="game-extra-feed" type="number" step="0.01" min="0.01" max="100000" required
            value={feedQuantity} onChange={e => setFeedQuantity(e.target.value)}
            className="w-full rounded-xl border border-[#102F36]/20 p-3" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFeedModalOpen(false)} className="rounded-lg border p-3">
              {t('common.cancel')}
            </button>
            <button type="submit" disabled={calculating} className="rounded-lg bg-[#197E83] px-4 py-3 text-white disabled:opacity-50">
              {calculating ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Save Scenario Modal */}
      <Modal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        title={t('sim.saveScenario')}
      >
        <form onSubmit={handleSaveScenario} className="space-y-4">
          <div>
            <label htmlFor="scenario-name-input" className="mb-1 block text-xs font-semibold text-[#102F36]">
              {t('sim.scenarioName')} *
            </label>
            <input
              id="scenario-name-input"
              type="text"
              required
              minLength={2}
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="w-full rounded-lg border border-[#102F36]/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveModalOpen(false)}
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
