import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToHorizontalAxis } from '@dnd-kit/modifiers';
import DraggableClip from './DraggableClip';

/**
 * 可排序时间轴轨道
 * Props: { label, icon, clips, selectedClipId, onSelectClip, onReorder, onResizeClip, totalDuration, pixelsPerSecond, height }
 */
export default function TrackRow({
  label, icon, clips, selectedClipId, onSelectClip, onReorder, onResizeClip, totalDuration, pixelsPerSecond, height = 36,
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (active.id !== over?.id) {
      const oldIndex = clips.findIndex((c) => c.id === active.id);
      const newIndex = clips.findIndex((c) => c.id === over?.id);
      if (oldIndex !== -1 && newIndex !== -1) onReorder(oldIndex, newIndex);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid #fafafa', minHeight: height + 12 }}>
      <div style={{ width: 120, flexShrink: 0, padding: '0 12px', fontWeight: 500, fontSize: 12 }}>
        {icon} {label}
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd} modifiers={[restrictToHorizontalAxis]}>
        <SortableContext items={clips.map((c) => c.id)} strategy={horizontalListSortingStrategy}>
          <div style={{ flex: 1, position: 'relative', height, width: Math.max(200, (totalDuration || 5) * pixelsPerSecond) }}>
            {clips.map((clip) => (
              <DraggableClip
                key={clip.id}
                clip={clip}
                isSelected={selectedClipId === clip.id}
                onSelect={onSelectClip}
                onResize={onResizeClip}
                pixelsPerSecond={pixelsPerSecond}
                height={height}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
