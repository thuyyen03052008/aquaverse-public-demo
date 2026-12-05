"""Optional, explicit synthetic example: creates a separate DEMO farm/cycle only.

Never call this on startup. Never modify an existing user's farm or samples.
"""
from datetime import date, timedelta
import os
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.auth_models import FarmOwnership, User
from app.db import get_engine, init_database
from app.models import Farm, FarmingUnit, GrowthSample, ProductionCycle

DEMO_FARM = '[GIẢ LẬP] AQUAVERSE V2.3 · 6 lần cân'
DEMO_USER = 'demo@aquaverse.local'


def main() -> int:
    expected = (Path.home() / 'Desktop' / 'AQUAVERSE_DEMO' / 'aquaverse_demo.sqlite3').resolve()
    requested = os.environ.get('AQUAVERSE_DATABASE_URL', '')
    if (os.environ.get('AQUAVERSE_DEMO_AUTOLOGIN') != '1' or
        os.environ.get('AQUAVERSE_PUBLIC_DEMO') == '1' or not requested.startswith('sqlite:////') or
        Path(requested.removeprefix('sqlite:///')).resolve() != expected):
        raise SystemExit('TỪ CHỐI: script chỉ hỗ trợ SQLite demo local được bảo vệ; không sửa database khác.')
    if not expected.exists():
        raise SystemExit('Chưa có SQLite demo. Hãy chạy START_AQUAVERSE.command trước.')
    init_database()
    maker = sessionmaker(bind=get_engine(), expire_on_commit=False)
    with maker() as db:
        user = db.scalar(select(User).where(User.email == DEMO_USER))
        if user is None:
            raise SystemExit('Không tìm thấy tài khoản demo. Hãy khởi động ứng dụng trước.')
        existing = db.scalar(select(Farm).where(Farm.name == DEMO_FARM))
        if existing is not None:
            owner = db.get(FarmOwnership, existing.id)
            if owner is None or owner.user_id != user.id:
                raise SystemExit('Tên trại DEMO đã tồn tại dưới một chủ sở hữu khác; không sửa.')
            print(f'Trại dữ liệu giả lập đã có (farm #{existing.id}); không tạo trùng.')
            return existing.id
        farm = Farm(name=DEMO_FARM, region='Dữ liệu nhân tạo dành riêng cho kiểm thử mô hình; không phản ánh thực địa')
        db.add(farm)
        db.flush()
        db.add(FarmOwnership(farm_id=farm.id, user_id=user.id))
        unit = FarmingUnit(farm_id=farm.id, name='Bể minh họa tăng trưởng (không phải kết quả nghiên cứu)',
                           unit_type='tank', culture_system_id='mudfree_tank',
                           area_m2=12, water_environment='freshwater')
        db.add(unit)
        db.flush()
        cycle = ProductionCycle(unit_id=unit.id, species_id='monopterus_albus',
                                start_date=date.today() - timedelta(days=42),
                                stocked_count=100, stocked_avg_weight_g=15,
                                status='active')
        db.add(cycle)
        db.flush()
        for index in range(6):
            db.add(GrowthSample(
                cycle_id=cycle.id,
                recorded_on=date.today() - timedelta(days=35-index*7),
                sample_count=15,
                avg_weight_g=20 + 7 * index,
                notes='SỐ LIỆU GIẢ LẬP tuyến tính để kiểm tra phần mềm, không dùng làm căn cứ nuôi.',
            ))
        db.commit()
        print(f'Đã tạo trại GIẢ LẬP #{farm.id}, vụ #{cycle.id}, 6 lần cân theo 6 ngày khác nhau.')
        return farm.id


if __name__ == '__main__':
    main()
