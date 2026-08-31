import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import AppLayout from './components/Layout/AppLayout';
import { ParamRegistryProvider } from './context/ParamRegistryContext';
import Dashboard from './pages/Dashboard';
import ProjectRedirect from './pages/ProjectRedirect';
import ProjectSteps from './pages/ProjectSteps';
import AssetCenter from './pages/AssetCenter';
import EpisodesPage from './pages/EpisodesPage';
import ApiConfigPage from './pages/ApiConfigPage';
import VideoComposePage from './pages/VideoComposePage';
import DirectorCanvas from './pages/DirectorCanvas';
import WorkflowManager from './pages/WorkflowManager';
import WorkflowWizardPage from './pages/WorkflowWizardPage';
import StrategyPage from './pages/StrategyPage';

/** 旧路由 → 新步骤路由（向后兼容） */
function EpisodesRedirect() {
  const { id } = useParams();
  return <Navigate replace to={`/project/${id}/step/episodes`} />;
}
function VideoRedirect() {
  const { id } = useParams();
  return <Navigate replace to={`/project/${id}/step/compose`} />;
}

export default function App() {
  return (
    <ParamRegistryProvider>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/project/:id" element={<ProjectRedirect />} />
          <Route path="/project/:id/step/:stepKey" element={<ProjectSteps />} />
          <Route path="/project/:id/assets" element={<AssetCenter />} />
          <Route path="/project/:id/canvas" element={<DirectorCanvas />} />
          <Route path="/project/:id/strategy" element={<StrategyPage />} />
          <Route path="/project/:id/episodes" element={<EpisodesRedirect />} />
          <Route path="/project/:id/video" element={<VideoRedirect />} />
          <Route path="/settings/api" element={<ApiConfigPage />} />
          <Route path="/settings/workflows" element={<WorkflowManager />} />
          <Route path="/settings/workflow-wizard" element={<WorkflowWizardPage />} />
        </Route>
      </Routes>
    </ParamRegistryProvider>
  );
}
