import { create } from 'zustand';
import api from '../services/api';

const STEPS = [
  { key: 'upload', label: '上传小说', icon: 'UploadOutlined' },
  { key: 'analysis', label: 'AI 分析', icon: 'RobotOutlined' },
  { key: 'episode', label: '分集', icon: 'SplitCellsOutlined' },
  { key: 'storyboard', label: '分镜', icon: 'LayoutOutlined' },
  { key: 'animation', label: '动画生成', icon: 'PlayCircleOutlined' },
  { key: 'audio', label: '配音', icon: 'SoundOutlined' },
  { key: 'compose', label: '合成', icon: 'VideoCameraOutlined' },
];

const usePipelineStore = create((set, get) => ({
  steps: STEPS,
  currentStep: null,
  progress: {}, // { [stepKey]: { status: 'done'|'active'|'pending'|'error', progress: 0, message: '' } }
  taskStatus: null,

  initPipeline: (project) => {
    const progress = {};
    const steps = STEPS.map((step, idx) => {
      const stepNum = idx + 1;
      const status =
        project.current_step > stepNum
          ? 'done'
          : project.current_step === stepNum
          ? 'active'
          : 'pending';
      progress[step.key] = { status, progress: status === 'done' ? 100 : 0, message: '' };
      return { ...step, status };
    });
    set({
      steps,
      progress,
      currentStep: steps.find((s) => s.status === 'active') || steps[0],
    });
  },

  updateStepProgress: (stepKey, data) =>
    set((s) => ({
      progress: { ...s.progress, [stepKey]: { ...s.progress[stepKey], ...data } },
    })),

  setStepStatus: (stepKey, status) =>
    set((s) => {
      const steps = s.steps.map((st) =>
        st.key === stepKey ? { ...st, status } : st
      );
      return {
        steps,
        currentStep: steps.find((s) => s.status === 'active') || null,
      };
    }),

  executeStep: async (projectId, stepKey) => {
    set((s) => ({
      progress: {
        ...s.progress,
        [stepKey]: { status: 'active', progress: 0, message: '启动中...' },
      },
    }));
    try {
      const res = await api.post(`/api/projects/${projectId}/pipeline/step`, {
        step: stepKey,
      });
      return res.data;
    } catch (err) {
      set((s) => ({
        progress: {
          ...s.progress,
          [stepKey]: {
            status: 'error',
            progress: 0,
            message: err.response?.data?.error || '执行失败',
          },
        },
      }));
      throw err;
    }
  },

  resetFromStep: async (projectId, stepKey) => {
    await api.post(`/api/projects/${projectId}/pipeline/reset`, {
      fromStep: stepKey,
    });
  },
}));

export default usePipelineStore;
