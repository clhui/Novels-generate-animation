import { Routes, Route } from 'react-router-dom';
import AppLayout from './components/Layout/AppLayout';
import Dashboard from './pages/Dashboard';
import ProjectWorkspace from './pages/ProjectWorkspace';
import AssetCenter from './pages/AssetCenter';
import ApiConfig from './pages/ApiConfig';
import VideoEditor from './pages/VideoEditor';

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/project/:id" element={<ProjectWorkspace />} />
        <Route path="/project/:id/assets" element={<AssetCenter />} />
        <Route path="/project/:id/editor" element={<VideoEditor />} />
        <Route path="/settings/api" element={<ApiConfig />} />
      </Route>
    </Routes>
  );
}
