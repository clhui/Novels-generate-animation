import { Button, Space } from 'antd';
import { ApartmentOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '../../../stores/projectStore';
import EpisodesPage from '../../../pages/EpisodesPage';

/**
 * 步骤6 分镜脚本：嵌入 EpisodesPage（storyboard 模式：突出生成分镜 + 机位 Alert）。
 * 机位管理条由 EpisodesPage 自持（modal/bind 逻辑都在那），此处只加入口提示。
 */
export default function StoryboardStepPanel() {
  const { currentProject } = useProjectStore();
  const navigate = useNavigate();
  return (
    <div>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'flex-end' }}>
        <Button
          icon={<ApartmentOutlined />}
          onClick={() => navigate(`/project/${currentProject?.id}/canvas`)}
        >
          在导演画板查看关系图
        </Button>
      </Space>
      <EpisodesPage mode="storyboard" embedded />
    </div>
  );
}
