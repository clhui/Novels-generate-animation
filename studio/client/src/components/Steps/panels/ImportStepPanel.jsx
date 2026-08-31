import { useEffect, useState } from 'react';
import {
  Card, Button, Space, Typography, message, Upload, Input, Alert,
} from 'antd';
import {
  UploadOutlined, FileTextOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { projectApi } from '../../../services/studioApi';
import { useProjectStore } from '../../../stores/projectStore';
import { StepRunButton } from '../StepShell';

const { Paragraph, Text } = Typography;

/**
 * 步骤1 导入小说：
 * - 无内容：粘贴/上传原文
 * - 有内容：原文预览 + 确认导入 CTA（改编稿改到步骤 2 生成）
 */
export default function ImportStepPanel() {
  const { currentProject, patchProject } = useProjectStore();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const hasContent = !!(currentProject?.content);

  useEffect(() => { setText(''); }, [currentProject?.id]);

  const saveContent = async () => {
    if (!text.trim()) { message.warning('请先粘贴小说原文'); return; }
    setSaving(true);
    try {
      const p = await projectApi.update(currentProject.id, { content: text.trim() });
      patchProject(p);
      message.success('小说原文已保存');
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const onUpload = async (file) => {
    setUploading(true);
    try {
      // 上传的是新项目；如果当前项目已有内容则提示
      const fd = new FormData();
      fd.append('file', file);
      const p = await projectApi.upload(file);
      message.success(`已导入新项目：${p.title}`);
      // 上传会创建新项目，提示用户切换
      window.location.href = `/project/${p.id}/step/import`;
    } catch (e) {
      message.error(e.message || '上传失败');
    } finally {
      setUploading(false);
    }
    return false;
  };

  if (!currentProject) return null;

  return (
    <Card>
      {!hasContent ? (
        <div style={{ maxWidth: 720 }}>
          <Alert
            type="info"
            showIcon
            message="把小说带进工作台"
            description="粘贴小说原文保存到项目，或直接上传 TXT 文件创建新项目。"
            style={{ marginBottom: 16 }}
          />
          <Input.TextArea
            rows={14}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="粘贴小说原文…"
            showCount
          />
          <Space style={{ marginTop: 16 }}>
            <Button type="primary" icon={<CheckCircleOutlined />} loading={saving} onClick={saveContent}>
              保存原文
            </Button>
            <Upload beforeUpload={onUpload} showUploadList={false} accept=".txt,.md">
              <Button icon={<UploadOutlined />} loading={uploading}>改为上传 TXT 文件（将创建新项目）</Button>
            </Upload>
          </Space>
        </div>
      ) : (
        <>
          <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
            <Text type="secondary"><FileTextOutlined /> 共 {currentProject.content.length} 字</Text>
            <StepRunButton stepKey="import" ctaLabel="确认导入，完成本步" />
          </Space>
          <Paragraph className="prompt-text" style={{ maxHeight: 420, overflow: 'auto', marginBottom: 0 }}>
            {currentProject.content}
          </Paragraph>
        </>
      )}
    </Card>
  );
}
