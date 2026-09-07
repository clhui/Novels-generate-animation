import { Space, Tag, Typography } from 'antd';

const { Text } = Typography;

const STYLE_TAG = {
  wh: { color: 'blue', text: '尺寸按 宽×高 注入' },
  aspect_mp: { color: 'purple', text: '尺寸按 宽高比+兆像素 注入' },
  mixed: { color: 'geekblue', text: '尺寸按 宽×高/兆像素 注入' },
  none: { color: 'default', text: '工作流无尺寸字段' },
};

function derive(width, height) {
  const w = Number(width);
  const h = Number(height);
  if (!w || !h) return null;
  const mp = ((w * h) / (1024 * 1024)).toFixed(2).replace(/\.?0+$/, '');
  const r = w / h;
  const ratio = Math.abs(r - 1) < 0.02 ? '1:1'
    : Math.abs(r - 16 / 9) < 0.03 ? '16:9'
      : Math.abs(r - 9 / 16) < 0.03 ? '9:16'
        : Math.abs(r - 4 / 3) < 0.03 ? '4:3'
          : Math.abs(r - 3 / 4) < 0.03 ? '3:4'
            : Math.abs(r - 21 / 9) < 0.05 ? '21:9' : `${w}:${h}`;
  return { w, h, mp, ratio };
}

/**
 * 尺寸消费方式提示：宽/高数值对输入，后端按工作流范式自动扇出
 * （宽×高 或 宽高比+兆像素）。这里展示当前工作流的范式 + 派生预览。
 */
export default function ResolutionHint({ style, width, height }) {
  if (!style || style === 'none') return null;
  const tag = STYLE_TAG[style];
  const d = derive(width, height);
  return (
    <Space size={6} wrap style={{ marginBottom: 8 }}>
      {tag && <Tag color={tag.color} style={{ fontSize: 11 }}>{tag.text}</Tag>}
      {d && (
        <Text type="secondary" style={{ fontSize: 11 }}>
          {d.w}×{d.h} → {d.mp}MP · {d.ratio}
        </Text>
      )}
    </Space>
  );
}
