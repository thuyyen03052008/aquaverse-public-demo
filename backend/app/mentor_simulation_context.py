"""Deterministic explanations of saved simulations. Never sent to an external LLM."""
import unicodedata
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from .sim_game_routes import SavedGameScenario


def wants_simulation_comparison(question: str) -> bool:
    plain = ''.join(c for c in unicodedata.normalize('NFD', question.lower()) if unicodedata.category(c) != 'Mn').replace('đ', 'd')
    return (any(s in plain for s in ('so sanh', 'khac nhau', 'chenh lech', 'tai sao', 'phuong an nao'))
            and any(s in plain for s in ('kich ban', 'mo phong', 'phuong an', '90 ngay', '120 ngay')))


def compare_scenarios(db: Session, user_id: int, cycle_id: int, ids: list[int] | None = None) -> dict:
    """Only compare scenarios owned by the requesting user AND linked to this cycle."""
    if ids is not None:
        if len(ids) != 2 or len(set(ids)) != 2:
            raise HTTPException(422, detail='Cần chọn hai kịch bản khác nhau để so sánh')
        records = [db.get(SavedGameScenario, scenario_id) for scenario_id in ids]
        if any(row is None or row.user_id != user_id or row.input_json.get('source_cycle_id') != cycle_id for row in records):
            raise HTTPException(404, detail='Không tìm thấy kịch bản trong vụ nuôi đã chọn')
    else:
        rows = db.scalars(select(SavedGameScenario).where(
            SavedGameScenario.user_id == user_id).order_by(SavedGameScenario.id.desc())).all()
        records = [row for row in rows if row.input_json.get('source_cycle_id') == cycle_id][:2]
    if len(records) != 2:
        return {'mode': 'simulation_comparison', 'scenario_ids': [],
                'answer': ('Chưa có đủ hai kịch bản mô phỏng đã lưu cho vụ nuôi này. '
                           'Hãy mở AquaSim, chọn vụ nuôi và lưu hai phương án để có thể so sánh.'),
                'comparison': None}
    a, b = records
    last_a, last_b = a.result_json['days'][-1], b.result_json['days'][-1]
    fields = [('biomass_kg', 'Sinh khối giả định', 'kg', 2),
              ('cumulative_feed_kg', 'Thức ăn giả định', 'kg', 2),
              ('total_cost_vnd', 'Tổng chi phí mô phỏng', 'đ', 0),
              ('estimated_revenue_vnd', 'Doanh thu giả định', 'đ', 0),
              ('estimated_balance_vnd', 'Chênh lệch thu–chi', 'đ', 0)]
    lines = [f'**So sánh hai kịch bản của vụ #{cycle_id} (toàn bộ là số liệu mô phỏng)**',
             f'- **{a.title}**: {a.input_json["duration_days"]} ngày.',
             f'- **{b.title}**: {b.input_json["duration_days"]} ngày.']
    comparison = []
    for key, label, unit, decimals in fields:
        va, vb = float(last_a[key]), float(last_b[key])
        diff = va - vb
        fmt = f',.{decimals}f'
        lines.append(f'- {label}: {format(va,fmt)} so với {format(vb,fmt)} {unit}; chênh lệch {format(diff,fmt)} {unit}.')
        comparison.append({'metric':key, 'first':va, 'second':vb, 'difference':diff})
    reasons = []
    if a.input_json['duration_days'] != b.input_json['duration_days']:
        reasons.append('thời gian nuôi giả định khác nhau')
    asum_a, asum_b = a.input_json.get('assumptions', {}), b.input_json.get('assumptions', {})
    if asum_a.get('feed_price_vnd_per_kg') != asum_b.get('feed_price_vnd_per_kg'):
        reasons.append('giá thức ăn đầu vào khác nhau')
    if asum_a.get('survival_percent') != asum_b.get('survival_percent'):
        reasons.append('tỷ lệ sống giả định khác nhau')
    if a.input_json.get('price_events') != b.input_json.get('price_events'):
        reasons.append('sự kiện biến động giá khác nhau')
    if a.input_json.get('feed_actions') != b.input_json.get('feed_actions'):
        reasons.append('lượng thức ăn bổ sung theo kịch bản khác nhau')
    lines.append('**Các đầu vào khác biệt tìm thấy:** ' + (', '.join(reasons) if reasons else 'chưa tìm thấy trong những biến số được liệt kê') + '.')
    lines.append('Kết quả tính từ hai kịch bản đã lưu, không phải nhật ký thực tế hay dự báo sinh học đã kiểm chứng.')
    return {'mode':'simulation_comparison', 'scenario_ids':[a.id,b.id],
            'comparison':comparison, 'answer':'\n'.join(lines)}
