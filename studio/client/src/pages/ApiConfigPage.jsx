import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Card, Table, Button, Space, Tag, Typography, Modal, Form, Input, Select, InputNumber, Collapse,
  message, Popconfirm, Switch, Alert, Tooltip, Row, Col, Image, Divider, Empty, Progress, Spin,
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, EditOutlined, ThunderboltOutlined,
  ReloadOutlined, ApiOutlined, CheckCircleOutlined, CloseCircleOutlined, ToolOutlined,
  ExperimentOutlined, FieldTimeOutlined, PauseCircleOutlined, ClearOutlined, ThunderboltFilled,
} from '@ant-design/icons';
import { apiConfigApi, workflowApi, presetApi, comfyuiApi, projectApi, settingsApi } from '../services/studioApi';
import { useWebSocket } from '../hooks/useWebSocket';
import WorkflowWizard from '../components/WorkflowWizard';
import DebugParamForm from '../components/DebugParamForm';
import MultiImageInput from '../components/MultiImageInput';
import ResolutionHint from '../components/ResolutionHint';
import ResolutionSelectField from '../components/ResolutionSelectField';
import { useParamRegistry } from '../context/ParamRegistryContext';

const { Text } = Typography;

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'alibaba', label: '阿里云（通义/DashScope）' },
  { value: 'anthropic', label: 'Anthropic Claude' },
  { value: 'comfyui', label: 'ComfyUI 本地' },
  { value: 'agnes', label: 'Agnes' },
];

// 各供应商的默认 API Endpoint：用于 Endpoint 场占位提示 + 一键填充（留空则后端按供应商兜底默认地址）
const PROVIDER_ENDPOINTS = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  alibaba: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  agnes: 'https://apihub.agnes-ai.com/v1',
  comfyui: 'http://127.0.0.1:8191',
};

// 支持 OpenAI 兼容 /models 模型列表的供应商（含历史中文 model_type：阿里云/通义等）
const MODELS_PROVIDERS = ['openai', 'deepseek', 'alibaba', '阿里云', '通义', 'dashscope', 'agnes', 'anthropic'];

// 以预览文件扩展名为准判定媒体类型（兜底：上游 mediaType 曾把 .mp4 误标成 image，导致按图片渲染破图）
const extMediaTypeOf = (url) => {
  const ext = String(url || '').split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1] || '';
  if (/^(mp4|webm|mov|mkv|avi|m4v)$/i.test(ext)) return 'video';
  if (/^(mp3|wav|ogg|m4a|flac|aac|aiff)$/i.test(ext)) return 'audio';
  if (/^(png|jpe?g|webp|gif|bmp)$/i.test(ext)) return 'image';
  return '';
};
const previewMediaType = (r) => extMediaTypeOf(r?.previewUrl) || r?.mediaType;

// 从 /uploads/xxx 或 http(s) URL 里取文件名（用于占位符点名实际选中的资源）
const filenameOf = (u) => String(u || '').split('?')[0].split('/').pop() || String(u);

// 统计当前调试表单里已选的参考资源数（media_ref 槽位值可能是数组或单值），供「提示词插入已选资源占位符」用
function countSelectedMedia(vals, params) {
  let image = 0, video = 0, audio = 0;
  for (const p of params || []) {
    if (p.type !== 'media_ref') continue;
    const v = vals?.[p.key];
    const n = Array.isArray(v) ? v.length : (v ? 1 : 0);
    const m = p.media || 'image';
    if (m === 'video') video += n;
    else if (m === 'audio') audio += n;
    else image += n;
  }
  return { image, video, audio, total: image + video + audio };
}

// ComfyUI 工作流体检缓存（模块级，按 `workflowId:cap` 去重：同一配置反复开调试不重复拉）
const coverageCache = new Map();

// 过滤版调试参数控件：与 components/DebugParamForm.jsx 的 ParamControl 同构（Form.Item 的 value/onChange
// 必须转发给真实控件，否则输入不落 store）。该组件文件不便改动，此处镜像实现。
function ParamControlInline({ p, projectId, value, onChange }) {
  if (p.type === 'textarea') return <Input.TextArea rows={3} value={value} onChange={onChange} />;
  if (p.type === 'number') return <InputNumber min={p.min} max={p.max} step={p.step} style={{ width: '100%' }} value={value} onChange={onChange} />;
  if (p.type === 'enum') return <Select allowClear options={(p.enum_values || []).map((v) => ({ value: v, label: v }))} value={value} onChange={onChange} />;
  if (p.type === 'media_ref') return <MultiImageInput projectId={projectId} mediaType={p.media || 'image'} maxCount={p.maxCount || 3} value={value} onChange={onChange} />;
  return <Input placeholder={p.placeholder} value={value} onChange={onChange} />;
}

/**
 * 过滤版调试参数表单：与 DebugParamForm 同构，但仅渲染 visibleKeys 命中的参数
 *（厂商 API 按 consumed_params / ComfyUI 按有注入目标(ok=true) 的参数预过滤）。
 * visibleKeys 为 null 时等价 DebugParamForm（渲染全部 debug 参数）。
 */
function FilteredParamFields({ capKey, visibleKeys, projectId, projects = [], promptKey, promptInsert }) {
  const { paramsOf } = useParamRegistry();
  const all = paramsOf(capKey).filter((p) => (p.scope || []).includes('debug'));
  const params = visibleKeys ? all.filter((p) => visibleKeys.has(p.key)) : all;
  const hasMedia = params.some((p) => p.type === 'media_ref');
  const hasReqMedia = params.some((p) => p.type === 'media_ref' && p.required);
  const basic = params.filter((p) => p.group !== 'advanced');
  const advanced = params.filter((p) => p.group === 'advanced');

  const renderItem = (p) => {
    // 宽度/高度合并为一个「分辨率」固定选项下拉（宽度项承载，高度项跳过）
    if (p.key === 'height') return null;
    if (p.key === 'width' && params.some((x) => x.key === 'height')) {
      return (
        <Form.Item key="resolution" label="分辨率" style={{ marginBottom: 8 }}>
          <ResolutionSelectField />
        </Form.Item>
      );
    }
    // 提示词字段：允许尾部挂「插入已选资源占位符」按钮（无媒体时 promptInsert 为 null，不影响原 extra）
    const extra = p.key === promptKey && promptInsert ? <>{p.vendor_note}{promptInsert}</> : (p.vendor_note || undefined);
    return (
      <Form.Item
        key={p.key}
        name={p.key}
        label={p.label}
        rules={p.required ? [{ required: true, message: `请填写${p.label}` }] : undefined}
        extra={extra}
      >
        <ParamControlInline p={p} projectId={projectId} />
      </Form.Item>
    );
  };

  return (
    <>
      {hasMedia && (
        <Form.Item
          name="projectId"
          label="项目"
          rules={hasReqMedia ? [{ required: true, message: '请选择项目' }] : undefined}
          extra={hasReqMedia ? '参考图片/视频/音频均从该项目资产库选择' : '从资产库选图时需要（可选）'}
        >
          <Select allowClear showSearch optionFilterProp="label" placeholder="选择项目…"
            options={(projects || []).map((p) => ({ value: p.id, label: p.title }))} />
        </Form.Item>
      )}
      {basic.map(renderItem)}
      {advanced.length > 0 && (
        <Collapse ghost size="small" items={[{ key: 'adv', label: `高级参数 (${advanced.length})`, children: <>{advanced.map(renderItem)}</> }]} />
      )}
    </>
  );
}

export default function ApiConfigPage() {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [testing, setTesting] = useState({});
  const [testResults, setTestResults] = useState({});
  const [wizardOpen, setWizardOpen] = useState(false);
  const [workflows, setWorkflows] = useState([]);
  const [presets, setPresets] = useState([]);
  const [projects, setProjects] = useState([]);
  // 能力清单来自参数注册表（唯一事实源）：labelOf / byKey / paramsOf / capabilities / registry(含 mockPrompts)
  const { labelOf, byKey, paramsOf, capabilities, registry, ready: registryReady } = useParamRegistry();
  const capabilityOptions = capabilities.map((c) => ({ value: c.key, label: `${c.key} · ${c.label}` }));
  const [form] = Form.useForm();
  // ── 列表筛选 ──
  const [filterApiType, setFilterApiType] = useState('');
  const [filterProvider, setFilterProvider] = useState('');
  const [filterState, setFilterState] = useState('');
  const [filterName, setFilterName] = useState('');
  // ── 获取模型列表（OpenAI 兼容 /models） ──
  const [modelsModalOpen, setModelsModalOpen] = useState(false);
  const [modelsList, setModelsList] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsUrl, setModelsUrl] = useState('');
  // ── 调试 Modal state ──
  const [debugCfg, setDebugCfg] = useState(null);      // 当前调试的配置（null = 关闭）
  const [debugForm] = Form.useForm();
  const [debugLoading, setDebugLoading] = useState(false);
  const [debugResult, setDebugResult] = useState(null); // {success, elapsedMs, provider, mediaType, mediaUrls, previewUrl, text, logs, raw, error}
  const [debugElapsed, setDebugElapsed] = useState(0);  // 请求进行中的秒数（计时器）
  const [showAllParams, setShowAllParams] = useState(false); // 「显示全部参数」开关（默认关=按消费/注入目标过滤）
  const [debugCoverage, setDebugCoverage] = useState(undefined); // ComfyUI 工作流体检：undefined=未加载/不适用, null=非 workflow_scenario(不过滤), object=体检结果
  // ── ComfyUI 运行时控制（队列/中断/显存） ──
  const [comfyQueue, setComfyQueue] = useState(null);      // {running, pending, runningCount, pendingCount}
  const [comfyCtlLoading, setComfyCtlLoading] = useState(false);

  // 监测当前表单的供应商，决定是否显示工作流向导按钮（兼容大小写：DB 存 'ComfyUI'）
  // 注意：必须在 useCallback 之前声明（loadComfyQueue 的依赖数组引用它，TDZ 会白屏）
  const modelTypeRaw = Form.useWatch('model_type', form) || '';
  const modelType = modelTypeRaw.toLowerCase() === 'comfyui' ? 'comfyui' : modelTypeRaw;
  const apiType = Form.useWatch('api_type', form) || '';
  // 调试表单当前选中的项目（ref2va 参考资源选择器按项目加载资产）
  const debugProjectId = Form.useWatch('projectId', debugForm) || '';
  const debugWidth = Form.useWatch('width', debugForm);
  const debugHeight = Form.useWatch('height', debugForm);

  const comfyWs = useWebSocket(['comfyui-status', 'comfyui-progress', 'comfyui-executing']);
  const comfyConnected = comfyWs.connected;

  // ComfyUI 在线时加载队列
  const loadComfyQueue = useCallback(async () => {
    if (modelType !== 'comfyui') return;
    try {
      const q = await comfyuiApi.queue();
      setComfyQueue(q);
    } catch { setComfyQueue(null); }
  }, [modelType]);
  useEffect(() => { loadComfyQueue(); }, [loadComfyQueue]);

  // 队列变化/执行事件时刷新队列
  const lastComfyEvent = comfyWs.messages[comfyWs.messages.length - 1];
  useEffect(() => {
    if (lastComfyEvent?.type?.startsWith('comfyui')) loadComfyQueue();
  }, [lastComfyEvent, loadComfyQueue]);

  // 当前执行节点的实时进度（comfyui-progress：{value, max, node}，value/max 是节点内步进，如 KSampler 第 17/24 步）。
  // 取消息里最近一条 comfyui-progress；max<=1（单步/执行结束）视为无进度，不展示。
  const lastComfyProgress = useMemo(() => {
    for (let i = comfyWs.messages.length - 1; i >= 0; i--) {
      if (comfyWs.messages[i]?.type === 'comfyui-progress' && comfyWs.messages[i].max > 1) {
        return comfyWs.messages[i];
      }
    }
    return null;
  }, [comfyWs.messages]);
  const comfyProgressPct = lastComfyProgress
    ? Math.round((lastComfyProgress.value / lastComfyProgress.max) * 100)
    : 0;

  // 加载工作流列表（供列表列 + ComfyUI 配置选择器用）
  useEffect(() => {
    workflowApi.list().then(setWorkflows).catch(() => {});
  }, []);

  // 加载项目列表（ref2va 参考资源来自项目资产库）
  useEffect(() => {
    projectApi.list().then((list) => {
      setProjects(list || []);
      // 单项目时自动选中
      if (list?.length === 1) debugForm.setFieldsValue({ projectId: list[0].id });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ComfyUI 配置时加载预设列表：按当前能力的场景过滤，
  // 只显示匹配该工作流能力的参数预设（预设表无 api_type 列，经工作流 scenario_type 关联）
  useEffect(() => {
    if (modelType === 'comfyui') {
      presetApi.list({ scenario: apiType }).then(setPresets).catch(() => {});
    }
  }, [modelType, apiType]);

  // 从配置的 extra_config 提取 workflow_source，映射到工作流中文名
  const workflowNameOf = (cfg) => {
    if (!cfg || (cfg.model_type || '').toLowerCase() !== 'comfyui') return null;
    let ws = '';
    try { ws = JSON.parse(cfg.extra_config || '{}').workflow_source || ''; } catch {}
    if (!ws) return '默认模板';
    const w = workflows.find((x) => x.id === ws);
    return w ? w.name : (ws.slice(0, 12) + '…');
  };

  // 该能力已启用配置（is_default 优先、创建先后排序，★ = 默认档）：
  // 仅用于调试弹窗展示。后端路由只认第一条（默认档），失败即报错，不自动切换。
  const failoverChainOf = (apiType) => {
    const extraModel = (cfg) => {
      try { return JSON.parse(cfg.extra_config || '{}').model || ''; } catch { return ''; }
    };
    const labelOf = (cfg) => {
      if ((cfg.model_type || '').toLowerCase() === 'comfyui') {
        const wf = workflowNameOf(cfg);
        let ckpt = '';
        try { ckpt = JSON.parse(cfg.extra_config || '{}').ckpt_name || ''; } catch {}
        return [wf, ckpt].filter(Boolean).join(' · ') || 'ComfyUI';
      }
      return extraModel(cfg) || cfg.model_type || cfg.name || '';
    };
    return (configs || [])
      .filter((c) => c.api_type === apiType && c.enabled === 1)
      .sort((a, b) => (b.is_default === 1 ? 1 : 0) - (a.is_default === 1 ? 1 : 0) || String(a.created_at).localeCompare(String(b.created_at)))
      .map((c, i) => `${i === 0 ? '★ ' : ''}${c.name} (${labelOf(c)})`);
  };

  const applyWizardConfig = (extraConfig) => {
    // 把向导生成的配置合并进 extra_json 文本框
    try {
      let existing = {};
      const cur = form.getFieldValue('extra_json');
      if (cur && cur.trim()) existing = JSON.parse(cur);
      const merged = { ...existing, ...extraConfig };
      form.setFieldsValue({ extra_json: JSON.stringify(merged, null, 2) });
      message.success('已应用工作流配置到 extra_config');
    } catch (e) {
      message.error('合并配置失败: ' + e.message);
    }
  };

  // 选择预设：把预设的参数 + 工作流应用到 extra_config
  const applyPreset = (preset) => {
    if (!preset) return;
    const { workflowId, parameters = {}, nodeMapping = {} } = preset;
    // 把逻辑参数 + nodeMapping 转成节点 overrides
    const overrides = {};
    Object.entries(nodeMapping).forEach(([field, m]) => {
      if (m?.nodeId && parameters[field] !== undefined) {
        if (!overrides[m.nodeId]) overrides[m.nodeId] = {};
        overrides[m.nodeId][m.fieldName || field] = parameters[field];
      }
    });
    const extraConfig = { workflow_source: workflowId };
    if (Object.keys(overrides).length) extraConfig.overrides = overrides;
    if (parameters.steps !== undefined) extraConfig.steps = parameters.steps;
    if (parameters.cfg !== undefined) extraConfig.cfg_scale = parameters.cfg;
    if (parameters.ckpt_name !== undefined) extraConfig.ckpt_name = parameters.ckpt_name;
    applyWizardConfig(extraConfig);
  };

  // 选择工作流：只设置 workflow_source
  const applyWorkflow = (workflowId) => {
    if (!workflowId) return;
    applyWizardConfig({ workflow_source: workflowId });
  };

  const load = async () => {
    setLoading(true);
    try {
      setConfigs(await apiConfigApi.list());
    } catch (e) {
      message.error(e.message || '加载配置失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // 打开调试配置时拉取 ComfyUI 工作流体检（仅 comfyui 且有 workflow_source；模块级缓存按 workflowId:cap 去重）。
  // 端点返回 supported:false（非 workflow_scenario 能力）→ null（不做参数过滤）；异常 → undefined（同上）。
  useEffect(() => {
    setDebugCoverage(undefined);
    setShowAllParams(false);
    if (!debugCfg) return;
    if ((debugCfg.model_type || '').toLowerCase() !== 'comfyui') return;
    let ws = '';
    try { ws = JSON.parse(debugCfg.extra_config || '{}').workflow_source || ''; } catch {}
    if (!ws) return;
    const cacheKey = `${ws}:${debugCfg.api_type}`;
    if (coverageCache.has(cacheKey)) { setDebugCoverage(coverageCache.get(cacheKey)); return; }
    let alive = true;
    workflowApi.workflowCoverage(ws, debugCfg.api_type)
      .then((res) => {
        const cov = res?.supported === false ? null : res;
        coverageCache.set(cacheKey, cov);
        if (alive) setDebugCoverage(cov);
      })
      .catch(() => { if (alive) setDebugCoverage(undefined); });
    return () => { alive = false; };
  }, [debugCfg]);

  // 耗时计时器：请求进行中每秒刷新，结束/出错时清除（debugLoading 置 false 触发 cleanup）
  useEffect(() => {
    if (!debugLoading) return;
    setDebugElapsed(0);
    const t0 = Date.now();
    const timer = setInterval(() => setDebugElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [debugLoading]);

  const openEdit = (cfg) => {
    setEditing(cfg);
    let extra = {};
    try { extra = JSON.parse(cfg.extra_config || '{}'); } catch {}
    form.setFieldsValue({
      ...cfg, ...extra, extra_json: JSON.stringify(extra, null, 2),
      comfyui_source: extra.workflow_source || undefined,
    });
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ api_type: 'text2text', model_type: 'alibaba', enabled: 1, comfyui_source: undefined });
    setModalOpen(true);
  };

  // 快速填充：从全局 comfyui_endpoint 设置一键填入（配置 ComfyUI 时省去手敲地址）
  const fillComfyEndpoint = async () => {
    try {
      const r = await settingsApi.get('comfyui_endpoint');
      const v = r?.value || '';
      if (!v) { message.warning('全局未设置 ComfyUI 地址（comfyui_endpoint），请先在全局设置中配置'); return; }
      form.setFieldsValue({ endpoint: v });
      message.success(`已填入 ${v}`);
    } catch (e) {
      message.error('读取全局 ComfyUI 地址失败: ' + (e.message || ''));
    }
  };

  // 获取模型列表（OpenAI 兼容 /models，DeepSeek/OpenAI 等）：按当前表单 endpoint+key 拉取
  const loadModels = async () => {
    const v = form.getFieldsValue();
    if (!v.api_key) { message.warning('请先填写 API Key'); return; }
    setModelsLoading(true);
    try {
      const r = await apiConfigApi.models({ model_type: v.model_type, endpoint: v.endpoint || '', api_key: v.api_key });
      if (!r.success) throw new Error(r.error || '获取失败');
      setModelsList(r.models || []);
      setModelsUrl(r.url || '');
      setModelsModalOpen(true);
      if (!(r.models || []).length) message.info(`接口返回空列表：${r.url || ''}`);
    } catch (e) {
      message.error('获取模型列表失败: ' + (e.message || ''));
    } finally {
      setModelsLoading(false);
    }
  };

  // 把选中的模型 id 合并进 extra_config（保留已有键）
  const applyModel = (id) => {
    try {
      const cur = form.getFieldValue('extra_json');
      const extra = cur && cur.trim() ? JSON.parse(cur) : {};
      extra.model = id;
      form.setFieldsValue({ extra_json: JSON.stringify(extra, null, 2) });
      message.success(`已设置 model=${id}`);
      setModelsModalOpen(false);
    } catch (e) {
      message.error('合并 model 失败: ' + e.message);
    }
  };

  // 编辑 extra_json 后同步下拉选择器
  const onExtraJsonChange = (val) => {
    try {
      const extra = JSON.parse(val || '{}');
      if (extra.workflow_source !== form.getFieldValue('comfyui_source')) {
        form.setFieldsValue({ comfyui_source: extra.workflow_source || undefined });
      }
      if ((extra.api_style || 'auto') !== (form.getFieldValue('api_style') || 'auto')) {
        form.setFieldsValue({ api_style: extra.api_style || 'auto' });
      }
    } catch {}
  };

  // 从下拉选择工作流：更新 comfyui_source 并合并进 extra_json
  const onComfyuiSourceChange = (workflowId) => {
    if (!workflowId) return;
    applyWizardConfig({ workflow_source: workflowId });
  };

  // API 规范（api_style）选择：合并进 extra_json；auto/空则移除该键
  const onApiStyleChange = (style) => {
    try {
      const cur = form.getFieldValue('extra_json');
      const extra = cur && cur.trim() ? JSON.parse(cur) : {};
      if (style && style !== 'auto') extra.api_style = style;
      else delete extra.api_style;
      form.setFieldsValue({ extra_json: JSON.stringify(extra, null, 2) });
    } catch (e) {
      message.error('更新 api_style 失败: ' + e.message);
    }
  };

  const onSave = async () => {
    const values = await form.validateFields();
    let extra = {};
    if (values.extra_json) {
      try { extra = JSON.parse(values.extra_json); } catch { message.error('extra_config 不是合法 JSON'); return; }
    }
    const payload = {
      name: values.name,
      api_type: values.api_type,
      model_type: values.model_type,
      endpoint: values.endpoint || '',
      api_key: values.api_key || '',
      secret_key: values.secret_key || '',
      extra_config: extra,
      enabled: values.enabled ? 1 : 0,
    };
    try {
      if (editing) {
        await apiConfigApi.update(editing.id, payload);
        message.success('已更新');
      } else {
        await apiConfigApi.create(payload);
        message.success('已创建');
      }
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  const onDelete = async (cfgId) => {
    try {
      await apiConfigApi.remove(cfgId);
      message.success('已删除');
      load();
    } catch (e) {
      message.error(e.message || '删除失败');
    }
  };

  // 快速连通测试（行内小按钮，保留）
  const onTest = async (cfg) => {
    setTesting((prev) => ({ ...prev, [cfg.id]: true }));
    setTestResults((prev) => ({ ...prev, [cfg.id]: null }));
    try {
      const res = await apiConfigApi.test({
        api_type: cfg.api_type,
        model_type: cfg.model_type,
        endpoint: cfg.endpoint,
        api_key: cfg.api_key,
        extra_config: cfg.extra_config,
      });
      setTestResults((prev) => ({ ...prev, [cfg.id]: res }));
      if (res.success) message.success('连接正常');
      else message.error(res.error || '连接失败');
    } catch (e) {
      setTestResults((prev) => ({ ...prev, [cfg.id]: { success: false, error: e.message } }));
      message.error(e.message || '连接失败');
    } finally {
      setTesting((prev) => ({ ...prev, [cfg.id]: false }));
    }
  };

  // 打开调试 Modal：按能力从注册表取 debug 参数 default 预填
  const openDebug = (cfg) => {
    setDebugCfg(cfg);
    setDebugResult(null);
    const defaults = {};
    paramsOf(cfg.api_type)
      .filter((p) => (p.scope || []).includes('debug'))
      .forEach((p) => {
        // F12/F9：steps/cfg/seed 不预填注册表默认（24/6.5 对 turbo 是错误基线；seed 留空=工作流值）
        if (['steps', 'cfg', 'seed'].includes(p.key)) return;
        if (p.default !== undefined && p.default !== null && p.default !== '') defaults[p.key] = p.default;
      });
    // 宽高优先用配置里已保存的值（如 Agnes 的 1K），避免硬编码默认被供应商拒绝；
    // 存量 extra_config 里的 size/resolution（'W*H' / '1K' / '720P' 档位）换算成宽高数值对
    if (cfg.api_type === 'text2image' || cfg.api_type === 'image2image') {
      try {
        const ex = JSON.parse(cfg.extra_config || '{}');
        const legacy = ex.size || ex.resolution;
        if (legacy) {
          const m = String(legacy).match(/^(\d+)\s*[*x×]\s*(\d+)$/i);
          if (m) {
            if (defaults.width == null) defaults.width = Number(m[1]);
            if (defaults.height == null) defaults.height = Number(m[2]);
          } else {
            const TIER = { '1K': [1024, 1024], '2K': [2048, 2048], '4K': [4096, 4096], '480P': [832, 480], '720P': [1280, 720], '1080P': [1920, 1088] };
            const t = TIER[String(legacy).toUpperCase()];
            if (t) {
              if (defaults.width == null) defaults.width = t[0];
              if (defaults.height == null) defaults.height = t[1];
            }
          }
        }
      } catch {}
    }
    // mock 预填：注册表示例提示词（mockPrompts，与后端 debug 空参兜底同一源）填文本类参数——
    // 仅当当前值为空时生效（不覆盖用户输入）；extra_config 里已保存的值优先于 mock。
    // text2text 取 user、text2voice 取 text、其余能力取 prompt（按参数表文本键判定）
    const mockPrompts = registry?.mockPrompts || {};
    const mock = cfg.api_type ? mockPrompts[cfg.api_type] : '';
    if (mock) {
      // 文本类参数预填：对象形态（如 text2song 的 {prompt, lyrics}）逐个填，字符串形态填首个文本键。
      const fill = (key) => {
        if (key && !defaults[key] && !debugForm.getFieldValue(key)) {
          let saved = '';
          try { saved = JSON.parse(cfg.extra_config || '{}')[key] || ''; } catch {}
          defaults[key] = saved || (typeof mock === 'object' ? mock[key] : mock);
        }
      };
      if (typeof mock === 'object') {
        for (const key of Object.keys(mock)) fill(key);
      } else {
        fill(['prompt', 'user', 'text'].find((k) => paramsOf(cfg.api_type).some((p) => p.key === k)));
      }
    }
    debugForm.setFieldsValue(defaults);
  };

  // 执行调试调用
  const runDebug = async () => {
    if (!debugCfg) return;
    // getFieldsValue(true)：取整个 store（含 Collapse 未挂载的高级参数）；
    // 无参版只返回已挂载注册字段，曾出现用户输入丢失。
    const values = debugForm.getFieldsValue(true);
    const registered = debugForm.getFieldsValue();
    // 后端负责参数规范键清洗 + ref2va/image2video 槽位聚合；前端只传槽位字段（剔除 projectId 前端辅助字段）
    const { projectId, ...params } = values;
    setDebugLoading(true);
    setDebugResult(null);
    try {
      const res = await apiConfigApi.debug({
        api_type: debugCfg.api_type,
        model_type: debugCfg.model_type,
        endpoint: debugCfg.endpoint,
        api_key: debugCfg.api_key,
        secret_key: debugCfg.secret_key,
        extra_config: debugCfg.extra_config,
        params,
        diag: { promptInStore: values.prompt ?? null, promptInRegistered: registered.prompt ?? null },
      });
      setDebugResult(res);
      if (res.success) message.success(`调试成功（${(res.elapsedMs / 1000).toFixed(1)}s）`);
      else message.error(res.error || '调试失败');
    } catch (e) {
      setDebugResult({ success: false, error: e.message || '调试调用失败', logs: [], raw: [] });
      message.error(e.message || '调试调用失败');
    } finally {
      setDebugLoading(false);
    }
  };

  // 当前调试能力的文本类参数键（prompt / user / text——决定占位符插入目标）与 debug 范围参数表
  const debugParams = debugCfg ? paramsOf(debugCfg.api_type).filter((p) => (p.scope || []).includes('debug')) : [];
  const debugPromptKey = debugCfg ? ['prompt', 'user', 'text'].find((k) => debugParams.some((p) => p.key === k)) : null;
  const hasDebugMedia = debugParams.some((p) => p.type === 'media_ref');
  // 插入一段「已附参考资源」占位符到提示词末尾，逐资源点名（槽位序号 + 文件名），
  // 让模型知道具体挂了哪些参考资源、第几张是哪个文件；资源本体仍走 imageAssetIds 等单独注入。
  const insertPromptPlaceholder = () => {
    if (!debugPromptKey) return;
    const vals = debugForm.getFieldsValue(true);
    const segs = [];
    for (const p of debugParams) {
      if (p.type !== 'media_ref') continue;
      const items = Array.isArray(vals[p.key]) ? vals[p.key].filter(Boolean) : [];
      if (!items.length) continue;
      const label = p.label || (p.media === 'video' ? '视频' : p.media === 'audio' ? '音频' : '图片');
      // 单字段多张（图生图/图生视频 image_input）：追加序号标识第几张；多字段槽位 label 已带序号（输入图像2 等）
      const names = items.map((u, i) => `${items.length > 1 ? `${label}${i + 1}` : label} ${filenameOf(u)}`).join('，');
      segs.push(names);
    }
    if (!segs.length) return;
    const snippet = `【已附参考资源：${segs.join('，')}】`;
    const cur = String(vals[debugPromptKey] || '').trim();
    debugForm.setFieldValue(debugPromptKey, cur ? `${cur}\n${snippet}` : snippet);
  };
  // 提示词下方「插入已选资源占位符」按钮：随已选媒体数实时显隐（shouldUpdate 订阅表单变化）
  const promptInsert = hasDebugMedia && debugPromptKey ? (
    <Form.Item noStyle shouldUpdate>
      {() => {
        const counts = countSelectedMedia(debugForm.getFieldsValue(true), debugParams);
        if (!counts.total) return null;
        return (
          <div style={{ marginTop: 4 }}>
            <Button size="small" type="link" style={{ padding: 0, height: 'auto' }}
              icon={<PlusOutlined />} onClick={insertPromptPlaceholder}>
              插入已选资源占位符（{counts.total}）
            </Button>
          </div>
        );
      }}
    </Form.Item>
  ) : null;

  const columns = [
    { title: '名称', dataIndex: 'name', render: (n, r) => (
      <Space>
        <ApiOutlined style={{ color: '#722ed1' }} />
        <Typography.Text strong>{n}</Typography.Text>
        {r.enabled === 1 && <Tag color="green">启用</Tag>}
        {r.is_default === 1 && <Tag color="purple">默认</Tag>}
      </Space>
    )},
    { title: '能力', dataIndex: 'api_type', width: 140, render: (t) => <Tag color="blue">{labelOf(t)}</Tag> },
    { title: '供应商', dataIndex: 'model_type', width: 130, render: (t) => {
      const p = PROVIDERS.find((x) => x.value === t);
      return p ? p.label : t;
    }},
    { title: 'Endpoint', dataIndex: 'endpoint', ellipsis: true, render: (e) => e ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{e}</Typography.Text> : '-' },
    { title: '工作流', key: 'workflow', width: 150, ellipsis: true, render: (_, r) => {
      const name = workflowNameOf(r);
      return name ? <Tag color="purple" style={{ fontSize: 11 }}>{name}</Tag> : '-';
    }},
    { title: 'Key', dataIndex: 'api_key', width: 90, render: (k) => k ? <Tag>已配置</Tag> : <Tag color="orange">未配置</Tag> },
    { title: '测试/调试', key: 'test', width: 160, render: (_, r) => {
      const result = testResults[r.id];
      // F11：仅 ComfyUI（连通）/ text2text（探针）有真实测试项；其余能力不再给「连通」错觉
      const testable = (r.model_type || '').toLowerCase() === 'comfyui' || r.api_type === 'text2text';
      return (
        <Space direction="vertical" size={2}>
          <Space size={4}>
            {testable ? (
              <Button size="small" icon={<ThunderboltOutlined />} loading={testing[r.id]} onClick={() => onTest(r)}>连通</Button>
            ) : (
              <Tooltip title="该能力无连通测试项，点「调试」发起真实调用验证">
                <Button size="small" disabled icon={<ThunderboltOutlined />}>连通</Button>
              </Tooltip>
            )}
            <Button size="small" type="primary" ghost icon={<ExperimentOutlined />} onClick={() => openDebug(r)}>调试</Button>
          </Space>
          {result && (
            result.success
              ? <span style={{ fontSize: 11, color: '#52c41a' }}><CheckCircleOutlined /> {result.reply || '正常'}</span>
              : <span style={{ fontSize: 11, color: '#ff4d4f' }}><CloseCircleOutlined /> 失败</span>
          )}
        </Space>
      );
    }},
    { title: '操作', width: 100, render: (_, r) => (
      <Space>
        <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
        <Popconfirm title="确定删除该配置？" onConfirm={() => onDelete(r.id)}>
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      </Space>
    )},
  ];

  // 供应商选项：从现有配置的 model_type 去重
  const providerOptions = [...new Set((configs || []).map((c) => c.model_type).filter(Boolean))]
    .map((p) => ({ value: p, label: PROVIDERS.find((x) => x.value === p)?.label || p }));

  // 筛选后的配置
  const filteredConfigs = (configs || []).filter((c) => {
    if (filterApiType && c.api_type !== filterApiType) return false;
    if (filterProvider && String(c.model_type).toLowerCase() !== String(filterProvider).toLowerCase()) return false;
    if (filterState === 'enabled' && c.enabled !== 1) return false;
    if (filterState === 'disabled' && c.enabled === 1) return false;
    if (filterName && !(c.name || '').toLowerCase().includes(filterName.toLowerCase())) return false;
    return true;
  });
  const hasFilter = !!(filterApiType || filterProvider || filterState || filterName);

  // ── 调试参数分叉：厂商 API 按 consumed_params 过滤 / ComfyUI 按工作流体检的注入目标过滤 ──
  const isComfyDebug = !!debugCfg && (debugCfg.model_type || '').toLowerCase() === 'comfyui';
  const coverageMissing = debugCoverage && debugCoverage.missing?.length > 0
    ? (debugCoverage.required || []).filter((r) => !r.ok)
    : [];
  let debugFilterKeys = null; // null = 不过滤（未知供应商 / 非 workflow_scenario 能力 / 默认模板工作流）
  if (isComfyDebug) {
    if (debugCoverage) {
      debugFilterKeys = new Set([...(debugCoverage.required || []), ...(debugCoverage.optional || [])]
        .filter((r) => r.ok).map((r) => r.key));
    }
  } else if (Array.isArray(debugCfg?.consumed_params) && debugCfg.consumed_params.length) {
    debugFilterKeys = new Set(debugCfg.consumed_params);
  }
  const debugFilterActive = !!debugFilterKeys && !showAllParams;
  const coverageBlocked = coverageMissing.length > 0;

  return (
    <div>
      <Alert
        type="info"
        showIcon
        message="AI 能力配置"
        description="为每种 AI 能力配置供应商与密钥。流水线会自动选用「启用」状态的配置（优先默认）。生成前请确保对应能力已配置。"
        style={{ marginBottom: 16 }}
      />
      <Card
        title={<Space><Typography.Text strong>API 配置</Typography.Text><Tag>{filteredConfigs.length}{hasFilter ? `/${configs.length}` : ''} 条</Tag></Space>}
        extra={<Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新增配置</Button>
        </Space>}
      >
        <Space wrap style={{ marginBottom: 12 }}>
          <Select allowClear showSearch optionFilterProp="label" placeholder="能力" style={{ width: 160 }}
            value={filterApiType || undefined} onChange={setFilterApiType}
            options={capabilityOptions} />
          <Select allowClear showSearch optionFilterProp="label" placeholder="供应商" style={{ width: 150 }}
            value={filterProvider || undefined} onChange={setFilterProvider} options={providerOptions} />
          <Select allowClear placeholder="状态" style={{ width: 110 }}
            value={filterState || undefined} onChange={setFilterState}
            options={[{ value: 'enabled', label: '已启用' }, { value: 'disabled', label: '已停用' }]} />
          <Input.Search allowClear placeholder="搜索名称…" style={{ width: 200 }}
            value={filterName} onChange={(e) => setFilterName(e.target.value)} />
          {hasFilter && <Button size="small" onClick={() => { setFilterApiType(''); setFilterProvider(''); setFilterState(''); setFilterName(''); }}>重置</Button>}
        </Space>
        <Table rowKey="id" columns={columns} dataSource={filteredConfigs} loading={loading} pagination={false} size="small" />
      </Card>

      <Modal title={editing ? '编辑配置' : '新增配置'} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={onSave} okText="保存" width={640}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="配置名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例如：阿里通义千问" />
          </Form.Item>
          <Form.Item name="api_type" label="AI 能力" rules={[{ required: true }]}>
            <Select options={capabilityOptions} />
          </Form.Item>
          <Form.Item name="model_type" label="供应商">
            <Select options={PROVIDERS} allowClear placeholder="选择供应商" />
          </Form.Item>
          <Form.Item name="endpoint" label="API Endpoint" tooltip="留空则使用供应商默认地址">
            <Input
              placeholder={PROVIDER_ENDPOINTS[modelType] || 'https://api.xxx.com/v1'}
              suffix={modelType === 'comfyui' ? (
                <Tooltip title="填入全局 ComfyUI 地址（comfyui_endpoint 设置）">
                  <Button type="text" size="small" style={{ fontSize: 12, color: '#722ed1', padding: 0 }} onClick={fillComfyEndpoint}>填充</Button>
                </Tooltip>
              ) : PROVIDER_ENDPOINTS[modelType] ? (
                <Tooltip title={`填入默认地址 ${PROVIDER_ENDPOINTS[modelType]}`}>
                  <Button type="text" size="small" style={{ fontSize: 12, color: '#722ed1', padding: 0 }} onClick={() => form.setFieldValue('endpoint', PROVIDER_ENDPOINTS[modelType])}>填充默认</Button>
                </Tooltip>
              ) : undefined}
            />
          </Form.Item>
          {apiType === 'text2text' && (
            <Form.Item name="api_style" label="API 规范" initialValue="auto"
              tooltip="文本接口的请求/响应规范：默认 Chat Completions（OpenAI 兼容）；Anthropic 供应商会自动选 Anthropic，Responses / DashScope 原生需手动切">
              <Select options={[
                { value: 'auto', label: '自动（按供应商推断）' },
                { value: 'chat', label: 'Chat Completions（OpenAI 兼容）' },
                { value: 'responses', label: 'Responses API（OpenAI/DeepSeek）' },
                { value: 'anthropic', label: 'Anthropic Messages' },
                { value: 'dashscope', label: 'DashScope 原生' },
              ]} onChange={onApiStyleChange} />
            </Form.Item>
          )}
          <Form.Item name="api_key" label="API Key">
            <Input.Password placeholder="sk-..." autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="secret_key" label="Secret Key（可选）">
            <Input.Password placeholder="部分平台需要" autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="extra_json"
            label="额外配置 (JSON)"
            tooltip={'模型名、参数等。切换 API 规范：api_style="responses" | "anthropic" | "chat" | "dashscope"，如 {"model":"deepseek-v4-flash","api_style":"chat"}'}
            extra={MODELS_PROVIDERS.some((m) => String(modelType).toLowerCase().includes(m.toLowerCase())) ? (
              <Button size="small" icon={<ReloadOutlined />} loading={modelsLoading} onClick={loadModels} style={{ fontSize: 12, marginTop: 4 }}>获取模型列表</Button>
            ) : null}
          >
            <Input.TextArea rows={4} placeholder={'{\n  "model": "qwen-max"\n}'} onChange={(e) => onExtraJsonChange(e.target.value)} />
          </Form.Item>
          {modelType === 'comfyui' && (
            <>
              <Form.Item name="comfyui_source" label="工作流模板" tooltip="选择 ComfyUI 工作流（内置或自定义），自动填入 workflow_source">
                <Select
                  placeholder="选择工作流…"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={workflows.map((w) => ({
                    value: w.id,
                    label: `${w.source === 'builtin' ? '【内置】' : ''}${w.name} (${w.scenario_type})`,
                  }))}
                  onChange={onComfyuiSourceChange}
                />
              </Form.Item>
              <Form.Item label="参数预设" tooltip="选择已保存的参数预设，一键应用参数（步数/CFG/模型等）。仅显示匹配当前 AI 能力的预设">
                <Select
                  placeholder="选择预设…"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={presets.map((p) => ({
                    value: p.id,
                    label: `${p.name}${p.workflowName ? ` · ${p.workflowName}` : ''}${p.scenarioType ? ` [${p.scenarioType}]` : ''}`,
                  }))}
                  onChange={(val) => { const p = presets.find((x) => x.id === val); if (p) applyPreset(p); }}
                />
              </Form.Item>
              <Form.Item label={null}>
                <Space>
                  <Button icon={<ToolOutlined />} onClick={() => setWizardOpen(true)}>打开工作流向导</Button>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>或使用向导逐步配置参数（模型/步数/CFG/分辨率等）</Typography.Text>
                </Space>
              </Form.Item>
            </>
          )}
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* 获取模型列表弹窗（OpenAI 兼容 /models，DeepSeek 等） */}
      <Modal title="选择模型" open={modelsModalOpen} footer={null} onCancel={() => setModelsModalOpen(false)} width={460}>
        <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 8 }}>
          来源：{modelsUrl || '-'}　（点击模型自动填入 extra_config.model）
        </Typography.Text>
        <div style={{ maxHeight: 340, overflow: 'auto' }}>
          {modelsList.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="无模型返回" />
          ) : modelsList.map((m) => (
            <Button key={m.id} block style={{ textAlign: 'left', marginBottom: 6, height: 'auto', padding: '6px 10px' }} onClick={() => applyModel(m.id)}>
              <Space wrap>
                <span>{m.id}</span>
                {m.owned_by && <Tag color="blue" style={{ margin: 0 }}>{m.owned_by}</Tag>}
              </Space>
            </Button>
          ))}
        </div>
      </Modal>

      {/* ComfyUI 工作流向导 */}
      <WorkflowWizard open={wizardOpen} onClose={() => setWizardOpen(false)} mode="config" onApply={applyWizardConfig} />

      {/* ── 调试 Modal：真实调用 + 输入参数 + 输出展示 ── */}
      <Modal
        title={<Space><ExperimentOutlined style={{ color: '#722ed1' }} /> API 调试 <Tag color="purple">{debugCfg?.name}</Tag></Space>}
        open={!!debugCfg}
        onCancel={() => setDebugCfg(null)}
        width={880}
        footer={null}
      >
        {debugCfg && (
          <div>
            {/* 配置摘要 */}
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message={
                <Space wrap>
                  <Tag>{labelOf(debugCfg.api_type)}</Tag>
                  <Tag color="blue">{debugCfg.model_type}</Tag>
                  <Text type="secondary" style={{ fontSize: 12 }}>{debugCfg.endpoint}</Text>
                  {debugCfg.api_key ? <Tag color="green">已配置 Key</Tag> : <Tag color="orange">未配置 Key</Tag>}
                </Space>
              }
              action={
                <Button size="small" type="link" onClick={() => { setDebugCfg(null); openEdit(debugCfg); }}>编辑配置</Button>
              }
            />

            {/* 本能力已启用配置（★ = 默认档）。路由只认默认档，失败即报错不自动切换 */}
            {failoverChainOf(debugCfg.api_type).length > 0 && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                message={
                  <Space direction="vertical" size={2} style={{ width: '100%' }}>
                    <Text style={{ fontSize: 12 }}>本能力已启用配置（★ = 默认，实际调用只用这一条；失败会直接报错，不会自动切换）：</Text>
                    <div>
                      {failoverChainOf(debugCfg.api_type).map((item, i) => (
                        <Tag key={i} style={{ marginBottom: 4 }}>{item}</Tag>
                      ))}
                    </div>
                  </Space>
                }
              />
            )}

            {/* ComfyUI 运行时控制栏 */}
            {(debugCfg.model_type || '').toLowerCase() === 'comfyui' && (
              <Card size="small" style={{ boxShadow: 'none', marginBottom: 16, background: '#fafafa' }}>
                <Space wrap size={8}>
                  <Tag icon={<ThunderboltFilled />} color={comfyConnected ? 'green' : 'default'}>
                    {comfyConnected ? 'ComfyUI 在线' : 'ComfyUI 离线'}
                  </Tag>
                  {comfyQueue && (
                    <Text style={{ fontSize: 12 }}>
                      运行中 <b>{comfyQueue.runningCount}</b> · 排队 <b>{comfyQueue.pendingCount}</b>
                    </Text>
                  )}
                  <Button size="small" icon={<PauseCircleOutlined />} loading={comfyCtlLoading}
                    onClick={async () => {
                      setComfyCtlLoading(true);
                      try { const r = await comfyuiApi.interrupt(debugCfg.endpoint); message.success(r.message || '已中断'); }
                      catch (e) { message.error(e.message || '中断失败'); }
                      finally { setComfyCtlLoading(false); loadComfyQueue(); }
                    }}>中断</Button>
                  <Button size="small" icon={<ClearOutlined />} loading={comfyCtlLoading}
                    onClick={async () => {
                      setComfyCtlLoading(true);
                      try { const r = await comfyuiApi.clearQueue(debugCfg.endpoint); message.success(r.message || '队列已清空'); }
                      catch (e) { message.error(e.message || '清空失败'); }
                      finally { setComfyCtlLoading(false); loadComfyQueue(); }
                    }}>清空队列</Button>
                  <Button size="small" icon={<ReloadOutlined />} loading={comfyCtlLoading}
                    onClick={async () => {
                      setComfyCtlLoading(true);
                      try { const r = await comfyuiApi.freeMemory(debugCfg.endpoint); message.success(r.message || '已释放显存'); }
                      catch (e) { message.error(e.message || '释放失败'); }
                      finally { setComfyCtlLoading(false); }
                    }}>释放显存</Button>
                  <Button size="small" icon={<ReloadOutlined />} onClick={loadComfyQueue}>刷新队列</Button>
                </Space>
                {/* 当前执行节点实时进度：value/max 步进（如 KSampler 17/24），max<=1 视为无进度不展示 */}
                {lastComfyProgress && (
                  <div style={{ marginTop: 10, maxWidth: 520 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>{lastComfyProgress.node || 'ComfyUI 生成中'}</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {comfyProgressPct}% ({lastComfyProgress.value}/{lastComfyProgress.max})
                      </Text>
                    </div>
                    <Progress percent={comfyProgressPct} size="small" status="active" showInfo={false} />
                  </div>
                )}
              </Card>
            )}

            <Row gutter={16}>
              {/* 左：输入参数 */}
              <Col span={11}>
                <Card size="small" title="调用参数" style={{ boxShadow: 'none' }}>
                  {/* 工作流体检：缺必填注入目标 → 红色阻断；常驻折叠面板列出每项注入目标 */}
                  {isComfyDebug && debugCoverage && (
                    <>
                      {coverageBlocked && (
                        <Alert
                          type="error"
                          showIcon
                          style={{ marginBottom: 12 }}
                          message="工作流缺少必填参数的注入目标"
                          description={`以下参数在工作流中找不到注入目标，建议换工作流或补全映射：${coverageMissing.map((r) => `${r.label}（${r.key}）`).join('、')}`}
                        />
                      )}
                      <Collapse
                        ghost
                        size="small"
                        style={{ marginBottom: 12 }}
                        items={[{
                          key: 'inject',
                          label: <Text style={{ fontSize: 12 }}>注入映射（必填 {debugCoverage.required?.length || 0} · 选填 {debugCoverage.optional?.length || 0}）</Text>,
                          children: (
                            <div style={{ fontSize: 12, maxHeight: 200, overflow: 'auto' }}>
                              {[...(debugCoverage.required || []), ...(debugCoverage.optional || [])].map((r) => (
                                <div key={r.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '2px 0', color: r.ok ? 'rgba(0,0,0,0.85)' : '#ff4d4f' }}>
                                  <span>{r.label}</span>
                                  <span>{r.ok ? `→ ${r.target}` : '✗ 无注入目标'}</span>
                                </div>
                              ))}
                            </div>
                          ),
                        }]}
                      />
                    </>
                  )}
                  <ResolutionHint style={debugCfg.resolution_style} width={debugWidth} height={debugHeight} />
                  {/* 「显示全部参数」开关：默认关 = 只显示会被消费/可注入的参数；无过滤依据时隐藏 */}
                  {debugFilterKeys && (
                    <div style={{ marginBottom: 8 }}>
                      <Space size={6} wrap>
                        <Switch size="small" checked={showAllParams} onChange={setShowAllParams} />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {showAllParams
                            ? '显示全部参数'
                            : isComfyDebug
                              ? `已按注入目标过滤（${debugFilterKeys.size} 项可注入）`
                              : `已按该配置消费参数过滤（${debugFilterKeys.size} 项）`}
                        </Text>
                      </Space>
                    </div>
                  )}
                  <Form form={debugForm} layout="vertical" size="small">
                    {!registryReady ? (
                      // 注册表未就绪（加载中或拉取失败）——不能把未就绪误判为「能力不支持调试」
                      <div style={{ padding: 24, textAlign: 'center' }}><Spin tip="能力参数加载中…" /></div>
                    ) : byKey(debugCfg.api_type)?.debuggable ? (
                      debugFilterActive ? (
                        <FilteredParamFields capKey={debugCfg.api_type} visibleKeys={debugFilterKeys} projectId={debugProjectId} projects={projects} promptKey={debugPromptKey} promptInsert={promptInsert} />
                      ) : (
                        <DebugParamForm capKey={debugCfg.api_type} projectId={debugProjectId} projects={projects} promptKey={debugPromptKey} promptInsert={promptInsert} />
                      )
                    ) : (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该能力暂不支持调试" />
                    )}
                  </Form>
                  <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                    <Button
                      type="primary"
                      icon={<ExperimentOutlined />}
                      loading={debugLoading}
                      onClick={runDebug}
                      disabled={!registryReady || !byKey(debugCfg.api_type)?.debuggable || coverageBlocked}
                      style={{ flex: 1 }}
                    >
                      {debugLoading
                        ? '调用中…（视频约 5-10 分钟，图片约 1 分钟，请耐心等待）'
                        : coverageBlocked ? '缺少注入目标，无法调用' : '调用调试'}
                    </Button>
                    {debugLoading && (
                      <Tag icon={<FieldTimeOutlined />} color="processing" style={{ margin: 0 }}>已耗时 {debugElapsed}s</Tag>
                    )}
                  </div>
                </Card>
              </Col>

              {/* 右：输出展示 */}
              <Col span={13}>
                <Card size="small" title="输出结果" style={{ boxShadow: 'none', minHeight: 320 }}>
                  {!debugResult && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="点击「调用调试」发起一次真实生成调用" />}
                  {debugResult && !debugResult.success && (
                    <Alert type="error" showIcon message="调试失败" description={debugResult.error} style={{ marginBottom: 12 }} />
                  )}
                  {debugResult && debugResult.success && (
                    <div>
                      <Space wrap style={{ marginBottom: 8 }}>
                        <Tag color="green">成功</Tag>
                        {debugResult.provider && <Tag color="blue">{debugResult.provider}</Tag>}
                        <Tag icon={<FieldTimeOutlined />}>{(debugResult.elapsedMs / 1000).toFixed(1)}s</Tag>
                        <Tag>{previewMediaType(debugResult) || debugResult.mediaType}</Tag>
                      </Space>
                      {previewMediaType(debugResult) === 'image' && debugResult.previewUrl && (
                        <Image src={debugResult.previewUrl} width={200} style={{ borderRadius: 8 }} />
                      )}
                      {previewMediaType(debugResult) === 'video' && debugResult.previewUrl && (
                        <video src={debugResult.previewUrl} controls style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8 }} />
                      )}
                      {previewMediaType(debugResult) === 'audio' && debugResult.previewUrl && (
                        <audio src={debugResult.previewUrl} controls style={{ width: '100%', marginBottom: 8 }} />
                      )}
                      {previewMediaType(debugResult) === 'text' && debugResult.text && (
                        <div style={{ background: '#f5f5f5', padding: 12, borderRadius: 8, fontSize: 13 }}>
                          <Text>{debugResult.text}</Text>
                        </div>
                      )}
                      {debugResult.mediaUrls?.length > 0 && (
                        <div style={{ marginTop: 8 }}>
                          {debugResult.mediaUrls.map((u, i) => (
                            <div key={i}><a href={u} target="_blank" rel="noreferrer">{u}</a></div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {debugResult && debugResult.ignored?.length > 0 && (
                    <Alert type="warning" showIcon style={{ marginTop: 12 }} message="部分参数未被该供应商消费"
                      description={debugResult.ignored.map((x) => `${x.key}（${x.reason === 'vendor_ignore' ? '供应商不支持' : '未消费'}）`).join('、')} />
                  )}
                  {debugResult && debugResult.mappingApplied?.length > 0 && (
                    <Alert type="success" showIcon style={{ marginTop: 12 }} message={`node_mapping 精确注入 ${debugResult.mappingApplied.length} 项`}
                      description={debugResult.mappingApplied.map((a) => `${a.param} → #${a.nodeId}.${a.fieldName}`).join('、')} />
                  )}
                  {debugResult && (debugResult.logs?.length > 0 || debugResult.raw?.length > 0) && (
                    <>
                      <Divider orientation="left" plain style={{ margin: '12px 0 8px' }}>执行日志</Divider>
                      <div style={{ background: '#fafafa', padding: '8px 12px', borderRadius: 8, maxHeight: 140, overflow: 'auto' }}>
                        {debugResult.logs?.map((l, i) => (
                          <div key={i} style={{ fontSize: 12, color: '#666', fontFamily: 'monospace' }}>{l}</div>
                        ))}
                      </div>
                      {debugResult.raw?.length > 0 && (
                        <>
                          <Divider orientation="left" plain style={{ margin: '12px 0 8px' }}>原始响应</Divider>
                          <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 8, fontSize: 11, overflow: 'auto', maxHeight: 200, margin: 0 }}>
                            {JSON.stringify(debugResult.raw, null, 2)}
                          </pre>
                        </>
                      )}
                    </>
                  )}
                </Card>
              </Col>
            </Row>
          </div>
        )}
      </Modal>
    </div>
  );
}
