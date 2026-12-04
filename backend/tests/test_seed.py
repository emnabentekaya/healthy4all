"""The API and Angular must calculate exactly the same nutrition for every meal."""

from seed import charger, ecarts_avec_le_fichier


def test_charge_tout_le_catalogue(session):
    assert charger(session) == {"aliments": 131, "plats": 51}


def test_valeurs_identiques_a_angular(session, catalogue):
    # plats.json was calculated by AlimentService.calculer (TypeScript); seed recalculates with Python.
    assert ecarts_avec_le_fichier(session) == []


def test_relancer_ne_duplique_rien(session, catalogue):
    assert charger(session) == {"aliments": 0, "plats": 0}
