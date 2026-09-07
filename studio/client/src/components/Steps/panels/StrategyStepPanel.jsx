import { Card, Space, Typography } from 'antd';
import { useParams } from 'react-router-dom';
import { SnippetsOutlined } from '@ant-design/icons';
import { StepRunButton } from '../StepShell';
import PromptConfig from '../../PromptConfig';
import StrategyPage from '../../../pages/StrategyPage';

const { Text } = Typography;

/**
 * 步骤3 改编战略：生成企划书并逐模块拍板（全部拍板后经 getPipeline 门控标记「完成」）。
 * 复用独立的 StrategyPage（7 模块拍板 UI），上方提供步骤执行按钮 + 系统提示词查看/调整。
 */
export default function StrategyStepPanel() {
  const { id } = useParams();
  return (
    <Card>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <PromptConfig projectId={id} stepKey="strategy" />
        <Text type="secondary"><SnippetsOutlined /> 生成企划书后逐模块拍板（采纳/修改/拒绝），全部拍板步骤才标记完成</Text>
        {/* force: 已有企划书时用户点「开始生成」即明确要求重生成（后端迭代契约保留已拍板决策），否则后端会静默跳过 */}
        <StepRunButton stepKey="strategy" ctaLabel="生成改编战略" extraParams={{ force: true }} showParams="text" title="生成改编战略确认" okText="开始生成" />
      </Space>
      <StrategyPage />
    </Card>
  );
}
