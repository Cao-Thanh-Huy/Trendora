// webapp/src/utils/formatters.js

export const formatMetricKey = (key) => {
  return key
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export const formatMetricValue = (value) => {
  if (typeof value === 'number') {
    return Number(value.toFixed(2));
  }
  return value;
};

export const sortMetrics = (metricsObj) => {
  if (!metricsObj) return [];
  const entries = Object.entries(metricsObj);
  return entries.sort(([keyA], [keyB]) => {
    const isKeyAImportant = keyA.includes('sharpe') || keyA.includes('accuracy');
    const isKeyBImportant = keyB.includes('sharpe') || keyB.includes('accuracy');
    
    if (isKeyAImportant && !isKeyBImportant) return -1;
    if (!isKeyAImportant && isKeyBImportant) return 1;
    return keyA.localeCompare(keyB);
  });
};
