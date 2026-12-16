import { useState } from 'react';
import { Eye, PhoneCall, Plus, Shield, Trash2, UserPlus, X } from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import { useMediCare } from '../../context/MediCareContext';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import type { CaregiverAccess, CaregiverPermissions } from '../../types';

export function CaregiverPage() {
  const {
    emergencyContacts,
    caregivers,
    caregiverAudit,
    medicines,
    doses,
    addEmergencyContact,
    updateEmergencyContact,
    deleteEmergencyContact,
    inviteCaregiver,
    updateCaregiverPermissions,
    revokeCaregiver,
  } = useMediCare();

  const [ecName, setEcName] = useState('');
  const [ecRel, setEcRel] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecEmail, setEcEmail] = useState('');
  const [ecPrimary, setEcPrimary] = useState(false);

  const [cgName, setCgName] = useState('');
  const [cgEmail, setCgEmail] = useState('');
  const [cgRel, setCgRel] = useState('Family Caregiver');
  const [cgPerms, setCgPerms] = useState<CaregiverPermissions>({
    viewSchedule: true,
    viewDoseStatus: true,
    receiveMissedAlerts: true,
    viewAdherenceReports: false,
    includeMedicineNamesInAlerts: false,
  });

  const [previewCaregiver, setPreviewCaregiver] = useState<CaregiverAccess | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<CaregiverAccess | null>(null);

  const handleAddEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ecName.trim() || !ecPhone.trim()) return;
    addEmergencyContact({
      name: ecName.trim(),
      relationship: ecRel.trim() || 'Family',
      phone: ecPhone.trim(),
      email: ecEmail.trim() || undefined,
      isPrimary: ecPrimary,
    });
    setEcName('');
    setEcRel('');
    setEcPhone('');
    setEcEmail('');
    setEcPrimary(false);
  };

  const handleInviteCaregiver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cgName.trim() || !cgEmail.trim()) return;
    inviteCaregiver({
      name: cgName.trim(),
      email: cgEmail.trim(),
      relationship: cgRel.trim() || 'Caregiver',
      permissions: cgPerms,
    });
    setCgName('');
    setCgEmail('');
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172B3A] dark:text-slate-100">
            Emergency Contacts & Caregiver Access
          </h1>
          <p className="mt-1 text-sm text-[#738294] dark:text-slate-400">
            Explicit, permission-scoped caregiver sharing with instant revocation and audit tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Emergency Contacts */}
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <PhoneCall className="h-5 w-5 text-[#0D7377]" />
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Emergency Contacts
              </h2>
            </div>

            <form onSubmit={handleAddEmergency} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                aria-label="Emergency contact name"
                placeholder="Contact name *"
                value={ecName}
                onChange={(e) => setEcName(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="text"
                aria-label="Relationship"
                placeholder="Relationship (e.g., Spouse)"
                value={ecRel}
                onChange={(e) => setEcRel(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="tel"
                required
                aria-label="Phone number"
                placeholder="Phone number *"
                value={ecPhone}
                onChange={(e) => setEcPhone(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="email"
                aria-label="Email address optional"
                placeholder="Email (optional)"
                value={ecEmail}
                onChange={(e) => setEcEmail(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              <label className="flex items-center gap-2 text-xs text-[#4A5D70] sm:col-span-2 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={ecPrimary}
                  onChange={(e) => setEcPrimary(e.target.checked)}
                  className="rounded border-slate-300 text-[#0D7377]"
                />
                <span>Set as primary emergency contact</span>
              </label>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F] sm:col-span-2"
              >
                <Plus className="h-4 w-4" />
                <span>Add Emergency Contact</span>
              </button>
            </form>

            <div className="divide-y divide-[#E8EDF2] dark:divide-slate-800">
              {emergencyContacts.length === 0 ? (
                <p className="py-4 text-xs text-[#738294]">No emergency contacts added yet.</p>
              ) : (
                emergencyContacts.map((ec) => (
                  <div key={ec.contactId} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                        {ec.name}{' '}
                        {ec.isPrimary && (
                          <span className="ml-1 text-xs font-semibold text-[#0D7377] dark:text-teal-400">
                            · Primary
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#738294]">
                        {ec.relationship} · <span className="font-mono">{ec.phone}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!ec.isPrimary && (
                        <button
                          type="button"
                          onClick={() => updateEmergencyContact(ec.contactId, { isPrimary: true })}
                          className="text-xs font-medium text-[#0D7377] hover:underline"
                        >
                          Make Primary
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteEmergencyContact(ec.contactId)}
                        aria-label={`Remove ${ec.name}`}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Invite Caregiver */}
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2.5">
              <UserPlus className="h-5 w-5 text-[#0D7377]" />
              <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
                Invite Family Caregiver
              </h2>
            </div>

            <form onSubmit={handleInviteCaregiver} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  aria-label="Caregiver name"
                  placeholder="Caregiver full name *"
                  value={cgName}
                  onChange={(e) => setCgName(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <input
                  type="email"
                  required
                  aria-label="Caregiver email"
                  placeholder="Caregiver email *"
                  value={cgEmail}
                  onChange={(e) => setCgEmail(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <input
                type="text"
                aria-label="Caregiver relationship"
                placeholder="Relationship"
                value={cgRel}
                onChange={(e) => setCgRel(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#E8EDF2] px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />

              <div className="rounded-xl border border-[#E8EDF2] bg-[#F7F9FC] p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-800/60">
                <p className="text-xs font-semibold text-[#172B3A] dark:text-slate-100">
                  Explicit Permissions Granted
                </p>
                {[
                  { key: 'viewSchedule', label: 'View permitted medicine schedules' },
                  { key: 'viewDoseStatus', label: 'View dose completion status' },
                  { key: 'receiveMissedAlerts', label: 'Receive missed-dose alerts' },
                  { key: 'viewAdherenceReports', label: 'View adherence summary reports' },
                  {
                    key: 'includeMedicineNamesInAlerts',
                    label: 'Include medicine names in missed-dose alerts (sensitive)',
                  },
                ].map((perm) => (
                  <label key={perm.key} className="flex items-center gap-2 text-xs text-[#4A5D70] dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={cgPerms[perm.key as keyof CaregiverPermissions]}
                      onChange={(e) =>
                        setCgPerms((prev) => ({ ...prev, [perm.key]: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-[#0D7377]"
                    />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A5C5F]"
              >
                <Shield className="h-4 w-4" />
                <span>Generate Caregiver Invite</span>
              </button>
            </form>
          </section>
        </div>

        {/* Active & Revoked Caregivers */}
        <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
            Authorized Caregivers
          </h2>
          {caregivers.length === 0 ? (
            <p className="mt-3 text-xs text-[#738294]">No caregivers invited yet.</p>
          ) : (
            <div className="mt-4 space-y-4">
              {caregivers.map((cg) => (
                <div
                  key={cg.caregiverId}
                  className="rounded-xl border border-[#E8EDF2] p-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-display text-sm font-semibold text-[#172B3A] dark:text-slate-100">
                        {cg.name}{' '}
                        <span
                          className={`ml-1.5 text-xs font-semibold ${
                            cg.status === 'active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          · {cg.status === 'active' ? 'Active' : 'Revoked'}
                        </span>
                      </p>
                      <p className="text-xs text-[#738294]">
                        {cg.email} · {cg.relationship} · Invite code:{' '}
                        <span className="font-mono font-semibold">{cg.inviteCode}</span>
                      </p>
                    </div>

                    {cg.status === 'active' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewCaregiver(cg)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E8EDF2] px-3 py-1.5 text-xs font-semibold text-[#0D7377] hover:bg-slate-50 dark:border-slate-700 dark:text-teal-400"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRevokeTarget(cg)}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                        >
                          Revoke Access
                        </button>
                      </div>
                    )}
                  </div>

                  {cg.status === 'active' && (
                    <div className="mt-3 flex flex-wrap gap-4 border-t border-[#E8EDF2] pt-3 text-xs dark:border-slate-800">
                      {(
                        [
                          ['viewSchedule', 'View Schedule'],
                          ['viewDoseStatus', 'Dose Status'],
                          ['receiveMissedAlerts', 'Missed Alerts'],
                          ['viewAdherenceReports', 'Adherence Reports'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <label key={k} className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={Boolean(cg.permissions?.[k])}
                            onChange={(e) =>
                              updateCaregiverPermissions(cg.caregiverId, {
                                ...cg.permissions,
                                [k]: e.target.checked,
                              })
                            }
                            className="rounded border-slate-300 text-[#0D7377]"
                          />
                          <span>{lbl}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Permission Audit Log */}
        {caregiverAudit.length > 0 && (
          <section className="rounded-2xl border border-[#E8EDF2] bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold text-[#172B3A] dark:text-slate-100">
              Permission & Access Audit Log
            </h2>
            <div className="mt-3 divide-y divide-[#E8EDF2] text-xs dark:divide-slate-800">
              {caregiverAudit.slice(0, 10).map((entry) => (
                <div key={entry.auditId} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <span>
                    <strong>{entry.caregiverName}</strong> — {entry.action}
                  </span>
                  <span className="font-mono text-[#738294]">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Caregiver View Preview Modal */}
      {previewCaregiver && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E8EDF2] bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-[#E8EDF2] pb-3 dark:border-slate-800">
              <div>
                <h3 className="font-display text-base font-semibold">
                  Caregiver Portal Preview ({previewCaregiver.name})
                </h3>
                <p className="text-xs text-[#738294]">
                  Shows only data explicitly permitted by your settings
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewCaregiver(null)}
                aria-label="Close caregiver preview"
                className="rounded-lg p-1.5 text-[#738294]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {previewCaregiver.permissions?.viewSchedule ? (
                <div>
                  <p className="text-xs font-semibold text-[#0D7377]">Permitted Active Schedule</p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#4A5D70] dark:text-slate-300">
                    {medicines
                      .filter((m) => m.status === 'active')
                      .map((m) => (
                        <li key={m.medicineId}>
                          {m.medicineName} · {(m.reminderTimes || []).join(', ') || '—'}
                        </li>
                      ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-[#738294]">Schedule visibility is disabled for this caregiver.</p>
              )}

              {previewCaregiver.permissions?.viewDoseStatus && (
                <div>
                  <p className="text-xs font-semibold text-[#0D7377]">Recent Dose Statuses</p>
                  <p className="mt-1 text-xs text-[#4A5D70] dark:text-slate-300">
                    Taken: {doses.filter((d) => d.status === 'taken').length} · Missed:{' '}
                    {doses.filter((d) => d.status === 'missed').length}
                  </p>
                </div>
              )}

              <p className="rounded-xl bg-[#F7F9FC] p-3 text-xs text-[#738294] dark:bg-slate-800">
                Prescriptions and private health readings are never exposed to caregivers by default.
              </p>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(revokeTarget)}
        title={`Revoke access for ${revokeTarget?.name}?`}
        description="They will immediately lose access to your schedule, status updates, and missed-dose alerts."
        confirmLabel="Revoke Access"
        destructive
        onCancel={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) revokeCaregiver(revokeTarget.caregiverId);
          setRevokeTarget(null);
        }}
      />
    </AppLayout>
  );
}
