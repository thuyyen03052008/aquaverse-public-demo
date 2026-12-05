"""AQUAVERSE Phase 5A: authenticated local-first API."""

from contextlib import asynccontextmanager
import os
from pathlib import Path
from time import monotonic
from collections import defaultdict, deque
from threading import Lock
from fastapi.responses import FileResponse, JSONResponse
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import get_db, init_database
from .auth import router as auth_router, current_user, authorize_resource, require_farm_owner, owned_farm_for_tank
from .auth_models import FarmOwnership, User
from .journal_routes import router as journal_router
from .decision_routes import router as decision_router
from .outcome_routes import router as outcome_router
from .mentor_routes import router as mentor_router
from .connect_routes import router as connect_router
from .insight_routes import router as insight_router
from .experience_routes import router as experience_router
from .farm_mapping_routes import router as farm_mapping_router
from .integration_routes import router as integration_router
from .models import CultureSystem, Farm, FarmingUnit, ProductionCycle, Species
from .schemas import (
    CultureSystemRead, CycleCreate, CycleRead, CycleTransition,
    FarmCreate, FarmRead, RecordUnitCreate, RecordUnitRead, SpeciesRead, TankCreate, TankRead,
)
from .species_registry import SpeciesCatalogEntry, SpeciesCatalogSource, get_species_catalog, list_species_catalog


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if os.getenv('AQUAVERSE_PUBLIC_DEMO') == '1':
        qa_mode = os.getenv('AQUAVERSE_BROWSER_QA') == '1'
        if os.getenv('AQUAVERSE_DEMO_AUTOLOGIN') == '1':
            raise RuntimeError('Cannot mix isolated local demo and public visitor demo')
        if qa_mode:
            # Allow HTTP cookies only for explicit disposable DB QA on loopback:8001.
            # Never permit this exception for a real user/farm database.
            from sqlalchemy.engine import make_url
            qa_dir = os.getenv('AQUAVERSE_BROWSER_QA_DB_DIR', '')
            db_url = os.getenv('AQUAVERSE_DATABASE_URL', '')
            parsed = make_url(db_url) if db_url else None
            if (not qa_dir or not parsed or parsed.drivername != 'sqlite' or not parsed.database or
                Path(parsed.database).resolve() not in {(Path(qa_dir).resolve() / name) for name in ('m2_browser_test.sqlite3', 'm3_browser_test.sqlite3')} or
                os.getenv('AQUAVERSE_PUBLIC_ORIGIN') != 'http://127.0.0.1:8001'):
                raise RuntimeError('QA requires the explicit disposable SQLite database and loopback:8001')
        elif os.getenv('AQUAVERSE_SECURE_COOKIES') != '1':
            raise RuntimeError('Public demo requires secure session cookies')
        if os.getenv('OPENAI_API_KEY'):
            raise RuntimeError('Public demo must not expose a billable AI key')
    init_database()
    yield


app = FastAPI(title="AQUAVERSE API", version="1.0.0-rc", lifespan=lifespan)

# CORS restricted to local development; owner-scoped cookie auth.
# Still NOT public-production-ready (rate limits, email validation, deployment security).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "aquaverse-api", "version": "1.0.0-rc"}


@app.get("/api/species", response_model=list[SpeciesRead])
def list_species(db: Session = Depends(get_db)):
    return db.scalars(select(Species).where(Species.status == "pilot").order_by(Species.common_name_vi)).all()


@app.get("/api/species/catalog", response_model=list[SpeciesCatalogEntry])
def read_species_catalog(group_id: str | None = None):
    """List descriptive species records without enabling their farm workflows."""
    allowed_groups = {"eel", "freshwater_fish", "shrimp_prawn"}
    if group_id is not None and group_id not in allowed_groups:
        raise HTTPException(status_code=422, detail="Unsupported species group")
    return list_species_catalog(group_id)


@app.get("/api/species/catalog/sources", response_model=dict[str, SpeciesCatalogSource])
def read_species_catalog_sources():
    """Resolve the source IDs returned with descriptive catalog entries."""
    return get_species_catalog().sources


@app.get("/api/culture-systems", response_model=list[CultureSystemRead])
def list_culture_systems(db: Session = Depends(get_db)):
    return db.scalars(select(CultureSystem).order_by(CultureSystem.name_vi)).all()


@app.get("/api/farms", response_model=list[FarmRead])
def list_farms(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Farm).join(FarmOwnership, Farm.id == FarmOwnership.farm_id).where(FarmOwnership.user_id == user.id).order_by(Farm.id)).all()


@app.post("/api/farms", response_model=FarmRead, status_code=status.HTTP_201_CREATED)
def create_farm(data: FarmCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm = Farm(**data.model_dump())
    db.add(farm)
    db.flush()
    db.add(FarmOwnership(farm_id=farm.id, user_id=user.id))
    db.commit()
    db.refresh(farm)
    return farm


@app.get("/api/farms/{farm_id}/tanks", response_model=list[TankRead])
def list_tanks(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_farm_owner(db, farm_id, user.id)
    if db.get(Farm, farm_id) is None:
        raise HTTPException(status_code=404, detail="Farm not found")
    return db.scalars(select(FarmingUnit).where(FarmingUnit.farm_id == farm_id).order_by(FarmingUnit.id)).all()


@app.post("/api/farms/{farm_id}/tanks", response_model=TankRead, status_code=status.HTTP_201_CREATED)
def create_tank(farm_id: int, data: TankCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_farm_owner(db, farm_id, user.id)
    if db.get(Farm, farm_id) is None:
        raise HTTPException(status_code=404, detail="Farm not found")
    if db.get(CultureSystem, data.culture_system_id) is None:
        raise HTTPException(status_code=422, detail="Unsupported culture system")
    # The only supported Phase 1 culture system is the mud-free tank.
    if data.culture_system_id != "mudfree_tank":
        raise HTTPException(status_code=422, detail="Culture system not yet validated for this MVP")
    tank = FarmingUnit(farm_id=farm_id, **data.model_dump())
    db.add(tank)
    db.commit()
    db.refresh(tank)
    return tank


@app.get("/api/farms/{farm_id}/units", response_model=list[RecordUnitRead])
def list_record_units(farm_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_farm_owner(db, farm_id, user.id)
    if db.get(Farm, farm_id) is None:
        raise HTTPException(status_code=404, detail="Farm not found")
    return db.scalars(select(FarmingUnit).where(FarmingUnit.farm_id == farm_id).order_by(FarmingUnit.id)).all()


@app.post("/api/farms/{farm_id}/units", response_model=RecordUnitRead, status_code=status.HTTP_201_CREATED)
def create_record_unit(farm_id: int, data: RecordUnitCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_farm_owner(db, farm_id, user.id)
    if db.get(Farm, farm_id) is None:
        raise HTTPException(status_code=404, detail="Farm not found")
    unit = FarmingUnit(farm_id=farm_id, **data.model_dump())
    db.add(unit)
    db.commit()
    db.refresh(unit)
    return unit


@app.get("/api/tanks/{tank_id}/cycles", response_model=list[CycleRead])
def list_cycles(tank_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, tank_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Tank not found")
    require_farm_owner(db, farm_id, user.id)
    unit = db.get(FarmingUnit, tank_id)
    if unit is None:
        raise HTTPException(status_code=404, detail="Tank not found")
    return db.scalars(select(ProductionCycle).where(ProductionCycle.unit_id == tank_id).order_by(ProductionCycle.id)).all()


def _ensure_unit_available_for_cycle(db: Session, unit_id: int) -> None:
    """Prevent overlapping active farming cycles in the same physical unit."""
    existing = db.scalar(select(ProductionCycle.id).where(
        ProductionCycle.unit_id == unit_id,
        ProductionCycle.status.in_(("active", "harvesting")),
    ).limit(1))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Khu nuôi đang có vụ hoạt động; hãy kết thúc vụ cũ trước khi tạo vụ mới")


@app.post("/api/tanks/{tank_id}/cycles", response_model=CycleRead, status_code=status.HTTP_201_CREATED)
def create_cycle(tank_id: int, data: CycleCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, tank_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Tank not found")
    require_farm_owner(db, farm_id, user.id)
    unit = db.get(FarmingUnit, tank_id)
    if unit is None:
        raise HTTPException(status_code=404, detail="Tank not found")
    if unit.is_archived:
        raise HTTPException(status_code=409, detail="Khu nuôi đã lưu trữ; không thể tạo vụ mới")
    species = db.get(Species, data.species_id)
    if species is None or species.status != "pilot":
        raise HTTPException(status_code=422, detail="Species is not supported in the current MVP")
    _ensure_unit_available_for_cycle(db, tank_id)
    cycle = ProductionCycle(unit_id=tank_id, **data.model_dump())
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return cycle


@app.get("/api/units/{unit_id}/cycles", response_model=list[CycleRead])
def list_record_cycles(unit_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, unit_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Farm unit not found")
    require_farm_owner(db, farm_id, user.id)
    return db.scalars(select(ProductionCycle).where(ProductionCycle.unit_id == unit_id).order_by(ProductionCycle.id)).all()


@app.post("/api/units/{unit_id}/cycles", response_model=CycleRead, status_code=status.HTTP_201_CREATED)
def create_record_cycle(unit_id: int, data: CycleCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, unit_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Farm unit not found")
    require_farm_owner(db, farm_id, user.id)
    unit = db.get(FarmingUnit, unit_id)
    if unit.is_archived:
        raise HTTPException(status_code=409, detail="Khu nuôi đã lưu trữ; không thể tạo vụ mới")
    species = db.get(Species, data.species_id)
    if species is None or species.status not in {"pilot", "record_only"}:
        raise HTTPException(status_code=422, detail="Species is not enabled for farm records")
    if species.status == "record_only" and unit.culture_system_id != "record_only_generic":
        raise HTTPException(status_code=422, detail="This species is available only for generic records; no culture system has been validated")
    _ensure_unit_available_for_cycle(db, unit_id)
    cycle = ProductionCycle(unit_id=unit_id, **data.model_dump())
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return cycle


def _owned_cycle(cycle_id: int, user: User, db: Session) -> ProductionCycle:
    cycle = db.get(ProductionCycle, cycle_id)
    if cycle is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy vụ nuôi")
    farm_id = owned_farm_for_tank(db, cycle.unit_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy vụ nuôi")
    require_farm_owner(db, farm_id, user.id)
    return cycle


@app.post("/api/cycles/{cycle_id}/complete", response_model=CycleRead)
def complete_cycle(cycle_id: int, data: CycleTransition, user: User = Depends(current_user), db: Session = Depends(get_db)):
    cycle = _owned_cycle(cycle_id, user, db)
    if cycle.version != data.expected_version:
        raise HTTPException(status_code=409, detail="Dữ liệu vụ nuôi vừa thay đổi; tải lại trước khi thử lại")
    if cycle.status not in {"active", "harvesting"}:
        raise HTTPException(status_code=409, detail="Chỉ vụ đang hoạt động mới có thể kết thúc")
    cycle.status = "completed"
    cycle.version += 1
    db.commit()
    db.refresh(cycle)
    return cycle


@app.post("/api/cycles/{cycle_id}/archive", response_model=CycleRead)
def archive_cycle(cycle_id: int, data: CycleTransition, user: User = Depends(current_user), db: Session = Depends(get_db)):
    cycle = _owned_cycle(cycle_id, user, db)
    if cycle.version != data.expected_version:
        raise HTTPException(status_code=409, detail="Dữ liệu vụ nuôi vừa thay đổi; tải lại trước khi thử lại")
    if cycle.status != "completed":
        raise HTTPException(status_code=409, detail="Hãy kết thúc vụ nuôi trước khi lưu trữ")
    cycle.status = "archived"
    cycle.version += 1
    db.commit()
    db.refresh(cycle)
    return cycle


@app.post("/api/units/{unit_id}/archive", response_model=RecordUnitRead)
def archive_unit(unit_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, unit_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy khu nuôi")
    require_farm_owner(db, farm_id, user.id)
    unit = db.get(FarmingUnit, unit_id)
    if not unit.is_archived:
        unit.is_archived = True
        db.commit()
        db.refresh(unit)
    return unit


@app.delete("/api/cycles/{cycle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_empty_cycle(cycle_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    cycle = _owned_cycle(cycle_id, user, db)
    # Keep this dependency list explicit so adding a cycle-owned table requires a deliberate update.
    from .models import CareActivity, ExpenseRecord, FeedingRecord, GrowthSample, WaterQualityRecord
    from .connect_models import HarvestBatch
    from .decision_models import DecisionChoice, DecisionScenario
    from .outcome_models import DecisionOutcome
    dependent_models = (CareActivity, ExpenseRecord, FeedingRecord, GrowthSample, WaterQualityRecord, HarvestBatch, DecisionChoice, DecisionScenario, DecisionOutcome)
    if any(db.scalar(select(model.id).where(model.cycle_id == cycle_id).limit(1)) is not None for model in dependent_models):
        raise HTTPException(status_code=409, detail="Vụ nuôi có nhật ký, kịch bản hoặc lô thu hoạch; hãy lưu trữ thay vì xóa")
    db.delete(cycle)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Vụ nuôi có dữ liệu liên quan; hãy lưu trữ thay vì xóa")


@app.delete("/api/units/{unit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_empty_unit(unit_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    farm_id = owned_farm_for_tank(db, unit_id)
    if farm_id is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy khu nuôi")
    require_farm_owner(db, farm_id, user.id)
    unit = db.get(FarmingUnit, unit_id)
    if db.scalar(select(ProductionCycle.id).where(ProductionCycle.unit_id == unit_id).limit(1)) is not None:
        raise HTTPException(status_code=409, detail="Khu nuôi có hồ sơ vụ; hãy lưu trữ thay vì xóa")
    db.delete(unit)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Khu nuôi có dữ liệu liên quan; hãy lưu trữ thay vì xóa")


# Public auth endpoints; private routes require a valid session and owner checks.
app.include_router(auth_router)

# Journal tables are added by SQLAlchemy create_all on lifespan startup.
app.include_router(journal_router, dependencies=[Depends(authorize_resource)])
from .journal_corrections import router as corrections_router
app.include_router(corrections_router, dependencies=[Depends(authorize_resource)])

app.include_router(decision_router, dependencies=[Depends(authorize_resource)])

app.include_router(outcome_router, dependencies=[Depends(authorize_resource)])

# Source-grounded AquaMentor; does not access private farm records.
app.include_router(mentor_router, dependencies=[Depends(current_user)])
app.include_router(insight_router, dependencies=[Depends(current_user)])
from .sim_game_routes import router as sim_game_router
app.include_router(sim_game_router)
app.include_router(experience_router)
app.include_router(farm_mapping_router)
app.include_router(integration_router)

# AquaConnect Lite — local-only quality documentation and public-preview traceability.
def authorize_public_or_owner(request: Request, db: Session = Depends(get_db)):
    if request.url.path.startswith('/api/public/trace/') and request.method == 'GET':
        return None
    return authorize_resource_direct(request, db)


def authorize_resource_direct(request: Request, db: Session):
    """Same guard as Depends(authorize_resource), invoked with FastAPI injected user."""
    from .auth import current_session, require_farm_owner, owned_farm_for_batch, owned_farm_for_cycle
    from .auth import COOKIE_NAME
    from .auth_models import User
    import secrets
    session = current_session(request, db)
    if request.method not in ('GET', 'HEAD', 'OPTIONS') and not secrets.compare_digest(
        request.headers.get('X-AQUAVERSE-CSRF', ''), session.csrf_token
    ):
        raise HTTPException(status_code=403, detail='Missing or invalid CSRF token')
    user = db.get(User, session.user_id)
    if user is None:
        raise HTTPException(status_code=401, detail='User not found')
    path = request.path_params
    if 'batch_id' in path:
        farm_id = owned_farm_for_batch(db, int(path['batch_id']))
    elif 'cycle_id' in path:
        farm_id = owned_farm_for_cycle(db, int(path['cycle_id']))
    else:
        raise HTTPException(status_code=404, detail='Resource not found')
    if farm_id is None:
        raise HTTPException(status_code=404, detail='Resource not found')
    require_farm_owner(db, farm_id, user.id)
    return user


# Public trace is deliberately excluded from auth guard; all other Connect endpoints
# are guarded by a route-aware permission check.
app.include_router(connect_router, dependencies=[Depends(authorize_public_or_owner)])


# For deployment, FastAPI serves the Vite production build from the same host.
# This avoids exposing the local dev server or relying on cross-site auth cookies.
_PUBLIC_DIST = Path(__file__).resolve().parents[2] / 'frontend' / 'dist'


@app.middleware('http')
async def public_demo_safety(request: Request, call_next):
    if os.getenv('AQUAVERSE_PUBLIC_DEMO') == '1':
        if request.method not in ('GET', 'HEAD', 'OPTIONS'):
            # Block uploads/private documents and account auth in the anonymous demo.
            if (request.url.path.endswith('/documents') and request.method == 'POST') or request.url.path in ('/api/auth/register', '/api/auth/login'):
                return JSONResponse({'detail': 'Not available in public demo'}, status_code=403)
            if int(request.headers.get('content-length') or '0') > 100_000:
                return JSONResponse({'detail': 'Request too large for public demo'}, status_code=413)
        # With a single Render instance this is a modest abuse control, not a WAF.
        if request.method == 'POST':
            ip = request.client.host if request.client else 'unknown'
            now = monotonic()
            with _public_rate_lock:
                hits = _public_rate[ip]
                while hits and now - hits[0] > 60:
                    hits.popleft()
                if len(hits) >= 80:
                    return JSONResponse({'detail': 'Rate limit reached'}, status_code=429)
                hits.append(now)
    response = await call_next(request)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['X-Frame-Options'] = 'DENY'
    if os.getenv('AQUAVERSE_PUBLIC_DEMO') == '1':
        response.headers['Cache-Control'] = 'no-store' if request.url.path.startswith('/api/') else 'public, max-age=300'
    return response


_public_rate_lock = Lock()
_public_rate = defaultdict(deque)


@app.get('/{asset_path:path}', include_in_schema=False)
def static_web_app(asset_path: str):
    if asset_path.startswith('api/') or not _PUBLIC_DIST.is_dir():
        raise HTTPException(status_code=404, detail='Not found')
    file = (_PUBLIC_DIST / asset_path).resolve()
    if file.is_file() and file.is_relative_to(_PUBLIC_DIST.resolve()):
        return FileResponse(file)
    if asset_path.startswith('assets/') or ('.' in asset_path.split('/')[-1]):
        raise HTTPException(status_code=404, detail='Asset not found')
    return FileResponse(_PUBLIC_DIST / 'index.html')
