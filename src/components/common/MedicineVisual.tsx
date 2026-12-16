import { useState } from 'react';
import {
  Droplets,
  FlaskConical,
  Pill,
  ShieldPlus,
  Syringe,
  Tablets,
  Wind,
} from 'lucide-react';
import type { MedicineType } from '../../types';

interface MedicineVisualProps {
  imageUrl?: string;
  medicineType: MedicineType;
  medicineName: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MedicineVisual({
  imageUrl,
  medicineType,
  medicineName,
  size = 'md',
}: MedicineVisualProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm' ? 'h-10 w-10' : size === 'lg' ? 'h-16 w-16' : 'h-12 w-12';
  const iconDims =
    size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-7 w-7' : 'h-6 w-6';

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={medicineName}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-xl border border-[#E8EDF2] object-cover shrink-0 bg-[#F7F9FC] dark:border-slate-700 dark:bg-slate-800`}
      />
    );
  }

  const Icon =
    medicineType === 'tablet'
      ? Tablets
      : medicineType === 'syrup'
        ? FlaskConical
        : medicineType === 'injection'
          ? Syringe
          : medicineType === 'drops'
            ? Droplets
            : medicineType === 'inhaler'
              ? Wind
              : medicineType === 'cream'
                ? ShieldPlus
                : Pill;

  return (
    <div
      className={`${dims} flex items-center justify-center rounded-xl border border-[#E8EDF2] bg-[#E6F4F6] text-[#0D7377] shrink-0 dark:border-slate-700 dark:bg-teal-950/40 dark:text-teal-400`}
      aria-hidden="true"
    >
      <Icon className={iconDims} />
    </div>
  );
}
