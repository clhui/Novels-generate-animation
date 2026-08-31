import { useEffect, useState } from 'react';
import {
  Modal, Form, InputNumber, Select, Input, Switch, Space, Typography, Alert, Tooltip,
} from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';

const { Text } = Typography;
const { TextArea } = Input;

const RESOLUTIONS = [
  { label: '1024 × 1024（方形）', value: '1024*1024' },
  { label: '960 × 544（横屏 16:9）', value: '960*544' },
  { label: '544 × 960（竖屏 9:16）', value: '544*960' },
  { label: '832 × 1216（竖版 2:3）', value: '832*1216' },
];

/**
 * 「画面生成」参数配置弹窗：批量生成前让用户选择/配置生成参数，确认后才开始生成。
 * 参数只对本次批量生效；勾选「设为默认」后由后端写回 text2image 默认配置 extra_config。
 * @param {{open, onClose, onConfirm, defaultConfig, defaultSeed}} props
 *   defaultConfig 从默认配置 extra_config 读的 {resolution?, steps?, cfg_scale?}
 *   defaultSeed 首分镜机位 seed（留空=随机/回退机位一致性）
 */
export default function GenerationParamsModal({ open, onClose, onConfirm, defaultConfig = {}, defaultSeed }) {
  const [form] = Form.useForm();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const saveAsDefault = Form.useWatch('saveAsDefault', form);

  // 每次打开重置为默认配置 + 当前机位 seed（seed 不存默认，每次取最新）
  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      resolution: defaultConfig.resolution || '1024*1024',
      steps: defaultConfig.steps != null ? Number(defaultConfig.steps) : 24,
      cfg: defaultConfig.cfg_scale != null ? Number(defaultConfig.cfg_scale) : 6.5,
      seed: defaultSeed != null ? Number(defaultSeed) : undefined,
      megapixels: defaultConfig.megapixels != null ? Number(defaultConfig.megapixels) : undefined,
      negativePrompt: '',
    });
    setShowAdvanced(false);
  }, [open, defaultConfig, defaultSeed, form]);

  const handleOk = async () => {
    const values = await form.validateFields();
    const params = {
      resolution: values.resolution,
      steps: values.steps,
      cfg: values.cfg,
      negativePrompt: values.negativePrompt || '',
    };
    if (values.megapixels != null && values.megapixels !== '') params.megapixels = Number(values.megapixels);
    // seed 留空 → 不发（后端回退机位一致性/随机）
    if (values.seed != null && values.seed !== '') params.seed = Number(values.seed);
    if (values.batchH3) params.batchH3 = true; // 同时为有 h3_prompt 的分镜生成 H3 视频
    if (values.img2img) params.img2img = true; // 用绑定角色立绘/场景参考图作输入图（图生图配置）
    onConfirm(params, !!values.saveAsDefault);
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      title="配置生成参数"
      okText="开始生成"
      cancelText="取消"
      width={520}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item label="分辨率" name="resolution">
          <Select
            options={RESOLUTIONS}
            showSearch
            optionFilterProp="label"
            placeholder="选择分辨率"
          />
        </Form.Item>
        <Form.Item label="Megapixels（浮点 0.1~2.0，1.0 = 100万像素）" name="megapixels"
          tooltip="工作流 megapixels 字段（ImageScaleToTotalPixels / ResolutionSelector），留空用工作流默认">
          <InputNumber min={0.1} max={2.0} step={0.1} precision={2} style={{ width: '100%' }} placeholder="留空 = 工作流默认" />
        </Form.Item>

        <Space size={16} style={{ width: '100%' }} align="start">
          <Form.Item
            label="步数（Steps）"
            name="steps"
            rules={[{ required: true, message: '请填步数' }]}
            style={{ flex: 1 }}
          >
            <InputNumber min={1} max={60} precision={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            label="CFG（提示词强度）"
            name="cfg"
            rules={[{ required: true, message: '请填 CFG' }]}
            style={{ flex: 1 }}
          >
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
          <InputNumber
            min={0}
            max={2147483647}
            precision={0}
            style={{ width: '100%' }}
            placeholder={defaultSeed != null ? '留空=机位一致性' : '留空=随机'}
          />
        </Form.Item>

        <Form.Item name="batchH3" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Switch checkedChildren="同时生成 H3 视频" unCheckedChildren="仅静态图"
            valuePropName="checked"
            extra="对已有 h3_prompt 且带参考图的分镜，同时用 H3 参考生视频生成 scenes.video_path" />
        </Form.Item>

        <Form.Item name="img2img" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Switch checkedChildren="用参考图生图" uncheckedChildren="文生图"
            valuePropName="checked"
            extra="用绑定角色的立绘/场景参考图作输入图（图生图配置），分镜帧与立绘/场景严格一致" />
        </Form.Item>

        <Space style={{ marginBottom: 4 }}>
          <Text type="secondary" style={{ fontSize: 12, cursor: 'pointer' }} onClick={() => setShowAdvanced((v) => !v)}>
            {showAdvanced ? '收起' : '展开'}高级选项
          </Text>
        </Space>
        {showAdvanced && (
          <Form.Item label="负面提示词（Negative Prompt）" name="negativePrompt">
            <TextArea rows={2} placeholder="worst quality, low quality, blurry, watermark..." />
          </Form.Item>
        )}

        <Form.Item name="saveAsDefault" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Switch checkedChildren="设为默认" unCheckedChildren="仅本次" />
        </Form.Item>
        {saveAsDefault && (
          <Alert type="info" showIcon style={{ marginBottom: 8 }}
            message="将把分辨率 / 步数 / CFG 写入当前文生图默认配置，后续生成默认使用这套参数（seed 不保存默认）。" />
        )}
      </Form>
    </Modal>
  );
}
