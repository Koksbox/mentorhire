import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import { useAuth } from "./auth";
import { ROLE_HOME } from "./navConfig";
import LoginPage from "./pages/LoginPage";

import CompanyDashboard from "./pages/company/CompanyDashboard";
import CompanyRequests from "./pages/company/CompanyRequests";
import CompanyMatch from "./pages/company/CompanyMatch";
import CompanyContracts from "./pages/company/CompanyContracts";
import CompanyCandidates from "./pages/company/CompanyCandidates";
import CompanyProfile from "./pages/company/CompanyProfile";

import MentorDashboard from "./pages/mentor/MentorDashboard";
import MentorContracts from "./pages/mentor/MentorContracts";
import MentorStudents from "./pages/mentor/MentorStudents";
import MentorTeaching from "./pages/mentor/MentorTeaching";
import MentorEarnings from "./pages/mentor/MentorEarnings";
import MentorProfile from "./pages/mentor/MentorProfile";

import StudentDashboard from "./pages/student/StudentDashboard";
import StudentOpportunities from "./pages/student/StudentOpportunities";
import StudentLearning from "./pages/student/StudentLearning";
import StudentCareer from "./pages/student/StudentCareer";
import StudentProfile from "./pages/student/StudentProfile";

import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminLedger from "./pages/admin/AdminLedger";
import AdminDisputes from "./pages/admin/AdminDisputes";

import DocumentsPage from "./pages/shared/DocumentsPage";
import FaqPage from "./pages/shared/FaqPage";

function Guard({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot-screen">Загрузка MentorHire…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role && user.role !== "admin") {
    return <Navigate to={ROLE_HOME[user.role] || "/login"} replace />;
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="boot-screen">Загрузка MentorHire…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || "/login"} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<HomeRedirect />} />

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
        <Route path="requests/:id/match" element={<CompanyMatch />} />
        <Route path="contracts" element={<CompanyContracts />} />
        <Route path="candidates" element={<CompanyCandidates />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Компания" />} />
        <Route path="faq" element={<FaqPage audience="company" title="FAQ для компании" />} />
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
        <Route path="contracts" element={<MentorContracts />} />
        <Route path="students" element={<MentorStudents />} />
        <Route path="teaching" element={<MentorTeaching />} />
        <Route path="earnings" element={<MentorEarnings />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Ментор" />} />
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
        <Route path="opportunities" element={<StudentOpportunities />} />
        <Route path="learning" element={<StudentLearning />} />
        <Route path="career" element={<StudentCareer />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Студент" />} />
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
        <Route path="ledger" element={<AdminLedger />} />
        <Route path="disputes" element={<AdminDisputes />} />
        <Route path="documents" element={<DocumentsPage roleLabel="Админ" />} />
        <Route path="faq" element={<FaqPage audience="admin" title="FAQ платформы" />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
