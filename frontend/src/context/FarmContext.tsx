import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  CultureSystemRead,
  CycleRead,
  FarmMapResponse,
  FarmMapUnit,
  FarmRead,
  SpeciesCatalogEntry,
} from '../types/api';
import type { RouteId } from '../types/domain';
import { listCultureSystems, listSpeciesCatalog } from '../api/auth';
import { getFarmMap, listFarms } from '../api/farms';
import { useAuth } from './AuthContext';

export interface CrossModuleIntent {
  simMode?: 'new_trial' | 'from_farm_cycle';
  mentorPrefill?: string;
  mentorAttachContext?: boolean;
  mentorScenarioIds?: [number, number];
}

interface FarmContextValue {
  route: RouteId;
  navigate: (route: RouteId, intent?: CrossModuleIntent) => void;
  pendingIntent: CrossModuleIntent | null;
  consumeIntent: () => void;

  speciesCatalog: SpeciesCatalogEntry[];
  cultureSystems: CultureSystemRead[];
  farms: FarmRead[];
  selectedFarmId: number | null;
  setSelectedFarmId: (farmId: number | null) => void;
  selectedFarm: FarmRead | null;

  farmMap: FarmMapResponse | null;
  selectedUnitId: number | null;
  setSelectedUnitId: (unitId: number | null) => void;
  selectedUnit: FarmMapUnit | null;

  selectedCycleId: number | null;
  setSelectedCycleId: (cycleId: number | null) => void;
  selectedCycle: CycleRead | null;

  selectedSpecies: SpeciesCatalogEntry | null;

  loadingFarms: boolean;
  farmError: string | null;
  refreshFarms: () => Promise<void>;
  refreshFarmMap: (farmId?: number) => Promise<void>;
  setFarmMapDirect: (map: FarmMapResponse) => void;
  journalRevision: number;
  bumpJournalRevision: () => void;
}

const FarmContext = createContext<FarmContextValue | null>(null);

const VALID_ROUTES: RouteId[] = ['home', 'farm', 'simulation', 'mentor', 'passport'];

function readInitialRoute(): RouteId {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.replace(/^#\/?/, '') as RouteId;
    if (VALID_ROUTES.includes(hash)) return hash;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'farm';
  }
  return 'home';
}

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const { mode, user, formatApiError } = useAuth();
  const [route, setRoute] = useState<RouteId>(readInitialRoute);
  const [pendingIntent, setPendingIntent] = useState<CrossModuleIntent | null>(null);

  const [speciesCatalog, setSpeciesCatalog] = useState<SpeciesCatalogEntry[]>([]);
  const [cultureSystems, setCultureSystems] = useState<CultureSystemRead[]>([]);
  const [farms, setFarms] = useState<FarmRead[]>([]);
  const [selectedFarmId, setSelectedFarmIdState] = useState<number | null>(null);
  const [farmMap, setFarmMap] = useState<FarmMapResponse | null>(null);
  const [selectedUnitId, setSelectedUnitIdState] = useState<number | null>(null);
  const [selectedCycleId, setSelectedCycleId] = useState<number | null>(null);

  const [loadingFarms, setLoadingFarms] = useState<boolean>(false);
  const [farmError, setFarmError] = useState<string | null>(null);
  const [journalRevision, setJournalRevision] = useState<number>(0);

  const bumpJournalRevision = useCallback(() => {
    setJournalRevision((n) => n + 1);
  }, []);

  const navigate = useCallback((nextRoute: RouteId, intent?: CrossModuleIntent) => {
    setRoute(nextRoute);
    if (intent) {
      setPendingIntent(intent);
    }
    if (typeof window !== 'undefined') {
      window.location.hash = `#/${nextRoute}`;
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '') as RouteId;
      if (VALID_ROUTES.includes(hash)) {
        setRoute(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const consumeIntent = useCallback(() => {
    setPendingIntent(null);
  }, []);

  // Load species catalog & culture systems
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [catalog, systems] = await Promise.all([
          listSpeciesCatalog(mode),
          listCultureSystems(mode),
        ]);
        if (!active) return;
        setSpeciesCatalog(catalog);
        setCultureSystems(systems);
      } catch {
        // Handled per-view if connected mode is offline
      }
    })();
    return () => {
      active = false;
    };
  }, [mode]);

  const refreshFarmMap = useCallback(
    async (explicitFarmId?: number) => {
      const targetId = explicitFarmId ?? selectedFarmId;
      if (!targetId) {
        setFarmMap(null);
        return;
      }
      try {
        const mapData = await getFarmMap(mode, targetId);
        setFarmMap(mapData);
        setFarmError(null);

        // Preserve existing selected unit if still on this map; otherwise prefer A05 or first stocked unit
        setSelectedUnitIdState((prevUnitId) => {
          if (prevUnitId && mapData.units.some((u) => u.id === prevUnitId)) {
            return prevUnitId;
          }
          const a05 = mapData.units.find((u) => u.name === 'A05');
          const firstActive = mapData.units.find((u) => u.latest_cycle);
          const fallback = a05 ?? firstActive ?? mapData.units[0] ?? null;
          return fallback ? fallback.id : null;
        });
      } catch (err) {
        setFarmError(formatApiError(err));
        setFarmMap(null);
      }
    },
    [mode, selectedFarmId, formatApiError]
  );

  const refreshFarms = useCallback(async () => {
    setLoadingFarms(true);
    setFarmError(null);
    try {
      const list = await listFarms(mode);
      setFarms(list);
      setSelectedFarmIdState((prev) => {
        if (prev && list.some((f) => f.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setFarmError(formatApiError(err));
      setFarms([]);
      setFarmMap(null);
    } finally {
      setLoadingFarms(false);
    }
  }, [mode, formatApiError]);

  useEffect(() => {
    if (mode === 'preview' || user) {
      void refreshFarms();
    } else {
      setFarms([]);
      setFarmMap(null);
      setSelectedFarmIdState(null);
      setSelectedUnitIdState(null);
      setSelectedCycleId(null);
    }
  }, [mode, user, refreshFarms]);

  useEffect(() => {
    if (selectedFarmId) {
      void refreshFarmMap(selectedFarmId);
    } else {
      setFarmMap(null);
      setSelectedUnitIdState(null);
      setSelectedCycleId(null);
    }
  }, [selectedFarmId, refreshFarmMap]);

  const setSelectedFarmId = useCallback((farmId: number | null) => {
    setSelectedFarmIdState(farmId);
    setSelectedUnitIdState(null);
    setSelectedCycleId(null);
  }, []);

  const setSelectedUnitId = useCallback((unitId: number | null) => {
    setSelectedUnitIdState(unitId);
  }, []);

  const selectedUnit = useMemo(() => {
    if (!farmMap || !selectedUnitId) return null;
    return farmMap.units.find((u) => u.id === selectedUnitId) ?? null;
  }, [farmMap, selectedUnitId]);

  useEffect(() => {
    if (selectedUnit?.latest_cycle) {
      setSelectedCycleId(selectedUnit.latest_cycle.id);
    } else if (selectedUnit) {
      setSelectedCycleId(null);
    }
  }, [selectedUnit]);

  const selectedFarm = useMemo(
    () => farms.find((f) => f.id === selectedFarmId) ?? null,
    [farms, selectedFarmId]
  );

  const selectedCycle = selectedUnit?.latest_cycle ?? null;

  const selectedSpecies = useMemo(() => {
    const id = selectedCycle?.species_id ?? 'monopterus_albus';
    return speciesCatalog.find((s) => s.id === id) ?? speciesCatalog[0] ?? null;
  }, [selectedCycle, speciesCatalog]);

  return (
    <FarmContext.Provider
      value={{
        route,
        navigate,
        pendingIntent,
        consumeIntent,
        speciesCatalog,
        cultureSystems,
        farms,
        selectedFarmId,
        setSelectedFarmId,
        selectedFarm,
        farmMap,
        selectedUnitId,
        setSelectedUnitId,
        selectedUnit,
        selectedCycleId,
        setSelectedCycleId,
        selectedCycle,
        selectedSpecies,
        loadingFarms,
        farmError,
        refreshFarms,
        refreshFarmMap,
        setFarmMapDirect: setFarmMap,
        journalRevision,
        bumpJournalRevision,
      }}
    >
      {children}
    </FarmContext.Provider>
  );
}

export function useFarm(): FarmContextValue {
  const ctx = useContext(FarmContext);
  if (!ctx) {
    throw new Error('useFarm must be used within FarmProvider');
  }
  return ctx;
}
