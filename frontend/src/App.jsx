import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute, { PublicOnlyRoute } from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';
import AppLayout from './components/layout/AppLayout';
import { PageLoader } from './components/common/Loading';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'));
const TestCasesPage = lazy(() => import('./pages/TestCasesPage'));
const TestCaseDetailPage = lazy(() => import('./pages/TestCaseDetailPage'));
const TestCaseFormPage = lazy(() => import('./pages/TestCaseFormPage'));
const SuitesPage = lazy(() => import('./pages/SuitesPage'));
const SuiteDetailPage = lazy(() => import('./pages/SuiteDetailPage'));

const ExecutionsPage = lazy(() => import('./pages/ExecutionsPage'));
const ExecutionDetailPage = lazy(() => import('./pages/ExecutionDetailPage'));
const RunDetailPage = lazy(() => import('./pages/RunDetailPage'));
const MyAssignmentsPage = lazy(() => import('./pages/MyAssignmentsPage'));

const DefectsPage = lazy(() => import('./pages/DefectsPage'));
const UsersPage = lazy(() => import('./pages/UsersPage'));
const ForbiddenPage = lazy(() => import('./pages/ForbiddenPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export default function App() {
  return (
    <Suspense fallback={<PageLoader label="Loading page…" />}>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <RegisterPage />
            </PublicOnlyRoute>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route
            path="analytics"
            element={
              <RoleRoute permission="viewAnalytics">
                <AnalyticsPage />
              </RoleRoute>
            }
          />
          <Route
            path="projects"
            element={
              <RoleRoute permission="viewProjects">
                <ProjectsPage />
              </RoleRoute>
            }
          />
          <Route
            path="projects/:id"
            element={
              <RoleRoute permission="viewProjects">
                <ProjectDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="testcases"
            element={
              <RoleRoute permission="viewTestCases">
                <TestCasesPage />
              </RoleRoute>
            }
          />
          <Route
            path="testcases/new"
            element={
              <RoleRoute permission="manageTestCases">
                <TestCaseFormPage />
              </RoleRoute>
            }
          />
          <Route
            path="testcases/:id"
            element={
              <RoleRoute permission="viewTestCases">
                <TestCaseDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="testcases/:id/edit"
            element={
              <RoleRoute permission="manageTestCases">
                <TestCaseFormPage />
              </RoleRoute>
            }
          />
          <Route
            path="suites"
            element={
              <RoleRoute permission="viewTestCases">
                <SuitesPage />
              </RoleRoute>
            }
          />
          <Route
            path="suites/:id"
            element={
              <RoleRoute permission="viewTestCases">
                <SuiteDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="executions"
            element={
              <RoleRoute permission="viewTestCases">
                <ExecutionsPage />
              </RoleRoute>
            }
          />
          <Route
            path="executions/:id"
            element={
              <RoleRoute permission="viewTestCases">
                <ExecutionDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="runs/:runId"
            element={
              <RoleRoute permission="viewTestCases">
                <RunDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="my-assignments"
            element={
              <RoleRoute permission="executeTests">
                <MyAssignmentsPage />
              </RoleRoute>
            }
          />
          <Route
            path="defects"
            element={
              <RoleRoute permission="viewTestCases">
                <DefectsPage />
              </RoleRoute>
            }
          />
          <Route
            path="users"
            element={
              <RoleRoute permission="manageUsers">
                <UsersPage />
              </RoleRoute>
            }
          />
          <Route path="forbidden" element={<ForbiddenPage />} />
          <Route path="404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
