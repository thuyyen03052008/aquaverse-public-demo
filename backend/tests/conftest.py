import sys
from pathlib import Path


BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

import pytest
from fastapi.testclient import TestClient
from app.db import get_engine
from app.main import app, _public_rate, _public_rate_lock
from app.auth import _visitor_attempts, _visitor_lock

@pytest.fixture
def public_demo_client(tmp_path, monkeypatch):
    monkeypatch.setenv("AQUAVERSE_DATABASE_URL", f"sqlite:///{tmp_path / 'aquaverse-test.sqlite3'}")
    monkeypatch.setenv("AQUAVERSE_PUBLIC_DEMO", "1")
    monkeypatch.setenv("AQUAVERSE_DEMO_AUTOLOGIN", "0")
    monkeypatch.setenv("AQUAVERSE_SECURE_COOKIES", "1")
    monkeypatch.setenv("AQUAVERSE_PUBLIC_ORIGIN", "http://testserver")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    get_engine.cache_clear()
    # Test runs create many isolated visitor sessions from the same synthetic IP.
    # Reset in-memory rate counters between fixtures; production limits are unchanged.
    with _visitor_lock:
        _visitor_attempts.clear()
    with _public_rate_lock:
        _public_rate.clear()
    with TestClient(app, base_url="https://testserver") as client:
        session = client.post("/api/auth/demo-session", headers={"origin": "http://testserver"})
        assert session.status_code == 200
        client.headers.update({"X-AQUAVERSE-CSRF": session.json()["csrf_token"]})
        yield client
    get_engine.cache_clear()

