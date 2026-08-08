import { useState, useRef, useCallback, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Card, Button, Space, Slider, Select, Typography, Tag, Progress, message, Tooltip, InputNumber, Modal, Input, Popover } from 'antd';
import {
  PlayCircleOutlined, PauseCircleOutlined, StepForwardOutlined, StepBackwardOutlined,
  ExportOutlined, RobotOutlined, DownloadOutlined, UndoOutlined, RedoOutlined,
  DeleteOutlined, ScissorOutlined, DragOutlined, PlusOutlined, EditOutlined,
} from '@ant-design/icons';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { restrictToHorizontalAxis } from '@dnd-kit/modifiers';
import api from '../services/api';

const { Title, Text } = Typography;

const TRANSITIONS = [
  { key: 'none', label: '无' },
  { key: 'fade', label: '淡入淡出' },
  { key: 'dissolve', label: '溶解' },
  { key: 'wipe_left', label: '左划' },
  { key: 'wipe_right', label: '右划' },
  { key: 'zoom_in', label: '放大' },
  { key: 'zoom_out', label: '缩小' },
];

/** 可拖拽时间轴片段 */
function DraggableClip({ clip, isSelected, onClick, onResize, pixelsPerSecond, style }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: clip.id });
  const [resizing, setResizing] = useState(null);

  const dragStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
    position: 'absolute',
    left: clip.start * pixelsPerSecond,
    width: clip.duration * pixelsPerSecond,
    height: '100%',
    background: isSelected ? clip.color : `${clip.color}99`,
    borderRadius: 4,
    display: 'flex',
    alignItems: 'center',
    paddingLeft: 8,
    cursor: 'grab',
    border: isSelected ? '2px solid #fff' : '2px solid transparent',
    overflow: 'hidden',
    userSelect: 'none',
    ...style,
  };

  const handleResizeStart = (e, side) => {
    e.stopPropagation();
    setResizing(side);
    const onMouseMove = (ev) => {
      const delta = ev.movementX / pixelsPerSecond;
      if (side === 'left') {
        const newStart = Math.max(0, clip.start + delta);
        const newDuration = clip.duration + (clip.start - newStart);
        if (newDuration > 0.5) onResize(clip.id, newStart, newDuration);
      } else {
        const newDuration = Math.max(0.5, clip.duration + delta);
        onResize(clip.id, clip.start, newDuration);
      }
    };
    const onMouseUp = () => {
      setResizing(null);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div ref={setNodeRef} style={dragStyle} {...attributes} {...listeners} onClick={(e) => { e.stopPropagation(); onClick(clip); }}>
      {/* 左拖拽手柄 */}
      <div onMouseDown={(e) => handleResizeStart(e, 'left')}
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', background: 'rgba(255,255,255,0.2)', zIndex: 2 }} />
      <Text style={{ color: '#fff', fontSize: 11, whiteSpace: 'nowrap' }}>{clip.name} ({clip.duration.toFixed(1)}s)</Text>
      {/* 右拖拽手柄 */}
      <div onMouseDown={(e) => handleResizeStart(e, 'right')}
        style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', background: 'rgba(255,255,255,0.2)', zIndex: 2 }} />
    </div>
  );
}

/** 时间轴轨道 */
function TrackRow({ label, icon, clips, selectedClip, onSelectClip, onClipsReorder, onResizeClip, totalDuration, pixelsPerSecond, color, height = 36 }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      const oldIndex = clips.findIndex((c) => c.id === active.id);
      const newIndex = clips.findIndex((c) => c.id === over?.id);
      if (oldIndex !== -1 && newIndex !== -1) {
        onClipsReorder(oldIndex, newIndex);
      }
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #fafafa', minHeight: height + 12 }}>
      <div style={{ width: 140, flexShrink: 0, padding: '0 12px', fontWeight: 500, fontSize: 12 }}>
        {icon} {label}
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} modifiers={[restrictToHorizontalAxis]}>
        <SortableContext items={clips.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
          <div style={{ flex: 1, position: 'relative', height, width: totalDuration * pixelsPerSecond }}>
            {clips.map((clip) => (
              <DraggableClip
                key={clip.id}
                clip={clip}
                isSelected={selectedClip?.id === clip.id}
                onClick={onSelectClip}
                onResize={onResizeClip}
                pixelsPerSecond={pixelsPerSecond}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

export default function VideoEditor() {
  const { id } = useParams();

  // 时间轴状态
  const [clips, setClips] = useState([
    { id: 'v1', name: '开场-宇宙全景', start: 0, duration: 5, type: 'video', color: '#1677ff', transition: 'none' },
    { id: 'v2', name: '叶文洁特写', start: 5, duration: 4, type: 'video', color: '#1677ff', transition: 'fade' },
    { id: 'v3', name: '三体世界', start: 9, duration: 6, type: 'video', color: '#1677ff', transition: 'dissolve' },
  ]);
  const [audioClips, setAudioClips] = useState([
    { id: 'a1', name: '旁白-叶文洁', start: 0, duration: 9, type: 'dialogue', color: '#52c41a' },
    { id: 'a2', name: 'BGM-悬疑', start: 0, duration: 15, type: 'bgm', color: '#eb2f96' },
  ]);
  const [subtitleClips, setSubtitleClips] = useState([
    { id: 's1', text: '这是人类的落日...', start: 2, duration: 3, color: '#fa8c16' },
    { id: 's2', text: '叶文洁按下了发射按钮', start: 7, duration: 3, color: '#fa8c16' },
  ]);

  // UI 状态
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [selectedClip, setSelectedClip] = useState(null);
  const [composing, setComposing] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [subtitleEditOpen, setSubtitleEditOpen] = useState(false);
  const [editingSubtitle, setEditingSubtitle] = useState(null);
  const playTimer = useRef(null);

  const pixelsPerSecond = 80 * zoom;

  const totalDuration = Math.max(
    ...clips.map((c) => c.start + c.duration),
    ...audioClips.map((a) => a.start + a.duration),
    15
  );

  // 播放动画
  useEffect(() => {
    if (isPlaying) {
      playTimer.current = setInterval(() => {
        setCurrentTime((t) => {
          if (t >= totalDuration) { setIsPlaying(false); return totalDuration; }
          return t + 0.1;
        });
      }, 100);
    } else {
      clearInterval(playTimer.current);
    }
    return () => clearInterval(playTimer.current);
  }, [isPlaying, totalDuration]);

  // 拖拽排序
  const handleClipsReorder = (oldIndex, newIndex) => {
    setClips((prev) => {
      const arr = [...prev];
      const [removed] = arr.splice(oldIndex, 1);
      arr.splice(newIndex, 0, removed);
      // 重新计算 start 时间
      let time = 0;
      return arr.map((c) => {
        const clip = { ...c, start: time };
        time += clip.duration;
        return clip;
      });
    });
  };

  // 缩放手柄调整
  const handleResizeClip = (clipId, newStart, newDuration) => {
    setClips((prev) =>
      prev.map((c) => (c.id === clipId ? { ...c, start: newStart, duration: newDuration } : c))
    );
  };

  // 删除片段
  const handleDeleteClip = () => {
    if (!selectedClip) return;
    setClips((prev) => prev.filter((c) => c.id !== selectedClip.id));
    setAudioClips((prev) => prev.filter((c) => c.id !== selectedClip.id));
    setSubtitleClips((prev) => prev.filter((c) => c.id !== selectedClip.id));
    setSelectedClip(null);
  };

  // 转场应用
  const handleTransitionChange = (transition) => {
    if (!selectedClip) return;
    setClips((prev) =>
      prev.map((c) => (c.id === selectedClip.id ? { ...c, transition } : c))
    );
    setSelectedClip((s) => s && { ...s, transition });
  };

  // 字幕编辑
  const handleEditSubtitle = (clip) => {
    setEditingSubtitle(clip);
    setSubtitleEditOpen(true);
  };
  const handleSaveSubtitle = (text, startT, dur) => {
    setSubtitleClips((prev) =>
      prev.map((s) =>
        s.id === editingSubtitle.id ? { ...s, text, start: startT, duration: dur } : s
      )
    );
    setSubtitleEditOpen(false);
  };

  // AI 自动合成
  const handleAutoCompose = async () => {
    setComposing(true);
    try {
      const res = await api.post('/api/video/compose', { projectId: id });
      if (res.data.clips) setClips(res.data.clips);
      if (res.data.audio) setAudioClips(res.data.audio);
      if (res.data.subtitles) setSubtitleClips(res.data.subtitles);
      message.success('AI 排版完成');
    } catch { message.error('失败'); }
    finally { setComposing(false); }
  };

  // 导出渲染
  const handleExport = async () => {
    setRendering(true); setRenderProgress(0);
    try {
      const res = await api.post('/api/video/render', { projectId: id, clips, audioClips, subtitleClips });
      const taskId = res.data.taskId;
      const poll = setInterval(async () => {
        const status = await api.get(`/api/video/render/${taskId}`);
        setRenderProgress(status.data.progress || 0);
        if (status.data.status === 'done') { clearInterval(poll); setRendering(false); window.open(status.data.downloadUrl, '_blank'); message.success('导出完成'); }
        else if (status.data.status === 'error') { clearInterval(poll); setRendering(false); message.error(status.data.error); }
      }, 1000);
    } catch { setRendering(false); message.error('导出失败'); }
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* 顶部工具栏 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #f0f0f0', background: '#fff' }}>
        <Space>
          <Title level={4} style={{ margin: 0 }}>视频编辑器</Title>
          <Tag>{formatTime(currentTime)} / {formatTime(totalDuration)}</Tag>
        </Space>
        <Space>
          <Button icon={<UndoOutlined />} size="small" />
          <Button icon={<RedoOutlined />} size="small" />
          <Button icon={<RobotOutlined />} onClick={handleAutoCompose} loading={composing}>AI 合成</Button>
          <Button type="primary" icon={<DownloadOutlined />} onClick={handleExport} loading={rendering}>导出 MP4</Button>
        </Space>
      </div>

      {/* 预览 */}
      <div style={{ flex: 1, background: '#1a1a1a', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', minHeight: 250 }}>
        <div style={{ width: '80%', maxWidth: 960, aspectRatio: '16/9', background: '#000', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#444', fontSize: 48 }}>
          <PlayCircleOutlined style={{ opacity: 0.25 }} />
        </div>
        <div style={{ position: 'absolute', bottom: 16, display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(0,0,0,0.65)', padding: '8px 16px', borderRadius: 20 }}>
          <Button type="text" icon={<StepBackwardOutlined />} style={{ color: '#fff' }} onClick={() => setCurrentTime(Math.max(0, currentTime - 5))} />
          <Button type="text" icon={isPlaying ? <PauseCircleOutlined style={{ fontSize: 28 }} /> : <PlayCircleOutlined style={{ fontSize: 28 }} />} style={{ color: '#fff' }} onClick={() => setIsPlaying(!isPlaying)} />
          <Button type="text" icon={<StepForwardOutlined />} style={{ color: '#fff' }} onClick={() => setCurrentTime(Math.min(totalDuration, currentTime + 5))} />
          <Slider style={{ width: 200, margin: 0 }} min={0} max={totalDuration} step={0.1} value={currentTime} onChange={setCurrentTime} tooltip={{ formatter: formatTime }} />
          <Text style={{ color: '#fff', fontSize: 12, whiteSpace: 'nowrap' }}>{formatTime(currentTime)}</Text>
        </div>
      </div>

      {/* 渲染进度 */}
      {rendering && (
        <div style={{ padding: '8px 16px', background: '#fff', borderBottom: '1px solid #f0f0f0' }}>
          <Space><Text>渲染中...</Text><Progress percent={renderProgress} size="small" style={{ width: 200 }} /></Space>
        </div>
      )}

      {/* 选中片段工具栏 */}
      {selectedClip && (
        <div style={{ padding: '8px 16px', background: '#fafafa', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 12 }}>
          <Text strong>{selectedClip.name}</Text>
          <span style={{ color: '#999', fontSize: 12 }}>起始: {selectedClip.start.toFixed(1)}s 时长: {selectedClip.duration.toFixed(1)}s</span>
          {selectedClip.type === 'video' && (
            <Select size="small" value={selectedClip.transition || 'none'} onChange={handleTransitionChange}
              options={TRANSITIONS.map((t) => ({ label: t.label, value: t.key }))}
              style={{ width: 110 }} placeholder="转场" />
          )}
          {selectedClip.type === 'subtitle' && (
            <Button size="small" icon={<EditOutlined />} onClick={() => handleEditSubtitle(selectedClip)}>编辑字幕</Button>
          )}
          <Button size="small" danger icon={<DeleteOutlined />} onClick={handleDeleteClip}>删除</Button>
        </div>
      )}

      {/* 时间轴 */}
      <div style={{ background: '#fff', borderTop: '2px solid #1677ff', padding: '8px 0 0 0', height: 220, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', padding: '0 16px 8px', borderBottom: '1px solid #f0f0f0' }}>
          <Space style={{ width: 140, flexShrink: 0 }}>
            {[0.5, 1, 2].map((z) => (
              <Button key={z} size="small" type={zoom === z ? 'primary' : 'default'} onClick={() => setZoom(z)}>{z}x</Button>
            ))}
          </Space>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <div style={{ display: 'flex', width: totalDuration * pixelsPerSecond }}>
              {Array.from({ length: Math.ceil(totalDuration) + 1 }, (_, i) => (
                <div key={i} style={{ width: pixelsPerSecond, fontSize: 10, color: '#999', borderLeft: i > 0 ? '1px solid #f0f0f0' : 'none', paddingLeft: 2 }}>{formatTime(i)}</div>
              ))}
            </div>
          </div>
        </div>

        <div className="timeline-scroll" style={{ flex: 1, overflow: 'auto' }}>
          <TrackRow label="视频轨道" icon={<span>🎬</span>} clips={clips} selectedClip={selectedClip}
            onSelectClip={setSelectedClip} onClipsReorder={handleClipsReorder} onResizeClip={handleResizeClip}
            totalDuration={totalDuration} pixelsPerSecond={pixelsPerSecond} color="#1677ff" height={36} />
          <TrackRow label="音频轨道" icon={<span>🎵</span>} clips={audioClips} selectedClip={selectedClip}
            onSelectClip={setSelectedClip} onClipsReorder={(a, b) => setAudioClips((p) => { const arr = [...p]; [arr[a], arr[b]] = [arr[b], arr[a]]; return arr; })}
            onResizeClip={(id, start, dur) => setAudioClips((p) => p.map((c) => c.id === id ? { ...c, start, duration: dur } : c))}
            totalDuration={totalDuration} pixelsPerSecond={pixelsPerSecond} color="#52c41a" height={30} />
          <TrackRow label="字幕轨道" icon={<span>💬</span>} clips={subtitleClips} selectedClip={selectedClip}
            onSelectClip={setSelectedClip} onClipsReorder={(a, b) => setSubtitleClips((p) => { const arr = [...p]; [arr[a], arr[b]] = [arr[b], arr[a]]; return arr; })}
            onResizeClip={(id, start, dur) => setSubtitleClips((p) => p.map((c) => c.id === id ? { ...c, start, duration: dur } : c))}
            totalDuration={totalDuration} pixelsPerSecond={pixelsPerSecond} color="#fa8c16" height={28} />
        </div>
      </div>

      {/* 字幕编辑弹窗 */}
      <Modal title="编辑字幕" open={subtitleEditOpen} onOk={() => {
        const text = document.getElementById('subtitle-edit-text')?.value || '';
        const s = parseFloat(document.getElementById('subtitle-edit-start')?.value || '0');
        const d = parseFloat(document.getElementById('subtitle-edit-dur')?.value || '3');
        handleSaveSubtitle(text, s, d);
      }} onCancel={() => setSubtitleEditOpen(false)} okText="保存">
        <Space direction="vertical" style={{ width: '100%' }}>
          <label>字幕文本</label>
          <Input id="subtitle-edit-text" defaultValue={editingSubtitle?.text} />
          <Space>
            <label>起始(秒): </label><InputNumber id="subtitle-edit-start" defaultValue={editingSubtitle?.start} step={0.1} style={{ width: 90 }} />
            <label>时长(秒): </label><InputNumber id="subtitle-edit-dur" defaultValue={editingSubtitle?.duration} step={0.1} style={{ width: 90 }} />
          </Space>
        </Space>
      </Modal>
    </div>
  );
}
