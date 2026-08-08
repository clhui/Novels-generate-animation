import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Steps,
  Button,
  Progress,
  Space,
  Tag,
  Typography,
  Spin,
  Empty,
  message,
  Popconfirm,
  Divider,
} from 'antd';
import {
  UploadOutlined,
  RobotOutlined,
  SplitCellsOutlined,
  LayoutOutlined,
  PlayCircleOutlined,
  SoundOutlined,
  VideoCameraOutlined,
  ReloadOutlined,
  ArrowRightOutlined,
  StepBackwardOutlined,
} from '@ant-design/icons';
import useProjectStore from '../stores/projectStore';
import usePipelineStore from '../stores/pipelineStore';

const { Title, Text, Paragraph } = Typography;

const STEP_ICONS = {
  upload: <UploadOutlined />,
  analysis: <RobotOutlined />,
  episode: <SplitCellsOutlined />,
  storyboard: <LayoutOutlined />,
  animation: <PlayCircleOutlined />,
  audio: <SoundOutlined />,
  compose: <VideoCameraOutlined />,
};

const STEP_DESC = {
  upload: { title: '上传小说', desc: '上传或粘贴小说原文，系统将自动保存' },
  analysis: { title: 'AI 分析', desc: 'AI 分析小说结构、世界观、角色关系、艺术风格' },
  episode: { title: '分集', desc: '将小说拆分为剧集，确定每集的情节推进' },
  storyboard: { title: '分镜', desc: '生成每集的分镜脚本，确定镜头构图和动作' },
  animation: { title: '动画生成', desc: 'AI 为每个分镜生成动画画面' },
  audio: { title: '配音', desc: '生成角色配音、背景音乐和音效' },
  compose: { title: '合成', desc: '将动画、配音、音效合成为最终视频' },
};

export default function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentProject, fetchProject } = useProjectStore();
  const { steps, progress, executeStep, resetFromStep, initPipeline } =
    usePipelineStore();
  const [executing, setExecuting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProject(id).then((project) => {
      if (project) initPipeline(project);
      setLoading(false);
    });
  }, [id, fetchProject, initPipeline]);

  const currentStep = steps.find((s) => s.status === 'active')?.key;
  const activeStepInfo = currentStep ? STEP_DESC[currentStep] : null;

  const handleExecute = async () => {
    if (!currentStep) return;
    setExecuting(true);
    try {
      await executeStep(id, currentStep);
      message.success(`${STEP_DESC[currentStep].title} 完成`);
      // 刷新项目状态
      await fetchProject(id).then((p) => p && initPipeline(p));
    } catch {
      message.error('执行失败，请检查 API 配置和日志');
    } finally {
      setExecuting(false);
    }
  };

  const handleReset = async (stepKey) => {
    try {
      await resetFromStep(id, stepKey);
      message.success('已重置，请重新执行从此步骤开始');
      await fetchProject(id).then((p) => p && initPipeline(p));
    } catch {
      message.error('重置失败');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 120 }}>
        <Spin size="large" tip="加载中..." />
      </div>
    );
  }

  if (!currentProject) {
    return <Empty description="项目未找到" style={{ marginTop: 80 }} />;
  }

  return (
    <div style={{ padding: 24, height: '100%', overflow: 'auto' }}>
      {/* 标题栏 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0 }}>
            {currentProject.title}
          </Title>
          <Space style={{ marginTop: 8 }}>
            {currentProject.author && <Tag>{currentProject.author}</Tag>}
            {currentProject.genre && <Tag color="blue">{currentProject.genre}</Tag>}
          </Space>
        </div>
        <Space>
          <Button onClick={() => navigate(`/project/${id}/assets`)}>
            资产管理
          </Button>
          <Button
            type="primary"
            onClick={() => navigate(`/project/${id}/editor`)}
            icon={<VideoCameraOutlined />}
          >
            视频编辑
          </Button>
        </Space>
      </div>

      {/* 流水线步骤条 */}
      <Card style={{ marginBottom: 16 }}>
        <Steps
          current={steps.findIndex((s) => s.status === 'active')}
          status={
            steps.some((s) => s.status === 'error') ? 'error' : 'process'
          }
          size="small"
          items={steps.map((step) => ({
            title: step.label,
            icon:
              step.status === 'done' ? (
                <span style={{ color: '#52c41a' }}>✓</span>
              ) : step.status === 'error' ? (
                <span style={{ color: '#ff4d4f' }}>✗</span>
              ) : step.status === 'active' ? (
                <span className="pipeline-node-active">{STEP_ICONS[step.key]}</span>
              ) : (
                STEP_ICONS[step.key]
              ),
            status:
              step.status === 'error'
                ? 'error'
                : step.status === 'done'
                ? 'finish'
                : step.status === 'active'
                ? 'process'
                : 'wait',
          }))}
        />
      </Card>

      {/* 当前步骤操作区 */}
      <Card
        title={
          <Space>
            {activeStepInfo?.title}
            {currentStep && (
              <Tag color="processing">正在此步骤</Tag>
            )}
          </Space>
        }
        extra={
          currentStep && (
            <Space>
              <Popconfirm
                title="将从这一步重新开始，后续生成的内容将被清除"
                onConfirm={() => handleReset(currentStep)}
              >
                <Button icon={<StepBackwardOutlined />} size="small">
                  从此步重置
                </Button>
              </Popconfirm>
              <Button
                type="primary"
                icon={<ArrowRightOutlined />}
                onClick={handleExecute}
                loading={executing}
              >
                执行此步骤
              </Button>
            </Space>
          )
        }
      >
        {activeStepInfo ? (
          <div>
            <Paragraph type="secondary">{activeStepInfo.desc}</Paragraph>

            {currentStep && progress[currentStep] && (
              <div style={{ marginTop: 16 }}>
                {progress[currentStep].status === 'active' && (
                  <div>
                    <Progress
                      percent={progress[currentStep].progress || 0}
                      status="active"
                      strokeColor="#1677ff"
                    />
                    <Text type="secondary" style={{ marginTop: 8, display: 'block' }}>
                      {progress[currentStep].message || '正在处理...'}
                    </Text>
                  </div>
                )}
                {progress[currentStep].status === 'done' && (
                  <Tag color="success">已完成</Tag>
                )}
                {progress[currentStep].status === 'error' && (
                  <Tag color="error">{progress[currentStep].message}</Tag>
                )}
              </div>
            )}
          </div>
        ) : (
          <Empty description="所有步骤已完成，前往视频编辑合成最终作品" />
        )}
      </Card>

      {/* 快速跳转 */}
      <Card title="步骤详情" size="small" style={{ marginTop: 16 }}>
        {steps.map((step) => (
          <div
            key={step.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 0',
              borderBottom: '1px solid #f0f0f0',
            }}
          >
            <Space>
              {STEP_ICONS[step.key]}
              <Text>{step.label}</Text>
              <Tag
                color={
                  step.status === 'done'
                    ? 'success'
                    : step.status === 'active'
                    ? 'processing'
                    : step.status === 'error'
                    ? 'error'
                    : 'default'
                }
              >
                {step.status === 'done'
                  ? '已完成'
                  : step.status === 'active'
                  ? '进行中'
                  : step.status === 'error'
                  ? '失败'
                  : '待处理'}
              </Tag>
            </Space>
            <Space>
              {step.status !== 'pending' && (
                <Popconfirm
                  title={`从「${step.label}」重新开始？`}
                  onConfirm={() => handleReset(step.key)}
                >
                  <Button size="small" icon={<ReloadOutlined />}>
                    重置
                  </Button>
                </Popconfirm>
              )}
              {step.status === 'pending' &&
                steps[steps.indexOf(step) - 1]?.status === 'done' && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => executeStep(id, step.key)}
                    loading={executing && currentStep === step.key}
                  >
                    执行
                  </Button>
                )}
            </Space>
          </div>
        ))}
      </Card>
    </div>
  );
}
