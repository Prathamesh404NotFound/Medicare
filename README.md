# MediCare — Smart Medicine Reminder & Health Management Platform

MediCare is a responsive medication scheduling, dose tracking, prescription vault, health monitoring, and family caregiver coordination platform built with React, Vite, TypeScript, Tailwind CSS, Express, Recharts, and i18next.

## Technology Stack

- **Frontend:** React 19, Vite, TypeScript (TSX), Tailwind CSS v4, React Router, Lucide React, Recharts, React Hook Form, Zod, date-fns, i18next (`en`, `hi`, `mr`)
- **Backend / API Server:** Express (`server.ts`) with Vite dev middleware and `@google/genai` Interactions API (`gemini-4-carbon` with `thinking_level: "high"` for smart adherence & schedule insights)
- **Persistence:** User-scoped local browser storage (`localStorage` + Web Crypto salted SHA-256 authentication) with full Demo Mode and JSON/CSV exports. Ready for optional external Firebase configuration via `.env`.

## Folder Structure

```
src/
  assets/images/        # Generated visual assets
  components/
    common/             # BrandLogo, ConfirmModal, EmptyState, ErrorBoundary, LanguageSelector, MedicineVisual, StatusBadge, ToastContainer
    insights/           # SmartThinkingAssistant (server-side Gemini 4 Carbon high-thinking insights)
    layout/             # PublicNavbar, AppLayout, ReminderPopupModal
  constants/            # Asset paths & clearly labeled fictional Demo Mode seed generator
  context/              # AuthContext, MediCareContext
  locales/              # en, hi, mr translation.json files
  pages/                # Home, Login, Register, ForgotPassword, Onboarding, Dashboard, Medicines, AddMedicine, Reminders, History, Prescriptions, HealthRecords, Reports, Caregiver, Settings, Contact, NotFound
  services/             # User-isolated storageService
  types/                # Strongly typed TypeScript domain interfaces
  utils/                # Pure scheduling/adherence engine (with node:test suite), Web Crypto helpers, audio/speech, CSV/JSON export
server.ts               # Express server + /api/insights/analyze, /api/contact, /api/caregiver/notify
```

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env` and supply any optional credentials (`GEMINI_API_KEY` for Smart Schedule & Adherence Insights, optional `VITE_FIREBASE_*` keys, optional `VITE_SUPPORT_*` contact info).
3. **Run in development mode**
   ```bash
   npm run dev
   ```
4. **Run unit tests**
   ```bash
   npx --yes tsx --test src/utils/scheduling.test.ts
   ```
5. **Build and preview for production**
   ```bash
   npm run build
   npm run preview
   ```

## Demo Mode

Click **Try Demo Mode** on the landing page or login screen to launch an isolated fictional patient workspace pre-populated with sample medicines (Vitamin D at 8:00 AM, Paracetamol at 2:00 PM, Calcium at 9:00 PM), 14 days of dose history, sample prescriptions, health measurements, and caregiver permissions.

## Configuring Firebase, Storage, Cloud Functions & Push Notifications

Because local-first storage runs immediately without cloud setup, external Firebase services are optional. To connect a Firebase project:
1. Create a Firebase project and enable **Authentication**, **Cloud Firestore**, **Cloud Storage**, and **Cloud Messaging**.
2. Populate `VITE_FIREBASE_*` and `VITE_FIREBASE_VAPID_KEY` in `.env`.
3. Deploy user-scoped Firestore & Storage security rules isolating `users/{userId}/**` to `request.auth.uid == userId`.
4. Deploy a scheduled Cloud Function to dispatch FCM push notifications and caregiver alerts when the browser tab is closed.

## Medical & Privacy Notice

MediCare is a scheduling and personal record-keeping application. It does not provide medical diagnoses, treatment recommendations, or dosage advice.
