"""One-factor-at-a-time sensitivity of *hypothetical* financial scenarios.

This is scenario stress testing and does not train or fit any biological model.
"""
from decimal import Decimal, ROUND_HALF_UP
from pydantic import BaseModel, Field
from .decision_engine import ScenarioAssumptions, compute_scenario, ENGINE_VERSION

SENSITIVITY_VERSION = 'one_factor_stress_v2_2'


class SensitivityRequest(BaseModel):
    assumptions: ScenarioAssumptions
    shock_percent: float = Field(default=10, ge=1, le=50, allow_inf_nan=False)


class SensitivityPoint(BaseModel):
    parameter: str
    label_vi: str
    original_value: float
    lower_assumption: float
    upper_assumption: float
    base_balance_vnd: int
    lower_balance_vnd: int
    upper_balance_vnd: int
    lower_delta_vnd: int
    upper_delta_vnd: int
    unit: str


class SensitivityResponse(BaseModel):
    model_version: str = SENSITIVITY_VERSION
    scenario_engine_version: str = ENGINE_VERSION
    shock_percent: float
    baseline_balance_vnd: int
    factors: list[SensitivityPoint]
    note: str = (
        'Thử độ nhạy từng biến độc lập, giữ nguyên các biến khác; ±% là cú sốc giả định '
        'không phải khoảng tin cậy hay dự báo. Tỷ lệ sống được giới hạn 0–100%. '
        'Các chi phí đã nhập trong nhật ký không tự động cộng vào kịch bản.'
    )


FACTORS = (
    ('selling_price_vnd_per_kg', 'Giá bán', 'đ/kg'),
    ('feed_price_vnd_per_kg', 'Giá thức ăn', 'đ/kg'),
    ('fcr_assumed', 'FCR giả định', 'kg/kg'),
    ('survival_percent', 'Tỷ lệ sống giả định', '%'),
)


def compute_sensitivity(stocked_count: int, assumptions: ScenarioAssumptions, shock_percent: float = 10) -> SensitivityResponse:
    if not 1 <= shock_percent <= 50:
        raise ValueError('Stress percentage must be between 1 and 50')
    shock = Decimal(str(shock_percent)) / Decimal('100')
    base = compute_scenario(stocked_count, assumptions).estimated_balance_vnd
    factors: list[SensitivityPoint] = []
    for name, label, unit in FACTORS:
        current = Decimal(str(getattr(assumptions, name)))
        lower = current * (Decimal('1') - shock)
        upper = current * (Decimal('1') + shock)
        if name == 'survival_percent':
            upper = min(Decimal('100'), upper)
        if name.endswith('_vnd_per_kg'):
            # Monetary user-inputs are integer VND; stress values use whole VND.
            lower = lower.quantize(Decimal('1'), rounding=ROUND_HALF_UP)
            upper = upper.quantize(Decimal('1'), rounding=ROUND_HALF_UP)
            lower_value: int | float = int(lower)
            upper_value: int | float = int(upper)
        else:
            lower_value = float(lower)
            upper_value = float(upper)
        if name == 'fcr_assumed' and lower_value <= 0:
            raise ValueError('Stressed FCR must be positive')
        low_assumptions = assumptions.model_copy(update={name: lower_value})
        high_assumptions = assumptions.model_copy(update={name: upper_value})
        low = compute_scenario(stocked_count, low_assumptions).estimated_balance_vnd
        high = compute_scenario(stocked_count, high_assumptions).estimated_balance_vnd
        factors.append(SensitivityPoint(
            parameter=name, label_vi=label, original_value=float(current),
            lower_assumption=float(lower_value), upper_assumption=float(upper_value),
            base_balance_vnd=base, lower_balance_vnd=low, upper_balance_vnd=high,
            lower_delta_vnd=low-base, upper_delta_vnd=high-base, unit=unit,
        ))
    return SensitivityResponse(
        shock_percent=shock_percent, baseline_balance_vnd=base, factors=factors,
    )
