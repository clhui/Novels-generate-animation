import { useState } from 'react';
import { Card, Space, Typography, message, Button } from 'antd';
import { PictureOutlined, ThunderboltFilled } from '@ant-design/icons';
import AssetCenter from '../../../pages/AssetCenter';
import { useProjectStore } from '../../../stores/projectStore';
import { useParams } from 'react-router-dom';
import { pipelineApi } from '../../../services/studioApi';
import { StepRunButton } from '../StepShell';

const { Text } = Typography;

/**
 * 步骤5/6 角色/场景资产：嵌入资产库（锁定 tab），支持逐条生成（AssetCenter 内按钮）或一键批量。
 * 批量角色会同时生成立绘 + 语音样例（音频并入角色步骤）。
 */
export default function AssetsStepPanel({ type }) {
  const { currentProject } = useProjectStore();
  const { id } = useParams();
  const isCharacter = type === 'character';
  const stepKey = isCharacter ? 'characters' : 'scenes';
  const [batchLoading, setBatchLoading] = useState(false);

  const onBatch = async () => {
    setBatchLoading(true);
    try {
      await pipelineApi.runStep(id, stepKey, { params: { batch: true } });
      message.info(isCharacter ? '已开始批量生成立绘/声样' : '已开始批量生成场景图');
    } catch (e) {
      message.error(e.message || '批量生成失败');
      setBatchLoading(false);
    }
  };

  return (
    <div>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }} wrap>
        <Text type="secondary">
          {isCharacter
            ? '检查 AI 提取的角色设定，可逐个生成立绘，或一键批量（立绘 + 语音样例）。完成后进入下一步。'
            : '检查场景设定，可逐个或一键批量生成场景首帧图。完成后进入下一步。'}
        </Text>
        <Space>
          <Button icon={<ThunderboltFilled />} loading={batchLoading} onClick={onBatch}>
            {isCharacter ? '批量生成立绘+声样' : '批量生成场景图'}
          </Button>
          <StepRunButton stepKey={stepKey} ctaLabel={isCharacter ? '完成角色设计' : '完成场景设计'} />
        </Space>
      </Space>
      <AssetCenter initialType={type} embedded />
    </div>
  );
}
