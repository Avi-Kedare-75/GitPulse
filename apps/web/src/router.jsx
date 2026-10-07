import { Routes, Route } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AppShell from './layouts/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Overview from './pages/Overview.jsx';
import Engineering from './pages/Engineering.jsx';

const AppRouter = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      
      <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/:repoId/overview" element={<Overview />} />
        <Route path="/:repoId/engineering" element={<Engineering />} />
        {/* Additional protected routes will go here */}
      </Route>
    </Routes>
  );
};

export default AppRouter;
