"""Swagger: every route documented (required by the course)."""


def test_chaque_route_a_un_resume_et_une_description(client):
    assert client.get("/swagger").status_code == 200
    schema = client.get("/openapi.json").json()
    for chemin, operations in schema["paths"].items():
        for methode, operation in operations.items():
            assert operation.get("summary"), f"{methode.upper()} {chemin} : pas de summary"
            assert operation.get("description"), f"{methode.upper()} {chemin} : pas de description"
