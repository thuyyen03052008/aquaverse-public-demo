import type {
  ScenarioAssumptions,
  ScenarioResult,
  SensitivityPoint,
  SensitivityResponse,
} from '../types/api';
import type { SimDailyState, SimDecisionEvent } from '../types/domain';

/**
 * Pure assumption-based financial & biomass calculator.
 * Used in Preview Mode (isolated synthetic preview) only.
 * In Connected Mode, ScenarioResult is returned directly by FastAPI.
 */
export function calculateScenarioResult(
  stockedCount: number,
  assumptions: ScenarioAssumptions,
  engineVersion = 'preview_scenario_finance_v1'
): ScenarioResult {
  const safeStocked = Math.max(1, Math.round(stockedCount));
  const survivalFrac = Math.min(1, Math.max(0, assumptions.survival_percent / 100));
  const expectedSurviving = Number((safeStocked * survivalFrac).toFixed(1));
  const harvestBiomassKg = Number(
    ((expectedSurviving * assumptions.harvest_avg_weight_g) / 1000).toFixed(2)
  );
  const startingSurvivorBiomassKg =
    (expectedSurviving * assumptions.starting_avg_weight_g) / 1000;
  const biomassGainKg = Number(
    Math.max(0, harvestBiomassKg - startingSurvivorBiomassKg).toFixed(2)
  );
  const estimatedFeedKg = Number((biomassGainKg * assumptions.fcr_assumed).toFixed(2));
  const feedCostVnd = Math.round(estimatedFeedKg * assumptions.feed_price_vnd_per_kg);
  const seedCostVnd = Math.round(safeStocked * assumptions.seed_price_vnd_per_animal);
  const operatingAndQualityCostVnd = Math.round(
    assumptions.other_cost_vnd + (assumptions.quality_cost_vnd ?? 0)
  );
  const totalCostVnd = feedCostVnd + seedCostVnd + operatingAndQualityCostVnd;
  const estimatedRevenueVnd = Math.round(
    harvestBiomassKg * assumptions.selling_price_vnd_per_kg
  );
  const estimatedBalanceVnd = estimatedRevenueVnd - totalCostVnd;
  const breakEvenPrice =
    harvestBiomassKg > 0 ? Math.round(totalCostVnd / harvestBiomassKg) : null;

  return {
    engine_version: engineVersion,
    stocked_count: safeStocked,
    expected_surviving_animals: expectedSurviving,
    harvest_biomass_kg: harvestBiomassKg,
    survivor_biomass_gain_kg: biomassGainKg,
    estimated_feed_kg: estimatedFeedKg,
    feed_cost_vnd: feedCostVnd,
    seed_cost_vnd: seedCostVnd,
    operating_and_quality_cost_vnd: operatingAndQualityCostVnd,
    total_cost_vnd: totalCostVnd,
    estimated_revenue_vnd: estimatedRevenueVnd,
    estimated_balance_vnd: estimatedBalanceVnd,
    break_even_price_vnd_per_kg: breakEvenPrice,
    assumptions_warning:
      'Kết quả mô phỏng dựa trên giả định, không bảo đảm kết quả nuôi thực tế.',
  };
}

/**
 * Derives a smooth day-by-day visual timeline strictly anchored to an authoritative
 * ScenarioResult (from FastAPI in Connected Mode, or demo engine in Preview Mode).
 * Day `totalDays` always matches `result` exactly.
 */
export function buildDailyTimeline(
  result: ScenarioResult,
  assumptions: ScenarioAssumptions,
  durationDays: number
): SimDailyState[] {
  const totalDays = Math.max(15, Math.min(365, Math.round(durationDays)));
  const states: SimDailyState[] = [];

  for (let day = 1; day <= totalDays; day += 1) {
    const progress = totalDays === 1 ? 1 : (day - 1) / (totalDays - 1);
    // Mildly S-curved growth interpolation strictly anchored at start -> harvest weight
    const growthCurve = Math.pow(progress, 1.18);
    const avgWeightG =
      day === totalDays
        ? assumptions.harvest_avg_weight_g
        : Number(
            (
              assumptions.starting_avg_weight_g +
              (assumptions.harvest_avg_weight_g - assumptions.starting_avg_weight_g) *
                growthCurve
            ).toFixed(1)
          );

    const survivingAnimals =
      day === totalDays
        ? result.expected_surviving_animals
        : Number(
            (
              result.stocked_count -
              (result.stocked_count - result.expected_surviving_animals) *
                Math.pow(progress, 0.85)
            ).toFixed(1)
          );

    const biomassKg =
      day === totalDays
        ? result.harvest_biomass_kg
        : Number(((survivingAnimals * avgWeightG) / 1000).toFixed(2));

    const cumulativeFeedKg =
      day === totalDays
        ? result.estimated_feed_kg
        : Number((result.estimated_feed_kg * growthCurve).toFixed(2));

    const feedCostSoFar = Math.round(
      cumulativeFeedKg * assumptions.feed_price_vnd_per_kg
    );
    const operatingSoFar = Math.round(
      result.operating_and_quality_cost_vnd * progress
    );
    const cumulativeCostVnd =
      day === totalDays
        ? result.total_cost_vnd
        : result.seed_cost_vnd + feedCostSoFar + operatingSoFar;

    const estimatedRevenueVnd =
      day === totalDays
        ? result.estimated_revenue_vnd
        : Math.round(biomassKg * assumptions.selling_price_vnd_per_kg);

    const estimatedBalanceVnd =
      day === totalDays
        ? result.estimated_balance_vnd
        : estimatedRevenueVnd - cumulativeCostVnd;

    states.push({
      day,
      totalDays,
      avgWeightG,
      survivingAnimals,
      biomassKg,
      cumulativeFeedKg,
      cumulativeCostVnd,
      estimatedRevenueVnd,
      estimatedBalanceVnd,
      waterClarity: Number((0.92 - progress * 0.14).toFixed(2)),
      feedingBoost: 0,
    });
  }

  return states;
}

export function computeSensitivityShocks(
  stockedCount: number,
  assumptions: ScenarioAssumptions,
  shockPercent = 10
): SensitivityResponse {
  const base = calculateScenarioResult(stockedCount, assumptions);
  const ratio = shockPercent / 100;

  const specs: Array<{
    parameter: keyof ScenarioAssumptions;
    label_vi: string;
    unit: string;
    clamp?: (val: number) => number;
  }> = [
    {
      parameter: 'selling_price_vnd_per_kg',
      label_vi: 'Giá bán dự kiến',
      unit: 'VND/kg',
    },
    {
      parameter: 'survival_percent',
      label_vi: 'Tỷ lệ sống giả định',
      unit: '%',
      clamp: (v) => Math.min(100, Math.max(0, v)),
    },
    {
      parameter: 'fcr_assumed',
      label_vi: 'Hệ số thức ăn FCR',
      unit: 'FCR',
      clamp: (v) => Math.max(0.2, v),
    },
    {
      parameter: 'feed_price_vnd_per_kg',
      label_vi: 'Giá thức ăn',
      unit: 'VND/kg',
    },
    {
      parameter: 'harvest_avg_weight_g',
      label_vi: 'Trọng lượng thu hoạch',
      unit: 'g',
      clamp: (v) => Math.max(assumptions.starting_avg_weight_g + 1, v),
    },
  ];

  const factors: SensitivityPoint[] = specs.map((spec) => {
    const original = Number(assumptions[spec.parameter] ?? 0);
    const rawLower = original * (1 - ratio);
    const rawUpper = original * (1 + ratio);
    const lowerVal = Number((spec.clamp ? spec.clamp(rawLower) : rawLower).toFixed(2));
    const upperVal = Number((spec.clamp ? spec.clamp(rawUpper) : rawUpper).toFixed(2));

    const lowerResult = calculateScenarioResult(stockedCount, {
      ...assumptions,
      [spec.parameter]: lowerVal,
    });
    const upperResult = calculateScenarioResult(stockedCount, {
      ...assumptions,
      [spec.parameter]: upperVal,
    });

    return {
      parameter: spec.parameter,
      label_vi: spec.label_vi,
      original_value: original,
      lower_assumption: lowerVal,
      upper_assumption: upperVal,
      base_balance_vnd: base.estimated_balance_vnd,
      lower_balance_vnd: lowerResult.estimated_balance_vnd,
      upper_balance_vnd: upperResult.estimated_balance_vnd,
      lower_delta_vnd: lowerResult.estimated_balance_vnd - base.estimated_balance_vnd,
      upper_delta_vnd: upperResult.estimated_balance_vnd - base.estimated_balance_vnd,
      unit: spec.unit,
    };
  });

  return {
    model_version: 'one_factor_stress_v2_2',
    scenario_engine_version: base.engine_version,
    shock_percent: shockPercent,
    baseline_balance_vnd: base.estimated_balance_vnd,
    factors,
    note: 'Thử độ nhạy từng biến độc lập, giữ nguyên các biến khác; ±% là cú sốc giả định không phải khoảng tin cậy hay dự báo.',
  };
}

export function createDefaultDecisionEvents(
  durationDays: number,
  assumptions: ScenarioAssumptions
): SimDecisionEvent[] {
  const day1 = Math.max(15, Math.round(durationDays * 0.33));
  const day2 = Math.max(30, Math.round(durationDays * 0.62));
  const day3 = Math.max(45, Math.round(durationDays * 0.82));
  const increasedFeedPrice = Math.round(assumptions.feed_price_vnd_per_kg * 1.15);
  const higherQualityCost = (assumptions.quality_cost_vnd ?? 0) + 1200000;
  const extendedHarvestWeight = Math.round(assumptions.harvest_avg_weight_g * 1.15);

  return [
    {
      id: 'evt-feed-shock',
      triggerDay: day1,
      kind: 'feed_price_shock',
      titleVi: 'Biến động giá thức ăn (+15%)',
      titleEn: 'Feed Price Increase (+15%)',
      descriptionVi: `Giá thức ăn viên giả định tăng từ ${assumptions.feed_price_vnd_per_kg.toLocaleString('vi-VN')} lên ${increasedFeedPrice.toLocaleString('vi-VN')} VND/kg trong giai đoạn tăng trưởng.`,
      descriptionEn: `Simulated pellet feed cost rises from ${assumptions.feed_price_vnd_per_kg.toLocaleString('en-US')} to ${increasedFeedPrice.toLocaleString('en-US')} VND/kg mid-cycle.`,
      noteVi: 'Tình huống giả định tài chính để kiểm tra biên lợi nhuận kịch bản.',
      noteEn: 'Hypothetical financial assumption event to test scenario resilience.',
      options: [
        {
          id: 'adopt-feed-price',
          labelVi: 'Áp dụng mức giá +15% vào kịch bản',
          labelEn: 'Apply +15% feed price to scenario',
          effectSummaryVi: `Cập nhật giá thức ăn lên ${increasedFeedPrice.toLocaleString('vi-VN')} VND/kg`,
          effectSummaryEn: `Updates feed price to ${increasedFeedPrice.toLocaleString('en-US')} VND/kg`,
          patch: { feed_price_vnd_per_kg: increasedFeedPrice },
        },
        {
          id: 'keep-baseline',
          labelVi: 'Giữ nguyên giả định ban đầu để so sánh',
          labelEn: 'Keep baseline assumptions for comparison',
          effectSummaryVi: 'Giữ nguyên bộ thông số hiện tại',
          effectSummaryEn: 'Keeps current parameters unchanged',
        },
      ],
    },
    {
      id: 'evt-water-care',
      triggerDay: day2,
      kind: 'environment_scenario',
      titleVi: 'Kịch bản thời tiết chuyển mùa',
      titleEn: 'Seasonal Weather Shift Scenario',
      descriptionVi:
        'Giả định nhiệt độ nước dao động mạnh. Bạn có thể tăng chi phí thay nước & kiểm nghiệm hoặc giữ nguyên định mức hiện tại.',
      descriptionEn:
        'Hypothetical water temperature swings. You can allocate extra testing/water-exchange budget or maintain current assumptions.',
      noteVi: 'Tình huống định tính do người dùng cấu hình — không phải dự báo sinh học.',
      noteEn: 'User-configured qualitative scenario — not a biological forecast.',
      options: [
        {
          id: 'add-water-budget',
          labelVi: 'Bổ sung 1.200.000 VND chi phí kiểm nghiệm & chăm sóc',
          labelEn: 'Add 1,200,000 VND testing & care budget',
          effectSummaryVi: 'Tăng ngân sách chất lượng và giữ tỷ lệ sống giả định',
          effectSummaryEn: 'Adds quality budget while holding survival assumption',
          patch: { quality_cost_vnd: higherQualityCost },
        },
        {
          id: 'stress-survival',
          labelVi: 'Kiểm tra kịch bản tỷ lệ sống giảm 5%',
          labelEn: 'Stress-test a 5% lower survival assumption',
          effectSummaryVi: `Giảm tỷ lệ sống giả định còn ${Math.max(10, assumptions.survival_percent - 5)}%`,
          effectSummaryEn: `Lowers assumed survival to ${Math.max(10, assumptions.survival_percent - 5)}%`,
          patch: { survival_percent: Math.max(10, assumptions.survival_percent - 5) },
        },
      ],
    },
    {
      id: 'evt-harvest-timing',
      triggerDay: day3,
      kind: 'harvest_timing',
      titleVi: 'Quyết định thời điểm thu hoạch',
      titleEn: 'Harvest Timing Decision',
      descriptionVi:
        'Đàn nuôi sắp đạt cỡ mục tiêu. Bạn muốn thu hoạch đúng lịch hay thử kéo dài thêm 20 ngày để đạt cỡ lớn hơn?',
      descriptionEn:
        'Stock is approaching target weight. Compare harvesting on schedule versus extending by 20 days for a heavier target size.',
      noteVi: 'So sánh thời điểm thu hoạch theo giả định trọng lượng mục tiêu.',
      noteEn: 'Compares harvest timing under user-configured target weight assumptions.',
      options: [
        {
          id: 'harvest-on-time',
          labelVi: 'Thu hoạch đúng lịch đã chọn',
          labelEn: 'Harvest on original schedule',
          effectSummaryVi: `Giữ nguyên ${durationDays} ngày và cỡ ${assumptions.harvest_avg_weight_g} g`,
          effectSummaryEn: `Keeps ${durationDays} days and ${assumptions.harvest_avg_weight_g} g target`,
        },
        {
          id: 'extend-20-days',
          labelVi: 'Kéo dài thêm 20 ngày (mục tiêu +15% cỡ)',
          labelEn: 'Extend 20 days (+15% target weight)',
          effectSummaryVi: `Tăng cỡ mục tiêu lên ${extendedHarvestWeight} g (+20 ngày)`,
          effectSummaryEn: `Raises target weight to ${extendedHarvestWeight} g (+20 days)`,
          patch: {
            harvest_avg_weight_g: extendedHarvestWeight,
            other_cost_vnd: assumptions.other_cost_vnd + 850000,
          },
          durationDeltaDays: 20,
        },
      ],
    },
  ];
}
