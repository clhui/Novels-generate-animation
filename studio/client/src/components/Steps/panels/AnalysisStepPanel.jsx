import { Card, Empty, Space, Typography, Button, message } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useProjectStore } from '../../../stores/projectStore';
import { downloadText, safeFileName } from '../../../services/exportFile';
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
  // 后端 analyzeNovel 实际分析的文本：改编稿优先（workingTextOf），预览须与之一致
  const workingText = (currentProject?.adapted_script || '').trim() || currentProject?.content || '';

  // 导出分析结果为 JSON（结构化数据，方便留档/再加工）
  const exportAnalysis = () => {
    downloadText(
      `AI分析_${safeFileName(currentProject?.title)}.json`,
      JSON.stringify(ad, null, 2),
      'application/json;charset=utf-8'
    );
    message.success('分析结果已导出');
  };

  return (
    <Card>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <PromptConfig projectId={id} stepKey="analysis" />
        <Text type="secondary">
          分析完成后，下一步请到「改编战略」生成企划书并拍板
        </Text>
        <Space>
          {hasResult && (
            <Button size="small" icon={<DownloadOutlined />} onClick={exportAnalysis}>导出 JSON</Button>
          )}
          <StepRunButton
            stepKey="analysis"
            showParams="analysis"
            contentPreview={workingText}
            ctaLabel={hasResult ? '重新分析' : '开始 AI 分析'}
          />
        </Space>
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
              contentPreview={workingText}
              ctaLabel="开始分析"
            />
          ) : null}
        </Empty>
      )}
    </Card>
  );
}
