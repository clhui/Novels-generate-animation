import { useEffect } from 'react';
import { Dropdown, Space, Typography, Tag } from 'antd';
import { SwapOutlined, BookOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useProjectStore, keyForStep } from '../../stores/projectStore';

const { Text } = Typography;

/**
 * 项目切换器：显示当前项目名 + 下拉切换到其他项目（跳到该项目当前步骤）。
 */
export default function ProjectSwitcher({ projectId }) {
  const navigate = useNavigate();
  const { projectList, currentProject, loadProjectList, loadProject } = useProjectStore();

  useEffect(() => { loadProjectList(); }, [loadProjectList]);

  const items = (projectList || [])
    .filter((p) => p.id !== projectId)
    .slice(0, 15)
    .map((p) => ({
      key: p.id,
      label: (
        <Space>
          <BookOutlined />
          <span>{p.title}</span>
          <Tag style={{ margin: 0 }}>第 {p.current_step}/8 步</Tag>
        </Space>
      ),
    }));

  if (!projectId) {
    return (
      <div style={{ padding: '8px 16px' }}>
        <Text type="secondary" style={{ fontSize: 12, color: 'rgba(255,255,255,.45)' }}>未选择项目</Text>
      </div>
    );
  }

  return (
    <Dropdown
      menu={{
        items: items.length ? items : [{ key: 'empty', label: '（没有其他项目）', disabled: true }],
        onClick: async ({ key }) => {
          await loadProject(key);
          navigate(`/project/${key}/step/${keyForStep(useProjectStore.getState().currentProject?.current_step || 1)}`);
        },
      }}
      trigger={['click']}
    >
      <div style={{
        margin: '8px 12px 4px', padding: '8px 12px', background: 'rgba(255,255,255,.08)',
        borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <Space size={6}>
          <BookOutlined style={{ color: '#b37feb' }} />
          <Text strong ellipsis style={{ color: '#fff', maxWidth: 96 }}>{currentProject?.title || projectId}</Text>
        </Space>
        <SwapOutlined style={{ color: 'rgba(255,255,255,.45)', fontSize: 12 }} />
      </div>
    </Dropdown>
  );
}
