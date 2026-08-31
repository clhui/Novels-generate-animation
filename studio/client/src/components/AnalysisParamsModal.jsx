import { useEffect, useState } from 'react';
import {
  Modal, Form, Radio, Slider, Input, Switch, Space, Typography, Alert, Tag, Tooltip, Upload, Button, message,
} from 'antd';
import { StarOutlined, QuestionCircleOutlined, PlusOutlined, LinkOutlined } from '@ant-design/icons';
import { projectApi } from '../services/studioApi';

const { Text } = Typography;
const { TextArea } = Input;

/**
 * 「AI 分析」确认弹窗：开始分析前让用户确认 API 选择、温度、待分析文本。
 * 支持上传参考图片（可选）：本地文件先经 /api/projects/upload-image 落盘，随 images 传给多模态模型。
 * @param {{open, onClose, onConfirm, configs, effective, contentPreview}} props
 *   configs 全部 API 配置；effective [{api_type, config, label}]；contentPreview project.content
 */
export default function AnalysisParamsModal({ open, onClose, onConfirm, configs = [], effective = [], contentPreview = '' }) {
  const [form] = Form.useForm();
  const saveAsDefault = Form.useWatch('saveAsDefault', form);
  const [fileList, setFileList] = useState([]); // antd Upload 受控文件列表（含未上传的本地文件）
  const [urlInput, setUrlInput] = useState('');   // 追加远程图片 URL 的输入框
  const [urls, setUrls] = useState([]);            // 已确认的远程图片 URL
  const [uploading, setUploading] = useState(false);

  // text2text 已启用配置（候选）
  const candidates = configs.filter((c) => c.api_type === 'text2text' && c.enabled === 1);
  const effCfg = effective.find((e) => e.api_type === 'text2text')?.config;
  const defaultConfigId = effCfg?.id || candidates[0]?.id;

  // 每次打开重置为当前生效配置 + 固定温度 0.4 + 文本预览（留空=全文）+ 清空图片
  useEffect(() => {
    if (!open) return;
    setFileList([]);
    setUrls([]);
    setUrlInput('');
    setUploading(false);
    form.setFieldsValue({
      configId: defaultConfigId,
      temperature: 0.4,
      contentOverride: contentPreview ? contentPreview.slice(0, 200) + (contentPreview.length > 200 ? `\n…（全文共 ${contentPreview.length} 字，留空则分析完整原文）` : '') : '',
      saveAsDefault: false,
    });
  }, [open, defaultConfigId, contentPreview, form]);

  // 本地文件先暂存（beforeUpload 返回 false 不自动上传），确认时统一落盘
  const beforeUpload = (file) => {
    const item = {
      uid: file.uid,
      name: file.name,
      status: 'done',
      url: URL.createObjectURL(file),
      originFileObj: file,
    };
    setFileList((prev) => [...prev, item]);
    return false;
  };

  const onRemoveFile = (file) => {
    setFileList((prev) => prev.filter((f) => f.uid !== file.uid));
  };

  const addUrl = () => {
    const v = urlInput.trim();
    if (!v) return;
    if (!/^https?:\/\//i.test(v)) { message.warning('图片 URL 需以 http(s):// 开头'); return; }
    setUrls((prev) => [...prev, v]);
    setUrlInput('');
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    if (uploading) return;
    // 先把未上传的本地图片落盘到 /uploads
    let pending = [];
    try {
      const local = fileList.filter((f) => f.originFileObj);
      if (local.length > 0) {
        setUploading(true);
        for (const f of local) {
          const r = await projectApi.uploadImage(f.originFileObj);
          if (r?.url) pending.push(r.url);
        }
      }
    } catch (e) {
      setUploading(false);
      message.error('图片上传失败：' + (e.message || '请重试'));
      return;
    }
    setUploading(false);
    const images = [...pending, ...urls];
    onConfirm(
      {
        configId: values.configId,
        temperature: values.temperature,
        contentOverride: (values.contentOverride || '').trim(),
        images,
      },
      !!values.saveAsDefault
    );
  };

  const defaultId = candidates.find((c) => c.id === defaultConfigId)?.id;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={uploading}
      title="AI 分析确认"
      okText="开始分析"
      cancelText="取消"
      width={560}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item
          label={(
            <Space size={4}>
              选择分析模型
              <Tooltip title="选择本次分析使用的 text2text 配置；不选则用当前默认。">
                <QuestionCircleOutlined style={{ color: '#999' }} />
              </Tooltip>
            </Space>
          )}
          name="configId"
          rules={[{ required: true, message: '请选择分析模型' }]}
        >
          <Radio.Group style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {candidates.length === 0 ? (
              <Alert type="warning" showIcon message="尚未配置可用的文生文模型，请先到「API 配置」添加。" />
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

        <Form.Item label="温度（Temperature）" name="temperature">
          <Slider min={0} max={1.5} step={0.1} marks={{ 0: '0', 0.4: '0.4', 0.7: '0.7', 1.5: '1.5' }} />
        </Form.Item>

        <Form.Item
          label={(
            <Space size={4}>
              参考图片（可选）
              <Tooltip title="上传或粘贴图片 URL，随文本一起发给多模态模型做视觉分析（需所选模型支持图片输入）。">
                <QuestionCircleOutlined style={{ color: '#999' }} />
              </Tooltip>
            </Space>
          )}
        >
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            <Upload
              listType="picture-card"
              fileList={fileList}
              beforeUpload={beforeUpload}
              onRemove={onRemoveFile}
              multiple
              accept="image/*"
            >
              {fileList.length >= 6 ? null : (
                <div>
                  <PlusOutlined />
                  <div style={{ marginTop: 6, fontSize: 12 }}>上传</div>
                </div>
              )}
            </Upload>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                prefix={<LinkOutlined />}
                placeholder="或粘贴图片 URL（http://…）"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onPressEnter={addUrl}
                allowClear
              />
              <Button onClick={addUrl} disabled={!urlInput.trim()}>添加</Button>
            </Space.Compact>
            {urls.length > 0 && (
              <Space wrap size={[4, 4]}>
                {urls.map((u, i) => (
                  <Tag key={i} closable onClose={() => setUrls((prev) => prev.filter((_, j) => j !== i))} style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u}
                  </Tag>
                ))}
              </Space>
            )}
          </Space>
        </Form.Item>

        <Form.Item
          label={(
            <Space size={4}>
              待分析文本
              <Tooltip title="默认预览全文开头；留空 = 分析完整原文（后端截取前 12000 字）。">
                <QuestionCircleOutlined style={{ color: '#999' }} />
              </Tooltip>
            </Space>
          )}
          name="contentOverride"
        >
          <TextArea rows={4} placeholder="留空则分析完整原文" />
        </Form.Item>

        <Form.Item name="saveAsDefault" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Switch checkedChildren="设为默认" unCheckedChildren="仅本次" />
        </Form.Item>
        {saveAsDefault && (
          <Alert type="info" showIcon style={{ marginBottom: 8 }}
            message="将把所选配置设为文生文（text2text）默认，后续分析默认使用该模型。" />
        )}
      </Form>
    </Modal>
  );
}
