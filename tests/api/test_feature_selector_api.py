from fastapi.testclient import TestClient
from api.main import app

client = TestClient(app)

def test_feature_selector_versions_has_eval_score():
    response = client.get("/api/feature_selector/versions")
    assert response.status_code == 200
    data = response.json().get("data", [])
    if data:
        assert "eval_score" in data[0]
