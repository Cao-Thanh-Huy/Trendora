import os
import glob
import re

models_dir = r'C:\Users\cthuy\Documents\Quant\Trendora\core_engine\models'
files = glob.glob(os.path.join(models_dir, 'model_*.py'))

for file in files:
    with open(file, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # 1. Update train_model signature
    if 'def train_model(scale_pos_weight=None, class_weight=None):' not in content:
        content = re.sub(
            r'def train_model\(\):', 
            r'def train_model(scale_pos_weight=None, class_weight=None):', 
            content
        )
    
    # 2. Update objective signature and study.optimize
    if 'def objective(trial):' in content:
        content = re.sub(
            r'def objective\(trial\):',
            r'def objective(trial, scale_pos_weight=None, class_weight=None):',
            content
        )
    if 'study.optimize(objective, n_trials=10)' in content:
        content = re.sub(
            r'study\.optimize\(objective, n_trials=10\)',
            r'study.optimize(lambda trial: objective(trial, scale_pos_weight, class_weight), n_trials=10)',
            content
        )
        
    # 3. Model instantiation modifications
    name = os.path.basename(file)
    
    if name == 'model_xgboost.py':
        # Add scale_pos_weight to xgb.XGBClassifier
        content = re.sub(
            r'xgb\.XGBClassifier\(([^)]*?eval_metric=\'mlogloss\')\)',
            r'xgb.XGBClassifier(\1, class_weight=class_weight)',
            content
        )
    elif name == 'model_lightgbm.py':
        content = re.sub(
            r'lgb\.LGBMClassifier\(([^)]*?random_state=42)\)',
            r'lgb.LGBMClassifier(\1, class_weight=class_weight)',
            content
        )
    elif name == 'model_catboost.py':
        # CatBoost uses auto_class_weights='Balanced' or class_weights
        content = re.sub(
            r'CatBoostClassifier\(([^)]*?verbose=0)\)',
            r'CatBoostClassifier(\1, class_weights=class_weight)',
            content
        )
    elif name in ('model_randomforest.py', 'model_extratrees.py'):
        content = re.sub(
            r'RandomForestClassifier\(([^)]*?random_state=42)\)',
            r'RandomForestClassifier(\1, class_weight=class_weight)',
            content
        )
        content = re.sub(
            r'ExtraTreesClassifier\(([^)]*?random_state=42)\)',
            r'ExtraTreesClassifier(\1, class_weight=class_weight)',
            content
        )
    elif name == 'model_logreg.py':
        content = re.sub(
            r'LogisticRegression\(([^)]*?random_state=42)\)',
            r'LogisticRegression(\1, class_weight=class_weight)',
            content
        )
    elif name == 'model_svm.py':
        content = re.sub(
            r'SVC\(([^)]*?probability=True)\)',
            r'SVC(\1, class_weight=class_weight)',
            content
        )
        
    # Ridge and KNN do not support class_weight natively in the same way, or they might.
    # RidgeClassifier supports class_weight
    elif name == 'model_ridge.py':
        content = re.sub(
            r'RidgeClassifier\(([^)]*?random_state=42)\)',
            r'RidgeClassifier(\1, class_weight=class_weight)',
            content
        )
    
    # Save back
    with open(file, 'w', encoding='utf-8') as f:
        f.write(content)
        
    print(f"Updated {name}")
