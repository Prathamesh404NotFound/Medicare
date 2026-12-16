import { useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  Plus,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { MedicalDisclaimer } from '../../components/common/MedicalDisclaimer';
import { formatDateInTimeZone } from '../../utils/scheduling';
import type { Prescription } from '../../types';

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];

export function PrescriptionsPage() {
  const { prescriptions, addPrescription, deletePrescription, pushToast } = useMediCare();

  const [showUploadForm, setShowUploadForm] = useState(false);
  const [title, setTitle] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState(formatDateInTimeZone(new Date()));
  const [notes, setNotes] = useState('');
  const [extractedMedicinesNote, setExtractedMedicinesNote] = useState('');
  const [fileMeta, setFileMeta] = useState<{
    fileName: string;
    fileType: Prescription['fileType'];
    fileSize: number;
    fileDataUrl: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [viewingRx, setViewingRx] = useState<Prescription | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Prescription | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setFormError('Only PDF, JPG, JPEG, and PNG prescription files are allowed.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setFormError('File size must be under 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFileMeta({
          fileName: file.name,
          fileType: file.type as Prescription['fileType'],
          fileSize: file.size,
          fileDataUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !doctorName.trim()) {
      setFormError('Please provide prescription title and doctor name.');
      return;
    }
    if (!fileMeta) {
      setFormError('Please attach a PDF, JPG, or PNG prescription document.');
      return;
    }

    addPrescription({
      title: title.trim(),
      doctorName: doctorName.trim(),
      clinicName: clinicName.trim() || undefined,
      prescriptionDate,
      fileName: fileMeta.fileName,
      fileType: fileMeta.fileType,
      fileSize: fileMeta.fileSize,
      fileDataUrl: fileMeta.fileDataUrl,
      notes: notes.trim() || undefined,
      extractedMedicinesNote: extractedMedicinesNote.trim() || undefined,
    });

    setTitle('');
    setDoctorName('');
    setClinicName('');
    setNotes('');
    setExtractedMedicinesNote('');
    setFileMeta(null);
    setShowUploadForm(false);
  };

  const handleDownload = (rx: Prescription) => {
    const sourceUrl = rx.fileUrl || rx.fileDataUrl;
    if (!sourceUrl) {
      pushToast({ type: 'warning', title: 'No file data attached to download.' });
      return;
    }
    const link = document.createElement('a');
    link.href = sourceUrl;
    link.download = rx.fileName;
    if (rx.fileUrl) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              Prescription Management
            </h1>
            <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
              Private prescription storage scoped to your account with built-in PDF & image preview.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowUploadForm((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0D7377] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
          >
            <Plus className="h-4 w-4" />
            <span>{showUploadForm ? 'Close Upload Form' : 'Upload Prescription'}</span>
          </button>
        </div>

        <MedicalDisclaimer compact />

        {showUploadForm && (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              Upload New Prescription
            </h2>
            {formError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rx-title" className="block text-sm font-medium">
                  Prescription title *
                </label>
                <input
                  id="rx-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Cardiology Follow-up"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="rx-doc" className="block text-sm font-medium">
                  Doctor's name *
                </label>
                <input
                  id="rx-doc"
                  type="text"
                  required
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="e.g., Dr. A. Sharma"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="rx-clinic" className="block text-sm font-medium">
                  Hospital or clinic name
                </label>
                <input
                  id="rx-clinic"
                  type="text"
                  value={clinicName}
                  onChange={(e) => setClinicName(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="rx-date" className="block text-sm font-medium">
                  Prescription date *
                </label>
                <input
                  id="rx-date"
                  type="date"
                  value={prescriptionDate}
                  onChange={(e) => setPrescriptionDate(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rx-file" className="block text-sm font-medium">
                  Document (PDF, JPG, JPEG, PNG — max 3 MB) *
                </label>
                <label
                  htmlFor="rx-file"
                  className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F7F9FC] px-4 py-6 text-sm text-[#4A5D70] hover:border-[#0D7377] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  <Upload className="h-4 w-4 text-[#0D7377]" />
                  <span>{fileMeta ? `${fileMeta.fileName} (${Math.round(fileMeta.fileSize / 1024)} KB)` : 'Select prescription file'}</span>
                  <input
                    id="rx-file"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rx-manual-meds" className="block text-sm font-medium">
                  Manual prescription details (optional — user-entered only)
                </label>
                <input
                  id="rx-manual-meds"
                  type="text"
                  value={extractedMedicinesNote}
                  onChange={(e) => setExtractedMedicinesNote(e.target.value)}
                  placeholder="Enter medication list manually if desired (never auto-modifies schedules)"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rx-notes" className="block text-sm font-medium">
                  Optional notes
                </label>
                <textarea
                  id="rx-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E8EDF2] bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowUploadForm(false)}
                className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-xl bg-[#0D7377] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
              >
                Save Prescription
              </button>
            </div>
          </form>
        )}

        {prescriptions.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No prescriptions uploaded yet"
            description="Upload PDFs or images of your doctor prescriptions for secure reference."
            actionLabel="Upload Prescription"
            onAction={() => setShowUploadForm(true)}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {prescriptions.map((rx) => (
              <div
                key={rx.prescriptionId}
                className="flex flex-col justify-between rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F6] text-[#0D7377] dark:bg-teal-950/60 dark:text-teal-400">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                        {rx.title}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#738294] dark:text-slate-400">
                        {rx.doctorName}
                        {rx.clinicName ? ` · ${rx.clinicName}` : ''}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-[#738294] tabular-nums">
                        Date: {rx.prescriptionDate} · {rx.fileType === 'application/pdf' ? 'PDF' : 'Image'}
                      </p>
                    </div>
                  </div>
                  {rx.extractedMedicinesNote && (
                    <p className="mt-3 rounded-lg bg-[#F7F9FC] px-3 py-2 text-xs text-[#4A5D70] dark:bg-slate-800/60 dark:text-slate-300">
                      Manual entry: {rx.extractedMedicinesNote}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E8EDF2] pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setZoomLevel(1);
                      setViewingRx(rx);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Document</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownload(rx)}
                      aria-label={`Download ${rx.title}`}
                      className="rounded-lg border border-[#E8EDF2] p-2 text-[#4A5D70] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(rx)}
                      aria-label={`Delete ${rx.title}`}
                      className="rounded-lg border border-[#E8EDF2] p-2 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Dedicated Document Viewer Modal */}
      {viewingRx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Prescription viewer: ${viewingRx.title}`}
        >
          <div className="flex h-[88vh] w-full max-w-4xl flex-col rounded-2xl border border-[#E8EDF2] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4 border-b border-[#E8EDF2] px-5 py-3.5 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="truncate font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                  {viewingRx.title}
                </h3>
                <p className="text-xs text-[#738294]">
                  {viewingRx.doctorName} · {viewingRx.prescriptionDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {viewingRx.fileType !== 'application/pdf' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(0.5, z - 0.25))}
                      aria-label="Zoom out"
                      className="rounded-lg border border-[#E8EDF2] p-2 text-[#4A5D70] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <span className="font-mono text-xs tabular-nums">{Math.round(zoomLevel * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.25))}
                      aria-label="Zoom in"
                      className="rounded-lg border border-[#E8EDF2] p-2 text-[#4A5D70] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleDownload(viewingRx)}
                  aria-label="Download document"
                  className="rounded-lg border border-[#E8EDF2] p-2 text-[#0D7377] hover:bg-slate-50 dark:border-slate-700"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewingRx(null)}
                  aria-label="Close prescription viewer"
                  className="rounded-lg p-2 text-[#738294] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-[#F1F5F9] p-4 dark:bg-slate-950">
              {(() => {
                const previewSrc = viewingRx.fileUrl || viewingRx.fileDataUrl;
                if (viewingRx.fileType === 'application/pdf' && previewSrc) {
                  return (
                    <iframe
                      title={viewingRx.title}
                      src={previewSrc}
                      className="h-full w-full rounded-xl border border-[#E8EDF2] bg-white"
                    />
                  );
                }
                if (previewSrc) {
                  return (
                    <div className="flex min-h-full items-center justify-center">
                      <img
                        src={previewSrc}
                        alt={viewingRx.title}
                        style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                        className="max-w-full rounded-xl border border-[#E8EDF2] bg-white shadow-sm transition-transform"
                      />
                    </div>
                  );
                }
                return <p className="text-center text-sm text-[#738294]">No preview data available.</p>;
              })()}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Prescription?"
        description={`Remove "${deleteTarget?.title}" permanently from your private prescription vault?`}
        confirmLabel="Delete"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deletePrescription(deleteTarget.prescriptionId);
          setDeleteTarget(null);
        }}
      />
    </AppLayout>
  );
}
