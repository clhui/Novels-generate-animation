import { useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { Spin, message } from 'antd';
import { useProjectStore, keyForStep } from '../stores/projectStore';

/**
 * /project/:id 落地页：取项目 current_step，重定向到对应步骤。
 * 兜底：取不到项目时跳 import（不循环：import 是合法步骤路由）。
 */
export default function ProjectRedirect() {
  const { id } = useParams();
  const { currentProject, loadProject } = useProjectStore();

  useEffect(() => { loadProject(id); }, [id, loadProject]);

  if (currentProject?.id === id) {
    return <Navigate replace to={`/project/${id}/step/${keyForStep(currentProject.current_step)}`} />;
  }
  if (currentProject === null) {
    // loadProject 已失败（catch 里 set null）
    message.error('项目不存在');
    return <Navigate replace to="/" />;
  }
  return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;
}
