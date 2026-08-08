import { create } from 'zustand';
import api from '../services/api';

const useProjectStore = create((set, get) => ({
  projects: [],
  currentProject: null,
  loading: false,

  fetchProjects: async () => {
    set({ loading: true });
    try {
      const res = await api.get('/api/projects');
      set({ projects: res.data, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  fetchProject: async (id) => {
    set({ loading: true });
    try {
      const res = await api.get(`/api/projects/${id}`);
      set({ currentProject: res.data, loading: false });
      return res.data;
    } catch {
      set({ loading: false });
    }
  },

  createProject: async (data) => {
    const res = await api.post('/api/projects', data);
    set((s) => ({ projects: [res.data, ...s.projects] }));
    return res.data;
  },

  deleteProject: async (id) => {
    await api.delete(`/api/projects/${id}`);
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      currentProject: s.currentProject?.id === id ? null : s.currentProject,
    }));
  },

  updatePipelineStep: (projectId, step, status) => {
    set((s) => ({
      projects: s.projects.map((p) =>
        p.id === projectId ? { ...p, [`step_${step}`]: status } : p
      ),
      currentProject:
        s.currentProject?.id === projectId
          ? { ...s.currentProject, [`step_${step}`]: status }
          : s.currentProject,
    }));
  },
}));

export default useProjectStore;
