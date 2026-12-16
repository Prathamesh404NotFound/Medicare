/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MediCareProvider } from './context/MediCareContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastContainer } from './components/common/ToastContainer';
import { OfflineIndicator } from './components/common/OfflineIndicator';

import { AuthPage } from './pages/Auth/AuthPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { MedicinesPage } from './pages/Medicines/MedicinesPage';
import { MedicineFormPage } from './pages/AddMedicine/MedicineFormPage';
import { MedicineDetailPage } from './pages/Medicines/MedicineDetailPage';
import { PrescriptionsPage } from './pages/Prescriptions/PrescriptionsPage';
import { HealthRecordsPage } from './pages/HealthRecords/HealthRecordsPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { CaregiverPage } from './pages/Caregiver/CaregiverPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { NotFoundPage } from './pages/NotFound/NotFoundPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#0B1319]">
        <p className="text-sm text-[#738294]">Loading MediCare...</p>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#0B1319]">
        <p className="text-sm text-[#738294]">Loading MediCare...</p>
      </div>
    );
  }
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

function EntryRoute() {
  const { user, authReady } = useAuth();
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#0B1319]">
        <p className="text-sm text-[#738294]">Loading MediCare...</p>
      </div>
    );
  }
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return <AuthPage initialMode="login" />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EntryRoute />} />
      <Route
        path="/login"
        element={
          <GuestOnlyRoute>
            <AuthPage initialMode="login" />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnlyRoute>
            <AuthPage initialMode="register" />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <GuestOnlyRoute>
            <AuthPage initialMode="reset" />
          </GuestOnlyRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/medicines"
        element={
          <ProtectedRoute>
            <MedicinesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/medicines/new"
        element={
          <ProtectedRoute>
            <MedicineFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/medicines/:id"
        element={
          <ProtectedRoute>
            <MedicineDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/medicines/:id/edit"
        element={
          <ProtectedRoute>
            <MedicineFormPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/prescriptions"
        element={
          <ProtectedRoute>
            <PrescriptionsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/health"
        element={
          <ProtectedRoute>
            <HealthRecordsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <ReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/caregivers"
        element={
          <ProtectedRoute>
            <CaregiverPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      {/* Consolidated legacy route redirects */}
      <Route path="/reminders" element={<Navigate to="/settings?tab=reminders" replace />} />
      <Route path="/history" element={<Navigate to="/reports?tab=history" replace />} />
      <Route path="/onboarding" element={<Navigate to="/dashboard" replace />} />
      <Route path="/contact" element={<Navigate to="/" replace />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MediCareProvider>
          <BrowserRouter>
            <AppRoutes />
            <ToastContainer />
            <OfflineIndicator />
          </BrowserRouter>
        </MediCareProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
