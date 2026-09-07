import { Space, Typography, Tag, Button, Progress, Alert, Popconfirm, message } from 'antd';
import {
  LeftOutlined, RightOutlined, CheckCircleOutlined, PlayCircleOutlined, LoadingOutlined, StopOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { pipelineApi, apiConfigApi, taskApi } from '../../services/studioApi';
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
  const { currentProject, stepStatus, running, lastStepError } = useProjectStore();

  const projectId = currentProject?.id;
  const status = stepStatus.find((s) => s.key === stepKey);
  const isDone = status?.status === 'done';
  const runInfo = running?.stepKey === stepKey ? running : null;
  const stepError = !runInfo && lastStepError?.stepKey === stepKey ? lastStepError : null;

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

  // 手动结束占用中的任务：服务端只改状态位（慢在途的执行器随后自行终止，状态守卫防复活），
  // 本地立即解锁按钮。任务丢失 taskId（幽灵锁）时直接清本地状态。
  const onCancelTask = async () => {
    const taskId = running?.taskId;
    try {
      if (taskId) await taskApi.cancel(taskId);
      useProjectStore.setState({ running: null });
      if (projectId) useProjectStore.getState().refreshPipeline(projectId);
      message.success('任务已结束，按钮已解锁');
    } catch (e) {
      message.error(e.message || '结束任务失败');
    }
  };

  const stopBtn = (small) => (
    <Popconfirm
      title="强制结束该任务？"
      description="仅结束任务锁定，已发出的外部请求可能仍在后台等待超时。"
      okText="结束"
      cancelText="取消"
      onConfirm={onCancelTask}
    >
      <Button size={small ? 'small' : 'middle'} danger icon={<StopOutlined />}>强制结束</Button>
    </Popconfirm>
  );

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

      {/* 上次失败原因（running 已被清空，靠 lastStepError 留存展示；下一次执行开始后自动消失） */}
      {stepError && (
        <Alert
          type="error"
          showIcon
          closable
          style={{ marginBottom: 16 }}
          message={`${step.title}失败`}
          description={stepError.message}
        />
      )}

      {/* 其他步骤执行中的占用提示：busy 锁会禁用本页所有启动按钮，必须让用户看见是谁在占用，
          否则按钮灰掉找不到原因（running 的 stepKey 不在本页时进度条也不显示，锁就成了「幽灵锁」） */}
      {running && !runInfo && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={`「${STEPS.find((s) => s.key === running.stepKey)?.title || running.stepKey || '其他任务'}」正在执行，本页启动按钮暂时不可用`}
          description={running.message || undefined}
          action={stopBtn(false)}
        />
      )}

      {/* 运行中进度条（全局可见，跨页面持续） */}
      {runInfo && (
        <div style={{ marginBottom: 16, padding: '8px 16px', background: runInfo.error ? '#fff2f0' : '#f9f0ff', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Progress
              percent={runInfo.progress || 0}
              size="small"
              status={runInfo.error ? 'exception' : undefined}
              style={{ marginBottom: runInfo.message ? 4 : 0 }}
            />
            {runInfo.message && <Text type="secondary" style={{ fontSize: 12 }}>{runInfo.message}</Text>}
          </div>
          {stopBtn(true)}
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
 * showParams 可选 'generation'（生成参数弹窗）/ 'analysis' | 'text'（文生文确认弹窗，确认后才开始执行）。
 * title/okText 透传给文生文弹窗定制文案。
 */
export function StepRunButton({ stepKey, ctaLabel, extraParams, showParams, defaultSeed, contentPreview, title, okText }) {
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
      if (showParams === 'analysis' || showParams === 'text') {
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
      // 步骤是异步任务：立刻点亮「执行中」（后续 WS 进度事件接管，见 projectStore.applyWsEvent）
      useProjectStore.setState({
        running: { stepKey, step: stepKey, progress: 0, message: res.message || '已开始…', taskId: res.taskId },
      });
      message.info(res.message || '步骤已开始');
    } catch (e) {
      message.error(e.message || '启动步骤失败');
      return false; // 确认弹窗约定：false = 失败，保持打开
    }
    return undefined;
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
      {(showParams === 'analysis' || showParams === 'text') && (
        <AnalysisParamsModal
          open={paramsOpen}
          onClose={() => setParamsOpen(false)}
          onConfirm={(params, saveAsDefault) => doRun(params, saveAsDefault)}
          configs={allConfigs}
          effective={effective}
          contentPreview={contentPreview || (stepKey === 'adaptation'
            ? (currentProject?.content || '') // 改编稿步骤的文本源是小说原文
            : ((currentProject?.adapted_script || '').trim() || currentProject?.content || ''))} // 其余步骤后端用 workingTextOf：改编稿优先
          title={title}
          okText={okText}
          projectId={currentProject?.id}
          promptKey={stepKey}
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
