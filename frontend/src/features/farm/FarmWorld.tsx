import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Grid,
  Image as ImageIcon,
  MapPin,
  Edit3,
  Layers,
  Eye,
  Utensils,
  Droplets,
  Scale,
  Wallet,
  Wrench,
  BookOpen,
  Sliders,
  FileText,
  X,
} from 'lucide-react';
import type {
  BackgroundOptions,
  GenerateInput,
  GeometryInput,
  LocationInput,
  UnitType,
} from '../../types/api';
import {
  arrangeFarmUnits,
  createFarm,
  createUnitCycle,
  deleteEmptyMapUnit,
  deleteFarmImage,
  generateFarmUnits,
  patchUnitInfo,
  saveUnitGeometry,
  updateFarmBackground,
  updateFarmLocation,
  uploadFarmImage,
} from '../../api/farms';
import {
  addCareActivity,
  addExpenseRecord,
  addFeedingRecord,
  addGrowthSample,
  addWaterRecord,
  loadCycleJournal,
  type CycleJournalBundle,
} from '../../api/journals';
import { useAuth } from '../../context/AuthContext';
import { useFarm } from '../../context/FarmContext';
import { useLanguage } from '../../context/LanguageContext';
import { daysSince, formatNumber } from '../../i18n';
import { ErrorPanel, LoadingPanel } from '../../components/UiPrimitives';
import { FloatingMentorCompanion } from '../mentor/FloatingMentorCompanion';
import { FarmMap } from './FarmMap';
import { FarmUnitPanel, type JournalActionType } from './FarmUnitPanel';
import { TankInspectionScene } from './TankInspectionScene';
import {
  BackgroundImageModal,
  CreateFarmModal,
  EditUnitModal,
  GenerateLayoutModal,
  GpsLocationModal,
  JournalActionModal,
  StartCycleModal,
} from './FarmModals';

export function FarmWorld() {
  const { lang, t } = useLanguage();
  const { mode, user, pushToast, formatApiError, setAccountModalOpen } = useAuth();
  const {
    farms,
    selectedFarmId,
    setSelectedFarmId,
    farmMap,
    selectedUnitId,
    setSelectedUnitId,
    selectedUnit,
    selectedCycle,
    speciesCatalog,
    loadingFarms,
    farmError,
    refreshFarms,
    refreshFarmMap,
    setFarmMapDirect,
    bumpJournalRevision,
    journalRevision,
    navigate,
  } = useFarm();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | UnitType>('all');
  const [editMode, setEditMode] = useState(false);
  const [draftGeometries, setDraftGeometries] = useState<
    Record<number, GeometryInput>
  >({});
  const [feedingBurstUnitId, setFeedingBurstUnitId] = useState<number | null>(null);

  // World-first overlay drawers (keep 2.5D farm dominant by default)
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [journalDrawerOpen, setJournalDrawerOpen] = useState(false);
  const [closeUpOpen, setCloseUpOpen] = useState(false);
  const [selectedBundle, setSelectedBundle] = useState<CycleJournalBundle | null>(
    null
  );

  // Modals
  const [createFarmOpen, setCreateFarmOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [gpsModalOpen, setGpsModalOpen] = useState(false);
  const [editUnitOpen, setEditUnitOpen] = useState(false);
  const [startCycleOpen, setStartCycleOpen] = useState(false);
  const [journalAction, setJournalAction] = useState<JournalActionType | null>(null);

  // Load selected cycle bundle quietly for the contextual HUD dock & tank close-up
  useEffect(() => {
    if (!selectedCycle) {
      setSelectedBundle(null);
      return;
    }
    let active = true;
    loadCycleJournal(mode, selectedCycle.id)
      .then((res) => {
        if (active) setSelectedBundle(res);
      })
      .catch(() => {
        // Drawer shows explicit error when opened
      });
    return () => {
      active = false;
    };
  }, [mode, selectedCycle?.id, journalRevision]);

  const handleBundleLoaded = useCallback((b: CycleJournalBundle | null) => {
    setSelectedBundle(b);
  }, []);

  const speciesNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const sp of speciesCatalog) {
      map[sp.id] = lang === 'vi' ? sp.common_name_vi : sp.common_name_en;
    }
    return map;
  }, [speciesCatalog, lang]);

  const filteredUnits = useMemo(() => {
    if (!farmMap) return [];
    const q = searchQuery.trim().toLowerCase();
    return farmMap.units.filter((u) => {
      const matchesType =
        typeFilter === 'all' ||
        u.unit_type === typeFilter ||
        (typeFilter === 'pond' && u.unit_type === 'lined_pond');
      const spName = u.latest_cycle
        ? (speciesNameById[u.latest_cycle.species_id] ?? '').toLowerCase()
        : '';
      const matchesQuery =
        !q || u.name.toLowerCase().includes(q) || spName.includes(q);
      return matchesType && matchesQuery;
    });
  }, [farmMap, searchQuery, typeFilter, speciesNameById]);

  const matchingUnitIds = useMemo(
    () => new Set(filteredUnits.map((u) => u.id)),
    [filteredUnits]
  );

  const hasActiveSearch = Boolean(searchQuery.trim() || typeFilter !== 'all');

  const handleCreateFarm = async (name: string, region: string) => {
    try {
      const created = await createFarm(mode, { name, region: region || null });
      await refreshFarms();
      setSelectedFarmId(created.id);
      pushToast('success', t('farm.farmCreated'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleGenerateLayout = async (payload: GenerateInput) => {
    if (!selectedFarmId) return;
    try {
      const updated = await generateFarmUnits(mode, selectedFarmId, payload);
      setFarmMapDirect(updated);
      pushToast(
        'success',
        t('farm.generatedSuccess', { count: payload.rows * payload.columns })
      );
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleSaveLayout = async () => {
    if (!selectedFarmId) return;
    try {
      const entries = Object.entries(draftGeometries);
      for (const [idStr, geom] of entries) {
        await saveUnitGeometry(mode, selectedFarmId, Number(idStr), geom);
      }
      await refreshFarmMap(selectedFarmId);
      setDraftGeometries({});
      setEditMode(false);
      pushToast('success', t('farm.layoutSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleArrangeGrid = async () => {
    if (!selectedFarmId) return;
    try {
      const updated = await arrangeFarmUnits(mode, selectedFarmId, 5);
      setFarmMapDirect(updated);
      setDraftGeometries({});
      pushToast('success', t('farm.layoutSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleUploadImage = async (file: File) => {
    if (!selectedFarmId) return;
    try {
      await uploadFarmImage(mode, selectedFarmId, file);
      await refreshFarmMap(selectedFarmId);
      pushToast('success', t('farm.imageSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleDeleteImage = async () => {
    if (!selectedFarmId) return;
    try {
      await deleteFarmImage(mode, selectedFarmId);
      await refreshFarmMap(selectedFarmId);
      pushToast('info', t('farm.imageSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleUpdateBg = async (opts: BackgroundOptions) => {
    if (!selectedFarmId) return;
    try {
      await updateFarmBackground(mode, selectedFarmId, opts);
      await refreshFarmMap(selectedFarmId);
      pushToast('success', t('farm.imageSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleSaveLocation = async (loc: LocationInput) => {
    if (!selectedFarmId) return;
    try {
      await updateFarmLocation(mode, selectedFarmId, loc);
      await refreshFarmMap(selectedFarmId);
      pushToast('success', t('farm.gpsSaved'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleEditUnitSave = async (
    patch: {
      name: string;
      unit_type: 'tank' | 'pond' | 'cage';
      culture_system_id: 'mudfree_tank' | 'record_only_generic';
    },
    geometry: GeometryInput
  ) => {
    if (!selectedFarmId || !selectedUnit) return;
    try {
      await patchUnitInfo(mode, selectedFarmId, selectedUnit.id, patch);
      await saveUnitGeometry(mode, selectedFarmId, selectedUnit.id, geometry);
      await refreshFarmMap(selectedFarmId);
      pushToast('success', t('farm.unitUpdated'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleDeleteUnit = async () => {
    if (!selectedFarmId || !selectedUnit) return;
    try {
      const res = await deleteEmptyMapUnit(mode, selectedFarmId, selectedUnit.id);
      if (!res.deleted) {
        pushToast('warning', t('farm.deleteBlocked'));
        return;
      }
      await refreshFarmMap(selectedFarmId);
      pushToast('success', t('farm.unitDeleted'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const handleCreateCycle = async (payload: {
    species_id: string;
    start_date: string;
    planned_end_date: string | null;
    stocked_count: number;
    stocked_avg_weight_g: number | null;
  }) => {
    if (!selectedUnit) return;
    try {
      await createUnitCycle(mode, selectedUnit.id, payload);
      await refreshFarmMap();
      bumpJournalRevision();
      pushToast('success', t('farm.cycleCreated'));
    } catch (err) {
      pushToast('error', formatApiError(err));
    }
  };

  const triggerFeedingBurst = (unitId: number) => {
    setFeedingBurstUnitId(unitId);
    window.setTimeout(() => {
      setFeedingBurstUnitId((prev) => (prev === unitId ? null : prev));
    }, 1500);
  };

  if (mode === 'connected' && !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="space-y-4 rounded-2xl border border-[#102F36]/15 bg-white p-8">
          <h1 className="text-xl font-bold text-[#102F36]">{t('auth.notSignedIn')}</h1>
          <p className="text-sm text-[#4A666B]">{t('mode.connectedDesc')}</p>
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="rounded-xl bg-[#197E83] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#126166]"
          >
            {t('auth.signIn')}
          </button>
        </div>
      </div>
    );
  }

  const selectedSpeciesLabel = selectedCycle
    ? speciesNameById[selectedCycle.species_id] ?? selectedCycle.species_id
    : null;
  const latestWater =
    selectedBundle?.waters[selectedBundle.waters.length - 1] ?? null;

  return (
    <div className="mx-auto max-w-[1440px] space-y-3 px-3 pt-3 pb-24 sm:px-6 md:pb-8">
      {/* Compact Game-World Command Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-bold text-[#102F36] sm:text-xl">
            {t('farm.title')}
          </h1>

          <select
            aria-label={t('common.selectFarm')}
            value={selectedFarmId ?? ''}
            onChange={(e) => setSelectedFarmId(Number(e.target.value) || null)}
            className="h-9 rounded-lg border border-[#102F36]/15 bg-white px-3 text-xs font-semibold text-[#102F36] sm:text-sm"
          >
            {farms.map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.name}
                {farm.region ? ` — ${farm.region}` : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setCreateFarmOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#102F36]/15 bg-white px-3 text-xs font-semibold text-[#102F36] whitespace-nowrap transition-colors hover:border-[#197E83] hover:bg-[#EDF5F0]"
          >
            <Plus className="h-3.5 w-3.5 text-[#197E83]" />
            {t('farm.createFarm')}
          </button>
        </div>

        {/* Mapping & Drawer Controls */}
        {farmMap && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setExplorerOpen((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                explorerOpen
                  ? 'bg-[#102F36] text-[#83C9B0]'
                  : 'border border-[#102F36]/15 bg-white text-[#102F36] hover:bg-[#EDF5F0]'
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[#197E83]" />
              {t('farm.toggleUnits')} ({farmMap.units.length})
            </button>

            <button
              type="button"
              onClick={() => setGenerateOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#102F36]/15 bg-white px-2.5 text-xs font-medium text-[#102F36] whitespace-nowrap hover:bg-[#EDF5F0]"
            >
              <Grid className="h-3.5 w-3.5 text-[#197E83]" />
              <span className="hidden sm:inline">{t('farm.modeGenerate')}</span>
            </button>
            <button
              type="button"
              onClick={() => setImageModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#102F36]/15 bg-white px-2.5 text-xs font-medium text-[#102F36] whitespace-nowrap hover:bg-[#EDF5F0]"
            >
              <ImageIcon className="h-3.5 w-3.5 text-[#197E83]" />
              <span className="hidden sm:inline">{t('farm.modeImage')}</span>
            </button>
            <button
              type="button"
              onClick={() => setGpsModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#102F36]/15 bg-white px-2.5 text-xs font-medium text-[#102F36] whitespace-nowrap hover:bg-[#EDF5F0]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#197E83]" />
              <span className="hidden sm:inline">{t('farm.modeGps')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (editMode) setDraftGeometries({});
                setEditMode(!editMode);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                editMode
                  ? 'bg-[#D79560] text-[#102F36]'
                  : 'border border-[#197E83]/40 bg-[#EDF5F0] text-[#102F36] hover:bg-[#DCEFE7]'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editMode ? t('farm.doneEditing') : t('farm.editLayout')}
            </button>
          </div>
        )}
      </div>

      {loadingFarms ? (
        <LoadingPanel />
      ) : farmError ? (
        <ErrorPanel message={farmError} onRetry={() => void refreshFarms()} />
      ) : !farmMap ? (
        <div className="rounded-2xl border border-[#102F36]/12 bg-white p-10 text-center">
          <p className="text-sm text-[#4A666B]">{t('common.noFarmSelected')}</p>
          <button
            type="button"
            onClick={() => setCreateFarmOpen(true)}
            className="mt-4 rounded-xl bg-[#197E83] px-5 py-2.5 text-sm font-semibold text-white"
          >
            {t('farm.createFarm')}
          </button>
        </div>
      ) : (
        /* WORLD-FIRST 2.5D INTERACTIVE FARM STAGE */
        <div className="relative">
          {/* Dominant Full-Width Illustrated 2.5D Farm World Canvas */}
          <section
            aria-label={t('farm.title')}
            className="relative h-[500px] sm:h-[580px] lg:h-[calc(100vh-272px)] lg:min-h-[480px]"
          >
            <FarmMap
              farmMap={farmMap}
              selectedUnitId={selectedUnitId}
              matchingUnitIds={matchingUnitIds}
              hasActiveSearch={hasActiveSearch}
              editMode={editMode}
              draftGeometries={draftGeometries}
              feedingBurstUnitId={feedingBurstUnitId}
              onSelectUnit={(id) => {
                setSelectedUnitId(id);
              }}
              onUpdateDraftGeometry={(id, geom) =>
                setDraftGeometries((prev) => ({ ...prev, [id]: geom }))
              }
              onSaveLayout={() => void handleSaveLayout()}
              onCancelLayout={() => {
                setDraftGeometries({});
                setEditMode(false);
              }}
              onArrangeGrid={() => void handleArrangeGrid()}
              speciesNameById={speciesNameById}
            />

            {/* Floating Collapsible Unit Explorer Drawer (Left Side Overlay) */}
            {explorerOpen && (
              <aside
                aria-label={t('farm.unitExplorer')}
                className="mekong-hud-light absolute top-14 left-3 z-20 flex max-h-[calc(100%-7rem)] w-[275px] flex-col overflow-hidden rounded-2xl sm:w-[300px]"
              >
                <div className="flex items-center justify-between border-b border-[#102F36]/10 bg-[#102F36] px-3.5 py-2.5 text-[#F5F8F3]">
                  <span className="text-xs font-semibold">
                    {t('farm.unitExplorer')} ({filteredUnits.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setExplorerOpen(false)}
                    aria-label={t('common.close')}
                    className="rounded p-1 text-[#83C9B0] hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-2 border-b border-[#102F36]/10 p-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#4A666B]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('farm.searchUnits')}
                      aria-label={t('farm.searchUnits')}
                      className="w-full rounded-lg border border-[#102F36]/15 bg-white py-1.5 pr-3 pl-8 text-xs text-[#102F36]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['all', 'farm.allTypes'],
                        ['tank', 'farm.typeTank'],
                        ['pond', 'farm.typePond'],
                        ['cage', 'farm.typeCage'],
                      ] as const
                    ).map(([key, labelKey]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTypeFilter(key)}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                          typeFilter === key
                            ? 'bg-[#102F36] text-white'
                            : 'bg-[#EDF5F0] text-[#4A666B] hover:text-[#102F36]'
                        }`}
                      >
                        {t(labelKey)}
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="flex-1 divide-y divide-[#102F36]/8 overflow-y-auto bg-white">
                  {filteredUnits.map((u) => {
                    const selected = u.id === selectedUnitId;
                    const spLabel = u.latest_cycle
                      ? speciesNameById[u.latest_cycle.species_id] ??
                        u.latest_cycle.species_id
                      : t('farm.noActiveCycle');
                    return (
                      <li key={u.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUnitId(u.id);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                            selected
                              ? 'bg-[#EDF5F0] text-[#102F36]'
                              : 'bg-white text-[#102F36] hover:bg-[#F5F8F3]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-xs font-bold text-[#102F36]">
                              {u.name}
                            </p>
                            <p className="truncate text-[11px] text-[#4A666B]">
                              {spLabel}
                            </p>
                          </div>
                          {u.latest_cycle && (
                            <span className="shrink-0 font-mono text-[11px] font-semibold text-[#197E83] tabular-nums">
                              {formatNumber(u.latest_cycle.stocked_count, lang, 0)}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>
            )}

            {/* Slide-Over Unit Journal & Inspector Drawer (Right Side Overlay, On-Demand) */}
            {journalDrawerOpen && (
              <div className="absolute top-14 right-3 bottom-3 z-20 w-[calc(100%-1.5rem)] max-w-[380px]">
                <FarmUnitPanel
                  unit={selectedUnit}
                  onOpenJournalAction={(act) => setJournalAction(act)}
                  onOpenEditUnit={() => setEditUnitOpen(true)}
                  onOpenStartCycle={() => setStartCycleOpen(true)}
                  onOpenCloseUp={() => setCloseUpOpen(true)}
                  onCloseDrawer={() => setJournalDrawerOpen(false)}
                  onBundleLoaded={handleBundleLoaded}
                />
              </div>
            )}
          </section>

          {/* Contextual Selected Unit Action Dock (Clean HUD Strip Directly Below World) */}
          {selectedUnit && (
            <section
              aria-label={`${selectedUnit.name} ${t('farm.quickActions')}`}
              className="mt-3 rounded-2xl border border-[#102F36]/15 bg-[#102F36] px-4 py-3 text-[#F5F8F3] shadow-lg"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Unit Identity & Quick Live Telemetry */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-[#197E83] px-2.5 py-1 font-mono text-sm font-bold text-white">
                      {selectedUnit.name}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white">
                        {selectedSpeciesLabel ?? t('farm.noActiveCycle')}
                      </p>
                      <p className="text-[11px] text-[#83C9B0] tabular-nums">
                        {selectedCycle
                          ? `${t('farm.stockingDay', { day: daysSince(selectedCycle.start_date) })} · ${formatNumber(selectedCycle.stocked_count, lang, 0)} ${t('common.animals')}`
                          : t('farm.systemGeneric')}
                      </p>
                    </div>
                  </div>

                  {selectedCycle && selectedBundle && (
                    <div className="hidden items-center gap-3 border-l border-white/15 pl-4 font-mono text-[11px] text-[#F5F8F3]/85 tabular-nums xl:flex">
                      <span>
                        {t('journal.totalFeed')}:{' '}
                        <strong className="text-[#83C9B0]">
                          {formatNumber(selectedBundle.summary.feed_total_kg, lang, 1)} kg
                        </strong>
                      </span>
                      {latestWater && (
                        <span>
                          {latestWater.temperature_c ?? '—'}°C · pH{' '}
                          {latestWater.ph ?? '—'} · DO{' '}
                          {latestWater.dissolved_oxygen_mg_l ?? '—'}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Contextual Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCloseUpOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D79560] px-3 py-1.5 text-xs font-semibold text-[#102F36] transition-colors hover:bg-[#E2A572]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t('farm.inspectUnit')}
                  </button>

                  {selectedCycle ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setJournalAction('feeding')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#197E83] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E9298]"
                      >
                        <Utensils className="h-3.5 w-3.5" />
                        {t('journal.recordFeeding')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setJournalAction('water')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
                      >
                        <Droplets className="h-3.5 w-3.5 text-[#83C9B0]" />
                        {t('journal.recordWater')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setJournalAction('growth')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
                      >
                        <Scale className="h-3.5 w-3.5 text-[#83C9B0]" />
                        <span className="hidden sm:inline">{t('journal.recordGrowth')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setJournalAction('expense')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
                      >
                        <Wallet className="h-3.5 w-3.5 text-[#83C9B0]" />
                        <span className="hidden md:inline">{t('journal.recordExpense')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setJournalAction('care')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
                      >
                        <Wrench className="h-3.5 w-3.5 text-[#83C9B0]" />
                        <span className="hidden lg:inline">{t('journal.recordCare')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          navigate('simulation', { simMode: 'from_farm_cycle' })
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#83C9B0]/35 bg-[#102F36] px-2.5 py-1.5 text-xs font-medium text-[#83C9B0] transition-colors hover:bg-white/10"
                      >
                        <Sliders className="h-3.5 w-3.5" />
                        <span className="hidden xl:inline">{t('journal.openSim')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('passport')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#83C9B0]/35 bg-[#102F36] px-2.5 py-1.5 text-xs font-medium text-[#83C9B0] transition-colors hover:bg-white/10"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span className="hidden xl:inline">{t('journal.openPassport')}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStartCycleOpen(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#197E83] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E9298]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t('farm.startNewCycle')}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setJournalDrawerOpen((v) => !v)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      journalDrawerOpen
                        ? 'bg-[#83C9B0] text-[#102F36]'
                        : 'border border-white/20 bg-white/15 text-white hover:bg-white/25'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {t('farm.openDetails')}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Subtle Floating AquaMentor Companion */}
      <FloatingMentorCompanion />

      {/* Tank Close-Up Inspection Scene Modal */}
      <TankInspectionScene
        open={closeUpOpen}
        unit={selectedUnit}
        bundle={selectedBundle}
        onClose={() => setCloseUpOpen(false)}
        onOpenJournalAction={(act) => setJournalAction(act)}
        onOpenStartCycle={() => setStartCycleOpen(true)}
      />

      {/* Modals */}
      <CreateFarmModal
        open={createFarmOpen}
        onClose={() => setCreateFarmOpen(false)}
        onSubmit={handleCreateFarm}
      />

      <GenerateLayoutModal
        open={generateOpen}
        onClose={() => setGenerateOpen(false)}
        onGenerate={handleGenerateLayout}
      />

      {farmMap && (
        <BackgroundImageModal
          open={imageModalOpen}
          onClose={() => setImageModalOpen(false)}
          farmMap={farmMap}
          onUploadImage={handleUploadImage}
          onDeleteImage={handleDeleteImage}
          onUpdateOptions={handleUpdateBg}
        />
      )}

      {farmMap && (
        <GpsLocationModal
          open={gpsModalOpen}
          onClose={() => setGpsModalOpen(false)}
          location={farmMap.location}
          onSaveLocation={handleSaveLocation}
        />
      )}

      <EditUnitModal
        open={editUnitOpen}
        onClose={() => setEditUnitOpen(false)}
        unit={selectedUnit}
        onSave={handleEditUnitSave}
        onDelete={handleDeleteUnit}
      />

      <StartCycleModal
        open={startCycleOpen}
        onClose={() => setStartCycleOpen(false)}
        speciesCatalog={speciesCatalog}
        onCreateCycle={handleCreateCycle}
      />

      {selectedUnit && selectedCycle && (
        <JournalActionModal
          action={journalAction}
          unitName={selectedUnit.name}
          onClose={() => setJournalAction(null)}
          onSubmitFeeding={async (data) => {
            try {
              await addFeedingRecord(mode, selectedCycle.id, data);
              bumpJournalRevision();
              triggerFeedingBurst(selectedUnit.id);
              pushToast(
                'success',
                t('journal.feedingSaved', {
                  amount: formatNumber(data.amount_kg, lang, 2),
                })
              );
            } catch (err) {
              pushToast('error', formatApiError(err));
            }
          }}
          onSubmitWater={async (data) => {
            try {
              await addWaterRecord(mode, selectedCycle.id, data);
              bumpJournalRevision();
              pushToast('success', t('journal.waterSaved'));
            } catch (err) {
              pushToast('error', formatApiError(err));
            }
          }}
          onSubmitGrowth={async (data) => {
            try {
              await addGrowthSample(mode, selectedCycle.id, data);
              bumpJournalRevision();
              pushToast('success', t('journal.growthSaved'));
            } catch (err) {
              pushToast('error', formatApiError(err));
            }
          }}
          onSubmitExpense={async (data) => {
            try {
              await addExpenseRecord(mode, selectedCycle.id, data);
              bumpJournalRevision();
              pushToast('success', t('journal.expenseSaved'));
            } catch (err) {
              pushToast('error', formatApiError(err));
            }
          }}
          onSubmitCare={async (data) => {
            try {
              await addCareActivity(mode, selectedCycle.id, data);
              bumpJournalRevision();
              pushToast('success', t('journal.careSaved'));
            } catch (err) {
              pushToast('error', formatApiError(err));
            }
          }}
        />
      )}
    </div>
  );
}
