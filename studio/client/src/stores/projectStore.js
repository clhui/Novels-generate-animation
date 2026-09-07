import { create } from 'zustand';
import { projectApi, pipelineApi, taskApi } from '../services/studioApi';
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
  lastStepError: null, // { stepKey, message } 最近一次步骤失败原因（running 被清空后仍可见，新一次进度事件到来时清除）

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
    // 进入项目时对齐服务器端的任务状态：清掉本页签卡死的 running（WS 断线会丢完成事件，按钮会被全局锁死）
    get().syncRunningFromServer();
  },

  /**
   * 以服务器 tasks 表为准同步 running：
   * - 服务器没有执行中的 pipeline 任务 → 清掉 running（典型场景：WS 断线丢了完成事件，按钮被「幽灵任务」锁灰）
   * - 有 → 重建 running（页签刚打开/刷新时恢复进度显示；首轮进度推送前 tasks.message 里存的是 step key，见 pipeline 路由）
   */
  async syncRunningFromServer() {
    const { currentProject } = get();
    if (!currentProject) return;
    try {
      const list = await taskApi.list({ projectId: currentProject.id, status: 'running', limit: 5 });
      const t = (list || []).find((x) => x.task_type === 'pipeline');
      if (!t) {
        if (get().running) set({ running: null });
        return;
      }
      set({
        running: {
          stepKey: t.message || '', // 首轮推送后 message 变为进度文案，此时靠 WS 事件更新，这里只是兜底
          projectId: currentProject.id,
          progress: t.progress || 0,
          message: t.message || '任务执行中',
          taskId: t.id,
        },
      });
    } catch { /* 静默：下次连接/加载再同步 */ }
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
    // 失败原因单独留存：running 立即清空（按钮解除占用），但 StepShell 靠 lastStepError 展示失败原因，
    // 否则失败事件一到 running 就没了，步骤页只剩「没反应」
    set({
      running: finished ? null : { ...evt, stepKey: evt.step },
      lastStepError: evt.error ? { stepKey: evt.step, message: evt.message } : null,
    });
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
    // 断线重连成功后立即对齐服务器任务状态：服务器重启/网络抖动会丢完成事件，不重同步按钮会永久锁灰
    if (evt.type === '__connected__' && evt.connected) useProjectStore.getState().syncRunningFromServer();
  });
}

/** current_step(1-8) → stepKey，越界兜底 */
export function keyForStep(currentStep) {
  const n = Math.min(Math.max(Number(currentStep) || 1, 1), STEP_KEYS.length);
  return STEP_KEYS[n - 1];
}
