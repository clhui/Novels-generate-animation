import { useState } from 'react';
import { Card, Space, Typography, message, Button } from 'antd';
import { PictureOutlined, ThunderboltFilled, RobotOutlined } from '@ant-design/icons';
import AssetCenter from '../../../pages/AssetCenter';
import { useParams } from 'react-router-dom';
import { pipelineApi, apiConfigApi, assetApi } from '../../../services/studioApi';
import { StepRunButton } from '../StepShell';
import AnalysisParamsModal from '../../AnalysisParamsModal';
import PromptConfig from '../../PromptConfig';

const { Text } = Typography;

/**
 * 步骤5/6 角色/场景资产：嵌入资产库（锁定 tab），支持逐条生成（AssetCenter 内按钮）或一键批量。
 * 批量角色会同时生成立绘 + 语言音色（音频并入角色步骤）。
 */
export default function AssetsStepPanel({ type }) {
  const { id } = useParams();
  const isCharacter = type === 'character';
  const stepKey = isCharacter ? 'characters' : 'scenes';
  const [batchLoading, setBatchLoading] = useState(false);
  const [matchLoading, setMatchLoading] = useState(false); // AI 批量匹配音色
  const [textModalOpen, setTextModalOpen] = useState(false);
  const [apiConfigs, setApiConfigs] = useState([]);
  const [apiEffective, setApiEffective] = useState([]);

  // 批量生成前先弹文生文确认窗（确认模型/温度），确认后携带 batch + text2text 参数执行
  const openBatchModal = async () => {
    try {
      const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
      setApiConfigs(list || []);
      setApiEffective(eff || []);
    } catch (e) {
      message.warning(e.message || '读取配置失败');
    }
    setTextModalOpen(true);
  };

  const onBatch = async (params, saveAsDefault) => {
    setBatchLoading(true);
    try {
      await pipelineApi.runStep(id, stepKey, {
        params: {
          batch: true,
          configId: params?.configId,
          temperature: params?.temperature,
          imageConfigId: params?.imageConfigId,
        },
        saveAsDefault,
      });
      message.info(isCharacter ? '已开始批量生成立绘' : '已开始批量生成场景图');
    } catch (e) {
      message.error(e.message || '批量生成失败');
      return false; // 确认弹窗约定：false = 失败，保持打开
    } finally {
      setBatchLoading(false); // 任务在后台异步执行，按钮不再吃加载态
    }
    return undefined;
  };

  // AI 批量匹配音色：为所有角色从参考音色库绑定合适的现成音色（不生成语音文件）
  const onMatchAll = async () => {
    if (!isCharacter) return;
    setMatchLoading(true);
    try {
      const res = await assetApi.matchProjectVoices(id);
      message.success(`已为 ${res.done || 0} 个角色匹配音色`);
    } catch (e) {
      message.error(e.message || '批量匹配音色失败');
    } finally {
      setMatchLoading(false);
    }
  };

  // 出图模型候选（批量生成的实际执行者）
  const imageCandidates = apiConfigs.filter((c) => c.api_type === 'text2image' && c.enabled === 1);
  const imageDefaultId = apiEffective.find((e) => e.api_type === 'text2image')?.config?.id || imageCandidates[0]?.id;
  const extraSelects = [
    {
      name: 'imageConfigId',
      label: isCharacter ? '立绘模型（实际出图用）' : '场景图模型（实际出图用）',
      help: '立绘/场景图的实际生成就用此处选择的文生图配置（失败即报错，不自动换模型）；不动它则用当前默认。',
      candidates: imageCandidates,
      defaultId: imageDefaultId,
    },
  ];

  return (
    <div>
      <Space style={{ marginBottom: 12, width: '100%', justifyContent: 'space-between' }} wrap>
        <Text type="secondary">
          {isCharacter
            ? '检查 AI 提取的角色设定，可逐个生成立绘，或一键批量生成立绘；音色由「AI 匹配音色」从参考库绑定现成音频。完成后进入下一步。'
            : '检查场景设定，可逐个或一键批量生成场景首帧图。完成后进入下一步。'}
        </Text>
        <Space>
          <PromptConfig projectId={id} hideModel stepKey="asset_optimize" />
          <Button icon={<ThunderboltFilled />} loading={batchLoading} onClick={openBatchModal}>
            {isCharacter ? '批量生成立绘' : '批量生成场景图'}
          </Button>
          {isCharacter && (
            <Button icon={<RobotOutlined />} loading={matchLoading} onClick={onMatchAll}>AI 批量匹配音色</Button>
          )}
          <StepRunButton stepKey={stepKey} ctaLabel={isCharacter ? '完成角色设计' : '完成场景设计'} />
        </Space>
      </Space>
      <AssetCenter initialType={type} embedded />

      {/* 批量生成文生文确认弹窗（确认模型/温度后执行）；执行期间保持打开，失败留在弹窗。
          projectId+promptKey 拉取分块预览：系统提示词（asset_optimize）+ 将处理资产现有设定 + 风格/世界观 + 改编稿片段说明 */}
      <AnalysisParamsModal
        open={textModalOpen}
        onClose={() => setTextModalOpen(false)}
        onConfirm={(params, saveAsDefault) => onBatch(params, saveAsDefault)}
        configs={apiConfigs}
        effective={apiEffective}
        hideContent
        title="批量生成资产确认"
        okText="开始批量生成"
        projectId={id}
        promptKey="asset_optimize"
        assetType={isCharacter ? 'character' : 'scene'}
        modelLabel="提示词优化模型（生成前润色设定用）"
        modelHelp="此处的文生文模型只在批量生成前，对「还没优化过提示词」的资产做一次设定润色；若全部资产都优化过，本次不会调用该模型。实际出图/出声用下方对应的模型选择。"
        extraSelects={extraSelects}
      />
    </div>
  );
}
