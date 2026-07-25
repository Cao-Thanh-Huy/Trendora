import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from api.main import app

def test_train_all_models_endpoint():
    with patch("api.main.scheduler") as mock_scheduler:
        client = TestClient(app)
        response = client.post("/api/models/train_all")
        
        assert response.status_code == 200
        assert response.json() == {"status": "training_started"}
        
        # Verify scheduler.add_job was called with run_train_all_job and 'date'
        mock_scheduler.add_job.assert_called_once()
        args, kwargs = mock_scheduler.add_job.call_args
        assert args[1] == 'date'
