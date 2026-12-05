/** Backend-authoritative Serious Game integration. Do NOT interpolate biological values in Connected Mode. */
import type { ScenarioAssumptions, ScenarioRead, ScenarioResult } from '../types/api';
import type { SimDailyState } from '../types/domain';
import { apiRequest } from './client';

export interface GameFeedAction { day: number; extra_feed_kg: number }
export interface GamePriceEvent { day: number; change_percent: number }
export interface GameScenarioInput {
  species_id: string;
  stocked_count: number;
  duration_days: number;
  reference_duration_days?: number | null;
  assumptions: ScenarioAssumptions;
  price_events: GamePriceEvent[];
  feed_actions: GameFeedAction[];
  source_cycle_id?: number | null;
}
export interface GameDay {
  day: number;
  population: number;
  average_weight_g: number;
  biomass_kg: number;
  cumulative_feed_kg: number;
  feed_price_vnd_per_kg: number;
  cumulative_feed_cost_vnd: number;
  total_cost_vnd: number;
  estimated_revenue_vnd: number;
  estimated_balance_vnd: number;
}
export interface GameTimeline {
  model_version: string;
  status: 'assumptions_only';
  species_name?: string;
  reference_duration_days: number;
  days: GameDay[];
  events: GamePriceEvent[];
  feed_actions: GameFeedAction[];
  assumptions_warning: string;
}
export interface GameScenarioSummary {
  id: number;
  title: string;
  species_id: string;
  duration_days: number;
  final: GameDay;
  scenario: GameScenarioInput;
}
export interface GameScenarioDetail {
  id: number;
  title: string;
  scenario: GameScenarioInput;
  result: GameTimeline;
}

function finalDay(game: GameTimeline): GameDay {
  const final = game.days.at(-1);
  if (!final || game.days.length < 2 || final.day !== game.days.length - 1) {
    throw new Error('Invalid Serious Game timeline returned by server');
  }
  return final;
}

/** Compatibility view for the approved report/comparison widgets; values are from FastAPI. */
export function summarizeGameFinal(last: GameDay, input: GameScenarioInput, modelVersion: string, warning: string): ScenarioResult {
  const seedCost = input.stocked_count * input.assumptions.seed_price_vnd_per_animal;
  const biomassGain = last.population * (last.average_weight_g - input.assumptions.starting_avg_weight_g) / 1000;
  return {
    engine_version: modelVersion,
    stocked_count: input.stocked_count,
    expected_surviving_animals: last.population,
    harvest_biomass_kg: last.biomass_kg,
    survivor_biomass_gain_kg: biomassGain,
    estimated_feed_kg: last.cumulative_feed_kg,
    feed_cost_vnd: last.cumulative_feed_cost_vnd,
    seed_cost_vnd: seedCost,
    operating_and_quality_cost_vnd: last.total_cost_vnd - last.cumulative_feed_cost_vnd - seedCost,
    total_cost_vnd: last.total_cost_vnd,
    estimated_revenue_vnd: last.estimated_revenue_vnd,
    estimated_balance_vnd: last.estimated_balance_vnd,
    break_even_price_vnd_per_kg: last.biomass_kg > 0 ? last.total_cost_vnd / last.biomass_kg : null,
    assumptions_warning: warning,
  };
}

export function summarizeGame(game: GameTimeline, input: GameScenarioInput): ScenarioResult {
  return summarizeGameFinal(finalDay(game), input, game.model_version, game.assumptions_warning);
}

/** Use actual day-by-day backend states. Never make up an alternative growth curve. */
export function gameDaysToVisualStates(game: GameTimeline): SimDailyState[] {
  const last = finalDay(game);
  return game.days.filter(d => d.day >= 1).map(d => ({
    day: d.day,
    totalDays: last.day,
    avgWeightG: d.average_weight_g,
    survivingAnimals: d.population,
    biomassKg: d.biomass_kg,
    cumulativeFeedKg: d.cumulative_feed_kg,
    cumulativeCostVnd: d.total_cost_vnd,
    estimatedRevenueVnd: d.estimated_revenue_vnd,
    estimatedBalanceVnd: d.estimated_balance_vnd,
    // Visual ambient effects are cosmetic, NOT water-quality measurements.
    waterClarity: 1,
    feedingBoost: 0,
  }));
}

export async function runGameTimeline(input: GameScenarioInput): Promise<GameTimeline> {
  const value = await apiRequest<GameTimeline>('/api/simulation/game/timeline', {
    method: 'POST', body: input,
  });
  finalDay(value);
  return value;
}

export async function getGameScenario(id: number): Promise<GameScenarioDetail> {
  return apiRequest<GameScenarioDetail>(`/api/simulation/game/scenarios/${id}`);
}

export async function saveGameScenario(title: string, scenario: GameScenarioInput): Promise<GameScenarioDetail> {
  return apiRequest<GameScenarioDetail>('/api/simulation/game/scenarios', {
    method: 'POST', body: { title, scenario },
  });
}

/** Normalize the backend's summary into the existing approved comparison UI model. */
export async function listGameScenarios(): Promise<ScenarioRead[]> {
  const list = await apiRequest<GameScenarioSummary[]>('/api/simulation/game/scenarios');
  return list.map(item => {
    if (!item.scenario || !item.final) {
      throw new Error('Saved game metadata unavailable; cannot represent scenario honestly');
    }
    return {
      id: item.id, cycle_id: item.scenario.source_cycle_id ?? 0, name: item.title,
      assumptions: item.scenario.assumptions, results: summarizeGameFinal(item.final, item.scenario, 'assumption_timeline_v1',
        'Assumption-based model; not biologically validated'),
      engine_version: 'assumption_timeline_v1', created_at: '',
      duration_days: item.duration_days, species_id: item.species_id,
    };
  });
}
