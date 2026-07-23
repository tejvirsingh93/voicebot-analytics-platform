import { normalizeData, applyFiltersToData } from '../utils/dataProcessing';

self.onmessage = (e: MessageEvent) => {
  const { type, payload, id } = e.data;

  try {
    if (type === 'NORMALIZE') {
      const { data, mapping } = payload;
      const normalized = normalizeData(data, mapping);
      self.postMessage({ id, type: 'NORMALIZE_SUCCESS', payload: normalized });
    } else if (type === 'FILTER') {
      const { rawData, filters, mapping, uniqueDispositions, uniqueStatuses, uniqueAgents, uniqueHangupBy, uniqueBotPhones, uniqueCallAttempts, uniqueCustomFilterValues } = payload;
      const filtered = applyFiltersToData(rawData, filters, mapping, uniqueDispositions, uniqueStatuses, uniqueAgents, uniqueHangupBy, uniqueBotPhones, uniqueCallAttempts, uniqueCustomFilterValues);
      self.postMessage({ id, type: 'FILTER_SUCCESS', payload: filtered });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Worker processing failed.';
    self.postMessage({ id, type: 'ERROR', error: message });
  }
};
