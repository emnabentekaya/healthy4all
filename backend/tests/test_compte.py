"""PUT /api/auth/moi: a user changes their own account (name, e-mail, phone, address, password)."""

COMPTE = {"prenom": "Nadia", "nom": "Trabelsi", "email": "Nadia.T@cabinet.tn", "telephone": "+216 22 000 000",
          "adresse": "Lac 2, Tunis", "mot_de_passe_actuel": "motdepasse1"}


def test_le_dieteticien_modifie_son_compte(client, nutritionniste):
    reponse = client.put("/api/auth/moi", json=COMPTE, headers=nutritionniste)
    assert reponse.status_code == 200
    compte = reponse.json()
    assert (compte["prenom"], compte["email"], compte["adresse"]) == ("Nadia", "nadia.t@cabinet.tn", "Lac 2, Tunis")
    assert compte["role"] == "nutritionniste"
    # The token stays valid (it holds the id, not the e-mail) and the new e-mail logs in.
    assert client.get("/api/auth/moi", headers=nutritionniste).json()["nom"] == "Trabelsi"
    assert client.post("/api/auth/connexion", data={"username": "nadia.t@cabinet.tn", "password": "motdepasse1"}).status_code == 200


def test_le_mot_de_passe_actuel_est_exige(client, nutritionniste):
    reponse = client.put("/api/auth/moi", json={**COMPTE, "mot_de_passe_actuel": "faux"}, headers=nutritionniste)
    assert reponse.status_code == 403 and reponse.json()["detail"] == "Mot de passe actuel incorrect."


def test_changer_de_mot_de_passe(client, nutritionniste):
    assert client.put("/api/auth/moi", json={**COMPTE, "nouveau_mot_de_passe": "nouveaumdp9"}, headers=nutritionniste).status_code == 200
    assert client.post("/api/auth/connexion", data={"username": "nadia.t@cabinet.tn", "password": "motdepasse1"}).status_code == 401
    assert client.post("/api/auth/connexion", data={"username": "nadia.t@cabinet.tn", "password": "nouveaumdp9"}).status_code == 200
    trop_court = client.put("/api/auth/moi", json={**COMPTE, "mot_de_passe_actuel": "nouveaumdp9", "nouveau_mot_de_passe": "court"}, headers=nutritionniste)
    assert trop_court.status_code == 422


def test_email_deja_pris_et_telephone_obligatoire(client, nutritionniste, autre_nutritionniste):
    pris = client.put("/api/auth/moi", json={**COMPTE, "email": "rim@test.tn"}, headers=nutritionniste)
    assert pris.status_code == 409
    sans_tel = client.put("/api/auth/moi", json={**COMPTE, "telephone": " "}, headers=nutritionniste)
    assert sans_tel.status_code == 422


def test_un_patient_peut_vider_son_telephone(client, cliente):
    reponse = client.put("/api/auth/moi", json={**COMPTE, "email": "salma@test.tn", "telephone": ""}, headers=cliente)
    assert reponse.status_code == 200 and reponse.json()["telephone"] is None


def test_sans_jeton(client):
    assert client.put("/api/auth/moi", json=COMPTE).status_code == 401
