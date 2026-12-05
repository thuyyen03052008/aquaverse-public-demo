from app.mentor_engine import answer_question


def test_beginner_eel_species_question_is_source_grounded():
    response=answer_question('Lươn có những loài phổ biến nào ở Việt Nam?', 'monopterus_albus')
    assert response['intent']=='species_taxonomy'
    assert response['search_method']=='curated_taxonomy_reference'
    assert len(response['evidence'])==2
    assert all(x['url'].startswith('https://') for x in response['evidence'])
    assert 'không phải thống kê' in response['answer'].casefold()


def test_non_eel_question_does_not_reuse_eel_taxonomy():
    response=answer_question('Lươn có những loài phổ biến nào?', 'litopenaeus_vannamei')
    assert response.get('intent') != 'species_taxonomy'


def test_eel_vs_shrimp_treatment_remains_separated():
    response=answer_question('Tôm thẻ có dùng hướng dẫn của lươn được không?', 'monopterus_albus')
    assert response['evidence']==[]
    assert response['intent']=='unsupported_species'
