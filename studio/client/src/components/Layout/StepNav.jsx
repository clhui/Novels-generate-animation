import { Menu } from 'antd';
import { Link, useLocation } from 'react-router-dom';
import {
  CheckCircleFilled, LoadingOutlined,
} from '@ant-design/icons';
import { STEPS } from '../Steps/stepConfig';
import { useProjectStore } from '../../stores/projectStore';

/**
 * 侧边栏 8 步导航：编号 + 状态（✓ 已完成 / 高亮当前路由 / 灰 待办）。
 * 自由跳转——全部可点击。
 */
export default function StepNav({ projectId }) {
  const location = useLocation();
  const stepStatus = useProjectStore((s) => s.stepStatus);
  const running = useProjectStore((s) => s.running);

  const items = STEPS.map((s, i) => {
    const st = stepStatus.find((x) => x.key === s.key);
    const done = st?.status === 'done';
    const isRunning = running?.stepKey === s.key && !running.error;
    return {
      key: `/project/${projectId}/step/${s.key}`,
      icon: isRunning
        ? <LoadingOutlined style={{ color: '#722ed1' }} />
        : done
          ? <CheckCircleFilled style={{ color: '#52c41a' }} />
          : <span style={{ display: 'inline-block', width: 14, textAlign: 'center', fontSize: 12, color: 'rgba(255,255,255,.45)' }}>{i + 1}</span>,
      label: <Link to={`/project/${projectId}/step/${s.key}`}>{s.title}</Link>,
    };
  });

  return (
    <Menu
      theme="dark"
      mode="inline"
      style={{ border: 'none', background: 'transparent' }}
      items={items}
      selectedKeys={[]}
      defaultOpenKeys={[]}
      forceSubMenuRender={false}
    />
  );
}
