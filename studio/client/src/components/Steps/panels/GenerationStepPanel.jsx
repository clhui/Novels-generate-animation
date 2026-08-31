import { useCallback, useEffect, useState } from 'react';
import {
  Card, Button, Space, Tag, Typography, message, Image, Empty, Progress, Tooltip, Modal, List, Popconfirm,
} from 'antd';
import {
  CameraOutlined, ApartmentOutlined, ReloadOutlined, VideoCameraOutlined,
  HistoryOutlined, CheckCircleOutlined, RobotOutlined, DeleteOutlined,
  UserOutlined, HomeOutlined, SkinOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { projectApi, cameraPosApi, pipelineApi, generationLogApi, sceneAssetsApi } from '../../../services/studioApi';
import { useProjectStore } from '../../../stores/projectStore';
import { StepRunButton } from '../StepShell';
import { openModelSwitcher } from '../../ModelSwitcher';
import { genLabel } from '../../../utils/genLabel';

const { Text } = Typography;

const SCENE_STATUS = {
  draft: { text: '待生成', color: 'default' },
  completed: { text: '已完成', color: 'success' },
};

/**
 * 步骤7 画面生成：全项目分镜网格（按剧集分组）+ 批量生成 + WS 进度。
 * 同机位分镜带颜色边框 + 相同 seed 标记。
 */
export default function GenerationStepPanel() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { running, stepStatus } = useProjectStore();
  const [episodes, setEpisodes] = useState([]);
  const [scenes, setScenes] = useState([]);
  const [positions, setPositions] = useState([]);
  const [assetMap, setAssetMap] = useState({});   // assetId → {id,type,name,file_path}
  const [loading, setLoading] = useState(false);
  const [configMissing, setConfigMissing] = useState(false);
  const [histScene, setHistScene] = useState(null);   // 正在查看历史的分镜
  const [histRows, setHistRows] = useState([]);
  const [histLoading, setHistLoading] = useState(false);

  const runInfo = running?.stepKey === 'generation' ? running : null;
  const runMsg = runInfo?.message || '';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [eps, scs, cps, amap] = await Promise.all([
        projectApi.episodes(id),
        projectApi.scenes(id),
        cameraPosApi.list(id).catch(() => []),
        sceneAssetsApi.projectAssets(id).catch(() => null),
      ]);
      setEpisodes(eps || []);
      setScenes((scs || []).map((s) => {
        let meta = {};
        try { meta = JSON.parse(s.metadata || '{}'); } catch {}
        return { ...s, metadata: meta };
      }));
      setPositions(cps || []);
      // 扁平化资产 map 供绑定 id → 名称
      if (amap) {
        const flat = {};
        Object.values(amap).forEach((list) => (list || []).forEach((a) => { flat[a.id] = a; }));
        setAssetMap(flat);
      }
    } catch (e) {
      message.error(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // 打开某分镜的历史版本
  const openHistory = async (scene) => {
    setHistScene(scene);
    setHistLoading(true);
    try {
      const rows = await generationLogApi.history('scene', scene.id);
      setHistRows(rows || []);
    } catch (e) {
      message.error(e.message || '加载历史版本失败');
      setHistRows([]);
    } finally {
      setHistLoading(false);
    }
  };

  // 把某历史版本设为当前
  const applyVersion = async (id) => {
    try {
      await generationLogApi.apply(id);
      message.success('已切换为该版本');
      setHistScene(null);
      load();
    } catch (e) {
      message.error(e.message || '切换版本失败');
    }
  };

  // 仅保留当前版本：清理旧版本文件
  const cleanupOldVersions = async () => {
    try {
      const res = await generationLogApi.cleanup('scene', histScene.id);
      message.success(`已清理 ${res.removed} 个旧版本（删除 ${res.files} 个文件）`);
      setHistScene(null);
      load();
    } catch (e) {
      message.error(e.message || '清理失败');
    }
  };

  // WS 进度期间，靠消息里的实时信息刷新（完成后由 store.refreshPipeline + 此处监听 running 变 null）
  useEffect(() => {
    if (runInfo === null) load();
  }, [runInfo, load]);

  const posInfo = (posId) => positions.find((p) => p.id === posId);
  const done = scenes.filter((s) => s.status === 'completed').length;
  const withPos = scenes.filter((s) => s.camera_pos_id).length;

  // 与服务端 posSeed 一致的确定性 hash：同机位 → 同 seed。取首个待生成分镜的机位 seed 作为弹窗默认值。
  const posSeed = (posId) => {
    let h = 0;
    for (let i = 0; i < (posId || '').length; i++) h = ((h << 5) - h + posId.charCodeAt(i)) | 0;
    return Math.abs(h) % 2147483647;
  };
  const firstPending = scenes.find((s) => s.status !== 'completed');
  const defaultSeed = firstPending?.camera_pos_id ? posSeed(firstPending.camera_pos_id) : undefined;

  if (loading && scenes.length === 0) {
    return <Card><Text type="secondary">加载分镜…</Text></Card>;
  }

  if (scenes.length === 0) {
    return (
      <Card>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有分镜，请先完成「分镜脚本」步骤">
          <Button type="primary" onClick={() => navigate(`/project/${id}/step/storyboard`)}>去生成分镜</Button>
        </Empty>
      </Card>
    );
  }

  return (
    <div>
      <Card style={{ marginBottom: 12 }}>
        <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
          <Space wrap size={16}>
            <Tag color="blue">{scenes.length} 个分镜</Tag>
            <Tag color={done === scenes.length ? 'success' : 'default'}>已完成 {done}/{scenes.length}</Tag>
            <Tag color="purple">{withPos} 个已归类机位</Tag>
            <Button size="small" icon={<ReloadOutlined />} onClick={load}>刷新</Button>
            <Button size="small" icon={<ApartmentOutlined />} onClick={() => navigate(`/project/${id}/canvas`)}>导演画板</Button>
            <Tooltip title="查看 / 切换当前生成用模型">
              <Button size="small" icon={<VideoCameraOutlined />} onClick={openModelSwitcher}>模型</Button>
            </Tooltip>
          </Space>
          <StepRunButton stepKey="generation" showParams defaultSeed={defaultSeed} ctaLabel={done < scenes.length ? '批量生成画面' : '重新生成全部'} extraParams={done < scenes.length ? undefined : { force: true }} />
        </Space>
        {runInfo && (
          <div style={{ marginTop: 12 }}>
            <Progress percent={runInfo.progress || 0} size="small" status={runInfo.error ? 'exception' : undefined} />
            <Text type="secondary" style={{ fontSize: 12 }}>{runMsg}</Text>
          </div>
        )}
        {withPos === 0 && (
          <div style={{ marginTop: 8 }}>
            <Text type="warning" style={{ fontSize: 12 }}>
              提示：尚无分镜归类机位。在「分镜脚本」步骤设置机位后，同机位画面会保持构图一致。
            </Text>
          </div>
        )}
      </Card>

      {episodes.map((ep) => {
        const epScenes = scenes.filter((s) => s.episode_id === ep.id);
        if (epScenes.length === 0) return null;
        return (
          <Card key={ep.id} size="small" title={`第 ${ep.episode_number} 集 · ${ep.title}`} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {epScenes.map((s) => {
                const pos = posInfo(s.camera_pos_id);
                const st = SCENE_STATUS[s.status] || SCENE_STATUS.draft;
                const isCurrent = runMsg.includes(s.title) || (runMsg.includes(`${s.scene_number}`) && runMsg.includes(ep.title));
                return (
                  <Card
                    key={s.id}
                    size="small"
                    style={{
                      width: 220,
                      borderColor: pos ? pos.color : undefined,
                      borderWidth: pos ? 2 : 1,
                      boxShadow: isCurrent ? '0 0 0 2px #722ed1' : undefined,
                    }}
                    title={(
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 20 }}>
                        <Tag color="purple" style={{ margin: 0 }}>#{s.scene_number}</Tag>
                        <Text strong style={{ fontSize: 12, flex: 1 }} ellipsis>{s.title}</Text>
                        {pos && <Tooltip title={`机位：${pos.name}（同机位同构图）`}><Tag color={pos.color} icon={<VideoCameraOutlined />} style={{ margin: 0, fontSize: 10 }}>{pos.name}</Tag></Tooltip>}
                      </div>
                    )}
                  >
                    {s.image_path ? (
                      <div style={{ cursor: 'pointer' }} onClick={() => openHistory(s)}>
                        <Image src={s.image_path} width="100%" height={120} style={{ objectFit: 'cover', borderRadius: 6 }} preview={false} />
                      </div>
                    ) : (
                      <div style={{ width: '100%', height: 120, borderRadius: 6, background: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: '#bfbfbf' }}>
                        <CameraOutlined style={{ fontSize: 24 }} />
                        <span style={{ fontSize: 12, marginTop: 4 }}>未生成</span>
                      </div>
                    )}
                    <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Tag color={st.color} style={{ margin: 0 }}>{st.text}</Tag>
                      {s.duration && <Text type="secondary" style={{ fontSize: 11 }}>{s.duration}s</Text>}
                    </div>
                    {(s.character_id || s.scene_asset_id || s.costume_id) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {s.character_id && assetMap[s.character_id] && (
                          <Tag color="purple" icon={<UserOutlined />} style={{ margin: 0, fontSize: 10 }}>
                            {assetMap[s.character_id].name}{s.expression ? ` · ${s.expression}` : ''}
                          </Tag>
                        )}
                        {s.scene_asset_id && assetMap[s.scene_asset_id] && (
                          <Tag color="blue" icon={<HomeOutlined />} style={{ margin: 0, fontSize: 10 }}>{assetMap[s.scene_asset_id].name}</Tag>
                        )}
                        {s.costume_id && assetMap[s.costume_id] && (
                          <Tag color="cyan" icon={<SkinOutlined />} style={{ margin: 0, fontSize: 10 }}>{assetMap[s.costume_id].name}</Tag>
                        )}
                      </div>
                    )}
                    <div style={{ marginTop: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      {s.metadata?.generatedBy ? (
                        <Tooltip title={
                          <div style={{ fontSize: 11, lineHeight: 1.7 }}>
                            <div>来源：{genLabel(s.metadata.generatedBy)}</div>
                            {s.metadata.generatedBy.endpoint && <div>端点：{s.metadata.generatedBy.endpoint}</div>}
                            {s.metadata.generatedBy.ckpt_name && <div>底模：{s.metadata.generatedBy.ckpt_name}</div>}
                            <div>时间：{s.metadata.generatedBy.at ? new Date(s.metadata.generatedBy.at).toLocaleString() : '-'}</div>
                          </div>
                        }>
                          <Tag color="purple" icon={<RobotOutlined />} style={{ margin: 0, fontSize: 10 }}>{genLabel(s.metadata.generatedBy)}</Tag>
                        </Tooltip>
                      ) : (
                        <span />
                      )}
                      {s.image_path && (
                        <Button size="small" type="link" icon={<HistoryOutlined />} style={{ fontSize: 11, padding: 0, height: 20 }} onClick={() => openHistory(s)}>
                          历史
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </Card>
        );
      })}

      {/* 分镜画面历史版本弹窗 */}
      <Modal
        title={histScene ? `历史版本 · ${histScene.title || histScene.id}` : '历史版本'}
        open={!!histScene}
        onCancel={() => setHistScene(null)}
        footer={<Space>
          {histRows.length > 1 && (
            <Popconfirm title="删除所有旧版本画面文件？此操作不可恢复" onConfirm={cleanupOldVersions} okText="删除旧版本" okButtonProps={{ danger: true }}>
              <Button danger icon={<DeleteOutlined />}>仅保留当前版本</Button>
            </Popconfirm>
          )}
          <Button onClick={() => setHistScene(null)}>关闭</Button>
        </Space>}
        width={640}
      >
        <List
          loading={histLoading}
          dataSource={histRows}
          locale={{ emptyText: '暂无历史版本' }}
          renderItem={(v) => (
            <List.Item
              actions={[
                <Popconfirm key="apply" title="把该版本设为当前画面？" onConfirm={() => applyVersion(v.id)}>
                  <Button size="small" icon={<CheckCircleOutlined />}>设为当前</Button>
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                avatar={v.result_path ? (
                  <Image src={v.result_path} width={72} height={48} style={{ objectFit: 'cover', borderRadius: 6 }} preview />
                ) : null}
                title={
                  <Space>
                    <Tag color="purple">v{v.version}</Tag>
                    {genLabel(v) ? <Tag color="blue" icon={<RobotOutlined />}>{genLabel(v)}</Tag> : null}
                  </Space>
                }
                description={
                  <div style={{ fontSize: 12, color: '#999' }}>
                    <div>{v.created_at}</div>
                    {v.params?.seed != null && <div>seed: {v.params.seed}</div>}
                  </div>
                }
              />
            </List.Item>
          )}
        />
      </Modal>
    </div>
  );
}
