"""AQUAVERSE redesigned experience: owned 2D layout, honest simulations and aquatic stock passport."""
from __future__ import annotations

from datetime import date, datetime, timezone
from io import BytesIO
from pathlib import Path
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import Float, ForeignKey, Integer, String, Date, DateTime, JSON, Text, Boolean, UniqueConstraint, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .db import Base, get_db
from .auth import current_user, require_farm_owner, owned_farm_for_tank
from .auth_models import User
from .models import (Farm, FarmingUnit, ProductionCycle, Species, FeedingRecord,
                     WaterQualityRecord, GrowthSample, ExpenseRecord, CareActivity)
from .decision_engine import ScenarioAssumptions, compute_scenario
from .connect_models import HarvestBatch

router = APIRouter(tags=['AQUAVERSE Experience'])

class FarmScenePosition(Base):
    """Additive table: does not alter existing farms/units/production records."""
    __tablename__ = 'farm_scene_positions'
    unit_id: Mapped[int] = mapped_column(ForeignKey('farming_units.id', ondelete='RESTRICT'), primary_key=True)
    x_percent: Mapped[float] = mapped_column(Float, nullable=False)
    y_percent: Mapped[float] = mapped_column(Float, nullable=False)

class CycleFeedingSchedule(Base):
    """Farmer-specified planned feeding times; never represent completed feedings."""
    __tablename__ = 'cycle_feeding_schedules'
    __table_args__ = (UniqueConstraint('cycle_id', 'feeding_time', name='uq_feed_schedule_cycle_time'),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cycle_id: Mapped[int] = mapped_column(ForeignKey('production_cycles.id', ondelete='RESTRICT'), nullable=False, index=True)
    feeding_time: Mapped[str] = mapped_column(String(5), nullable=False)
    feed_name: Mapped[str] = mapped_column(String(120), nullable=False)
    planned_amount_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

class FeedingScheduleCreate(BaseModel):
    feeding_time: str = Field(pattern=r'^([01][0-9]|2[0-3]):[0-5][0-9]$')
    feed_name: str = Field(min_length=1, max_length=120)
    planned_amount_kg: float | None = Field(default=None, gt=0, le=1_000_000, allow_inf_nan=False)

@router.get('/api/cycles/{cycle_id}/feeding-schedules')
def list_feeding_schedule(cycle_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_cycle(db, cycle_id, user.id)
    rows = db.scalars(select(CycleFeedingSchedule).where(CycleFeedingSchedule.cycle_id == cycle_id).order_by(CycleFeedingSchedule.feeding_time)).all()
    return [{'id': row.id, 'cycle_id': row.cycle_id, 'feeding_time': row.feeding_time, 'feed_name': row.feed_name, 'planned_amount_kg': row.planned_amount_kg, 'is_active': row.is_active} for row in rows]

@router.post('/api/cycles/{cycle_id}/feeding-schedules', status_code=status.HTTP_201_CREATED)
def create_feeding_schedule(cycle_id: int, payload: FeedingScheduleCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    cycle, _unit, _farm, _species = _owned_cycle(db, cycle_id, user.id)
    if cycle.status != 'active':
        raise HTTPException(status_code=409, detail='Chỉ có thể lên lịch cho vụ đang nuôi')
    row = CycleFeedingSchedule(cycle_id=cycle_id, **payload.model_dump())
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail='Giờ này đã có ca ăn. Hãy xóa ca cũ trước khi thêm lại.')
    db.refresh(row)
    return {'id': row.id, 'cycle_id': row.cycle_id, 'feeding_time': row.feeding_time, 'feed_name': row.feed_name, 'planned_amount_kg': row.planned_amount_kg, 'is_active': row.is_active}

@router.delete('/api/cycles/{cycle_id}/feeding-schedules/{schedule_id}', status_code=204)
def delete_feeding_schedule(cycle_id: int, schedule_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_cycle(db, cycle_id, user.id)
    row = db.get(CycleFeedingSchedule, schedule_id)
    if row is None or row.cycle_id != cycle_id:
        raise HTTPException(status_code=404, detail='Ca ăn không tồn tại trong vụ nuôi này')
    db.delete(row)
    db.commit()
    return Response(status_code=204)

class StockHarvestRecord(Base):
    """Simple self-declared harvest event for all species, separate from published batches."""
    __tablename__ = 'stock_harvest_records'
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    cycle_id: Mapped[int] = mapped_column(ForeignKey('production_cycles.id', ondelete='RESTRICT'), nullable=False, index=True)
    recorded_on: Mapped[date] = mapped_column(Date, nullable=False)
    quantity_kg: Mapped[float] = mapped_column(Float, nullable=False)
    notes: Mapped[str] = mapped_column(String(500), default='', nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class HarvestCreate(BaseModel):
    recorded_on: date
    quantity_kg: float = Field(gt=0, le=100000000, allow_inf_nan=False)
    notes: str = Field(default='', max_length=500)

class MentorConversation(Base):
    __tablename__ = 'mentor_conversations'
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='RESTRICT'), nullable=False, index=True)
    cycle_id: Mapped[int | None] = mapped_column(ForeignKey('production_cycles.id', ondelete='RESTRICT'), nullable=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class MentorSavedMessage(Base):
    __tablename__ = 'mentor_saved_messages'
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey('mentor_conversations.id', ondelete='RESTRICT'), nullable=False, index=True)
    role: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    reply_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class MentorConversationIn(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    cycle_id: int | None = Field(default=None, gt=0)

class MentorSavedMessageIn(BaseModel):
    role: str = Field(pattern='^(user|assistant)$')
    content: str = Field(min_length=1, max_length=12000)
    reply: dict | None = None

@router.get('/api/mentor/conversations')
def list_mentor_conversations(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(MentorConversation).where(MentorConversation.user_id==user.id).order_by(MentorConversation.id.desc())).all()
    return [{'id':row.id,'title':row.title,'cycle_id':row.cycle_id,'created_at':row.created_at.isoformat()} for row in rows]

@router.post('/api/mentor/conversations', status_code=status.HTTP_201_CREATED)
def create_mentor_conversation(payload: MentorConversationIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if payload.cycle_id is not None:
        _owned_cycle(db, payload.cycle_id, user.id)
    row=MentorConversation(user_id=user.id,cycle_id=payload.cycle_id,title=payload.title)
    db.add(row);db.commit();db.refresh(row)
    return {'id':row.id,'title':row.title,'cycle_id':row.cycle_id,'created_at':row.created_at.isoformat()}

def _owned_conversation(db: Session, conversation_id: int, user_id: int):
    row=db.get(MentorConversation,conversation_id)
    if row is None or row.user_id!=user_id:
        raise HTTPException(status_code=404,detail='Conversation not found')
    return row

@router.get('/api/mentor/conversations/{conversation_id}/messages')
def list_mentor_messages(conversation_id: int,user: User=Depends(current_user),db: Session=Depends(get_db)):
    _owned_conversation(db,conversation_id,user.id)
    rows=db.scalars(select(MentorSavedMessage).where(MentorSavedMessage.conversation_id==conversation_id).order_by(MentorSavedMessage.id)).all()
    return [{'id':r.id,'role':r.role,'content':r.content,'reply':r.reply_json} for r in rows]

@router.delete('/api/mentor/conversations/{conversation_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_mentor_conversation(conversation_id: int,user: User=Depends(current_user),db: Session=Depends(get_db)):
    row=_owned_conversation(db,conversation_id,user.id)
    for message in db.scalars(select(MentorSavedMessage).where(MentorSavedMessage.conversation_id==conversation_id)).all():
        db.delete(message)
    db.delete(row)
    db.commit()
    return Response(status_code=204)

@router.post('/api/mentor/conversations/{conversation_id}/messages',status_code=status.HTTP_201_CREATED)
def save_mentor_message(conversation_id: int,payload: MentorSavedMessageIn,user: User=Depends(current_user),db: Session=Depends(get_db)):
    _owned_conversation(db,conversation_id,user.id)
    if payload.reply is not None and len(str(payload.reply))>60000:
        raise HTTPException(status_code=413,detail='Reply is too large')
    row=MentorSavedMessage(conversation_id=conversation_id,role=payload.role,content=payload.content,reply_json=payload.reply)
    db.add(row);db.commit();db.refresh(row)
    return {'id':row.id,'role':row.role,'content':row.content}

class ScenePositionIn(BaseModel):
    x_percent: float = Field(ge=12, le=88, allow_inf_nan=False)
    y_percent: float = Field(ge=16, le=82, allow_inf_nan=False)

class ScenePositionRead(ScenePositionIn):
    unit_id: int

@router.get('/api/farms/{farm_id}/scene-layout', response_model=list[ScenePositionRead])
def farm_scene_layout(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_farm_owner(db, farm_id, user.id)
    if db.get(Farm, farm_id) is None:
        raise HTTPException(status_code=404, detail='Resource not found')
    ids = db.scalars(select(FarmingUnit.id).where(FarmingUnit.farm_id == farm_id)).all()
    if not ids:
        return []
    return db.scalars(select(FarmScenePosition).where(FarmScenePosition.unit_id.in_(ids))).all()

@router.post('/api/units/{unit_id}/scene-position', response_model=ScenePositionRead)
def set_scene_position(unit_id: int, payload: ScenePositionIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, unit_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail='Resource not found')
    require_farm_owner(db, farm_id, user.id)
    row = db.get(FarmScenePosition, unit_id)
    if row is None:
        row = FarmScenePosition(unit_id=unit_id, **payload.model_dump())
        db.add(row)
    else:
        row.x_percent = payload.x_percent
        row.y_percent = payload.y_percent
    db.commit()
    db.refresh(row)
    return row

class SimPreviewIn(BaseModel):
    species_id: str = Field(min_length=2, max_length=80)
    stocked_count: int = Field(gt=0, le=100000000)
    assumptions: ScenarioAssumptions

@router.post('/api/simulation/preview')
def public_assumption_scenario(payload: SimPreviewIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    species = db.get(Species, payload.species_id)
    if species is None or species.status not in ('pilot', 'record_only'):
        raise HTTPException(status_code=422, detail='Loài chưa hỗ trợ lưu hồ sơ; không thể chạy mô phỏng')
    result = compute_scenario(payload.stocked_count, payload.assumptions)
    return {
        'species_id': payload.species_id,
        'species_name': species.common_name_vi,
        'status': 'assumptions_only',
        'result': result.model_dump(),
        'notice': 'Mô phỏng toán học theo giả định do người dùng nhập, KHÔNG phải dự báo tăng trưởng hay tỉ lệ sống đã hiệu chuẩn theo loài.',
    }

def _owned_cycle(db: Session, cycle_id: int, user_id: int):
    cycle = db.get(ProductionCycle, cycle_id)
    if cycle is None:
        raise HTTPException(status_code=404, detail='Resource not found')
    unit = db.get(FarmingUnit, cycle.unit_id)
    if unit is None:
        raise HTTPException(status_code=404, detail='Resource not found')
    require_farm_owner(db, unit.farm_id, user_id)
    farm = db.get(Farm, unit.farm_id)
    species = db.get(Species, cycle.species_id)
    return cycle, unit, farm, species

@router.post('/api/cycles/{cycle_id}/passport-harvest', status_code=status.HTTP_201_CREATED)
def record_passport_harvest(cycle_id: int, payload: HarvestCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    cycle, unit, farm, species = _owned_cycle(db, cycle_id, user.id)
    if cycle.status == 'archived':
        raise HTTPException(status_code=409, detail='Vụ nuôi đã lưu trữ; không thể thêm thu hoạch')
    if payload.recorded_on < cycle.start_date or payload.recorded_on > date.today():
        raise HTTPException(status_code=422, detail='Ngày thu hoạch phải từ ngày thả giống đến hôm nay')
    row = StockHarvestRecord(cycle_id=cycle_id, **payload.model_dump())
    db.add(row)
    db.commit()
    db.refresh(row)
    return {'id': row.id, 'cycle_id': row.cycle_id, 'recorded_on': str(row.recorded_on),
            'quantity_kg': row.quantity_kg, 'notes': row.notes, 'source_kind': 'farmer_entered_unverified'}

def build_passport(db: Session, cycle_id: int, user_id: int) -> dict:
    cycle, unit, farm, species = _owned_cycle(db, cycle_id, user_id)
    timeline = [{'date': str(cycle.start_date), 'kind': 'stocking', 'title': 'Thả giống',
                 'description': f'{cycle.stocked_count:,} con; khối lượng đầu: {cycle.stocked_avg_weight_g or "chưa ghi"} g/con'}]
    feed_total = 0.0
    expense_total = 0
    last_water = None
    last_growth = None
    defs = [
        (FeedingRecord, 'feeding', 'Cho ăn'),
        (WaterQualityRecord, 'water', 'Kiểm tra nước'),
        (GrowthSample, 'growth', 'Cân mẫu'),
        (ExpenseRecord, 'expense', 'Chi phí'),
        (CareActivity, 'care', 'Chăm sóc'),
    ]
    for model, kind, title in defs:
        rows = db.scalars(select(model).where(model.cycle_id == cycle_id).order_by(model.recorded_on, model.id)).all()
        for r in rows:
            if kind == 'feeding':
                feed_total += r.amount_kg
                info = f'{r.feed_name}: {r.amount_kg:g} kg'
            elif kind == 'water':
                last_water = r
                info = ', '.join([f'pH {r.ph:g}' if r.ph is not None else '',
                                  f'{r.temperature_c:g}°C' if r.temperature_c is not None else '',
                                  f'DO {r.dissolved_oxygen_mg_l:g} mg/L' if r.dissolved_oxygen_mg_l is not None else '']).strip(', ') or 'Có ghi nhận phép đo'
            elif kind == 'growth':
                last_growth = r
                info = f'{r.avg_weight_g:g} g/con (mẫu {r.sample_count} con)'
            elif kind == 'expense':
                expense_total += r.amount_vnd
                info = f'{r.category}: {r.amount_vnd:,} VND'
            else:
                info = r.notes or r.activity_type
            timeline.append({'date': str(r.recorded_on), 'kind': kind, 'title': title, 'description': info[:350]})
    # Include old Connect batches and new simplified self-declared harvests without publishing private records.
    for row in db.scalars(select(HarvestBatch).where(HarvestBatch.cycle_id == cycle_id).order_by(HarvestBatch.harvest_date, HarvestBatch.id)).all():
        timeline.append({'date': str(row.harvest_date), 'kind': 'harvest', 'title': 'Lô thu hoạch',
                         'description': f'{row.quantity_kg:g} kg · {row.batch_code} (người dùng khai báo)'})
    for row in db.scalars(select(StockHarvestRecord).where(StockHarvestRecord.cycle_id == cycle_id).order_by(StockHarvestRecord.recorded_on, StockHarvestRecord.id)).all():
        timeline.append({'date': str(row.recorded_on), 'kind': 'harvest', 'title': 'Ghi nhận thu hoạch',
                         'description': f'{row.quantity_kg:g} kg · {row.notes}'[:350]})
    timeline.sort(key=lambda a: (a['date'], 0 if a['kind'] == 'stocking' else 1))
    return {
        'record_id': f'AQV-CYCLE-{cycle.id:06d}',
        'farm': {'id': farm.id, 'name': farm.name, 'region': farm.region},
        'unit': {'id': unit.id, 'name': unit.name, 'type': unit.unit_type},
        'species': {'id': species.id, 'name': species.common_name_vi, 'scientific_name': species.scientific_name},
        'cycle': {'id': cycle.id, 'start_date': str(cycle.start_date), 'status': cycle.status,
                  'stocked_count': cycle.stocked_count, 'initial_weight_g': cycle.stocked_avg_weight_g},
        'totals': {'recorded_feed_kg': round(feed_total, 3), 'recorded_expenses_vnd': expense_total,
                   'latest_avg_weight_g': last_growth.avg_weight_g if last_growth else None,
                   'latest_ph': last_water.ph if last_water else None},
        'timeline': timeline,
        'disclaimer': 'Hồ sơ do người nuôi khai báo. Không phải giấy chứng nhận, kiểm định hay hộ chiếu pháp lý cho từng cá thể.',
    }

@router.get('/api/cycles/{cycle_id}/passport')
def cycle_passport(cycle_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return build_passport(db, cycle_id, user.id)

def _report_font() -> str:
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    candidates = [
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
        '/System/Library/Fonts/Supplemental/Arial Unicode.ttf',
        '/Library/Fonts/Arial Unicode.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
    ]
    for path in candidates:
        if Path(path).is_file():
            if 'AquaVN' not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont('AquaVN', path))
            return 'AquaVN'
    raise HTTPException(status_code=503, detail='Không tìm thấy font hệ thống hỗ trợ tiếng Việt để tạo PDF')

@router.get('/api/cycles/{cycle_id}/passport.pdf')
def export_passport_pdf(cycle_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether
    from xml.sax.saxutils import escape
    data = build_passport(db, cycle_id, user.id)
    font = _report_font()
    heading = ParagraphStyle('AQVHeading', fontName=font, fontSize=18, leading=24, textColor=colors.HexColor('#07685e'), alignment=TA_CENTER, spaceAfter=12)
    body = ParagraphStyle('AQVBody', fontName=font, fontSize=9, leading=15, spaceAfter=6)
    small = ParagraphStyle('AQVSmall', parent=body, fontSize=7, textColor=colors.HexColor('#537178'))
    th = ParagraphStyle('AQVTH', parent=body, fontSize=10, textColor=colors.HexColor('#00665d'))
    esc = lambda x: escape(str(x if x is not None else 'Chưa ghi'))
    flow = [Paragraph('AQUAVERSE', heading), Paragraph('HỒ SƠ VỤ NUÔI · BẢN TỰ KHAI', heading),
            Paragraph(f'Mã hồ sơ: {esc(data["record_id"])}', body),
            Paragraph(f'Trang trại: {esc(data["farm"]["name"])} · {esc(data["farm"]["region"])}', body),
            Paragraph(f'Khu nuôi: {esc(data["unit"]["name"])}', body),
            Paragraph(f'Loài: {esc(data["species"]["name"])} ({esc(data["species"]["scientific_name"] )})', body),
            Paragraph(f'Ngày thả: {esc(data["cycle"]["start_date"])} · Số lượng: {esc(data["cycle"]["stocked_count"])} con', body),
            Spacer(1, 6*mm), Paragraph('TỔNG HỢP DỮ LIỆU ĐÃ GHI', th),
            Paragraph(f'Thức ăn: {data["totals"]["recorded_feed_kg"]} kg · Chi phí: {data["totals"]["recorded_expenses_vnd"]:,} VND · Cân mẫu gần nhất: {esc(data["totals"]["latest_avg_weight_g"])} g/con', body),
            Spacer(1, 4*mm), Paragraph('NHẬT KÝ QUÁ TRÌNH NUÔI', th)]
    events = data['timeline']
    for event in events:
        flow.append(Paragraph(f'<b>{esc(event["date"])} · {esc(event["title"])}</b> — {esc(event["description"])}', body))
    flow.extend([Spacer(1, 7*mm), Paragraph(esc(data['disclaimer']), small),
                 Paragraph(f'Ngày xuất báo cáo: {date.today().isoformat()}', small)])
    out = BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, leftMargin=17*mm, rightMargin=17*mm, topMargin=18*mm, bottomMargin=18*mm,
                            title='AQUAVERSE - Ho so vu nuoi', author='AQUAVERSE')
    doc.build(flow)
    return Response(content=out.getvalue(), media_type='application/pdf',
                    headers={'Content-Disposition': f'attachment; filename="{data["record_id"]}.pdf"', 'Cache-Control': 'no-store'})
