import { useCallback, useEffect, useState } from 'react';
import {
  Card, Tabs, Table, Button, Space, Tag, Typography, Modal, Form, Input, Select,
  message, Popconfirm, Switch, Descriptions, Tooltip, Row, Col, Statistic, Upload, Empty, Spin, InputNumber,
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, EditOutlined, ReloadOutlined, CodeOutlined,
  UploadOutlined, CopyOutlined, ToolOutlined, DownloadOutlined, CloudDownloadOutlined,
  ApiOutlined, FieldTimeOutlined, SettingOutlined, SwapOutlined,
  AppstoreOutlined, ArrowUpOutlined, ArrowDownOutlined, WarningOutlined,
} from '@ant-design/icons';
import { workflowApi, presetApi, settingsApi, scenarioRulesApi, apiConfigApi } from '../services/studioApi';
import WorkflowWizard from '../components/WorkflowWizard';
import WorkflowConfigWizard from '../components/WorkflowConfigWizard';
import { SCENARIO_OPTIONS } from '../constants/scenarios';
import { useParamRegistry } from '../context/ParamRegistryContext';

// 交互式参数映射可注入的标量参数（媒体槽位由注册表 media_ref 参数派生）
const INJECTABLE_SCALAR_KEYS = ['prompt', 'negative_prompt', 'width', 'height', 'steps', 'cfg', 'seed', 'duration'];

/** 解析工作流 JSON（兼容 API 节点 map 与 UI {nodes:[...]}），返回 [{id, class_type, title, fields}] */
function parseWorkflowNodes(jsonText) {
  try {
    const wf = JSON.parse(jsonText);
    let nodeMap = wf;
    if (Array.isArray(wf.nodes)) {
      nodeMap = {};
      wf.nodes.forEach((n) => { nodeMap[n.id] = { class_type: n.type, inputs: n.inputs, _meta: { title: n.title } }; });
    }
    const list = [];
    for (const [id, node] of Object.entries(nodeMap || {})) {
      if (['links', 'groups', 'config', 'extra', 'version'].includes(id)) continue;
      if (!node || typeof node !== 'object' || !node.inputs) continue;
      list.push({ id: String(id), class_type: node.class_type || node.type || '', title: node._meta?.title || '', fields: Object.keys(node.inputs) });
    }
    return list;
  } catch { return []; }
}

export default function WorkflowManager() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [sourceFilter, setSourceFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [presets, setPresets] = useState([]);
  const [stats, setStats] = useState(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [configWizardOpen, setConfigWizardOpen] = useState(false);
  const [comfyuiEndpoint, setComfyuiEndpoint] = useState('http://127.0.0.1:8188');
  const [userTemplates, setUserTemplates] = useState([]);
  const [userTemplatesLoading, setUserTemplatesLoading] = useState(false);
  const [templateFilter, setTemplateFilter] = useState(''); // '' | 'app' | 'normal'
  const [ruleConfigOpen, setRuleConfigOpen] = useState(false);
  const [ruleData, setRuleData] = useState({ rules: {}, labels: {} });
  const [extractedParams, setExtractedParams] = useState([]);
  const [nodeList, setNodeList] = useState([]);        // 工作流解析出的节点（映射下拉用）
  const [mapping, setMapping] = useState({});          // { paramKey: { nodeId, fieldName } }
  const [addModal, setAddModal] = useState(null); // null | { type: 'scenario' | 'label' }
  const [form] = Form.useForm();
  const [addForm] = Form.useForm();
  // ===== 能力管理（AI 能力自定义清单）=====
  const [caps, setCaps] = useState([]);            // 完整能力清单（默认+自定义合并）
  const [capModal, setCapModal] = useState(null);  // null | { index, item } 打开编辑；index 省略=新增
  const [capLoading, setCapLoading] = useState(false);
  const [capForm] = Form.useForm();

  // 参数映射编辑器：按当前工作流 scenario_type 从注册表取可注入参数（标量 + 媒体槽位）
  const { paramsOf } = useParamRegistry();
  const watchedScenario = Form.useWatch('scenario_type', form) || 'text2image';
  const logicalParams = paramsOf(watchedScenario)
    .filter((p) => p.type === 'media_ref' || INJECTABLE_SCALAR_KEYS.includes(p.key))
    .map((p) => ({ key: p.key, label: p.label, media: p.media }));

  // 加载全局 ComfyUI 地址
  useEffect(() => {
    settingsApi.get('comfyui_endpoint').then((r) => {
      if (r.value) setComfyuiEndpoint(r.value);
    }).catch(() => {});
  }, []);

  // 加载 AI 能力清单
  const loadCaps = useCallback(async () => {
    setCapLoading(true);
    try {
      const list = await apiConfigApi.capabilities();
      setCaps(list || []);
    } catch (e) {
      message.error(e.message || '加载能力清单失败');
    } finally {
      setCapLoading(false);
    }
  }, []);

  useEffect(() => { loadCaps(); }, [loadCaps]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (sourceFilter) params.source = sourceFilter;
      if (typeFilter) params.scenario_type = typeFilter;
      setList(await workflowApi.list(params));
      const [p, s] = await Promise.all([presetApi.list(), presetApi.stats()]);
      setPresets(p);
      setStats(s);
    } catch (e) {
      message.error(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, [sourceFilter, typeFilter]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ scenario_type: 'text2image', enabled: true });
    setModalOpen(true);
  };

  const openEdit = async (row) => {
    setEditing(row);
    form.resetFields();
    try {
      const full = await workflowApi.get(row.id);
      form.setFieldsValue({
        ...full,
        workflow_json: typeof full.workflow_json === 'object' ? JSON.stringify(full.workflow_json, null, 2) : full.workflow_json,
        node_mapping: typeof full.node_mapping === 'object' ? JSON.stringify(full.node_mapping, null, 2) : full.node_mapping,
      });
    } catch (e) {
      message.error(e.message || '加载详情失败');
    }
    setModalOpen(true);
  };

  const onSave = async () => {
    const values = await form.validateFields();
    let workflow_json = values.workflow_json;
    let node_mapping = values.node_mapping;
    try {
      if (typeof workflow_json === 'string' && workflow_json.trim()) workflow_json = JSON.parse(workflow_json);
      if (typeof node_mapping === 'string' && node_mapping.trim()) node_mapping = JSON.parse(node_mapping);
    } catch (e) {
      message.error('JSON 格式错误: ' + e.message);
      return;
    }
    const payload = {
      ...values,
      workflow_json,
      node_mapping,
      enabled: values.enabled ? 1 : 0,
    };
    try {
      if (editing) {
        await workflowApi.update(editing.id, payload);
        message.success('已更新');
      } else {
        await workflowApi.create(payload);
        message.success('已创建');
      }
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  const onDelete = async (id) => {
    try {
      await workflowApi.remove(id);
      message.success('已删除');
      load();
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '删除失败');
    }
  };

  const onDuplicate = async (id) => {
    try {
      await workflowApi.duplicate(id);
      message.success('已复制为自定义');
      load();
    } catch (e) {
      message.error(e.message || '复制失败');
    }
  };

  const toggleEnabled = async (row, enabled) => {
    try {
      await workflowApi.update(row.id, { enabled: enabled ? 1 : 0 });
      load();
    } catch (e) {
      message.error(e.message || '切换失败');
    }
  };

  const onSyncBuiltin = async () => {
    try {
      const r = await workflowApi.syncBuiltin();
      message.success(`同步完成：新增 ${r.imported || 0}，更新 ${r.updated || 0}`);
      load();
    } catch (e) {
      message.error(e.message || '同步失败');
    }
  };

  const onUpload = async (file) => {
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await workflowApi.create({ name: file.name.replace(/\.json$/i, ''), scenario_type: 'text2image', workflow_json: json });
      message.success('已上传工作流');
      load();
    } catch (e) {
      message.error('上传失败: ' + (e.message || 'JSON 解析错误'));
    }
    return false;
  };

  const onDeletePreset = async (id) => {
    try {
      await presetApi.remove(id);
      message.success('预设已删除');
      load();
    } catch (e) {
      message.error(e.message || '删除失败');
    }
  };

  // ===== 保存全局 ComfyUI 地址 =====
  const saveComfyuiEndpoint = async () => {
    try {
      await settingsApi.set('comfyui_endpoint', comfyuiEndpoint);
      message.success('ComfyUI 全局地址已保存');
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  // ===== 加载 ComfyUI 用户保存的工作流 =====
  const loadUserTemplates = async () => {
    setUserTemplatesLoading(true);
    try {
      const r = await workflowApi.userTemplates();
      if (r.success) setUserTemplates(r.templates || []);
      else message.error(r.error || '加载用户工作流失败');
    } catch (e) {
      message.error(e.message || '加载用户工作流失败');
    } finally {
      setUserTemplatesLoading(false);
    }
  };

  // 从用户工作流导入到配置向导
  const openConfigWizardWithTemplate = (filename) => {
    // 打开配置向导（默认加载用户模板）
    setConfigWizardOpen({ source: 'template', filename });
  };

  // ===== 场景规则配置 =====
  // 规则弹窗里的输出类型草稿（scenarioKey → output_type）；输出类型存 capabilities，与 rules/labels 分开保存
  const [ruleCapTypes, setRuleCapTypes] = useState({});

  const openRuleConfig = async () => {
    try {
      const r = await scenarioRulesApi.get();
      if (r.success) {
        setRuleData({ rules: r.rules, labels: r.labels });
        try {
          const list = await apiConfigApi.capabilities();
          setCaps(list || []);
          const types = {};
          for (const c of list || []) { if (c?.key && c.output_type) types[c.key] = c.output_type; }
          setRuleCapTypes(types);
        } catch { /* 能力清单拉取失败时弹窗内不显示输出类型行 */ }
        setRuleConfigOpen(true);
      } else {
        message.error(r.error || '加载场景规则失败');
      }
    } catch (e) {
      message.error(e.message || '加载场景规则失败');
    }
  };

  const saveRules = async () => {
    try {
      await scenarioRulesApi.save(ruleData);
      // 输出类型走 capabilities 存储：只提交有改动的键
      const changed = (caps || []).filter((c) => ruleCapTypes[c.key] && ruleCapTypes[c.key] !== c.output_type);
      if (changed.length > 0) {
        const next = caps.map((c) => (ruleCapTypes[c.key] ? { ...c, output_type: ruleCapTypes[c.key] } : c));
        const saved = await apiConfigApi.saveCapabilities(next);
        setCaps(saved || next);
      }
      message.success(changed.length > 0 ? `场景规则已保存（含 ${changed.length} 项输出类型）` : '场景规则已保存');
      setRuleConfigOpen(false);
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  const resetRules = async () => {
    try {
      const r = await scenarioRulesApi.reset();
      setRuleData({ rules: r.rules, labels: r.labels });
      try {
        const list = await apiConfigApi.capabilities();
        const types = {};
        for (const c of list || []) { if (c?.key && c.output_type) types[c.key] = c.output_type; }
        setRuleCapTypes(types);
      } catch { /* 忽略 */ }
      message.success('已重置为默认');
    } catch (e) {
      message.error(e.message || '重置失败');
    }
  };

  // 规则弹窗内更新某场景的输出类型草稿
  const updateRuleOutputType = (scenarioKey, value) => {
    setRuleCapTypes((prev) => ({ ...prev, [scenarioKey]: value }));
  };

  // 更新某个场景的 required/optional（value 为数组）
  const updateRule = (scenarioKey, field, value) => {
    setRuleData((prev) => {
      const rules = { ...prev.rules };
      const rule = { ...(rules[scenarioKey] || { name: scenarioKey, required: [], optional: [] }) };
      rule[field] = Array.isArray(value) ? value : String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
      rules[scenarioKey] = rule;
      return { ...prev, rules };
    });
  };

  // 把单个参数在 必填 ⇄ 可选 之间转移（不重复，已在另一侧则先移除）
  const moveParam = (scenarioKey, param, from) => {
    setRuleData((prev) => {
      const rules = { ...prev.rules };
      const rule = { ...(rules[scenarioKey] || { name: scenarioKey, required: [], optional: [] }) };
      const target = from === 'required' ? 'optional' : 'required';
      rule[from] = (rule[from] || []).filter((p) => p !== param);
      if (!(rule[target] || []).includes(param)) rule[target] = [...(rule[target] || []), param];
      rules[scenarioKey] = rule;
      return { ...prev, rules };
    });
  };

  // 必填/可选下拉框的已选标签渲染：标签 + ⇄ 按钮（点击把该参数移到另一侧）
  const ruleTagRender = (scenarioKey, from) => (props) => {
    const { label, value, closable, onClose } = props;
    const labelText = ruleData.labels[value] || value;
    return (
      <Tag color="blue" closable={closable} onClose={onClose} style={{ marginInlineEnd: 4 }}>
        <span>{labelText}</span>
        <Button
          type="text"
          size="small"
          icon={<SwapOutlined />}
          title={from === 'required' ? '移到可选' : '移到必填'}
          style={{ marginLeft: 4, padding: 0, height: 18, fontSize: 10, color: '#1677ff' }}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            moveParam(scenarioKey, value, from);
          }}
        />
      </Tag>
    );
  };

  // 更新参数标签
  const updateLabel = (paramKey, value) => {
    setRuleData((prev) => ({ ...prev, labels: { ...prev.labels, [paramKey]: value } }));
  };

  const updateRuleName = (scenarioKey, value) => {
    setRuleData((prev) => {
      const rules = { ...prev.rules };
      const rule = { ...(rules[scenarioKey] || { name: scenarioKey, required: [], optional: [] }) };
      rule.name = value;
      rules[scenarioKey] = rule;
      return { ...prev, rules };
    });
  };

  // 新增场景类型 / 新增参数 —— 打开弹窗（一步填 key + 中文名）
  const openAddModal = (type) => {
    setAddModal({ type });
    addForm.setFieldsValue({ key: '', name: '' });
  };

  const submitAdd = async () => {
    let v;
    try { v = await addForm.validateFields(); } catch { return; }
    const key = (v.key || '').trim();
    const name = (v.name || '').trim() || key;
    if (addModal?.type === 'scenario') {
      if (ruleData.rules[key]) { message.warning('场景已存在'); return; }
      setRuleData((prev) => ({
        ...prev,
        rules: { ...prev.rules, [key]: { name, required: [], optional: [] } },
      }));
    } else {
      if (ruleData.labels[key]) { message.warning('参数已存在'); return; }
      setRuleData((prev) => ({ ...prev, labels: { ...prev.labels, [key]: name } }));
    }
    setAddModal(null);
    message.success(addModal?.type === 'scenario' ? '已新增场景' : '已新增参数');
  };

  // 删除场景类型
  const removeScenario = (scenarioKey) => {
    setRuleData((prev) => {
      const rules = { ...prev.rules };
      delete rules[scenarioKey];
      return { ...prev, rules };
    });
  };

  // 删除参数标签
  const removeLabel = (paramKey) => {
    setRuleData((prev) => {
      const labels = { ...prev.labels };
      delete labels[paramKey];
      return { ...prev, labels };
    });
  };

  // ===== AI 能力管理 =====
  // 输出类型选项（与 paramRegistry.OUTPUT_TYPES 一致；决定生成结果按什么媒体预览/下载）
  const OUTPUT_TYPE_OPTIONS = [
    { value: 'image', label: '🖼️ 图片' },
    { value: 'video', label: '🎬 视频' },
    { value: 'audio', label: '🎵 音频' },
    { value: 'text', label: '💬 文本' },
  ];
  const outputTypeLabel = (t) => ({ image: '图片', video: '视频', audio: '音频', text: '文本' }[t] || t);

  const openCapAdd = () => {
    setCapModal({ index: null, item: { key: '', label: '', desc: '', icon: '', order: caps.length + 1 } });
    capForm.setFieldsValue({ key: '', label: '', desc: '', icon: 'robot', order: caps.length + 1, output_type: 'image' });
  };

  const openCapEdit = (index) => {
    const item = caps[index];
    setCapModal({ index, item });
    capForm.setFieldsValue({ ...item });
  };

  const saveCaps = async () => {
    try {
      const list = await apiConfigApi.saveCapabilities(caps);
      setCaps(list || []);
      message.success('能力清单已保存');
      loadCaps();
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  const deleteCap = async (index) => {
    setCaps((prev) => prev.filter((_, i) => i !== index));
    message.success('已删除（保存后生效）');
  };

  const moveCap = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= caps.length) return;
    setCaps((prev) => {
      const next = [...prev];
      const tmp = next[index];
      next[index] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  const submitCap = async () => {
    let v;
    try { v = await capForm.validateFields(); } catch { return; }
    const item = {
      key: (v.key || '').trim(),
      label: (v.label || '').trim(),
      desc: (v.desc || '').trim(),
      icon: (v.icon || '').trim(),
      order: Number(v.order) || caps.length + 1,
      output_type: v.output_type || 'image',
    };
    if (!item.key) { message.warning('请填写能力 key'); return; }
    if (capModal?.index === null) {
      if (caps.some((c) => c.key === item.key)) { message.warning('能力 key 已存在'); return; }
      setCaps((prev) => [...prev, item]);
    } else {
      setCaps((prev) => prev.map((c, i) => (i === capModal.index ? item : c)));
    }
    setCapModal(null);
    message.success(capModal?.index === null ? '已新增能力（保存后生效）' : '已更新能力（保存后生效）');
  };

  // 内置能力 key 集合：由注册表 builtin 标志区分（后端 registry 为准）

  // ===== 从工作流 JSON 提取节点参数 =====
  const extractParamsFromJson = (jsonText) => {
    try {
      const wf = JSON.parse(jsonText);
      const params = [];
      // 兼容两种格式：节点 map {id: {class_type, inputs}} 或 UI 格式 {nodes: [...]}
      let nodeMap = wf;
      if (Array.isArray(wf.nodes)) {
        nodeMap = {};
        wf.nodes.forEach((n) => { nodeMap[n.id] = { class_type: n.type, inputs: n.inputs, _meta: { title: n.title } }; });
      }
      for (const [nodeId, node] of Object.entries(nodeMap || {})) {
        if (nodeId === 'links' || nodeId === 'groups' || nodeId === 'config' || nodeId === 'extra' || nodeId === 'version') continue;
        const inputs = node?.inputs || {};
        const meta = node?._meta || {};
        const title = meta.title || `节点 ${nodeId}`;
        const ct = node?.class_type || node?.type || '';
        // KSampler
        if (ct === 'KSampler') {
          if (inputs.steps !== undefined) params.push({ key: `steps_${nodeId}`, nodeId, field: 'steps', label: `采样步数 (${title})`, type: 'number', value: inputs.steps });
          if (inputs.cfg !== undefined) params.push({ key: `cfg_${nodeId}`, nodeId, field: 'cfg', label: `CFG (${title})`, type: 'number', value: inputs.cfg });
          if (inputs.seed !== undefined) params.push({ key: `seed_${nodeId}`, nodeId, field: 'seed', label: `种子 (${title})`, type: 'number', value: inputs.seed });
          if (inputs.sampler_name !== undefined) params.push({ key: `sampler_${nodeId}`, nodeId, field: 'sampler_name', label: `采样器 (${title})`, type: 'text', value: inputs.sampler_name });
          if (inputs.scheduler !== undefined) params.push({ key: `scheduler_${nodeId}`, nodeId, field: 'scheduler', label: `调度器 (${title})`, type: 'text', value: inputs.scheduler });
        }
        // Checkpoint / 模型
        if (ct === 'CheckpointLoaderSimple' && inputs.ckpt_name !== undefined) {
          params.push({ key: `ckpt_${nodeId}`, nodeId, field: 'ckpt_name', label: `模型 (${title})`, type: 'text', value: inputs.ckpt_name });
        }
        // 分辨率
        if (ct === 'EmptyLatentImage' || ct === 'EmptySD3LatentImage') {
          if (inputs.width !== undefined) params.push({ key: `width_${nodeId}`, nodeId, field: 'width', label: `宽度 (${title})`, type: 'number', value: inputs.width });
          if (inputs.height !== undefined) params.push({ key: `height_${nodeId}`, nodeId, field: 'height', label: `高度 (${title})`, type: 'number', value: inputs.height });
        }
        // CLIPTextEncode 提示词
        if (ct === 'CLIPTextEncode' && typeof inputs.text === 'string' && !inputs.text.includes('[TEXT_PROMPT]') && !inputs.text.includes('[NEGATIVE_PROMPT]')) {
          params.push({ key: `text_${nodeId}`, nodeId, field: 'text', label: `提示词 (${title})`, type: 'textarea', value: inputs.text });
        }
      }
      setExtractedParams(params);
      return params.length;
    } catch (e) {
      message.error('JSON 解析失败: ' + e.message);
      return 0;
    }
  };

  // ===== 交互式参数映射：解析节点 + 生成 node_mapping =====
  const refreshNodeList = () => {
    const json = form.getFieldValue('workflow_json');
    const list = json && json.trim() ? parseWorkflowNodes(json) : [];
    setNodeList(list);
    return list.length;
  };

  const writeMappingJson = (map) => {
    const mm = {};
    for (const [k, v] of Object.entries(map)) {
      if (!v?.nodeId || !v?.fieldName) continue;
      const p = logicalParams.find((x) => x.key === k);
      mm[k] = { nodeId: v.nodeId, fieldName: v.fieldName, paramLabel: p?.label || k };
    }
    const json = Object.keys(mm).length ? JSON.stringify(mm, null, 2) : '';
    form.setFieldsValue({ node_mapping: json });
  };

  const setMappingField = (paramKey, field, value) => {
    const next = { ...mapping, [paramKey]: { ...(mapping[paramKey] || {}), [field]: value } };
    setMapping(next);
    writeMappingJson(next);
  };

  // 打开编辑弹窗时：解析已有 node_mapping + 节点列表
  useEffect(() => {
    if (!modalOpen) return;
    refreshNodeList();
    const nm = form.getFieldValue('node_mapping') || '';
    const m = {};
    if (nm && nm.trim()) {
      try {
        const parsed = JSON.parse(nm);
        for (const [k, v] of Object.entries(parsed)) m[k] = { nodeId: v.nodeId, fieldName: v.fieldName };
      } catch {}
    }
    setMapping(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen]);

  const onExtractParams = () => {
    // 优先用 form store，其次回退到 DOM textarea（兼容未触发 onChange 的场景）
    let json = form.getFieldValue('workflow_json');
    if (!json || !json.trim()) {
      const ta = document.querySelector('.ant-modal-content textarea');
      json = ta?.value || '';
    }
    if (!json.trim()) { message.warning('请先填写工作流 JSON'); return; }
    const n = extractParamsFromJson(json);
    if (n) message.success(`已提取 ${n} 个节点参数`);
  };

  // 把提取的参数写回 workflow_json
  const applyExtractedParams = () => {
    let json = form.getFieldValue('workflow_json');
    if (!json || !json.trim()) {
      const ta = document.querySelector('.ant-modal-content textarea');
      json = ta?.value || '';
    }
    if (!json) return;
    try {
      let wf = JSON.parse(json);
      // 记录哪些字段被改过
      let changed = false;
      extractedParams.forEach((p) => {
        const val = form.getFieldValue(`param_${p.key}`);
        if (val !== undefined && val !== '' && String(val) !== String(p.value)) {
          if (wf[p.nodeId]?.inputs) wf[p.nodeId].inputs[p.field] = p.type === 'number' ? Number(val) : val;
          else if (wf.nodes) {
            const n = wf.nodes.find((x) => String(x.id) === String(p.nodeId));
            if (n) n.inputs[p.field] = p.type === 'number' ? Number(val) : val;
          }
          changed = true;
        }
      });
      if (changed) {
        form.setFieldsValue({ workflow_json: JSON.stringify(wf, null, 2) });
        message.success('参数已写回 workflow JSON');
      } else {
        message.info('没有修改的参数');
      }
    } catch (e) {
      message.error('写回失败: ' + e.message);
    }
  };

  const columns = [
    { title: '名称', dataIndex: 'name', render: (n, r) => (
      <Space>
        <Typography.Link onClick={() => setDetail(r)}>{n}</Typography.Link>
        {r.source === 'builtin' && <Tag color="purple">内置</Tag>}
      </Space>
    )},
    { title: '类型', dataIndex: 'scenario_type', width: 110, render: (t) => <Tag color="blue">{t}</Tag> },
    { title: '节点', dataIndex: 'node_count', width: 70, render: (v) => v ?? '-' },
    { title: '预设', dataIndex: 'preset_count', width: 70, render: (v) => (v || 0) > 0 ? <Tag color="green">{v}</Tag> : '-' },
    { title: '启用', dataIndex: 'enabled', width: 80, render: (v, r) => (
      <Switch size="small" checked={v === 1} onChange={(c) => toggleEnabled(r, c)} />
    )},
    { title: '操作', width: 190, render: (_, r) => (
      <Space>
        {r.source === 'builtin' ? (
          <Tooltip title="复制为自定义">
            <Button size="small" icon={<CopyOutlined />} onClick={() => onDuplicate(r.id)}>复制</Button>
          </Tooltip>
        ) : (
          <>
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)} />
            <Popconfirm title="确定删除？" onConfirm={() => onDelete(r.id)}>
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </>
        )}
        <Tooltip title="创建预设">
          <Button size="small" type="primary" ghost icon={<ToolOutlined />} onClick={() => { setEditing(null); setWizardOpen({ mode: 'preset', workflowId: r.id }); }}>预设</Button>
        </Tooltip>
      </Space>
    )},
  ];

  const presetColumns = [
    { title: '名称', dataIndex: 'name' },
    { title: '工作流', dataIndex: 'workflowName', render: (w, r) => w || r.workflowId },
    { title: '参数', dataIndex: 'parameters', render: (p) => {
      const obj = typeof p === 'object' ? p : {};
      const keys = Object.keys(obj);
      if (!keys.length) return '-';
      return keys.map((k) => <Tag key={k} style={{ fontSize: 11 }}>{k}={obj[k]}</Tag>);
    }},
    { title: '标签', dataIndex: 'tags', render: (t) => (Array.isArray(t) ? t.map((x) => <Tag key={x} color="orange" style={{ fontSize: 11 }}>{x}</Tag>) : '-') },
    { title: '创建时间', dataIndex: 'createdAt', width: 150, render: (v) => v ? String(v).slice(0, 16).replace('T', ' ') : '-' },
    { title: '操作', width: 120, render: (_, r) => (
      <Space>
        <Tooltip title="复制为预设">
          <Button size="small" icon={<CopyOutlined />} onClick={() => { setEditing(null); setWizardOpen({ mode: 'preset', preset: r }); }} />
        </Tooltip>
        <Popconfirm title="确定删除？" onConfirm={() => onDeletePreset(r.id)}>
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      </Space>
    )},
  ];

  // ===== 用户保存的工作流模板列 =====
  const templateColumns = [
    { title: '名称', dataIndex: 'name', render: (n, r) => (
      <Space>
        <Typography.Text strong>{n}</Typography.Text>
        {r.isApp && <Tag color="green">应用</Tag>}
        {!r.isApp && <Tag color="blue">工作流</Tag>}
      </Space>
    )},
    { title: '节点', dataIndex: 'nodeCount', width: 80, render: (v) => <Tag>{v} 节点</Tag> },
    { title: '文件', dataIndex: 'filename', ellipsis: true, render: (f) => <Typography.Text type="secondary" style={{ fontSize: 12 }}>{f}</Typography.Text> },
    { title: '大小', dataIndex: 'size', width: 90, render: (v) => `${Math.round((v || 0) / 1024)}KB` },
    { title: '修改时间', dataIndex: 'mtime', width: 150, render: (v) => v ? new Date(v).toLocaleString('zh-CN', { hour12: false }).slice(0, 16) : '-' },
    { title: '操作', width: 130, render: (_, r) => (
      <Button size="small" type="primary" icon={<ToolOutlined />} onClick={() => openConfigWizardWithTemplate(r.filename)}>导入配置</Button>
    )},
  ];

  return (
    <div>
      {/* ComfyUI 全局地址配置 */}
      <Card size="small" style={{ marginBottom: 12 }}>
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space wrap>
            <ApiOutlined style={{ color: '#722ed1' }} />
            <Typography.Text strong>ComfyUI 全局地址</Typography.Text>
            <Input
              value={comfyuiEndpoint}
              onChange={(e) => setComfyuiEndpoint(e.target.value)}
              style={{ width: 280 }}
              placeholder="http://127.0.0.1:8188"
              addonBefore="http://"
            />
            <Button size="small" onClick={saveComfyuiEndpoint}>保存</Button>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>用于拉取历史工作流，也作为各 ComfyUI 配置的默认地址</Typography.Text>
          </Space>
          <Button icon={<CloudDownloadOutlined />} onClick={() => setConfigWizardOpen({ source: 'history' })}>从 ComfyUI 拉取</Button>
          <Button icon={<SettingOutlined />} onClick={openRuleConfig}>场景规则</Button>
        </Space>
      </Card>

      <Tabs
        items={[
          {
            key: 'workflows',
            label: `工作流卡片 (${list.length})`,
            children: (
              <>
                <Row gutter={16} style={{ marginBottom: 16 }}>
                  <Col span={5}><Card size="small"><Statistic title="总工作流" value={list.length} /></Card></Col>
                  <Col span={5}><Card size="small"><Statistic title="内置" value={list.filter((w) => w.source === 'builtin').length} valueStyle={{ color: '#722ed1' }} /></Card></Col>
                  <Col span={5}><Card size="small"><Statistic title="自定义" value={list.filter((w) => w.source !== 'builtin').length} valueStyle={{ color: '#1677ff' }} /></Card></Col>
                  <Col span={5}><Card size="small"><Statistic title="参数预设" value={stats?.totalPresets || 0} valueStyle={{ color: '#52c41a' }} /></Card></Col>
                </Row>
                <Space style={{ marginBottom: 12, flexWrap: 'wrap' }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建工作流</Button>
                  <Select value={sourceFilter} onChange={setSourceFilter} style={{ width: 120 }} allowClear placeholder="来源"
                    options={[{ value: 'builtin', label: '内置' }, { value: 'custom', label: '自定义' }]} />
                  <Select value={typeFilter} onChange={setTypeFilter} style={{ width: 140 }} allowClear placeholder="能力类型"
                    options={SCENARIO_OPTIONS} />
                  <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
                  <Upload accept=".json" showUploadList={false} beforeUpload={onUpload}>
                    <Button icon={<UploadOutlined />}>上传工作流</Button>
                  </Upload>
                  <Button icon={<DownloadOutlined />} onClick={onSyncBuiltin}>同步内置</Button>
                  <Button icon={<ToolOutlined />} onClick={() => setConfigWizardOpen({ source: 'config' })}>配置向导</Button>
                </Space>
                <Table rowKey="id" columns={columns} dataSource={list} loading={loading} pagination={{ pageSize: 10 }} size="small" />
              </>
            ),
          },
          {
            key: 'presets',
            label: `参数预设 (${presets.length})`,
            children: (
              <>
                <Space style={{ marginBottom: 12 }}>
                  <Statistic title="总预设" value={stats?.totalPresets || 0} />
                  <Statistic title="涉及工作流" value={stats?.totalWorkflows || 0} style={{ marginLeft: 24 }} />
                  <Statistic title="标签数" value={stats?.byTag?.length || 0} style={{ marginLeft: 24 }} />
                </Space>
                <Space style={{ marginBottom: 12 }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setWizardOpen({ mode: 'preset' })}>新建预设</Button>
                </Space>
                <Table rowKey="id" columns={presetColumns} dataSource={presets} loading={loading} pagination={{ pageSize: 10 }} size="small" />
              </>
            ),
          },
          {
            key: 'usertemplates',
            label: `用户工作流 (${userTemplates.length})`,
            children: (
              <>
                <Space style={{ marginBottom: 12, flexWrap: 'wrap' }}>
                  <Select value={templateFilter} onChange={setTemplateFilter} style={{ width: 130 }} allowClear placeholder="类型"
                    options={[{ value: 'app', label: '应用 (.app.json)' }, { value: 'normal', label: '普通工作流' }]} />
                  <Button icon={<ReloadOutlined />} onClick={loadUserTemplates} loading={userTemplatesLoading}>刷新</Button>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>来自 ComfyUI 用户保存的工作流目录</Typography.Text>
                </Space>
                <Table
                  rowKey="filename"
                  columns={templateColumns}
                  dataSource={userTemplates.filter((t) => !templateFilter || (templateFilter === 'app' ? t.isApp : !t.isApp))}
                  loading={userTemplatesLoading}
                  pagination={{ pageSize: 10 }}
                  size="small"
                />
              </>
            ),
          },
          {
            key: 'capabilities',
            label: `能力管理 (${caps.length})`,
            children: (
              <>
                <Space style={{ marginBottom: 12, flexWrap: 'wrap' }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={openCapAdd}>新增能力</Button>
                  <Button type="primary" ghost icon={<SettingOutlined />} onClick={saveCaps} loading={capLoading}>保存清单</Button>
                  <Button icon={<ReloadOutlined />} onClick={loadCaps} loading={capLoading}>刷新</Button>
                  <Popconfirm title="重置为默认能力清单？" onConfirm={async () => {
                    try {
                      const r = await apiConfigApi.resetCapabilities();
                      setCaps(r || []);
                      message.success('已重置为默认');
                    } catch (e) {
                      message.error(e.message || '重置失败');
                    }
                  }}>
                    <Button danger icon={<ReloadOutlined />}>重置默认</Button>
                  </Popconfirm>
                </Space>
                <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 12 }}>
                  自定义 AI 能力清单（后端 registry：默认 + 用户覆盖合并，按 order 排序）。增删改后点击「保存清单」生效；
                  输出类型决定生成结果的预览与下载方式（ComfyUI 分支会按工作流实际输出产物下载）；
                  新能力 key 仅作展示，具体生成逻辑需在代码中实现。
                </Typography.Paragraph>
                <Spin spinning={capLoading}>
                  <div style={{ maxHeight: 440, overflow: 'auto' }}>
                    {caps.length === 0 && !capLoading && <Empty description="暂无能力，点击「新增能力」添加" />}
                    {caps.map((c, i) => {
                      const isBuiltin = !!c.builtin;
                      return (
                        <Card
                          key={c.key || i}
                          size="small"
                          style={{ marginBottom: 12 }}
                          title={
                            <Space wrap>
                              <Typography.Text strong>{c.label || c.key}</Typography.Text>
                              <Tag>{c.key}</Tag>
                              {isBuiltin ? <Tag color="purple">内置</Tag> : <Tag color="orange" icon={<WarningOutlined />}>自定义</Tag>}
                              {c.icon && <Tag>icon: {c.icon}</Tag>}
                              <Tag color="blue">order: {c.order ?? i + 1}</Tag>
                              {c.output_type && <Tag color="geekblue">输出: {outputTypeLabel(c.output_type)}</Tag>}
                              {c.desc && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{c.desc}</Typography.Text>}
                              {!isBuiltin && <Typography.Text type="warning" style={{ fontSize: 11 }}>需代码支持生成逻辑</Typography.Text>}
                            </Space>
                          }
                          extra={
                            <Space size={4}>
                              <Tooltip title="上移"><Button size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => moveCap(i, -1)} /></Tooltip>
                              <Tooltip title="下移"><Button size="small" icon={<ArrowDownOutlined />} disabled={i === caps.length - 1} onClick={() => moveCap(i, 1)} /></Tooltip>
                              <Tooltip title="编辑"><Button size="small" icon={<EditOutlined />} onClick={() => openCapEdit(i)} /></Tooltip>
                              <Tooltip title="删除"><Button size="small" danger icon={<DeleteOutlined />} onClick={() => deleteCap(i)} /></Tooltip>
                            </Space>
                          }
                        >
                          {!isBuiltin && (
                            <Typography.Paragraph type="warning" style={{ fontSize: 12, margin: 0 }}>
                              ⚠️ 新增能力仅登记在能力清单中，debug/生成调用需在服务端实现对应 api_type 的分支，否则「不支持」。
                            </Typography.Paragraph>
                          )}
                        </Card>
                      );
                    })}
                  </div>
                </Spin>
              </>
            ),
          },
        ]}
      />

      {/* 新建/编辑工作流 */}
      <Modal title={editing ? '编辑工作流' : '新建工作流'} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={onSave} okText="保存" width={720} destroyOnClose>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例如：SDXL 写实 20 步" />
          </Form.Item>
          <Form.Item name="scenario_type" label="类型">
            <Select options={SCENARIO_OPTIONS} />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="工作流用途说明" />
          </Form.Item>
          <Form.Item name="workflow_json" label="工作流 JSON (ComfyUI API 格式)" rules={[{ required: true, message: '请输入工作流 JSON' }]}>
            <Input.TextArea rows={12} onChange={() => refreshNodeList()} style={{ fontFamily: 'monospace', fontSize: 12 }} placeholder='{"1": {"class_type": "CheckpointLoaderSimple", "inputs": {...}}, ...}' />
          </Form.Item>
          <Form.Item label={null}>
            <Space wrap>
              <Button icon={<FieldTimeOutlined />} onClick={onExtractParams}>从 JSON 提取节点参数</Button>
              {extractedParams.length > 0 && (
                <>
                  <Button type="primary" onClick={applyExtractedParams}>写回参数到 JSON</Button>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>提取到 {extractedParams.length} 个参数，可编辑后写回</Typography.Text>
                </>
              )}
            </Space>
          </Form.Item>
          {extractedParams.length > 0 && (
            <div style={{ maxHeight: 300, overflow: 'auto', border: '1px solid #eee', borderRadius: 8, padding: 12, marginBottom: 12 }}>
              <Typography.Text strong style={{ display: 'block', marginBottom: 8 }}>可调节点参数</Typography.Text>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {extractedParams.map((p) => (
                  <Form.Item key={p.key} name={`param_${p.key}`} label={p.label} initialValue={p.value} style={{ marginBottom: 8 }}>
                    {p.type === 'number' ? (
                      <InputNumber style={{ width: '100%' }} />
                    ) : p.type === 'textarea' ? (
                      <Input.TextArea rows={2} style={{ fontSize: 12 }} />
                    ) : (
                      <Input />
                    )}
                  </Form.Item>
                ))}
              </div>
            </div>
          )}
          <Form.Item label="参数映射" tooltip="把逻辑参数（prompt/steps/图像/视频/音频…）映射到工作流节点字段；生成时自动注入对应节点">
            <Card size="small" style={{ background: '#fafafa' }}>
              <Space style={{ marginBottom: 8 }}>
                <Button size="small" icon={<SettingOutlined />} onClick={refreshNodeList}>解析节点</Button>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>{nodeList.length} 个节点</Typography.Text>
                {form.getFieldValue('node_mapping') && <Button size="small" type="link" onClick={() => { setMapping({}); form.setFieldsValue({ node_mapping: '' }); }}>清空</Button>}
              </Space>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflow: 'auto', paddingRight: 4 }}>
                {logicalParams.map((p) => {
                  const m = mapping[p.key] || {};
                  const node = nodeList.find((n) => n.id === m.nodeId);
                  return (
                    <div key={p.key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Tooltip title={p.media ? '媒体槽位（生成时从资产注入）' : '可注入标量参数'}>
                        <span style={{ width: 108, fontSize: 12, flexShrink: 0 }}>{p.label}</span>
                      </Tooltip>
                      <Select
                        size="small" allowClear showSearch placeholder="选择节点" style={{ flex: 1, maxWidth: 220 }}
                        value={m.nodeId || undefined}
                        optionFilterProp="label"
                        options={nodeList.map((n) => ({ value: n.id, label: `${n.id} · ${n.title || n.class_type}` }))}
                        onChange={(v) => setMappingField(p.key, 'nodeId', v)}
                      />
                      <Select
                        size="small" allowClear showSearch placeholder="字段" style={{ flex: 1, maxWidth: 160 }}
                        value={m.fieldName || undefined}
                        optionFilterProp="label"
                        options={(node?.fields || []).map((f) => ({ value: f, label: f }))}
                        onChange={(v) => setMappingField(p.key, 'fieldName', v)}
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          </Form.Item>
          <Form.Item name="node_mapping" label="生成的参数映射 JSON (node_mapping)">
            <Input.TextArea readOnly rows={3} style={{ fontFamily: 'monospace', fontSize: 12 }} placeholder='{"prompt": {"nodeId": "3", "fieldName": "text", "paramLabel": "正向提示词"}}' />
          </Form.Item>
          <Form.Item name="enabled" label="启用" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* 详情 */}
      <Modal title={detail?.name || '工作流详情'} open={!!detail} onCancel={() => setDetail(null)} footer={<Button onClick={() => setDetail(null)}>关闭</Button>} width={640}>
        {detail && (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="名称">{detail.name} {detail.source === 'builtin' && <Tag color="purple">内置</Tag>}</Descriptions.Item>
            <Descriptions.Item label="类型"><Tag color="blue">{detail.scenario_type}</Tag></Descriptions.Item>
            <Descriptions.Item label="节点数">{detail.node_count ?? '-'}</Descriptions.Item>
            <Descriptions.Item label="预设数"><Tag color="green">{detail.preset_count || 0}</Tag></Descriptions.Item>
            <Descriptions.Item label="描述">{detail.description || '-'}</Descriptions.Item>
            <Descriptions.Item label="状态">{detail.enabled === 1 ? <Tag color="success">启用</Tag> : <Tag>停用</Tag>}</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>

      {/* 配置向导 / 预设向导 */}
      <WorkflowWizard
        open={!!wizardOpen}
        onClose={() => setWizardOpen(null)}
        mode={wizardOpen?.mode || 'config'}
        initialWorkflowId={wizardOpen?.workflowId}
        onApply={(result) => {
          if (wizardOpen?.mode === 'config') {
            // 展示生成的 extra_config
            Modal.info({
              title: '生成的 extra_config',
              content: <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 8, fontSize: 12, overflow: 'auto', maxHeight: 300 }}>{JSON.stringify(result, null, 2)}</pre>,
              okText: '复制使用',
            });
          }
          load();
        }}
      />

      {/* 分步配置向导（导入/历史 → 场景 → 参数映射 → 保存） */}
      <WorkflowConfigWizard
        open={!!configWizardOpen}
        onClose={() => setConfigWizardOpen(false)}
        onSaved={() => load()}
        initialTemplate={configWizardOpen?.filename}
      />

      {/* 场景参数规则配置 */}
      <Modal
        title="场景参数规则配置"
        open={ruleConfigOpen}
        onCancel={() => setRuleConfigOpen(false)}
        width={900}
        footer={
          <Space>
            <Button onClick={resetRules}>重置默认</Button>
            <Button onClick={() => setRuleConfigOpen(false)}>取消</Button>
            <Button type="primary" onClick={saveRules}>保存</Button>
          </Space>
        }
      >
        <Tabs
          items={[
            {
              key: 'scenarios',
              label: '场景参数',
              children: (
                <>
                  <Button type="dashed" icon={<PlusOutlined />} onClick={() => openAddModal('scenario')} style={{ marginBottom: 12 }}>新增场景类型</Button>
                  <div style={{ maxHeight: 440, overflow: 'auto' }}>
                    {Object.entries(ruleData.rules).map(([scenarioKey, rule]) => (
                      <Card
                        key={scenarioKey}
                        size="small"
                        title={<Space><Typography.Text>{rule?.name || scenarioKey}</Typography.Text><Tag>{scenarioKey}</Tag></Space>}
                        style={{ marginBottom: 12 }}
                        extra={<Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeScenario(scenarioKey)} />}
                      >
                        <Space direction="vertical" style={{ width: '100%' }} size={8}>
                          <Space wrap>
                            <Typography.Text style={{ width: 90 }}>场景名:</Typography.Text>
                            <Input value={rule?.name || ''} onChange={(e) => updateRuleName(scenarioKey, e.target.value)} style={{ width: 180 }} />
                          </Space>
                          {caps.some((c) => c.key === scenarioKey) && (
                            <Space wrap>
                              <Typography.Text style={{ width: 90 }}>输出类型:</Typography.Text>
                              <Select
                                value={ruleCapTypes[scenarioKey] || 'image'}
                                onChange={(v) => updateRuleOutputType(scenarioKey, v)}
                                style={{ width: 180 }}
                                options={OUTPUT_TYPE_OPTIONS}
                              />
                              <Typography.Text type="secondary" style={{ fontSize: 12 }}>决定生成结果的预览/下载方式</Typography.Text>
                            </Space>
                          )}
                          <Space wrap align="start">
                            <Typography.Text style={{ width: 90, paddingTop: 4 }}>必填参数:</Typography.Text>
                            <Select
                              mode="multiple"
                              value={rule?.required || []}
                              onChange={(v) => updateRule(scenarioKey, 'required', v)}
                              style={{ width: 380 }}
                              placeholder="选择必填参数"
                              options={Object.keys(ruleData.labels).map((k) => ({ value: k, label: `${ruleData.labels[k] || k} (${k})` }))}
                              tagRender={ruleTagRender(scenarioKey, 'required')}
                              allowClear
                            />
                          </Space>
                          <Space wrap align="start">
                            <Typography.Text style={{ width: 90, paddingTop: 4 }}>可选参数:</Typography.Text>
                            <Select
                              mode="multiple"
                              value={rule?.optional || []}
                              onChange={(v) => updateRule(scenarioKey, 'optional', v)}
                              style={{ width: 380 }}
                              placeholder="选择可选参数"
                              options={Object.keys(ruleData.labels).map((k) => ({ value: k, label: `${ruleData.labels[k] || k} (${k})` }))}
                              tagRender={ruleTagRender(scenarioKey, 'optional')}
                              allowClear
                            />
                          </Space>
                        </Space>
                      </Card>
                    ))}
                  </div>
                </>
              ),
            },
            {
              key: 'labels',
              label: '参数标签',
              children: (
                <>
                  <Space style={{ marginBottom: 12 }}>
                    <Typography.Paragraph type="secondary" style={{ margin: 0 }}>为每个参数配置显示的中文标签（配置向导 Step 3 中显示）</Typography.Paragraph>
                    <Button type="dashed" icon={<PlusOutlined />} onClick={() => openAddModal('label')}>新增参数</Button>
                  </Space>
                  <div style={{ maxHeight: 440, overflow: 'auto' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      {Object.entries(ruleData.labels).map(([key, label]) => (
                        <Space key={key} style={{ width: '100%' }}>
                          <Typography.Text style={{ width: 110 }}>{key}:</Typography.Text>
                          <Input value={label} onChange={(e) => updateLabel(key, e.target.value)} />
                          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => removeLabel(key)} />
                        </Space>
                      ))}
                    </div>
                  </div>
                </>
              ),
            },
          ]}
        />
      </Modal>

      {/* 新增场景 / 新增参数 —— 一步填写 key + 中文名 */}
      <Modal
        title={addModal?.type === 'scenario' ? '新增场景类型' : '新增参数'}
        open={!!addModal}
        onCancel={() => setAddModal(null)}
        onOk={submitAdd}
        destroyOnClose
      >
        <Form form={addForm} layout="vertical">
          <Form.Item
            label={addModal?.type === 'scenario' ? '场景 key' : '参数 key'}
            name="key"
            rules={[{ required: true, message: '请填写 key' }]}
            extra={addModal?.type === 'scenario' ? '如 text2image_x（英文，用于存储标识）' : '如 batch_size（英文，用于存储标识）'}
          >
            <Input placeholder={addModal?.type === 'scenario' ? 'text2image_x' : 'batch_size'} />
          </Form.Item>
          <Form.Item
            label={addModal?.type === 'scenario' ? '场景中文名' : '参数中文标签'}
            name="name"
          >
            <Input placeholder={addModal?.type === 'scenario' ? '文生图扩展' : '批量大小'} />
          </Form.Item>
        </Form>
      </Modal>

      {/* 新增 / 编辑能力 */}
      <Modal
        title={capModal?.index === null ? '新增能力' : '编辑能力'}
        open={!!capModal}
        onCancel={() => setCapModal(null)}
        onOk={submitCap}
        destroyOnClose
      >
        <Form form={capForm} layout="vertical">
          <Form.Item
            label="能力 key（api_type / scenario_type）"
            name="key"
            rules={[{ required: true, message: '请填写能力 key' }]}
            extra="如 ref2va（英文，用于存储标识与调用分支）"
          >
            <Input placeholder="ref2va" disabled={capModal?.index !== null} />
          </Form.Item>
          <Form.Item label="显示名称" name="label" rules={[{ required: true, message: '请填写名称' }]}>
            <Input placeholder="参考生视频" />
          </Form.Item>
          <Form.Item
            label="输出类型"
            name="output_type"
            rules={[{ required: true, message: '请选择输出类型' }]}
            extra="该场景生成结果的主产物类型，决定调试/生成的预览与下载方式"
          >
            <Select options={OUTPUT_TYPE_OPTIONS} placeholder="选择输出类型" />
          </Form.Item>
          <Form.Item label="描述" name="desc">
            <Input placeholder="能力用途说明" />
          </Form.Item>
          <Form.Item label="图标 (icon 名)" name="icon">
            <Input placeholder="robot / picture / video / play / film / audio / music" />
          </Form.Item>
          <Form.Item label="排序 (order)" name="order">
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
