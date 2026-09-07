import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal, Steps, Card, Radio, Select, Form, Input, InputNumber, Button, Space,
  Tag, Typography, Empty, Spin, Descriptions, message,
} from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, CheckOutlined } from '@ant-design/icons';
import { workflowApi, presetApi } from '../services/studioApi';
import { SCENARIO_OPTIONS } from '../constants/scenarios';
import { useParamRegistry } from '../context/ParamRegistryContext';

// 从工作流节点推导可调参数（按 class_type）
function inferParams(workflowJson) {
  const params = [];
  for (const [nodeId, node] of Object.entries(workflowJson || {})) {
    const inputs = node?.inputs || {};
    const meta = node?._meta || {};
    const title = meta.title || nodeId;
    switch (node?.class_type) {
      case 'CheckpointLoaderSimple':
        params.push({ key: `ckpt_${nodeId}`, nodeId, fieldName: 'ckpt_name', label: `模型 (${title})`, type: 'text', group: 'checkpoint', value: inputs.ckpt_name });
        break;
      case 'KSampler':
        if (inputs.steps !== undefined) params.push({ key: `steps_${nodeId}`, nodeId, fieldName: 'steps', label: `采样步数 (${title})`, type: 'number', value: inputs.steps });
        if (inputs.cfg !== undefined) params.push({ key: `cfg_${nodeId}`, nodeId, fieldName: 'cfg', label: `CFG (${title})`, type: 'number', value: inputs.cfg });
        if (inputs.seed !== undefined) params.push({ key: `seed_${nodeId}`, nodeId, fieldName: 'seed', label: `种子 (${title})`, type: 'number', value: inputs.seed });
        if (inputs.sampler_name !== undefined) params.push({ key: `sampler_${nodeId}`, nodeId, fieldName: 'sampler_name', label: `采样器 (${title})`, type: 'text', value: inputs.sampler_name });
        if (inputs.scheduler !== undefined) params.push({ key: `scheduler_${nodeId}`, nodeId, fieldName: 'scheduler', label: `调度器 (${title})`, type: 'text', value: inputs.scheduler });
        break;
      case 'EmptyLatentImage':
        if (inputs.width !== undefined) params.push({ key: `width_${nodeId}`, nodeId, fieldName: 'width', label: `宽度 (${title})`, type: 'number', value: inputs.width });
        if (inputs.height !== undefined) params.push({ key: `height_${nodeId}`, nodeId, fieldName: 'height', label: `高度 (${title})`, type: 'number', value: inputs.height });
        break;
      case 'SaveImage':
        if (inputs.filename_prefix !== undefined) params.push({ key: `prefix_${nodeId}`, nodeId, fieldName: 'filename_prefix', label: `文件名前缀 (${title})`, type: 'text', value: inputs.filename_prefix });
        break;
      case 'VHS_VideoCombine':
        if (inputs.frame_rate !== undefined) params.push({ key: `fps_${nodeId}`, nodeId, fieldName: 'frame_rate', label: `帧率 (${title})`, type: 'number', value: inputs.frame_rate });
        if (inputs.format !== undefined) params.push({ key: `fmt_${nodeId}`, nodeId, fieldName: 'format', label: `输出格式 (${title})`, type: 'text', value: inputs.format });
        if (inputs.filename_prefix !== undefined) params.push({ key: `prefix_${nodeId}`, nodeId, fieldName: 'filename_prefix', label: `文件名前缀 (${title})`, type: 'text', value: inputs.filename_prefix });
        break;
      case 'LoadImage':
      case 'LoadAudio':
        // 媒体输入节点：运行时从资产库注入，不进 overrides、不渲染输入框
        params.push({ key: `media_${nodeId}`, nodeId, fieldName: null, label: `媒体输入 (${title})`, type: 'media', value: null });
        break;
      case 'LoadVideo':
      case 'VHS_LoadVideo':
        params.push({ key: `media_${nodeId}`, nodeId, fieldName: null, label: `视频输入 (${title})`, type: 'media', value: null });
        break;
      case 'LoraLoader':
        if (inputs.lora_name !== undefined) params.push({ key: `lora_${nodeId}`, nodeId, fieldName: 'lora_name', label: `LoRA (${title})`, type: 'text', value: inputs.lora_name });
        if (inputs.strength_model !== undefined) params.push({ key: `lora_str_${nodeId}`, nodeId, fieldName: 'strength_model', label: `LoRA 强度 (${title})`, type: 'number', value: inputs.strength_model });
        break;
      default:
        // 通用回退：未知节点（ref2va 生成节点等）按字段名推数值参数
        for (const f of ['steps', 'cfg', 'seed', 'seconds', 'audio_duration', 'num_frames']) {
          if (inputs[f] !== undefined) {
            params.push({ key: `${f}_${nodeId}`, nodeId, fieldName: f, label: `${f} (${title})`, type: f === 'cfg' ? 'number' : f === 'seed' ? 'number' : 'number', value: inputs[f] });
          }
        }
        break;
    }
  }
  return params;
}

export default function WorkflowWizard({ open, onClose, mode = 'config', initialWorkflowId, initialScenarioType, onApply }) {
  const [step, setStep] = useState(0);
  const [scenarioType, setScenarioType] = useState(initialScenarioType || 'text2image');
  const [workflows, setWorkflows] = useState([]);
  const [selectedWf, setSelectedWf] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [paramValues, setParamValues] = useState({});
  const [presetName, setPresetName] = useState('');
  const [presetDesc, setPresetDesc] = useState('');
  const [presetTags, setPresetTags] = useState('');
  const [form] = Form.useForm();
  const { emojiOf, paramsOf } = useParamRegistry();

  // ===== 回调定义（先于 useEffect，避免 TDZ）=====
  const selectWorkflow = useCallback(async (wf) => {
    setSelectedWf(wf);
    try {
      const full = await workflowApi.get(wf.id);
      setDetail(full);
      // 初始化参数值
      const pv = {};
      inferParams(full.workflow_json).forEach((p) => {
        pv[p.key] = p.value;
      });
      setParamValues(pv);
    } catch (e) {
      message.error(e.message || '加载工作流详情失败');
    }
  }, []);

  const loadWorkflows = useCallback(async (type) => {
    setLoading(true);
    try {
      const list = await workflowApi.list({ scenario_type: type });
      setWorkflows(list);
      // 若指定初始工作流，自动选中
      if (initialWorkflowId) {
        const hit = list.find((w) => w.id === initialWorkflowId);
        if (hit) selectWorkflow(hit);
      }
    } catch (e) {
      message.error(e.message || '加载工作流失败');
    } finally {
      setLoading(false);
    }
  }, [initialWorkflowId, selectWorkflow]);

  // 重置
  useEffect(() => {
    if (open) {
      setStep(0);
      setScenarioType(initialScenarioType || 'text2image');
      setSelectedWf(null);
      setDetail(null);
      setParamValues({});
      setPresetName('');
      setPresetDesc('');
      setPresetTags('');
      if (initialWorkflowId) {
        setStep(1);
        loadWorkflows(initialScenarioType || 'text2image');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialWorkflowId]);

  // 第 0 步默认能力类型选中时预加载工作流（避免进入第 1 步为空）
  useEffect(() => {
    if (open && !initialWorkflowId && step === 0) {
      loadWorkflows(scenarioType);
    }
  }, [open, step, scenarioType, initialWorkflowId, loadWorkflows]);
  const onScenarioChange = (val) => {
    setScenarioType(val);
    setSelectedWf(null);
    setDetail(null);
    setStep(1);
    loadWorkflows(val);
  };

  const params = useMemo(() => (detail ? inferParams(detail.workflow_json) : []), [detail]);

  // 构建 overrides + extra_config
  const buildResult = useMemo(() => {
    if (!detail) return null;
    const overrides = {};
    const usedParams = {};
    params.forEach((p) => {
      const val = paramValues[p.key];
      if (val === undefined || val === null || val === '') return;
      if (!overrides[p.nodeId]) overrides[p.nodeId] = {};
      overrides[p.nodeId][p.fieldName] = val;
      usedParams[p.key] = p;
    });
    // 顶层便捷字段（向后兼容）
    let steps, cfgScale, ckptName;
    for (const p of params) {
      if (p.fieldName === 'steps' && usedParams[p.key]) steps = paramValues[p.key];
      if (p.fieldName === 'cfg' && usedParams[p.key]) cfgScale = paramValues[p.key];
      if (p.fieldName === 'ckpt_name' && usedParams[p.key]) ckptName = paramValues[p.key];
    }
    const extraConfig = { workflow_source: detail.id };
    if (Object.keys(overrides).length) extraConfig.overrides = overrides;
    if (steps !== undefined) extraConfig.steps = steps;
    if (cfgScale !== undefined) extraConfig.cfg_scale = cfgScale;
    if (ckptName !== undefined) extraConfig.ckpt_name = ckptName;

    // 预设用的 nodeMapping：只保留运行时参数键（注册表参数键），fieldName 不在参数键空间的
    // 条目（ckpt_name/sampler_name 等）靠 overrides 生效，进 mapping 会被运行时按参数键查时落空
    const paramKeys = new Set(paramsOf(scenarioType).map((p) => p.key));
    const nodeMapping = {};
    for (const p of params) {
      if (usedParams[p.key] && p.fieldName && paramKeys.has(p.fieldName)) {
        nodeMapping[p.fieldName] = { nodeId: p.nodeId, fieldName: p.fieldName, paramLabel: p.label };
      }
    }
    return { extraConfig, overrides, nodeMapping, usedParams };
  }, [detail, params, paramValues]);

  const renderOverridesSummary = () => {
    if (!buildResult || !detail) return null;
    const ov = buildResult.overrides;
    const items = [];
    for (const [nodeId, patch] of Object.entries(ov)) {
      const node = detail.workflow_json[nodeId];
      const title = node?._meta?.title || `节点 ${nodeId}`;
      for (const [field, val] of Object.entries(patch)) {
        items.push({ title: `${title} · ${field}`, value: String(val) });
      }
    }
    if (items.length === 0) return <Typography.Text type="secondary">未设置参数覆盖</Typography.Text>;
    return (
      <Descriptions column={1} size="small" bordered>
        {items.map((it, i) => <Descriptions.Item key={i} label={it.title}>{it.value}</Descriptions.Item>)}
      </Descriptions>
    );
  };

  const onFinish = async () => {
    if (!buildResult || !detail) return;
    if (mode === 'config') {
      onApply?.(buildResult.extraConfig);
      message.success('已生成配置');
      onClose();
    } else {
      // 保存预设
      if (!presetName.trim()) { message.warning('请输入预设名称'); return; }
      const payload = {
        name: presetName.trim(),
        workflowId: detail.id,
        description: presetDesc.trim(),
        tags: presetTags.split(',').map((t) => t.trim()).filter(Boolean),
        parameters: Object.fromEntries(
          params.filter((p) => buildResult.usedParams[p.key]).map((p) => [p.fieldName, paramValues[p.key]])
        ),
        nodeMapping: buildResult.nodeMapping,
      };
      try {
        await presetApi.create(payload);
        message.success('预设已保存');
        onApply?.(payload);
        onClose();
      } catch (e) {
        message.error(e.message || '保存预设失败');
      }
    }
  };

  const steps = [
    { title: '选能力', description: '选择生成类型' },
    { title: '选工作流', description: '选择模板' },
    { title: '填参数', description: '配置参数' },
    { title: '确认', description: mode === 'config' ? '生成配置' : '保存预设' },
  ];

  return (
    <Modal
      title={mode === 'config' ? '工作流配置向导' : '创建工作流预设'}
      open={open}
      onCancel={onClose}
      width={760}
      footer={
        <Space>
          {step > 0 && step < 3 && (
            <Button icon={<ArrowLeftOutlined />} onClick={() => setStep(step - 1)}>上一步</Button>
          )}
          {step < 3 ? (
            <Button type="primary" icon={<ArrowRightOutlined />} onClick={() => setStep(step + 1)} disabled={step === 1 && !selectedWf}>
              下一步
            </Button>
          ) : (
            <Button type="primary" icon={<CheckOutlined />} onClick={onFinish}>
              {mode === 'config' ? '生成配置' : '保存预设'}
            </Button>
          )}
        </Space>
      }
    >
      <Steps current={step} items={steps} size="small" style={{ marginBottom: 20 }} />

      {/* Step 0: 选能力类型 */}
      {step === 0 && (
        <div>
          <Typography.Paragraph type="secondary">选择要配置的 AI 能力类型</Typography.Paragraph>
          <Radio.Group value={scenarioType} onChange={(e) => onScenarioChange(e.target.value)} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {SCENARIO_OPTIONS.map((o) => (
              <Radio.Button key={o.value} value={o.value}>{(emojiOf(o.value) || '') + ' ' + o.label}</Radio.Button>
            ))}
          </Radio.Group>
        </div>
      )}

      {/* Step 1: 选工作流 */}
      {step === 1 && (
        <Spin spinning={loading}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12, maxHeight: 380, overflow: 'auto' }}>
            {workflows.length === 0 && !loading && <Empty description="该能力类型暂无工作流" />}
            {workflows.map((w) => (
              <Card
                key={w.id}
                size="small"
                hoverable
                onClick={() => selectWorkflow(w)}
                style={{ borderColor: selectedWf?.id === w.id ? '#722ed1' : undefined, cursor: 'pointer' }}
              >
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Space>
                    <Typography.Text strong style={{ fontSize: 13 }}>{w.name}</Typography.Text>
                    {w.source === 'builtin' && <Tag color="purple">内置</Tag>}
                  </Space>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }} ellipsis>{w.description || '-'}</Typography.Text>
                  <Space size={4}>
                    <Tag color="blue">{w.scenario_type}</Tag>
                    <Tag>{w.node_count} 节点</Tag>
                    {w.preset_count > 0 && <Tag color="green">{w.preset_count} 预设</Tag>}
                  </Space>
                </Space>
              </Card>
            ))}
          </div>
        </Spin>
      )}

      {/* Step 2: 填参数 */}
      {step === 2 && detail && (
        <div style={{ maxHeight: 400, overflow: 'auto', paddingRight: 8 }}>
          {params.length === 0 && <Empty description="该工作流没有可调参数" />}
          {mode === 'preset' && (
            <>
              <Form.Item label="预设名称" required style={{ marginBottom: 12 }}>
                <Input value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="例如：快速出图 20 步" />
              </Form.Item>
              <Form.Item label="描述" style={{ marginBottom: 12 }}>
                <Input value={presetDesc} onChange={(e) => setPresetDesc(e.target.value)} placeholder="预设用途说明" />
              </Form.Item>
              <Form.Item label="标签（逗号分隔）" style={{ marginBottom: 12 }}>
                <Input value={presetTags} onChange={(e) => setPresetTags(e.target.value)} placeholder="快速, 动漫" />
              </Form.Item>
            </>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {params.map((p) => (
              <div key={p.key}>
                <Typography.Text style={{ fontSize: 12, color: '#666' }}>{p.label}</Typography.Text>
                {p.type === 'media' ? (
                  <div style={{ fontSize: 12, color: '#999', padding: '4px 0' }}>运行时从资产库注入</div>
                ) : p.type === 'number' ? (
                  <InputNumber
                    style={{ width: '100%' }}
                    value={paramValues[p.key]}
                    onChange={(v) => setParamValues((prev) => ({ ...prev, [p.key]: v }))}
                  />
                ) : (
                  <Input
                    value={paramValues[p.key]}
                    onChange={(e) => setParamValues((prev) => ({ ...prev, [p.key]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 3: 总结确认 */}
      {step === 3 && detail && buildResult && (
        <div>
          <Descriptions column={1} size="small" bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="工作流">{detail.name} <Tag color="purple">{detail.source === 'builtin' ? '内置' : '自定义'}</Tag></Descriptions.Item>
            <Descriptions.Item label="能力类型"><Tag color="blue">{detail.scenario_type}</Tag></Descriptions.Item>
            <Descriptions.Item label="workflow_source"><code>{detail.id}</code></Descriptions.Item>
          </Descriptions>
          <Typography.Text strong>参数覆盖 (overrides)</Typography.Text>
          <div style={{ marginTop: 8 }}>{renderOverridesSummary()}</div>
          {mode === 'config' && (
            <div style={{ marginTop: 16 }}>
              <Typography.Text strong>生成的 extra_config</Typography.Text>
              <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 8, fontSize: 12, overflow: 'auto', maxHeight: 200 }}>
                {JSON.stringify(buildResult.extraConfig, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
