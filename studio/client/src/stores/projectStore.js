import { create } from 'zustand';
import { projectApi, pipelineApi } from '../services/studioApi';
import { subscribe } from '../ws/wsBus';
import { STEP_KEYS } from '../components/Steps/stepConfig';

/**
 * 全局项目状态：当前项目、流水线步骤状态、进行中的步骤进度。
 * 侧边栏（StepNav/进度胶囊）在任何页面都需要这些数据，URL 参数不够。
 */
export const useProjectStore = create((set, get) => ({
  projectList: [],
  currentProject: null,
  stepStatus: [], // [{key, label, desc, step, status: 'done'|'active'|'pending'}]
  running: null, // { projectId, stepKey, progress, message, error }

  async loadProjectList() {
    try {
      const list = await projectApi.list();
      set({ projectList: list });
    } catch { /* 静默：侧边栏降级显示 */ }
  },

  async loadProject(id) {
    try {
      const [p, pipe] = await Promise.all([projectApi.get(id), pipelineApi.get(id)]);
      set({ currentProject: p, stepStatus: pipe?.steps || [] });
    } catch {
      set({ currentProject: null, stepStatus: [] });
    }
  },

  async refreshPipeline(id) {
    try {
      const pipe = await pipelineApi.get(id);
      set({ stepStatus: pipe?.steps || [] });
    } catch { /* 静默 */ }
  },

  /** 供页面手动更新项目对象（如生成改编稿后） */
  patchProject(partial) {
    const cur = get().currentProject;
    if (cur && partial) set({ currentProject: { ...cur, ...partial } });
  },

  /**
   * 应用 WS pipeline-progress 事件。
   * progress>=100 或 error 时清 running 并刷新流水线状态（current_step 是单调最大值，
   * 重跑已完成步骤不会取消完成态，刷新后侧边栏状态才正确）。
   */
  applyWsEvent(evt) {
    if (!evt || evt.type !== 'pipeline-progress') return;
    const { currentProject } = get();
    if (currentProject && evt.projectId && evt.projectId !== currentProject.id) return;
    const finished = evt.progress >= 100 || evt.error;
    set({ running: finished ? null : { ...evt } });
    if (finished && currentProject) {
      get().refreshPipeline(currentProject.id);
      // current_step 可能推进了，同步项目对象
      projectApi.get(currentProject.id).then((p) => set({ currentProject: p })).catch(() => {});
    }
  },

  clearRunning() {
    set({ running: null });
  },
}));

// ── 全局订阅：任何页面进入都保证总线 → store 的桥接 ──────────
let bridged = false;
export function bridgeWsToStore() {
  if (bridged) return;
  bridged = true;
  subscribe((evt) => {
    if (evt.type === 'pipeline-progress') useProjectStore.getState().applyWsEvent(evt);
  });
}

/** current_step(1-8) → stepKey，越界兜底 */
export function keyForStep(currentStep) {
  const n = Math.min(Math.max(Number(currentStep) || 1, 1), STEP_KEYS.length);
  return STEP_KEYS[n - 1];
}
