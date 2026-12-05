"""Release-gate regressions for evidence isolation and password abuse protection."""
import pytest

from app.mentor_engine import answer_question, load_knowledge
from app.mentor_evaluation import evaluate
from app.mentor_pdf import import_pdf
from app.auth import _login_failures, _login_lock, LOGIN_MAX_FAILURES


def test_rag_offline_regression_has_explicit_non_validation_status(monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY', raising=False)
    report = evaluate()
    assert report['total'] >= 10
    assert report['passed'] == report['total'], report['cases']
    assert report['human_expert_review_performed'] is False
    assert report['factual_accuracy_validated'] is False


def test_catfish_and_shrimp_only_have_provenance_to_their_own_source():
    for question, species_id, expected in [
        ('Tôm thẻ chân trắng nuôi trong ao thương phẩm?', 'litopenaeus_vannamei', 'FAO-SHRIMP-2009'),
        ('Cá tra Pangasianodon nuôi ao và lồng bè?', 'pangasianodon_hypophthalmus', 'FAO-CATFISH-2008'),
    ]:
        response = answer_question(question, species_id)
        assert response['evidence']
        assert all(ref['source_id'] == expected for ref in response['evidence'])
        assert all(ref['url'].startswith('https://') for ref in response['evidence'])


def test_cannot_transfer_biological_guidance_between_species():
    r = answer_question('Tôm thẻ có áp dụng công thức thức ăn của lươn không?', 'monopterus_albus')
    assert r['intent'] == 'unsupported_species'
    assert not r['evidence']
    r = answer_question('Cá tra có dùng giống tôm thẻ được không?', 'pangasianodon_hypophthalmus')
    assert r['intent'] == 'unsupported_species'
    assert not r['evidence']


def test_unreviewed_species_pdf_cannot_be_imported(tmp_path):
    with pytest.raises(ValueError, match='Species identifier'):
        import_pdf(tmp_path / 'missing.pdf', title='Research source', authors='Authors',
                   year=2024, url='https://example.org/paper.pdf', context='Specific research environment',
                   species_id='not_a_species', destination=tmp_path)


def test_source_registry_contains_public_checked_shrimp_and_catfish_sources():
    by_id = {s['id']: s for s in load_knowledge()}
    for name in ('FAO-CATFISH-2008', 'FAO-SHRIMP-2009'):
        assert by_id[name]['url'].startswith('https://www.fao.org/')
        assert by_id[name]['review_status'].endswith('not_expert_husbandry_validation')


def test_login_limits_failed_attempts_without_breaking_valid_users(public_demo_client, monkeypatch):
    # The fixture's disposable database protects real accounts. Disable public
    # demo only during this isolated test; public password login stays disabled.
    monkeypatch.setenv('AQUAVERSE_PUBLIC_DEMO', '0')
    monkeypatch.setenv('AQUAVERSE_ALLOW_SELF_SIGNUP', '1')
    client = public_demo_client
    email = 'ratecheck@example.test'
    registered = client.post('/api/auth/register', json={
        'email': email, 'password': 'correct-long-password-12345', 'display_name': 'Test Account'
    })
    assert registered.status_code == 201, registered.text
    try:
        for _ in range(LOGIN_MAX_FAILURES):
            response = client.post('/api/auth/login', json={'email': email, 'password': 'incorrect'})
            assert response.status_code == 401, response.text
        blocked = client.post('/api/auth/login', json={
            'email': email, 'password': 'correct-long-password-12345'
        })
        assert blocked.status_code == 429
        with _login_lock:
            _login_failures.clear()
        allowed = client.post('/api/auth/login', json={
            'email': email, 'password': 'correct-long-password-12345'
        })
        assert allowed.status_code == 200, allowed.text
    finally:
        with _login_lock:
            _login_failures.clear()


def test_reviewed_private_pdf_not_exposed_without_explicit_admin_flag(tmp_path, monkeypatch):
    import json
    from app import mentor_engine
    fake_id = 'PDF-123456789ABC'
    sample = {
        'id':fake_id, 'species_id':'monopterus_albus', 'source_type':'user_pdf',
        'review_status':'reviewed', 'url':'https://example.org/paper.pdf',
        'title':'Private sample', 'authors':'Test', 'year':2025,
        'context':'Private local source not shared with others',
        'passages':[{'id':fake_id+'-P1','text':'private content would be leaked'}],
    }
    (tmp_path/(fake_id+'.json')).write_text(json.dumps(sample),encoding='utf-8')
    monkeypatch.setattr(mentor_engine, 'IMPORTED_DIR', tmp_path)
    monkeypatch.delenv('AQUAVERSE_ENABLE_IMPORTED_PDF_RETRIEVAL', raising=False)
    mentor_engine.load_knowledge.cache_clear()
    assert all(s['id'] != fake_id for s in mentor_engine.load_knowledge())
    monkeypatch.setenv('AQUAVERSE_ENABLE_IMPORTED_PDF_RETRIEVAL', '1')
    monkeypatch.setenv('AQUAVERSE_PUBLIC_DEMO', '1')
    mentor_engine.load_knowledge.cache_clear()
    assert all(s['id'] != fake_id for s in mentor_engine.load_knowledge())
    mentor_engine.load_knowledge.cache_clear()
