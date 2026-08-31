import { useState } from 'react';
import { Card, Typography, Space, Button, Modal, Tag } from 'antd';
import { ToolOutlined } from '@ant-design/icons';
import WorkflowWizard from '../components/WorkflowWizard';

export default function WorkflowWizardPage() {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);

  return (
    <div>
      <Card
        title={<Space>
          <ToolOutlined style={{ color: '#722ed1' }} />
          <Typography.Text strong>工作流配置向导</Typography.Text>
        </Space>}
        extra={<Button type="primary" icon={<ToolOutlined />} onClick={() => setOpen(true)}>打开向导</Button>}
      >
        <Typography.Paragraph>
          选择工作流并配置参数，生成可直接用于 API 配置的 <Tag>extra_config</Tag>。
          流程：选能力类型 → 选工作流模板 → 填参数（模型/步数/CFG/分辨率等）→ 生成配置。
        </Typography.Paragraph>
        <Typography.Paragraph type="secondary">
          生成的配置可粘贴到「API 配置」→ 编辑 ComfyUI 配置 →「额外配置 (JSON)」。
          也可以在 API 配置页直接打开向导一键应用。
        </Typography.Paragraph>
        {result && (
          <Card size="small" title="最近生成的配置" style={{ marginTop: 16 }}>
            <pre style={{ background: '#f5f5f5', padding: 12, borderRadius: 8, fontSize: 12, overflow: 'auto', maxHeight: 300 }}>
              {JSON.stringify(result, null, 2)}
            </pre>
          </Card>
        )}
      </Card>

      <WorkflowWizard
        open={open}
        onClose={() => setOpen(false)}
        mode="config"
        onApply={(extraConfig) => {
          setResult(extraConfig);
          Modal.success({ title: '配置已生成', content: '可在下方查看并复制到 API 配置' });
        }}
      />
    </div>
  );
}
