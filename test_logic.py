import json
r1='{"use_rsi": true, "rsi_window": 7, "use_ema": true, "ema_window": 20}'
r2='{"use_rsi": true, "rsi_window": 7, "use_ema": true, "ema_window": 50}'
ex=[json.loads(r1), json.loads(r2)]
params={'use_rsi': True, 'rsi_window': 28, 'use_ema': True, 'ema_window': 100}
print(params in ex)
