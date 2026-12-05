"""Read-only NASA POWER historical meteorological context; NEVER live pond data."""
from datetime import date, datetime, timezone
from fastapi import APIRouter, HTTPException, Query
import httpx

router = APIRouter(prefix='/api/insight', tags=['AquaInsight'])
NASA_ENDPOINT = 'https://power.larc.nasa.gov/api/temporal/daily/point'
NASA_DOC = 'https://power.larc.nasa.gov/docs/services/api/temporal/daily/'

@router.get('/sources')
def sources():
    return {'sources': [
        {'id': 'NASA-POWER', 'title': 'NASA POWER Daily API', 'url': NASA_DOC,
         'type': 'historical_or_analysis_ready_meteorology',
         'limits': 'Regional gridded meteorology, NOT farm sensors, NOT a short-term forecast.'},
    ], 'market_data': 'not_connected',
        'market_message': 'Chưa tích hợp nguồn giá thị trường được xác minh; sử dụng giá nhập thủ công ở AquaDecision.'}


def parse_power_payload(payload: dict, latitude: float, longitude: float, start: date, end: date) -> dict:
    try:
        params = payload['properties']['parameter']
        temperature, rain = params['T2M'], params['PRECTOTCORR']
        if not isinstance(temperature, dict) or not isinstance(rain, dict):
            raise TypeError('Invalid NASA series')
        rows = []
        for day in sorted(set(temperature) | set(rain)):
            def number(value):
                if isinstance(value, bool) or not isinstance(value, (int, float)) or value <= -900:
                    return None
                return round(float(value), 3)
            rows.append({'date': f'{day[:4]}-{day[4:6]}-{day[6:]}',
                         'air_temperature_c': number(temperature.get(day)),
                         'precipitation_mm_day': number(rain.get(day))})
    except (KeyError, TypeError, ValueError, IndexError) as exc:
        raise HTTPException(status_code=502, detail='NASA POWER trả về dữ liệu không đúng cấu trúc.') from exc
    if not rows:
        raise HTTPException(status_code=502, detail='NASA POWER không có dữ liệu trong giai đoạn đã chọn.')
    return {'source': 'NASA POWER Daily API', 'source_url': NASA_DOC,
            'type': 'historical_meteorological_context', 'is_live': False,
            'is_pond_measurement': False, 'is_forecast': False,
            'latitude': latitude, 'longitude': longitude, 'retrieved_at_utc': datetime.now(timezone.utc).isoformat(), 'start': start.isoformat(),
            'end': end.isoformat(), 'rows': rows,
            'disclaimer': 'Nhiệt độ không khí và lượng mưa dạng lưới theo vùng; không thay thế phép đo trong ao/bể.'}

@router.get('/history')
def history(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
    start: date = Query(), end: date = Query(),
):
    if start > end or (end - start).days > 31 or end >= date.today() or start.year < 1981:
        raise HTTPException(status_code=422, detail='Chọn khoảng lịch sử 1–32 ngày trước hôm nay, từ năm 1981.')
    params = {'parameters': 'T2M,PRECTOTCORR', 'community': 'AG',
              'latitude': latitude, 'longitude': longitude,
              'start': start.strftime('%Y%m%d'), 'end': end.strftime('%Y%m%d'),
              'format': 'JSON'}
    try:
        with httpx.Client(timeout=12.0, follow_redirects=False) as client:
            response = client.get(NASA_ENDPOINT, params=params)
            response.raise_for_status()
            payload = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=503, detail='Không thể tải dữ liệu lịch sử NASA POWER. AquaFarm vẫn hoạt động offline.') from exc
    return parse_power_payload(payload, latitude, longitude, start, end)
