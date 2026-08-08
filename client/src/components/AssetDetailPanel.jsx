import { useState } from 'react';
import { Card, Button, Space, Tag, Typography, Image, Descriptions, Divider, message, Popconfirm, Tooltip } from 'antd';
import {
  EditOutlined, ReloadOutlined, ExportOutlined, DeleteOutlined, CloseOutlined,
  SoundOutlined, PlayCircleOutlined,
} from '@ant-design/icons';
import api from '../services/api';
import useAssetStore from '../stores/assetStore';

const { Title, Text, Paragraph } = Typography;

const TYPE_LABELS = {
  character: { label: '角色', color: '#1677ff' },
  scene: { label: '场景', color: '#52c41a' },
  prop: { label: '道具', color: '#fa8c16' },
  costume: { label: '服装', color: '#722ed1' },
  audio: { label: '音频', color: '#eb2f96' },
  storyboard: { label: '分镜', color: '#13c2c2' },
};

export default function AssetDetailPanel({ asset, projectId, onEdit, onClose }) {
  const [regenerating, setRegenerating] = useState(false);
  const { deleteAsset } = useAssetStore();

  if (!asset) return null;

  const typeDef = TYPE_LABELS[asset.type] || { label: asset.type, color: 'default' };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await api.post(`/api/projects/${projectId}/assets/${asset.id}/regenerate`);
      message.success('已提交重新生成');
    } catch {
      message.error('重新生成失败');
    } finally {
      setRegenerating(false);
    }
  };

  const handlePlayAudio = () => {
    if (asset.file_path) {
      const audio = new Audio(asset.file_path);
      audio.play().catch(() => message.warning('无法播放音频'));
    }
  };

  return (
    <Card
      style={{ marginTop: 16, borderRadius: 8 }}
      title={
        <Space>
          <Tag color={typeDef.color}>{typeDef.label}</Tag>
          <Text strong style={{ fontSize: 16 }}>{asset.name}</Text>
        </Space>
      }
      extra={
        <Space>
          <Tooltip title="编辑">
            <Button type="text" icon={<EditOutlined />} onClick={() => onEdit?.(asset)} />
          </Tooltip>
          <Tooltip title="重新生成">
            <Button type="text" icon={<ReloadOutlined />} loading={regenerating} onClick={handleRegenerate} />
          </Tooltip>
          {asset.type === 'audio' && asset.file_path && (
            <Tooltip title="播放">
              <Button type="text" icon={<PlayCircleOutlined />} onClick={handlePlayAudio} />
            </Tooltip>
          )}
          <Tooltip title="导出">
            <Button type="text" icon={<ExportOutlined />} />
          </Tooltip>
          <Popconfirm title="确认删除？" onConfirm={() => deleteAsset(projectId, asset.id)}>
            <Tooltip title="删除">
              <Button type="text" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
          <Tooltip title="关闭">
            <Button type="text" icon={<CloseOutlined />} onClick={onClose} />
          </Tooltip>
        </Space>
      }
    >
      <div style={{ display: 'flex', gap: 24 }}>
        {/* 预览 */}
        {asset.file_path && (
          <div style={{ flexShrink: 0 }}>
            {asset.type === 'audio' ? (
              <div style={{ width: 200, height: 200, background: '#fafafa', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <SoundOutlined style={{ fontSize: 48, color: typeDef.color }} />
              </div>
            ) : (
              <Image
                src={asset.file_path}
                width={280}
                style={{ borderRadius: 8, maxHeight: 400, objectFit: 'cover' }}
                fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
              />
            )}
          </div>
        )}

        {/* 信息 */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <Descriptions column={1} size="small" labelStyle={{ width: 80, color: '#999' }}>
            {asset.description && (
              <Descriptions.Item label="描述">{asset.description}</Descriptions.Item>
            )}

            {asset.prompt && (
              <Descriptions.Item label="提示词">
                <Paragraph copyable style={{ margin: 0, fontSize: 12, padding: 8, background: '#fafafa', borderRadius: 4, maxHeight: 120, overflow: 'auto' }}>
                  {asset.prompt}
                </Paragraph>
              </Descriptions.Item>
            )}

            {asset.type === 'character' && (
              <>
                {asset.appearance_prompt && (
                  <Descriptions.Item label="外貌">
                    <Text style={{ fontSize: 12 }}>{asset.appearance_prompt}</Text>
                  </Descriptions.Item>
                )}
                {asset.personality_prompt && (
                  <Descriptions.Item label="性格">
                    <Text style={{ fontSize: 12 }}>{asset.personality_prompt}</Text>
                  </Descriptions.Item>
                )}
                {asset.voice_prompt && (
                  <Descriptions.Item label="语音">
                    <Text style={{ fontSize: 12 }}>{asset.voice_prompt}</Text>
                  </Descriptions.Item>
                )}
                {asset.costume_prompt && (
                  <Descriptions.Item label="服装">
                    <Text style={{ fontSize: 12 }}>{asset.costume_prompt}</Text>
                  </Descriptions.Item>
                )}
              </>
            )}

            {asset.type === 'scene' && (
              <>
                {asset.scene_overview_prompt && (
                  <Descriptions.Item label="全景">
                    <Text style={{ fontSize: 12 }}>{asset.scene_overview_prompt}</Text>
                  </Descriptions.Item>
                )}
                {asset.scene_objects_prompt && (
                  <Descriptions.Item label="物件">
                    <Text style={{ fontSize: 12 }}>{asset.scene_objects_prompt}</Text>
                  </Descriptions.Item>
                )}
              </>
            )}

            {asset.sub_type && (
              <Descriptions.Item label="子类型">
                <Tag>{asset.sub_type}</Tag>
              </Descriptions.Item>
            )}

            {asset.tags && asset.tags.length > 0 && (
              <Descriptions.Item label="标签">
                <Space size={4} wrap>
                  {asset.tags.map((t) => <Tag key={t}>{t}</Tag>)}
                </Space>
              </Descriptions.Item>
            )}

            <Descriptions.Item label="创建时间">
              {asset.created_at ? new Date(asset.created_at).toLocaleString('zh-CN') : '-'}
            </Descriptions.Item>
          </Descriptions>
        </div>
      </div>
    </Card>
  );
}
