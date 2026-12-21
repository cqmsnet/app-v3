import { Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { AcceptInvitePage } from './pages/AcceptInvitePage'
import { ClassDetailPage } from './pages/ClassDetailPage'
import { ClassFormPage } from './pages/ClassFormPage'
import { ClassesPage } from './pages/ClassesPage'
import { CorrectionsPage } from './pages/CorrectionsPage'
import { CreditReconciliationPage } from './pages/CreditReconciliationPage'
import { CreditsPage } from './pages/CreditsPage'
import { MonthlyCreditsPage } from './pages/MonthlyCreditsPage'
import { DashboardPage } from './pages/DashboardPage'
import { InvoiceDetailPage } from './pages/InvoiceDetailPage'
import { InvoicesPage } from './pages/InvoicesPage'
import { PaymentReconciliationPage } from './pages/PaymentReconciliationPage'
import { PaymentsPage } from './pages/PaymentsPage'
import { PayoutDetailPage } from './pages/PayoutDetailPage'
import { PayoutFormPage } from './pages/PayoutFormPage'
import { PayoutReportPage } from './pages/PayoutReportPage'
import { PayoutsPage } from './pages/PayoutsPage'
import { MyPayoutsPage } from './pages/MyPayoutsPage'
import { ReceiptDetailPage } from './pages/ReceiptDetailPage'
import { ReceiptsPage } from './pages/ReceiptsPage'
import { FinanceReportPage } from './pages/FinanceReportPage'
import { LessonCancelPage } from './pages/LessonCancelPage'
import { LessonDetailPage } from './pages/LessonDetailPage'
import { LessonHistoryPage } from './pages/LessonHistoryPage'
import { LessonsPage } from './pages/LessonsPage'
import { LessonScorePage } from './pages/LessonScorePage'
import { LoginPage } from './pages/LoginPage'
import { BroadcastsPage } from './pages/BroadcastsPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { NotificationTemplatesPage } from './pages/NotificationTemplatesPage'
import { OperationalReportPage } from './pages/OperationalReportPage'
import { OperationsHealthPage } from './pages/OperationsHealthPage'
import { TicketDetailPage } from './pages/TicketDetailPage'
import { TicketsPage } from './pages/TicketsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PackageFormPage } from './pages/PackageFormPage'
import { PackagesPage } from './pages/PackagesPage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { PublicPayPage } from './pages/PublicPayPage'
import { PublicTeacherScorePage } from './pages/PublicTeacherScorePage'
import { PublicReceiptPage } from './pages/PublicReceiptPage'
import { ReportsPage } from './pages/ReportsPage'
import { StudentDetailPage } from './pages/StudentDetailPage'
import { StudentFormPage } from './pages/StudentFormPage'
import { StudentsPage } from './pages/StudentsPage'
import { TeacherDetailPage } from './pages/TeacherDetailPage'
import { TeacherFormPage } from './pages/TeacherFormPage'
import { TeacherSchedulePage } from './pages/TeacherSchedulePage'
import { TeacherTutorialPage } from './pages/TeacherTutorialPage'
import { TeachersPage } from './pages/TeachersPage'
import { WelcomePage } from './pages/WelcomePage'

export function App() {
  return (
    <Routes>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />
      <Route path="/tutorials/guru" element={<TeacherTutorialPage />} />
      <Route path="/pay/:token" element={<PublicPayPage />} />
      <Route path="/teacher-score/:token" element={<PublicTeacherScorePage />} />
      <Route path="/r/:token" element={<PublicReceiptPage />} />

      <Route element={<AppShell />}>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="student/new" element={<StudentFormPage />} />
        <Route path="student/:uuid" element={<StudentDetailPage />} />
        <Route path="student/:uuid/edit" element={<StudentFormPage />} />
        <Route path="teachers" element={<TeachersPage />} />
        <Route path="teacher/new" element={<TeacherFormPage />} />
        <Route path="teacher/:uuid" element={<TeacherDetailPage />} />
        <Route path="teacher/:uuid/edit" element={<TeacherFormPage />} />
        <Route
          path="teacher/:uuid/schedule"
          element={<TeacherSchedulePage />}
        />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="class/new" element={<ClassFormPage />} />
        <Route path="class/:uuid" element={<ClassDetailPage />} />
        <Route path="lessons" element={<LessonsPage />} />
        <Route path="lesson/cancel" element={<LessonCancelPage />} />
        <Route path="lesson/:uuid" element={<LessonDetailPage />} />
        <Route path="lessons/history" element={<LessonHistoryPage />} />
        <Route path="lesson/score" element={<LessonScorePage />} />
        <Route path="corrections" element={<CorrectionsPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="invoice/:uuid" element={<InvoiceDetailPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route
          path="payments/reconciliation"
          element={<PaymentReconciliationPage />}
        />
        <Route path="receipts" element={<ReceiptsPage />} />
        <Route path="receipt/:uuid" element={<ReceiptDetailPage />} />
        <Route path="reports/finance" element={<FinanceReportPage />} />
        <Route
          path="reports/operations"
          element={<OperationalReportPage />}
        />
        <Route
          path="reports/operations-health"
          element={<OperationsHealthPage />}
        />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="ticket/:uuid" element={<TicketDetailPage />} />
        <Route path="payouts" element={<PayoutsPage />} />
        <Route path="payout/new" element={<PayoutFormPage />} />
        <Route path="payouts/reports" element={<PayoutReportPage />} />
        <Route path="payout/:uuid/edit" element={<PayoutFormPage />} />
        <Route path="payout/:uuid" element={<PayoutDetailPage />} />
        <Route path="my-payouts" element={<MyPayoutsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route
          path="notifications/templates"
          element={<NotificationTemplatesPage />}
        />
        <Route
          path="notifications/broadcasts"
          element={<BroadcastsPage />}
        />
        <Route path="packages" element={<PackagesPage />} />
        <Route path="package/new" element={<PackageFormPage />} />
        <Route path="package/:code/edit" element={<PackageFormPage />} />
        <Route path="credits" element={<CreditsPage />} />
        <Route path="credits/monthly" element={<MonthlyCreditsPage />} />
        <Route
          path="credits/reconciliation"
          element={<CreditReconciliationPage />}
        />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="users" element={<PlaceholderPage />} />
        <Route path="settings" element={<PlaceholderPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
