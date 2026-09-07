import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal, Steps, Button, Space, Select, Input, Tag, Typography, Card, Empty, Spin,
  Form, message, Alert, Divider,
} from 'antd';
import {
  ArrowLeftOutlined, ArrowRightOutlined, CheckOutlined, UploadOutlined,
  CloudDownloadOutlined, ApiOutlined,
} from '@ant-design/icons';
import { workflowApi, settingsApi, scenarioRulesApi } from '../services/studioApi';
import { useParamRegistry } from '../context/ParamRegistryContext';

/**
 * 分步配置向导（对齐旧版 workflow-manager）
 * Step 1: 导入工作流（上传 JSON / 从 ComfyUI 历史）
 * Step 2: 选择场景类型（决定必填参数）
 * Step 3: 参数映射（每个逻辑参数 → 选择节点 + 字段，从 ComfyUI /object_info 读字段）
 * Step 4: 验证保存
 *
 * 场景参数规则（required/optional + 中文标签）唯一来源：/api/scenario-rules（后端由参数注册表派生 + 定制层覆盖）。
 * 本地不再维护 SCENARIO_RULES/PARAM_LABELS；注册表加载失败时用 registry 派生的回退值兜底。
 */
export default function WorkflowConfigWizard({ open, onClose, onSaved, initialTemplate }) {
  const [step, setStep] = useState(0);
  const [rawWorkflow, setRawWorkflow] = useState(null); // 原始工作流对象
  const [nodeMap, setNodeMap] = useState({}); // 节点 map {id: {type, title}}
  const [fileName, setFileName] = useState('');
  const [wfName, setWfName] = useState('');
  const [scenarioType, setScenarioType] = useState('');
  const [mapping, setMapping] = useState({}); // {paramName: {nodeId, fieldName, ...}}
  const [nodeFields, setNodeFields] = useState({}); // {nodeId: {fieldNames: [], inputs: {}}}
  const [comfyuiEndpoint, setComfyuiEndpoint] = useState('http://127.0.0.1:8188');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyEntries, setHistoryEntries] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loadingNode, setLoadingNode] = useState(null);
  const [saving, setSaving] = useState(false);
  const [userTemplates, setUserTemplates] = useState([]);
  const [userTemplatesLoading, setUserTemplatesLoading] = useState(false);
  const [rules, setRules] = useState({});
  const [labels, setLabels] = useState({});
  const [covMissing, setCovMissing] = useState(null); // 服务端体检结果：工作流缺必填参数注入目标
  // 注册表派生的回退规则（scenarioRulesApi 失败/未返回时兜底，避免向导 Step 2 空白）
  const { capabilities } = useParamRegistry();
  const registryRules = useMemo(() => {
    const r = {};
    (capabilities || []).forEach((c) => {
      if (c.required || c.optional) r[c.key] = { name: c.label || c.key, required: c.required || [], optional: c.optional || [] };
    });
    return r;
  }, [capabilities]);
  const registryLabels = useMemo(() => {
    const l = {};
    (capabilities || []).forEach((c) => (c.params || []).forEach((p) => { l[p.key] = p.label; }));
    return l;
  }, [capabilities]);
  const fileRef = useRef(null);

  // 从后端加载场景规则（可配置的必填/可选参数 + 标签）；失败/空时回退注册表派生值
  useEffect(() => {
    if (open) {
      scenarioRulesApi.get().then((r) => {
        if (r.success) {
          if (r.rules && Object.keys(r.rules).length) setRules(r.rules);
          else setRules(registryRules);
          if (r.labels && Object.keys(r.labels).length) setLabels(r.labels);
          else setLabels(registryLabels);
        }
      }).catch(() => {
        setRules(registryRules);
        setLabels(registryLabels);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 注册表晚于组件加载时，若规则仍为空则回退填充（避免 Step 2 空白）
  useEffect(() => {
    setRules((prev) => (Object.keys(prev).length === 0 && Object.keys(registryRules).length > 0 ? registryRules : prev));
    setLabels((prev) => (Object.keys(prev).length === 0 && Object.keys(registryLabels).length > 0 ? registryLabels : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registryRules, registryLabels]);

  useEffect(() => {
    if (open) {
      setStep(0);
      setRawWorkflow(null);
      setNodeMap({});
      setFileName('');
      setWfName('');
      setScenarioType('');
      setMapping({});
      setNodeFields({});
      setCovMissing(null);
      settingsApi.get('comfyui_endpoint').then((r) => { if (r.value) setComfyuiEndpoint(r.value); }).catch(() => {});
      // 指定了初始模板则自动加载
      if (initialTemplate) {
        setTimeout(() => loadFromUserTemplate(initialTemplate), 100);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTemplate]);

  // ===== 从工作流对象构建节点 map =====
  const buildNodeMap = useCallback((wf) => {
    const map = {};
    let name = fileName;
    if (Array.isArray(wf.nodes)) {
      wf.nodes.forEach((n) => {
        map[n.id] = { type: n.type, title: n.title || n.type, inputs: n.inputs || [] };
      });
      if (wf.name) name = wf.name;
    } else {
      Object.entries(wf).forEach(([id, n]) => {
        if (id === 'links' || id === 'groups' || id === 'config' || id === 'extra' || id === 'version') return;
        if (n?.class_type || n?.type) {
          map[id] = { type: n.class_type || n.type, title: n._meta?.title || n.title || '', inputs: n.inputs || [] };
        }
      });
      if (wf.name) name = wf.name;
    }
    setNodeMap(map);
    if (!wfName) setWfName(name || '');
  }, [fileName, wfName]);

  // ===== 加载节点字段（从 ComfyUI /object_info） =====
  const loadNodeFields = useCallback(async (nodeId, nodeType) => {
    setLoadingNode(nodeId);
    try {
      const r = await workflowApi.nodeInfo(nodeType, comfyuiEndpoint);
      if (r.success) {
        setNodeFields((prev) => ({ ...prev, [nodeId]: { fieldNames: r.inputNames, inputs: r.inputs } }));
      } else {
        message.error(r.error || '获取节点字段失败');
      }
    } catch (e) {
      message.error(e.message || '获取节点字段失败');
    } finally {
      setLoadingNode(null);
    }
  }, [comfyuiEndpoint]);

  // ===== Step 1: 处理文件上传 =====
  const handleFile = async (file) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      setRawWorkflow(data);
      setFileName(file.name.replace(/\.json$/i, ''));
      buildNodeMap(data);
      message.success('工作流已加载');
    } catch (e) {
      message.error('JSON 格式错误: ' + e.message);
    }
    return false;
  };

  // ===== Step 1: 从 ComfyUI 历史导入 =====
  const openHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      const r = await workflowApi.history(comfyuiEndpoint);
      if (r.success) setHistoryEntries(r.entries || []);
      else message.error(r.error || '拉取失败');
    } catch (e) {
      message.error(e.message || '拉取失败');
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadFromHistory = async (promptId) => {
    try {
      const r = await workflowApi.getHistoryWorkflow(promptId, comfyuiEndpoint);
      if (r.success) {
        const wf = r.workflow;
        setRawWorkflow(wf);
        setFileName(`history_${promptId.slice(0, 8)}`);
        buildNodeMap(wf);
        setHistoryOpen(false);
        message.success('工作流已从历史加载');
      } else {
        message.error(r.error || '加载失败');
      }
    } catch (e) {
      message.error(e.message || '加载失败');
    }
  };

  // ===== 从 ComfyUI 用户保存的工作流导入 =====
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

  const loadFromUserTemplate = async (filename) => {
    try {
      const r = await workflowApi.userTemplate(filename);
      if (r.success) {
        setRawWorkflow(r.workflow);
        setFileName(r.filename.replace(/\.json$/i, '').replace(/\.app$/i, ''));
        buildNodeMap(r.workflow);
        message.success('工作流已从用户模板加载');
      } else {
        message.error(r.error || '加载失败');
      }
    } catch (e) {
      message.error(e.message || '加载失败');
    }
  };

  // ===== Step 3: 选择节点 =====
  const onSelectNode = async (paramName, nodeId) => {
    if (!nodeId) {
      setMapping((prev) => { const n = { ...prev }; delete n[paramName]; return n; });
      return;
    }
    const node = nodeMap[nodeId];
    if (!node) return;
    // 加载节点字段
    if (!nodeFields[nodeId]) {
      await loadNodeFields(nodeId, node.type);
    }
    setMapping((prev) => ({ ...prev, [paramName]: { ...(prev[paramName] || {}), nodeId, nodeType: node.type, nodeTitle: node.title } }));
  };

  // ===== Step 3: 选择字段 =====
  const onSelectField = (paramName, fieldName) => {
    setMapping((prev) => ({ ...prev, [paramName]: { ...(prev[paramName] || {}), fieldName } }));
  };

  // ===== Step 3: 手动输入字段 =====
  const onManualField = (paramName) => {
    setMapping((prev) => {
      const cur = prev[paramName] || {};
      const manual = !cur.manual;
      return { ...prev, [paramName]: { ...cur, manual, fieldName: manual ? '' : cur.fieldName } };
    });
  };

  // ===== 场景的必填/可选参数 =====
  const currentRule = rules[scenarioType] || null;
  const missingRequired = currentRule ? currentRule.required.filter((p) => !mapping[p]?.nodeId || !mapping[p]?.fieldName) : [];

  // ===== 保存 =====
  const onSave = async () => {
    if (!rawWorkflow || !scenarioType) { message.warning('请先导入工作流并选择场景'); return; }
    if (missingRequired.length > 0) {
      message.warning(`必填参数未配置: ${missingRequired.map((p) => labels[p] || p).join(', ')}`);
      return;
    }
    if (!wfName.trim()) { message.warning('请输入工作流名称'); return; }
    setSaving(true);
    try {
      // 服务端同款体检预检：参数映射齐但工作流本身缺注入目标（如无 LoadImage）也提前拦下
      try {
        const cov = await workflowApi.coverage({ workflow_json: rawWorkflow, node_mapping: mapping, cap: scenarioType });
        if (cov?.missing?.length) {
          setCovMissing(cov);
          message.error('工作流缺少必填参数的注入目标，无法保存');
          return;
        }
        setCovMissing(null);
      } catch { /* 预检失败不拦保存，服务端保存时仍会强制体检 */ }
      const payload = {
        name: wfName.trim(),
        scenario_type: scenarioType,
        workflow_json: rawWorkflow,
        node_mapping: mapping,
        description: `从配置向导创建（${scenarioType}）`,
        comfyui_endpoint: comfyuiEndpoint,
      };
      await workflowApi.create(payload);
      message.success('工作流已保存');
      onSaved?.();
      onClose();
    } catch (e) {
      message.error(e.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    { title: '导入工作流', description: '上传或从 ComfyUI 拉取' },
    { title: '选择场景', description: '选择能力类型' },
    { title: '参数映射', description: '绑定节点字段' },
    { title: '验证保存', description: '确认并保存' },
  ];

  const nodeCount = Object.keys(nodeMap).length;

  return (
    <Modal
      title="工作流配置向导"
      open={open}
      onCancel={onClose}
      width={820}
      footer={null}
    >
      <Steps current={step} items={steps} size="small" style={{ marginBottom: 24 }} />

      {/* ===== Step 1: 导入 ===== */}
      {step === 0 && (
        <div>
          <Space direction="vertical" style={{ width: '100%' }} size={16}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Button type="primary" icon={<UploadOutlined />} onClick={() => fileRef.current?.click()} style={{ flex: 1, minWidth: 140, height: 44 }}>
                上传工作流 JSON
              </Button>
              <Button icon={<CloudDownloadOutlined />} onClick={openHistory} style={{ flex: 1, minWidth: 140, height: 44 }}>
                从 ComfyUI 历史导入
              </Button>
              <Button icon={<ApiOutlined />} onClick={loadUserTemplates} style={{ flex: 1, minWidth: 140, height: 44 }}>
                用户保存的工作流
              </Button>
            </div>
            <input ref={fileRef} type="file" accept=".json" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />

            {/* 用户保存的工作流模板列表 */}
            {userTemplates.length > 0 && (
              <Card size="small" title={`ComfyUI 用户工作流 (${userTemplates.length})`}>
                <Spin spinning={userTemplatesLoading}>
                  <div style={{ maxHeight: 300, overflow: 'auto' }}>
                    {userTemplates.map((t) => (
                      <div key={t.filename} style={{ padding: '8px 0', borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <Space size={4}>
                            <Typography.Text>{t.name}</Typography.Text>
                            {t.isApp && <Tag color="green">应用</Tag>}
                          </Space>
                          <div style={{ marginTop: 2 }}>
                            <Tag>{t.nodeCount} 节点</Tag>
                            <Typography.Text type="secondary" style={{ fontSize: 11 }}>{t.filename}</Typography.Text>
                          </div>
                        </div>
                        <Button size="small" type="primary" onClick={() => loadFromUserTemplate(t.filename)}>加载</Button>
                      </div>
                    ))}
                  </div>
                </Spin>
              </Card>
            )}

            {nodeCount > 0 && (
              <Card size="small">
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Typography.Text>📄 <strong>{fileName}</strong></Typography.Text>
                  <Typography.Text type="secondary">节点数: {nodeCount}</Typography.Text>
                  <Input
                    placeholder="自定义工作流名称"
                    value={wfName}
                    onChange={(e) => setWfName(e.target.value)}
                    style={{ marginTop: 4 }}
                  />
                </Space>
              </Card>
            )}
            {nodeCount === 0 && <Empty description="请上传工作流 JSON 或从 ComfyUI 导入" />}
          </Space>
        </div>
      )}

      {/* ===== Step 2: 场景类型 ===== */}
      {step === 1 && (
        <div>
          <Typography.Paragraph type="secondary">选择工作流的场景类型，决定需要的参数</Typography.Paragraph>
          <Space wrap>
            {Object.entries(rules).map(([key, rule]) => (
              <Card
                key={key}
                size="small"
                hoverable
                onClick={() => setScenarioType(key)}
                style={{ width: 170, borderColor: scenarioType === key ? '#722ed1' : undefined }}
              >
                <Typography.Text strong style={{ display: 'block', textAlign: 'center' }}>{rule.name}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', textAlign: 'center', marginTop: 4 }}>
                  {rule.required.length} 必填 · {rule.optional.length} 可选
                </Typography.Text>
              </Card>
            ))}
          </Space>
        </div>
      )}

      {/* ===== Step 3: 参数映射 ===== */}
      {step === 2 && currentRule && (
        <div style={{ maxHeight: 460, overflow: 'auto', paddingRight: 8 }}>
          <Alert
            type="info"
            showIcon
            message={`场景类型: ${currentRule.name}`}
            description={missingRequired.length > 0 ? `⚠️ 必填参数待配置: ${missingRequired.map((p) => labels[p] || p).join(', ')}` : '✅ 所有必填参数已配置'}
            style={{ marginBottom: 16 }}
          />
          {[...currentRule.required, ...currentRule.optional].map((paramName, idx) => {
            const m = mapping[paramName];
            const fields = m?.nodeId ? nodeFields[m.nodeId] : null;
            const isRequired = currentRule.required.includes(paramName);
            return (
              <div key={paramName} style={{ border: '1px solid #eee', borderRadius: 8, padding: 12, marginBottom: 12 }}>
                <Space style={{ marginBottom: 8 }} align="center">
                  <Tag color={isRequired ? 'purple' : 'default'}>{idx + 1}</Tag>
                  <Typography.Text strong>{labels[paramName] || paramName}</Typography.Text>
                  {isRequired && <Tag color="red">必填</Tag>}
                </Space>
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  <Select
                    placeholder="选择节点…"
                    style={{ width: '100%' }}
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    value={m?.nodeId}
                    onChange={(v) => onSelectNode(paramName, v)}
                    options={Object.entries(nodeMap).map(([id, n]) => ({
                      value: id,
                      label: `#${id} - ${n.title || n.type} [${n.type}]`,
                    }))}
                  />
                  {m?.nodeId && (
                    <Space style={{ width: '100%' }}>
                      {m.manual ? (
                        <Input
                          placeholder="手动输入字段名…"
                          style={{ flex: 1 }}
                          value={m.fieldName}
                          onChange={(e) => onSelectField(paramName, e.target.value)}
                        />
                      ) : (
                        <Select
                          placeholder="选择字段…"
                          style={{ flex: 1 }}
                          showSearch
                          allowClear
                          optionFilterProp="label"
                          value={m?.fieldName}
                          onChange={(v) => onSelectField(paramName, v)}
                          loading={loadingNode === m.nodeId}
                          options={fields ? fields.fieldNames.map((f) => {
                            const info = fields.inputs[f];
                            const type = Array.isArray(info) ? info[0] : 'unknown';
                            return { value: f, label: `${f} [${type}]` };
                          }) : []}
                          notFoundContent={fields ? '此节点无输入字段' : '加载中…'}
                        />
                      )}
                      <Button size="small" onClick={() => onManualField(paramName)}>{m.manual ? '下拉' : '手动'}</Button>
                    </Space>
                  )}
                </Space>
              </div>
            );
          })}
        </div>
      )}

      {/* ===== Step 4: 验证保存 ===== */}
      {step === 3 && (
        <div>
          <Alert
            type={missingRequired.length === 0 ? 'success' : 'warning'}
            showIcon
            message={missingRequired.length === 0 ? '✅ 配置完整' : `⚠️ 缺少必填参数: ${missingRequired.map((p) => labels[p] || p).join(', ')}`}
            style={{ marginBottom: 16 }}
          />
          {covMissing && (
            <Alert
              type="error"
              showIcon
              message="工作流缺少必填参数的注入目标（保存会被拒绝）"
              description={(
                <div>
                  {covMissing.required.filter((r) => !r.ok).map((r) => (
                    <div key={r.key} style={{ fontSize: 12 }}>{r.label}（{r.key}）：工作流内无可注入节点/占位符，请在参数映射中手动指定目标字段</div>
                  ))}
                </div>
              )}
              style={{ marginBottom: 16 }}
            />
          )}
          <Card size="small">
            <Space direction="vertical" size={4} style={{ width: '100%' }}>
              <Typography.Text><strong>工作流:</strong> {wfName || fileName || '(未命名)'}</Typography.Text>
              <Typography.Text><strong>场景类型:</strong> {currentRule?.name || scenarioType}</Typography.Text>
              <Typography.Text><strong>节点数:</strong> {nodeCount}</Typography.Text>
              <Divider style={{ margin: '8px 0' }} />
              <Typography.Text strong>参数映射 ({Object.keys(mapping).filter((k) => mapping[k]?.nodeId && mapping[k]?.fieldName).length} 项)</Typography.Text>
              {Object.entries(mapping).filter(([, m]) => m?.nodeId && m?.fieldName).map(([p, m]) => (
                <Typography.Text key={p} style={{ fontSize: 12 }}>
                  {labels[p] || p} → #{m.nodeId} ({m.nodeTitle}) . {m.fieldName}
                </Typography.Text>
              ))}
            </Space>
          </Card>
        </div>
      )}

      {/* ===== 底部导航 ===== */}
      <div style={{ marginTop: 24, display: 'flex', justifyContent: 'space-between' }}>
        <Space>
          {step > 0 && <Button icon={<ArrowLeftOutlined />} onClick={() => setStep(step - 1)}>上一步</Button>}
        </Space>
        <Space>
          {step === 0 && <Button type="primary" icon={<ArrowRightOutlined />} disabled={nodeCount === 0} onClick={() => setStep(1)}>下一步</Button>}
          {step === 1 && <Button type="primary" icon={<ArrowRightOutlined />} disabled={!scenarioType} onClick={() => setStep(2)}>下一步</Button>}
          {step === 2 && <Button type="primary" icon={<ArrowRightOutlined />} onClick={() => setStep(3)}>下一步</Button>}
          {step === 3 && (
            <Button type="primary" icon={<CheckOutlined />} loading={saving} onClick={onSave}>
              保存工作流
            </Button>
          )}
        </Space>
      </div>

      {/* ===== 历史导入弹窗 ===== */}
      <Modal
        title="从 ComfyUI 历史导入"
        open={historyOpen}
        onCancel={() => setHistoryOpen(false)}
        footer={<Button onClick={() => setHistoryOpen(false)}>关闭</Button>}
        width={560}
      >
        <Spin spinning={historyLoading}>
          {historyEntries.length === 0 && !historyLoading && <Empty description="暂无历史记录" />}
          <div style={{ maxHeight: 380, overflow: 'auto' }}>
            {historyEntries.map((h) => (
              <div key={h.promptId} style={{ padding: '10px 0', borderBottom: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontFamily: 'monospace', fontSize: 12, color: '#666' }}>{h.promptId.slice(0, 16)}…</div>
                  <Space size={4} style={{ marginTop: 2 }}>
                    <Tag color={h.status === 'success' ? 'green' : 'orange'}>{h.status}</Tag>
                    <Tag>{h.nodeCount} 节点</Tag>
                    {h.time && <Typography.Text type="secondary" style={{ fontSize: 11 }}>{h.time}</Typography.Text>}
                  </Space>
                </div>
                <Button size="small" type="primary" icon={<CloudDownloadOutlined />} onClick={() => loadFromHistory(h.promptId)}>加载</Button>
              </div>
            ))}
          </div>
        </Spin>
      </Modal>
    </Modal>
  );
}
