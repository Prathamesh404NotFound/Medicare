import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Upload } from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { MedicalDisclaimer } from '../../components/common/MedicalDisclaimer';
import { MedicineVisual } from '../../components/common/MedicineVisual';
import { formatDateInTimeZone } from '../../utils/scheduling';
import type { FoodTiming, FrequencyType, MedicineType } from '../../types';

const WEEKDAYS = [
  { val: 0, label: 'Sun' },
  { val: 1, label: 'Mon' },
  { val: 2, label: 'Tue' },
  { val: 3, label: 'Wed' },
  { val: 4, label: 'Thu' },
  { val: 5, label: 'Fri' },
  { val: 6, label: 'Sat' },
];

export function MedicineFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { medicines, addMedicine, updateMedicine, pushToast } = useMediCare();

  const existing = isEditing ? medicines.find((m) => m.medicineId === id) : undefined;

  const [medicineName, setMedicineName] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [category, setCategory] = useState('General Care');
  const [medicineType, setMedicineType] = useState<MedicineType>('tablet');

  const [dosage, setDosage] = useState('1');
  const [dosageUnit, setDosageUnit] = useState('tablet');
  const [foodTiming, setFoodTiming] = useState<FoodTiming>('after_food');
  const [instructions, setInstructions] = useState('');

  const [startDate, setStartDate] = useState(formatDateInTimeZone(new Date()));
  const [endDate, setEndDate] = useState('');
  const [isOngoing, setIsOngoing] = useState(true);
  const [frequencyType, setFrequencyType] = useState<FrequencyType>('once_daily');
  const [intervalHours, setIntervalHours] = useState(8);
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([1, 3, 5]);
  const [reminderTimes, setReminderTimes] = useState<string[]>(['08:00']);

  const [doctorName, setDoctorName] = useState('');
  const [pharmacyDetails, setPharmacyDetails] = useState('');
  const [storageInstructions, setStorageInstructions] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [refillQuantity, setRefillQuantity] = useState<string>('30');
  const [remainingQuantity, setRemainingQuantity] = useState<string>('30');
  const [refillThreshold, setRefillThreshold] = useState<string>('5');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setMedicineName(existing.medicineName);
      setImageUrl(existing.imageUrl);
      setCategory(existing.category);
      setMedicineType(existing.medicineType);
      setDosage(existing.dosage);
      setDosageUnit(existing.dosageUnit);
      setFoodTiming(existing.foodTiming);
      setInstructions(existing.instructions || '');
      setStartDate(existing.startDate);
      setEndDate(existing.endDate || '');
      setIsOngoing(existing.isOngoing);
      setFrequencyType(existing.frequencyType);
      setIntervalHours(existing.frequencyConfig?.intervalHours || 8);
      setSelectedWeekdays(
        Array.isArray(existing.frequencyConfig?.weekdays) && existing.frequencyConfig.weekdays.length > 0
          ? existing.frequencyConfig.weekdays
          : [1, 3, 5],
      );
      setReminderTimes(
        Array.isArray(existing.reminderTimes) && existing.reminderTimes.length > 0
          ? existing.reminderTimes
          : ['08:00'],
      );
      setDoctorName(existing.doctorName || '');
      setPharmacyDetails(existing.pharmacyDetails || '');
      setStorageInstructions(existing.storageInstructions || '');
      setExpiryDate(existing.expiryDate || '');
      setRefillQuantity(existing.refillQuantity !== undefined ? String(existing.refillQuantity) : '');
      setRemainingQuantity(
        existing.remainingQuantity !== undefined ? String(existing.remainingQuantity) : '',
      );
      setRefillThreshold(
        existing.refillThreshold !== undefined ? String(existing.refillThreshold) : '',
      );
    }
  }, [existing]);

  const handleFrequencyChange = (nextFreq: FrequencyType) => {
    setFrequencyType(nextFreq);
    if (nextFreq === 'once_daily') setReminderTimes(['08:00']);
    else if (nextFreq === 'twice_daily') setReminderTimes(['08:00', '20:00']);
    else if (nextFreq === 'three_times_daily') setReminderTimes(['08:00', '14:00', '21:00']);
    else if (nextFreq === 'four_times_daily') setReminderTimes(['07:00', '12:00', '17:00', '22:00']);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      pushToast({ type: 'error', title: 'Please upload a valid image file (PNG or JPG).' });
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      pushToast({ type: 'error', title: 'Image size must be under 1.5 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!medicineName.trim()) {
      setErrorMsg('Please enter the medicine name.');
      return;
    }
    if (!dosage.trim() || !dosageUnit.trim()) {
      setErrorMsg('Please enter dosage quantity and unit.');
      return;
    }
    if (reminderTimes.length === 0 || reminderTimes.some((t) => !/^\d{2}:\d{2}$/.test(t))) {
      setErrorMsg('Please provide at least one valid reminder time.');
      return;
    }
    if (!isOngoing && endDate && endDate < startDate) {
      setErrorMsg('End date cannot be earlier than start date.');
      return;
    }
    if (frequencyType === 'selected_weekdays' && selectedWeekdays.length === 0) {
      setErrorMsg('Please select at least one weekday.');
      return;
    }

    const parseOptNum = (val: string) => {
      if (!val.trim()) return undefined;
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };

    const payload = {
      medicineName: medicineName.trim(),
      imageUrl,
      category: category.trim() || 'General Care',
      medicineType,
      dosage: dosage.trim(),
      dosageUnit: dosageUnit.trim(),
      foodTiming,
      instructions: instructions.trim() || undefined,
      storageInstructions: storageInstructions.trim() || undefined,
      startDate,
      endDate: isOngoing ? undefined : endDate || undefined,
      isOngoing,
      frequencyType,
      frequencyConfig: {
        intervalHours: frequencyType === 'every_x_hours' ? intervalHours : undefined,
        weekdays: frequencyType === 'selected_weekdays' ? selectedWeekdays : undefined,
        dosesPerDay: reminderTimes.length,
      },
      reminderTimes: Array.from(new Set(reminderTimes)).sort(),
      doctorName: doctorName.trim() || undefined,
      pharmacyDetails: pharmacyDetails.trim() || undefined,
      expiryDate: expiryDate || undefined,
      refillQuantity: parseOptNum(refillQuantity),
      remainingQuantity: parseOptNum(remainingQuantity),
      refillThreshold: parseOptNum(refillThreshold),
      status: existing?.status || ('active' as const),
    };

    if (isEditing && existing) {
      updateMedicine(existing.medicineId, payload);
      navigate(`/medicines/${existing.medicineId}`);
    } else {
      addMedicine(payload);
      navigate('/medicines');
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="rounded-xl border border-[#E8EDF2] bg-white p-2 text-[#4A5D70] hover:text-[#172B3A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
              {isEditing ? `Edit ${existing?.medicineName || 'Medicine'}` : 'Add New Medicine'}
            </h1>
            <p className="text-xs text-[#738294] dark:text-slate-400">
              Enter dosage and schedule details exactly as prescribed by your healthcare provider.
            </p>
          </div>
        </div>

        <MedicalDisclaimer compact />

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section A: Basic Information */}
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              01. Basic Information
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="med-name" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Medicine name *
                </label>
                <input
                  id="med-name"
                  type="text"
                  required
                  value={medicineName}
                  onChange={(e) => setMedicineName(e.target.value)}
                  placeholder="e.g., Metformin"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="med-category" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Category
                </label>
                <input
                  id="med-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Supplement, Blood Pressure"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="med-type" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Medicine type *
                </label>
                <select
                  id="med-type"
                  value={medicineType}
                  onChange={(e) => setMedicineType(e.target.value as MedicineType)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="tablet">Tablet</option>
                  <option value="capsule">Capsule</option>
                  <option value="syrup">Syrup</option>
                  <option value="injection">Injection</option>
                  <option value="drops">Drops</option>
                  <option value="inhaler">Inhaler</option>
                  <option value="cream">Cream</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex items-center gap-4 pt-1">
                <MedicineVisual
                  imageUrl={imageUrl}
                  medicineType={medicineType}
                  medicineName={medicineName || 'Medicine preview'}
                  size="lg"
                />
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] px-3.5 py-2 text-xs font-semibold text-[#172B3A] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Medicine Image (Optional)</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl(undefined)}
                      className="block text-xs text-red-600 hover:underline"
                    >
                      Remove image (use fallback icon)
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Section B: Dosage */}
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              02. Dosage & Instructions
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="med-dosage" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Dosage quantity *
                </label>
                <input
                  id="med-dosage"
                  type="text"
                  required
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g., 1 or 500"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="med-unit" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Dosage unit *
                </label>
                <input
                  id="med-unit"
                  type="text"
                  required
                  value={dosageUnit}
                  onChange={(e) => setDosageUnit(e.target.value)}
                  placeholder="e.g., tablet, mg, ml"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="med-food" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Meal timing
                </label>
                <select
                  id="med-food"
                  value={foodTiming}
                  onChange={(e) => setFoodTiming(e.target.value as FoodTiming)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="before_food">Before food</option>
                  <option value="after_food">After food</option>
                  <option value="with_food">With food</option>
                  <option value="as_directed">As directed</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="med-inst" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Instructions entered by you (optional)
                </label>
                <textarea
                  id="med-inst"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Enter any special instructions from your prescription..."
                  className="mt-1.5 w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          {/* Section C: Schedule */}
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              03. Schedule & Reminder Times
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="med-start" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Start date *
                </label>
                <input
                  id="med-start"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="med-end" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    End date
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D7377] dark:text-teal-400">
                    <input
                      type="checkbox"
                      checked={isOngoing}
                      onChange={(e) => setIsOngoing(e.target.checked)}
                      className="rounded border-slate-300 text-[#0D7377]"
                    />
                    <span>Ongoing</span>
                  </label>
                </div>
                <input
                  id="med-end"
                  type="date"
                  disabled={isOngoing}
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="med-freq" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Frequency
                </label>
                <select
                  id="med-freq"
                  value={frequencyType}
                  onChange={(e) => handleFrequencyChange(e.target.value as FrequencyType)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="once_daily">Once daily</option>
                  <option value="twice_daily">Twice daily</option>
                  <option value="three_times_daily">Three times daily</option>
                  <option value="four_times_daily">Four times daily</option>
                  <option value="every_x_hours">Every specified interval (hours)</option>
                  <option value="weekly">Weekly</option>
                  <option value="selected_weekdays">Selected weekdays</option>
                  <option value="custom">Custom schedule</option>
                </select>
              </div>

              {frequencyType === 'every_x_hours' && (
                <div>
                  <label htmlFor="med-interval" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Interval (hours)
                  </label>
                  <input
                    id="med-interval"
                    type="number"
                    min={1}
                    max={24}
                    value={intervalHours}
                    onChange={(e) => setIntervalHours(Number(e.target.value))}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              )}

              {frequencyType === 'selected_weekdays' && (
                <div className="sm:col-span-2">
                  <span className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Select weekdays
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {WEEKDAYS.map((wd) => {
                      const active = selectedWeekdays.includes(wd.val);
                      return (
                        <button
                          key={wd.val}
                          type="button"
                          onClick={() =>
                            setSelectedWeekdays((prev) =>
                              active ? prev.filter((x) => x !== wd.val) : [...prev, wd.val],
                            )
                          }
                          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#0D7377] text-white'
                              : 'border border-[#E8EDF2] bg-white text-[#4A5D70] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {wd.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    {frequencyType === 'every_x_hours' ? 'First dose time' : 'Reminder times'}
                  </span>
                  {frequencyType !== 'every_x_hours' && (
                    <button
                      type="button"
                      onClick={() => setReminderTimes((prev) => [...prev, '12:00'])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D7377] hover:underline dark:text-teal-400"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add time</span>
                    </button>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-2.5">
                  {reminderTimes.map((timeVal, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="time"
                        aria-label={`Reminder time ${idx + 1}`}
                        value={timeVal}
                        onChange={(e) => {
                          const next = [...reminderTimes];
                          next[idx] = e.target.value;
                          setReminderTimes(next);
                        }}
                        className="min-h-[40px] rounded-xl border border-[#E8EDF2] bg-white px-3 py-1.5 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                      {reminderTimes.length > 1 && frequencyType !== 'every_x_hours' && (
                        <button
                          type="button"
                          onClick={() =>
                            setReminderTimes((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove reminder time ${idx + 1}`}
                          className="rounded-lg p-2 text-[#738294] hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Section D: Additional Details */}
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              04. Additional Details, Expiry & Refill Tracking
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="med-doc" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Doctor's name (optional)
                </label>
                <input
                  id="med-doc"
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="med-pharm" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Pharmacy details (optional)
                </label>
                <input
                  id="med-pharm"
                  type="text"
                  value={pharmacyDetails}
                  onChange={(e) => setPharmacyDetails(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="med-expiry" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Expiry date (optional)
                </label>
                <input
                  id="med-expiry"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="med-storage" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                  Storage instructions (optional)
                </label>
                <input
                  id="med-storage"
                  type="text"
                  value={storageInstructions}
                  onChange={(e) => setStorageInstructions(e.target.value)}
                  placeholder="Enter label storage note"
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="med-rem-qty" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Remaining quantity
                  </label>
                  <input
                    id="med-rem-qty"
                    type="number"
                    min={0}
                    value={remainingQuantity}
                    onChange={(e) => setRemainingQuantity(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="med-refill-qty" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Standard refill quantity
                  </label>
                  <input
                    id="med-refill-qty"
                    type="number"
                    min={1}
                    value={refillQuantity}
                    onChange={(e) => setRefillQuantity(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="med-refill-thr" className="block text-sm font-medium text-[#172B3A] dark:text-slate-200">
                    Refill alert threshold
                  </label>
                  <input
                    id="med-refill-thr"
                    type="number"
                    min={0}
                    value={refillThreshold}
                    onChange={(e) => setRefillThreshold(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E8EDF2] bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/medicines')}
              className="min-h-[44px] rounded-xl border border-[#E8EDF2] bg-white px-5 py-2.5 text-sm font-medium text-[#172B3A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#0D7377] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0A5C5F]"
            >
              {isEditing ? 'Save Changes' : 'Save Medicine'}
            </button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
