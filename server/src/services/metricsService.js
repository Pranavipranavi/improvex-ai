export function calculateMetricComparison(metric) {
  const baseline = Number(metric.baselineValue);
  const current = Number(metric.currentValue);
  const delta = Number((current - baseline).toFixed(2));

  let percentChange = null;
  let percentDisplay = 'N/A (zero baseline)';

  if (baseline !== 0) {
    percentChange = Number((((current - baseline) / Math.abs(baseline)) * 100).toFixed(1));
    const sign = percentChange > 0 ? '+' : '';
    percentDisplay = `${sign}${percentChange}%`;
  } else if (current === 0) {
    percentChange = 0;
    percentDisplay = '0%';
  }

  let status = 'unchanged';
  if (delta !== 0) {
    if (metric.direction === 'lower_is_better') {
      status = delta < 0 ? 'improved' : 'worsened';
    } else {
      status = delta > 0 ? 'improved' : 'worsened';
    }
  }

  return {
    ...metric,
    delta,
    percentChange,
    percentDisplay,
    status,
  };
}
