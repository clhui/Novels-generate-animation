import { useEffect, useMemo, useState } from 'react';
import {
  Modal, Form, Radio, Slider, InputNumber, Select, Input, Switch, Space, Typography, Alert, Tag, Tooltip, message, Row, Col, Collapse,
} from 'antd';
import { StarOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { assetApi, workflowApi, projectApi } from '../services/studioApi';
import { useParamRegistry } from '../context/ParamRegistryContext';
import MultiImageInput from './MultiImageInput';
import ResolutionSelectField from './ResolutionSelectField';

const { Text } = Typography;
const { TextArea } = Input;

const MODE_API = {
  extract: 'text2text',
  image: 'text2image',
  portraits: 'text2image',
  'scene-images': 'text2image',
  voice: 'text2voice',
  'voice-samples': 'text2voice',
  music: 'text2music',
  video: 'images2video',
};

const MODE_TITLE = {
  extract: '提取设定',
  image: '生成图片',
  portraits: '批量肖像',
  'scene-images': '多角度参考图',
  voice: '生成配音',
  'voice-samples': '语言音色',
  music: '生成音乐',
  video: '生成视频',
};

const LABEL_COLOR = { character: 'purple', scene: 'blue', prop: 'orange', costume: 'cyan', audio: 'green' };

const prettyEnum = (v) => (typeof v === 'string' && /^\d+\*\d+$/.test(v) ? v.replace(/\*/g, ' × ') : String(v));
const strip = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== null && v !== ''));

// 这些键由弹窗里的提示词大文本框/温度滑杆等专属 UI 承担，不出现在注册表参数区
const COVERED_KEYS = new Set(['prompt', 'text', 'system', 'user']);

// ComfyUI 工作流体检结果模块级缓存（workflowId:capKey → coverage）：弹窗反复开关/切换配置不重复请求
const coverageCache = new Map();
// workflow_source 可能是 DB 工作流 id（uuid）或内置文件路径，只有 uuid 才能按 id 拉体检
const WORKFLOW_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 资产「提取 / 生成」通用参数弹窗：开始前让用户确认 API 配置 + 提示词/素材 + 按能力定制的参数。
 * - mode 决定目标能力（text2text / text2image / text2voice / text2music）
 * - 非 extract：上电时用 assetApi.promptPreview 取真实 prompt 作可编辑预览（编辑值当 promptOverride）
 * - extract：展示改编稿开头，可编辑（留空=全文），temp 默认 0.3
 * - 参数区由后端注册表 workbench 标量数据驱动（snake_case 提交）；image/voice/music 均出真实参数
 * @param {{open, onClose, onConfirm, configs, effective, asset, mode, contentPreview}} props
 */
export default function AssetGenerateModal({ open, onClose, onConfirm, configs = [], effective = [], asset = null, mode, contentPreview = '', projectId: projectIdProp }) {
  const [form] = Form.useForm();
  const { paramsOf, labelOf } = useParamRegistry();
  const [material, setMaterial] = useState({});
  const saveAsDefault = Form.useWatch('saveAsDefault', form);
  const watchedConfigId = Form.useWatch('configId', form);

  const isImageMode = mode === 'image';
  const supportsRefs = isImageMode || mode === 'video';
  const projectId = projectIdProp || asset?.project_id || '';
  const [refImages, setRefImages] = useState([]);
  const [pathMap, setPathMap] = useState({});
  const [pathReady, setPathReady] = useState(false);
  const [coverage, setCoverage] = useState(null);
  const [sysPrompt, setSysPrompt] = useState(''); // extract 模式展示的系统提示词（只读）
  const [extractPreview, setExtractPreview] = useState(null); // extract 分块预览 {system, blocks}（已有资产沿用清单等）

  // 参考图 URL（/uploads/xxx 或 http）→ 资产 id：MultiImageInput 输出的是 file_path，需映射回资产 id 供后端 imageAssetIds 使用
  const refAssetIds = (refImages || []).map((u) => pathMap[u]).filter(Boolean);
  const hasRefs = (refImages || []).length > 0;
  const refsUnresolvable = supportsRefs && hasRefs && pathReady && refAssetIds.length === 0;

  // image 模式选了参考图即跳图生图；video 模式参考图仅作为 imageAssetIds 覆盖（不换能力）
  const apiType = isImageMode && hasRefs ? 'image2image' : MODE_API[mode];
  const isExtract = mode === 'extract';
  const candidates = configs.filter((c) => c.api_type === apiType && c.enabled === 1);
  const effCfg = effective.find((e) => e.api_type === apiType)?.config;
  const defaultConfigId = effCfg?.id || candidates[0]?.id;
  // 当前实际将用于生成的配置（驱动参数展示过滤）
  const selectedConfig = configs.find((c) => c.id === watchedConfigId) || effCfg || candidates[0] || null;
  let effExtra = {};
  try { effExtra = JSON.parse(effCfg?.extra_config || '{}'); } catch { effExtra = {}; }

  // ComfyUI 配置按工作流体检（W3 阻断点）：所选配置为 comfyui 且 workflow_source 是 DB 工作流 id 时拉体检
  let selExtra = {};
  try { selExtra = JSON.parse(selectedConfig?.extra_config || '{}'); } catch { selExtra = {}; }
  const isComfy = String(selectedConfig?.model_type || '').toLowerCase() === 'comfyui';
  const workflowId = isComfy && WORKFLOW_ID_RE.test(String(selExtra.workflow_source || '')) ? selExtra.workflow_source : '';
  const capKey = apiType;
  const missingItems = (coverage?.required || []).filter((r) => !r.ok);
  const covBlocked = (coverage?.missing?.length || 0) > 0;
  const okDisabled = covBlocked || refsUnresolvable;

  // 拉工作流体检结果（模块级缓存按 workflowId:capKey），失败静默放行不阻断
  useEffect(() => {
    if (!open || !workflowId) { setCoverage(null); return; }
    const cacheKey = `${workflowId}:${capKey}`;
    const hit = coverageCache.get(cacheKey);
    if (hit) { setCoverage(hit); return; }
    let alive = true;
    setCoverage(null);
    workflowApi.workflowCoverage(workflowId, capKey)
      .then((r) => {
        const cov = r && r.supported !== false && Array.isArray(r.required)
          ? { required: r.required, optional: r.optional || [], missing: r.missing || [] }
          : null;
        if (cov) coverageCache.set(cacheKey, cov);
        if (alive) setCoverage(cov);
      })
      .catch(() => { if (alive) setCoverage(null); }); // 体检接口失败 → 放行
    return () => { alive = false; };
  }, [open, workflowId, capKey]);

  // extract 模式拉取分块预览（系统提示词 + 已有资产沿用清单，与后端实际注入同源）；失败回退旧 systemPrompts 接口
  useEffect(() => {
    if (!open || !isExtract) { setSysPrompt(''); setExtractPreview(null); return; }
    let alive = true;
    projectApi.stepPromptPreview(projectId, 'asset_extract')
      .then((d) => { if (alive) { setExtractPreview(d || null); setSysPrompt(d?.system || ''); } })
      .catch(() => {
        if (!alive) return;
        setExtractPreview(null);
        projectApi.systemPrompts(projectId)
          .then((dd) => { if (alive) setSysPrompt(dd?.prompts?.asset_extract || ''); })
          .catch(() => {});
      });
    return () => { alive = false; };
  }, [open, isExtract, projectId]);

  // workbench 可见标量（prompt/text 由下方大文本框承担）；按所选配置实际消费的参数过滤（API 厂商按接口标准，ComfyUI 按工作流字段）
  const scalarParams = useMemo(() => {
    const base = paramsOf(apiType).filter(
      (p) => p.type !== 'media_ref' && !COVERED_KEYS.has(p.key) && (p.scope || []).includes('workbench')
    );
    const consumed = selectedConfig?.consumed_params;
    if (!consumed || !consumed.length) return base;
    const set = new Set(consumed);
    return base.filter((p) => set.has(p.key));
  }, [apiType, paramsOf, selectedConfig]);
  const basicParams = scalarParams.filter((p) => p.group !== 'advanced');
  const advParams = scalarParams.filter((p) => p.group === 'advanced');

  // 打开时：清空参考图 + 拉项目资产库 file_path → id 映射（供 MultiImageInput 选出的路径反查资产 id）
  useEffect(() => {
    if (!open) return;
    setRefImages([]);
    setPathReady(false);
    if (supportsRefs && projectId) {
      assetApi.list(projectId)
        .then((list) => {
          const m = {};
          for (const a of list || []) if (a?.file_path && a?.id) m[a.file_path] = a.id;
          setPathMap(m);
        })
        .catch(() => setPathMap({}))
        .finally(() => setPathReady(true));
    } else {
      setPathMap({});
      setPathReady(true);
    }
  }, [open, supportsRefs, projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 配置/参数初始化：打开或能力切换（文生图↔图生图）时按所选配置重算初值 = 配置 extra_config > 注册表默认
  useEffect(() => {
    if (!open) return;
    const init = { configId: defaultConfigId, saveAsDefault: false };
    if (isExtract) init.temperature = 0.7;
    for (const p of scalarParams) {
      let v;
      if (p.key === 'cfg') v = effExtra.cfg_scale ?? p.default;
      else v = effExtra[p.key] ?? p.default;
      if (p.type === 'number' && (v === '' || v == null)) v = p.default;
      init[p.key] = v ?? undefined;
    }
    form.setFieldsValue(init);
  }, [open, defaultConfigId, form, isExtract]); // eslint-disable-line react-hooks/exhaustive-deps

  // 提示词/素材预览：打开时加载（能力切换会重算参数但保留用户已编辑的提示词，故独立成 effect）
  useEffect(() => {
    if (!open) return;

    if (isExtract) {
      const pv = contentPreview ? contentPreview.slice(0, 500) + (contentPreview.length > 500 ? `\n…（全文共 ${contentPreview.length} 字，留空则提取完整改编稿）` : '') : '';
      form.setFieldsValue({ prompt: pv });
      setMaterial({});
      return;
    }

    if (!asset) return;
    assetApi.promptPreview(asset.id)
      .then((r) => {
        form.setFieldsValue({ prompt: r.prompt || '' });
        setMaterial(r.material || {});
      })
      .catch((e) => {
        message.warning('提示词预览加载失败：' + (e.message || ''));
        form.setFieldsValue({ prompt: asset.prompt || '' });
        setMaterial({});
      });
  }, [open, form, asset, isExtract, contentPreview]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleOk = async () => {
    if (okDisabled) return;
    const values = await form.validateFields();
    const payload = { configId: values.configId, promptOverride: (values.prompt || '').trim() };
    if (isExtract) {
      payload.temperature = values.temperature;
      payload.contentOverride = (values.prompt || '').trim();
    } else {
      payload.params = strip(Object.fromEntries(scalarParams.map((p) => [p.key, values[p.key]])));
      // 宽度/高度改由「分辨率」固定选项下拉写入（不再挂 Form.Item，validateFields 不含它们），补读 store
      for (const k of ['width', 'height']) {
        if (payload.params[k] === undefined && scalarParams.some((p) => p.key === k)) {
          const v = form.getFieldValue(k);
          if (v !== undefined && v !== null && v !== '') payload.params[k] = v;
        }
      }
      if (supportsRefs && hasRefs) payload.params.imageAssetIds = refAssetIds;
    }
    onConfirm(payload, !!values.saveAsDefault);
  };

  const defaultId = candidates.find((c) => c.id === defaultConfigId)?.id;

  const renderField = (p) => {
    const tooltip = p.vendor_note;
    let control;
    if (p.type === 'enum') {
      control = (
        <Select
          options={(p.enum_values || []).map((v) => ({ value: v, label: prettyEnum(v) }))}
          showSearch
          optionFilterProp="label"
          placeholder={`选择${p.label}`}
        />
      );
    } else if (p.type === 'number') {
      const precision = p.step && p.step < 1 ? (p.step < 0.1 ? 2 : 1) : 0;
      control = <InputNumber min={p.min} max={p.max} step={p.step} precision={precision} style={{ width: '100%' }} placeholder={p.key === 'seed' ? '留空=确定性序列' : '留空=默认'} />;
    } else if (p.type === 'textarea') {
      control = <TextArea rows={2} placeholder={p.placeholder} />;
    } else {
      control = <Input placeholder={p.placeholder} />;
    }
    return (
      <Form.Item key={p.key} name={p.key} label={p.label} tooltip={tooltip}>{control}</Form.Item>
    );
  };

  const renderGrid = (list) => (
    <Row gutter={12}>
      {list.map((p) => {
        // 宽度/高度合并为一个「分辨率」固定选项下拉（宽度项承载，高度项跳过）
        if (p.key === 'height') return null;
        const full = p.type === 'textarea' || p.type === 'text';
        if (p.key === 'width' && list.some((x) => x.key === 'height')) {
          return (
            <Col span={12} key="resolution">
              <Form.Item label="分辨率" style={{ marginBottom: 8 }}>
                <ResolutionSelectField />
              </Form.Item>
            </Col>
          );
        }
        return <Col span={full ? 24 : 12} key={p.key}>{renderField(p)}</Col>;
      })}
    </Row>
  );

  const saveHint = apiType === 'text2image' || apiType === 'image2image'
    ? '，并把分辨率/步数/CFG 写回默认配置'
    : (apiType === 'text2voice' ? '，并把音色ID写回默认配置' : '');

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      title={(
        <Space size={8}>
          {`${MODE_TITLE[mode] || '生成'}确认`}
          {isImageMode && <Tag color={hasRefs ? 'geekblue' : 'blue'}>{hasRefs ? '图生图' : '文生图'}</Tag>}
        </Space>
      )}
      okText={isExtract ? '开始提取' : '开始生成'}
      cancelText="取消"
      width={560}
      destroyOnClose
      okButtonProps={{ disabled: okDisabled }}
    >
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item label="选择模型" name="configId" rules={[{ required: true, message: '请选择模型' }]}>
          <Radio.Group style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {candidates.length === 0 ? (
              <Alert type="warning" showIcon message={`尚未配置可用的${labelOf(apiType)}模型，请先到「API 配置」添加。`} />
            ) : candidates.map((c) => (
              <Radio key={c.id} value={c.id} style={{ marginInlineStart: 0 }}>
                <Space size={6}>
                  <Text strong>{c.name}</Text>
                  {c.endpoint && <Text type="secondary" style={{ fontSize: 11 }}>{c.endpoint}</Text>}
                  {c.is_default === 1 && <Tag color="gold" icon={<StarOutlined />} style={{ fontSize: 10 }}>当前默认</Tag>}
                  {c.id === defaultId && c.is_default !== 1 && <Tag color="blue" style={{ fontSize: 10 }}>当前使用</Tag>}
                </Space>
              </Radio>
            ))}
          </Radio.Group>
        </Form.Item>

        {supportsRefs && (
          <Form.Item
            label={(
              <Space size={4}>
                {isImageMode ? '参考图（可选，选了即图生图）' : '参考图微调'}
                <Tooltip title={isImageMode
                  ? '从「资产库」入口选图后本次生成自动切换为图生图模型并作为输入图；留空 = 文生图。上传/URL 仅用于预览，无法作为资产 id 注入。'
                  : '默认使用该资产的变体图作为参考；从资产库选图后将以所选图片覆盖，留空使用资产变体图。'}>
                  <QuestionCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            )}
          >
            <MultiImageInput
              value={refImages}
              onChange={setRefImages}
              projectId={projectId}
              maxCount={4}
              mediaType="image"
            />
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 4 }}>
              {isImageMode
                ? '从资产库选取后本次走图生图，最多 4 张；留空 = 文生图。'
                : '留空使用资产变体图；从资产库选图后覆盖默认参考图，最多 4 张。'}
            </Text>
          </Form.Item>
        )}
        {refsUnresolvable && (
          <Alert type="error" showIcon style={{ marginBottom: 12 }}
            message="所选参考图无法解析为资产 id：仅支持从「资产库」入口选取的图片。请改从资产库选择，或清空参考图。" />
        )}
        {covBlocked && (
          <Alert
            type="error" showIcon style={{ marginBottom: 12 }}
            message={`所选 ComfyUI 工作流缺少必填参数注入目标，本次生成已禁用：`}
            description={(
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {missingItems.map((r) => (
                  <li key={r.key}>{r.label}（{r.key}）：{r.target || '工作流中无可注入节点'}</li>
                ))}
              </ul>
            )}
          />
        )}
        {coverage && !covBlocked && ((coverage.required || []).length > 0 || (coverage.optional || []).length > 0) && (
          <Collapse
            ghost size="small" style={{ marginBottom: 12 }}
            items={[{
              key: 'map', label: '注入映射（参数 → 工作流目标）',
              children: (
                <div style={{ fontSize: 12 }}>
                  {[...coverage.required, ...coverage.optional].map((r) => (
                    <div key={r.key} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                      <span>{r.label}（{r.key}）</span>
                      <Text type={r.ok ? 'secondary' : 'danger'}>{r.target || '无注入目标'}</Text>
                    </div>
                  ))}
                </div>
              ),
            }]}
          />
        )}

        {isExtract && (
          <Form.Item label="温度（Temperature）" name="temperature">
            <Slider min={0} max={1.5} step={0.1} marks={{ 0: '0', 0.3: '0.3', 0.7: '0.7', 1.5: '1.5' }} />
          </Form.Item>
        )}
        {!isExtract && renderGrid(basicParams)}
        {!isExtract && advParams.length > 0 && (
          <Collapse
            ghost
            size="small"
            items={[{ key: 'adv', label: '高级选项', children: renderGrid(advParams) }]}
            style={{ marginBottom: 12 }}
          />
        )}

        {isExtract && sysPrompt && (
          <Form.Item
            label={(
              <Space size={4}>
                系统提示词
                <Tooltip title="本步骤 AI 实际使用的系统提示词（只读）。">
                  <QuestionCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            )}
          >
            <TextArea rows={4} readOnly value={sysPrompt} style={{ background: '#fafafa', color: '#555' }} />
          </Form.Item>
        )}

        {/* 提示词组成（按引用来源）：只读注入块（已有资产沿用清单等），与后端 /api/prompt-preview 同源 */}
        {isExtract && (extractPreview?.blocks || []).some((b) => !b.editable) && (
          <Form.Item
            label={(
              <Space size={4}>
                提示词组成（按引用来源）
                <Tooltip title="以下为本次提取会自动注入的上下文（只读）：已有资产清单让 AI 沿用确切名称，防止重新提取时近似名重复建档。">
                  <QuestionCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            )}
            style={{ marginBottom: 8 }}
          >
            <Collapse
              size="small"
              defaultActiveKey={extractPreview.blocks.filter((b) => !b.editable).map((b) => b.key)}
              items={extractPreview.blocks.filter((b) => !b.editable).map((b) => ({
                key: b.key,
                label: (
                  <Space size={6} wrap>
                    <span>{b.title}</span>
                    <Tag style={{ fontSize: 11, marginInlineEnd: 0 }}>{b.text.length} 字</Tag>
                  </Space>
                ),
                children: (
                  <div
                    style={{
                      maxHeight: 200, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                      background: '#fafafa', borderRadius: 4, padding: '8px 10px', fontSize: 12, lineHeight: 1.7, color: '#555',
                    }}
                  >
                    {b.text}
                  </div>
                ),
              }))}
            />
          </Form.Item>
        )}

        <Form.Item
          label={(
            <Space size={4}>
              {isExtract ? '待提取改编稿' : (apiType === 'text2voice' ? '配音文本' : apiType === 'text2music' ? '音乐描述' : '提示词')}
              <Tooltip title={isExtract ? '默认预览改编稿开头；留空 = 提取完整改编稿。' : '默认预览将发送给 AI 的真实提示词（已注入艺术风格/世界规则），可直接编辑覆盖。'}>
                <QuestionCircleOutlined style={{ color: '#999' }} />
              </Tooltip>
            </Space>
          )}
          name="prompt"
        >
          <TextArea
            rows={6}
            placeholder={isExtract ? '留空则提取完整改编稿' : ''}
          />
        </Form.Item>

        {!isExtract && (
          <Form.Item label="素材" style={{ marginBottom: 8 }}>
            {Object.keys(material).length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12 }}>{asset?.name || '该素材无额外提示词字段'}</Text>
            ) : (
              <Space direction="vertical" size={2} style={{ width: '100%' }}>
                <Tag color={LABEL_COLOR[asset?.type]} style={{ margin: 0 }}>{asset?.name || ''}</Tag>
                {Object.entries(material).filter(([, v]) => v).map(([k, v]) => (
                  <Text key={k} type="secondary" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                    <Text strong style={{ fontSize: 12 }}>{k}:</Text> {typeof v === 'string' ? v : v}
                  </Text>
                ))}
              </Space>
            )}
          </Form.Item>
        )}

        <Form.Item name="saveAsDefault" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Switch checkedChildren="设为默认" unCheckedChildren="仅本次" />
        </Form.Item>
        {saveAsDefault && (
          <Alert type="info" showIcon style={{ marginBottom: 8 }}
            message={`将把所选配置设为 ${apiType} 默认${saveHint}，后续生成默认使用（seed 不保存默认）。`} />
        )}
      </Form>
    </Modal>
  );
}
