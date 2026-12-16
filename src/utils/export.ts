import type { DoseRecord, HealthRecord, Medicine } from '../types';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportDosesToCsv(doses: DoseRecord[], filename = 'medicare-dose-history.csv') {
  const headers = [
    'Dose ID',
    'Medicine Name',
    'Dosage',
    'Scheduled Date',
    'Scheduled Time',
    'Status',
    'Taken At',
    'Notes',
  ];
  const rows = doses.map((d) => [
    d.doseRecordId,
    d.medicineName,
    d.dosageSummary,
    d.scheduledDate,
    d.scheduledTime,
    d.status,
    d.takenAt || '',
    d.notes || '',
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
}

export function exportHealthRecordsToCsv(
  records: HealthRecord[],
  filename = 'medicare-health-records.csv',
) {
  const headers = ['Record ID', 'Type', 'Primary Value', 'Secondary Value', 'Unit', 'Context', 'Measured At', 'Notes'];
  const rows = records.map((r) => [
    r.recordId,
    r.recordType,
    r.measurementValue,
    r.secondaryValue ?? '',
    r.unit,
    r.context || '',
    r.measuredAt,
    r.notes || '',
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  downloadTextFile(filename, csv, 'text/csv;charset=utf-8;');
}

export function exportAccountBackupJson(data: {
  exportedAt: string;
  medicines: Medicine[];
  doses: DoseRecord[];
  healthRecords: HealthRecord[];
}) {
  downloadTextFile(
    `medicare-backup-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(data, null, 2),
    'application/json',
  );
}
