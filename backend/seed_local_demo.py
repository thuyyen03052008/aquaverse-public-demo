"""Create synthetic starter data for the isolated local AQUAVERSE demo."""

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.auth import hasher
from app.auth_models import FarmOwnership, User
from app.db import get_engine, init_database
from app.models import (
    Farm,
    FarmingUnit,
    FeedingRecord,
    ProductionCycle,
    WaterQualityRecord,
)


def main() -> None:
    init_database()
    session_factory = sessionmaker(bind=get_engine(), expire_on_commit=False)
    with session_factory() as db:
        user = db.scalar(select(User).where(User.email == "demo@aquaverse.local"))
        if user is None:
            user = User(
                email="demo@aquaverse.local",
                password_hash=hasher.hash("local-demo-password-disabled"),
                display_name="Khách demo",
                experience_level="beginner",
                goal="explore_demo",
                preferred_species_id="monopterus_albus",
            )
            db.add(user)
            db.flush()

        farm = db.scalar(select(Farm).where(Farm.name == "Trại demo AQUAVERSE"))
        create_sample_records = farm is None
        if farm is None:
            farm = Farm(name="Trại demo AQUAVERSE", region="Đồng Tháp · dữ liệu giả lập")
            db.add(farm)
            db.flush()
        if db.get(FarmOwnership, farm.id) is None:
            db.add(FarmOwnership(farm_id=farm.id, user_id=user.id))

        if create_sample_records:
            eel_unit = FarmingUnit(
                farm_id=farm.id,
                name="Bể lươn không bùn 01",
                unit_type="tank",
                culture_system_id="mudfree_tank",
                area_m2=12,
                water_environment="freshwater",
            )
            generic_unit = FarmingUnit(
                farm_id=farm.id,
                name="Ao ghi nhận đa loài 01",
                unit_type="pond",
                culture_system_id="record_only_generic",
                area_m2=300,
                water_environment="freshwater",
            )
            db.add_all([eel_unit, generic_unit])
            db.flush()

            eel_cycle = ProductionCycle(
                unit_id=eel_unit.id,
                species_id="monopterus_albus",
                start_date=date(2026, 11, 1),
                stocked_count=1200,
                stocked_avg_weight_g=18,
            )
            shrimp_cycle = ProductionCycle(
                unit_id=generic_unit.id,
                species_id="litopenaeus_vannamei",
                start_date=date(2026, 11, 15),
                stocked_count=5000,
                stocked_avg_weight_g=1.5,
            )
            db.add_all([eel_cycle, shrimp_cycle])
            db.flush()
            db.add_all(
                [
                    FeedingRecord(
                        cycle_id=eel_cycle.id,
                        recorded_on=date(2026, 12, 1),
                        feed_name="Thức ăn viên · dữ liệu mẫu",
                        amount_kg=2.4,
                        notes="Bản ghi minh họa, không phải định mức khuyến nghị.",
                    ),
                    WaterQualityRecord(
                        cycle_id=eel_cycle.id,
                        recorded_on=date(2026, 12, 1),
                        temperature_c=27.5,
                        ph=7.1,
                        dissolved_oxygen_mg_l=5.2,
                        notes="Giá trị minh họa do người dùng nhập.",
                    ),
                ]
            )
        db.commit()


if __name__ == "__main__":
    main()
