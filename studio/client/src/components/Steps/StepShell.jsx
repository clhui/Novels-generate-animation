import { Space, Typography, Tag, Button, Progress, message } from 'antd';
import {
  LeftOutlined, RightOutlined, CheckCircleOutlined, PlayCircleOutlined, LoadingOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { pipelineApi, apiConfigApi } from '../../services/studioApi';
import { useProjectStore } from '../../stores/projectStore';
import { STEPS } from './stepConfig';
import GenerationParamsModal from '../GenerationParamsModal';
import AnalysisParamsModal from '../AnalysisParamsModal';

const { Title, Text } = Typography;

/**
 * 步骤页壳：编号+标题+描述、执行状态、上一步/下一步。
 * 自由跳转（全部可点），步骤完成后停留在当前步（CTA 变「重新执行」）。
 * 实际执行动作由各面板自己触发（面板有自己的 loading 逻辑），
 * StepShell 只负责导航和状态展示，并提供统一的 runStep。
 */
export default function StepShell({ stepKey, children }) {
  const navigate = useNavigate();
  const idx = STEPS.findIndex((s) => s.key === stepKey);
  const step = STEPS[idx];
  const { currentProject, stepStatus, running } = useProjectStore();

  const projectId = currentProject?.id;
  const status = stepStatus.find((s) => s.key === stepKey);
  const isDone = status?.status === 'done';
  const runInfo = running?.stepKey === stepKey ? running : null;

  const prev = idx > 0 ? STEPS[idx - 1] : null;
  const next = idx < STEPS.length - 1 ? STEPS[idx + 1] : null;

  const goStep = (s) => s && navigate(`/project/${projectId}/step/${s.key}`);

  const onRun = async () => {
    if (!projectId) return;
    try {
      const res = await pipelineApi.runStep(projectId, stepKey);
      message.info(res.message || '步骤已开始');
    } catch (e) {
      message.error(e.message || '启动步骤失败');
    }
  };

  if (!step) return null;

  return (
    <div>
      {/* 步骤头 */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <Space align="start" size={12}>
          <div style={{
            width: 40, height: 40, borderRadius: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: isDone ? '#f6ffed' : '#f9f0ff', color: isDone ? '#52c41a' : '#722ed1', fontSize: 20, flexShrink: 0,
          }}>
            {isDone ? <CheckCircleOutlined /> : step.icon}
          </div>
          <div>
            <Space size={8} align="center">
              <Text type="secondary" style={{ fontSize: 13 }}>第 {idx + 1}/{STEPS.length} 步</Text>
              <Title level={4} style={{ margin: 0 }}>{step.title}</Title>
              {isDone && <Tag color="success">已完成</Tag>}
              {runInfo && !runInfo.error && <Tag color="processing" icon={<LoadingOutlined />}>执行中</Tag>}
              {runInfo?.error && <Tag color="error">失败</Tag>}
            </Space>
            <Text type="secondary">{step.desc}</Text>
          </div>
        </Space>
        <Space>
          <Button icon={<LeftOutlined />} disabled={!prev} onClick={() => goStep(prev)}>上一步</Button>
          {next && <Button type="primary" ghost icon={<RightOutlined />} onClick={() => goStep(next)}>下一步</Button>}
          {!next && isDone && <Tag color="success" style={{ fontSize: 14, padding: '4px 12px' }}>🎉 全部完成</Tag>}
        </Space>
      </div>

      {/* 运行中进度条（全局可见，跨页面持续） */}
      {runInfo && (
        <div style={{ marginBottom: 16, padding: '8px 16px', background: runInfo.error ? '#fff2f0' : '#f9f0ff', borderRadius: 8 }}>
          <Progress
            percent={runInfo.progress || 0}
            size="small"
            status={runInfo.error ? 'exception' : undefined}
            style={{ marginBottom: runInfo.message ? 4 : 0 }}
          />
          {runInfo.message && <Text type="secondary" style={{ fontSize: 12 }}>{runInfo.message}</Text>}
        </div>
      )}

      {/* 面板内容 */}
      {children}

      {/* 底部导航 */}
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #f0f0f0', display: 'flex', justifyContent: 'space-between' }}>
        <Button icon={<LeftOutlined />} disabled={!prev} onClick={() => goStep(prev)}>上一步</Button>
        {next && (
          <Button type="primary" onClick={() => goStep(next)}>
            下一步：{next.title} <RightOutlined />
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * 面板可用的统一执行按钮（含 loading 联动 store.running；extraParams 透传给 runStep 请求体）。
 * showParams 可选 'generation'（生成参数弹窗）/ 'analysis'（AI 分析确认弹窗），确认后才开始执行。
 */
export function StepRunButton({ stepKey, ctaLabel, extraParams, showParams, defaultSeed, contentPreview }) {
  const running = useProjectStore((s) => s.running);
  const { currentProject } = useProjectStore();
  const [paramsOpen, setParamsOpen] = useState(false);
  const [defaultConfig, setDefaultConfig] = useState({});
  const [allConfigs, setAllConfigs] = useState([]);
  const [effective, setEffective] = useState([]);
  const runInfo = running?.stepKey === stepKey ? running : null;
  const busy = !!running; // 任一步骤在跑时禁用其他启动，避免并发

  // 打开弹窗前加载相关配置作为初始值
  const openParams = async () => {
    try {
      if (showParams === 'analysis') {
        const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
        setAllConfigs(list || []);
        setEffective(eff || []);
      } else {
        // generation：加载当前文生图默认配置作为初始值
        const list = await apiConfigApi.list();
        const def = (list || [])
          .filter((c) => c.api_type === 'text2image' && c.enabled === 1)
          .sort((a, b) => (b.is_default || 0) - (a.is_default || 0))[0];
        let cfg = {};
        try { cfg = JSON.parse(def?.extra_config || '{}'); } catch {}
        setDefaultConfig(cfg);
      }
    } catch (e) {
      message.warning(e.message || '读取配置失败，使用默认参数');
    }
    setParamsOpen(true);
  };

  const doRun = async (params, saveAsDefault) => {
    try {
      const res = await pipelineApi.runStep(currentProject.id, stepKey, {
        ...(extraParams || {}),
        params,
        saveAsDefault,
      });
      message.info(res.message || '步骤已开始');
    } catch (e) {
      message.error(e.message || '启动步骤失败');
    }
  };

  return (
    <>
      <Button
        type="primary"
        size="large"
        icon={<PlayCircleOutlined />}
        loading={!!runInfo && !runInfo.error}
        disabled={busy && !runInfo}
        onClick={showParams ? openParams : () => doRun(undefined, false)}
      >
        {ctaLabel}
      </Button>
      {showParams === 'analysis' && (
        <AnalysisParamsModal
          open={paramsOpen}
          onClose={() => setParamsOpen(false)}
          onConfirm={(params, saveAsDefault) => {
            setParamsOpen(false);
            doRun(params, saveAsDefault);
          }}
          configs={allConfigs}
          effective={effective}
          contentPreview={contentPreview || ''}
        />
      )}
      {showParams === 'generation' && (
        <GenerationParamsModal
          open={paramsOpen}
          onClose={() => setParamsOpen(false)}
          onConfirm={(params, saveAsDefault) => {
            setParamsOpen(false);
            doRun(params, saveAsDefault);
          }}
          defaultConfig={defaultConfig}
          defaultSeed={defaultSeed}
        />
      )}
    </>
  );
}
