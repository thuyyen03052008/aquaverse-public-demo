"""Private digital farm maps. Additive, ownership-scoped data; no changes to journal tables.

Maps contain user-authored *schematic* geometry, not surveyed coordinates.
Images are re-encoded without EXIF and stored in SQLite so DB backups include them.
"""
from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
from hashlib import sha256
from math import isfinite

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import Float, ForeignKey, Integer, LargeBinary, String, DateTime, select
from sqlalchemy.orm import Mapped, Session, mapped_column

from .auth import current_user, require_farm_owner
from .auth_models import User
from .db import Base, get_db
from .models import Farm, FarmingUnit

router = APIRouter(tags=['AquaFarm Map'])
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 20_000_000
WORLD_MAX = 20_000.0


class FarmMapPreferences(Base):
    __tablename__ = 'farm_map_preferences'
    farm_id: Mapped[int] = mapped_column(ForeignKey('farms.id', ondelete='RESTRICT'), primary_key=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    location_source: Mapped[str | None] = mapped_column(String(20), nullable=True)
    background_opacity: Mapped[float] = mapped_column(Float, nullable=False, default=0.45)
    background_scale: Mapped[float] = mapped_column(Float, nullable=False, default=1)
    background_rotation: Mapped[float] = mapped_column(Float, nullable=False, default=0)


class FarmUnitGeometry(Base):
    __tablename__ = 'farm_unit_geometry'
    unit_id: Mapped[int] = mapped_column(ForeignKey('farming_units.id', ondelete='RESTRICT'), primary_key=True)
    x: Mapped[float] = mapped_column(Float, nullable=False)
    y: Mapped[float] = mapped_column(Float, nullable=False)
    width: Mapped[float] = mapped_column(Float, nullable=False, default=150)
    height: Mapped[float] = mapped_column(Float, nullable=False, default=104)
    shape: Mapped[str] = mapped_column(String(12), nullable=False, default='rectangle')


class FarmReferenceImage(Base):
    __tablename__ = 'farm_reference_images'
    farm_id: Mapped[int] = mapped_column(ForeignKey('farms.id', ondelete='RESTRICT'), primary_key=True)
    jpeg_data: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    sha256_hex: Mapped[str] = mapped_column(String(64), nullable=False)
    width: Mapped[int] = mapped_column(Integer, nullable=False)
    height: Mapped[int] = mapped_column(Integer, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class LocationInput(BaseModel):
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)
    accuracy_m: float | None = Field(default=None, ge=0, le=100_000, allow_inf_nan=False)
    source: str = Field(pattern='^(manual|map_pin|device_gps|photo_exif)$')


class BackgroundOptions(BaseModel):
    opacity: float = Field(ge=0, le=1, allow_inf_nan=False)
    scale: float = Field(ge=0.25, le=4, allow_inf_nan=False)
    rotation: float = Field(ge=-180, le=180, allow_inf_nan=False)


class GeometryInput(BaseModel):
    x: float = Field(ge=0, le=WORLD_MAX, allow_inf_nan=False)
    y: float = Field(ge=0, le=WORLD_MAX, allow_inf_nan=False)
    width: float = Field(ge=55, le=600, allow_inf_nan=False)
    height: float = Field(ge=55, le=600, allow_inf_nan=False)
    shape: str = Field(pattern='^(rectangle|circle)$')


class ArrangeInput(BaseModel):
    columns: int = Field(ge=1, le=25)


class GenerateInput(BaseModel):
    rows: int = Field(ge=1, le=25)
    columns: int = Field(ge=1, le=25)
    prefix: str = Field(min_length=1, max_length=12, pattern=r'^[A-Za-z0-9_-]+$')
    unit_type: str = Field(pattern='^(tank|pond|cage)$')
    culture_system_id: str = Field(default='record_only_generic', pattern='^(mudfree_tank|record_only_generic)$')
    # Only creates new units. Existing units and production history remain intact.


def _owned_farm(db: Session, farm_id: int, user_id: int) -> Farm:
    require_farm_owner(db, farm_id, user_id)
    farm = db.get(Farm, farm_id)
    if farm is None:
        raise HTTPException(status_code=404, detail='Không tìm thấy trang trại')
    return farm


def _prefs(db: Session, farm_id: int) -> FarmMapPreferences:
    row = db.get(FarmMapPreferences, farm_id)
    if row is None:
        row = FarmMapPreferences(farm_id=farm_id)
        db.add(row)
    return row


def _serialize_map(db: Session, farm_id: int) -> dict:
    settings = db.get(FarmMapPreferences, farm_id)
    image = db.get(FarmReferenceImage, farm_id)
    ids = list(db.scalars(select(FarmingUnit.id).where(FarmingUnit.farm_id == farm_id)).all())
    geometry = list(db.scalars(select(FarmUnitGeometry).where(FarmUnitGeometry.unit_id.in_(ids))).all()) if ids else []
    return {
        'location': None if settings is None or settings.latitude is None else {
            'latitude': settings.latitude, 'longitude': settings.longitude,
            'accuracy_m': settings.accuracy_m, 'source': settings.location_source,
        },
        'image': None if image is None else {
            'width': image.width, 'height': image.height, 'sha256': image.sha256_hex,
            'url': f'/api/farms/{farm_id}/map/image',
        },
        'background': {
            'opacity': settings.background_opacity if settings else 0.45,
            'scale': settings.background_scale if settings else 1,
            'rotation': settings.background_rotation if settings else 0,
        },
        'units': [{'unit_id': g.unit_id, 'x': g.x, 'y': g.y, 'width': g.width,
                   'height': g.height, 'shape': g.shape} for g in geometry],
    }


@router.get('/api/farms/{farm_id}/map')
def get_farm_map(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    return _serialize_map(db, farm_id)


@router.get('/api/farms/{farm_id}/cycle-overview')
def farm_cycle_overview(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Load latest species/cycle once, avoiding N HTTP requests for 100+ cages."""
    from .models import ProductionCycle
    _owned_farm(db, farm_id, user.id)
    cycles = db.scalars(select(ProductionCycle).join(FarmingUnit, ProductionCycle.unit_id == FarmingUnit.id)
                        .where(FarmingUnit.farm_id == farm_id)
                        .order_by(ProductionCycle.unit_id, ProductionCycle.id.desc())).all()
    seen = set()
    result = []
    for cycle in cycles:
        if cycle.unit_id not in seen:
            result.append({'unit_id': cycle.unit_id, 'cycle_id': cycle.id,
                           'species_id': cycle.species_id, 'status': cycle.status})
            seen.add(cycle.unit_id)
    return result


@router.put('/api/farms/{farm_id}/map/location')
def set_farm_location(farm_id: int, payload: LocationInput, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    row = _prefs(db, farm_id)
    row.latitude = payload.latitude
    row.longitude = payload.longitude
    row.accuracy_m = payload.accuracy_m
    row.location_source = payload.source
    db.commit()
    return _serialize_map(db, farm_id)


@router.put('/api/farms/{farm_id}/map/background')
def set_background_options(farm_id: int, payload: BackgroundOptions, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    row = _prefs(db, farm_id)
    row.background_opacity = payload.opacity
    row.background_scale = payload.scale
    row.background_rotation = payload.rotation
    db.commit()
    return _serialize_map(db, farm_id)


@router.put('/api/farms/{farm_id}/map/units/{unit_id}')
def save_unit_geometry(farm_id: int, unit_id: int, payload: GeometryInput, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    unit = db.get(FarmingUnit, unit_id)
    if unit is None or unit.farm_id != farm_id:
        raise HTTPException(status_code=404, detail='Không tìm thấy khu nuôi')
    if payload.x + payload.width > WORLD_MAX or payload.y + payload.height > WORLD_MAX:
        raise HTTPException(status_code=422, detail='Vượt quá giới hạn sơ đồ')
    row = db.get(FarmUnitGeometry, unit_id)
    if row is None:
        row = FarmUnitGeometry(unit_id=unit_id)
        db.add(row)
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    db.commit()
    return {'unit_id': unit_id, **payload.model_dump()}


class UnitInfoPatch(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    unit_type: str = Field(pattern='^(tank|pond|cage)$')
    culture_system_id: str = Field(pattern='^(mudfree_tank|record_only_generic)$')


@router.patch('/api/farms/{farm_id}/map/units/{unit_id}')
def edit_unit_info(farm_id: int, unit_id: int, payload: UnitInfoPatch,
                   user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Rename a unit safely; changing its farming system is blocked after stocking."""
    from .models import ProductionCycle
    _owned_farm(db, farm_id, user.id)
    unit = db.get(FarmingUnit, unit_id)
    if unit is None or unit.farm_id != farm_id:
        raise HTTPException(status_code=404, detail='Khu nuôi không tồn tại')
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=422, detail='Tên khu nuôi không được để trống')
    if payload.unit_type != 'tank' and payload.culture_system_id == 'mudfree_tank':
        raise HTTPException(status_code=422, detail='Chỉ bể mới dùng hệ thống lươn không bùn')
    duplicate = db.scalars(select(FarmingUnit).where(FarmingUnit.farm_id == farm_id,
                             FarmingUnit.id != unit_id)).all()
    if any(row.name.casefold() == name.casefold() for row in duplicate):
        raise HTTPException(status_code=409, detail='Tên khu nuôi đã được sử dụng trong trang trại')
    cycle_exists = db.scalar(select(ProductionCycle.id).where(ProductionCycle.unit_id == unit_id).limit(1)) is not None
    if cycle_exists and (unit.unit_type != payload.unit_type or unit.culture_system_id != payload.culture_system_id):
        raise HTTPException(status_code=409, detail='Khu nuôi đã có vụ; chỉ được đổi tên, không đổi hệ thống nuôi')
    unit.name = name
    unit.unit_type = payload.unit_type
    unit.culture_system_id = payload.culture_system_id
    db.commit()
    return {'id':unit.id,'name':unit.name,'unit_type':unit.unit_type,
            'culture_system_id':unit.culture_system_id,'is_archived':unit.is_archived}


@router.delete('/api/farms/{farm_id}/map/units/{unit_id}', status_code=status.HTTP_204_NO_CONTENT)
def remove_empty_map_unit(farm_id: int, unit_id: int,
                          user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Delete an unstocked unit, cleaning additive map geometry first."""
    from .models import ProductionCycle
    from .experience_routes import FarmScenePosition
    _owned_farm(db, farm_id, user.id)
    unit = db.get(FarmingUnit, unit_id)
    if unit is None or unit.farm_id != farm_id:
        raise HTTPException(status_code=404, detail='Khu nuôi không tồn tại')
    if db.scalar(select(ProductionCycle.id).where(ProductionCycle.unit_id == unit_id).limit(1)) is not None:
        raise HTTPException(status_code=409, detail='Khu nuôi đã có vụ nuôi: hãy lưu trữ thay vì xóa')
    geometry = db.get(FarmUnitGeometry, unit_id)
    if geometry is not None:
        db.delete(geometry)
    scene_pos = db.get(FarmScenePosition, unit_id)
    if scene_pos is not None:
        db.delete(scene_pos)
    db.flush()
    db.delete(unit)
    db.commit()
    return Response(status_code=204)


@router.post('/api/farms/{farm_id}/map/arrange')
def arrange_existing(farm_id: int, payload: ArrangeInput, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    units = list(db.scalars(select(FarmingUnit).where(FarmingUnit.farm_id == farm_id).order_by(FarmingUnit.id)).all())
    for i, unit in enumerate(units):
        row = db.get(FarmUnitGeometry, unit.id)
        if row is None:
            row = FarmUnitGeometry(unit_id=unit.id)
            db.add(row)
        row.x = 48 + (i % payload.columns) * 188
        row.y = 70 + (i // payload.columns) * 142
        row.width = 155
        row.height = 110
        row.shape = 'circle' if unit.unit_type == 'pond' else 'rectangle'
    db.commit()
    return _serialize_map(db, farm_id)


@router.post('/api/farms/{farm_id}/map/generate', status_code=status.HTTP_201_CREATED)
def generate_units(farm_id: int, payload: GenerateInput, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    if payload.unit_type != 'tank' and payload.culture_system_id == 'mudfree_tank':
        raise HTTPException(status_code=422, detail='Chỉ bể mới sử dụng hệ thống lươn không bùn')
    count = payload.rows * payload.columns
    if count > 120:
        raise HTTPException(status_code=422, detail='Mỗi lần chỉ tạo tối đa 120 khu nuôi')
    existing_units = list(db.scalars(select(FarmingUnit).where(FarmingUnit.farm_id == farm_id)).all())
    if len(existing_units) + count > 1000:
        raise HTTPException(status_code=422, detail='Giới hạn thử nghiệm: 1000 khu nuôi/trại')
    existing_names = {u.name.casefold() for u in existing_units}
    # Strict duplicate rejection rather than silently appending ambiguous unit identities.
    names = [f'{payload.prefix}{i+1:03d}' for i in range(count)]
    if any(n.casefold() in existing_names for n in names):
        raise HTTPException(status_code=409, detail='Tên khu nuôi đã tồn tại; đổi tiền tố hoặc sắp xếp sơ đồ hiện có')
    # Automatically position new units after the existing rows, preserving all previous positions.
    highest_y = max((g.y + g.height for g in db.scalars(select(FarmUnitGeometry).join(FarmingUnit, FarmUnitGeometry.unit_id == FarmingUnit.id).where(FarmingUnit.farm_id == farm_id))), default=0.0)
    start_y = max(70.0, highest_y + 90.0)
    if start_y + payload.rows * 142 >= WORLD_MAX:
        raise HTTPException(status_code=422, detail='Sơ đồ vượt giới hạn bố cục')
    created_ids = []
    for i, name in enumerate(names):
        unit = FarmingUnit(farm_id=farm_id, name=name, unit_type=payload.unit_type,
                           culture_system_id=payload.culture_system_id,
                           water_environment='unknown')
        db.add(unit)
        db.flush()
        created_ids.append(unit.id)
        db.add(FarmUnitGeometry(unit_id=unit.id, x=48+(i % payload.columns)*188,
                                y=start_y+(i // payload.columns)*142, width=155, height=110,
                                shape='circle' if payload.unit_type == 'pond' else 'rectangle'))
    db.commit()
    return {'created': len(created_ids), 'unit_ids': created_ids}


def _exif_coordinate(value, ref: str) -> float:
    def _rational(v):
        if isinstance(v, (tuple, list)) and len(v) == 2:
            return float(v[0]) / float(v[1])
        return float(v)
    d, m, s = [_rational(x) for x in value]
    result = d + m / 60.0 + s / 3600.0
    direction = ref.decode('ascii', errors='ignore') if isinstance(ref, bytes) else str(ref)
    return -result if direction.upper() in ('S', 'W') else result


def _read_photo_gps(image) -> dict | None:
    try:
        from PIL.ExifTags import IFD
        exif = image.getexif()
        tags = exif.get_ifd(IFD.GPSInfo) if exif else None
        if not tags or not all(key in tags for key in (1,2,3,4)):
            return None
        lat = _exif_coordinate(tags[2], tags[1])
        lon = _exif_coordinate(tags[4], tags[3])
        if not (isfinite(lat) and isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
            return None
        return {'latitude': round(lat, 8), 'longitude': round(lon, 8), 'source':'photo_exif'}
    except (TypeError, ValueError, KeyError, IndexError, ZeroDivisionError, AttributeError):
        return None


@router.post('/api/farms/{farm_id}/map/image', status_code=status.HTTP_201_CREATED)
async def upload_farm_image(farm_id: int, image: UploadFile = File(...), user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    if image.content_type not in {'image/jpeg', 'image/png', 'image/webp'}:
        raise HTTPException(status_code=415, detail='Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP')
    binary = await image.read(MAX_UPLOAD_BYTES + 1)
    if len(binary) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail='Ảnh vượt giới hạn 8 MB')
    try:
        from PIL import Image, UnidentifiedImageError
        with Image.open(BytesIO(binary)) as source:
            if source.format not in {'JPEG','PNG','WEBP'}:
                raise HTTPException(status_code=415, detail='Định dạng ảnh không khớp nội dung')
            width, height = source.size
            if width < 100 or height < 100 or width * height > MAX_PIXELS:
                raise HTTPException(status_code=422, detail='Kích thước ảnh không hợp lệ hoặc vượt 20 megapixel')
            suggested_gps = _read_photo_gps(source)
            source.load()
            dest = BytesIO()
            source.convert('RGB').save(dest, 'JPEG', quality=83, optimize=True)
            safe_image = dest.getvalue()
    except HTTPException:
        raise
    except (OSError, ValueError, UnidentifiedImageError) as error:
        raise HTTPException(status_code=422, detail='Không đọc được ảnh hợp lệ') from error
    row = db.get(FarmReferenceImage, farm_id)
    if row is None:
        row = FarmReferenceImage(farm_id=farm_id)
        db.add(row)
    row.jpeg_data = safe_image
    row.sha256_hex = sha256(safe_image).hexdigest()
    row.width, row.height = width, height
    row.uploaded_at = datetime.now(timezone.utc)
    db.commit()
    return {'image':_serialize_map(db, farm_id)['image'], 'gps_suggestion':suggested_gps,
            'privacy_notice':'EXIF và GPS gốc đã được loại bỏ khỏi ảnh lưu trữ; tọa độ gợi ý chưa tự động lưu.'}


@router.get('/api/farms/{farm_id}/map/image')
def read_farm_image(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    row = db.get(FarmReferenceImage, farm_id)
    if row is None:
        raise HTTPException(status_code=404, detail='Chưa có ảnh trang trại')
    return Response(row.jpeg_data, media_type='image/jpeg', headers={'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'})


@router.delete('/api/farms/{farm_id}/map/image', status_code=status.HTTP_204_NO_CONTENT)
def delete_farm_image(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    _owned_farm(db, farm_id, user.id)
    row = db.get(FarmReferenceImage, farm_id)
    if row is not None:
        db.delete(row)
        db.commit()
    return Response(status_code=204)
