import type {
  AppMode,
  BackgroundOptions,
  CycleCreate,
  CycleRead,
  FarmCreate,
  FarmCycleOverviewItem,
  FarmMapResponse,
  FarmMapUnit,
  FarmRead,
  GenerateInput,
  GeometryInput,
  LocationInput,
  RecordUnitCreate,
  RecordUnitRead,
  UnitInfoPatch,
} from '../types/api';
import { demoAdapter } from '../demo/demoAdapter';
import { apiRequest, getApiBaseUrl } from './client';

export async function listFarms(mode: AppMode): Promise<FarmRead[]> {
  if (mode === 'preview') return demoAdapter.listFarms();
  return apiRequest<FarmRead[]>('/api/farms');
}

export async function createFarm(
  mode: AppMode,
  payload: FarmCreate
): Promise<FarmRead> {
  if (mode === 'preview') return demoAdapter.createFarm(payload);
  return apiRequest<FarmRead>('/api/farms', {
    method: 'POST',
    body: payload,
  });
}

export async function getFarmMap(
  mode: AppMode,
  farmId: number
): Promise<FarmMapResponse> {
  if (mode === 'preview') return demoAdapter.getFarmMap(farmId);

  // The real FastAPI map endpoint contains geometry ONLY, not farming-unit
  // metadata. Join it with the owned /units list; never mistake geometry IDs for
  // unit IDs or silently display an empty farm when no geometry was saved.
  const [rawMap, realUnits, overview] = await Promise.all([
    apiRequest<{
      image?: { url?: string } | null;
      location?: LocationInput | null;
      background?: BackgroundOptions;
      units?: Array<{ unit_id: number } & GeometryInput>;
    }>(`/api/farms/${farmId}/map`),
    apiRequest<RecordUnitRead[]>(`/api/farms/${farmId}/units`),
    apiRequest<Array<{unit_id: number; cycle_id: number; species_id: string; status: string}>>(
      `/api/farms/${farmId}/cycle-overview`
    ),
  ]);
  const geometryByUnit = new Map((rawMap.units ?? []).map(g => [g.unit_id, g]));
  const cycleUnitIds = new Set(overview.map(item => item.unit_id));
  // Latest authorized cycle objects are retrieved from the owner-scoped endpoint.
  // Avoid synthesizing fake stocking dates, weights or population values.
  const cyclesForUnits = await Promise.all(realUnits
    .filter(unit => cycleUnitIds.has(unit.id))
    .map(async (unit) => {
      const cycles = await apiRequest<CycleRead[]>(`/api/units/${unit.id}/cycles`);
      return [unit.id, cycles[cycles.length - 1] ?? null] as const;
    }));
  const cycleByUnit = new Map<number, CycleRead | null>(cyclesForUnits);
  const units: FarmMapUnit[] = realUnits.map((unit, idx) => {
    const geometry = geometryByUnit.get(unit.id);
    return {
      ...unit,
      geometry: geometry
        ? { x: geometry.x, y: geometry.y, width: geometry.width,
            height: geometry.height, shape: geometry.shape }
        : { x: 74 + (idx % 5) * 164, y: 82 + Math.floor(idx / 5) * 124,
            width: 136, height: 92,
            shape: unit.unit_type === 'cage' ? 'circle' : 'rectangle' },
      latest_cycle: cycleByUnit.get(unit.id) ?? null,
    };
  });
  const hasImage = Boolean(rawMap.image);
  return {
    farm_id: farmId,
    location: rawMap.location ?? null,
    background: rawMap.background ?? { opacity: 0.45, scale: 1, rotation: 0 },
    has_image: hasImage,
    image_url: hasImage ? `${getApiBaseUrl()}/api/farms/${farmId}/map/image` : null,
    units,
  };
}

export async function generateFarmUnits(
  mode: AppMode,
  farmId: number,
  payload: GenerateInput
): Promise<FarmMapResponse> {
  if (mode === 'preview') return demoAdapter.generateUnits(farmId, payload);
  await apiRequest(`/api/farms/${farmId}/map/generate`, {
    method: 'POST',
    body: payload,
  });
  return getFarmMap(mode, farmId);
}

export async function createRecordUnit(
  mode: AppMode,
  farmId: number,
  payload: RecordUnitCreate
): Promise<RecordUnitRead> {
  if (mode === 'preview') return demoAdapter.addUnit(farmId, payload);
  return apiRequest<RecordUnitRead>(`/api/farms/${farmId}/units`, {
    method: 'POST',
    body: {
      ...payload,
      culture_system_id: 'record_only_generic',
    },
  });
}

export async function arrangeFarmUnits(
  mode: AppMode,
  farmId: number,
  columns: number
): Promise<FarmMapResponse> {
  if (mode === 'preview') return demoAdapter.arrangeUnits(farmId, columns);
  await apiRequest(`/api/farms/${farmId}/map/arrange`, {
    method: 'POST',
    body: { columns },
  });
  return getFarmMap(mode, farmId);
}

export async function saveUnitGeometry(
  mode: AppMode,
  farmId: number,
  unitId: number,
  geometry: GeometryInput
): Promise<void> {
  if (mode === 'preview') {
    demoAdapter.saveUnitGeometry(farmId, unitId, geometry);
    return;
  }
  await apiRequest(`/api/farms/${farmId}/map/units/${unitId}`, {
    method: 'PUT',
    body: geometry,
  });
}

export async function patchUnitInfo(
  mode: AppMode,
  farmId: number,
  unitId: number,
  patch: UnitInfoPatch
): Promise<void> {
  if (mode === 'preview') {
    demoAdapter.editUnitInfo(farmId, unitId, patch);
    return;
  }
  await apiRequest(`/api/farms/${farmId}/map/units/${unitId}`, {
    method: 'PATCH',
    body: patch,
  });
}

export async function deleteEmptyMapUnit(
  mode: AppMode,
  farmId: number,
  unitId: number
): Promise<{ deleted: boolean; reason?: string }> {
  if (mode === 'preview') {
    return demoAdapter.deleteEmptyUnit(farmId, unitId);
  }
  await apiRequest(`/api/farms/${farmId}/map/units/${unitId}`, {
    method: 'DELETE',
  });
  return { deleted: true };
}

export async function updateFarmLocation(
  mode: AppMode,
  farmId: number,
  location: LocationInput
): Promise<void> {
  if (mode === 'preview') {
    demoAdapter.setFarmLocation(farmId, location);
    return;
  }
  await apiRequest(`/api/farms/${farmId}/map/location`, {
    method: 'PUT',
    body: location,
  });
}

export async function updateFarmBackground(
  mode: AppMode,
  farmId: number,
  background: BackgroundOptions
): Promise<void> {
  if (mode === 'preview') {
    demoAdapter.setBackgroundOptions(farmId, background);
    return;
  }
  await apiRequest(`/api/farms/${farmId}/map/background`, {
    method: 'PUT',
    body: background,
  });
}

export async function uploadFarmImage(
  mode: AppMode,
  farmId: number,
  file: File
): Promise<string | null> {
  if (mode === 'preview') {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
    });
    demoAdapter.setFarmImageDataUrl(farmId, dataUrl);
    return dataUrl;
  }
  const fd = new FormData();
  fd.append('image', file);
  await apiRequest(`/api/farms/${farmId}/map/image`, {
    method: 'POST',
    formData: fd,
  });
  return `${getApiBaseUrl()}/api/farms/${farmId}/map/image?t=${Date.now()}`;
}

export async function deleteFarmImage(
  mode: AppMode,
  farmId: number
): Promise<void> {
  if (mode === 'preview') {
    demoAdapter.setFarmImageDataUrl(farmId, null);
    return;
  }
  await apiRequest(`/api/farms/${farmId}/map/image`, {
    method: 'DELETE',
  });
}

export async function listUnitCycles(
  mode: AppMode,
  unitId: number
): Promise<CycleRead[]> {
  if (mode === 'preview') return demoAdapter.listCycles(unitId);
  return apiRequest<CycleRead[]>(`/api/units/${unitId}/cycles`);
}

export async function createUnitCycle(
  mode: AppMode,
  unitId: number,
  payload: CycleCreate
): Promise<CycleRead> {
  if (mode === 'preview') return demoAdapter.createCycle(unitId, payload);
  return apiRequest<CycleRead>(`/api/units/${unitId}/cycles`, {
    method: 'POST',
    body: payload,
  });
}
