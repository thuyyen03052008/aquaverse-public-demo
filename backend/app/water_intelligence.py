"""Non-clinical AquaWater descriptive analytics for farmer-entered observations.

NO species safety thresholds are encoded here. Robust statistical outliers are
measurement-review prompts only, not biological hazard classifications.
"""
from __future__ import annotations

from datetime import date
from math import isfinite
from statistics import median
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import ProductionCycle, WaterQualityRecord

PARAMETERS = {
    'temperature_c': ('Nhiệt độ nước', '°C'),
    'ph': ('pH', 'pH'),
    'dissolved_oxygen_mg_l': ('Oxy hòa tan', 'mg/L'),
    'ammonia_mg_l': ('Ammonia (loại theo nhật ký)', 'mg/L'),
}
SOURCE_REGISTRY = [
    {
        'id': 'FAO-WATER-QUALITY',
        'title': 'Fish culture in undrainable ponds — surveillance and maintenance of water quality',
        'publisher': 'FAO',
        'url': 'https://www.fao.org/4/T0555E/T0555E09.htm',
        'purpose': 'General explanation of water-quality monitoring; not a threshold for this farm.',
    },
    {
        'id': 'FAO-AMMONIA',
        'title': 'Site Selection for Aquaculture: Chemical Features of Water',
        'publisher': 'FAO',
        'url': 'https://www.fao.org/4/ac175e/ac175e00.htm',
        'purpose': 'Terminology and water chemistry context; no universal safety labeling.',
    },
]


def water_report(db: Session, cycle: ProductionCycle, today: date | None = None) -> dict:
    today = today or date.today()
    entries = db.scalars(
        select(WaterQualityRecord).where(WaterQualityRecord.cycle_id == cycle.id)
        .order_by(WaterQualityRecord.recorded_on, WaterQualityRecord.id)
    ).all()
    recent = entries[-60:]
    notes: list[str] = []
    latest = entries[-1] if entries else None
    if not entries:
        notes.append('Chưa có phép đo nước; không thể suy luận môi trường hoặc an toàn sinh học.')
    else:
        elapsed = (today - latest.recorded_on).days
        if elapsed > 7:
            notes.append(f'Lần đo cuối đã cách {elapsed} ngày; đây là nhắc nhở kiểm tra nhật ký, không phải cảnh báo sinh học.')
        elif elapsed < 0:
            notes.append('Có ngày đo trong tương lai; hãy kiểm tra đồng hồ hoặc ngày nhập liệu.')
        if len({row.recorded_on for row in entries}) < len(entries):
            notes.append('Một số ngày có nhiều bản ghi. Dữ liệu được giữ riêng, chưa tự động gộp.')
    metrics = []
    for key, (label, unit) in PARAMETERS.items():
        values = [(r.recorded_on, float(getattr(r, key)), r.id)
                  for r in recent if getattr(r, key) is not None and isfinite(float(getattr(r, key)))]
        metric = {
            'key': key, 'label': label, 'unit': unit,
            'n': len(values),
            'latest': values[-1][1] if values else None,
            'latest_date': values[-1][0].isoformat() if values else None,
            'first_to_last_change': round(values[-1][1] - values[0][1], 4) if len(values) >= 2 else None,
            'median': round(median(v for _, v, _ in values), 4) if values else None,
            'statistical_outliers': [],
            'points': [{'date': day.isoformat(), 'value': val, 'id': ident} for day, val, ident in values],
        }
        if len(values) >= 5:
            # 3.5 modified z-score: a descriptive robustness heuristic, never a biological threshold.
            center = median(v for _, v, _ in values)
            deviations = [abs(v - center) for _, v, _ in values]
            mad = median(deviations)
            if mad > 0:
                metric['statistical_outliers'] = [
                    {'date': d.isoformat(), 'value': v, 'id': ident}
                    for d, v, ident in values if abs(0.6745 * (v - center) / mad) > 3.5
                ]
        if metric['statistical_outliers']:
            notes.append(f'{label}: có {len(metric["statistical_outliers"])} điểm khác biệt thống kê; kiểm tra phép đo và điều kiện lấy mẫu. Không đồng nghĩa nước nguy hiểm.')
        if not values:
            notes.append(f'Chưa có giá trị {label} để phân tích.')
        metrics.append(metric)
    if any(r.ammonia_mg_l is not None and not r.ammonia_type for r in entries):
        notes.append('Có đo ammonia nhưng thiếu loại TAN/NH3/NH4; không được coi các dạng này là tương đương.')
    return {
        'cycle_id': cycle.id,
        'species_id': cycle.species_id,
        'mode': 'descriptive_record_analysis',
        'origin': 'farmer_entered_unverified',
        'record_count': len(entries),
        'distinct_days': len({r.recorded_on for r in entries}),
        'last_date': latest.recorded_on.isoformat() if latest else None,
        'metrics': metrics,
        'notes': notes,
        'references': SOURCE_REGISTRY,
        'interpretation': 'Chỉ thống kê dữ liệu do người dùng nhập. Không dùng ngưỡng sinh học; không chẩn đoán bệnh hoặc xác nhận an toàn nước.',
    }
