import { useEffect, useState } from 'react';
import {
  Modal, Form, Radio, Slider, Input, Switch, Space, Typography, Alert, Tag, Tooltip, Upload, Button, Collapse, message,
} from 'antd';
import { StarOutlined, QuestionCircleOutlined, PlusOutlined, LinkOutlined, FileTextOutlined, LoadingOutlined } from '@ant-design/icons';
import { projectApi } from '../services/studioApi';

const { Text } = Typography;
const { TextArea } = Input;

const fmtDur = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s} 秒`;
};

/**
 * 通用文生文（text2text）确认弹窗：执行前让用户确认 API 选择、温度、待处理文本。
 * 支持上传参考图片（可选）：本地文件先经 /api/projects/upload-image 落盘，随 images 传给多模态模型。
 * 打开时拉取 /api/prompt-preview 分块预览（与后端实际注入同源），统一折叠展示为「提示词组成（按引用来源）」：
 * 第一块 = 正文（可编辑，完整预填不截断，改写后本次调用生效）；其余为只读注入块（战略/分析/机位/资产等）。
 * 预览接口失败回退旧行为：仅 contentPreview 文本框 + 系统提示词。
 * 确认约定：onConfirm 返回 Promise；执行期间弹窗保持打开（转圈+秒表），返回 false = 失败（调用方已提示，留在弹窗），
 * 其余视为成功自动调 onClose 关闭。执行中可手动关闭弹窗，任务后台继续。
 * @param {{open, onClose, onConfirm, configs, effective, contentPreview, title, okText, assetId, assetType}} props
 *   configs 全部 API 配置；effective [{api_type, config, label}]；contentPreview 文本源兜底（预览接口失败时回退用）；
 *   title/okText 供各步骤定制文案（如「拆分剧集确认」/「开始拆分」）；assetId 资产级预览（asset_optimize 相关片段）；
 *   assetType 批量资产预览（无 assetId 时按类型列出将处理的资产及其现有设定）
 */
export default function AnalysisParamsModal({
  open, onClose, onConfirm, configs = [], effective = [], contentPreview = '',
  title = 'AI 分析确认', okText = '开始分析',
  projectId, promptKey, systemPrompt, hideContent = false, assetId, assetType, episodeId, sceneId,
  modelLabel, modelHelp, extraSelects = [],
}) {
  const [form] = Form.useForm();
  const saveAsDefault = Form.useWatch('saveAsDefault', form);
  const [fileList, setFileList] = useState([]); // antd Upload 受控文件列表（含未上传的本地文件）
  const [urlInput, setUrlInput] = useState('');   // 追加远程图片 URL 的输入框
  const [urls, setUrls] = useState([]);            // 已确认的远程图片 URL
  const [uploading, setUploading] = useState(false);
  const [sysPrompt, setSysPrompt] = useState('');  // 本步骤系统提示词（只读展示）
  const [previewOpen, setPreviewOpen] = useState(false); // 全文预览弹窗
  const [preview, setPreview] = useState(null);          // 分块预览 { system, blocks }（成功时）
  const [previewFailed, setPreviewFailed] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);   // onConfirm 执行中：弹窗保持打开并显示秒表
  const [elapsed, setElapsed] = useState(0);

  // 执行中秒表（生成类操作常需数分钟，弹窗内要有「活着」的反馈）
  useEffect(() => {
    if (!confirming) return undefined;
    setElapsed(0);
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - t0), 1000);
    return () => clearInterval(timer);
  }, [confirming]);

  // text2text 已启用配置（候选）
  const candidates = configs.filter((c) => c.api_type === 'text2text' && c.enabled === 1);
  const effCfg = effective.find((e) => e.api_type === 'text2text')?.config;
  const defaultConfigId = effCfg?.id || candidates[0]?.id;

  // 可编辑正文块：预览成功时以接口返回为准（= 后端实际消费的文本），失败回退 contentPreview
  const editableBlock = preview?.blocks?.find((b) => b.editable);
  const editableText = (previewFailed || !preview) ? contentPreview : (editableBlock?.text || '');

  // 每次打开重置为当前生效配置 + 固定温度 0.7 + 正文完整预填（不截断）+ 清空图片 + 附加选择器默认值
  useEffect(() => {
    if (!open || previewLoading) return;
    setFileList([]);
    setUrls([]);
    setUrlInput('');
    setUploading(false);
    const extraInit = {};
    for (const s of extraSelects) extraInit[s.name] = s.defaultId;
    form.setFieldsValue({
      configId: defaultConfigId,
      temperature: 0.7,
      contentOverride: editableText || '',
      saveAsDefault: false,
      ...extraInit,
    });
    setConfirming(false);
  }, [open, defaultConfigId, editableText, previewLoading, form]); // eslint-disable-line react-hooks/exhaustive-deps

  // 打开时拉取本步骤 prompt 分块预览（与后端实际注入同源）；失败回退旧系统提示词接口
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setPreview(null);
    setPreviewFailed(false);
    if (systemPrompt != null) {
      setSysPrompt(String(systemPrompt));
      setPreviewLoading(false);
      return undefined;
    }
    if (projectId && promptKey) {
      setSysPrompt('');
      setPreviewLoading(true);
      projectApi.stepPromptPreview(projectId, promptKey, assetId, assetType, episodeId, sceneId)
        .then((d) => { if (alive) { setPreview(d || null); setSysPrompt(d?.system || ''); } })
        .catch(() => {
          if (!alive) return;
          setPreviewFailed(true);
          projectApi.systemPrompts(projectId)
            .then((dd) => { if (alive) setSysPrompt(dd?.prompts?.[promptKey] || ''); })
            .catch(() => {});
        })
        .finally(() => { if (alive) setPreviewLoading(false); });
    } else {
      setSysPrompt('');
      setPreviewLoading(false);
    }
    return () => { alive = false; };
  }, [open, projectId, promptKey, systemPrompt, assetId, assetType, episodeId, sceneId]);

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
    // 校验失败（字段红字）属正常反馈；其他异常（如表单未挂载）antd 只写 console，必须在这里显式提示，否则表现为「点了没反应」
    let values;
    try {
      values = await form.validateFields();
    } catch (err) {
      if (!err?.errorFields) {
        console.error('[AnalysisParamsModal] validateFields 异常', err);
        message.error('弹窗校验异常：' + (err?.message || '请重试'));
      }
      return;
    }
    if (uploading || confirming) return;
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
    // 执行期间弹窗保持打开（转圈 + 秒表）；onConfirm 返回 false = 失败（调用方已提示，留在弹窗），
    // 其余视为成功自动关闭。期间可手动关闭弹窗，任务在后台继续。
    setConfirming(true);
    try {
      // 附加选择器（extraSelects）的值随 payload 透传给调用方（如批量出图的 imageConfigId）
      const extras = {};
      for (const s of extraSelects) extras[s.name] = values[s.name];
      const r = await onConfirm(
        {
          configId: values.configId,
          temperature: values.temperature,
          contentOverride: (values.contentOverride || '').trim(),
          images,
          ...extras,
        },
        !!values.saveAsDefault
      );
      if (r !== false) onClose?.();
    } catch (e) {
      // 兜底：调用方抛错且未自行提示时，弹窗保持打开并提示
      message.error(e?.response?.data?.error || e?.message || '执行失败');
    } finally {
      setConfirming(false);
    }
  };

  const defaultId = candidates.find((c) => c.id === defaultConfigId)?.id;

  return (
    <>
      <Modal
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={uploading}
      title={title}
      okText={confirming ? '执行中…' : okText}
      cancelText="取消"
      confirmLoading={uploading || confirming}
      width={preview?.blocks?.length ? 640 : 560}
      destroyOnClose
    >
      <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
        <Form.Item
          label={(
            <Space size={4}>
              {modelLabel || '选择分析模型'}
              <Tooltip title={modelHelp || '选择本次分析使用的 text2text 配置；不选则用当前默认。'}>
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

        {/* 附加模型选择器（如批量生成场景的出图模型/声样模型）：候选为空只警告不阻断 */}
        {extraSelects.map((s) => (
          s.candidates.length === 0 ? (
            <Form.Item key={s.name} label={s.label} style={{ marginBottom: 8 }}>
              <Alert type="warning" showIcon message={`尚未配置可用的${s.label}，请先到「API 配置」添加；实际生成将走默认链并可能失败。`} />
            </Form.Item>
          ) : (
            <Form.Item
              key={s.name}
              label={(
                <Space size={4}>
                  {s.label}
                  {s.help && (
                    <Tooltip title={s.help}>
                      <QuestionCircleOutlined style={{ color: '#999' }} />
                    </Tooltip>
                  )}
                </Space>
              )}
              name={s.name}
              rules={[{ required: true, message: `请选择${s.label}` }]}
            >
              <Radio.Group style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {s.candidates.map((c) => (
                  <Radio key={c.id} value={c.id} style={{ marginInlineStart: 0 }}>
                    <Space size={6}>
                      <Text strong>{c.name}</Text>
                      {c.endpoint && <Text type="secondary" style={{ fontSize: 11 }}>{c.endpoint}</Text>}
                      {c.is_default === 1 && <Tag color="gold" icon={<StarOutlined />} style={{ fontSize: 10 }}>当前默认</Tag>}
                      {c.id === s.defaultId && c.is_default !== 1 && <Tag color="blue" style={{ fontSize: 10 }}>当前使用</Tag>}
                    </Space>
                  </Radio>
                ))}
              </Radio.Group>
            </Form.Item>
          )
        ))}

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

        {sysPrompt && (
          <Form.Item
            label={(
              <Space size={4}>
                系统提示词
                <Tooltip title="本步骤 AI 实际使用的系统提示词（只读）；可在「提示词」处调整覆盖或恢复默认。">
                  <QuestionCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            )}
          >
            <TextArea rows={4} readOnly value={sysPrompt} style={{ background: '#fafafa', color: '#555' }} />
          </Form.Item>
        )}

        {preview && !previewFailed ? (
          <Form.Item
            label={(
              <Space size={4}>
                提示词组成（按引用来源）
                <Tooltip title="以下分块即本次 AI 调用实际发送的内容，与后端生成逻辑同源：第一块为正文（可编辑），其余为自动注入的上下文（只读）。">
                  <QuestionCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            )}
            style={{ marginBottom: 8 }}
          >
            <Collapse
              size="small"
              defaultActiveKey={preview.blocks.map((b) => b.key)}
              items={preview.blocks.map((b) => (b.editable ? {
                key: b.key,
                label: (
                  <Space size={6} wrap>
                    <span>{b.title}</span>
                    <Tag style={{ fontSize: 11, marginInlineEnd: 0 }}>{b.text.length} 字</Tag>
                    <Tag color="blue" style={{ fontSize: 11 }}>正文 · 可编辑</Tag>
                    {b.text && (
                      <Button
                        type="link" size="small" icon={<FileTextOutlined />}
                        style={{ padding: 0, height: 'auto' }}
                        onClick={(e) => { e.stopPropagation(); setPreviewOpen(true); }}
                      >
                        预览全文
                      </Button>
                    )}
                  </Space>
                ),
                children: (
                  <>
                    <Form.Item name="contentOverride" style={{ marginBottom: 4 }}>
                      <TextArea rows={6} placeholder="留空则使用完整原文" />
                    </Form.Item>
                    <Text type="secondary" style={{ fontSize: 12 }}>留空 = 使用完整原文（后端截取前 12000 字）；可直接改写，本次调用以改写后的为准</Text>
                  </>
                ),
              } : {
                key: b.key,
                label: (
                  <Space size={6} wrap>
                    <span>{b.title}</span>
                    <Tag style={{ fontSize: 11, marginInlineEnd: 0 }}>{b.text.length} 字</Tag>
                    {b.note === 'warning' && <Tag color="warning" style={{ fontSize: 11 }}>未拍板</Tag>}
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
        ) : (!hideContent && (
          <Form.Item
            label={(
              <Space size={4}>
                待分析文本
                <Tooltip title="留空 = 使用完整原文（后端截取前 12000 字）。">
                  <QuestionCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
              </Space>
            )}
            name="contentOverride"
          >
            <TextArea rows={6} placeholder="留空则使用完整原文" />
          </Form.Item>
        ))}

        {confirming && (
          <Alert
            type="info"
            showIcon
            icon={<LoadingOutlined spin />}
            style={{ marginBottom: 8 }}
            message={`正在执行… 已用时 ${fmtDur(elapsed)}`}
            description="完成或失败会自动反馈到本弹窗；也可先关闭弹窗，任务会在后台继续。"
          />
        )}

        <Form.Item name="saveAsDefault" valuePropName="checked" style={{ marginBottom: 8 }}>
          <Switch checkedChildren="设为默认" unCheckedChildren="仅本次" />
        </Form.Item>
        {saveAsDefault && (
          <Alert type="info" showIcon style={{ marginBottom: 8 }}
            message="将把所选配置设为文生文（text2text）默认，后续分析默认使用该模型。" />
        )}
      </Form>
      </Modal>

      {/* 全文预览弹窗（= 后端实际消费的正文块） */}
      <Modal
        title={`全文预览（共 ${editableText.length} 字）`}
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={720}
      >
        <div
          style={{
            maxHeight: '60vh', overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            background: '#fafafa', borderRadius: 6, padding: '12px 14px', fontSize: 13, lineHeight: 1.7, color: '#444',
          }}
        >
          {editableText}
        </div>
      </Modal>
    </>
  );
}
