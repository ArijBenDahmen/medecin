import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import AppointmentsPage from './pages/AppointmentsPage'
import PatientsPage from './pages/PatientsPage'
import PatientFilePage from './pages/PatientFilePage'
import ConsultationPage from './pages/ConsultationPage'
import FacturationPage from './pages/FacturationPage'
import DocumentsPage from './pages/DocumentsPage'
import ParametresPage from './pages/ParametresPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/rendez-vous" element={<AppointmentsPage />} />
        <Route path="/patients" element={<PatientsPage />} />
        <Route path="/patients/:id" element={<PatientFilePage />} />
        <Route path="/consultations" element={<ConsultationPage />} />
        <Route path="/facturation" element={<FacturationPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/parametres" element={<ParametresPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
