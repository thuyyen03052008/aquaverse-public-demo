"""Experimental transparent *sample-mean trend*, NOT a biological growth forecast.

- Pure Python, versioned and read-only (no learned cross-farm population model).
- One mean weight per distinct sampling date, last entered record wins on duplicates.
- Ordinary least squares on recorded mean weight vs elapsed calendar days.
- Expanding-window chronological one-step backtesting vs persistence baseline.
- Projections suppressed when evidence is thin, stale, downward, or uncompetitive.
- No feed, survival, biomass, individual-growth, or water-safety inference.
"""
from __future__ import annotations

from datetime import date, timedelta
from math import sqrt
from statistics import mean
from typing import Literal

from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import GrowthSample, ProductionCycle

VERSION = 'transparent_linear_sample_trend_v2_3'
MIN_POINTS = 6
MIN_SPAN_DAYS = 14
STALE_DAYS = 30   # Data-freshness rule for experimental display; not a biological threshold.


class TrendPoint(BaseModel):
    date: date
    avg_weight_g: float
    sample_count: int


class BacktestPoint(BaseModel):
    date: date
    training_dates: int
    observed_avg_weight_g: float
    linear_predicted_g: float
    persistence_predicted_g: float
    linear_absolute_error_g: float
    persistence_absolute_error_g: float


class ForwardPoint(BaseModel):
    date: date
    days_after_last_sample: int
    projected_mean_weight_g: float


class GrowthModelReport(BaseModel):
    version: str = VERSION
    cycle_id: int
    species_id: str
    status: Literal['insufficient_data', 'observed_only', 'experimental_projection']
    unique_sample_dates: int
    total_sample_records: int
    duplicate_date_records: int
    future_date_records_excluded: int
    first_sample_date: date | None
    last_sample_date: date | None
    span_days: int
    fitted_change_g_per_day: float | None
    backtest_count: int
    max_backtested_gap_days: int | None
    backtest_mae_g: float | None
    persistence_mae_g: float | None
    backtest_rmse_g: float | None
    observed_points: list[TrendPoint]
    backtest_points: list[BacktestPoint]
    horizon_days: int
    projection: ForwardPoint | None
    readiness_flags: list[str]
    explanation: list[str]
    provenance: str = 'farmer_entered_growth_samples_only'
    disclaimer: str = (
        'Đây là phép kéo dài đường xu hướng thống kê từ cân mẫu, KHÔNG phải dự báo tăng trưởng sinh học '
        'đã hiệu chuẩn, không phải khoảng tin cậy hay khuyến nghị nuôi. MAE là sai số kiểm tra '
        'trên các lần cân đã có, không bảo đảm sai số trong tương lai. Cân mẫu khác nhau có thể '
        'đại diện cho quần thể khác nhau.'
    )


def _fit_ols(samples: list[TrendPoint], origin: date) -> tuple[float, float]:
    xs = [(p.date - origin).days for p in samples]
    ys = [p.avg_weight_g for p in samples]
    center_x = mean(xs)
    center_y = mean(ys)
    denom = sum((x - center_x) ** 2 for x in xs)
    if denom == 0:
        raise ValueError('Linear trend requires at least two distinct sample dates')
    slope = sum((x - center_x) * (y - center_y) for x, y in zip(xs, ys)) / denom
    return center_y - slope * center_x, slope


def analyze_growth(cycle: ProductionCycle, db: Session, horizon_days: int = 7, today: date | None = None) -> GrowthModelReport:
    if not 1 <= horizon_days <= 14:
        raise ValueError('horizon_days must be between 1 and 14')
    today = today or date.today()
    rows = db.scalars(
        select(GrowthSample).where(GrowthSample.cycle_id == cycle.id)
        .order_by(GrowthSample.recorded_on, GrowthSample.id)
    ).all()
    latest_by_day: dict[date, GrowthSample] = {}
    excluded_future = 0
    for row in rows:
        if row.recorded_on > today:
            excluded_future += 1
        else:
            latest_by_day[row.recorded_on] = row
    samples = [TrendPoint(date=day, avg_weight_g=row.avg_weight_g, sample_count=row.sample_count)
               for day, row in sorted(latest_by_day.items())]
    n = len(samples)
    span = (samples[-1].date - samples[0].date).days if samples else 0
    flags = []
    explanation = [
        'Mỗi ngày cân chỉ dùng 1 giá trị trung bình cuối cùng được lưu. Không xem số con lấy mẫu là số con sống.',
        'Xu hướng là hồi quy tuyến tính bình phương tối thiểu theo số ngày lịch, trọng số các ngày bằng nhau.',
        'Kiểm tra cuốn chiếu: dự đoán từng lần cân tiếp theo từ dữ liệu trước đó, so với mốc giữ nguyên cân nặng gần nhất.',
    ]
    if not rows:
        flags.append('Chưa có lần cân mẫu nào được ghi nhận.')
    if len(rows) - excluded_future > n:
        flags.append(f'{len(rows) - excluded_future - n} bản ghi có ngày trùng đã được loại khỏi phép khớp; sử dụng bản ghi tạo sau cùng mỗi ngày.')
    if excluded_future:
        flags.append(f'{excluded_future} bản ghi có ngày trong tương lai đã được loại khỏi mô hình.')
    if n < MIN_POINTS:
        flags.append(f'Cần tối thiểu {MIN_POINTS} ngày cân riêng biệt để đánh giá sai số và cân nhắc ngoại suy; hiện có {n}.')
    if span < MIN_SPAN_DAYS:
        flags.append(f'Cần dữ liệu trải ít nhất {MIN_SPAN_DAYS} ngày; hiện có {span} ngày.')
    if samples and (today - samples[-1].date).days > STALE_DAYS:
        flags.append(f'Lần cân mới nhất đã quá {STALE_DAYS} ngày; không kéo dài xu hướng như dự báo hiện tại.')
    if n >= 2 and any(samples[i].avg_weight_g < samples[i - 1].avg_weight_g for i in range(1, n)):
        flags.append('Trung bình cân mẫu có lần giảm; cần kiểm tra thay đổi cách lấy mẫu hoặc độ chính xác cân.')
    slope = None
    if n >= 2:
        _, slope = _fit_ols(samples, samples[0].date)
    backtests: list[BacktestPoint] = []
    if n >= MIN_POINTS and span >= MIN_SPAN_DAYS:
        for index in range(3, n):
            training = samples[:index]
            intercept, local_slope = _fit_ols(training, samples[0].date)
            target = samples[index]
            elapsed = (target.date - samples[0].date).days
            prediction = intercept + elapsed * local_slope
            persistence = training[-1].avg_weight_g
            backtests.append(BacktestPoint(
                date=target.date, training_dates=index,
                observed_avg_weight_g=round(target.avg_weight_g, 4),
                linear_predicted_g=round(prediction, 4),
                persistence_predicted_g=round(persistence, 4),
                linear_absolute_error_g=round(abs(prediction - target.avg_weight_g), 4),
                persistence_absolute_error_g=round(abs(persistence - target.avg_weight_g), 4),
            ))
    max_backtested_gap = max(
        ((samples[i].date - samples[i - 1].date).days for i in range(3, n)), default=None
    ) if backtests else None
    mae = mean(p.linear_absolute_error_g for p in backtests) if backtests else None
    persistence_mae = mean(p.persistence_absolute_error_g for p in backtests) if backtests else None
    rmse = sqrt(mean(p.linear_absolute_error_g ** 2 for p in backtests)) if backtests else None
    sufficient = n >= MIN_POINTS and span >= MIN_SPAN_DAYS and len(backtests) >= 3
    ready = sufficient
    if sufficient and slope is not None and slope <= 0:
        flags.append('Đường xu hướng không tăng: không tạo kết quả tăng trưởng tương lai.')
        ready = False
    if sufficient and mae is not None and persistence_mae is not None and mae >= persistence_mae:
        flags.append('Hồi quy không tốt hơn cách giữ nguyên cân gần nhất trong kiểm tra cuốn chiếu; chỉ trình bày xu hướng đã thấy.')
        ready = False
    if samples and (today - samples[-1].date).days > STALE_DAYS:
        ready = False
    if sufficient and max_backtested_gap is not None and horizon_days > max_backtested_gap:
        flags.append('Khoảng ngoại suy dài hơn khoảng cách giữa các lần cân đã được hồi kiểm; không hiển thị giá trị tương lai.')
        ready = False
    prediction = None
    if ready:
        intercept, final_slope = _fit_ols(samples, samples[0].date)
        next_day = samples[-1].date + timedelta(days=horizon_days)
        projected = intercept + (next_day - samples[0].date).days * final_slope
        if projected <= 0:
            flags.append('Ngoại suy ra giá trị không hợp lệ; không hiển thị.')
        else:
            prediction = ForwardPoint(date=next_day, days_after_last_sample=horizon_days,
                                      projected_mean_weight_g=round(projected, 3))
            explanation.append('Kết quả tương lai là ngoại suy tuyến tính có điều kiện, không phải mục tiêu tăng trưởng chuẩn của loài.')
    if backtests:
        explanation.append(f'Đã kiểm tra {len(backtests)} ngày cân ngoài tập huấn luyện cuốn chiếu; đây là kiểm tra nội bộ cùng một vụ, chưa đánh giá độc lập trên vụ nuôi mới.')
    status: Literal['insufficient_data', 'observed_only', 'experimental_projection'] = (
        'experimental_projection' if prediction else 'observed_only' if sufficient else 'insufficient_data'
    )
    return GrowthModelReport(
        cycle_id=cycle.id, species_id=cycle.species_id, status=status,
        unique_sample_dates=n, total_sample_records=len(rows),
        duplicate_date_records=len(rows) - excluded_future - n,
        future_date_records_excluded=excluded_future,
        first_sample_date=samples[0].date if samples else None,
        last_sample_date=samples[-1].date if samples else None,
        span_days=span,
        fitted_change_g_per_day=round(slope, 4) if slope is not None else None,
        backtest_count=len(backtests), max_backtested_gap_days=max_backtested_gap,
        backtest_mae_g=round(mae, 4) if mae is not None else None,
        persistence_mae_g=round(persistence_mae, 4) if persistence_mae is not None else None,
        backtest_rmse_g=round(rmse, 4) if rmse is not None else None,
        observed_points=samples, backtest_points=backtests,
        horizon_days=horizon_days, projection=prediction,
        readiness_flags=flags, explanation=explanation,
    )
