import { useState } from 'react';
import { Outlet, useNavigate, useLocation, useParams } from 'react-router-dom';
import { Layout, Menu, Button, Select, Badge, theme } from 'antd';
import {
  DashboardOutlined,
  ProjectOutlined,
  PictureOutlined,
  ApiOutlined,
  VideoCameraOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import useProjectStore from '../../stores/projectStore';
import useWebSocket from '../../hooks/useWebSocket';
import usePipelineStore from '../../stores/pipelineStore';

const { Header, Sider, Content } = Layout;

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { id: projectId } = useParams();
  const { projects, fetchProjects } = useProjectStore();
  const { updateStepProgress } = usePipelineStore();
  const { token } = theme.useToken();

  // WebSocket 进度监听
  useWebSocket('/ws-progress', (data) => {
    if (data.type === 'progress' && data.step) {
      updateStepProgress(data.step, {
        progress: data.progress,
        message: data.message,
      });
    }
  });

  // 项目切换
  const handleProjectChange = (value) => {
    if (value === 'new') {
      navigate('/');
    } else {
      navigate(`/project/${value}`);
    }
  };

  // 菜单项
  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: '项目列表' },
    ...(projectId
      ? [
          {
            key: `/project/${projectId}`,
            icon: <ProjectOutlined />,
            label: '流水线',
          },
          {
            key: `/project/${projectId}/assets`,
            icon: <PictureOutlined />,
            label: '资产管理',
          },
          {
            key: `/project/${projectId}/editor`,
            icon: <VideoCameraOutlined />,
            label: '视频编辑',
          },
        ]
      : []),
    { key: '/settings/api', icon: <ApiOutlined />, label: 'API 配置' },
  ];

  const selectedKey = menuItems
    .filter((m) => location.pathname.startsWith(m.key))
    .sort((a, b) => b.key.length - a.key.length)[0]?.key || '/';

  const currentProject = projectId
    ? projects.find((p) => p.id === projectId)
    : null;

  return (
    <Layout style={{ height: '100vh' }}>
      {/* 侧边栏 */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={220}
        style={{
          background: token.colorBgContainer,
          borderRight: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <div
          style={{
            height: 48,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            fontWeight: 600,
            fontSize: collapsed ? 14 : 16,
            color: token.colorPrimary,
          }}
        >
          {collapsed ? '🎬' : '🎬 小说→动画'}
        </div>

        {!collapsed && projectId && (
          <div style={{ padding: '8px 12px' }}>
            <Select
              value={projectId}
              onChange={handleProjectChange}
              style={{ width: '100%' }}
              options={[
                ...projects.map((p) => ({ label: p.title, value: p.id })),
                { label: '← 返回列表', value: 'new' },
              ]}
            />
          </div>
        )}

        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderInlineEnd: 'none' }}
        />
      </Sider>

      {/* 主区域 */}
      <Layout>
        <Header
          style={{
            background: token.colorBgContainer,
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            height: 48,
            lineHeight: '48px',
          }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {currentProject && (
              <Badge
                status={
                  currentProject.current_step >= 7
                    ? 'success'
                    : 'processing'
                }
                text={`步骤 ${currentProject.current_step || 1}/7`}
              />
            )}
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => navigate('/')}
              size="small"
            >
              新建项目
            </Button>
          </div>
        </Header>

        <Content
          style={{
            overflow: 'auto',
            background: token.colorBgLayout,
            padding: 0,
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
