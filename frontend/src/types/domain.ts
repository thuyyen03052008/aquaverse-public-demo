import type { ScenarioAssumptions, ScenarioResult } from './api';

export type RouteId = 'home' | 'farm' | 'simulation' | 'mentor' | 'passport';

export interface SimDailyState {
  day: number;
  totalDays: number;
  avgWeightG: number;
  survivingAnimals: number;
  biomassKg: number;
  cumulativeFeedKg: number;
  cumulativeCostVnd: number;
  estimatedRevenueVnd: number;
  estimatedBalanceVnd: number;
  waterClarity: number;
  feedingBoost: number;
}

export interface SimDecisionEvent {
  id: string;
  triggerDay: number;
  kind: 'feed_price_shock' | 'harvest_timing' | 'environment_scenario';
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  noteVi: string;
  noteEn: string;
  resolvedChoiceId?: string;
  options: Array<{
    id: string;
    labelVi: string;
    labelEn: string;
    effectSummaryVi: string;
    effectSummaryEn: string;
    patch?: Partial<ScenarioAssumptions>;
    durationDeltaDays?: number;
  }>;
}

export interface SimDecisionLog {
  day: number;
  eventTitleVi: string;
  eventTitleEn: string;
  choiceLabelVi: string;
  choiceLabelEn: string;
}

export interface SimRunConfig {
  mode: 'new_trial' | 'from_farm_cycle';
  sourceCycleId: number | null;
  sourceUnitName: string | null;
  speciesId: string;
  cultureSystemId: string;
  stockedCount: number;
  durationDays: number;
  assumptions: ScenarioAssumptions;
}

export interface SimComparisonPair {
  leftId: number | null;
  rightId: number | null;
}

export interface ToastItem {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export interface ApiErrorInfo {
  status: number;
  code: string;
  message: string;
  details?: string;
}

export interface SimComputedBundle {
  result: ScenarioResult;
  timeline: SimDailyState[];
}
