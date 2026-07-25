import os

def fix_file(file_path, old, new):
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()
    if old in content:
        content = content.replace(old, new)
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Fixed {file_path}")

fix_file('core_engine/models/model_catboost.py', 
         'verbose=False)', 
         'verbose=False, auto_class_weights="Balanced")')

fix_file('core_engine/models/model_xgboost.py', 
         'class_weight=class_weight)', 
         'scale_pos_weight=scale_pos_weight)')
         
fix_file('core_engine/models/model_lightgbm.py', 
         'class_weight=class_weight)', 
         'class_weight=class_weight)')  # LightGBM is fine with class_weight
