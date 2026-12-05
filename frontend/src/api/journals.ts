import type {
  AppMode,
  CareActivityCreate,
  CareActivityRead,
  CycleJournalSummary,
  ExpenseCreate,
  ExpenseRead,
  FeedingCreate,
  FeedingRead,
  GrowthSampleCreate,
  GrowthSampleRead,
  WaterQualityCreate,
  WaterQualityRead,
} from '../types/api';
import { demoAdapter } from '../demo/demoAdapter';
import { apiRequest } from './client';

export interface CycleJournalBundle {
  summary: CycleJournalSummary;
  feedings: FeedingRead[];
  waters: WaterQualityRead[];
  growths: GrowthSampleRead[];
  expenses: ExpenseRead[];
  cares: CareActivityRead[];
}

export async function loadCycleJournal(
  mode: AppMode,
  cycleId: number
): Promise<CycleJournalBundle> {
  if (mode === 'preview') {
    return {
      summary: demoAdapter.getCycleSummary(cycleId),
      feedings: demoAdapter.listFeedings(cycleId),
      waters: demoAdapter.listWaters(cycleId),
      growths: demoAdapter.listGrowths(cycleId),
      expenses: demoAdapter.listExpenses(cycleId),
      cares: demoAdapter.listCares(cycleId),
    };
  }

  const [summary, feedings, waters, growths, expenses, cares] = await Promise.all([
    apiRequest<CycleJournalSummary>(`/api/cycles/${cycleId}/summary`),
    apiRequest<FeedingRead[]>(`/api/cycles/${cycleId}/feeding-records`),
    apiRequest<WaterQualityRead[]>(`/api/cycles/${cycleId}/water-records`),
    apiRequest<GrowthSampleRead[]>(`/api/cycles/${cycleId}/growth-samples`),
    apiRequest<ExpenseRead[]>(`/api/cycles/${cycleId}/expenses`),
    apiRequest<CareActivityRead[]>(`/api/cycles/${cycleId}/care-activities`),
  ]);

  return { summary, feedings, waters, growths, expenses, cares };
}

export async function addFeedingRecord(
  mode: AppMode,
  cycleId: number,
  payload: FeedingCreate
): Promise<FeedingRead> {
  if (mode === 'preview') return demoAdapter.addFeeding(cycleId, payload);
  return apiRequest<FeedingRead>(`/api/cycles/${cycleId}/feeding-records`, {
    method: 'POST',
    body: payload,
  });
}

export async function addWaterRecord(
  mode: AppMode,
  cycleId: number,
  payload: WaterQualityCreate
): Promise<WaterQualityRead> {
  if (mode === 'preview') return demoAdapter.addWater(cycleId, payload);
  return apiRequest<WaterQualityRead>(`/api/cycles/${cycleId}/water-records`, {
    method: 'POST',
    body: payload,
  });
}

export async function addGrowthSample(
  mode: AppMode,
  cycleId: number,
  payload: GrowthSampleCreate
): Promise<GrowthSampleRead> {
  if (mode === 'preview') return demoAdapter.addGrowth(cycleId, payload);
  return apiRequest<GrowthSampleRead>(`/api/cycles/${cycleId}/growth-samples`, {
    method: 'POST',
    body: payload,
  });
}

export async function addExpenseRecord(
  mode: AppMode,
  cycleId: number,
  payload: ExpenseCreate
): Promise<ExpenseRead> {
  if (mode === 'preview') return demoAdapter.addExpense(cycleId, payload);
  return apiRequest<ExpenseRead>(`/api/cycles/${cycleId}/expenses`, {
    method: 'POST',
    body: payload,
  });
}

export async function addCareActivity(
  mode: AppMode,
  cycleId: number,
  payload: CareActivityCreate
): Promise<CareActivityRead> {
  if (mode === 'preview') return demoAdapter.addCare(cycleId, payload);
  return apiRequest<CareActivityRead>(`/api/cycles/${cycleId}/care-activities`, {
    method: 'POST',
    body: payload,
  });
}
