import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card, Button, Space, Tag, Typography, message, Spin, Empty, Alert, Statistic, Row, Col,
  List, Divider, Modal, Select, InputNumber, Progress, Tooltip,
} from 'antd';
import {
  ReloadOutlined, PlayCircleOutlined, DownloadOutlined, VideoCameraOutlined,
  ClockCircleOutlined, SoundOutlined, FileTextOutlined, HistoryOutlined, RobotOutlined,
  DragOutlined, DeleteOutlined, ZoomInOutlined,
} from '@ant-design/icons';
import { projectApi, videoApi, generationLogApi } from '../services/studioApi';
import { openModelSwitcher } from '../components/ModelSwitcher';
import { genLabel } from '../utils/genLabel';
import TrackRow from '../components/Timeline/TrackRow';
import {
  TRANSITIONS, TRANSITION_LABEL, ZOOM_OPTIONS,
  DEFAULT_TRANSITION_DURATION, BASE_PIXELS_PER_SECOND, clipColor,
} from '../components/Timeline/constants';
import useWebSocket from '../hooks/useWebSocket';

const { Text } = Typography;

/**
 * 交互式时间轴编辑器：拖拽排序 + 裁剪 + 转场 + 缩放 + 异步渲染进度
 */
export default function VideoComposePage({ embedded = false }) {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [loading, setLoading] = useState(true);
  const [composing, setComposing] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [renderResult, setRenderResult] = useState(null);
  const [histOpen, setHistOpen] = useState(false);
  const [histRows, setHistRows] = useState([]);
  const [histLoading, setHistLoading] = useState(false);

  // 时间轴状态
  const [clips, setClips] = useState([]);
  const [audioClips, setAudioClips] = useState([]);
  const [subtitleClips, setSubtitleClips] = useState([]);
  const [totalDuration, setTotalDuration] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [selectedClipId, setSelectedClipId] = useState(null);
  const [transitionDuration, setTransitionDuration] = useState(DEFAULT_TRANSITION_DURATION);
  const [renderProgress, setRenderProgress] = useState(0);
  const renderPollRef = useRef(null);

  // WS 渲染进度订阅
  const ws = useWebSocket(['video-progress']);
  const latestRender = ws.latestFor(id, 'video-progress');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProject(await projectApi.get(id));
    } catch (e) {
      message.error(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // WS 收到渲染进度 → 更新
  useEffect(() => {
    if (latestRender && latestRender.taskId && rendering) {
      setRenderProgress(latestRender.progress || 0);
      if (latestRender.progress >= 100) {
        message.success('渲染完成');
        setRendering(false);
        stopRenderPoll();
        refreshRenderResult(latestRender.taskId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestRender]);

  const stopRenderPoll = () => {
    if (renderPollRef.current) { clearInterval(renderPollRef.current); renderPollRef.current = null; }
  };

  // 完成后取渲染结果
  const refreshRenderResult = async (taskId) => {
    try {
      const status = await videoApi.renderStatus(taskId);
      if (status.status === 'done' && status.downloadUrl) {
        setRenderResult({ downloadUrl: status.downloadUrl });
      } else if (status.status === 'failed') {
        message.error(status.error || '渲染失败');
      }
    } catch (e) {
      message.error(e.message || '查询渲染结果失败');
    }
  };

  const onCompose = async () => {
    setComposing(true);
    try {
      const tl = await videoApi.compose(id, { transitionDuration });
      setTimeline(tl);
      setClips((tl.clips || []).map((c, i) => ({ ...c, color: clipColor(c.sceneNumber, i) })));
      setAudioClips(tl.audio || []);
      setSubtitleClips(tl.subtitles || []);
      setTotalDuration(tl.totalDuration || 0);
      setRenderResult(null);
      message.success('时间轴编排完成');
    } catch (e) {
      message.error(e.message || '编排失败');
    } finally {
      setComposing(false);
    }
  };

  // 重排/裁剪/改转场后统一重算 start + total（带转场重叠）
  const recalc = useCallback((arr, td) => {
    let t = 0;
    const next = arr.map((c, i) => {
      const st = t;
      const overlap = (i < arr.length - 1 && c.transition && c.transition !== 'none') ? td : 0;
      t += (c.duration || 5) - overlap;
      return { ...c, start: st };
    });
    return { clips: next, total: t };
  }, []);

  const reAnchor = useCallback((newClips) => {
    setAudioClips((prev) => prev.map((a, i) => ({
      ...a,
      start: newClips[i]?.start ?? a.start,
      duration: newClips[i]?.duration ?? a.duration,
    })));
    setSubtitleClips((prev) => prev.map((s, i) => ({
      ...s,
      start: newClips[i]?.start ?? s.start,
      duration: newClips[i]?.duration ?? s.duration,
    })));
  }, []);

  // 拖拽排序
  const handleClipsReorder = (oldIndex, newIndex) => {
    setClips((prev) => {
      const arr = [...prev];
      const [removed] = arr.splice(oldIndex, 1);
      arr.splice(newIndex, 0, removed);
      const { clips: next, total } = recalc(arr, transitionDuration);
      reAnchor(next);
      setTotalDuration(total);
      return next;
    });
  };

  // 裁剪（改时长）
  const handleResizeClip = (clipId, _start, newDuration) => {
    setClips((prev) => {
      const arr = prev.map((c) => (c.id === clipId ? { ...c, duration: newDuration } : c));
      const { clips: next, total } = recalc(arr, transitionDuration);
      reAnchor(next);
      setTotalDuration(total);
      return next;
    });
  };

  // 改转场
  const handleTransitionChange = (clipId, transition) => {
    setClips((prev) => {
      const arr = prev.map((c) => (c.id === clipId ? { ...c, transition } : c));
      const { clips: next, total } = recalc(arr, transitionDuration);
      setTotalDuration(total);
      return next;
    });
    setSelectedClipId(clipId);
  };

  // 删除片段
  const handleDeleteClip = (clipId) => {
    setClips((prev) => {
      const arr = prev.filter((c) => c.id !== clipId);
      const { clips: next, total } = recalc(arr, transitionDuration);
      reAnchor(next);
      setTotalDuration(total);
      return next;
    });
    setSelectedClipId(null);
  };

  // 改转场时长（全局）
  const handleTransitionDurationChange = (val) => {
    const td = Math.max(0.2, Math.min(2, val || 0.5));
    setTransitionDuration(td);
    if (clips.length) {
      const { clips: next, total } = recalc(clips, td);
      setClips(next);
      setTotalDuration(total);
      reAnchor(next);
    }
  };

  const onRender = async () => {
    const valid = clips.filter((c) => c.file_path);
    if (valid.length === 0) {
      message.warning('没有带画面的分镜，请先编排时间轴');
      return;
    }
    setRendering(true);
    setRenderProgress(0);
    setRenderResult(null);
    try {
      const res = await videoApi.render({
        projectId: id,
        clips,
        audioClips,
        subtitleClips,
        transitionDuration,
      });
      const taskId = res.taskId;
      if (!taskId) throw new Error('未获取到渲染任务');
      message.success('渲染已提交，正在后台生成...');
      // 轮询兜底（WS 掉线时仍能收尾）
      stopRenderPoll();
      renderPollRef.current = setInterval(async () => {
        try {
          const status = await videoApi.renderStatus(taskId);
          setRenderProgress(status.progress || 0);
          if (status.status === 'done') {
            stopRenderPoll();
            setRendering(false);
            setRenderResult({ downloadUrl: status.downloadUrl });
            message.success('渲染完成');
          } else if (status.status === 'failed') {
            stopRenderPoll();
            setRendering(false);
            message.error(status.error || '渲染失败');
          }
        } catch { /* 忽略瞬时错误，等下一轮 */ }
      }, 1000);
    } catch (e) {
      setRendering(false);
      message.error(e.message || '渲染失败');
    }
  };

  const openHistory = async () => {
    setHistOpen(true);
    setHistLoading(true);
    try {
      const list = await generationLogApi.list({ project_id: id, content_type: 'video' });
      setHistRows(list || []);
    } catch (e) {
      message.error(e.message || '加载渲染历史失败');
      setHistRows([]);
    } finally {
      setHistLoading(false);
    }
  };

  useEffect(() => () => stopRenderPoll(), []);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;
  const clipsWithMedia = clips.filter((c) => c.file_path).length;
  const pixelsPerSecond = BASE_PIXELS_PER_SECOND * zoom;
  const fmt = (s) => {
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div>
      <Card
        style={embedded ? { boxShadow: 'none' } : undefined}
        title={<Space>
          <VideoCameraOutlined style={{ color: '#722ed1' }} />
          <Typography.Text strong>视频合成</Typography.Text>
          <Tag color="purple">{project?.title}</Tag>
        </Space>}
        extra={<Space>
          <Button size="small" icon={<VideoCameraOutlined />} onClick={() => openModelSwitcher()}>生成模型</Button>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          <Button size="small" icon={<HistoryOutlined />} onClick={openHistory}>渲染历史</Button>
          <Button type="primary" icon={<PlayCircleOutlined />} loading={composing} onClick={onCompose}>编排时间轴</Button>
          <Button
            type="primary"
            danger
            icon={<VideoCameraOutlined />}
            loading={rendering}
            disabled={!timeline || clipsWithMedia === 0}
            onClick={onRender}
          >
            渲染导出
          </Button>
        </Space>}
      >
        {!timeline ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={<span>点击「编排时间轴」，按分镜顺序自动生成合成方案</span>}
          >
            <Button type="primary" icon={<PlayCircleOutlined />} loading={composing} onClick={onCompose}>编排时间轴</Button>
          </Empty>
        ) : (
          <div>
            {clipsWithMedia === 0 && (
              <Alert type="warning" showIcon message="当前没有带画面的分镜，无法渲染视频" description="请先在「画面生成」步骤生成分镜画面。" style={{ marginBottom: 16 }} />
            )}

            {renderResult && (
              <Alert
                type="success"
                showIcon
                message="渲染完成"
                description={
                  <Space>
                    <a href={renderResult.downloadUrl} target="_blank" rel="noreferrer">
                      <Button type="primary" icon={<DownloadOutlined />}>下载视频</Button>
                    </a>
                    <video src={renderResult.downloadUrl} controls style={{ maxWidth: 320, maxHeight: 180, borderRadius: 8, marginLeft: 8 }} />
                  </Space>
                }
                style={{ marginBottom: 16 }}
              />
            )}

            {rendering && (
              <div style={{ marginBottom: 16 }}>
                <Space>
                  <Text type="secondary">渲染中...</Text>
                  <Progress percent={renderProgress} size="small" style={{ width: 240 }} />
                </Space>
              </div>
            )}

            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={6}><Card size="small"><Statistic title="总时长" value={totalDuration.toFixed(1)} suffix="秒" /></Card></Col>
              <Col span={6}><Card size="small"><Statistic title="画面片段" value={clipsWithMedia} suffix={`/${clips.length}`} /></Card></Col>
              <Col span={6}><Card size="small"><Statistic title="音频轨" value={audioClips.length} /></Card></Col>
              <Col span={6}><Card size="small"><Statistic title="字幕" value={subtitleClips.length} /></Card></Col>
            </Row>

            {/* 时间轴工具栏 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 8, flexWrap: 'wrap' }}>
              <Space size={4}>
                <ZoomInOutlined style={{ color: '#999' }} />
                {ZOOM_OPTIONS.map((z) => (
                  <Button key={z} size="small" type={zoom === z ? 'primary' : 'default'} onClick={() => setZoom(z)}>{z}x</Button>
                ))}
              </Space>
              <Space>
                <span style={{ fontSize: 12, color: '#999' }}>转场时长</span>
                <InputNumber
                  size="small"
                  min={0.2}
                  max={2}
                  step={0.1}
                  value={transitionDuration}
                  onChange={handleTransitionDurationChange}
                  style={{ width: 80 }}
                />
                <span style={{ fontSize: 12, color: '#999' }}>s</span>
              </Space>
              <Text type="secondary" style={{ fontSize: 12 }}>
                <DragOutlined /> 拖拽排序 · 左右手柄裁剪 · 选中片段设转场
              </Text>
            </div>

            {/* 选中片段属性栏 */}
            {selectedClip && (
              <div style={{ padding: '8px 12px', background: '#fafafa', border: '1px solid #f0f0f0', borderRadius: 6, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <Text strong>{selectedClip.name}</Text>
                <span style={{ color: '#999', fontSize: 12 }}>起始 {selectedClip.start.toFixed(1)}s · 时长 {selectedClip.duration.toFixed(1)}s</span>
                <span style={{ fontSize: 12, color: '#999' }}>转场</span>
                <Select
                  size="small"
                  value={selectedClip.transition || 'none'}
                  onChange={(v) => handleTransitionChange(selectedClip.id, v)}
                  options={TRANSITIONS.map((t) => ({ label: t.label, value: t.key }))}
                  style={{ width: 120 }}
                />
                <span style={{ fontSize: 12, color: '#999' }}>时长</span>
                <InputNumber
                  size="small"
                  min={0.5}
                  max={60}
                  step={0.5}
                  value={selectedClip.duration}
                  onChange={(v) => handleResizeClip(selectedClip.id, selectedClip.start, Math.max(0.5, v || 0.5))}
                  style={{ width: 80 }}
                />
                <Button size="small" danger icon={<DeleteOutlined />} onClick={() => handleDeleteClip(selectedClip.id)}>删除</Button>
              </div>
            )}

            <Divider orientation="left">画面时间轴</Divider>
            {/* 时间标尺 */}
            <div style={{ display: 'flex', marginBottom: 4 }}>
              <div style={{ width: 120, flexShrink: 0 }} />
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <div style={{ display: 'flex', width: totalDuration * pixelsPerSecond }}>
                  {Array.from({ length: Math.ceil(totalDuration) + 1 }, (_, i) => (
                    <div key={i} style={{ width: pixelsPerSecond, fontSize: 10, color: '#999', borderLeft: i > 0 ? '1px solid #f0f0f0' : 'none', paddingLeft: 2 }}>
                      {fmt(i)}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ overflow: 'auto' }}>
              <div style={{ width: Math.max(320, totalDuration * pixelsPerSecond + 140), minWidth: '100%' }}>
                <TrackRow
                  label="视频轨道"
                  icon={<span>🎬</span>}
                  clips={clips}
                  selectedClipId={selectedClipId}
                  onSelectClip={(c) => setSelectedClipId(c.id)}
                  onReorder={handleClipsReorder}
                  onResizeClip={handleResizeClip}
                  totalDuration={totalDuration}
                  pixelsPerSecond={pixelsPerSecond}
                  height={36}
                />
              </div>
            </div>

            <Divider orientation="left">字幕</Divider>
            {subtitleClips.length === 0 ? (
              <Typography.Text type="secondary">无字幕（分镜无对白）</Typography.Text>
            ) : (
              <List
                size="small"
                dataSource={subtitleClips.slice(0, 10)}
                renderItem={(s) => (
                  <List.Item>
                    <Space>
                      <Tag>{s.start.toFixed(1)}s</Tag>
                      <FileTextOutlined style={{ color: '#888' }} />
                      <Typography.Text>{s.text}</Typography.Text>
                    </Space>
                  </List.Item>
                )}
              />
            )}

            <Divider orientation="left">音频轨</Divider>
            {audioClips.length === 0 ? (
              <Typography.Text type="secondary">无音频（请在资产库添加音频资产）</Typography.Text>
            ) : (
              <List
                size="small"
                dataSource={audioClips}
                renderItem={(a) => (
                  <List.Item>
                    <Space>
                      <SoundOutlined style={{ color: '#888' }} />
                      <Typography.Text>{a.name}</Typography.Text>
                      <Tag color={a.type === 'bgm' ? 'green' : 'blue'}>{a.type === 'bgm' ? 'BGM' : '对白'}</Tag>
                      <Tag>{a.start.toFixed(1)}s</Tag>
                    </Space>
                  </List.Item>
                )}
              />
            )}
          </div>
        )}
      </Card>

      {/* 渲染历史 */}
      <Modal
        title={`渲染历史 · ${project?.title || ''}`}
        open={histOpen}
        onCancel={() => setHistOpen(false)}
        footer={<Button onClick={() => setHistOpen(false)}>关闭</Button>}
        width={680}
      >
        <List
          loading={histLoading}
          dataSource={histRows}
          locale={{ emptyText: '还没有渲染记录，点「渲染导出」生成第一个版本' }}
          renderItem={(v) => (
            <List.Item>
              <List.Item.Meta
                avatar={v.result_path ? (
                  <video src={v.result_path} controls style={{ maxWidth: 200, maxHeight: 110, borderRadius: 6 }} />
                ) : null}
                title={
                  <Space>
                    <Tag color="purple">v{v.version}</Tag>
                    {genLabel(v) ? <Tag color="blue" icon={<RobotOutlined />}>{genLabel(v)}</Tag> : null}
                    {v.result_path && <a href={v.result_path} target="_blank" rel="noreferrer" download><DownloadOutlined /> 下载</a>}
                  </Space>
                }
                description={<span style={{ fontSize: 12, color: '#999' }}>{v.created_at}{v.summary ? ` · ${v.summary}` : ''}</span>}
              />
            </List.Item>
          )}
        />
      </Modal>
    </div>
  );
}
