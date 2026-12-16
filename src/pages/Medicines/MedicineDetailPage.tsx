import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Edit,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { MedicineVisual } from '../../components/common/MedicineVisual';
import { DoseStatusIndicator, MedicineStatusIndicator } from '../../components/common/StatusBadge';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { formatDateInTimeZone, getExpiryStatus, getRefillStatus } from '../../utils/scheduling';

export function MedicineDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { medicines, doses, setMedicineStatus, deleteMedicine, restockMedicine } = useMediCare();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [restockAmount, setRestockAmount] = useState('15');

  const medicine = medicines.find((m) => m.medicineId === id);

  if (!medicine) {
    return (
      <AppLayout>
        <div className="rounded-2xl border border-[#E8EDF2] bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-display text-xl font-bold">Medicine not found</h1>
          <Link
            to="/medicines"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D7377]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Medicines</span>
          </Link>
        </div>
      </AppLayout>
    );
  }

  const todayStr = formatDateInTimeZone(new Date());
  const expiryStatus = getExpiryStatus(medicine.expiryDate, todayStr);
  const refillStatus = getRefillStatus(medicine.remainingQuantity, medicine.refillThreshold);

  const medDoses = doses
    .filter((d) => d.medicineId === medicine.medicineId)
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
    .slice(0, 15);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/medicines"
              aria-label="Back to Medicines"
              className="rounded-xl border border-[#E8EDF2] bg-white p-2 text-[#4A5D70] hover:text-[#172B3A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <MedicineVisual
              imageUrl={medicine.imageUrl}
              medicineType={medicine.medicineType}
              medicineName={medicine.medicineName}
              size="lg"
            />
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
                  {medicine.medicineName}
                </h1>
                <MedicineStatusIndicator status={medicine.status} />
              </div>
              <p className="text-sm text-[#738294] dark:text-slate-400">
                {medicine.category} · <span className="capitalize">{medicine.medicineType}</span> ·{' '}
                {medicine.dosage} {medicine.dosageUnit}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {medicine.status === 'active' ? (
              <button
                type="button"
                onClick={() => setMedicineStatus(medicine.medicineId, 'paused')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMedicineStatus(medicine.medicineId, 'active')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Resume</span>
              </button>
            )}

            {medicine.status !== 'completed' && (
              <button
                type="button"
                onClick={() => setMedicineStatus(medicine.medicineId, 'completed')}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Mark Completed</span>
              </button>
            )}

            <Link
              to={`/medicines/${medicine.medicineId}/edit`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
            >
              <Edit className="h-3.5 w-3.5" />
              <span>Edit</span>
            </Link>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Schedule & Instructions
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-[#738294]">Reminder Times</dt>
                  <dd className="font-mono font-semibold text-[#172B3A] dark:text-slate-100">
                    {(medicine.reminderTimes || []).join(', ') || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#738294]">Frequency</dt>
                  <dd className="capitalize text-[#172B3A] dark:text-slate-100">
                    {(medicine.frequencyType || 'once_daily').replace(/_/g, ' ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#738294]">Meal Timing</dt>
                  <dd className="capitalize text-[#172B3A] dark:text-slate-100">
                    {(medicine.foodTiming || 'as_directed').replace(/_/g, ' ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#738294]">Treatment Dates</dt>
                  <dd className="font-mono text-xs text-[#172B3A] dark:text-slate-100">
                    {medicine.startDate} → {medicine.isOngoing ? 'Ongoing' : medicine.endDate || '—'}
                  </dd>
                </div>
                {medicine.doctorName && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#738294]">Doctor</dt>
                    <dd className="text-[#172B3A] dark:text-slate-100">{medicine.doctorName}</dd>
                  </div>
                )}
                {medicine.pharmacyDetails && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#738294]">Pharmacy</dt>
                    <dd className="text-[#172B3A] dark:text-slate-100">{medicine.pharmacyDetails}</dd>
                  </div>
                )}
              </dl>

              {medicine.instructions && (
                <div className="mt-4 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3 text-xs text-[#4A5D70] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <p className="font-semibold text-[#172B3A] dark:text-slate-100">User Instructions</p>
                  <p className="mt-1">{medicine.instructions}</p>
                </div>
              )}

              {medicine.storageInstructions && (
                <div className="mt-3 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3 text-xs text-[#4A5D70] dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <p className="font-semibold text-[#172B3A] dark:text-slate-100">Storage Note</p>
                  <p className="mt-1">{medicine.storageInstructions}</p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Expiry & Refill Status
              </h2>
              <div className="mt-3 space-y-2 text-sm">
                <p className="text-[#4A5D70] dark:text-slate-300">
                  Expiry Date:{' '}
                  <strong className="font-mono text-[#172B3A] dark:text-slate-100">
                    {medicine.expiryDate || 'Not set'}
                  </strong>
                  {expiryStatus === 'expired' && (
                    <span className="ml-2 text-xs font-semibold text-red-600">(Expired)</span>
                  )}
                  {expiryStatus === 'expiring_soon' && (
                    <span className="ml-2 text-xs font-semibold text-amber-600">(Expiring soon)</span>
                  )}
                </p>
                <p className="text-[#4A5D70] dark:text-slate-300">
                  Remaining Quantity:{' '}
                  <strong className="font-mono text-[#172B3A] tabular-nums dark:text-slate-100">
                    {medicine.remainingQuantity ?? '—'}
                  </strong>
                  {refillStatus === 'low' && (
                    <span className="ml-2 text-xs font-semibold text-amber-600">(Below threshold)</span>
                  )}
                  {refillStatus === 'empty' && (
                    <span className="ml-2 text-xs font-semibold text-red-600">(Out of stock)</span>
                  )}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <label htmlFor="restock-qty" className="sr-only">
                  Restock quantity
                </label>
                <input
                  id="restock-qty"
                  type="number"
                  min={1}
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(e.target.value)}
                  className="min-h-[38px] w-24 rounded-xl border border-[#E8EDF2] bg-white px-3 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => restockMedicine(medicine.medicineId, Number(restockAmount) || 15)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0D7377] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Refill Supply</span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#E8EDF2] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              Recent Dose History for {medicine.medicineName}
            </h2>
            {medDoses.length === 0 ? (
              <p className="mt-4 text-xs text-[#738294]">No dose records yet.</p>
            ) : (
              <div className="mt-4 divide-y divide-[#E8EDF2] dark:divide-slate-800">
                {medDoses.map((d) => (
                  <div key={d.doseRecordId} className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#172B3A] tabular-nums dark:text-slate-100">
                        {d.scheduledDate} · {d.scheduledTime}
                      </p>
                      {d.takenAt && (
                        <p className="text-[11px] text-[#738294]">
                          Logged at {new Date(d.takenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      )}
                    </div>
                    <DoseStatusIndicator status={d.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmDelete}
        title={`Delete ${medicine.medicineName}?`}
        description="Upcoming unresolved doses for this medicine will be removed while past logged records stay in your history."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          deleteMedicine(medicine.medicineId);
          setConfirmDelete(false);
          navigate('/medicines');
        }}
      />
    </AppLayout>
  );
}
