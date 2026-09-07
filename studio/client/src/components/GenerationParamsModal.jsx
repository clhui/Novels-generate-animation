import { useEffect, useMemo, useState } from 'react';
import {
  Modal, Form, InputNumber, Select, Input, Switch, Space, Typography, Alert, Tooltip, Col, Row, Collapse, Radio, Tag, message, Image,
} from 'antd';
import { QuestionCircleOutlined, StarOutlined } from '@ant-design/icons';
import { useParamRegistry } from '../context/ParamRegistryContext';
import { presetApi, apiConfigApi, workflowApi, pipelineApi } from '../services/studioApi';
import MultiImageInput from './MultiImageInput';
import ResolutionHint from './ResolutionHint';
import ResolutionSelectField from './ResolutionSelectField';

const { Text } = Typography;
const { TextArea } = Input;

// enum 值展示美化：1024*1024 → 1024×1024
const prettyEnum = (v) => (typeof v === 'string' && /^\d+\*\d+$/.test(v) ? v.replace(/\*/g, ' × ') : String(v));
const strip = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== null && v !== ''));
// 工作流缺参体检缓存（按 workflowId:capKey，避免同一配置反复请求）
const covCache = new Map();

/**
 * 生成参数弹窗（能力感知，表单由后端参数注册表数据驱动，提交统一 snake_case 规范键）。
 * - mode='generation'：画面批量生成。text2image workbench 标量 + img2img 开关（联动 image2image
 *   workbench 参数集，公共键值保留）+ batchH3 开关（展开 ref2va workbench 子集收集进 params.h3Params）。
 * - mode='h3'：H3 单发生成。ref2va workbench 标量（prompt 固定取分镜 h3_prompt，不出现在表单）。
 * 「设为默认」仅 generation 模式出现；seed 不落默认（后端 saveGenerationDefaults 契约）。
 * @param {{open, onClose, onConfirm, defaultConfig?, defaultSeed?, mode?, scene?}} props
 *   defaultConfig 从默认配置 extra_config 读的 {width?, height?, steps?, cfg_scale?}
 *   defaultSeed generation 模式：首分镜机位 seed（留空=机位一致性）
 *   scene h3 模式：分镜对象（展示 h3_prompt 预览）
 */
export default function GenerationParamsModal({
  open, onClose, onConfirm, defaultConfig = {}, defaultSeed, mode = 'generation', scene, projectId,
}) {
  const [form] = Form.useForm();
  const { paramsOf, labelOf, aliases } = useParamRegistry();
  const [mainPresets, setMainPresets] = useState([]);
  const [h3Presets, setH3Presets] = useState([]);
  const [configsList, setConfigsList] = useState([]);
  const [effectiveList, setEffectiveList] = useState([]);
  const saveAsDefault = Form.useWatch('saveAsDefault', form);
  const img2img = Form.useWatch('img2img', form);
  const batchH3 = Form.useWatch('batchH3', form);
  const refPrev = Form.useWatch('refPrev', form);
  const refNext = Form.useWatch('refNext', form);
  const refVoice = Form.useWatch('refVoice', form);
  const refMusic = Form.useWatch('refMusic', form);
  const watchedConfigId = Form.useWatch('configId', form);
  const watchedWidth = Form.useWatch('width', form);
  const watchedHeight = Form.useWatch('height', form);
  // 所选 comfyui 工作流的缺参体检（missing 非空则阻断 OK）
  const [covState, setCovState] = useState(null);
  // H3 自动挂载参考图预览（与后端 resolveSceneRefImages 同源，含 <Picture N> 位次与引用对账告警）
  const [h3Refs, setH3Refs] = useState(null);
  const [h3RefsLoading, setH3RefsLoading] = useState(false);

  const isH3 = mode === 'h3';
  // 剧集镜头视频：按参考勾选自动选能力（音乐 > 音色 > 仅图片）
  const derivedH3Cap = useMemo(() => {
    if (refMusic) return 'ref_media2video';
    if (refVoice) return 'image_audio2video';
    return 'images2video';
  }, [refMusic, refVoice]);
  const capKey = isH3 ? derivedH3Cap : (img2img ? 'image2image' : 'text2image');
  // workbench 可见标量（prompt 是每分镜内容，弹窗不覆盖；media 槽位由分镜绑定资产决定）
  const scalarOf = (key) => paramsOf(key).filter(
    (p) => p.type !== 'media_ref' && p.key !== 'prompt' && (p.scope || []).includes('workbench')
  );
  // 参考驱动的能力若尚未配置可用工作流，则回退到 ref2va（用户现有可用配置），避免「点了没反应 / 无可选模型」。
  // 一旦用户为 images2video/image_audio2video/ref_media2video 建好 API 配置，自动优先用对应能力。
  const derivedCandidates = useMemo(
    () => (isH3 ? configsList.filter((c) => c.api_type === derivedH3Cap && c.enabled === 1) : []),
    [isH3, configsList, derivedH3Cap]
  );
  const effCapKey = (isH3 && derivedCandidates.length === 0) ? 'ref2va' : derivedH3Cap;
  const h3Scalars = useMemo(() => scalarOf('ref2va'), [paramsOf]);
  // isH3 参考能力的手动媒体覆盖槽位（audio/reference_video）；image_input 由分镜绑定资产决定，不在此处
  const h3MediaParams = useMemo(
    () => paramsOf(effCapKey).filter((p) => p.type === 'media_ref' && !p.key.startsWith('image_input')),
    [effCapKey, paramsOf]
  );

  // H3 自动挂载参考图预览（与后端 resolveSceneRefImages 同源）：挂载位次 = <Picture N> 编号，
  // 并对账 h3_prompt 的引用标签（引用超出挂载数 = 错位/落空，显式告警）
  useEffect(() => {
    if (!open || !isH3 || !scene?.id) { setH3Refs(null); return; }
    let alive = true;
    setH3RefsLoading(true);
    pipelineApi.sceneH3Refs(scene.id)
      .then((d) => { if (alive) setH3Refs(d || { images: [], warnings: [] }); })
      .catch(() => { if (alive) setH3Refs({ images: [], warnings: [] }); })
      .finally(() => { if (alive) setH3RefsLoading(false); });
    return () => { alive = false; };
  }, [open, isH3, scene?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // 候选配置：生成模式选 text2image/image2image，H3 选推导能力
  const configCandidates = useMemo(
    () => configsList.filter((c) => c.api_type === (isH3 ? effCapKey : capKey) && c.enabled === 1),
    [isH3, configsList, effCapKey, capKey]
  );
  const effCfg = useMemo(
    () => effectiveList.find((e) => e.api_type === (isH3 ? effCapKey : capKey))?.config || null,
    [isH3, effectiveList, effCapKey, capKey]
  );
  const defaultConfigId = effCfg?.id || configCandidates[0]?.id;
  // 当前实际将用于生成的配置（驱动参数展示 + 尺寸范式提示）
  const selectedConfig = useMemo(
    () => configsList.find((x) => x.id === watchedConfigId) || effCfg || configCandidates[0] || null,
    [configsList, watchedConfigId, effCfg, configCandidates]
  );
  // 按所选配置实际消费的参数过滤：API 厂商按供应商标准（consumes），ComfyUI 按工作流 mapping/字段
  const scalarParams = useMemo(() => {
    const base = scalarOf(isH3 ? effCapKey : capKey);
    const consumed = selectedConfig?.consumed_params;
    if (!consumed || !consumed.length) return base;
    const set = new Set(consumed);
    return base.filter((p) => set.has(p.key));
  }, [isH3, effCapKey, capKey, selectedConfig, paramsOf]);

  // 当前配置的尺寸范式（弹窗展示宽高如何被消费）
  const activeStyle = useMemo(() => selectedConfig?.resolution_style || null, [selectedConfig]);
  const hasWhField = scalarParams.some((p) => p.key === 'width' || p.key === 'height');

  // 每次打开重置为默认配置 + 当前机位 seed（seed 不存默认，每次取最新）
  useEffect(() => {
    if (!open) return;
    const init = {};
    const cap = isH3 ? effCapKey : 'text2image';
    for (const p of scalarOf(cap)) {
      // F12：steps/cfg 不回退注册表默认（24/6.5 对 turbo 工作流是错误基线），留空 = 工作流默认；
      // 仍优先取默认配置 extra_config 里保存的值（如 flux 配置 steps:20）
      const noRegDefault = p.key === 'steps' || p.key === 'cfg';
      let v;
      if (p.key === 'cfg') v = defaultConfig.cfg_scale ?? (noRegDefault ? undefined : p.default);
      else v = defaultConfig[p.key] ?? (noRegDefault ? undefined : p.default);
      if (p.type === 'number' && (v === '' || v == null) && !noRegDefault) v = p.default;
      init[p.key] = v ?? undefined;
    }
    init.seed = defaultSeed != null ? Number(defaultSeed) : init.seed;
    if (!isH3) {
      init.img2img = false;
      init.batchH3 = false;
      init.saveAsDefault = false;
      init.presetId = undefined;
      init.h3Params = undefined;
    } else {
      init.presetId = undefined;
      init.configId = defaultConfigId;
      init.refPrev = !!scene?.ref_prev_end;
      init.refNext = !!scene?.ref_next_start;
      init.refVoice = false;
      init.refMusic = false;
    }
    form.setFieldsValue(init);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // 配置列表（isH3 模型选择器 + 全模式分辨率范式提示）
  useEffect(() => {
    if (!open) return;
    let alive = true;
    apiConfigApi.list().then((r) => { if (alive) setConfigsList(r || []); }).catch(() => {});
    apiConfigApi.effective().then((r) => { if (alive) setEffectiveList(r || []); }).catch(() => {});
    return () => { alive = false; };
  }, [open]);

  // 所选 comfyui 工作流缺参体检：missing 非空 → 红条 + 禁用 OK（协调生成链路与「强制阻断」契约）
  useEffect(() => {
    if (!open) { setCovState(null); return; }
    const isComfy = (selectedConfig?.model_type || '').toLowerCase() === 'comfyui';
    if (!isComfy) { setCovState(null); return; }
    let wfId = '';
    try {
      const ex = typeof selectedConfig?.extra_config === 'string' ? JSON.parse(selectedConfig.extra_config) : selectedConfig?.extra_config;
      wfId = ex?.workflow_source || '';
    } catch { wfId = ''; }
    if (!wfId) { setCovState(null); return; }
    const covCap = isH3 ? effCapKey : capKey;
    const cacheKey = `${wfId}:${covCap}`;
    if (covCache.has(cacheKey)) { setCovState(covCache.get(cacheKey)); return; }
    let alive = true;
    workflowApi.workflowCoverage(wfId, covCap).then((cov) => {
      if (!alive) return;
      if (!cov) { setCovState(null); return; } // 非 workflow_scenario 能力 → 不阻断
      covCache.set(cacheKey, cov);
      setCovState(cov);
    }).catch(() => { if (alive) setCovState(null); }); // 体检失败静默放行
    return () => { alive = false; };
  }, [open, selectedConfig, isH3, effCapKey, capKey]);

  // 配置列表异步加载后，默认选中「当前默认」配置（生成模式/H3 共用模型选择器）
  useEffect(() => {
    if (!open || !defaultConfigId) return;
    if (!form.getFieldValue('configId')) form.setFieldsValue({ configId: defaultConfigId });
  }, [open, defaultConfigId]);

  // img2img 切换能力（text2image ↔ image2image）→ 重置模型选择为对应能力默认
  useEffect(() => {
    if (open && defaultConfigId) form.setFieldsValue({ configId: defaultConfigId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img2img]);

  // 预设列表：主能力 + （批量模式下的）ref2va
  useEffect(() => {
    if (!open) return;
    let alive = true;
    presetApi.list({ scenario: capKey }).then((rows) => { if (alive) setMainPresets(rows || []); }).catch(() => {});
    if (mode === 'generation') {
      presetApi.list({ scenario: 'ref2va' }).then((rows) => { if (alive) setH3Presets(rows || []); }).catch(() => {});
    }
    return () => { alive = false; };
  }, [open, capKey, mode]);

  // 套用预设：预设参数写进表单（presetId 随提交发后端，后端再做一次「预设基座+运行时覆盖」）
  const applyPreset = (pid, list, scalars, prefix) => {
    const preset = (list || []).find((x) => x.id === pid);
    if (!preset) return;
    let raw = preset.parameters || {};
    try { raw = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { raw = {}; }
    const vals = {};
    for (const p of scalars) {
      const k = (aliases && aliases[p.key]) || p.key; // camel→snake 归一（存量预设键兼容）
      const v = raw[p.key] ?? raw[k];
      if (v === undefined || v === null || v === '') continue;
      vals[p.key] = p.type === 'number' ? Number(v) : v;
    }
    form.setFieldsValue(prefix ? { [prefix]: vals } : vals);
  };

  // 展开 H3 区时预填注册表默认值（空值才填，不覆盖用户已填）
  const prefillH3Defaults = (checked) => {
    if (!checked) return;
    const cur = form.getFieldValue('h3Params') || {};
    const init = { ...cur };
    for (const p of h3Scalars) {
      if (init[p.key] == null || init[p.key] === '') init[p.key] = p.default ?? undefined;
    }
    form.setFieldsValue({ h3Params: init });
  };

  const presetOptions = (list) => (list || []).map((p) => ({
    value: p.id,
    label: p.workflow_name ? `${p.name}（${p.workflow_name}）` : p.name,
  }));

  const renderField = (p, name, isH3Section) => {
    const tooltip = p.key === 'seed' && !isH3Section && !isH3
      ? '留空 = 沿用工作流保存的 seed（确定性出图）；填写后本批全部用该 seed 覆盖。'
      : p.vendor_note;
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
      control = (
        <InputNumber
          min={p.min}
          max={p.max}
          step={p.step}
          precision={precision}
          style={{ width: '100%' }}
          placeholder={p.key === 'seed' ? '留空=工作流默认' : '留空=默认'}
        />
      );
    } else if (p.type === 'textarea') {
      control = <TextArea rows={2} placeholder={p.placeholder} />;
    } else {
      control = <Input placeholder={p.placeholder} />;
    }
    const label = p.key === 'seed' && !isH3 && !isH3Section ? (
      <Space size={4}>Seed（本批共用）<Tooltip title={tooltip}><QuestionCircleOutlined style={{ color: '#999' }} /></Tooltip></Space>
    ) : p.label;
    return (
      <Form.Item key={`${name}`} name={name} label={label} tooltip={p.key === 'seed' && !isH3 && !isH3Section ? undefined : tooltip}>
        {control}
      </Form.Item>
    );
  };

  const renderGrid = (scalars, prefix) => (
    <Row gutter={12}>
      {scalars.map((p) => {
        // 宽度/高度合并为一个「分辨率」固定选项下拉（宽度项承载，高度项跳过）
        if (p.key === 'height') return null;
        const full = p.type === 'textarea' || p.type === 'text';
        if (p.key === 'width' && scalars.some((x) => x.key === 'height')) {
          const wName = prefix ? [...prefix, 'width'] : 'width';
          const hName = prefix ? [...prefix, 'height'] : 'height';
          return (
            <Col span={12} key="resolution">
              <Form.Item label="分辨率" style={{ marginBottom: 8 }}>
                <ResolutionSelectField widthName={wName} heightName={hName} />
              </Form.Item>
            </Col>
          );
        }
        return (
          <Col span={full ? 24 : 12} key={p.key}>
            {renderField(p, prefix ? [...prefix, p.key] : p.key, !!prefix)}
          </Col>
        );
      })}
    </Row>
  );

  const split = (scalars) => ({
    basic: scalars.filter((p) => p.group !== 'advanced'),
    advanced: scalars.filter((p) => p.group === 'advanced'),
  });

  const handleOk = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      // AntD 已内联标红必填项；这里兜底提示，避免「点了没反应」的错觉
      message.warning('请先完善必填参数（标红项）');
      return;
    }
    const params = strip(Object.fromEntries(scalarParams.filter((p) => p.key in (values || {})).map((p) => [p.key, values[p.key]])));
    // 宽度/高度改由「分辨率」固定选项下拉写入（不再挂 Form.Item，validateFields 不含它们），补读 store
    for (const k of ['width', 'height']) {
      if (params[k] === undefined && scalarParams.some((p) => p.key === k)) {
        const v = form.getFieldValue(k);
        if (v !== undefined && v !== null && v !== '') params[k] = v;
      }
    }
    if (values.presetId) params.presetId = values.presetId;
    if (!isH3) {
      if (values.batchH3) {
        params.batchH3 = true;
        const hp = strip(values.h3Params || {});
        if (Object.keys(hp).length) params.h3Params = hp;
      }
      if (values.img2img) params.img2img = true;
      if (values.configId) params.configId = values.configId;
      onConfirm(params, !!values.saveAsDefault);
    } else {
      // 剧集镜头视频：capKey（按参考勾选推导，缺失配置时回退 ref2va）+ configId（模型）+ 参考勾选 + 手动媒体覆盖
      params.capKey = effCapKey;
      if (values.configId) params.configId = values.configId;
      params.refPrev = !!values.refPrev;
      params.refNext = !!values.refNext;
      params.refVoice = !!values.refVoice;
      params.refMusic = !!values.refMusic;
      for (const p of h3MediaParams) {
        const v = values[p.key];
        if (v != null && v !== '') params[p.key] = v;
      }
      onConfirm(params, false);
    }
  };

  const mainSplit = split(scalarParams);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      title={isH3 ? '分镜视频生成参数（H3）' : '配置生成参数'}
      okText={isH3 ? '生成视频' : '开始生成'}
      okButtonProps={covState?.missing?.length ? { disabled: true } : undefined}
      cancelText="取消"
      width={560}
      destroyOnClose
    >
      {isH3 && scene?.h3_prompt && (
        <Alert type="info" showIcon style={{ marginBottom: 12 }}
          message="将用该分镜的 H3 提示词 + 绑定参考图生成参考生视频"
          description={<Text type="secondary" style={{ fontSize: 12 }} ellipsis>{scene.h3_prompt}</Text>} />
      )}
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        {isH3 && (
          <>
            <Space size={18} style={{ marginBottom: 4 }} wrap>
              <Form.Item name="refPrev" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="参考同机位上一镜头" unCheckedChildren="上一镜头" />
              </Form.Item>
              <Form.Item name="refNext" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="参考下一镜头" unCheckedChildren="下一镜头" />
              </Form.Item>
              <Form.Item name="refVoice" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="参考音色" unCheckedChildren="音色" />
              </Form.Item>
              <Form.Item name="refMusic" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="参考音乐" unCheckedChildren="音乐" />
              </Form.Item>
            </Space>
            <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 8 }}>
              能力按参考自动选择：{labelOf(derivedH3Cap)}（音乐 &gt; 音色 &gt; 仅图片）
              {effCapKey !== derivedH3Cap && (
                <>　<Tag color="blue">当前未配置「{labelOf(derivedH3Cap)}」工作流，先回退用「{labelOf(effCapKey)}」</Tag></>
              )}
            </Text>

            {/* 自动挂载参考图（与生成注入同源）：位次 = <Picture N> 编号；附提示词引用对账告警 */}
            <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '4px 12px 12px', marginBottom: 12 }}>
              <Text strong style={{ fontSize: 13 }}>自动挂载参考图（按镜头绑定，生成时自动带上）</Text>
              {h3RefsLoading && <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 8 }}>读取中…</Text>}
              {!h3RefsLoading && (h3Refs?.images || []).length > 0 && (
                <Row gutter={8} style={{ marginTop: 8 }}>
                  {h3Refs.images.map((r) => (
                    <Col span={6} key={r.assetId}>
                      <div style={{ textAlign: 'center' }}>
                        <Image src={r.url} width={64} height={64} style={{ objectFit: 'cover', borderRadius: 6 }} />
                        <div style={{ marginTop: 2 }}>
                          <Tag color="blue" style={{ fontSize: 10, marginInlineEnd: 4 }}>&lt;Picture {r.pictureNo}&gt;</Tag>
                          <Tag style={{ fontSize: 10, marginInlineEnd: 0 }}>{r.role}</Tag>
                        </div>
                        <div title={r.name} style={{ fontSize: 11, color: '#888', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div>
                      </div>
                    </Col>
                  ))}
                </Row>
              )}
              {!h3RefsLoading && (h3Refs?.images || []).length === 0 && (
                <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 8 }}>
                  暂无自动挂载图——先在资产库生成绑定角色/场景/服装的图，或为本镜生成画面（分镜帧）。
                </Text>
              )}
              {(h3Refs?.promptRefs) && (
                <div style={{ marginTop: 8, fontSize: 12, color: '#888' }}>
                  提示词引用：
                  {h3Refs.promptRefs.pictures.map((n) => <Tag key={`p${n}`} color="blue" style={{ fontSize: 10, marginInlineEnd: 4 }}>&lt;Picture {n}&gt;</Tag>)}
                  {h3Refs.promptRefs.subjects.map((n) => <Tag key={`s${n}`} style={{ fontSize: 10, marginInlineEnd: 4 }}>&lt;Subject {n}&gt;</Tag>)}
                  {h3Refs.promptRefs.audios.map((n) => <Tag key={`a${n}`} color="green" style={{ fontSize: 10, marginInlineEnd: 4 }}>&lt;Audio {n}&gt;</Tag>)}
                  {h3Refs.promptRefs.videos.map((n) => <Tag key={`v${n}`} color="purple" style={{ fontSize: 10, marginInlineEnd: 4 }}>&lt;Video {n}&gt;</Tag>)}
                  {!(h3Refs.promptRefs.pictures.length + h3Refs.promptRefs.subjects.length + h3Refs.promptRefs.audios.length + h3Refs.promptRefs.videos.length)
                    ? '（提示词无标签引用）' : ''}
                </div>
              )}
              {(h3Refs?.warnings || []).map((w, i) => (
                <Alert key={i} type="warning" showIcon style={{ marginTop: 8 }} message={w} />
              ))}
            </div>

            {h3MediaParams.length > 0 && (
              <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '4px 12px 12px', marginBottom: 12 }}>
                <Text strong style={{ fontSize: 13 }}>参考媒体（可手动覆盖）</Text>
                <Row gutter={12}>
                  {h3MediaParams.map((p) => (
                    <Col span={p.type === 'media_ref' ? 24 : 12} key={p.key} style={{ marginTop: 8 }}>
                      <Form.Item name={p.key} label={p.label} style={{ marginBottom: 0 }}>
                        <MultiImageInput projectId={projectId} mediaType={p.media || 'image'} maxCount={p.maxCount || 3} />
                      </Form.Item>
                    </Col>
                  ))}
                </Row>
                <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 8 }}>
                  留空 = 按镜头自动取资源（音色自动 TTS 对白配音/音乐生成/视频取上一镜成片）。
                </Text>
              </div>
            )}
          </>
        )}

        <Form.Item label="生成模型/工作流" name="configId" style={{ marginBottom: 8 }}>
          {configCandidates.length === 0 ? (
            <Alert type="warning" showIcon message={`尚未配置可用的${labelOf(isH3 ? effCapKey : capKey)}模型，请先到「API 配置」添加。`} />
          ) : (
            <Radio.Group style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {configCandidates.map((c) => (
                <Radio key={c.id} value={c.id} style={{ marginInlineStart: 0 }}>
                  <Space size={6} wrap>
                    <Text strong>{c.name}</Text>
                    <Tag color={(c.model_type || '').toLowerCase() === 'comfyui' ? 'blue' : 'purple'} style={{ fontSize: 10 }}>
                      {c.model_type || 'API'}
                    </Tag>
                    {c.is_default === 1 && <Tag color="gold" icon={<StarOutlined />} style={{ fontSize: 10 }}>默认</Tag>}
                  </Space>
                </Radio>
              ))}
            </Radio.Group>
          )}
        </Form.Item>
        {selectedConfig && (
          <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 12 }}>
            下方参数按该{String(selectedConfig.model_type || '').toLowerCase() === 'comfyui' ? '工作流实际消费的字段' : `${selectedConfig.model_type} 接口标准`}展示，未消费的参数已隐藏。
          </Text>
        )}

        {covState?.missing?.length > 0 && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12 }}
            message="工作流缺少必填参数的注入目标，无法生成"
            description={(
              <div>
                {covState.required.filter((r) => !r.ok).map((r) => (
                  <div key={r.key} style={{ fontSize: 12 }}>{r.label}（{r.key}）：工作流内无可注入节点/占位符，请修改工作流参数映射</div>
                ))}
              </div>
            )}
          />
        )}
        {covState && covState.optional?.length > 0 && (
          <Collapse
            ghost
            size="small"
            style={{ marginBottom: 12 }}
            items={[{
              key: 'mapping',
              label: '注入映射（参数 → 注入目标）',
              children: (
                <div style={{ fontSize: 12, lineHeight: 1.7 }}>
                  {[...covState.required, ...covState.optional].map((r) => (
                    <div key={r.key}>
                      <span style={{ color: r.ok ? undefined : '#ff4d4f' }}>{r.label}（{r.key}）</span>
                      <span style={{ color: '#999' }}> → {r.target || '（无注入目标）'}</span>
                    </div>
                  ))}
                </div>
              ),
            }]}
          />
        )}

        <Form.Item label={`参数预设（${labelOf(isH3 ? effCapKey : capKey)}）`} name="presetId" style={{ marginBottom: 12 }}>
          <Select
            options={presetOptions(mainPresets)}
            allowClear
            placeholder="套用预设（可选）"
            onChange={(pid) => applyPreset(pid, mainPresets, scalarParams, null)}
          />
        </Form.Item>

        {hasWhField && <ResolutionHint style={activeStyle} width={watchedWidth} height={watchedHeight} />}

        {renderGrid(mainSplit.basic, null)}
        {mainSplit.advanced.length > 0 && (
          <Collapse
            ghost
            size="small"
            items={[{ key: 'adv', label: '高级选项', children: renderGrid(mainSplit.advanced, null) }]}
            style={{ marginBottom: 12 }}
          />
        )}

        {!isH3 && (
          <>
            <Space size={24} style={{ marginBottom: 8 }} wrap>
              <Form.Item name="batchH3" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="同时生成 H3 视频" unCheckedChildren="仅静态图" onChange={prefillH3Defaults} />
              </Form.Item>
              <Form.Item name="img2img" valuePropName="checked" style={{ marginBottom: 0 }}>
                <Switch checkedChildren="用参考图生图" uncheckedChildren="文生图" />
              </Form.Item>
            </Space>
            <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 8 }}>
              H3：对已有 h3_prompt 且带参考图的分镜同时生成 scenes.video_path；参考图生图：用绑定立绘/场景参考图作输入图（图生图配置）。
            </Text>

            {batchH3 && (
              <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '4px 12px 12px', marginBottom: 12 }}>
                <Text strong style={{ fontSize: 13 }}>H3 视频参数（Ref2VA）</Text>
                <Form.Item label="参数预设（参考生视频）" name={['h3Params', 'presetId']} style={{ marginBottom: 8, marginTop: 4 }}>
                  <Select
                    options={presetOptions(h3Presets)}
                    allowClear
                    placeholder="套用预设（可选）"
                    onChange={(pid) => applyPreset(pid, h3Presets, h3Scalars, 'h3Params')}
                  />
                </Form.Item>
                {renderGrid(split(h3Scalars).basic, ['h3Params'])}
                {split(h3Scalars).advanced.length > 0 && (
                  <Collapse
                    ghost
                    size="small"
                    items={[{ key: 'adv', label: '高级选项', children: renderGrid(split(h3Scalars).advanced, ['h3Params']) }]}
                  />
                )}
              </div>
            )}

            <Form.Item name="saveAsDefault" valuePropName="checked" style={{ marginBottom: 8 }}>
              <Switch checkedChildren="设为默认" unCheckedChildren="仅本次" />
            </Form.Item>
            {saveAsDefault && (
              <Alert type="info" showIcon style={{ marginBottom: 8 }}
                message="将把当前基础参数（分辨率 / 步数 / CFG 等）写入当前文生图默认配置，后续生成默认使用这套参数（seed 不保存默认）。" />
            )}
          </>
        )}
      </Form>
    </Modal>
  );
}
