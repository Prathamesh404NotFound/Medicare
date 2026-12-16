/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MediCareProvider } from './context/MediCareContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastContainer } from './components/common/ToastContainer';

import { HomePage } from './pages/Home/HomePage';
import { LoginPage } from './pages/Login/LoginPage';
import { RegisterPage } from './pages/Register/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPassword/ForgotPasswordPage';
import { OnboardingPage } from './pages/Onboarding/OnboardingPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { MedicinesPage } from './pages/Medicines/MedicinesPage';
import { MedicineFormPage } from './pages/AddMedicine/MedicineFormPage';
import { MedicineDetailPage } from './pages/Medicines/MedicineDetailPage';
import { RemindersPage } from './pages/Reminders/RemindersPage';
import { HistoryPage } from './pages/History/HistoryPage';
import { PrescriptionsPage } from './pages/Prescriptions/PrescriptionsPage';
import { HealthRecordsPage } from './pages/HealthRecords/HealthRecordsPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { CaregiverPage } from './pages/Caregiver/CaregiverPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { ContactPage } from './pages/Contact/ContactPage';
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
  if (!authReady) return null;
  if (user) {
    return <Navigate to={user.onboardingCompleted ? '/dashboard' : '/onboarding'} replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route
        path="/login"
        element={
          <GuestOnlyRoute>
            <LoginPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnlyRoute>
            <RegisterPage />
          </GuestOnlyRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/contact" element={<ContactPage />} />

      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingPage />
          </ProtectedRoute>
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
        path="/reminders"
        element={
          <ProtectedRoute>
            <RemindersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <HistoryPage />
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
          </BrowserRouter>
        </MediCareProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
