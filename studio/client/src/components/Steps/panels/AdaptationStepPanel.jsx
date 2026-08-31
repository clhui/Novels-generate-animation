import { Card, Empty, Space, Typography, message, Alert, Tag } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useProjectStore } from '../../../stores/projectStore';
import { projectApi } from '../../../services/studioApi';
import { StepRunButton } from '../StepShell';
import PromptConfig from '../../PromptConfig';

const { Paragraph } = Typography;

/**
 * 步骤4 改编稿：基于已拍板改编战略生成影视化改编稿，作为后续剧集/分镜的全文基线。
 */
export default function AdaptationStepPanel() {
  const { currentProject, patchProject } = useProjectStore();
  const { id } = useParams();
  const adapted = currentProject?.adapted_script || '';

  // 改编前后字数对比，帮助察觉细节丢失
  const originalLen = Math.min((currentProject?.content || '').length, 12000); // 后端喂给模型的原文上限
  const adaptedLen = adapted.length;
  const ratio = originalLen ? adaptedLen / originalLen : 1;

  const lossTag = ratio >= 1
    ? { color: 'success', text: '内容完整（未压缩）' }
    : ratio >= 0.8
      ? { color: 'blue', text: '保留良好' }
      : { color: 'warning', text: '内容保留偏低，注意细节丢失' };
  const lossHint = ratio < 1
    ? `改编后比改编依据少了约 ${((1 - ratio) * 100).toFixed(0)}% 字数`
    : `改编后比改编依据多出约 ${((ratio - 1) * 100).toFixed(0)}% 字数（剧本化展开属正常）`;

  const genAdaptation = async () => {
    try {
      const p = await projectApi.adaptation(id);
      patchProject(p);
      message.success('改编稿已生成，后续步骤将基于改编稿');
    } catch (e) {
      message.error(e.message || '生成失败');
    }
  };

  return (
    <Card>
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <PromptConfig projectId={id} stepKey="adaptation" />
        <StepRunButton stepKey="adaptation" ctaLabel={adapted ? '重新生成改编稿' : '生成改编稿'} />
      </Space>
      {adapted ? (
        <Card
          size="small"
          title={<Space><FileTextOutlined /> 改编稿</Space>}
          style={{ background: '#fafafa' }}
        >
          <Alert
            type={ratio >= 1 ? 'success' : ratio >= 0.8 ? 'info' : 'warning'}
            showIcon
            style={{ marginBottom: 12 }}
            message={
              <Space wrap>
                <span>改编依据 {originalLen.toLocaleString()} 字</span>
                <span>→</span>
                <strong>改编后 {adaptedLen.toLocaleString()} 字</strong>
                <Tag color={lossTag.color}>{lossTag.text}</Tag>
              </Space>
            }
            description={lossHint}
          />
          <Paragraph className="prompt-text" style={{ maxHeight: 460, overflow: 'auto', marginBottom: 0 }}>
            {adapted}
          </Paragraph>
        </Card>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未生成改编稿">
          <FileTextOutlined />
          <div style={{ marginTop: 8 }}>完成「改编战略」拍板后，点击「生成改编稿」</div>
        </Empty>
      )}
    </Card>
  );
}
