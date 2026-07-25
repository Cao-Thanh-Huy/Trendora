import pytest
from unittest.mock import patch, MagicMock
from core_engine.models.trainer import calculate_class_weights, train_all_models, run_train_all_job

def test_calculate_class_weights():
    with patch('core_engine.storage.duckdb_conn.get_duckdb_conn') as mock_conn:
        mock_df = MagicMock()
        mock_df.df.return_value.set_index.return_value.__getitem__.return_value.to_dict.return_value = {
            'down': 100,
            'up': 200,
            'flat': 50
        }
        mock_conn.return_value.execute.return_value = mock_df
        
        scale_pos_weight, class_weight = calculate_class_weights()
        
        assert scale_pos_weight == 0.5
        assert abs(class_weight[0] - (350 / 300)) < 1e-5
        assert abs(class_weight[1] - (350 / 600)) < 1e-5
        assert abs(class_weight[2] - (350 / 150)) < 1e-5

def test_calculate_class_weights_exception():
    with patch('core_engine.storage.duckdb_conn.get_duckdb_conn', side_effect=Exception("DB Error")):
        scale_pos_weight, class_weight = calculate_class_weights()
        assert scale_pos_weight == 1.0
        assert class_weight is None

def test_train_all_models_passes_weights():
    with patch('core_engine.models.trainer.calculate_class_weights', return_value=(2.5, {0: 1, 1: 2, 2: 1})) as mock_calc:
        with patch('core_engine.models.trainer.update_status'):
            with patch('core_engine.models.trainer.train_lightgbm') as mock_train_lgb:
                with patch('core_engine.models.trainer.train_xgboost'), \
                     patch('core_engine.models.trainer.train_catboost'), \
                     patch('core_engine.models.trainer.train_randomforest'), \
                     patch('core_engine.models.trainer.train_extratrees'), \
                     patch('core_engine.models.trainer.train_logreg'), \
                     patch('core_engine.models.trainer.train_ridge'), \
                     patch('core_engine.models.trainer.train_svm'), \
                     patch('core_engine.models.trainer.train_knn'), \
                     patch('core_engine.models.trainer.train_sarimax'):
                    
                    train_all_models()
                    mock_train_lgb.assert_called_once_with(scale_pos_weight=2.5, class_weight={0: 1, 1: 2, 2: 1})
