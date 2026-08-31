import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card, Col, Row, Steps, Button, Tag, Space, Typography, Descriptions,
  Progress, message, Spin, Alert, List, Avatar, Empty, Tabs,
} from 'antd';
import {
  PlayCircleOutlined, ReloadOutlined, RobotOutlined, FileTextOutlined,
  ReadOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { projectApi, pipelineApi } from '../services/studioApi';
import useWebSocket from '../hooks/useWebSocket';

const STEP_META = {
  import: { title: '导入小说', desc: '上传或粘贴小说原文，建立项目档案' },
  analysis: { title: 'AI 分析', desc: '分析故事结构、角色、世界观与艺术风格' },
  characters: { title: '角色资产', desc: '生成角色设定档案与立绘形象' },
  scenes: { title: '场景设计', desc: '设计核心场景，生成场景首帧图' },
  episodes: { title: '剧集拆分', desc: '将小说拆分为可制作的剧集' },
  storyboard: { title: '分镜脚本', desc: '为每集生成分镜与镜头提示词' },
  generation: { title: '画面生成', desc: '批量生成分镜画面/动画视频' },
  compose: { title: '合成导出', desc: '编排片段、配音与字幕，合成最终视频' },
};

export default function ProjectWorkspace() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [pipeline, setPipeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningStep, setRunningStep] = useState(null);
  const { connected, messages, latestFor } = useWebSocket(['pipeline-progress']);
  const progressRef = useRef({});

  const load = useCallback(async () => {
    try {
      const [p, pipe] = await Promise.all([projectApi.get(id), pipelineApi.get(id)]);
      setProject(p);
      setPipeline(pipe);
    } catch (e) {
      message.error(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // 监听 WS 进度并联动
  useEffect(() => {
    const latest = latestFor(id, 'pipeline-progress');
    if (!latest) return;
    progressRef.current[latest.step] = { progress: latest.progress, message: latest.message, error: latest.error };
    if (latest.error) {
      message.error(`${STEP_META[latest.step]?.title || latest.step} 失败：${latest.message}`);
      setRunningStep(null);
    }
    if (latest.progress >= 100 && !latest.error) {
      setRunningStep(null);
      load();
    }
  }, [messages, id, latestFor, load]);

  const runStep = async (step) => {
    if (runningStep) return;
    try {
      setRunningStep(step);
      progressRef.current[step] = { progress: 0, message: '准备中…' };
      const res = await pipelineApi.runStep(id, step);
      message.info(res.message || '步骤已开始');
    } catch (e) {
      message.error(e.message || '启动步骤失败');
      setRunningStep(null);
    }
  };

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  const stepsData = pipeline?.steps || [];
  const ad = project?.analysis_data || {};
  const wb = ad.worldbuilding || {};

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space>
            <Typography.Title level={4} style={{ margin: 0 }}>{project?.title}</Typography.Title>
            {project?.genre && <Tag color="purple">{project.genre}</Tag>}
            {project?.author && <Tag>{project.author}</Tag>}
            <Tag color={project?.status === 'completed' ? 'success' : project?.status === 'in_progress' ? 'processing' : 'default'}>
              {({ draft: '草稿', in_progress: '制作中', completed: '已完成' })[project?.status] || project?.status}
            </Tag>
            <Tag icon={<RobotOutlined />}>当前第 {project?.current_step}/{stepsData?.length || 8} 步</Tag>
          </Space>
          <Space>
            {!connected && <Tag color="orange">进度推送未连接</Tag>}
            <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          </Space>
        </Space>
      </Card>

      {/* 流水线步骤条 */}
      <Card title="制作流水线" style={{ marginBottom: 16 }}>
        <Steps
          size="small"
          current={(project?.current_step || 1) - 1}
          items={stepsData.map((s) => ({ title: s.label, description: s.desc }))}
        />
        <Row gutter={[12, 12]} style={{ marginTop: 20 }}>
          {stepsData.map((s) => {
            const prog = progressRef.current[s.key];
            const active = runningStep === s.key;
            const done = s.status === 'done' || project?.current_step > s.step;
            return (
              <Col xs={24} sm={12} lg={6} key={s.key}>
                <Card
                  size="small"
                  className={`step-card ${s.status === 'active' || active ? 'active' : ''}`}
                  title={
                    <Space>
                      {done ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : <PlayCircleOutlined style={{ color: s.status === 'active' || active ? '#722ed1' : '#bfbfbf' }} />}
                      <span>{s.label}</span>
                      {s.status === 'done' && <Tag color="success" style={{ marginLeft: 4 }}>完成</Tag>}
                      {active && <Tag color="processing">执行中</Tag>}
                    </Space>
                  }
                >
                  <Typography.Paragraph type="secondary" style={{ minHeight: 40, marginBottom: 8 }}>{s.desc}</Typography.Paragraph>
                  {prog && (
                    <div style={{ marginBottom: 8 }}>
                      <Progress percent={prog.progress} size="small" status={prog.error ? 'exception' : undefined} />
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>{prog.message}</Typography.Text>
                    </div>
                  )}
                  <Button
                    size="small"
                    type={s.status === 'active' || active ? 'primary' : 'default'}
                    icon={<PlayCircleOutlined />}
                    loading={active}
                    disabled={runningStep && !active}
                    onClick={() => runStep(s.key)}
                  >
                    {done ? '重新执行' : '执行'}
                  </Button>
                </Card>
              </Col>
            );
          })}
        </Row>
      </Card>

      {/* AI 分析结果 */}
      {ad && (ad.characters?.length || ad.artStyle || ad.summary) ? (
        <Card title={<Space><RobotOutlined /> AI 分析结果</Space>} style={{ marginBottom: 16 }}>
          <Tabs
            items={[
              {
                key: 'summary',
                label: '故事梗概',
                children: <Typography.Paragraph>{ad.summary || '（无）'}</Typography.Paragraph>,
              },
              {
                key: 'structure',
                label: '结构分析',
                children: ad.structure ? (
                  <Descriptions column={1} size="small" bordered>
                    <Descriptions.Item label="三幕结构">{ad.structure.threeAct || '-'}</Descriptions.Item>
                    <Descriptions.Item label="高潮点">{ad.structure.climax || '-'}</Descriptions.Item>
                    <Descriptions.Item label="主题">{Array.isArray(ad.structure.themes) ? ad.structure.themes.join('、') : '-'}</Descriptions.Item>
                  </Descriptions>
                ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />,
              },
              {
                key: 'characters',
                label: `角色 (${(ad.characters || []).length})`,
                children: (
                  <List
                    dataSource={ad.characters || []}
                    renderItem={(c) => (
                      <List.Item>
                        <List.Item.Meta
                          avatar={<Avatar style={{ background: '#722ed1' }}>{String(c.name || '?')[0]}</Avatar>}
                          title={<Space>{c.name} <Tag>{c.role || '配角'}</Tag></Space>}
                          description={
                            <div>
                              <div><b>性格：</b>{c.personality || '-'}</div>
                              <div><b>外貌：</b>{c.appearance || '-'}</div>
                              {c.voice && <div><b>声音：</b>{c.voice}</div>}
                              {c.relationship && <div><b>关系：</b>{c.relationship}</div>}
                            </div>
                          }
                        />
                      </List.Item>
                    )}
                  />
                ),
              },
              {
                key: 'world',
                label: `世界观 (${(wb.locations || []).length})`,
                children: (
                  <div>
                    {wb.rules && <Alert type="info" showIcon message="世界观规则" description={wb.rules} style={{ marginBottom: 12 }} />}
                    <List
                      dataSource={wb.locations || []}
                      renderItem={(l) => (
                        <List.Item>
                          <List.Item.Meta title={l.name} description={l.description || '-'} />
                        </List.Item>
                      )}
                    />
                  </div>
                ),
              },
              {
                key: 'style',
                label: '艺术风格',
                children: <Typography.Paragraph>{ad.artStyle || '（未分析）'}</Typography.Paragraph>,
              },
            ]}
          />
        </Card>
      ) : (
        <Card style={{ marginBottom: 16 }}>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未进行 AI 分析">
            <Button type="primary" icon={<RobotOutlined />} loading={runningStep === 'analysis'} onClick={() => runStep('analysis')}>开始 AI 分析</Button>
          </Empty>
        </Card>
      )}

      {/* 小说内容与改编稿 */}
      <Card
        title={<Space><ReadOutlined /> 内容与改编稿</Space>}
        tabList={[
          { key: 'content', tab: '小说原文' },
          { key: 'adapted', tab: '改编稿' },
        ]}
        activeTabKey={undefined}
        style={{ marginBottom: 16 }}
      >
        <Tabs
          items={[
            {
              key: 'content',
              label: '小说原文',
              children: (
                <div>
                  <Typography.Paragraph className="prompt-text" style={{ maxHeight: 400, overflow: 'auto' }}>
                    {project?.content || '（无内容）'}
                  </Typography.Paragraph>
                  <Button size="small" icon={<FileTextOutlined />} onClick={() => runStep('import')}>标记导入完成</Button>
                </div>
              ),
            },
            {
              key: 'adapted',
              label: '改编稿',
              children: (
                <div>
                  {project?.adapted_script ? (
                    <Typography.Paragraph className="prompt-text" style={{ maxHeight: 400, overflow: 'auto' }}>
                      {project.adapted_script}
                    </Typography.Paragraph>
                  ) : (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未生成改编稿">
                      <Button onClick={async () => {
                        try {
                          const p = await projectApi.adaptation(id);
                          setProject(p);
                          message.success('改编稿已生成');
                        } catch (e) {
                          message.error(e.message || '生成失败');
                        }
                      }}>生成改编稿</Button>
                    </Empty>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
