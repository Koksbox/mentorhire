import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import { useAuth } from "./auth";
import LoginPage from "./pages/LoginPage";
import LandingPage from "./pages/public/LandingPage";
import RegisterPage from "./pages/public/RegisterPage";
import PasswordResetPage from "./pages/public/PasswordResetPage";
import ErrorPage from "./pages/public/ErrorPage";
import LegalPage from "./pages/public/LegalPage";

import CompanyDashboard from "./pages/company/CompanyDashboard";
import CompanyRequests from "./pages/company/CompanyRequests";
import CompanyRequestForm from "./pages/company/CompanyRequestForm";
import CompanyMatch from "./pages/company/CompanyMatch";
import CompanyContracts from "./pages/company/CompanyContracts";
import CompanyAnalytics from "./pages/company/CompanyAnalytics";
import CompanyCandidates from "./pages/company/CompanyCandidates";
import CompanyCandidate from "./pages/company/CompanyCandidate";
import CompanyProfile from "./pages/company/CompanyProfile";
import CompanyLeads from "./pages/company/CompanyLeads";

import MentorDashboard from "./pages/mentor/MentorDashboard";
import MentorRequests from "./pages/mentor/MentorRequests";
import MentorContracts from "./pages/mentor/MentorContracts";
import MentorStudents from "./pages/mentor/MentorStudents";
import MentorTeaching from "./pages/mentor/MentorTeaching";
import MentorEarnings from "./pages/mentor/MentorEarnings";
import MentorProfile from "./pages/mentor/MentorProfile";

import StudentDashboard from "./pages/student/StudentDashboard";
import StudentOpportunities from "./pages/student/StudentOpportunities";
import StudentApply from "./pages/student/StudentApply";
import StudentApplications from "./pages/student/StudentApplications";
import StudentLearning from "./pages/student/StudentLearning";
import StudentCareer from "./pages/student/StudentCareer";
import StudentProfile from "./pages/student/StudentProfile";
import StudentCompanies from "./pages/student/StudentCompanies";

import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminSkills from "./pages/admin/AdminSkills";
import AdminLedger from "./pages/admin/AdminLedger";
import AdminDisputes from "./pages/admin/AdminDisputes";
import AdminCancellations from "./pages/admin/AdminCancellations";
import AdminGmv from "./pages/admin/AdminGmv";
import AdminProfile from "./pages/admin/AdminProfile";

import DocumentsPage from "./pages/shared/DocumentsPage";
import FaqPage from "./pages/shared/FaqPage";
import SkillsPage from "./pages/shared/SkillsPage";
import NotificationsPage from "./pages/shared/NotificationsPage";
import ContractDetail from "./pages/shared/ContractDetail";

function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot-screen">Загрузка MentorHire…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to="/403" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/password-reset" element={<PasswordResetPage />} />
      <Route path="/legal/:slug" element={<LegalPage />} />
      <Route path="/403" element={<ErrorPage code={403} />} />
      <Route path="/404" element={<ErrorPage code={404} />} />
      <Route path="/500" element={<ErrorPage code={500} />} />

      <Route
        path="/company"
        element={
          <Guard role="company">
            <AppShell role="company" />
          </Guard>
        }
      >
        <Route index element={<CompanyDashboard />} />
        <Route path="requests" element={<CompanyRequests />} />
        <Route path="requests/new" element={<CompanyRequestForm />} />
        <Route path="requests/:id/edit" element={<CompanyRequestForm />} />
        <Route path="requests/:id" element={<CompanyMatch />} />
        <Route path="requests/:id/match" element={<CompanyMatch />} />
        <Route path="contracts" element={<CompanyContracts />} />
        <Route path="contracts/:id" element={<ContractDetail role="company" />} />
        <Route path="candidates" element={<CompanyCandidates />} />
        <Route path="candidates/:id" element={<CompanyCandidate />} />
        <Route path="analytics" element={<CompanyAnalytics />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Компания" />} />
        <Route path="documents/:id" element={<DocumentsPage roleLabel="Компания" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="faq" element={<FaqPage audience="company" title="FAQ для компании" />} />
        <Route path="leads" element={<CompanyLeads />} />
        <Route path="profile" element={<CompanyProfile />} />
      </Route>

      <Route
        path="/mentor"
        element={
          <Guard role="mentor">
            <AppShell role="mentor" />
          </Guard>
        }
      >
        <Route index element={<MentorDashboard />} />
        <Route path="skills" element={<SkillsPage role="mentor" />} />
        <Route path="requests" element={<MentorRequests />} />
        <Route path="contracts" element={<MentorContracts />} />
        <Route path="contracts/:id" element={<ContractDetail role="mentor" />} />
        <Route path="contracts/:id/students" element={<MentorStudents />} />
        <Route path="students" element={<MentorStudents />} />
        <Route path="enrollments" element={<MentorTeaching />} />
        <Route path="enrollments/:id" element={<MentorTeaching />} />
        <Route path="teaching" element={<Navigate to="/mentor/enrollments" replace />} />
        <Route path="analytics" element={<MentorEarnings />} />
        <Route path="earnings" element={<Navigate to="/mentor/analytics" replace />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Ментор" />} />
        <Route path="documents/:id" element={<DocumentsPage roleLabel="Ментор" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="faq" element={<FaqPage audience="mentor" title="FAQ для ментора" />} />
        <Route path="profile" element={<MentorProfile />} />
      </Route>

      <Route
        path="/student"
        element={
          <Guard role="student">
            <AppShell role="student" />
          </Guard>
        }
      >
        <Route index element={<StudentDashboard />} />
        <Route path="skills" element={<SkillsPage role="student" />} />
        <Route path="contracts" element={<StudentOpportunities />} />
        <Route path="contracts/:id" element={<StudentApply />} />
        <Route path="opportunities" element={<Navigate to="/student/contracts" replace />} />
        <Route path="companies" element={<StudentCompanies />} />
        <Route path="companies/:id" element={<StudentCompanies />} />
        <Route path="applications" element={<StudentApplications />} />
        <Route path="enrollments" element={<StudentLearning />} />
        <Route path="enrollments/:id" element={<StudentLearning />} />
        <Route path="learning" element={<Navigate to="/student/enrollments" replace />} />
        <Route path="career" element={<StudentCareer />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Студент" />} />
        <Route path="documents/:id" element={<DocumentsPage roleLabel="Студент" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="faq" element={<FaqPage audience="student" title="FAQ для студента" />} />
        <Route path="profile" element={<StudentProfile />} />
      </Route>

      <Route
        path="/admin"
        element={
          <Guard role="admin">
            <AppShell role="admin" />
          </Guard>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="skills" element={<AdminSkills />} />
        <Route path="disputes" element={<AdminDisputes />} />
        <Route path="disputes/:id" element={<AdminDisputes />} />
        <Route path="cancellations" element={<AdminCancellations />} />
        <Route path="cancellations/:id" element={<AdminCancellations />} />
        <Route path="ledger" element={<AdminLedger />} />
        <Route path="analytics/gmv" element={<AdminGmv />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Админ" />} />
        <Route path="documents/:id" element={<DocumentsPage roleLabel="Админ" />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="faq" element={<FaqPage audience="admin" title="FAQ платформы" canEdit />} />
        <Route path="profile" element={<AdminProfile />} />
      </Route>

      <Route path="*" element={<ErrorPage code={404} />} />
    </Routes>
  );
}
