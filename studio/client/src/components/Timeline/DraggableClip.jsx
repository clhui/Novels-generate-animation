import { useState } from 'react';
import { Typography } from 'antd';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const { Text } = Typography;

/**
 * 可拖拽时间轴片段（排序 + 左右手柄裁剪 + 选中态）
 * Props: { clip, isSelected, onSelect, onResize(id, start, duration), pixelsPerSecond, height }
 */
export default function DraggableClip({ clip, isSelected, onSelect, onResize, pixelsPerSecond, height = 36 }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: clip.id });
  const [resizing, setResizing] = useState(null);

  const dragStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
    position: 'absolute',
    left: (clip.start || 0) * pixelsPerSecond,
    width: Math.max(0.5, clip.duration || 5) * pixelsPerSecond,
    height: '100%',
    background: isSelected ? clip.color : `${clip.color}99`,
    borderRadius: 4,
    display: 'flex',
    alignItems: 'center',
    paddingLeft: 8,
    cursor: isDragging ? 'grabbing' : 'grab',
    border: isSelected ? '2px solid #fff' : '2px solid transparent',
    boxSizing: 'border-box',
    overflow: 'hidden',
    userSelect: 'none',
    zIndex: isDragging ? 5 : 1,
    boxShadow: isDragging ? '0 4px 12px rgba(0,0,0,0.3)' : undefined,
  };

  const handleResizeStart = (e, side) => {
    e.stopPropagation();
    setResizing(side);
    const onMouseMove = (ev) => {
      const delta = ev.movementX / pixelsPerSecond;
      if (side === 'left') {
        const newStart = Math.max(0, (clip.start || 0) + delta);
        const newDuration = (clip.duration || 5) + ((clip.start || 0) - newStart);
        if (newDuration > 0.5) onResize(clip.id, newStart, newDuration);
      } else {
        const newDuration = Math.max(0.5, (clip.duration || 5) + delta);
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
    <div
      ref={setNodeRef}
      style={dragStyle}
      {...attributes}
      {...listeners}
      onClick={(e) => { e.stopPropagation(); onSelect(clip); }}
      title={`${clip.name} (${(clip.duration || 5).toFixed(1)}s)`}
    >
      {/* 左拖拽手柄 */}
      <div
        onMouseDown={(e) => handleResizeStart(e, 'left')}
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', background: 'rgba(255,255,255,0.25)', zIndex: 2 }}
      />
      <Text style={{ color: '#fff', fontSize: 11, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
        {clip.name} ({Math.max(0.5, clip.duration || 5).toFixed(1)}s)
      </Text>
      {/* 右拖拽手柄 */}
      <div
        onMouseDown={(e) => handleResizeStart(e, 'right')}
        style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 6, cursor: 'ew-resize', background: 'rgba(255,255,255,0.25)', zIndex: 2 }}
      />
    </div>
  );
}
