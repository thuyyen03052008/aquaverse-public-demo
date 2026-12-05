"""Optional idempotent SYNTHETIC final academic showcase, local demo DB only.

Run explicitly after START; never on normal API startup and never against public DB.
This creates separate eel, fish and shrimp records, without suggesting biological
calibration or validated husbandry recommendations.
"""
from datetime import date, timedelta
import os
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.auth_models import User, FarmOwnership
from app.db import get_engine, init_database
from app.models import (Farm, FarmingUnit, ProductionCycle, FeedingRecord,
                        WaterQualityRecord, GrowthSample, ExpenseRecord)

EMAIL='demo@aquaverse.local'
EXAMPLES=(
    ('[GIẢ LẬP] Trại lươn đồng', 'Đồng Tháp · minh họa', 'Bể lươn không bùn',
     'tank', 'mudfree_tank', 'freshwater', 'monopterus_albus', 1200, 18.0),
    ('[GIẢ LẬP] Trại cá tra', 'An Giang · minh họa', 'Ao cá nước ngọt',
     'pond', 'record_only_generic', 'freshwater', 'pangasianodon_hypophthalmus', 800, 32.0),
    ('[GIẢ LẬP] Trại tôm', 'Bạc Liêu · minh họa', 'Ao tôm nước lợ',
     'lined_pond', 'record_only_generic', 'brackish', 'litopenaeus_vannamei', 5000, 2.0),
)


def validate_environment():
    expected=(Path.home()/'Desktop'/'AQUAVERSE_DEMO'/'aquaverse_demo.sqlite3').resolve()
    address=os.getenv('AQUAVERSE_DATABASE_URL','')
    if (os.getenv('AQUAVERSE_DEMO_AUTOLOGIN')!='1' or
        os.getenv('AQUAVERSE_PUBLIC_DEMO')=='1' or not address.startswith('sqlite:////') or
        Path(address.removeprefix('sqlite:///')).resolve()!=expected or not expected.is_file()):
        raise SystemExit('TỪ CHỐI: chỉ được tạo dữ liệu trong cơ sở dữ liệu AQUAVERSE_DEMO đã có trên Mac.')
    return expected


def seed():
    validate_environment()
    init_database()
    maker=sessionmaker(bind=get_engine(),expire_on_commit=False)
    now=date.today()
    ids=[]
    with maker() as db:
        user=db.scalar(select(User).where(User.email==EMAIL))
        if user is None: raise SystemExit('Chưa có tài khoản demo local. Chạy START_AQUAVERSE trước.')
        for name,region,unit_name,unit_type,culture_system,env,species,count,initial_weight in EXAMPLES:
            farm=db.scalar(select(Farm).where(Farm.name==name))
            if farm is not None:
                ownership=db.get(FarmOwnership,farm.id)
                if ownership is None or ownership.user_id != user.id:
                    raise SystemExit('Trại trùng tên có chủ sở hữu khác; từ chối chỉnh sửa.')
                ids.append(farm.id)
                continue
            farm=Farm(name=name,region=region)
            db.add(farm);db.flush()
            db.add(FarmOwnership(farm_id=farm.id,user_id=user.id))
            unit=FarmingUnit(farm_id=farm.id,name=unit_name,unit_type=unit_type,
                             culture_system_id=culture_system,water_environment=env,area_m2=12 if unit_type=='tank' else 350)
            db.add(unit);db.flush()
            cycle=ProductionCycle(unit_id=unit.id,species_id=species,start_date=now-timedelta(days=46),
                                  stocked_count=count,stocked_avg_weight_g=initial_weight)
            db.add(cycle);db.flush()
            for i in range(6 if species=='monopterus_albus' else 3):
                when=now-timedelta(days=35-i*7 if species=='monopterus_albus' else 21-i*7)
                db.add(GrowthSample(cycle_id=cycle.id,recorded_on=when,sample_count=20,
                                    avg_weight_g=round(initial_weight+(i+1)*3.5,3),
                                    notes='DỮ LIỆU GIẢ LẬP cho minh họa giao diện; không phải đường tăng trưởng khoa học.'))
            for i in range(7):
                when=now-timedelta(days=7-i)
                db.add(FeedingRecord(cycle_id=cycle.id,recorded_on=when,
                                     feed_name='Thức ăn giả lập — không phải định mức kỹ thuật',
                                     amount_kg=round(1.2+i*.1,3),notes='Minh họa dữ liệu nhập tay.'))
                db.add(WaterQualityRecord(cycle_id=cycle.id,recorded_on=when,
                                         ph=round(7.1+i*.025,3),temperature_c=round(27+i*.12,3),
                                         dissolved_oxygen_mg_l=round(5.2-i*.08,3),
                                         notes='Phép đo tổng hợp giả lập, không đại diện điều kiện ao thực.'))
            db.add(ExpenseRecord(cycle_id=cycle.id,recorded_on=now-timedelta(days=5),
                                 category='feed',amount_vnd=900000,
                                 notes='Giá trị giả lập, không phải giá thị trường.'))
            ids.append(farm.id)
        db.commit()
    print('Trại giả lập sẵn sàng (ID):', ', '.join(map(str,ids)))
    print('KHÔNG phải dữ liệu thực địa; không dùng để hiệu chuẩn mô hình sinh học.')
    return ids

if __name__=='__main__': seed()
