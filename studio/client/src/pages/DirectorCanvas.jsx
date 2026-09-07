import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  addEdge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Card, Tag, Typography, Button, Space, Spin, Image, Tooltip, Badge, Empty, message,
} from 'antd';
import {
  ThunderboltOutlined, AudioOutlined, ReloadOutlined, ExpandOutlined,
} from '@ant-design/icons';
import { assetApi, projectApi, pipelineApi, apiConfigApi } from '../services/studioApi';
import useWebSocket from '../hooks/useWebSocket';
import GenerationParamsModal from '../components/GenerationParamsModal';
import AssetGenerateModal from '../components/AssetGenerateModal';

const NODE_W = 180;

// ============ 节点类型 ============

function AssetNode({ data }) {
  const { kind, label, thumb, status, onGenerate, generating, onVoice, sub } = data;
  const colorMap = { character: '#722ed1', scene: '#1677ff', prop: '#fa8c16', costume: '#13c2c2', audio: '#52c41a' };
  const border = colorMap[kind] || '#666';
  return (
    <div style={{ width: NODE_W, background: '#1e1e1e', border: `1px solid ${border}`, borderRadius: 10, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,.35)' }}>
      <Handle type="target" position={Position.Left} style={{ background: border }} />
      <div style={{ padding: 8, display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,.04)' }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: border, flexShrink: 0 }} />
        <Typography.Text style={{ color: '#fff', fontSize: 13, fontWeight: 600 }} ellipsis>{label}</Typography.Text>
      </div>
      <div style={{ padding: 8 }}>
        {thumb ? (
          <Image src={thumb} width="100%" height={90} style={{ objectFit: 'cover', borderRadius: 6, background: '#111' }} preview={false} />
        ) : (
          <div style={{ width: '100%', height: 90, borderRadius: 6, background: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#555', fontSize: 22 }}>
            {kind === 'audio' ? '🎙' : '🖼'}
          </div>
        )}
      </div>
      <div style={{ padding: '0 8px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
        <Tag color={status === 'completed' ? 'success' : status === 'generating' ? 'processing' : status === 'failed' ? 'error' : 'default'} style={{ margin: 0, fontSize: 11 }}>
          {status === 'completed' ? '完成' : status === 'generating' ? '生成中' : status === 'failed' ? '失败' : '待生成'}
        </Tag>
        <Space size={4}>
          {kind !== 'audio' && onGenerate && (
            <Tooltip title={thumb ? '重新生成' : '生成'}>
              <Button size="small" type="primary" ghost icon={<ThunderboltOutlined />} loading={generating} onClick={() => onGenerate(data)} />
            </Tooltip>
          )}
          {kind === 'audio' && onVoice && (
            <Tooltip title={thumb ? '重新配音' : '配音'}>
              <Button size="small" type="primary" ghost icon={<AudioOutlined />} loading={generating} onClick={() => onVoice(data)} />
            </Tooltip>
          )}
        </Space>
      </div>
      <Handle type="source" position={Position.Right} style={{ background: border }} />
    </div>
  );
}

function EpisodeNode({ data }) {
  const { label, sub, scenes, borderColor = '#fa8c16' } = data;
  return (
    <div style={{ width: NODE_W, background: '#1a1a2e', border: `1px solid ${borderColor}`, borderRadius: 10, padding: 10, boxShadow: '0 2px 8px rgba(0,0,0,.35)' }}>
      <Handle type="target" position={Position.Left} style={{ background: borderColor }} />
      <Typography.Text strong style={{ color: '#fff', fontSize: 13 }}>{label}</Typography.Text>
      {sub && <div style={{ color: '#aaa', fontSize: 11, marginTop: 2 }}>{sub}</div>}
      {typeof scenes === 'number' && (
        <div style={{ marginTop: 6 }}>
          <Tag color="orange" style={{ fontSize: 11 }}>{scenes} 个分镜</Tag>
        </div>
      )}
      <Handle type="source" position={Position.Right} style={{ background: borderColor }} />
    </div>
  );
}

function SceneNode({ data }) {
  const { label, thumb, status, onGenerate, generating, sub, borderColor = '#1677ff' } = data;
  return (
    <div style={{ width: NODE_W, background: '#10223a', border: `1px solid ${borderColor}`, borderRadius: 10, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,.35)' }}>
      <Handle type="target" position={Position.Left} style={{ background: borderColor }} />
      <div style={{ padding: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: borderColor, flexShrink: 0 }} />
        <Typography.Text style={{ color: '#fff', fontSize: 12, fontWeight: 600 }} ellipsis>{label}</Typography.Text>
      </div>
      <div style={{ padding: 8 }}>
        {thumb ? (
          <Image src={thumb} width="100%" height={70} style={{ objectFit: 'cover', borderRadius: 6, background: '#000' }} preview={false} />
        ) : (
          <div style={{ width: '100%', height: 70, borderRadius: 6, background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#446', fontSize: 20 }}>🎞</div>
        )}
      </div>
      <div style={{ padding: '0 8px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tag color={status === 'completed' ? 'success' : status === 'generating' ? 'processing' : status === 'failed' ? 'error' : 'default'} style={{ margin: 0, fontSize: 11 }}>
          {status === 'completed' ? '完成' : status === 'generating' ? '生成中' : status === 'failed' ? '失败' : '待生成'}
        </Tag>
        {onGenerate && (
          <Tooltip title="生成画面">
            <Button size="small" type="primary" ghost icon={<ThunderboltOutlined />} loading={generating} onClick={() => onGenerate(data)} />
          </Tooltip>
        )}
      </div>
      <Handle type="source" position={Position.Right} style={{ background: borderColor }} />
    </div>
  );
}

const nodeTypes = { asset: AssetNode, episode: EpisodeNode, scene: SceneNode };

// ============ 主页面 ============

export default function DirectorCanvas() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState(null);
  const [assets, setAssets] = useState([]);
  const [episodes, setEpisodes] = useState([]);
  const [scenes, setScenes] = useState([]);
  const [generating, setGenerating] = useState({});
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [assetModal, setAssetModal] = useState(null); // { asset, mode } 资产生成/配音确认弹窗
  const [modalConfigs, setModalConfigs] = useState([]);
  const [modalEffective, setModalEffective] = useState([]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const { connected, latestFor } = useWebSocket(['asset-progress']);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, a, e, s] = await Promise.all([
        projectApi.get(id),
        assetApi.list(id),
        projectApi.episodes(id),
        projectApi.scenes(id),
      ]);
      setProject(p);
      setAssets(a || []);
      setEpisodes(e || []);
      setScenes(s || []);
    } catch (err) {
      console.error('[Canvas] load failed', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // WS 资产生成进度
  useEffect(() => {
    const latest = latestFor(id, 'asset-progress');
    if (!latest) return;
    setGenerating((prev) => {
      const next = { ...prev, [latest.assetId]: latest };
      if (latest.progress >= 100) delete next[latest.assetId];
      return next;
    });
    if (latest.progress >= 100) load();
  }, [latestFor, id, load]);

  // ===== 生成动作 =====
  // 打开资产生成/配音确认弹窗（mode 由资产类型决定：image 立绘/画面，voice 配音）
  const openAssetGenerate = useCallback(async (data, mode) => {
    const asset = (assets || []).find((a) => a.id === data.assetId) || { id: data.assetId, name: data.label, type: mode === 'voice' ? 'audio' : data.kind };
    try {
      const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
      setModalConfigs(list || []);
      setModalEffective(eff || []);
    } catch (e) {
      message.warning(e.message || '读取配置失败');
    }
    setAssetModal({ asset, mode });
  }, [assets]);

  const onGenerateAsset = useCallback((data) => openAssetGenerate(data, 'image'), [openAssetGenerate]);
  const onVoiceAsset = useCallback((data) => openAssetGenerate(data, 'voice'), [openAssetGenerate]);

  const confirmAssetGenerate = useCallback(async (payload, saveAsDefault) => {
    const { asset, mode } = assetModal || {};
    const assetId = asset?.id;
    if (!assetId) return;
    setGenerating((prev) => ({ ...prev, [assetId]: { progress: 5 } }));
    try {
      const body = { ...payload, saveAsDefault };
      await (mode === 'voice' ? assetApi.generateVoice(assetId, body) : assetApi.generate(assetId, body));
      setAssetModal(null);
    } catch (e) {
      setGenerating((prev) => { const n = { ...prev }; delete n[assetId]; return n; });
    }
  }, [assetModal]);

  const onGenerateScene = useCallback(async () => {
    // 分镜批量生成先弹参数设置框，确认后再走 pipeline generation 步骤
    setGenModalOpen(true);
  }, []);

  // ===== 编排节点图 =====
  const layout = useMemo(() => {
    if (!project) return { nodes: [], edges: [] };

    const chars = assets.filter((a) => a.type === 'character');
    const sceneAssets = assets.filter((a) => a.type === 'scene');
    const audioAssets = assets.filter((a) => a.type === 'audio');

    const outNodes = [];
    const outEdges = [];

    let y = 0;
    const xLeft = 0;
    const xEpisodes = 380;
    const xScenes = 820;

    // 左侧：角色 / 场景资产 / 音频
    const leftCols = [
      { items: chars, kind: 'character', label: '角色' },
      { items: sceneAssets, kind: 'scene', label: '场景资产' },
      { items: audioAssets, kind: 'audio', label: '音频' },
    ];
    for (const col of leftCols) {
      col.items.forEach((a, i) => {
        outNodes.push({
          id: `asset_${a.id}`,
          type: 'asset',
          position: { x: xLeft, y },
          data: {
            kind: a.type,
            assetId: a.id,
            label: a.name,
            thumb: a.file_path,
            status: a.status,
            sub: a.description,
            onGenerate: onGenerateAsset,
            onVoice: onVoiceAsset,
            generating: !!generating[a.id],
          },
        });
        y += 170;
      });
    }

    // 中间：剧集
    const epY = 0;
    episodes.forEach((ep, i) => {
      outNodes.push({
        id: `ep_${ep.id}`,
        type: 'episode',
        position: { x: xEpisodes, y: epY + i * 150 },
        data: { label: `${ep.episode_number}. ${ep.title}`, sub: ep.summary, scenes: scenes.filter((s) => s.episode_id === ep.id).length },
      });
    });

    // 右侧：分镜
    const sceneY = 0;
    scenes.forEach((s, i) => {
      outNodes.push({
        id: `scene_${s.id}`,
        type: 'scene',
        position: { x: xScenes, y: sceneY + i * 130 },
        data: {
          label: s.title || `分镜 ${s.scene_number}`,
          thumb: s.image_path,
          status: s.status,
          onGenerate: onGenerateScene,
          generating: !!generating.sceneBatch,
        },
      });
      if (s.episode_id) outEdges.push({ id: `e_${s.episode_id}_${s.id}`, source: `ep_${s.episode_id}`, target: `scene_${s.id}`, animated: false, style: { stroke: '#3a3a55' } });
    });

    // 角色 → 场景资产 连线（简单：按 index 对应）
    chars.forEach((c, i) => {
      const target = sceneAssets[i] || sceneAssets[0];
      if (target) outEdges.push({ id: `c_${c.id}_${target.id}`, source: `asset_${c.id}`, target: `asset_${target.id}`, style: { stroke: '#722ed1', strokeDasharray: '4 3' } });
    });

    return { nodes: outNodes, edges: outEdges };
  }, [project, assets, episodes, scenes, generating, onGenerateAsset, onVoiceAsset, onGenerateScene]);

  useEffect(() => {
    if (layout.nodes.length) {
      setNodes(layout.nodes);
      setEdges(layout.edges);
    }
  }, [layout, setNodes, setEdges]);

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  return (
    <div style={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
      <Card
        size="small"
        title={<Space>
          <ExpandOutlined style={{ color: '#722ed1' }} />
          <Typography.Text strong>导演画板</Typography.Text>
          <Tag color="purple">{project?.title}</Tag>
          {!connected && <Tag color="orange">进度推送未连接</Tag>}
        </Space>}
        extra={<Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
        </Space>}
        style={{ marginBottom: 8 }}
      />
      <div style={{ flex: 1, border: '1px solid #333', borderRadius: 8, overflow: 'hidden', background: '#0d0d12' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.2}
          maxZoom={1.5}
          proOptions={{ hideAttribution: true }}
          nodesConnectable={false}
          colorMode="dark"
        >
          <Background variant="dots" gap={24} size={1} color="#333" />
          <Controls />
          <MiniMap
            nodeColor={(n) => (n.data?.status === 'completed' ? '#1677ff' : n.data?.kind === 'character' ? '#722ed1' : '#333')}
            style={{ background: '#111' }}
          />
        </ReactFlow>
      </div>
      <div style={{ marginTop: 6, color: '#888', fontSize: 12 }}>
        提示：拖拽节点调整布局 · 滚轮缩放 · 点击节点上的 ⚡ 按钮执行生成 · 连线表示关系（角色↔场景、分镜→剧集）
      </div>

      <GenerationParamsModal
        mode="generation"
        open={genModalOpen}
        projectId={id}
        onClose={() => setGenModalOpen(false)}
        onConfirm={async (params, saveAsDefault) => {
          setGenModalOpen(false);
          setGenerating((prev) => ({ ...prev, sceneBatch: { progress: 5 } }));
          try {
            await pipelineApi.runStep(id, 'generation', { params, saveAsDefault });
            load();
          } catch (e) {
            message.error(e.message || '启动步骤失败');
          } finally {
            setGenerating((prev) => { const n = { ...prev }; delete n.sceneBatch; return n; });
          }
        }}
      />

      {/* 资产生成 / 配音确认弹窗（⚡ 图片、🎙 配音） */}
      <AssetGenerateModal
        open={!!assetModal}
        onClose={() => setAssetModal(null)}
        onConfirm={confirmAssetGenerate}
        configs={modalConfigs}
        effective={modalEffective}
        asset={assetModal?.asset || null}
        mode={assetModal?.mode}
        projectId={id}
      />
    </div>
  );
}
