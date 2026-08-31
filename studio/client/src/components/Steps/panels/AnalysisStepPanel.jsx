import { Card, Empty, Space, Typography } from 'antd';
import { useParams } from 'react-router-dom';
import { useProjectStore } from '../../../stores/projectStore';
import { StepRunButton } from '../StepShell';
import AnalysisResult from '../../AnalysisResult';
import PromptConfig from '../../PromptConfig';

const { Text } = Typography;

/**
 * 步骤2 AI 分析：无结果时引导开始，有结果时展示分析 tabs。
 * 仅负责分析结构/角色/世界观/风格；改编战略在步骤3、改编稿在步骤4，各自独立承载。
 */
export default function AnalysisStepPanel() {
  const { currentProject } = useProjectStore();
  const { id } = useParams();
  const ad = currentProject?.analysis_data || {};
  const hasResult = !!(ad.characters?.length || ad.artStyle || ad.summary);

  return (
    <Card>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <PromptConfig projectId={id} stepKey="analysis" />
        <Text type="secondary">
          分析完成后，下一步请到「改编战略」生成企划书并拍板
        </Text>
        <StepRunButton
          stepKey="analysis"
          showParams="analysis"
          contentPreview={currentProject?.content || ''}
          ctaLabel={hasResult ? '重新分析' : '开始 AI 分析'}
        />
      </Space>
      {hasResult ? (
        <AnalysisResult analysis={ad} />
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={currentProject?.content ? '尚未进行 AI 分析，点击下方按钮开始' : '请先在「导入小说」步骤保存小说原文'}
        >
          {currentProject?.content ? (
            <StepRunButton
              stepKey="analysis"
              showParams="analysis"
              contentPreview={currentProject?.content || ''}
              ctaLabel="开始分析"
            />
          ) : null}
        </Empty>
      )}
    </Card>
  );
}
