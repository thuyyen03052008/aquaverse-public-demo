import type {
  AppMode,
  ScenarioAssumptions,
  ScenarioRead,
  ScenarioResult,
  ScenarioSave,
  SensitivityResponse,
  SimPreviewIn,
} from '../types/api';
import { demoAdapter } from '../demo/demoAdapter';
import { apiRequest } from './client';

/**
 * Simulation & AquaDecision API adapter.
 * Verified OpenAPI 3.1.0 endpoints:
 *  - POST /api/simulation/preview
 *  - POST /api/cycles/{cycle_id}/decision/preview
 *  - GET/POST /api/cycles/{cycle_id}/decision/scenarios
 *  - POST /api/cycles/{cycle_id}/decision/sensitivity
 */

export async function previewPublicSimulation(
  mode: AppMode,
  payload: SimPreviewIn
): Promise<ScenarioResult> {
  if (mode === 'preview') {
    return demoAdapter.previewSimulation(payload);
  }
  const raw = await apiRequest<ScenarioResult | { result: ScenarioResult }>(
    '/api/simulation/preview',
    {
      method: 'POST',
      body: payload,
    }
  );
  return 'result' in raw ? raw.result : raw;
}

export async function previewCycleScenario(
  mode: AppMode,
  cycleId: number,
  assumptions: ScenarioAssumptions
): Promise<ScenarioResult> {
  if (mode === 'preview') {
    return demoAdapter.previewCycleDecision(cycleId, assumptions);
  }
  return apiRequest<ScenarioResult>(`/api/cycles/${cycleId}/decision/preview`, {
    method: 'POST',
    body: { assumptions },
  });
}

export async function listCycleScenarios(
  mode: AppMode,
  cycleId: number
): Promise<ScenarioRead[]> {
  if (mode === 'preview') {
    return demoAdapter.listScenarios(cycleId);
  }
  return apiRequest<ScenarioRead[]>(`/api/cycles/${cycleId}/decision/scenarios`);
}

export async function saveCycleScenario(
  mode: AppMode,
  cycleId: number,
  payload: ScenarioSave,
  meta?: { durationDays?: number; speciesId?: string; stockedCount?: number }
): Promise<ScenarioRead> {
  if (mode === 'preview') {
    return demoAdapter.saveScenario(cycleId, payload, meta);
  }
  return apiRequest<ScenarioRead>(`/api/cycles/${cycleId}/decision/scenarios`, {
    method: 'POST',
    body: payload,
  });
}

export async function runCycleSensitivity(
  mode: AppMode,
  cycleId: number | null,
  stockedCount: number,
  assumptions: ScenarioAssumptions,
  shockPercent = 10
): Promise<SensitivityResponse> {
  if (mode === 'preview') {
    return demoAdapter.getSensitivity(cycleId, stockedCount, assumptions, shockPercent);
  }
  if (!cycleId) {
    throw new Error('Cycle ID is required for backend sensitivity analysis');
  }
  return apiRequest<SensitivityResponse>(
    `/api/cycles/${cycleId}/decision/sensitivity`,
    {
      method: 'POST',
      body: { assumptions, shock_percent: shockPercent },
    }
  );
}
