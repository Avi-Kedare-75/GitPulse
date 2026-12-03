import { Routes, Route } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AppShell from './layouts/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Overview from './pages/Overview.jsx';
import Engineering from './pages/Engineering.jsx';
import Codebase from './pages/Codebase.jsx';
import Database from './pages/Database.jsx';
import Dependencies from './pages/Dependencies.jsx';
import Reports from './pages/Reports.jsx';
import Insights from './pages/Insights.jsx';
import NotFound from './pages/NotFound.jsx';

const AppRouter = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/:repoId/overview" element={<Overview />} />
        <Route path="/:repoId/engineering" element={<Engineering />} />
        <Route path="/:repoId/codebase" element={<Codebase />} />
        <Route path="/:repoId/database" element={<Database />} />
        <Route path="/:repoId/dependencies" element={<Dependencies />} />
        <Route path="/:repoId/reports" element={<Reports />} />
        <Route path="/:repoId/insights" element={<Insights />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default AppRouter;
