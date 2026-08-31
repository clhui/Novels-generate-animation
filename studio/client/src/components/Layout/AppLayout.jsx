import { useEffect } from 'react';
import { Layout, Menu, Tag, Space, Typography, Progress, Breadcrumb } from 'antd';
import {
  VideoCameraOutlined, SettingOutlined, AppstoreOutlined,
  ApartmentOutlined, HomeOutlined, SnippetsOutlined,
} from '@ant-design/icons';
import { Link, useLocation, useNavigate, useParams, Outlet } from 'react-router-dom';
import useWebSocket from '../../hooks/useWebSocket';
import { useProjectStore, bridgeWsToStore } from '../../stores/projectStore';
import { getStep } from '../Steps/stepConfig';
import ProjectSwitcher from './ProjectSwitcher';
import StepNav from './StepNav';
import ModelSwitcher from '../ModelSwitcher';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;

const TITLE = '🎬 导演工作台';

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { id, stepKey } = useParams();
  const { connected } = useWebSocket();

  // WS → store 桥接（只挂一次）
  useEffect(() => { bridgeWsToStore(); }, []);

  const { currentProject, running } = useProjectStore();
  const step = stepKey ? getStep(stepKey) : null;

  // 面包屑
  const crumbs = [
    { title: <Link to="/"><HomeOutlined /> 项目列表</Link> },
    ...(id ? [{ title: currentProject?.id === id ? currentProject.title : '项目' }] : []),
    ...(step ? [{ title: `${step.title}` }] : []),
    ...(location.pathname.endsWith('/assets') ? [{ title: '资产库' }] : []),
    ...(location.pathname.endsWith('/canvas') ? [{ title: '导演画板' }] : []),
    ...(location.pathname.endsWith('/strategy') ? [{ title: '改编战略' }] : []),
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="dark" width={210}>
        <div style={{ height: 48, display: 'flex', alignItems: 'center', padding: '0 16px', color: '#fff', fontWeight: 700, fontSize: 15 }}>
          {TITLE}
        </div>

        {id && <ProjectSwitcher projectId={id} />}

        {id && (
          <div style={{ padding: '0 16px 4px' }}>
            <Text style={{ color: 'rgba(255,255,255,.45)', fontSize: 12, letterSpacing: 1 }}>制作流程</Text>
          </div>
        )}
        {id && <StepNav projectId={id} />}

        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[]}
          items={[
            ...(id ? [{ type: 'divider' }] : [{ key: '/', icon: <HomeOutlined />, label: <Link to="/">项目列表</Link> }]),
            ...(id ? [
              {
                key: 'tools', label: '工具', type: 'group', children: [
                  { key: `/project/${id}/strategy`, icon: <SnippetsOutlined />, label: <Link to={`/project/${id}/strategy`}>改编战略</Link> },
                  { key: `/project/${id}/assets`, icon: <AppstoreOutlined />, label: <Link to={`/project/${id}/assets`}>资产库</Link> },
                  { key: `/project/${id}/canvas`, icon: <ApartmentOutlined />, label: <Link to={`/project/${id}/canvas`}>导演画板</Link> },
                ],
              },
            ] : []),
            { type: 'divider' },
            {
              key: 'settings', label: '系统设置', type: 'group', children: [
                { key: '/settings/api', icon: <SettingOutlined />, label: <Link to="/settings/api">API 配置</Link> },
                { key: '/settings/workflows', icon: <ApartmentOutlined />, label: <Link to="/settings/workflows">工作流管理</Link> },
                { key: '/settings/workflow-wizard', icon: <VideoCameraOutlined />, label: <Link to="/settings/workflow-wizard">配置向导</Link> },
              ],
            },
          ]}
          onClick={({ key }) => { if (key.startsWith('/') && !key.includes('/project/')) navigate(key); }}
        />
      </Sider>
      <Layout>
        <Header style={{
          background: '#fff', padding: '0 24px', display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', boxShadow: '0 1px 4px rgba(0,0,0,.06)', height: 56, gap: 16,
        }}>
          <Breadcrumb items={crumbs} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, overflow: 'hidden' }}>
            <div style={{ minWidth: 0, maxWidth: '60vw', overflow: 'hidden' }}>
              <ModelSwitcher />
            </div>
            {running && !running.error && (
              <Space size={8}>
                <Tag color="processing">
                  {getStep(running.stepKey)?.title || running.stepKey} {running.progress ?? 0}%
                </Tag>
                <Progress
                  percent={running.progress || 0}
                  showInfo={false}
                  size="small"
                  style={{ width: 120, margin: 0 }}
                />
              </Space>
            )}
            <Tag color={connected ? 'green' : 'red'}>{connected ? '实时连接' : '连接断开'}</Tag>
          </div>
        </Header>
        <Content style={{ padding: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
