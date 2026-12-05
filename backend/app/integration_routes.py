"""Milestone 3 read-only, owner-scoped cross-module integration contract.

A single canonical snapshot is used by the frontend and all supporting modules.
This module does not create simulated observations or alter farming records.
"""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .auth import current_user, require_farm_owner, owned_farm_for_cycle
from .auth_models import User, FarmOwnership
from .db import get_db
from .models import Farm, FarmingUnit, ProductionCycle, FeedingRecord, ExpenseRecord
from .mentor_farm_context import cycle_snapshot
from .experience_routes import build_passport
from .sim_game_routes import SavedGameScenario

router = APIRouter(prefix='/api/integration', tags=['Cross-module integration'])


def authorized_cycle(db: Session, user: User, cycle_id: int):
    farm_id = owned_farm_for_cycle(db, cycle_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail='Không tìm thấy vụ nuôi')
    require_farm_owner(db, farm_id, user.id)
    cycle = db.get(ProductionCycle, cycle_id)
    unit = db.get(FarmingUnit, cycle.unit_id)
    farm = db.get(Farm, farm_id)
    if not cycle or not unit or not farm:
        raise HTTPException(status_code=404, detail='Không tìm thấy vụ nuôi')
    return farm, unit, cycle


def _cycle_payload(db: Session, user: User, cycle_id: int):
    farm, unit, cycle = authorized_cycle(db, user, cycle_id)
    summary = cycle_snapshot(db, cycle_id)
    passport = build_passport(db, cycle_id, user.id)
    scenario_ids = [row.id for row in db.scalars(select(SavedGameScenario).where(
        SavedGameScenario.user_id == user.id).order_by(SavedGameScenario.id.desc())).all()
        if row.input_json.get('source_cycle_id') == cycle_id]
    # Keep client context limited to well-defined fields; don't leak farm notes.
    return {
        'farm': {'id': farm.id, 'name': farm.name, 'region': farm.region},
        'unit': {'id': unit.id, 'farm_id': farm.id, 'name': unit.name,
                 'unit_type': unit.unit_type, 'culture_system_id': unit.culture_system_id,
                 'area_m2': unit.area_m2, 'is_archived': unit.is_archived},
        'cycle': {'id': cycle.id, 'unit_id': unit.id, 'species_id': cycle.species_id,
                  'start_date': cycle.start_date.isoformat(), 'stocked_count': cycle.stocked_count,
                  'stocked_avg_weight_g': cycle.stocked_avg_weight_g, 'status': cycle.status},
        'observations': summary,
        'passport_totals': passport['totals'],
        'scenario_ids': scenario_ids[:30],
        'data_types': {'observations': 'user_entered', 'scenario_ids': 'assumption_based_simulations'},
    }


@router.get('/owned-cycles')
def owned_cycle_index(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """One owner-scoped query for the passport selector; avoids one call per tank."""
    rows = db.execute(select(ProductionCycle, FarmingUnit, Farm).join(
        FarmingUnit, FarmingUnit.id == ProductionCycle.unit_id
    ).join(Farm, Farm.id == FarmingUnit.farm_id).join(
        FarmOwnership, FarmOwnership.farm_id == Farm.id
    ).where(FarmOwnership.user_id == user.id).order_by(
        ProductionCycle.id.desc()).limit(500)).all()
    return [{'farm':{'id':f.id,'name':f.name,'region':f.region},
             'unit':{'id':u.id,'farm_id':f.id,'name':u.name,'unit_type':u.unit_type,
                     'culture_system_id':u.culture_system_id,'area_m2':u.area_m2,'is_archived':u.is_archived},
             'cycle':{'id':c.id,'unit_id':u.id,'species_id':c.species_id,
                      'start_date':c.start_date.isoformat(),'stocked_count':c.stocked_count,
                      'stocked_avg_weight_g':c.stocked_avg_weight_g,'status':c.status}}
            for c,u,f in rows]


@router.get('/cycles/{cycle_id}')
def cycle_context(cycle_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return _cycle_payload(db, user, cycle_id)


@router.get('/cycles/{cycle_id}/consistency')
def cycle_consistency(cycle_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Compare the deterministic snapshot and passport values, not LLM estimates."""
    data = _cycle_payload(db, user, cycle_id)
    feed_a = data['observations']['feed']['total_kg']
    feed_b = data['passport_totals']['recorded_feed_kg']
    cost_a = data['observations']['expenses']['total_vnd']
    cost_b = data['passport_totals']['recorded_expenses_vnd']
    checks = {'feed_kg': abs(feed_a - feed_b) < 0.001, 'expenses_vnd': cost_a == cost_b}
    return {'cycle_id': cycle_id, 'checks': checks, 'consistent': all(checks.values()),
            'values': {'snapshot_feed_kg': feed_a, 'passport_feed_kg': feed_b,
                       'snapshot_expenses_vnd': cost_a, 'passport_expenses_vnd': cost_b}}


@router.get('/farms/{farm_id}/overview')
def farm_overview(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_farm_owner(db, farm_id, user.id)
    farm = db.get(Farm, farm_id)
    if farm is None:
        raise HTTPException(status_code=404, detail='Không tìm thấy trang trại')
    units = db.scalars(select(FarmingUnit).where(FarmingUnit.farm_id == farm_id)).all()
    unit_ids = [u.id for u in units]
    cycles = db.scalars(select(ProductionCycle).where(ProductionCycle.unit_id.in_(unit_ids))).all() if unit_ids else []
    cycle_ids = [c.id for c in cycles]
    if cycle_ids:
        feed_total = db.scalar(select(func.coalesce(func.sum(FeedingRecord.amount_kg), 0)).where(FeedingRecord.cycle_id.in_(cycle_ids)))
        cost_total = db.scalar(select(func.coalesce(func.sum(ExpenseRecord.amount_vnd), 0)).where(ExpenseRecord.cycle_id.in_(cycle_ids)))
    else:
        feed_total, cost_total = 0, 0
    return {'farm_id': farm.id, 'farm_name': farm.name,
            'units_total': len(units), 'units_archived': sum(bool(u.is_archived) for u in units),
            'cycles_total': len(cycles), 'cycles_active': sum(c.status == 'active' for c in cycles),
            'species_ids': sorted({c.species_id for c in cycles}),
            'recorded_feed_kg': round(float(feed_total or 0), 3),
            'recorded_expenses_vnd': int(cost_total or 0),
            'data_source': 'user_entered_records',
            'caution': 'Tổng hợp từ nhật ký đã ghi; số liệu thiếu không được tự ước đoán.'}
