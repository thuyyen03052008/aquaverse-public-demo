"""Reproducible what-if timeline. Straight-line growth and linear survival are USER
assumptions, NOT a biological forecast. Costs are deterministic, no hidden RNG.

The FCR calculation applies to the incremental weight of the population alive
through each daily interval. It is not a physiological feeding model and does
not model maintenance feed, feed waste, or the time of individual deaths.
"""
from __future__ import annotations
from pydantic import BaseModel, Field, model_validator
from .decision_engine import ScenarioAssumptions

MODEL_VERSION = 'assumption_timeline_v1'


class PriceEvent(BaseModel):
    day: int = Field(ge=1, le=365)
    change_percent: float = Field(ge=-95, le=500, allow_inf_nan=False)


class FeedAction(BaseModel):
    day: int = Field(ge=1, le=365)
    extra_feed_kg: float = Field(gt=0, le=100000, allow_inf_nan=False)


class GameTimelineIn(BaseModel):
    species_id: str = Field(min_length=2, max_length=80)
    stocked_count: int = Field(gt=0, le=100_000_000)
    duration_days: int = Field(ge=1, le=365)
    # The user-entered target weight/survival correspond to this reference date,
    # independently of the chosen trial length. A longer trial now actually
    # explores additional modeled growth/cost instead of merely slowing growth.
    reference_duration_days: int | None = Field(default=None, ge=1, le=365)
    assumptions: ScenarioAssumptions
    price_events: list[PriceEvent] = Field(default_factory=list, max_length=12)
    feed_actions: list[FeedAction] = Field(default_factory=list, max_length=40)
    source_cycle_id: int | None = Field(default=None, gt=0)

    @model_validator(mode='after')
    def check_events(self):
        days = [e.day for e in self.price_events]
        if len(days) != len(set(days)) or any(d > self.duration_days for d in days):
            raise ValueError('Giá thức ăn chỉ thay đổi tối đa một lần mỗi ngày và trong thời gian mô phỏng')
        if any(action.day > self.duration_days for action in self.feed_actions):
            raise ValueError('Ngày cho ăn bổ sung nằm ngoài vụ nuôi')
        return self


def run_timeline(p: GameTimelineIn) -> dict:
    a = p.assumptions
    count = p.stocked_count
    days = p.duration_days
    reference_days = p.reference_duration_days or days  # backward compatibility
    survival_fraction = a.survival_percent / 100
    daily_gain_g = (a.harvest_avg_weight_g - a.starting_avg_weight_g) / reference_days
    daily_loss_fraction = (1 - survival_fraction) / reference_days
    price_events = {e.day: e.change_percent for e in p.price_events}
    extra_feed_by_day: dict[int, float] = {}
    for action in p.feed_actions:
        extra_feed_by_day[action.day] = extra_feed_by_day.get(action.day, 0.0) + action.extra_feed_kg
    price = float(a.feed_price_vnd_per_kg)
    feed = 0.0
    feed_cost = 0.0
    timeline = []
    for day in range(days + 1):
        share = day / days  # operating cost budget is for the selected scenario length
        survivors = count * max(0.0, 1 - daily_loss_fraction * day)
        avg_weight_g = a.starting_avg_weight_g + daily_gain_g * day
        biomass_kg = survivors * avg_weight_g / 1000
        if day:
            if day in price_events:
                price *= 1 + price_events[day] / 100
            prev = count * max(0.0, 1 - daily_loss_fraction * (day - 1))
            # Approximate mean number fed that day; not a validated husbandry model.
            daily_feed = (prev + survivors) / 2 * daily_gain_g / 1000 * a.fcr_assumed
            # Additional user-driven feeding does NOT cause invented growth.
            daily_feed += extra_feed_by_day.get(day, 0.0)
            feed += daily_feed
            feed_cost += daily_feed * price
        seed_cost = count * a.seed_price_vnd_per_animal
        # Operating budget is also defined for the reference horizon. Extending
        # a trial must increase modeled operating expense rather than resetting
        # the same total cost at every arbitrarily chosen harvest date.
        operating = (a.other_cost_vnd + a.quality_cost_vnd) * (day / reference_days)
        total = seed_cost + feed_cost + operating
        revenue = biomass_kg * a.selling_price_vnd_per_kg
        timeline.append({
            'day': day,
            'population': round(survivors, 4),
            'average_weight_g': round(avg_weight_g, 4),
            'biomass_kg': round(biomass_kg, 4),
            'cumulative_feed_kg': round(feed, 4),
            'feed_price_vnd_per_kg': round(price, 2),
            'cumulative_feed_cost_vnd': round(feed_cost),
            'total_cost_vnd': round(total),
            'estimated_revenue_vnd': round(revenue),
            'estimated_balance_vnd': round(revenue - total),
        })
    return {
        'model_version': MODEL_VERSION,
        'reference_duration_days': reference_days,
        'status': 'assumptions_only',
        'days': timeline,
        'events': [e.model_dump() for e in sorted(p.price_events, key=lambda e: e.day)],
        'feed_actions': [f.model_dump() for f in sorted(p.feed_actions, key=lambda f: f.day)],
        'assumptions_warning': (
            'KỊCH BẢN GIẢ ĐỊNH, KHÔNG PHẢI DỰ BÁO SINH HỌC. Khối lượng và tỷ lệ sống '
            'được nội suy tuyến tính theo số ngày tham chiếu do người dùng nhập (không cố định theo ngày thu hoạch). FCR áp dụng trên '
            'tăng khối lượng theo số con sống trung bình mỗi ngày; không mô hình hóa '
            'thức ăn duy trì, hao hụt thức ăn hay thời điểm chết từng cá thể. '
            'Chi phí hoạt động được phân bổ theo mốc tham chiếu, không mặc định như nhau khi kéo dài thời gian. Không dùng để quyết định mật độ '
            'hay điều trị bệnh thực tế. Thức ăn do người dùng bổ sung làm tăng chi phí và lượng cho ăn giả định nhưng không tự làm tăng khối lượng.'
        ),
    }
