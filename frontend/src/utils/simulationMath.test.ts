import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyTimeline,
  calculateScenarioResult,
  computeSensitivityShocks,
  createDefaultDecisionEvents,
} from './simulationMath';
import { arrangeUnitsInGrid, clampGeometry, generateGridPositions } from './farmLayout';
import { DemoPreviewAdapter } from '../demo/demoAdapter';
import { createInitialDemoState } from '../demo/demoData';

const baseAssumptions = {
  starting_avg_weight_g: 15,
  harvest_avg_weight_g: 220,
  survival_percent: 85,
  fcr_assumed: 1.5,
  feed_price_vnd_per_kg: 38000,
  seed_price_vnd_per_animal: 4500,
  other_cost_vnd: 3000000,
  quality_cost_vnd: 500000,
  selling_price_vnd_per_kg: 145000,
};

test('calculateScenarioResult computes biomass, feed, cost, revenue, and break-even accurately', () => {
  const res = calculateScenarioResult(1000, baseAssumptions);
  assert.equal(res.stocked_count, 1000);
  assert.equal(res.expected_surviving_animals, 850);
  assert.equal(res.harvest_biomass_kg, 187);
  // Gain = 187 - (850 * 15 / 1000) = 187 - 12.75 = 174.25
  assert.equal(res.survivor_biomass_gain_kg, 174.25);
  assert.equal(res.estimated_feed_kg, 261.38);
  assert.equal(res.seed_cost_vnd, 4500000);
  assert.equal(res.operating_and_quality_cost_vnd, 3500000);
  assert.equal(
    res.estimated_balance_vnd,
    res.estimated_revenue_vnd - res.total_cost_vnd
  );
  assert.ok(res.break_even_price_vnd_per_kg !== null && res.break_even_price_vnd_per_kg > 0);
});

test('buildDailyTimeline anchors Day 1 and Day N strictly to ScenarioResult', () => {
  const result = calculateScenarioResult(1000, baseAssumptions);
  const timeline = buildDailyTimeline(result, baseAssumptions, 90);
  assert.equal(timeline.length, 90);
  assert.equal(timeline[0].day, 1);
  assert.equal(timeline[0].avgWeightG, baseAssumptions.starting_avg_weight_g);
  const last = timeline[timeline.length - 1];
  assert.equal(last.day, 90);
  assert.equal(last.avgWeightG, baseAssumptions.harvest_avg_weight_g);
  assert.equal(last.biomassKg, result.harvest_biomass_kg);
  assert.equal(last.cumulativeFeedKg, result.estimated_feed_kg);
  assert.equal(last.cumulativeCostVnd, result.total_cost_vnd);
  assert.equal(last.estimatedBalanceVnd, result.estimated_balance_vnd);
});

test('computeSensitivityShocks clamps survival to [0, 100] and returns 5 independent factors', () => {
  const sens = computeSensitivityShocks(
    1000,
    { ...baseAssumptions, survival_percent: 96 },
    10
  );
  assert.equal(sens.factors.length, 5);
  const survivalFactor = sens.factors.find((f) => f.parameter === 'survival_percent');
  assert.ok(survivalFactor);
  assert.equal(survivalFactor.upper_assumption, 100);
});

test('createDefaultDecisionEvents produces 3 events inside duration bounds', () => {
  const events = createDefaultDecisionEvents(90, baseAssumptions);
  assert.equal(events.length, 3);
  for (const ev of events) {
    assert.ok(ev.triggerDay >= 15 && ev.triggerDay < 90);
    assert.ok(ev.options.length >= 2);
  }
});

test('generateGridPositions creates 4x5 = 20 uniquely named tank coordinates', () => {
  const grid = generateGridPositions(4, 5, 'B', 'tank');
  assert.equal(grid.length, 20);
  assert.equal(grid[0].name, 'B01');
  assert.equal(grid[19].name, 'B20');
  const clamped = clampGeometry({ x: -10, y: 25000, width: 20, height: 900, shape: 'rectangle' });
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, 20000);
  assert.equal(clamped.width, 55);
  assert.equal(clamped.height, 600);
});

test('DemoPreviewAdapter creates farm, generates 4x5 grid, records feeding, and blocks deleting stocked units', () => {
  const adapter = new DemoPreviewAdapter(createInitialDemoState());
  const farm = adapter.createFarm({ name: 'Trại Demo Test', region: 'Cần Thơ' });
  const generated = adapter.generateUnits(farm.id, {
    rows: 4,
    columns: 5,
    prefix: 'T',
    unit_type: 'tank',
    culture_system_id: 'mudfree_tank',
  });
  assert.equal(generated.units.length, 20);

  const arranged = arrangeUnitsInGrid(generated.units, 4);
  assert.equal(arranged.length, 20);

  const beforeSummary = adapter.getCycleSummary(102);
  adapter.addFeeding(102, {
    recorded_on: '2026-12-05',
    feed_name: 'Cám 42%',
    amount_kg: 1.5,
  });
  const afterSummary = adapter.getCycleSummary(102);
  assert.equal(afterSummary.feeding_entries, beforeSummary.feeding_entries + 1);
  assert.equal(
    Number((afterSummary.feed_total_kg - beforeSummary.feed_total_kg).toFixed(2)),
    1.5
  );

  // Stocked unit A05 (id 15) must be protected from deletion
  const blocked = adapter.deleteEmptyUnit(1, 15);
  assert.equal(blocked.deleted, false);
  // Empty unit A02 (id 12) can be deleted safely
  const allowed = adapter.deleteEmptyUnit(1, 12);
  assert.equal(allowed.deleted, true);
});
