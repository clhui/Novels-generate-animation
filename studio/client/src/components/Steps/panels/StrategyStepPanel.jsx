import { Card, Space, Typography } from 'antd';
import { SnippetsOutlined } from '@ant-design/icons';
import { StepRunButton } from '../StepShell';
import StrategyPage from '../../../pages/StrategyPage';

const { Text } = Typography;

/**
 * 步骤3 改编战略：生成企划书并逐模块拍板（全部拍板后经 getPipeline 门控标记「完成」）。
 * 复用独立的 StrategyPage（7 模块拍板 UI），上方提供步骤执行按钮。
 */
export default function StrategyStepPanel() {
  return (
    <Card>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }}>
        <Text type="secondary"><SnippetsOutlined /> 生成企划书后逐模块拍板（采纳/修改/拒绝），全部拍板步骤才标记完成</Text>
        <StepRunButton stepKey="strategy" ctaLabel="生成改编战略" />
      </Space>
      <StrategyPage />
    </Card>
  );
}
