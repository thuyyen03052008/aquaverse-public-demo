"""Owned, persistent serious-game scenarios. Separate from real farm journals."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column
from .db import Base, get_db
from .auth_models import User, FarmOwnership
from .auth import current_user, require_farm_owner
from .models import Species, ProductionCycle, FarmingUnit, GrowthSample
from .sim_game_engine import GameTimelineIn, run_timeline
from .mentor_farm_context import cycle_snapshot

router = APIRouter(tags=['AquaSim Serious Game'])


class SavedGameScenario(Base):
    __tablename__ = 'saved_game_scenarios'
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='RESTRICT'), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    input_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    result_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False)


class SaveScenarioIn(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    scenario: GameTimelineIn


def _validate_context(db: Session, user: User, payload: GameTimelineIn):
    species = db.get(Species, payload.species_id)
    if species is None or species.status not in ('pilot', 'record_only'):
        raise HTTPException(status_code=422, detail='Loài chưa được hỗ trợ trong danh mục')
    if payload.source_cycle_id is not None:
        cycle = db.get(ProductionCycle, payload.source_cycle_id)
        unit = db.get(FarmingUnit, cycle.unit_id) if cycle else None
        if unit is None:
            raise HTTPException(status_code=404, detail='Vụ nuôi không tồn tại')
        require_farm_owner(db, unit.farm_id, user.id)
        if cycle.species_id != payload.species_id:
            raise HTTPException(status_code=422, detail='Loài mô phỏng không khớp vụ nuôi đã chọn')
    return species


@router.get('/api/simulation/game/farm-cycles')
def list_owned_farm_cycles(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Only the authenticated user's cycles, for a farm-based trial scenario."""
    rows = db.execute(select(ProductionCycle, FarmingUnit).join(
        FarmingUnit, ProductionCycle.unit_id == FarmingUnit.id
    ).join(FarmOwnership, FarmOwnership.farm_id == FarmingUnit.farm_id).where(
        FarmOwnership.user_id == user.id
    ).order_by(ProductionCycle.id.desc()).limit(200)).all()
    result = []
    for cycle, unit in rows:
        latest = db.scalar(select(GrowthSample).where(GrowthSample.cycle_id == cycle.id)
                           .order_by(GrowthSample.recorded_on.desc(), GrowthSample.id.desc()).limit(1))
        result.append({'cycle_id': cycle.id, 'unit_name': unit.name, 'species_id': cycle.species_id,
                       'stocked_count': cycle.stocked_count,
                       'stocked_avg_weight_g': cycle.stocked_avg_weight_g,
                       'start_date': cycle.start_date.isoformat(),
                       'latest_sample_weight_g': latest.avg_weight_g if latest else None,
                       'latest_sample_date': latest.recorded_on.isoformat() if latest else None})
    return result


@router.post('/api/simulation/game/timeline')
def preview_game_timeline(payload: GameTimelineIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    species = _validate_context(db, user, payload)
    return {'species_name': species.common_name_vi, **run_timeline(payload)}


@router.post('/api/simulation/game/scenarios', status_code=status.HTTP_201_CREATED)
def save_game_scenario(payload: SaveScenarioIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    species = _validate_context(db, user, payload.scenario)
    owned_count = db.scalars(select(SavedGameScenario.id).where(SavedGameScenario.user_id == user.id)).all()
    if len(owned_count) >= 100:
        raise HTTPException(status_code=409, detail='Tối đa 100 kịch bản đã lưu')
    result = {'species_name': species.common_name_vi, **run_timeline(payload.scenario)}
    source_snapshot = cycle_snapshot(db, payload.scenario.source_cycle_id) if payload.scenario.source_cycle_id else None
    # Store observations at creation time; a later journal correction never rewrites this trial.
    stored_input = {**payload.scenario.model_dump(),
                    'model_version': result['model_version'],
                    'farm_source_snapshot': source_snapshot}
    record = SavedGameScenario(user_id=user.id, title=payload.title.strip(), input_json=stored_input, result_json=result)
    db.add(record)
    db.commit()
    db.refresh(record)
    return {'id': record.id, 'title': record.title, 'scenario': record.input_json, 'result': record.result_json}


@router.get('/api/simulation/game/scenarios')
def list_game_scenarios(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(SavedGameScenario).where(SavedGameScenario.user_id == user.id).order_by(SavedGameScenario.id.desc())).all()
    return [{'id': row.id, 'title': row.title, 'species_id': row.input_json['species_id'], 'duration_days': row.input_json['duration_days'], 'final': row.result_json['days'][-1], 'scenario': {k: v for k, v in row.input_json.items() if k in ('species_id', 'stocked_count', 'duration_days', 'reference_duration_days', 'assumptions', 'price_events', 'feed_actions', 'source_cycle_id')}} for row in rows]


@router.get('/api/simulation/game/scenarios/{scenario_id}')
def get_game_scenario(scenario_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    row = db.get(SavedGameScenario, scenario_id)
    if row is None or row.user_id != user.id:
        raise HTTPException(status_code=404, detail='Không tìm thấy kịch bản')
    return {'id': row.id, 'title': row.title, 'scenario': row.input_json, 'result': row.result_json}
