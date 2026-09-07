import { useEffect, useState, useCallback } from 'react';
import { Select, Tag, Empty } from 'antd';
import { assetApi } from '../services/studioApi';

// 各媒体类型允许的资产 type（与后端 stageRefMedia 的 REF2VA_IMAGE_TYPES 对齐）
const MEDIA_TYPE_MAP = {
  image: ['character', 'scene', 'prop', 'costume', 'frame'],
  video: ['video'],
  audio: ['audio'],
};

const MEDIA_TYPE_LABEL = { image: '图片', video: '视频', audio: '音频' };

/**
 * 从项目资产库选择参考媒体（图片/视频/音频）。
 * - assetApi.list 取项目全量资产，客户端按 mediaType 过滤 + status/file_path 校验
 * - 图片来自多个资产类型（角色/场景/道具/服装/分镜帧），故不过滤 type 参数
 * - Select options 带缩略图；mode="multiple" 支持多选（参考生视频用）
 * @param {{projectId: string, mediaType: 'image'|'video'|'audio', value?: string[],
 *          onChange?: (ids: string[]) => void, maxCount?: number, placeholder?: string,
 *          valueMode?: 'id'|'file'}} props  valueMode='file' 时 value/onChange 传资产 file_path（/uploads/xxx）而非 id
 */
export default function MediaAssetPicker({ projectId, mediaType = 'image', value, onChange, maxCount = 3, placeholder, valueMode = 'id' }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const valKey = valueMode === 'file' ? 'file_path' : 'id';

  const load = useCallback(async () => {
    if (!projectId) { setAssets([]); return; }
    setLoading(true);
    try {
      const list = await assetApi.list(projectId);
      const allowed = MEDIA_TYPE_MAP[mediaType] || [];
      const filtered = (list || []).filter((a) =>
        allowed.includes(a.type) && a.status === 'completed' && !!a.file_path
      );
      setAssets(filtered);
    } catch (e) {
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [projectId, mediaType]);

  useEffect(() => { load(); }, [load]);

  const options = assets.map((a) => ({
    value: a[valKey],
    label: (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: 360 }}>
        {mediaType === 'image' ? (
          <img
            src={a.thumb_path || a.file_path}
            alt={a.name}
            style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4, background: '#f5f5f5', flexShrink: 0 }}
            onError={(e) => { e.target.style.visibility = 'hidden'; }}
          />
        ) : (
          <Tag color={mediaType === 'video' ? 'blue' : 'green'} style={{ margin: 0 }}>{MEDIA_TYPE_LABEL[mediaType]}</Tag>
        )}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
      </div>
    ),
  }));

  return (
    <Select
      mode="multiple"
      allowClear
      showSearch
      optionFilterProp="label"
      loading={loading}
      placeholder={placeholder || `从资产库选择${MEDIA_TYPE_LABEL[mediaType]}（最多 ${maxCount} 个）`}
      value={value || []}
      onChange={onChange}
      options={options}
      maxCount={maxCount}
      style={{ width: '100%', minWidth: 220 }}
      popupMatchSelectWidth={false}
      notFoundContent={loading ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="加载中" /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={`暂无可用${MEDIA_TYPE_LABEL[mediaType]}资产`} />}
      dropdownRender={(menu) => <div style={{ minWidth: 360, maxWidth: 420 }}>{menu}</div>}
    />
  );
}
