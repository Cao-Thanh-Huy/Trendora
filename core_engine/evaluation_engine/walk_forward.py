import numpy as np

def generate_expanding_windows(data_len: int, n_splits: int = 5, min_train_size: int = 0):
    if min_train_size == 0:
        min_train_size = data_len // (n_splits + 1)
        
    indices = np.arange(data_len)
    fold_size = (data_len - min_train_size) // n_splits
    
    windows = []
    for i in range(n_splits):
        train_end = min_train_size + i * fold_size
        test_end = train_end + fold_size if i < n_splits - 1 else data_len
        
        train_idx = indices[:train_end]
        test_idx = indices[train_end:test_end]
        
        windows.append((train_idx.tolist(), test_idx.tolist()))
        
    return windows
