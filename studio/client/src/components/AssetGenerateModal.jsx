import { useEffect, useState } from 'react';
import {
  Modal, Form, Radio, Slider, InputNumber, Select, Input, Switch, Space, Typography, Alert, Tag, Tooltip, message,
} from 'antd';
import { StarOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { assetApi } from '../services/studioApi';

const { Text } = Typography;
const { TextArea } = Input;

const RESOLUTIONS = [
  { label: '1024 × 1024（方形）', value: '1024*1024' },
  { label: '960 × 544（横屏 16:9）', value: '960*544' },
  { label: '544 × 960（竖屏 9:16）', value: '544*960' },
  { label: '832 × 1216（竖版 2:3）', value: '832*1216' },
];

const MODE_API = {
  extract: 'text2text',
  image: 'text2image',
  portraits: 'text2image',
  'scene-images': 'text2image',
  voice: 'text2voice',
  'voice-samples': 'text2voice',
  music: 'text2music',
};

const MODE_TITLE = {
  extract: '提取设定',
  image: '生成图片',
  portraits: '批量肖像',
  'scene-images': '多角度参考图',
  voice: '生成配音',
  'voice-samples': '语音样例',
  music: '生成音乐',
};

const LABEL_COLOR = { character: 'purple', scene: 'blue', prop: 'orange', costume: 'cyan', audio: 'green' };

/**
 * 资产「提取 / 生成」通用参数弹窗：开始前让用户确认 API 配置 + 提示词/素材 + 按能力定制的参数。
 * - mode 决定目标能力（text2text / text2image / text2voice / text2music）
 * - 非 extract：上电时用 assetApi.promptPreview 取真实 prompt 作可编辑预览（编辑值当 promptOverride）
 * - extract：展示改编稿开头，可编辑（留空=全文），temp 默认 0.3
 * @param {{open, onClose, onConfirm, configs, effective, asset, mode, contentPreview}} props
 */
export default function AssetGenerateModal({ open, onClose, onConfirm, configs = [], effective = [], asset = null, mode, contentPreview = '' }) {
  const [form] = Form.useForm();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [material, setMaterial] = useState({});
  const saveAsDefault = Form.useWatch('saveAsDefault', form);

  const apiType = MODE_API[mode];
  const isExtract = mode === 'extract';
  const isImage = apiType === 'text2image';
  const candidates = configs.filter((c) => c.api_type === apiType && c.enabled === 1);
  const effCfg = effective.find((e) => e.api_type === apiType)?.config;
  const defaultConfigId = effCfg?.id || candidates[0]?.id;

  // 打开时：加载提示词预览（非 extract）+ 重置表单
  useEffect(() => {
    if (!open) return;
    setShowAdvanced(false);
    form.setFieldsValue({
      configId: defaultConfigId,
      temperature: 0.3,
      resolution: '1024*1024',
      steps: 24,
      cfg: 6.5,
      seed: undefined,
      negativePrompt: '',
      saveAsDefault: false,
    });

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
  }, [open, defaultConfigId, form, asset, isExtract, contentPreview]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const payload = { configId: values.configId, promptOverride: (values.prompt || '').trim() };
    if (isExtract) {
      payload.temperature = values.temperature;
      payload.contentOverride = (values.prompt || '').trim();
    } else if (isImage) {
      payload.params = {
        resolution: values.resolution,
        steps: values.steps,
        cfg: values.cfg,
        negativePrompt: values.negativePrompt || '',
      };
      if (values.seed != null && values.seed !== '') payload.params.seed = Number(values.seed);
    } else {
      payload.params = {};
    }
    onConfirm(payload, !!values.saveAsDefault);
  };

  const defaultId = candidates.find((c) => c.id === defaultConfigId)?.id;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      title={`${MODE_TITLE[mode] || '生成'}确认`}
      okText={isExtract ? '开始提取' : '开始生成'}
      cancelText="取消"
      width={560}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item label="选择模型" name="configId" rules={[{ required: true, message: '请选择模型' }]}>
          <Radio.Group style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {candidates.length === 0 ? (
              <Alert type="warning" showIcon message={`尚未配置可用的${apiType}模型，请先到「API 配置」添加。`} />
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

        {isExtract ? (
          <Form.Item label="温度（Temperature）" name="temperature">
            <Slider min={0} max={1.5} step={0.1} marks={{ 0: '0', 0.3: '0.3', 0.7: '0.7', 1.5: '1.5' }} />
          </Form.Item>
        ) : isImage ? (
          <>
            <Form.Item label="分辨率" name="resolution">
              <Select options={RESOLUTIONS} showSearch optionFilterProp="label" placeholder="选择分辨率" />
            </Form.Item>
            <Space size={16} style={{ width: '100%' }} align="start">
              <Form.Item label="步数（Steps）" name="steps" rules={[{ required: true, message: '请填步数' }]} style={{ flex: 1 }}>
                <InputNumber min={1} max={60} precision={0} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item label="CFG（提示词强度）" name="cfg" rules={[{ required: true, message: '请填 CFG' }]} style={{ flex: 1 }}>
                <InputNumber min={1} max={20} step={0.5} precision={1} style={{ width: '100%' }} />
              </Form.Item>
            </Space>
            <Form.Item
              label={(
                <Space size={4}>
                  Seed（本批共用）
                  <Tooltip title="留空 = 每个机位沿用确定性 seed（同机位构图一致）；填写后本批全部用该 seed。">
                    <QuestionCircleOutlined style={{ color: '#999' }} />
                  </Tooltip>
                </Space>
              )}
              name="seed"
            >
              <InputNumber min={0} max={2147483647} precision={0} style={{ width: '100%' }} placeholder="留空=机位一致性/随机" />
            </Form.Item>
            {mode !== 'image' && (
              <Text type="secondary" style={{ fontSize: 12, cursor: 'pointer' }} onClick={() => setShowAdvanced((v) => !v)}>
                {showAdvanced ? '收起' : '展开'}高级选项
              </Text>
            )}
            {showAdvanced && (
              <Form.Item label="负面提示词（Negative Prompt）" name="negativePrompt">
                <TextArea rows={2} placeholder="worst quality, low quality, blurry, watermark..." />
              </Form.Item>
            )}
          </>
        ) : (
          <Alert type="info" showIcon style={{ marginBottom: 8 }}
            message={apiType === 'text2voice' ? '语音/配音生成：编辑下方提示词文本即为要合成的台词。' : '音乐生成：编辑下方提示词文本即为音乐描述。'} />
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
            message={`将把所选配置设为 ${apiType} 默认${isImage ? '，并把分辨率/步数/CFG 写回默认配置' : ''}，后续生成默认使用。`} />
        )}
      </Form>
    </Modal>
  );
}
