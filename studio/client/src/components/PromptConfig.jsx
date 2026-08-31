import { useEffect, useState } from 'react';
import { Button, Modal, Space, Tag, Typography, Tooltip, Input, message, Skeleton, Alert } from 'antd';
import {
  RobotOutlined, SettingOutlined, EditOutlined, ReloadOutlined, CheckOutlined,
} from '@ant-design/icons';
import { projectApi, apiConfigApi } from '../services/studioApi';
import { openModelSwitcher } from './ModelSwitcher';

const { Text } = Typography;

const STEPS = [
  { key: 'analysis', title: 'AI 分析', desc: '步骤 2：结构 / 角色 / 世界观 / 风格' },
  { key: 'adaptation', title: '改编稿', desc: '步骤 2：基于 AI 分析与原文生成动画剧本，供后续步骤使用' },
];

/**
 * 某步骤的「当前模型 + 系统提示词」配置区：
 * - 顶部胶囊：当前生效的 text2text 模型，点击打开全局模型切换器（openModelSwitcher）
 * - 「提示词」按钮：查看/调整该系统提示词（覆盖默认或恢复默认）
 */
export default function PromptConfig({ projectId, stepKey }) {
  const [effective, setEffective] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [defaults, setDefaults] = useState({});
  const [overrides, setOverrides] = useState({});
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const step = STEPS.find((s) => s.key === stepKey);

  const load = async () => {
    try {
      const [eff, prompts] = await Promise.all([
        apiConfigApi.effective(),
        projectApi.prompts(projectId),
      ]);
      setEffective((eff || []).find((e) => e.api_type === 'text2text') || null);
      setDefaults(prompts.defaults || {});
      setOverrides(prompts.overrides || {});
      const cur = prompts.overrides?.[stepKey] || prompts.defaults?.[stepKey] || '';
      setText(cur);
    } catch (e) {
      message.error('加载模型/提示词失败: ' + (e.message || e));
    }
  };

  useEffect(() => { if (projectId) load(); }, [projectId, stepKey]);

  const openModal = () => { setOpen(true); load(); };

  const isCustom = !!overrides[stepKey];

  const save = async (value) => {
    setSaving(true);
    try {
      const r = await projectApi.updatePrompts(projectId, { [stepKey]: value });
      setOverrides(r.overrides || {});
      setText(value);
      message.success(value.trim() ? '系统提示词已保存（将覆盖默认）' : '已恢复为默认提示词');
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => { await save(text); setOpen(false); };
  const restoreDefault = async () => { const def = defaults[stepKey] || ''; await save(def); };

  return (
    <>
      <Space size={8} wrap>
        {effective ? (
          <Tooltip title={`当前文本模型：${effective.label}${effective.config?.is_default === 1 ? '（默认）' : ''}。点击切换模型`}>
            <div
              onClick={() => openModelSwitcher()}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '4px 10px', borderRadius: 999, cursor: 'pointer',
                background: '#e6f4ff', border: '1px solid #91caff', fontSize: 12, whiteSpace: 'nowrap',
              }}
            >
              <RobotOutlined style={{ color: '#1677ff' }} />
              <span style={{ fontWeight: 600, color: '#1677ff' }}>模型</span>
              <span style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', color: '#555' }}>{effective.label}</span>
            </div>
          </Tooltip>
        ) : (
          <Tag icon={<RobotOutlined />} color="orange" style={{ cursor: 'pointer', margin: 0 }} onClick={() => openModelSwitcher()}>
            文本模型未配置
          </Tag>
        )}

        <Tooltip title={isCustom ? '已自定义系统提示词' : '查看 / 调整本步骤的系统提示词'}>
          <Button size="small" icon={<EditOutlined />} onClick={openModal}>
            系统提示词{isCustom && <Tag color="gold" style={{ marginLeft: 6, fontSize: 10 }}>已自定义</Tag>}
          </Button>
        </Tooltip>
      </Space>

      <Modal
        title={step ? `系统提示词 · ${step.title}` : '系统提示词'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={handleSave}
        okText="保存"
        cancelText="取消"
        confirmLoading={saving}
        width={680}
        footer={(_, { OkBtn, CancelBtn }) => (
          <Space>
            {isCustom && (
              <Button size="small" icon={<ReloadOutlined />} onClick={restoreDefault} loading={saving}>
                恢复默认
              </Button>
            )}
            <CancelBtn />
            <OkBtn />
          </Space>
        )}
      >
        {loading ? (
          <Skeleton active paragraph={{ rows: 4 }} />
        ) : (
          <>
            <Alert
              type={isCustom ? 'warning' : 'info'}
              showIcon
              style={{ marginBottom: 12 }}
              message={isCustom ? '正在使用自定义系统提示词' : '正在使用默认系统提示词'}
              description={step?.desc}
            />
            <Input.TextArea
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="输入本步骤的 AI 系统提示词…"
            />
            {isCustom && (
              <div style={{ marginTop: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  默认提示词（当前未使用）：{defaults[stepKey] || '（无）'}
                </Text>
              </div>
            )}
          </>
        )}
      </Modal>
    </>
  );
}
