import type { AppNotification, DoseRecord, Medicine } from '../types';
import { getExpiryStatus, getRefillStatus } from './scheduling';

export interface SystemNotificationPayload {
  title: string;
  body: string;
  tag: string;
  icon: string;
  badge: string;
  requireInteraction: boolean;
}

export function buildDoseNotificationPayload(dose: DoseRecord): SystemNotificationPayload {
  return {
    title: `MediCare Reminder: ${dose.medicineName}`,
    body: `${dose.dosageSummary} · Scheduled for ${dose.scheduledTime}`,
    tag: `medicare-dose-${dose.doseRecordId}`,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    requireInteraction: true,
  };
}

export function buildMissedDoseNotificationPayload(dose: DoseRecord): SystemNotificationPayload {
  return {
    title: `Missed Dose: ${dose.medicineName}`,
    body: `${dose.dosageSummary} was scheduled for ${dose.scheduledTime} (${dose.scheduledDate}).`,
    tag: `medicare-missed-${dose.doseRecordId}`,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    requireInteraction: false,
  };
}

export function collectInventoryNotifications(
  medicines: Medicine[],
  existingNotifications: AppNotification[],
  todayStr: string,
  userId: string,
  nowIso: string,
): AppNotification[] {
  const existingKeys = new Set(
    existingNotifications.map((n) => `${n.type}:${n.medicineId || ''}:${n.createdAt.slice(0, 10)}`),
  );
  const created: AppNotification[] = [];

  for (const med of medicines) {
    if (med.status !== 'active') continue;

    const refill = getRefillStatus(med.remainingQuantity, med.refillThreshold);
    if ((refill === 'low' || refill === 'empty') && !existingKeys.has(`refill:${med.medicineId}:${todayStr}`)) {
      created.push({
        notificationId: `ntf_refill_${med.medicineId}_${todayStr}`,
        userId,
        title: refill === 'empty' ? `Out of stock: ${med.medicineName}` : `Low refill stock: ${med.medicineName}`,
        message:
          refill === 'empty'
            ? 'Remaining supply reached 0. Please refill your medication.'
            : `Only ${med.remainingQuantity} remaining (alert threshold ${med.refillThreshold}).`,
        type: 'refill',
        read: false,
        medicineId: med.medicineId,
        createdAt: nowIso,
      });
    }

    const expiry = getExpiryStatus(med.expiryDate, todayStr);
    if (
      (expiry === 'expiring_soon' || expiry === 'expired') &&
      !existingKeys.has(`expiry:${med.medicineId}:${todayStr}`)
    ) {
      created.push({
        notificationId: `ntf_expiry_${med.medicineId}_${todayStr}`,
        userId,
        title:
          expiry === 'expired'
            ? `Expired medicine: ${med.medicineName}`
            : `Expiring soon: ${med.medicineName}`,
        message:
          expiry === 'expired'
            ? `Expiry date ${med.expiryDate} has passed. Replace before taking.`
            : `Expires on ${med.expiryDate}. Plan a replacement soon.`,
        type: 'expiry',
        read: false,
        medicineId: med.medicineId,
        createdAt: nowIso,
      });
    }
  }

  return created;
}

export async function dispatchSystemNotification(payload: SystemNotificationPayload): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, {
          body: payload.body,
          tag: payload.tag,
          icon: payload.icon,
          badge: payload.badge,
          requireInteraction: payload.requireInteraction,
        });
        return true;
      }
    } catch {
      // Fall back to direct Notification constructor below
    }
  }

  try {
    const notif = new Notification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      icon: payload.icon,
      requireInteraction: payload.requireInteraction,
    });
    notif.onclick = () => {
      if (typeof window !== 'undefined') {
        window.focus();
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}
