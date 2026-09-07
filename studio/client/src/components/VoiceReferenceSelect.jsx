import { useEffect, useState } from 'react';
import { Select, Button, Space, Tooltip, Spin, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { voiceReferenceApi } from '../services/studioApi';

const { Text } = Typography;

// 模块级缓存：弹窗反复开关不重复拉取（刷新按钮强制拉取）
let listCache = null;

/**
 * 参考音色下拉框：读 ComfyUI input/exampleAudio 的音频列表（含每个音色的介绍），
 * 给角色适配音色时挑一个；选项两行展示「名称 + 介绍」，支持按介绍搜索，选中后可试听。
 * 想加新音色：把音频放进 ComfyUI 的 input/exampleAudio 目录后点「刷新」。
 */
export default function VoiceReferenceSelect({ value, onChange }) {
  const [items, setItems] = useState(listCache?.items || []);
  const [loading, setLoading] = useState(false);

  const load = (force = false) => {
    if (listCache && !force) { setItems(listCache.items); return; }
    setLoading(true);
    voiceReferenceApi.list()
      .then((d) => { listCache = { items: d?.items || [] }; setItems(listCache.items); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const selected = (items || []).find((it) => it.file === value);

  return (
    <Space size={6} wrap>
      <Select
        showSearch
        allowClear
        value={value || undefined}
        placeholder="从参考音色库选一个（可搜介绍：御姐 / 温柔 / 胡桃…）"
        style={{ minWidth: 360, maxWidth: '100%' }}
        loading={loading}
        notFoundContent={loading ? <Spin size="small" /> : (listCache ? '暂无参考音色' : '加载失败，点刷新重试')}
        optionLabelProp="name"
        filterOption={(input, option) => String(option?.search || '').toLowerCase().includes(input.toLowerCase())}
        onChange={(v) => onChange?.((items || []).find((it) => it.file === v) || null)}
        options={(items || []).map((it) => ({
          value: it.file,
          name: it.name,
          search: `${it.name} ${it.intro}`,
          label: (
            <div style={{ lineHeight: 1.4, padding: '2px 0' }}>
              <div><Text strong>{it.name}</Text></div>
              <div style={{ fontSize: 11, color: '#999' }}>{it.intro}</div>
            </div>
          ),
        }))}
      />
      {selected && (
        <audio
          src={voiceReferenceApi.audioUrl(selected.file)}
          controls
          preload="none"
          style={{ height: 32, maxWidth: 220 }}
          title={`试听：${selected.name}`}
        />
      )}
      <Tooltip title="刷新列表（新放入 ComfyUI input/exampleAudio 的音频会出现在这里）">
        <Button size="small" icon={<ReloadOutlined />} loading={loading} onClick={() => { listCache = null; load(true); }} />
      </Tooltip>
    </Space>
  );
}
