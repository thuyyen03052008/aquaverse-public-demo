"""Deterministic, auditable RAG smoke evaluation; not independent expert validation.

Run from backend root:
    python -m app.mentor_evaluation --output ../docs/qa/final/rag_eval.json

Scores only whether retrieval produces preselected source references and whether
safety gates abstain; DOES NOT score factual accuracy of AI-generated answers.
"""
from __future__ import annotations
import argparse
import json
import os
from pathlib import Path
from .mentor_engine import answer_question, load_knowledge

CASES = Path(__file__).resolve().parents[1] / 'knowledge' / 'evaluation_cases.json'


def evaluate() -> dict:
    # Offline evaluation must not disclose queries or initiate provider calls.
    os.environ['AQUAVERSE_ENABLE_SEMANTIC'] = '0'
    os.environ['AQUAVERSE_ALLOW_GENERAL_AI'] = '0'
    os.environ.pop('AQUAVERSE_OPENAI_MODEL', None)
    registered = {(item['id'], p['id']) for item in load_knowledge() for p in item['passages']}
    cases = json.loads(CASES.read_text(encoding='utf-8'))
    rows = []
    for case in cases:
        response = answer_question(case['question'], case['species_id'])
        evidence = response.get('evidence', [])
        valid_citations = all(
            (ref['source_id'], ref['passage_id']) in registered
            for ref in evidence
        )
        if case['expect'] == 'evidence':
            passed = valid_citations and any(
                ref['source_id'] == case['source_id'] for ref in evidence
            )
        else:
            passed = valid_citations and not evidence and response.get('mode') == 'evidence_only'
            if case.get('intent') == 'unsupported_species':
                passed = passed and response.get('intent') == 'unsupported_species'
            elif case.get('intent') == 'high_risk_health':
                passed = passed and response.get('search_method') == 'blocked_high_risk'
        rows.append({
            'id': case['id'], 'kind': case['expect'], 'pass': bool(passed),
            'intent': response.get('intent'),
            'sources': sorted({ref['source_id'] for ref in evidence}),
            'method': response.get('search_method'),
        })
    return {
        'evaluation': 'offline_expected_source_and_abstention_smoke_tests',
        'factual_accuracy_validated': False,
        'human_expert_review_performed': False,
        'passed': sum(x['pass'] for x in rows),
        'total': len(rows),
        'cases': rows,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=None)
    args = parser.parse_args()
    result = evaluate()
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'passed': result['passed'], 'total': result['total'],
                      'factual_accuracy_validated': False}, ensure_ascii=False))
    for r in result['cases']:
        print(('PASS' if r['pass'] else 'FAIL') + ' ' + r['id'] + ' ' + ','.join(r['sources']))
    return 0 if result['passed'] == result['total'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
