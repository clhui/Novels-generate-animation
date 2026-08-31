import { useEffect, useState, useCallback } from 'react';
import {
  Card, Table, Button, Space, Tag, Typography, Modal, Form, Input, Select,
  message, Popconfirm, Switch, Alert, Tooltip, Row, Col, Image, Divider, Empty, InputNumber,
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
import { useParamRegistry } from '../context/ParamRegistryContext';
import MediaAssetPicker from '../components/MediaAssetPicker';
import MultiImageInput from '../components/MultiImageInput';

const { Text } = Typography;

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'alibaba', label: '阿里云（通义/DashScope）' },
  { value: 'anthropic', label: 'Anthropic Claude' },
  { value: 'comfyui', label: 'ComfyUI 本地' },
];

// 支持 OpenAI 兼容 /models 模型列表的供应商（含历史中文 model_type：阿里云/通义等）
const MODELS_PROVIDERS = ['openai', 'deepseek', 'alibaba', '阿里云', '通义', 'dashscope'];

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
  // 能力清单来自参数注册表（唯一事实源）：labelOf / byKey / paramsOf / capabilities
  const { labelOf, byKey, paramsOf, capabilities } = useParamRegistry();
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
        if (p.default !== undefined && p.default !== null && p.default !== '') defaults[p.key] = p.default;
      });
    // 分辨率优先用配置里已保存的值（如 Agnes 的 1K），避免硬编码默认被供应商拒绝
    if (cfg.api_type === 'text2image' || cfg.api_type === 'image2image') {
      try {
        const ex = JSON.parse(cfg.extra_config || '{}');
        if (ex.size) defaults.resolution = ex.size;
        else if (ex.resolution) defaults.resolution = ex.resolution;
      } catch {}
    }
    debugForm.setFieldsValue(defaults);
  };

  // 执行调试调用
  const runDebug = async () => {
    if (!debugCfg) return;
    const values = debugForm.getFieldsValue();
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

  const columns = [
    { title: '名称', dataIndex: 'name', render: (n, r) => (
      <Space>
        <ApiOutlined style={{ color: '#722ed1' }} />
        <Typography.Text strong>{n}</Typography.Text>
        {r.enabled === 1 && <Tag color="green">启用</Tag>}
        {r.is_default === 1 && <Tag color="purple">默认</Tag>}
      </Space>
    )},
    { title: '能力', dataIndex: 'api_type', width: 140, render: (t) => <Tag color="blue">{CAPABILITIES[t] || t}</Tag> },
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
      return (
        <Space direction="vertical" size={2}>
          <Space size={4}>
            <Button size="small" icon={<ThunderboltOutlined />} loading={testing[r.id]} onClick={() => onTest(r)}>连通</Button>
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
            options={Object.entries(CAPABILITIES).map(([v, l]) => ({ value: v, label: `${v} · ${l}` }))} />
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
            <Select options={Object.entries(CAPABILITIES).map(([v, l]) => ({ value: v, label: `${v} · ${l}` }))} />
          </Form.Item>
          <Form.Item name="model_type" label="供应商">
            <Select options={PROVIDERS} allowClear placeholder="选择供应商" />
          </Form.Item>
          <Form.Item name="endpoint" label="API Endpoint" tooltip="留空则使用供应商默认地址">
            <Input
              placeholder="https://api.xxx.com/v1"
              suffix={modelType === 'comfyui' ? (
                <Tooltip title="填入全局 ComfyUI 地址（comfyui_endpoint 设置）">
                  <Button type="text" size="small" style={{ fontSize: 12, color: '#722ed1', padding: 0 }} onClick={fillComfyEndpoint}>填充</Button>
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
                  <Tag>{CAPABILITIES[debugCfg.api_type] || debugCfg.api_type}</Tag>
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
              </Card>
            )}

            <Row gutter={16}>
              {/* 左：输入参数 */}
              <Col span={11}>
                <Card size="small" title="调用参数" style={{ boxShadow: 'none' }}>
                  <Form form={debugForm} layout="vertical" size="small">
                    {debugCfg.api_type === 'text2text' && (
                      <>
                        <Form.Item name="system" label="System">
                          <Input.TextArea rows={2} />
                        </Form.Item>
                        <Form.Item name="user" label="User" rules={[{ required: true, message: '请输入内容' }]}>
                          <Input.TextArea rows={3} />
                        </Form.Item>
                        <Form.Item name="temperature" label="Temperature">
                          <Input type="number" step="0.1" min="0" max="2" />
                        </Form.Item>
                        <Form.Item name="projectId" label="项目（从资产库选图时需要，可选）">
                          <Select
                            allowClear
                            placeholder="选择项目…"
                            showSearch
                            optionFilterProp="label"
                            options={(projects || []).map((p) => ({ value: p.id, label: p.title }))}
                          />
                        </Form.Item>
                        <Form.Item name="images" label="参考图片（可上传 / 填 URL / 选资产库）"
                          extra="支持视觉模型（DeepSeek deepseek-v4-flash-vision-exp / 阿里 qwen3-vl-flash 等）">
                          <MultiImageInput projectId={debugProjectId} maxCount={3} />
                        </Form.Item>
                      </>
                    )}
                    {(debugCfg.api_type === 'text2image' || debugCfg.api_type === 'image2image') && (
                      <>
                        <Form.Item name="prompt" label="Prompt（提示词）" rules={[{ required: true, message: '请输入提示词' }]}>
                          <Input.TextArea rows={3} placeholder="英文效果最佳，例如：a cat, photorealistic, 8k" />
                        </Form.Item>
                        {debugCfg.api_type === 'text2image' && (
                          <Form.Item name="negativePrompt" label="Negative Prompt（可选）">
                            <Input.TextArea rows={2} placeholder="不希望出现的内容，如 blurry, low quality" />
                          </Form.Item>
                        )}
                        <Form.Item name="size" label="分辨率">
                          <Select options={[
                            { value: '1024*1024', label: '1024×1024（方形）' },
                            { value: '1K', label: '1K' },
                            { value: '2K', label: '2K' },
                            { value: '512*512', label: '512×512' },
                          ]} />
                        </Form.Item>
                        <Form.Item name="megapixels" label="Megapixels（可选，0.1~2.0，1.0 = 100万像素）" tooltip="工作流 megapixels 字段（ImageScaleToTotalPixels / ResolutionSelector），留空用默认">
                          <InputNumber min={0.1} max={2.0} step={0.1} precision={2} style={{ width: '100%' }} placeholder="0.1 - 2.0" />
                        </Form.Item>
                        <Form.Item name="seed" label="Seed（可选，留空随机）">
                          <Input type="number" placeholder="固定 seed 可复现" />
                        </Form.Item>
                        {debugCfg.api_type === 'image2image' && (
                          <Form.Item
                            name="refImages"
                            label="参考图（可上传 / 填 URL / 选资产库）"
                            rules={[{ required: true, message: '请至少提供一张参考图' }]}
                          >
                            <MultiImageInput projectId={debugProjectId} mediaType="image" maxCount={3} />
                          </Form.Item>
                        )}
                      </>
                    )}
                    {(debugCfg.api_type === 'text2video' || debugCfg.api_type === 'image2video') && (
                      <>
                        <Form.Item name="prompt" label="Prompt（视频描述）" rules={[{ required: true, message: '请输入视频描述' }]}>
                          <Input.TextArea rows={3} placeholder="描述画面运动与镜头，如：海浪缓缓拍向沙滩，电影级运镜" />
                        </Form.Item>
                        <Form.Item name="duration" label="时长（秒）">
                          <Input type="number" min="4" max="12" />
                        </Form.Item>
                        <Form.Item name="resolution" label="分辨率">
                          <Select options={[
                            { value: '720P', label: '720P' },
                            { value: '1280*720', label: '1280×720' },
                            { value: '1080P', label: '1080P' },
                          ]} />
                        </Form.Item>
                        <Form.Item name="megapixels" label="Megapixels（可选，0.1~2.0，1.0 = 100万像素）" tooltip="H3 视频工作流的 megapixels（ResolutionSelector），留空用工作流默认">
                          <InputNumber min={0.1} max={2.0} step={0.1} precision={2} style={{ width: '100%' }} placeholder="0.1 - 2.0" />
                        </Form.Item>
                        {debugCfg.api_type === 'image2video' && (
                          <Form.Item
                            name="refImages"
                            label="参考图（可上传 / 填 URL / 选资产库）"
                            rules={[{ required: true, message: '请至少提供一张参考图' }]}
                          >
                            <MultiImageInput projectId={debugProjectId} mediaType="image" maxCount={3} />
                          </Form.Item>
                        )}
                      </>
                    )}
                    {debugCfg.api_type === 'text2voice' && (
                      <>
                        <Form.Item name="text" label="配音文本" rules={[{ required: true, message: '请输入配音文本' }]}>
                          <Input.TextArea rows={3} />
                        </Form.Item>
                        <Form.Item name="voice" label="音色（可选）">
                          <Input placeholder="如 Cherry, alloy，留空用配置默认" />
                        </Form.Item>
                      </>
                    )}
                    {debugCfg.api_type === 'text2music' && (
                      <>
                        <Form.Item name="prompt" label="音乐描述" rules={[{ required: true, message: '请输入音乐描述' }]}>
                          <Input.TextArea rows={3} placeholder="描述风格/情绪/配器，如：upbeat lo-fi hip hop, soft piano, 90 bpm" />
                        </Form.Item>
                        <Form.Item name="duration" label="时长（秒）" extra="AceStep 音乐工作流支持 5~90 秒">
                          <Input type="number" min={5} max={90} />
                        </Form.Item>
                        <Form.Item name="seed" label="Seed（可选，留空随机）">
                          <Input type="number" placeholder="固定 seed 可复现" />
                        </Form.Item>
                      </>
                    )}
                    {debugCfg.api_type === 'ref2va' && (
                      <>
                        <Form.Item name="projectId" label="项目" rules={[{ required: true, message: '请选择项目' }]}
                          extra="参考图片/视频/音频均从该项目资产库选择">
                          <Select
                            placeholder="选择项目…"
                            showSearch
                            optionFilterProp="label"
                            options={(projects || []).map((p) => ({ value: p.id, label: p.title }))}
                          />
                        </Form.Item>
                        <Form.Item name="prompt" label="正向提示词" rules={[{ required: true, message: '请输入正向提示词' }]}>
                          <Input.TextArea rows={3} placeholder="描述画面运动与镜头，如：角色在花田中奔跑，电影级运镜" />
                        </Form.Item>
                        <Form.Item name="negativePrompt" label="反向提示词（可选）">
                          <Input.TextArea rows={2} placeholder="不希望出现的内容，如 blurry, low quality" />
                        </Form.Item>
                        <Form.Item name="resolution" label="分辨率" rules={[{ required: true, message: '请选择分辨率' }]}>
                          <Select options={[
                            { value: '720P', label: '720P' },
                            { value: '1280*720', label: '1280×720' },
                            { value: '1080P', label: '1080P' },
                          ]} />
                        </Form.Item>
                        <Form.Item name="duration" label="时长（秒，可选）">
                          <Input type="number" min={2} max={15} placeholder="如 5" />
                        </Form.Item>
                        <Form.Item name="steps" label="采样步数（可选）">
                          <Input type="number" min={1} max={60} placeholder="如 20" />
                        </Form.Item>
                        <Form.Item name="megapixels" label="Megapixels（可选，0.1~2.0，1.0 = 100万像素）" tooltip="H3 ResolutionSelector 的 megapixels，留空用工作流默认">
                          <InputNumber min={0.1} max={2.0} step={0.1} precision={2} style={{ width: '100%' }} placeholder="0.1 - 2.0" />
                        </Form.Item>
                        <Form.Item name="image_input" label="输入图像 1（必填）" rules={[{ required: true, message: '请至少提供一张输入图像' }]}>
                          <MultiImageInput projectId={debugProjectId} mediaType="image" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="image_input_2" label="输入图像 2（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="image" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="image_input_3" label="输入图像 3（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="image" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="reference_video" label="参考视频 1（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="video" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="reference_video_2" label="参考视频 2（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="video" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="reference_video_3" label="参考视频 3（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="video" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="audio" label="音频 1（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="audio" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="audio_2" label="音频 2（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="audio" maxCount={3} />
                        </Form.Item>
                        <Form.Item name="audio_3" label="音频 3（可选）">
                          <MultiImageInput projectId={debugProjectId} mediaType="audio" maxCount={3} />
                        </Form.Item>
                      </>
                    )}
                    {!['text2text', 'text2image', 'image2image', 'text2video', 'image2video', 'text2voice', 'text2music', 'ref2va'].includes(debugCfg.api_type) && (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该能力暂不支持调试" />
                    )}
                  </Form>
                  <Button
                    type="primary"
                    block
                    icon={<ExperimentOutlined />}
                    loading={debugLoading}
                    onClick={runDebug}
                    disabled={!['text2text', 'text2image', 'image2image', 'text2video', 'image2video', 'text2voice', 'text2music', 'ref2va'].includes(debugCfg.api_type)}
                  >
                    {debugLoading ? '调用中…（视频约 5-10 分钟，图片约 1 分钟，请耐心等待）' : '调用调试'}
                  </Button>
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
                        <Tag>{debugResult.mediaType}</Tag>
                      </Space>
                      {debugResult.mediaType === 'image' && debugResult.previewUrl && (
                        <Image src={debugResult.previewUrl} width={200} style={{ borderRadius: 8 }} />
                      )}
                      {debugResult.mediaType === 'video' && debugResult.previewUrl && (
                        <video src={debugResult.previewUrl} controls style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8 }} />
                      )}
                      {debugResult.mediaType === 'audio' && debugResult.previewUrl && (
                        <audio src={debugResult.previewUrl} controls style={{ width: '100%', marginBottom: 8 }} />
                      )}
                      {debugResult.mediaType === 'text' && debugResult.text && (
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
