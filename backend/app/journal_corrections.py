"""Audited journal corrections, never silent deletion of observed farm data."""
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, select
from sqlalchemy.orm import Mapped, Session, mapped_column
from .db import Base, get_db
from .models import ProductionCycle, FeedingRecord, WaterQualityRecord, GrowthSample, ExpenseRecord, CareActivity
from .schemas import FeedingCreate, WaterQualityCreate, GrowthSampleCreate, ExpenseCreate, CareActivityCreate

router = APIRouter(prefix='/api/cycles/{cycle_id}/journal', tags=['AquaFarm Corrections'])


class JournalCorrection(Base):
    __tablename__ = 'journal_corrections'
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cycle_id: Mapped[int] = mapped_column(ForeignKey('production_cycles.id', ondelete='RESTRICT'), nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(20), nullable=False)
    record_id: Mapped[int] = mapped_column(Integer, nullable=False)
    reason: Mapped[str] = mapped_column(String(250), nullable=False)
    before_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    after_json: Mapped[dict] = mapped_column(JSON, nullable=False)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc).replace(tzinfo=None), nullable=False)


class CorrectionIn(BaseModel):
    reason: str = Field(min_length=5, max_length=250)
    data: dict


CATEGORIES = {
    'feeding': (FeedingRecord, FeedingCreate),
    'water': (WaterQualityRecord, WaterQualityCreate),
    'growth': (GrowthSample, GrowthSampleCreate),
    'expense': (ExpenseRecord, ExpenseCreate),
    'care': (CareActivity, CareActivityCreate),
}


@router.put('/{category}/{record_id}')
def correct_entry(cycle_id: int, category: str, record_id: int, payload: CorrectionIn, db: Session = Depends(get_db)):
    cycle = db.get(ProductionCycle, cycle_id)
    if cycle is None:
        raise HTTPException(status_code=404, detail='Vụ nuôi không tồn tại')
    if cycle.status != 'active':
        raise HTTPException(status_code=409, detail='Vụ nuôi đã kết thúc; không được sửa nhật ký')
    if category not in CATEGORIES:
        raise HTTPException(status_code=404, detail='Không hỗ trợ loại nhật ký')
    model, schema = CATEGORIES[category]
    record = db.get(model, record_id)
    if record is None or record.cycle_id != cycle_id:
        raise HTTPException(status_code=404, detail='Bản ghi không thuộc vụ nuôi')
    try:
        changes = schema.model_validate(payload.data).model_dump(mode='json')
    except ValidationError as error:
        raise HTTPException(status_code=422, detail=error.errors(include_context=False))
    before = {key: jsonable_encoder(getattr(record,key)) for key in changes}
    if before == changes:
        raise HTTPException(status_code=409, detail='Không có thay đổi để lưu')
    for key, value in schema.model_validate(payload.data).model_dump().items():
        setattr(record, key, value)
    db.add(JournalCorrection(cycle_id=cycle_id, category=category, record_id=record_id,
                             reason=payload.reason.strip(), before_json=before, after_json=changes))
    db.commit()
    db.refresh(record)
    return {'id': record.id, 'cycle_id': record.cycle_id, 'correction_saved': True, **changes}


@router.get('/{category}/{record_id}/corrections')
def correction_history(cycle_id: int, category: str, record_id: int, db: Session = Depends(get_db)):
    if category not in CATEGORIES:
        raise HTTPException(status_code=404, detail='Không hỗ trợ loại nhật ký')
    model, _ = CATEGORIES[category]
    if db.get(ProductionCycle, cycle_id) is None:
        raise HTTPException(status_code=404, detail='Vụ nuôi không tồn tại')
    record = db.get(model, record_id)
    if record is None or record.cycle_id != cycle_id:
        raise HTTPException(status_code=404, detail='Không tìm thấy bản ghi')
    rows = db.scalars(select(JournalCorrection).where(
        JournalCorrection.cycle_id == cycle_id, JournalCorrection.category == category,
        JournalCorrection.record_id == record_id).order_by(JournalCorrection.id)).all()
    return [{'id': row.id, 'reason': row.reason, 'before':row.before_json, 'after':row.after_json, 'changed_at':row.changed_at.isoformat()} for row in rows]
