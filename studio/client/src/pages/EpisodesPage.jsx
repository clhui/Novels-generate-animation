import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card, Collapse, Tag, Typography, Space, Button, Image, Spin, Empty,
  Descriptions, message, Tooltip, Badge, Divider, Modal, Form, Input, Select,
  Dropdown, Popconfirm, ColorPicker, Row, Col, Alert, Checkbox, Switch,
} from 'antd';
import {
  ReloadOutlined, ThunderboltOutlined, ThunderboltFilled, VideoCameraOutlined,
  ClockCircleOutlined, CameraOutlined, SoundOutlined,
  VideoCameraAddOutlined, EditOutlined, DeleteOutlined, TagOutlined,
  UserOutlined, HomeOutlined, SkinOutlined, SyncOutlined, PictureOutlined,
} from '@ant-design/icons';
import { projectApi, pipelineApi, videoApi, cameraPosApi, assetApi, sceneAssetsApi, apiConfigApi, strategyApi } from '../services/studioApi';
import useWebSocket from '../hooks/useWebSocket';
import GenerationParamsModal from '../components/GenerationParamsModal';
import AnalysisParamsModal from '../components/AnalysisParamsModal';
import PromptConfig from '../components/PromptConfig';

const { Text, Paragraph } = Typography;

// 机位预设颜色池
const POS_COLORS = ['#1677ff', '#722ed1', '#13c2c2', '#fa8c16', '#52c41a', '#eb2f96', '#f5222d', '#faad14'];
// 角色表情选项（对应批量肖像里的 expression）
const EXPRESSION_OPTIONS = ['neutral', 'happy', 'sad', 'angry', 'surprised'];

export default function EpisodesPage({ mode, embedded = false }) {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [scenes, setScenes] = useState([]);
  const [cameraPositions, setCameraPositions] = useState([]);
  const [assets, setAssets] = useState({ character: [], scene: [], costume: [] });
  const [loading, setLoading] = useState(true);
  const [splitting, setSplitting] = useState(false);
  const [storyboarding, setStoryboarding] = useState(false);
  const [storyboardingEp, setStoryboardingEp] = useState(null); // 单集「生成本集分镜」按钮 loading 态（episodeId）
  const [repositioning, setRepositioning] = useState(false); // 「重新提炼机位」loading 态
  const [h3Loading, setH3Loading] = useState(false);
  const [h3VideoLoading, setH3VideoLoading] = useState(null);
  const [h3RegenLoading, setH3RegenLoading] = useState(null);
  const [h3ModalOpen, setH3ModalOpen] = useState(false);
  const [h3ModalScene, setH3ModalScene] = useState(null);
  // 单镜画面生成（分镜卡片「生成画面」按钮）
  const [imgModalScene, setImgModalScene] = useState(null);
  const [imgImageLoading, setImgImageLoading] = useState(null);
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState(null); // null=新增, obj=编辑
  const [posForm] = Form.useForm();
  const [bindModalOpen, setBindModalOpen] = useState(false);
  const [editingScene, setEditingScene] = useState(null);
  const [bindForm] = Form.useForm();
  const { connected, messages, latestFor } = useWebSocket(['pipeline-progress']);

  // 改编战略重生成后，下游剧集/分镜可能基于旧版战略（接口失败静默忽略）
  const [staleness, setStaleness] = useState(null);
  useEffect(() => {
    if (!id) return;
    strategyApi.staleness(id).then(setStaleness).catch(() => {});
  }, [id]);

  const load = useCallback(async (silent = false) => {
    // silent：后台静默刷新（不进整页加载态，避免小交互（如勾选 ref）闪一下）
    if (!silent) setLoading(true);
    try {
      const [p, eps, scs, cps, assetsRes] = await Promise.all([
        projectApi.get(id),
        projectApi.episodes(id),
        projectApi.scenes(id),
        cameraPosApi.list(id).catch(() => []),
        sceneAssetsApi.projectAssets(id).catch(() => ({ character: [], scene: [], costume: [] })),
      ]);
      setProject(p);
      setEpisodes(eps || []);
      setScenes(scs || []);
      setCameraPositions(cps || []);
      setAssets(assetsRes || { character: [], scene: [], costume: [] });
    } catch (e) {
      message.error(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // WS 进度联动
  useEffect(() => {
    const latest = latestFor(id, 'pipeline-progress');
    if (!latest) return;
    if (latest.step === 'episodes' && latest.progress >= 100) { setSplitting(false); load(true); }
    if (latest.step === 'storyboard' && latest.progress >= 100) { setStoryboarding(false); setStoryboardingEp(null); setRepositioning(false); load(true); }
    if (latest.step === 'generation' && latest.progress >= 100) { setH3VideoLoading(null); load(true); }
    if (latest.error) { message.error(latest.message); setStoryboardingEp(null); setRepositioning(false); }
  }, [messages, id, latestFor, load]);

  // ── 文生文确认弹窗（拆分剧集 / 生成分镜 / H3 提示词共用） ──
  const [textModal, setTextModal] = useState(null); // { title, okText, action(params, saveAsDefault) }
  const [textConfigs, setTextConfigs] = useState([]);
  const [textEffective, setTextEffective] = useState([]);

  // 剪辑原则注入开关（项目设置）：开启后生成分镜会注入镜头衔接/时长/剪辑点原则（注入块见确认弹窗）
  // settings 是 SQLite TEXT 列，API 可能返回 JSON 字符串，统一归一为对象再读
  const projectSettings = (() => {
    const s = project?.settings;
    if (!s) return {};
    if (typeof s === 'string') { try { return JSON.parse(s) || {}; } catch { return {}; } }
    return s;
  })();
  const editingPrinciplesOn = !!projectSettings.use_editing_principles;
  const toggleEditingPrinciples = async (v) => {
    setProject((prev) => {
      if (!prev) return prev;
      let s = prev.settings || {};
      if (typeof s === 'string') { try { s = JSON.parse(s) || {}; } catch { s = {}; } }
      return { ...prev, settings: { ...s, use_editing_principles: v } };
    });
    try { await projectApi.updateSettings(id, { use_editing_principles: v }); }
    catch (e) { message.error(e.message || '保存失败'); load(true); }
  };

  const openTextModal = async (cfg) => {
    try {
      const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
      setTextConfigs(list || []);
      setTextEffective(eff || []);
    } catch (e) {
      message.warning(e.message || '读取配置失败');
    }
    setTextModal(cfg);
  };

  const runEpisodesSplit = async (p, saveAsDefault) => {
    setSplitting(true);
    try { await pipelineApi.runStep(id, 'episodes', { params: { configId: p.configId, temperature: p.temperature, contentOverride: p.contentOverride }, saveAsDefault }); message.info('剧集拆分已开始'); }
    catch (e) { message.error(e.message); setSplitting(false); return false; }
    return undefined;
  };

  const runStoryboardGen = async (p, saveAsDefault) => {
    setStoryboarding(true);
    try { await pipelineApi.runStep(id, 'storyboard', { params: { configId: p.configId, temperature: p.temperature }, saveAsDefault }); message.info('分镜生成已开始'); }
    catch (e) { message.error(e.message); setStoryboarding(false); return false; }
    return undefined;
  };

  // 单集「生成本集分镜」：只对该集生成/重生成分镜，不动其他集
  const runEpisodeStoryboard = async (episodeId, p, saveAsDefault) => {
    setStoryboardingEp(episodeId);
    try { await pipelineApi.storyboardEpisode(id, episodeId, { configId: p.configId, temperature: p.temperature }); message.info('本集分镜生成已开始'); }
    catch (e) { message.error(e.message); setStoryboardingEp(null); return false; }
    return undefined;
  };

  // 「重新提炼机位」：删掉现有机位、按当前分镜内容重新归纳绑定（不重生成分镜，刷新旧/通用机位名）
  const onReposition = async () => {
    if (!cameraPositions.length && !scenes.length) { message.warning('当前没有分镜，先生成分镜再提炼机位'); return; }
    setRepositioning(true);
    try { await pipelineApi.reposition(id, {}); message.info('机位提炼已开始（删旧机位，按当前分镜重新归纳）'); }
    catch (e) { message.error(e.message || '机位提炼失败'); setRepositioning(false); }
  };

  const runH3All = async (p) => {
    setH3Loading(true);
    try { await pipelineApi.generateH3(id, { configId: p.configId, temperature: p.temperature }); message.info('已开始生成分镜 H3 提示词'); }
    catch (e) { message.error(e.message); setH3Loading(false); return false; }
    return undefined;
  };

  const regenSceneH3 = async (sceneId, p) => {
    setH3RegenLoading(sceneId);
    try { await pipelineApi.regenerateSceneH3(sceneId, { configId: p.configId, temperature: p.temperature }); message.info('该镜 H3 提示词已重生成'); load(true); }
    catch (e) { message.error(e.message); return false; }
    finally { setH3RegenLoading(null); }
    return undefined;
  };

  // ── 单镜画面生成（分镜卡片「生成画面」按钮）─────────────────
  const openSceneImage = (s) => setImgModalScene(s);
  const runSceneImage = async (params) => {
    const sc = imgModalScene;
    setImgModalScene(null);
    if (!sc) return;
    setImgImageLoading(sc.id);
    try {
      await pipelineApi.generateSceneImage(sc.id, params);
      message.info('分镜画面生成已开始');
    } catch (e) {
      message.error(e.message);
    } finally {
      setImgImageLoading(null);
    }
  };

  // ── 机位管理 ────────────────────────────────────────────
  const openPosModal = (pos = null) => {
    setEditingPos(pos);
    posForm.setFieldsValue({
      name: pos?.name || '',
      description: pos?.description || '',
      color: pos?.color || POS_COLORS[cameraPositions.length % POS_COLORS.length],
    });
    setPosModalOpen(true);
  };

  const submitPos = async () => {
    let v;
    try { v = await posForm.validateFields(); } catch { return; }
    try {
      if (editingPos) {
        await cameraPosApi.update(editingPos.id, v);
        message.success('机位已更新');
      } else {
        await cameraPosApi.create({ ...v, project_id: id, order_index: cameraPositions.length });
        message.success('机位已创建');
      }
      setPosModalOpen(false);
      load(true);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '保存失败');
    }
  };

  const removePos = async (posId) => {
    try {
      await cameraPosApi.remove(posId);
      message.success('机位已删除，关联分镜已解绑');
      load(true);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '删除失败');
    }
  };

  const bindSceneToPos = async (sceneId, posId) => {
    try {
      await cameraPosApi.bind(posId, sceneId, 'bind');
      // 本地更新避免整页刷新
      setScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...s, camera_pos_id: posId } : s)));
      setCameraPositions((prev) => prev.map((p) => {
        const cnt = scenes.filter((s) => s.camera_pos_id === p.id).length;
        return { ...p, scene_count: p.id === posId ? cnt + 1 : (s2 => s2)(p.scene_count) };
      }));
      // 简单方式：直接重新 load（数据量小）
      load(true);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '绑定失败');
    }
  };

  const unbindSceneFromPos = async (sceneId) => {
    // 找到该分镜当前机位
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene?.camera_pos_id) return;
    try {
      await cameraPosApi.bind(scene.camera_pos_id, sceneId, 'unbind');
      setScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...s, camera_pos_id: '' } : s)));
      load(true);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '解绑失败');
    }
  };

  const getPosInfo = (posId) => cameraPositions.find((p) => p.id === posId);

  // ── 镜头资产绑定 ──────────────────────────────────────────
  const assetInfo = (assetId) => {
    if (!assetId) return null;
    return assets.character.find((a) => a.id === assetId)
      || assets.scene.find((a) => a.id === assetId)
      || assets.costume.find((a) => a.id === assetId) || null;
  };

  const bindSceneAsset = async (sceneId, role, assetId) => {
    try {
      await sceneAssetsApi.bind(sceneId, role, assetId);
      // 本地更新避免整页刷新
      const map = { character: 'character_id', costume: 'costume_id', scene_asset: 'scene_asset_id' };
      setScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...s, [map[role]]: assetId || '' } : s)));
      load(true);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '绑定失败');
    }
  };

  // 切换分镜「连续性参考」标志（传全部绑定字段，避免清空已绑定资产）
  const toggleSceneRef = async (scene, field, value) => {
    try {
      await sceneAssetsApi.update(scene.id, {
        character_id: scene.character_id || '',
        costume_id: scene.costume_id || '',
        scene_asset_id: scene.scene_asset_id || '',
        expression: scene.expression || 'neutral',
        ref_prev_end: field === 'ref_prev_end' ? value : scene.ref_prev_end,
        ref_next_start: field === 'ref_next_start' ? value : scene.ref_next_start,
      });
      setScenes((prev) => prev.map((s) => (s.id === scene.id ? { ...s, [field]: value ? '1' : '' } : s)));
      load(true); // 静默刷新，避免整页进加载态闪一下
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  const openBindModal = (scene) => {
    setEditingScene(scene);
    bindForm.setFieldsValue({
      character_id: scene.character_id || '',
      costume_id: scene.costume_id || '',
      scene_asset_id: scene.scene_asset_id || '',
      expression: scene.expression || 'neutral',
    });
    setBindModalOpen(true);
  };

  const submitBindModal = async () => {
    let v;
    try { v = await bindForm.validateFields(); } catch { return; }
    if (!editingScene) return;
    try {
      await sceneAssetsApi.update(editingScene.id, v);
      message.success('镜头资产已更新');
      setBindModalOpen(false);
      load(true);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '保存失败');
    }
  };

  // mode: 'episodes' → 突出拆分、隐藏生成分镜；'storyboard' → 突出生成分镜 + 机位提示
  const isEpisodesMode = mode === 'episodes';
  const isStoryboardMode = mode === 'storyboard';

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;

  const scenesByEpisode = {};
  scenes.forEach((s) => {
    const key = s.episode_id || 'none';
    (scenesByEpisode[key] = scenesByEpisode[key] || []).push(s);
  });

  const doneScenes = scenes.filter((s) => s.status === 'completed').length;
  const withImage = scenes.filter((s) => s.image_path).length;

  return (
    <div>
      <Card
        style={embedded ? { boxShadow: 'none' } : undefined}
        title={<Space>
          <Typography.Text strong>{isEpisodesMode ? '剧集' : isStoryboardMode ? '分镜脚本' : '剧集与分镜'}</Typography.Text>
          {!connected && <Tag color="orange">进度推送未连接</Tag>}
          <Tag color="purple">共 {episodes.length} 集</Tag>
          <Tag color="blue">{scenes.length} 个分镜</Tag>
          <Tag color={doneScenes === scenes.length && scenes.length > 0 ? 'success' : 'default'}>已完成 {doneScenes}/{scenes.length} 画面</Tag>
          <Tag>{withImage} 张图</Tag>
        </Space>}
        extra={<Space>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          <PromptConfig projectId={id} hideModel stepKeys={['episodes', 'storyboard', 'h3']} />
          <Tooltip title="开启后，生成分镜时会注入「剪辑原则」（镜头衔接五原则 / 时长判断 / 剪辑点选择），让相邻镜头可直接剪辑、时长落在人眼可读区间">
            <Space size={4} style={{ cursor: 'pointer' }}>
              <Text style={{ fontSize: 12 }}>剪辑原则</Text>
              <Switch size="small" checked={editingPrinciplesOn} onChange={toggleEditingPrinciples} />
            </Space>
          </Tooltip>
          <Button type={isEpisodesMode ? 'primary' : 'default'} icon={<ThunderboltOutlined />} loading={splitting} onClick={() => openTextModal({ title: '拆分剧集确认', okText: '开始拆分', promptKey: 'episodes', action: runEpisodesSplit })}>拆分剧集</Button>
          {!isEpisodesMode && (
            <Button type={isStoryboardMode ? 'primary' : 'primary ghost'} icon={<VideoCameraOutlined />} loading={storyboarding} onClick={() => openTextModal({ title: '生成分镜确认', okText: '开始生成', promptKey: 'storyboard', hideContent: true, action: runStoryboardGen })}>生成分镜</Button>
          )}
          {!isEpisodesMode && (
            <Button icon={<ThunderboltFilled />} loading={h3Loading} onClick={() => openTextModal({ title: 'H3 提示词生成确认', okText: '开始生成', promptKey: 'h3', hideContent: true, action: runH3All })}>生成H3提示词</Button>
          )}
        </Space>}
      >
        {staleness?.episodes?.stale && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`改编战略已更新（修订 v${staleness.revision}），当前剧集拆分基于旧版战略，建议重新拆分`}
          />
        )}
        {staleness?.storyboards?.stale && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`改编战略已更新（修订 v${staleness.revision}），当前分镜基于旧版战略，建议重新生成分镜`}
          />
        )}
        {isStoryboardMode && (
          <Alert
            type="info"
            showIcon
            icon={<VideoCameraOutlined />}
            message="生成画面前请设置机位"
            description="在下方机位管理中创建机位，并把同构图需求的分镜归入同一机位——同机位分镜在「画面生成」时会复用相同 seed 并注入构图一致性提示。"
            style={{ marginBottom: 12 }}
          />
        )}
        {/* ── 机位管理条 ── */}
        <div style={{ marginBottom: 16, padding: 12, background: '#fafafa', borderRadius: 8 }}>
          <Space wrap style={{ marginBottom: cameraPositions.length ? 8 : 0 }}>
            <VideoCameraAddOutlined style={{ color: '#722ed1' }} />
            <Text strong style={{ fontSize: 13 }}>机位管理</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              同一机位的分镜画面保持视觉连续性（如 A 说话→B 说话→A 再说话，A 的两个镜头归同一机位）
            </Text>
            <Button size="small" type="dashed" icon={<VideoCameraAddOutlined />} onClick={() => openPosModal(null)}>新增机位</Button>
            <Tooltip title="删掉现有机位，按当前分镜内容重新归纳 3-8 个机位并逐镜绑定（刷新旧机位名/角色机位）">
              <Button size="small" type="dashed" icon={<ThunderboltOutlined />} loading={repositioning} onClick={onReposition}>重新提炼机位</Button>
            </Tooltip>
          </Space>
          {cameraPositions.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {cameraPositions.map((p) => (
                <div key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 6, background: '#fff', border: `1px solid ${p.color}` }}>
                  <span style={{ width: 10, height: 10, borderRadius: 5, background: p.color, display: 'inline-block' }} />
                  <Text strong style={{ fontSize: 12 }}>{p.name}</Text>
                  <Tag style={{ fontSize: 11, margin: 0 }} color={p.color}>{p.scene_count || 0} 镜</Tag>
                  <Button size="small" type="text" icon={<EditOutlined />} style={{ padding: 0, height: 18 }} onClick={() => openPosModal(p)} />
                  <Popconfirm title="删除机位将解绑所有关联分镜，确认？" onConfirm={() => removePos(p.id)}>
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} style={{ padding: 0, height: 18 }} />
                  </Popconfirm>
                </div>
              ))}
            </div>
          )}
        </div>

        {episodes.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={<span>还没有剧集，点击「拆分剧集」将小说拆分为动画剧集</span>}
          >
            <Button type="primary" icon={<ThunderboltOutlined />} loading={splitting} onClick={() => openTextModal({ title: '拆分剧集确认', okText: '开始拆分', promptKey: 'episodes', action: runEpisodesSplit })}>拆分剧集</Button>
          </Empty>
        ) : (
          <Collapse
            accordion
            defaultActiveKey={episodes.length ? [episodes[0].id] : undefined}
            items={episodes.map((ep, i) => {
              const epScenes = scenesByEpisode[ep.id] || [];
              return {
                key: ep.id,
                label: (
                  <Space>
                    <Badge count={i + 1} color="purple" />
                    <Typography.Text strong>{ep.title}</Typography.Text>
                    <Tag>{epScenes.length} 个分镜</Tag>
                    {ep.duration && <Tag icon={<ClockCircleOutlined />}>{(ep.duration / 60).toFixed(1)} 分钟</Tag>}
                  </Space>
                ),
                children: (
                  <div>
                    {ep.hook && (
                      <Alert
                        type="warning"
                        showIcon
                        icon={<ThunderboltOutlined />}
                        style={{ marginBottom: 12 }}
                        message={<><Text strong>本集悬念钩子</Text>：{ep.hook}</>}
                      />
                    )}
                    <Typography.Paragraph type="secondary">{ep.summary || '（无摘要）'}</Typography.Paragraph>
                    {ep.content && (
                      <details style={{ marginBottom: 12 }}>
                        <summary style={{ cursor: 'pointer', color: '#722ed1' }}>展开本集内容</summary>
                        <Typography.Paragraph className="prompt-text" style={{ marginTop: 8, maxHeight: 200, overflow: 'auto', fontSize: 13 }}>
                          {ep.content}
                        </Typography.Paragraph>
                      </details>
                    )}
                    {/* 每集独立的「生成本集分镜」按钮：只生成/重生成该集，不动其他集 */}
                    <Space style={{ marginBottom: 8 }}>
                      <Button
                        size="small" type="primary" ghost
                        icon={<VideoCameraOutlined />}
                        loading={storyboardingEp === ep.id}
                        onClick={() => openTextModal({ title: '生成本集分镜确认', okText: '开始生成', promptKey: 'storyboard', hideContent: true, episodeId: ep.id, action: (p, s) => runEpisodeStoryboard(ep.id, p, s) })}
                      >
                        {epScenes.length === 0 ? '生成本集分镜' : '重新生成本集分镜'}
                      </Button>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {epScenes.length ? `已生成 ${epScenes.length} 个分镜` : '本集暂无分镜'}
                      </Text>
                    </Space>
                    {epScenes.length === 0 ? null : (
                      <div>
                        <Divider style={{ margin: '8px 0' }} />
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                          {epScenes.map((s) => {
                            const posInfo = getPosInfo(s.camera_pos_id);
                            return (
                              <Card
                                key={s.id}
                                size="small"
                                style={{ width: 240, borderColor: posInfo ? posInfo.color : undefined, borderWidth: posInfo ? 2 : 1 }}
                                title={
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 22 }}>
                                    <Tag color="purple" style={{ margin: 0 }}>#{s.scene_number}</Tag>
                                    <Typography.Text strong style={{ fontSize: 13, flex: 1 }} ellipsis>{s.title}</Typography.Text>
                                    {/* 机位快速切换 */}
                                    <Dropdown
                                      menu={{
                                        items: [
                                          ...cameraPositions.map((p) => ({
                                            key: p.id,
                                            label: (
                                              <Space>
                                                <span style={{ width: 10, height: 10, borderRadius: 5, background: p.color, display: 'inline-block' }} />
                                                {p.name}
                                                {s.camera_pos_id === p.id && <Tag style={{ margin: 0 }} color={p.color}>当前</Tag>}
                                              </Space>
                                            ),
                                            onClick: () => s.camera_pos_id === p.id ? unbindSceneFromPos(s.id) : bindSceneToPos(s.id, p.id),
                                          })),
                                          { type: 'divider' },
                                          ...(s.camera_pos_id ? [{ key: 'unbind', label: '解除机位', onClick: () => unbindSceneFromPos(s.id) }] : []),
                                        ],
                                        disabled: cameraPositions.length === 0,
                                      }}
                                      trigger={['click']}
                                    >
                                      <Tooltip title={cameraPositions.length === 0 ? '先在上方创建机位' : '点击设置机位'}>
                                        {posInfo ? (
                                          <Tag color={posInfo.color} icon={<VideoCameraOutlined />} style={{ margin: 0, cursor: 'pointer', fontSize: 11 }}>
                                            {posInfo.name}
                                          </Tag>
                                        ) : (
                                          <Tag icon={<VideoCameraAddOutlined />} style={{ margin: 0, cursor: 'pointer', fontSize: 11, color: '#999', borderStyle: 'dashed' }}>
                                            机位
                                          </Tag>
                                        )}
                                      </Tooltip>
                                    </Dropdown>
                                    {/* 镜头资产绑定编辑 */}
                                    <Tooltip title="绑定角色/场景/服装资产 + 表情（生成时合成进提示词）">
                                      <Button size="small" type="text" icon={<UserOutlined />} style={{ padding: 0, height: 20 }} onClick={() => openBindModal(s)} />
                                    </Tooltip>
                                    {/* 生成/重新生成分镜画面（H3 视频 <Picture 1> 的分镜帧来源） */}
                                    <Tooltip title={s.image_path ? '重新生成分镜画面图' : '生成分镜画面图（供 H3 视频作 <Picture 1> 分镜帧参考）'}>
                                      <Button size="small" type="text" icon={<PictureOutlined />} loading={imgImageLoading === s.id} style={{ padding: 0, height: 20 }} onClick={() => openSceneImage(s)} />
                                    </Tooltip>
                                    {/* 单镜重生成 H3 提示词（对齐媒体编号） */}
                                    <Tooltip title="基于当前镜头脚本重生成该镜 H3 提示词（对齐参考媒体编号）">
                                      <Button
                                        size="small" type="text" icon={<SyncOutlined />} loading={h3RegenLoading === s.id}
                                        style={{ padding: 0, height: 20 }}
                                        onClick={() => openTextModal({ title: 'H3 提示词生成确认', okText: '开始生成', promptKey: 'h3', hideContent: true, sceneId: s.id, action: (p) => regenSceneH3(s.id, p) })}
                                      />
                                    </Tooltip>
                                    {/* H3 参考生视频 */}
                                    <Tooltip title={s.h3_prompt ? '用 H3 提示词 + 参考图生成分镜视频' : '先生成 H3 提示词'}>
                                      <Button
                                        size="small" type="text" icon={<ThunderboltFilled />} loading={h3VideoLoading === s.id}
                                        style={{ padding: 0, height: 20 }}
                                        onClick={() => {
                                          if (!s.h3_prompt) {
                                            Modal.confirm({
                                              title: '该分镜还没有 H3 提示词',
                                              content: '视频生成依赖分镜的 H3 提示词。是否先为本集生成 H3 提示词？（生成后分镜列表会自动刷新）',
                                              okText: '先生成 H3 提示词',
                                              cancelText: '取消',
                                              onOk: () => { openTextModal({ title: 'H3 提示词生成确认', okText: '开始生成', promptKey: 'h3', hideContent: true, action: runH3All }); },
                                            });
                                            return;
                                          }
                                          // 清掉上一次可能残留的 loading（WS 完成消息丢失会导致按钮卡在 loading、点击被吞）
                                          setH3VideoLoading(null);
                                          setH3ModalScene(s);
                                          setH3ModalOpen(true);
                                        }}
                                      />
                                    </Tooltip>
                                  </div>
                                }
                              >
                                <div style={{ marginBottom: 8 }}>
                                  {s.image_path ? (
                                    <Image src={s.image_path} width="100%" height={130} style={{ objectFit: 'cover', borderRadius: 6 }} />
                                  ) : (
                                    <div style={{ width: '100%', height: 130, borderRadius: 6, background: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: '#bfbfbf' }}>
                                      <CameraOutlined style={{ fontSize: 28 }} />
                                      <span style={{ fontSize: 12, marginTop: 4 }}>未生成画面</span>
                                    </div>
                                  )}
                                </div>
                                {s.duration && <div style={{ fontSize: 12, color: '#888' }}><ClockCircleOutlined /> {s.duration}s</div>}
                                {s.camera && <div style={{ fontSize: 12, color: '#888' }}><CameraOutlined /> {s.camera}</div>}
                                {s.dialogue && <div style={{ fontSize: 12, color: '#555', marginTop: 4 }}><SoundOutlined /> {s.dialogue}</div>}
                                <div style={{ display: 'flex', gap: 12, marginTop: 6, fontSize: 12, flexWrap: 'wrap' }}>
                                  <Checkbox checked={!!s.ref_prev_end} onChange={(e) => toggleSceneRef(s, 'ref_prev_end', e.target.checked)}>参考上一镜结束帧</Checkbox>
                                  <Checkbox checked={!!s.ref_next_start} onChange={(e) => toggleSceneRef(s, 'ref_next_start', e.target.checked)}>参考下一镜起始帧</Checkbox>
                                </div>
                                {s.prompt && (
                                  <Tooltip title={s.prompt}>
                                    <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ fontSize: 11, color: '#999', marginTop: 4 }}>{s.prompt}</Typography.Paragraph>
                                  </Tooltip>
                                )}
                                {s.h3_prompt && (
                                  <Tooltip title={s.h3_prompt}>
                                    <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ fontSize: 11, color: '#722ed1', marginTop: 4 }}>
                                      <ThunderboltFilled style={{ marginRight: 4, fontSize: 10 }} />
                                      H3：{s.h3_prompt}
                                    </Typography.Paragraph>
                                  </Tooltip>
                                )}
                                {(s.character_id || s.scene_asset_id || s.costume_id) && (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                                    {s.character_id && assetInfo(s.character_id) && (
                                      <Tag color="purple" icon={<UserOutlined />} style={{ margin: 0, fontSize: 10 }}>
                                        {assetInfo(s.character_id).name}{s.expression ? ` · ${s.expression}` : ''}
                                      </Tag>
                                    )}
                                    {s.scene_asset_id && assetInfo(s.scene_asset_id) && (
                                      <Tag color="blue" icon={<HomeOutlined />} style={{ margin: 0, fontSize: 10 }}>{assetInfo(s.scene_asset_id).name}</Tag>
                                    )}
                                    {s.costume_id && assetInfo(s.costume_id) && (
                                      <Tag color="cyan" icon={<SkinOutlined />} style={{ margin: 0, fontSize: 10 }}>{assetInfo(s.costume_id).name}</Tag>
                                    )}
                                  </div>
                                )}
                              </Card>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ),
              };
            })}
          />
        )}
      </Card>

      {/* ── 机位编辑弹窗 ── */}
      <Modal
        title={editingPos ? '编辑机位' : '新增机位'}
        open={posModalOpen}
        onCancel={() => setPosModalOpen(false)}
        onOk={submitPos}
        destroyOnClose
      >
        <Form form={posForm} layout="vertical">
          <Form.Item label="机位名称" name="name" rules={[{ required: true, message: '请输入机位名称' }]}>
            <Input placeholder="如：正面中景 / 侧面A / 过肩B / 远景" />
          </Form.Item>
          <Form.Item label="描述（可选）" name="description">
            <Input.TextArea placeholder="如：主角A正面半身，视线朝向镜头左侧，背景为办公室" rows={2} />
          </Form.Item>
          <Form.Item label="颜色标签" name="color">
            <Select
              options={POS_COLORS.map((c) => ({ value: c, label: <Space><span style={{ width: 12, height: 12, borderRadius: 6, background: c, display: 'inline-block' }} />{c}</Space> }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── 镜头资产绑定编辑弹窗 ── */}
      <Modal
        title={editingScene ? `镜头资产绑定 · #${editingScene.scene_number} ${editingScene.title || ''}` : '镜头资产绑定'}
        open={bindModalOpen}
        onCancel={() => setBindModalOpen(false)}
        onOk={submitBindModal}
        okText="保存绑定"
        destroyOnClose
        width={480}
      >
        <Form form={bindForm} layout="vertical">
          <Form.Item label="角色" name="character_id" extra="生成画面时会把角色外貌提示词合成进镜头 prompt">
            <Select
              allowClear
              placeholder="选择本镜头的角色"
              options={assets.character.map((a) => ({
                value: a.id,
                label: <Space>{a.file_path
                  ? <img src={a.file_path} width={24} height={24} style={{ objectFit: 'cover', borderRadius: 4 }} alt="" />
                  : <span style={{ width: 24, height: 24, borderRadius: 4, background: '#f0f0f0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{String(a.name || '?')[0]}</span>}
                  {a.name}
                  {a.status === 'completed' ? '' : <Tag style={{ margin: 0, fontSize: 10 }} color="orange">未生成</Tag>}
                </Space>,
              }))}
            />
          </Form.Item>
          <Form.Item label="表情" name="expression">
            <Select
              options={EXPRESSION_OPTIONS.map((e) => ({ value: e, label: e }))}
            />
          </Form.Item>
          <Form.Item label="场景资产" name="scene_asset_id" extra="用该场景的参考图/概览提示词作为镜头背景">
            <Select
              allowClear
              placeholder="选择本镜头的场景"
              options={assets.scene.map((a) => ({
                value: a.id,
                label: <Space>{a.file_path
                  ? <img src={a.file_path} width={24} height={24} style={{ objectFit: 'cover', borderRadius: 4 }} alt="" />
                  : <span style={{ width: 24, height: 24, borderRadius: 4, background: '#f0f0f0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{String(a.name || '?')[0]}</span>}
                  {a.name}
                </Space>,
              }))}
            />
          </Form.Item>
          <Form.Item label="服装" name="costume_id">
            <Select
              allowClear
              placeholder="选择角色所穿服装（可选）"
              options={assets.costume.map((a) => ({
                value: a.id,
                label: <Space>{a.file_path
                  ? <img src={a.file_path} width={24} height={24} style={{ objectFit: 'cover', borderRadius: 4 }} alt="" />
                  : <span style={{ width: 24, height: 24, borderRadius: 4, background: '#f0f0f0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{String(a.name || '?')[0]}</span>}
                  {a.name}
                </Space>,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* H3 单发生成参数弹窗（ref2va workbench 参数 + 预设） */}
      <GenerationParamsModal
        mode="h3"
        open={h3ModalOpen}
        scene={h3ModalScene}
        projectId={id}
        onClose={() => { setH3ModalOpen(false); setH3ModalScene(null); setH3VideoLoading(null); }}
        onConfirm={async (params) => {
          const sc = h3ModalScene;
          setH3ModalOpen(false);
          if (!sc) return;
          setH3VideoLoading(sc.id);
          try {
            await pipelineApi.generateSceneH3Video(sc.id, params);
            message.info('H3 视频生成已开始（需数分钟）');
          } catch (e) {
            message.error(e.message);
            setH3VideoLoading(null);
          }
        }}
      />

      {/* 文生文确认弹窗（拆分剧集 / 生成分镜 / H3 提示词共用）；执行期间保持打开，失败留在弹窗 */}
      <AnalysisParamsModal
        open={!!textModal}
        onClose={() => setTextModal(null)}
        onConfirm={async (params, saveAsDefault) => {
          const m = textModal;
          if (!m) return undefined;
          return m?.action?.(params, saveAsDefault);
        }}
        configs={textConfigs}
        effective={textEffective}
        contentPreview={textModal?.hideContent ? '' : ((project?.adapted_script || '').trim() || project?.content || '')}
        hideContent={textModal?.hideContent}
        title={textModal?.title}
        okText={textModal?.okText}
        projectId={id}
        promptKey={textModal?.promptKey}
        episodeId={textModal?.episodeId}
        sceneId={textModal?.sceneId}
      />
    </div>
  );
}
