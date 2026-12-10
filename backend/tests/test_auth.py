"""/api/auth and the protection of routes by role."""


def test_inscription_puis_connexion(client):
    reponse = client.post(
        "/api/auth/inscription",
        json={"email": "Nour@Test.tn", "mot_de_passe": "secret123", "nom": "Ben Ali", "prenom": "Nour"},
    )
    assert reponse.status_code == 201
    compte = reponse.json()
    assert compte["email"] == "nour@test.tn"  # stored in lower case
    assert compte["role"] == "client"  # the public route never creates an admin
    assert "mot_de_passe_hash" not in compte

    connexion = client.post("/api/auth/connexion", data={"username": "NOUR@test.tn", "password": "secret123"})
    assert connexion.status_code == 200
    jeton = connexion.json()["access_token"]
    assert client.get("/api/auth/moi", headers={"Authorization": f"Bearer {jeton}"}).json()["email"] == "nour@test.tn"


def test_email_deja_utilise(client, cliente):
    corps = {"email": "salma@test.tn", "mot_de_passe": "secret123", "nom": "X", "prenom": "Y"}
    assert client.post("/api/auth/inscription", json=corps).status_code == 409


def test_mot_de_passe_trop_court(client):
    corps = {"email": "a@test.tn", "mot_de_passe": "court", "nom": "X", "prenom": "Y"}
    assert client.post("/api/auth/inscription", json=corps).status_code == 422


def test_mauvais_mot_de_passe(client, cliente):
    reponse = client.post("/api/auth/connexion", data={"username": "salma@test.tn", "password": "faux-mot"})
    assert reponse.status_code == 401


def test_jeton_absent_ou_invalide(client):
    assert client.get("/api/auth/moi").status_code == 401
    assert client.get("/api/auth/moi", headers={"Authorization": "Bearer nimporte-quoi"}).status_code == 401


def test_catalogue_en_ecriture_reserve_aux_admins(client, catalogue, cliente):
    assert client.delete("/api/plats/8").status_code == 401
    assert client.delete("/api/plats/8", headers=cliente).status_code == 403
    assert client.delete("/api/aliments/ail", headers=cliente).status_code == 403
    assert client.get("/api/plats/8").status_code == 200  # reading stays public
