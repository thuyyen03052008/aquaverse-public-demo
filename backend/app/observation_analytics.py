"""Read-only descriptive analytics of farmer-entered journals.

No safety thresholds, survival rates, mortality estimates, biological forecasts,
or effective FCR are inferred from incomplete journal records.
"""
from collections import defaultdict
from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import (
    ProductionCycle, FeedingRecord, WaterQualityRecord, GrowthSample, ExpenseRecord,
)

OBSERVATION_VERSION = 'journal_observations_v2_2'


class GrowthTrend(BaseModel):
    from_date: date
    to_date: date
    from_avg_weight_g: float
    to_avg_weight_g: float
    days: int
    observed_change_g_per_animal: float
    observed_change_g_per_day: float
    from_sample_count: int
    to_sample_count: int


class WaterSnapshot(BaseModel):
    recorded_on: date
    temperature_c: float | None
    ph: float | None
    dissolved_oxygen_mg_l: float | None
    ammonia_mg_l: float | None
    ammonia_type: str | None


class DailyFeed(BaseModel):
    date: date
    amount_kg: float


class ObservationInsights(BaseModel):
    model_version: str = OBSERVATION_VERSION
    cycle_id: int
    species_id: str
    data_origin: str = 'farmer_entered_records'
    total_feed_recorded_kg: float
    feed_entry_count: int
    distinct_feed_days: int
    feed_last_14_recorded_days: list[DailyFeed]
    expense_recorded_vnd: int
    expense_breakdown_vnd: dict[str, int]
    expense_entry_count: int
    water_entry_count: int
    latest_water_record: WaterSnapshot | None
    growth_sample_entries: int
    latest_sample_avg_weight_g: float | None
    latest_sample_date: date | None
    latest_sample_count: int | None
    growth_trend: GrowthTrend | None
    apparent_fcr: float | None = None
    feed_cost_ledger_vnd: int
    data_quality_notes: list[str]
    interpretation: str = (
        'Đây là tổng hợp số liệu người dùng ghi nhận, không phải cảm biến thời gian thực, '
        'dự báo sinh học hoặc kết luận về an toàn nước. Số mẫu không phải số con đang sống.'
    )


def summarize_observations(cycle: ProductionCycle, db: Session) -> ObservationInsights:
    def rows(table):
        return db.scalars(select(table).where(table.cycle_id == cycle.id)
                          .order_by(table.recorded_on, table.id)).all()

    feed = rows(FeedingRecord)
    water = rows(WaterQualityRecord)
    growth = rows(GrowthSample)
    expenses = rows(ExpenseRecord)

    feed_by_date: dict[date, Decimal] = defaultdict(Decimal)
    for entry in feed:
        feed_by_date[entry.recorded_on] += Decimal(str(entry.amount_kg))
    expense_by_cat: dict[str, int] = defaultdict(int)
    for entry in expenses:
        expense_by_cat[entry.category] += int(entry.amount_vnd)

    last_water = water[-1] if water else None
    latest_sample = growth[-1] if growth else None
    # The immediately preceding observation must be from an earlier date to avoid
    # infinite/meaningless rate estimates when multiple samples exist on one day.
    prior_sample = next((s for s in reversed(growth[:-1]) if s.recorded_on < latest_sample.recorded_on), None) if latest_sample else None
    trend = None
    if prior_sample and latest_sample:
        days = (latest_sample.recorded_on - prior_sample.recorded_on).days
        change = Decimal(str(latest_sample.avg_weight_g)) - Decimal(str(prior_sample.avg_weight_g))
        trend = GrowthTrend(
            from_date=prior_sample.recorded_on, to_date=latest_sample.recorded_on,
            from_avg_weight_g=prior_sample.avg_weight_g,
            to_avg_weight_g=latest_sample.avg_weight_g,
            days=days,
            observed_change_g_per_animal=round(float(change), 4),
            observed_change_g_per_day=round(float(change / Decimal(days)), 4),
            from_sample_count=prior_sample.sample_count, to_sample_count=latest_sample.sample_count,
        )

    notes: list[str] = []
    if not feed:
        notes.append('Chưa có nhật ký thức ăn; tổng 0 kg chỉ có nghĩa là chưa ghi nhận.')
    if not water:
        notes.append('Chưa có phép đo nước. Không thể đánh giá môi trường nuôi.')
    if not growth:
        notes.append('Chưa có mẫu tăng trưởng.')
    elif trend is None:
        notes.append('Cần ít nhất hai ngày lấy mẫu khác nhau để tính thay đổi khối lượng theo ngày.')
    else:
        notes.append('Tốc độ thay đổi chỉ dựa vào hai ngày lấy mẫu cuối; không được ngoại suy thành tốc độ tăng trưởng tương lai.')
    if not expenses:
        notes.append('Chưa có khoản chi được ghi trong nhật ký; không được hiểu là chi phí sản xuất bằng 0.')
    if feed and not expense_by_cat.get('feed'):
        notes.append('Đã có khối lượng thức ăn nhưng chưa ghi chi phí thức ăn; không tự tính tiền để tránh trùng chi phí.')
    if water:
        notes.append('Thông số nước chỉ được hiển thị theo giá trị đo, không tự gắn ngưỡng an toàn cho từng loài.')
    if any(entry.recorded_on < cycle.start_date for entry in [*feed, *water, *growth, *expenses]):
        notes.append('Có bản ghi trước ngày bắt đầu vụ nuôi; hãy rà soát lại thời gian nhập liệu.')

    return ObservationInsights(
        cycle_id=cycle.id, species_id=cycle.species_id,
        total_feed_recorded_kg=round(float(sum(feed_by_date.values(), Decimal('0'))), 4),
        feed_entry_count=len(feed), distinct_feed_days=len(feed_by_date),
        feed_last_14_recorded_days=[DailyFeed(date=day, amount_kg=round(float(kg), 4))
                                    for day, kg in sorted(feed_by_date.items())[-14:]],
        expense_recorded_vnd=sum(expense_by_cat.values()),
        expense_breakdown_vnd=dict(sorted(expense_by_cat.items())),
        expense_entry_count=len(expenses),
        water_entry_count=len(water),
        latest_water_record=(WaterSnapshot.model_validate({
            'recorded_on': last_water.recorded_on,
            'temperature_c': last_water.temperature_c, 'ph': last_water.ph,
            'dissolved_oxygen_mg_l': last_water.dissolved_oxygen_mg_l,
            'ammonia_mg_l': last_water.ammonia_mg_l, 'ammonia_type': last_water.ammonia_type,
        }) if last_water else None),
        growth_sample_entries=len(growth),
        latest_sample_avg_weight_g=latest_sample.avg_weight_g if latest_sample else None,
        latest_sample_date=latest_sample.recorded_on if latest_sample else None,
        latest_sample_count=latest_sample.sample_count if latest_sample else None,
        growth_trend=trend,
        feed_cost_ledger_vnd=expense_by_cat.get('feed', 0),
        data_quality_notes=notes,
    )
