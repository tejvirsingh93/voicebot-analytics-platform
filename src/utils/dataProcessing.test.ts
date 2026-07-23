import { describe, expect, it } from 'vitest';

import type { ColumnMapping, DataRow } from '../types';
import { computeKpis } from './computeKpis';
import {
  autoMapColumns,
  normalizeData,
  normalizeDisposition,
  normalizePhoneNumber,
  parseDate,
} from './dataProcessing';

const mapping: ColumnMapping = {
  phone_number: 'Phone Number',
  creation_date: 'Creation Date',
  duration_sec: 'Call duration',
  disposition: 'Disposition',
};

describe('data normalization', () => {
  it('maps common campaign-export column names', () => {
    expect(
      autoMapColumns(['Phone Number', 'Creation Date', 'Call duration', 'Disposition']),
    ).toMatchObject(mapping);
  });

  it('normalizes phone numbers and null-like dispositions', () => {
    expect(normalizePhoneNumber('+91 98765 43210')).toBe('919876543210');
    expect(normalizeDisposition(' not_determined ')).toBe('UNKNOWN');
    expect(normalizeDisposition('interested')).toBe('INTERESTED');
  });

  it('parses ISO, Indian-style, and Excel serial dates', () => {
    expect(parseDate('2026-07-21')?.getFullYear()).toBe(2026);
    expect(parseDate('21/07/2026')?.getDate()).toBe(21);
    expect(parseDate(46000)).toBeInstanceOf(Date);
  });

  it('normalizes derived fields and millisecond durations', () => {
    const rows: DataRow[] = [
      {
        'Phone Number': '+91 11111 11111',
        'Creation Date': '21/07/2026',
        'Call duration': 120000,
        Disposition: 'connected',
      },
      {
        'Phone Number': '+91 22222 22222',
        'Creation Date': '22/07/2026',
        'Call duration': 60000,
        Disposition: '',
      },
    ];

    const result = normalizeData(rows, mapping);
    expect(result[0]['Call duration']).toBe(120);
    expect(result[0]._disposition_normalized).toBe('CONNECTED');
    expect(result[1]._disposition_normalized).toBe('UNKNOWN');
    expect(result[0]._date_parsed).toBeInstanceOf(Date);
  });
});

describe('KPI computation', () => {
  it('computes attempt, contact, connection, and duration metrics', () => {
    const rows: DataRow[] = normalizeData(
      [
        { 'Phone Number': '1001', 'Creation Date': '2026-07-21', 'Call duration': 30, Disposition: 'A' },
        { 'Phone Number': '1001', 'Creation Date': '2026-07-21', 'Call duration': 0, Disposition: 'B' },
        { 'Phone Number': '1002', 'Creation Date': '2026-07-22', 'Call duration': 90, Disposition: 'A' },
      ],
      mapping,
    );

    expect(computeKpis(rows, mapping)).toMatchObject({
      totalAttempts: 3,
      uniqueContacts: 2,
      connected: 2,
      connPct: '66.7',
      uniqueConnectedContacts: 2,
      uniqueConnPct: '100.0',
      avgDur: 60,
    });
  });
});
