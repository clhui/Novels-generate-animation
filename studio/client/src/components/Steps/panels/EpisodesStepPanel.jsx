import { Card, Empty } from 'antd';
import { useProjectStore } from '../../../stores/projectStore';
import { StepRunButton } from '../StepShell';
import EpisodesPage from '../../../pages/EpisodesPage';

/**
 * 步骤5 剧集拆分：嵌入 EpisodesPage（episodes 模式：突出拆分、隐藏生成分镜按钮）。
 * 步骤的主 CTA 在 EpisodesPage 头部（拆分剧集按钮），这里不放重复按钮，
 * 仅在无剧集时给出引导。
 */
export default function EpisodesStepPanel() {
  const { currentProject } = useProjectStore();
  return (
    <div>
      <EpisodesPage mode="episodes" embedded />
      {!currentProject?.analysis_data?.summary && (
        <Card style={{ marginTop: 12 }}>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="提示：未做过 AI 分析时拆分会按字数简单切分，建议先完成「AI 分析」步骤" />
        </Card>
      )}
    </div>
  );
}
