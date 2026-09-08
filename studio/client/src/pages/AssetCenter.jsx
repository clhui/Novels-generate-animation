import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card, Tabs, Table, Button, Space, Tag, Typography, Modal, Form, Input,
  Select, message, Image, Popconfirm, Progress, Tooltip, Empty, Descriptions, List,
  Dropdown, Alert,
} from 'antd';
import {
  PlusOutlined, DeleteOutlined, ThunderboltOutlined, ReloadOutlined,
  EditOutlined, CheckCircleOutlined, CloseCircleOutlined, AudioOutlined, PictureOutlined,
  HistoryOutlined, RobotOutlined, RadarChartOutlined, CustomerServiceOutlined, MoreOutlined, VideoCameraOutlined,
} from '@ant-design/icons';
import { assetApi, projectApi, generationLogApi, apiConfigApi } from '../services/studioApi';
import useWebSocket from '../hooks/useWebSocket';
import { openModelSwitcher } from '../components/ModelSwitcher';
import AssetGenerateModal from '../components/AssetGenerateModal';
import AnalysisParamsModal from '../components/AnalysisParamsModal';
import VoiceReferenceSelect from '../components/VoiceReferenceSelect';
import { genLabel } from '../utils/genLabel';

const TYPE_META = {
  character: { label: '角色', color: 'purple', tab: '角色' },
  scene: { label: '场景', color: 'blue', tab: '场景' },
  prop: { label: '道具', color: 'orange', tab: '道具' },
  costume: { label: '服装', color: 'cyan', tab: '服装' },
  audio: { label: '音乐', color: 'green', tab: '音乐' },
  frame: { label: '画面', color: 'gold', tab: '画面', auto: true },
  video: { label: '视频', color: 'red', tab: '视频', auto: true },
};

const STATUS_META = {
  pending: { text: '待生成', color: 'default' },
  generating: { text: '生成中', color: 'processing' },
  completed: { text: '已完成', color: 'success' },
  failed: { text: '失败', color: 'error' },
};

const FIELD_LABEL = {
  name: '名称',
  description: '描述',
  prompt: '绘画提示词',
  appearance_prompt: '外貌描述',
  voice_prompt: '声音/配音',
  personality_prompt: '性格特征',
  costume_prompt: '服装设计',
  scene_overview_prompt: '场景概览',
  scene_objects_prompt: '场景物件',
};

export default function AssetCenter({ initialType = 'character', embedded = false }) {
  const { id } = useParams();
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeType, setActiveType] = useState(initialType);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [generatingIds, setGeneratingIds] = useState({});
  const [detail, setDetail] = useState(null);
  const [histAsset, setHistAsset] = useState(null);  // 正在查看历史的资产
  const [histRows, setHistRows] = useState([]);
  const [histLoading, setHistLoading] = useState(false);
  const [genModal, setGenModal] = useState(null); // { asset, mode } | null，控制统一生成/提取弹窗
  const [genConfigs, setGenConfigs] = useState([]);   // 全部 API 配置（弹窗用）
  const [genEffective, setGenEffective] = useState([]); // 生效配置
  const [scriptPreview, setScriptPreview] = useState(''); // 改编稿（extract 弹窗预览）
  const [mergeModal, setMergeModal] = useState(null); // { groups } | null，合并重复确认弹窗
  const [merging, setMerging] = useState(false);
  const [autoPromptModal, setAutoPromptModal] = useState(null); // { assetId } | { batch: true } | null
  const [contentHistAsset, setContentHistAsset] = useState(null); // 正在查看内容历史的资产
  const [contentHistRows, setContentHistRows] = useState([]);
  const [contentHistLoading, setContentHistLoading] = useState(false);
  const [form] = Form.useForm();
  const voicePromptValue = Form.useWatch('voice_prompt', form); // 当前声音特征（回显已选参考音色用）
  const { connected, messages, latestFor } = useWebSocket(['asset-progress']);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await assetApi.list(id);
      setAssets((rows || []).map((a) => {
        let meta = {};
        try { meta = JSON.parse(a.metadata || '{}'); } catch {}
        return { ...a, metadata: meta };
      }));
    } catch (e) {
      message.error(e.message || '加载资产失败');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // WS 资产进度
  useEffect(() => {
    const latest = latestFor(id, 'asset-progress');
    if (!latest) return;
    // 批量任务无 assetId（只带 projectId），统一落到 __batch__ 键
    if (latest.assetId) setGeneratingIds((prev) => ({ ...prev, [latest.assetId]: latest }));
    else setGeneratingIds((prev) => ({ ...prev, __batch__: latest }));
    if (latest.progress >= 100) {
      setGeneratingIds((prev) => {
        const next = { ...prev };
        delete next[latest.assetId];
        delete next.__batch__;
        return next;
      });
      load();
      if (latest.error) message.error(`生成失败：${latest.message}`);
      else message.success('生成长度完成');
    }
  }, [messages, id, latestFor, load]);

  const typeAssets = assets.filter((a) => a.type === activeType);
  const editType = editing?.type || activeType; // 编辑弹窗字段按目标资产自身类型（详情页进入时可能与当前 tab 不同）

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (asset) => {
    setEditing(asset);
    form.setFieldsValue(asset);
    setModalOpen(true);
  };

  const onSave = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await assetApi.update(editing.id, values);
        message.success('已更新');
      } else {
        await assetApi.create(id, { ...values, type: activeType });
        message.success('已创建');
      }
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(e.message || '保存失败');
    }
  };

  // 打开统一生成/提取弹窗：提前加载 API 配置 + 生效配置（extract 另取改编稿预览）
  const openGenerate = async (asset, mode) => {
    try {
      const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
      setGenConfigs(list || []);
      setGenEffective(eff || []);
      if (mode === 'extract') {
        try {
          const p = await projectApi.get(id);
          setScriptPreview(p?.adapted_script || '');
        } catch { setScriptPreview(''); }
      }
    } catch (e) {
      message.warning(e.message || '读取配置失败');
    }
    setGenModal({ asset, mode });
  };

  // 弹窗确认：按 mode 调对应生成接口；保留 WS 进度与 submitting 态
  const confirmGenerate = async (payload, saveAsDefault) => {
    const { asset, mode } = genModal || {};
    const assetId = asset?.id;
    try {
      setGeneratingIds((prev) => ({ ...prev, [assetId]: { progress: 5, message: '提交中…' } }));
      const body = { ...payload, saveAsDefault };
      if (mode === 'extract') {
        const res = await assetApi.extract(id, body);
        message.success(`提取完成：新增 ${res.created} 个资产，同名的已有 ${res.updated} 个已替换（保留历史版本），跳过 ${res.skipped} 个`);
        setGenModal(null);
        load();
        return;
      }
      const fn = {
        image: () => assetApi.generate(assetId, body),
        portraits: () => assetApi.generatePortraits(assetId, body),
        'scene-images': () => assetApi.generateSceneImages(assetId, body),
        voice: () => assetApi.generateVoice(assetId, body),
        'voice-samples': () => assetApi.generateVoiceSamples(assetId, body),
        music: () => assetApi.generateMusic(assetId, body),
        video: () => assetApi.generateVideo(assetId, body),
      }[mode];
      if (fn) await fn();
      setGenModal(null);
    } catch (e) {
      message.error(e.message || '启动生成失败');
      setGeneratingIds((prev) => {
        const next = { ...prev };
        delete next[assetId];
        return next;
      });
    }
  };

  // AI 优化单个资产的提示词描述（先弹文生文确认窗，带出 configId/温度）
  const onAutoPrompt = async (assetId, params) => {
    setGeneratingIds((prev) => ({ ...prev, [assetId]: { progress: 5, message: '优化中…' } }));
    try {
      await assetApi.autoPrompt(assetId, { params });
    } catch (e) {
      message.error(e.message || '优化提示词失败');
      setGeneratingIds((prev) => {
        const next = { ...prev };
        delete next[assetId];
        return next;
      });
      return false; // 确认弹窗约定：false = 失败，保持打开
    }
    return undefined;
  };

  // 批量优化项目所有资产的提示词（先弹文生文确认窗）
  const onAutoPromptBatch = async (params) => {
    setGeneratingIds((prev) => ({ ...prev, __batch__: { progress: 5, message: '批量优化中…' } }));
    try {
      await assetApi.autoPromptProject(id, { params });
    } catch (e) {
      message.error(e.message || '批量优化失败');
      setGeneratingIds((prev) => {
        const next = { ...prev };
        delete next.__batch__;
        return next;
      });
      return false;
    }
    return undefined;
  };

  // 打开 AI 优化提示词确认弹窗（单资产 / 全项目共用；无 assetId = 批量）
  const openAutoPrompt = async (assetId) => {
    try {
      const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
      setGenConfigs(list || []);
      setGenEffective(eff || []);
    } catch (e) {
      message.warning(e.message || '读取配置失败');
    }
    setAutoPromptModal(assetId ? { assetId } : { batch: true });
  };

  // 参考音色下拉选中/清除：写入或移除声音特征里的【参考音色】行（保留其余描述）
  const applyVoiceRef = (ref) => {
    const cur = String(form.getFieldValue('voice_prompt') || '');
    const stripped = cur.replace(/^【参考音色】.*$/gm, '').trim();
    const line = ref ? `【参考音色】${ref.file}｜${ref.intro}` : '';
    form.setFieldsValue({ voice_prompt: [stripped, line].filter(Boolean).join('\n') });
  };

  // 当前已选参考音色文件名（从【参考音色】行解析，驱动下拉框回显）
  const voiceRefFile = (String(voicePromptValue || '').match(/^【参考音色】(.+?)(?:[｜|]|\n|$)/m) || [])[1]?.trim() || undefined;

  // AI 为角色从参考音色库匹配并绑定音色（同步，不生成语音文件）。返回 {name,file,intro,voice_prompt}，失败返回 null。
  const onMatchVoice = async (r) => {
    if (!r?.id) return null;
    setGeneratingIds((prev) => ({ ...prev, [r.id]: { progress: 5, message: 'AI 匹配音色中…' } }));
    try {
      const res = await assetApi.matchVoice(r.id);
      message.success(`已为「${r.name}」绑定音色：${res.name}`);
      await load();
      return res;
    } catch (e) {
      message.error(e.message || 'AI 匹配音色失败');
      return null;
    } finally {
      setGeneratingIds((prev) => { const n = { ...prev }; delete n[r.id]; return n; });
    }
  };

  // 编辑弹窗内的「AI 匹配音色」：匹配成功后回写弹窗内声音特征
  const onMatchVoiceInForm = async () => {
    const res = await onMatchVoice(editing);
    if (res?.voice_prompt != null) form.setFieldsValue({ voice_prompt: res.voice_prompt });
  };

  const onDelete = async (assetId) => {
    try {
      await assetApi.remove(assetId);
      message.success('已删除');
      load();
    } catch (e) {
      message.error(e.message || '删除失败');
    }
  };

  // 扫描本项目的重复资产（同名同类型），弹窗让用户确认合并（只读预览，尚未删除）
  const onMerge = async () => {
    try {
      const res = await assetApi.scanDuplicates(id);
      if (!res.groups || res.groups.length === 0) {
        message.info('没有检测到重复资产');
        return;
      }
      setMergeModal(res);
    } catch (e) {
      message.error(e.message || '检测重复资产失败');
    }
  };

  // 确认执行合并（真正删除组员并迁移引用）
  const confirmMerge = async () => {
    try {
      setMerging(true);
      const res = await assetApi.mergeDuplicates(id);
      message.success(`已合并 ${res.groups.length} 组，删除 ${res.removed} 条重复资产`);
      setMergeModal(null);
      load();
    } catch (e) {
      message.error(e.message || '合并失败');
    } finally {
      setMerging(false);
    }
  };

  // 打开某资产的历史版本（frame 资产的历史 = 其来源分镜 scene 的画面版本历史）
  // 图片与语音按 content_type 分域，避免同资产下立绘/语音样例混在一个序列
  const openAssetHistory = async (asset) => {
    setHistAsset(asset);
    setHistLoading(true);
    try {
      const sourceSceneId = asset.metadata?.sourceSceneId;
      const target = sourceSceneId ? 'scene' : 'asset';
      const targetId = sourceSceneId || asset.id;
      const contentType = asset.type === 'audio' ? 'audio' : 'image';
      const rows = await generationLogApi.history(target, targetId, contentType);
      setHistRows(rows || []);
    } catch (e) {
      message.error(e.message || '加载历史版本失败');
      setHistRows([]);
    } finally {
      setHistLoading(false);
    }
  };

  // 把某历史版本设为当前
  const applyAssetVersion = async (id) => {
    try {
      await generationLogApi.apply(id);
      message.success('已切换为该版本');
      setHistAsset(null);
      load();
    } catch (e) {
      message.error(e.message || '切换版本失败');
    }
  };

  // 仅保留当前版本：清理旧版本文件（frame 资产清理其来源分镜 scene 的旧版本）
  const cleanupOldVersions = async () => {
    try {
      const sourceSceneId = histAsset?.metadata?.sourceSceneId;
      const target = sourceSceneId ? 'scene' : 'asset';
      const targetId = sourceSceneId || histAsset?.id;
      const contentType = histAsset?.type === 'audio' ? 'audio' : 'image';
      const res = await generationLogApi.cleanup(target, targetId, contentType);
      message.success(`已清理 ${res.removed} 个旧版本（删除 ${res.files} 个文件）`);
      setHistAsset(null);
      load();
    } catch (e) {
      message.error(e.message || '清理失败');
    }
  };

  // 打开某资产的「内容历史」：文字设定快照（不同于生成产物版本，用于回滚到某版设定）
  const openContentHistory = async (asset) => {
    setContentHistAsset(asset);
    setContentHistLoading(true);
    try {
      const rows = await assetApi.contentHistory(asset.id);
      setContentHistRows(rows || []);
    } catch (e) {
      message.error(e.message || '加载内容历史失败');
      setContentHistRows([]);
    } finally {
      setContentHistLoading(false);
    }
  };

  // 把内容回滚到某历史版本（保留已生成图/生成版本）
  const rollbackContent = async (historyId) => {
    try {
      await assetApi.rollbackContent(contentHistAsset.id, historyId);
      message.success('已回滚到该版本内容');
      setContentHistAsset(null);
      load();
    } catch (e) {
      message.error(e.message || '回滚失败');
    }
  };

  const CHANGE_LABEL = {
    created: { text: '创建', color: 'default' },
    manual: { text: '手动编辑', color: 'blue' },
    auto_extract: { text: '自动提取替换', color: 'gold' },
    auto_prompt: { text: 'AI 优化', color: 'purple' },
    merge: { text: '合并', color: 'cyan' },
    rollback: { text: '回滚', color: 'green' },
    update: { text: '更新', color: 'default' },
  };

  const columns = [
    { title: '名称', dataIndex: 'name', width: 180, render: (n, r) => (
      <Space direction="vertical" size={2}>
        <Space>
          {r.file_path && r.type === 'audio' ? (
            <audio src={r.file_path} controls style={{ height: 36, maxWidth: 220 }} preload="none" />
          ) : r.file_path && r.type === 'video' ? (
            <video src={r.file_path} controls style={{ height: 36, maxWidth: 220 }} preload="none" />
          ) : r.file_path ? (
            <Image src={r.file_path} width={40} height={40} style={{ objectFit: 'cover', borderRadius: 6 }} />
          ) : (
            <div style={{ width: 40, height: 40, borderRadius: 6, background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
              {String(n || '?')[0]}
            </div>
          )}
          <Typography.Link onClick={() => setDetail(r)}>{n}</Typography.Link>
        </Space>
        {r.metadata?.generatedBy && (
          <Tooltip title={
            <div style={{ fontSize: 11, lineHeight: 1.7 }}>
              <div>来源：{genLabel(r.metadata.generatedBy)}</div>
              {r.metadata.generatedBy.endpoint && <div>端点：{r.metadata.generatedBy.endpoint}</div>}
              {r.metadata.generatedBy.workflow_name && <div>工作流：{r.metadata.generatedBy.workflow_name}</div>}
              {r.metadata.generatedBy.ckpt_name && <div>底模：{r.metadata.generatedBy.ckpt_name}</div>}
              <div>时间：{r.metadata.generatedBy.at ? new Date(r.metadata.generatedBy.at).toLocaleString() : '-'}</div>
            </div>
          }>
            <Tag color="purple" icon={<RobotOutlined />} style={{ margin: 0, fontSize: 10 }}>{genLabel(r.metadata.generatedBy)}</Tag>
          </Tooltip>
        )}
        {/* 声样徽标：批量生成的语音样例只存 metadata，卡片上不标记会让人以为「没挂上」（详情页里才有播放器） */}
        {r.type === 'character' && r.metadata?.voiceSamples?.length > 0 && (() => {
          const vs = r.metadata.voiceSamples;
          const ok = vs.filter((s) => s.url).length;
          return (
            <Tooltip title={vs.map((s) => `${s.label || s.type}：${s.url ? '✓ 已生成' : '✗ 失败'}`).join('　')}>
              <Tag color="green" icon={<AudioOutlined />} style={{ margin: 0, fontSize: 10 }}>语言音色 {ok}/{vs.length}</Tag>
            </Tooltip>
          );
        })()}
        {/* 历史/内容历史合并为一行（原来各占一行，名称列被拉得太高） */}
        {(r.file_path && r.type !== 'video') || !TYPE_META[r.type]?.auto ? (
          <Space size={12} wrap={false}>
            {r.file_path && r.type !== 'video' && (
              <Button size="small" type="link" icon={<HistoryOutlined />} style={{ fontSize: 11, padding: 0, height: 20 }} onClick={() => openAssetHistory(r)}>
                历史版本
              </Button>
            )}
            {!TYPE_META[r.type]?.auto && (
              <Button size="small" type="link" icon={<HistoryOutlined />} style={{ fontSize: 11, padding: 0, height: 20 }} onClick={() => openContentHistory(r)}>
                内容历史
              </Button>
            )}
          </Space>
        ) : null}
      </Space>
    )},
    { title: '描述', dataIndex: 'description', width: 240, render: (d) => (d
      ? (
        // 保留原文换行（pre-wrap）；超过 3 行折叠，点「展开」就地看全文
        <Typography.Paragraph
          style={{ marginBottom: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
          ellipsis={{ rows: 3, expandable: true, symbol: '展开' }}
        >
          {d}
        </Typography.Paragraph>
      )
      : '-') },
    { title: '状态', dataIndex: 'status', width: 80, render: (s) => {
      const m = STATUS_META[s] || { text: s, color: 'default' };
      return <Tag color={m.color}>{m.text}</Tag>;
    }},
    { title: '生成进度', key: 'progress', width: 120, render: (_, r) => {
      const p = generatingIds[r.id];
      return p ? <Progress percent={p.progress} size="small" status={p.error ? 'exception' : undefined} /> : '-';
    }},
    { title: '操作', width: 200, render: (_, r) => {
      // 次要生成 → 收进「更多」下拉，保证一排放得下
      const more = [];
      if (r.type === 'character') {
        more.push({ key: 'video', icon: <VideoCameraOutlined />, label: '生成视频', onClick: () => openGenerate(r, 'video') });
        more.push({ key: 'portraits', icon: <PictureOutlined />, label: '批量肖像', onClick: () => openGenerate(r, 'portraits') });
        more.push({ key: 'vox', icon: <RobotOutlined />, label: 'AI 匹配音色', onClick: () => onMatchVoice(r) });
      }
      if (r.type === 'scene') {
        more.push({ key: 'video', icon: <VideoCameraOutlined />, label: '生成视频', onClick: () => openGenerate(r, 'video') });
        more.push({ key: 'angles', icon: <PictureOutlined />, label: '多角度参考', onClick: () => openGenerate(r, 'scene-images') });
      }
      if (r.type === 'audio') more.push({ key: 'music', icon: <CustomerServiceOutlined />, label: '生成音乐', onClick: () => openGenerate(r, 'music') });
      if (!TYPE_META[r.type]?.auto) more.push({ key: 'auto-prompt', icon: <RadarChartOutlined />, label: 'AI 优化提示词', onClick: () => openAutoPrompt(r.id) });
      const primary = ['character', 'scene', 'prop', 'costume'].includes(r.type)
        ? <Tooltip title="AI 生成立绘/画面"><Button size="small" type="primary" icon={<ThunderboltOutlined />} loading={!!generatingIds[r.id]} onClick={() => openGenerate(r, 'image')}>{r.file_path ? '重新生成' : '生成'}</Button></Tooltip>
        : r.type === 'audio'
          ? <Tooltip title="AI 语音合成（对白/旁白，sub_type=dialogue）"><Button size="small" type="primary" icon={<AudioOutlined />} loading={!!generatingIds[r.id]} onClick={() => openGenerate(r, 'voice')}>{r.file_path ? '重新配音' : '生成配音'}</Button></Tooltip>
          : null;
      const isAuto = !!TYPE_META[r.type]?.auto;
      if (!primary && more.length === 0 && isAuto) return <span>—</span>;
      return (
        <Space size={4} wrap>
          {primary}
          {more.length > 0 && (
            <Dropdown trigger={['click']} menu={{
              items: more,
              onClick: ({ key }) => { const it = more.find((m) => m.key === key); it?.onClick?.(); },
            }}>
              <Button size="small" type="text" icon={<MoreOutlined />} />
            </Dropdown>
          )}
          {!isAuto && (
            <Tooltip title="编辑"><Button size="small" type="text" icon={<EditOutlined />} onClick={() => openEdit(r)} /></Tooltip>
          )}
          {!isAuto && (
            <Popconfirm title="确定删除？" onConfirm={() => onDelete(r.id)}>
              <Tooltip title="删除"><Button size="small" type="text" danger icon={<DeleteOutlined />} /></Tooltip>
            </Popconfirm>
          )}
        </Space>
      );
    }},
  ];

  const renderDetail = (r) => (
    <Descriptions column={1} size="small" bordered>
      <Descriptions.Item label="名称">{r.name}</Descriptions.Item>
      <Descriptions.Item label="类型"><Tag color={TYPE_META[r.type]?.color}>{TYPE_META[r.type]?.label}</Tag></Descriptions.Item>
      <Descriptions.Item label="状态">{(STATUS_META[r.status] || {}).text || r.status}</Descriptions.Item>
      <Descriptions.Item label="描述">{r.description || '-'}</Descriptions.Item>
      {r.appearance_prompt && <Descriptions.Item label="外貌提示词">{r.appearance_prompt}</Descriptions.Item>}
      {r.personality_prompt && <Descriptions.Item label="性格提示词">{r.personality_prompt}</Descriptions.Item>}
      {r.voice_prompt && <Descriptions.Item label="声音提示词">{r.voice_prompt}</Descriptions.Item>}
      {r.costume_prompt && <Descriptions.Item label="服装提示词">{r.costume_prompt}</Descriptions.Item>}
      {r.scene_overview_prompt && <Descriptions.Item label="场景概览">{r.scene_overview_prompt}</Descriptions.Item>}
      {r.scene_objects_prompt && <Descriptions.Item label="场景物件">{r.scene_objects_prompt}</Descriptions.Item>}
      {r.prompt && <Descriptions.Item label="绘画提示词"><Typography.Text className="prompt-text" style={{ fontSize: 12 }}>{r.prompt}</Typography.Text></Descriptions.Item>}
      {r.error && <Descriptions.Item label="错误信息"><Typography.Text type="danger">{r.error}</Typography.Text></Descriptions.Item>}
      {r.metadata?.generatedBy && <Descriptions.Item label="生成来源">{genLabel(r.metadata.generatedBy)}（{r.metadata.generatedBy.provider || ''}）</Descriptions.Item>}
      {r.metadata?.autoCreated && <Descriptions.Item label="来源类型"><Tag color="gold">自动入库</Tag>{r.type === 'frame' ? '分镜画面' : r.type === 'video' ? '成片视频' : ''}</Descriptions.Item>}
      {r.metadata?.sourceSceneId && <Descriptions.Item label="来源分镜">分镜 {r.metadata.sceneNumber} · {r.metadata.title || r.metadata.sourceSceneId}</Descriptions.Item>}
      {r.file_path && r.type === 'audio' && <Descriptions.Item label="生成结果"><audio src={r.file_path} controls style={{ width: '100%' }} preload="none" /></Descriptions.Item>}
      {r.file_path && r.type === 'video' && <Descriptions.Item label="生成结果"><video src={r.file_path} controls style={{ width: '100%', borderRadius: 8 }} preload="none" /></Descriptions.Item>}
      {r.file_path && r.type !== 'audio' && r.type !== 'video' && <Descriptions.Item label="生成结果"><Image src={r.file_path} style={{ maxWidth: 300, borderRadius: 8 }} /></Descriptions.Item>}
      {(r.type === 'character' || r.type === 'scene') && r.metadata?.variants?.length > 0 && (
        <Descriptions.Item label={r.type === 'character' ? '多视角肖像' : '多角度参考图'}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {r.metadata.variants.map((v, i) => (
              <div key={i} style={{ textAlign: 'center' }}>
                {v.url
                  ? <Image src={v.url} width={72} height={72} style={{ objectFit: 'cover', borderRadius: 6 }} />
                  : <div style={{ width: 72, height: 72, borderRadius: 6, background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CloseCircleOutlined style={{ color: '#ff4d4f' }} /></div>}
                <div style={{ fontSize: 10, color: '#888', marginTop: 2 }}>{v.label || v.angle || ''}{r.type === 'character' && v.expression ? ` / ${v.expression}` : ''}</div>
              </div>
            ))}
          </div>
        </Descriptions.Item>
      )}
      {r.type === 'character' && r.metadata?.voiceSamples?.length > 0 && (
        <Descriptions.Item label="语言音色">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {r.metadata.voiceSamples.map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Tag color="green" style={{ minWidth: 56, textAlign: 'center', margin: 0 }}>{s.label || s.type}</Tag>
                {s.url
                  ? <audio src={s.url} controls style={{ height: 32, maxWidth: 260 }} preload="none" />
                  : <span style={{ fontSize: 11, color: '#ff4d4f' }}>生成失败</span>}
              </div>
            ))}
          </div>
        </Descriptions.Item>
      )}
    </Descriptions>
  );

  return (
    <div>
      <Card
        style={embedded ? { boxShadow: 'none' } : undefined}
        title={<Space>
          <Typography.Text strong>{embedded ? `${TYPE_META[activeType]?.label || '资产'}列表` : '资产库'}</Typography.Text>
          {!connected && <Tag color="orange">进度推送未连接</Tag>}
        </Space>}
        extra={<Space>
          <Tooltip title="从改编稿提取角色/场景/道具/服装/音乐设定，自动建立资产档案">
            <Button icon={<RadarChartOutlined />} onClick={() => openGenerate(null, 'extract')}>提取设定</Button>
          </Tooltip>
          <Tooltip title="检测并合并同名同类型的重复资产（保留有图/有历史的，其余删除）">
            <Button icon={<DeleteOutlined />} onClick={onMerge}>合并重复</Button>
          </Tooltip>
          <Button size="small" icon={<RadarChartOutlined />} loading={!!generatingIds.__batch__} onClick={() => openAutoPrompt()}>批量优化提示词</Button>
          <Button size="small" icon={<PictureOutlined />} onClick={() => openModelSwitcher()}>生成模型</Button>
          <Button icon={<ReloadOutlined />} onClick={load}>刷新</Button>
          {!TYPE_META[activeType]?.auto && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>新建{TYPE_META[activeType]?.label}</Button>
          )}
        </Space>}
      >
        <Tabs
          activeKey={activeType}
          onChange={setActiveType}
          items={Object.entries(TYPE_META).map(([k, v]) => ({
            key: k,
            label: `${v.tab} (${assets.filter((a) => a.type === k).length})`,
            children: <Table rowKey="id" columns={columns} dataSource={typeAssets} loading={loading} pagination={{ pageSize: 8 }} size="small" scroll={{ x: 820 }} />,
          }))}
        />
      </Card>

      {/* 新建/编辑：字段按目标资产类型（编辑时取资产自身类型，新建时取当前 tab） */}
      <Modal title={editing ? '编辑资产' : `新建${TYPE_META[activeType]?.label}`} open={modalOpen} onCancel={() => setModalOpen(false)} onOk={onSave} okText="保存" width={560}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder={TYPE_META[editType]?.label + '名称'} />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} placeholder="简要描述" />
          </Form.Item>
          {editType === 'character' && (
            <>
              <Form.Item name="appearance_prompt" label="外貌描述">
                <Input.TextArea rows={2} placeholder="例如：银发少年，琥珀色眼睛，穿着白色风衣" />
              </Form.Item>
              <Form.Item name="personality_prompt" label="性格特征">
                <Input.TextArea rows={2} placeholder="例如：沉默寡言但内心温柔" />
              </Form.Item>
              <Form.Item label="参考音色（选项带音色介绍，选后自动写入下方声音特征）" style={{ marginBottom: 8 }}>
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <VoiceReferenceSelect value={voiceRefFile} onChange={applyVoiceRef} />
                  {editing?.id && (
                    <Button size="small" type="link" icon={<RobotOutlined />} style={{ padding: 0, height: 20 }} loading={!!generatingIds[editing.id]} onClick={onMatchVoiceInForm}>
                      AI 为角色匹配一个合适的现成音色（不生成语音文件）
                    </Button>
                  )}
                </Space>
              </Form.Item>
              <Form.Item
                name="voice_prompt"
                label="声音特征"
                extra={voiceRefFile
                  ? `已选参考音色：给角色配音（对话/旁白）时会克隆「${voiceRefFile}」的音色（IndexTTS）。想换一个：下拉改选或点「AI 匹配」。`
                  : '给角色配音时作为音色依据；可从上方的参考音色库选择，或点「AI 匹配」让模型挑一个合适的。'}
              >
                <Input.TextArea rows={2} placeholder="例如：低沉而温柔" />
              </Form.Item>
              <Form.Item name="costume_prompt" label="服装设计">
                <Input.TextArea rows={2} placeholder="服装细节描述" />
              </Form.Item>
            </>
          )}
          {editType === 'scene' && (
            <>
              <Form.Item name="scene_overview_prompt" label="场景概览">
                <Input.TextArea rows={2} placeholder="场景整体氛围与布局" />
              </Form.Item>
              <Form.Item name="scene_objects_prompt" label="场景物件">
                <Input.TextArea rows={2} placeholder="场景中的关键物件" />
              </Form.Item>
            </>
          )}
          {editType === 'audio' && (
            <Form.Item name="voice_prompt" label="配音文本" extra="作为语音合成（TTS）的朗读内容">
              <Input.TextArea rows={3} placeholder="例如：在这座被遗弃的城市里，我听见了风的低语..." />
            </Form.Item>
          )}
          <Form.Item name="prompt" label="AI 绘画提示词（英文，可选）">
            <Input.TextArea rows={3} placeholder="留空则自动根据描述生成" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 详情 */}
      <Modal
        title={detail?.name || '资产详情'}
        open={!!detail}
        onCancel={() => setDetail(null)}
        footer={(
          <Space>
            <Button onClick={() => setDetail(null)}>关闭</Button>
            {/* 详情页直接进入编辑（描述/各提示词字段都可在编辑弹窗修改）；自动入库类型（分镜帧/视频）与列表一致不提供编辑 */}
            {!TYPE_META[detail?.type]?.auto && (
              <Button
                type="primary"
                icon={<EditOutlined />}
                onClick={() => { const d = detail; setDetail(null); openEdit(d); }}
              >
                编辑
              </Button>
            )}
          </Space>
        )}
        width={620}
      >
        {detail && renderDetail(detail)}
      </Modal>

      {/* 历史版本 */}
      <Modal
        title={histAsset ? `历史版本 · ${histAsset.name}` : '历史版本'}
        open={!!histAsset}
        onCancel={() => setHistAsset(null)}
        footer={<Space>
          {histRows.length > 1 && (
            <Popconfirm title="删除所有旧版本文件？此操作不可恢复" onConfirm={cleanupOldVersions} okText="删除旧版本" okButtonProps={{ danger: true }}>
              <Button danger icon={<DeleteOutlined />}>仅保留当前版本</Button>
            </Popconfirm>
          )}
          <Button onClick={() => setHistAsset(null)}>关闭</Button>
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
                <Popconfirm key="apply" title="把该版本设为当前素材？" onConfirm={() => applyAssetVersion(v.id)}>
                  <Button size="small" icon={<CheckCircleOutlined />}>设为当前</Button>
                </Popconfirm>,
              ]}
            >
              <List.Item.Meta
                avatar={v.result_path ? (
                  histAsset?.type === 'audio' ? (
                    <audio src={v.result_path} controls style={{ height: 40, width: 160 }} preload="none" />
                  ) : (
                    <Image src={v.result_path} width={72} height={48} style={{ objectFit: 'cover', borderRadius: 6 }} preview />
                  )
                ) : null}
                title={
                  <Space>
                    <Tag color="purple">v{v.version}</Tag>
                    {genLabel(v) ? <Tag color="blue" icon={<RobotOutlined />}>{genLabel(v)}</Tag> : null}
                  </Space>
                }
                description={<span style={{ fontSize: 12, color: '#999' }}>{v.created_at}{v.summary ? ` · ${v.summary}` : ''}</span>}
              />
            </List.Item>
          )}
        />
      </Modal>

      {/* 内容历史：文字设定（角色外貌/性格/场景概览等）版本快照，可回滚；不涉及生成产物 */}
      <Modal
        title={contentHistAsset ? `内容历史 · ${contentHistAsset.name}` : '内容历史'}
        open={!!contentHistAsset}
        onCancel={() => setContentHistAsset(null)}
        footer={<Button onClick={() => setContentHistAsset(null)}>关闭</Button>}
        width={680}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="这里保存的是文字设定的变更历史；回滚只替换设定文字，不会改动已生成的图片/配音与其生成版本。"
        />
        <List
          loading={contentHistLoading}
          dataSource={contentHistRows}
          locale={{ emptyText: '暂无内容历史（内容修改时会自动记录）' }}
          renderItem={(v) => {
            const chg = CHANGE_LABEL[v.change_type] || CHANGE_LABEL.update;
            const fields = Object.entries(v.content || {}).filter(([, val]) => val);
            return (
              <List.Item
                actions={[
                  <Popconfirm key="rollback" title="把内容回滚到该版本？（保留已生成图）" onConfirm={() => rollbackContent(v.id)}>
                    <Button size="small" icon={<CheckCircleOutlined />}>回滚到此版本</Button>
                  </Popconfirm>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space wrap>
                      <Tag color="purple">v{v.version}</Tag>
                      <Tag color={chg.color}>{chg.text}</Tag>
                      <span style={{ fontSize: 12, color: '#999' }}>{v.created_at}</span>
                    </Space>
                  }
                  description={
                    <div style={{ fontSize: 12, color: '#666', maxHeight: 160, overflowY: 'auto', lineHeight: 1.7 }}>
                      {fields.length === 0 ? <span>（空内容）</span> : fields.map(([k, val]) => (
                        <div key={k}><b style={{ color: '#333' }}>{FIELD_LABEL[k] || k}</b>：{val}</div>
                      ))}
                    </div>
                  }
                />
              </List.Item>
            );
          }}
        />
      </Modal>

      {/* 统一「提取 / 生成」参数弹窗：选 API 配置 + 提示词/素材预览 + 参数（projectId 供 extract 预览已有资产清单） */}
      <AssetGenerateModal
        open={!!genModal}
        onClose={() => setGenModal(null)}
        onConfirm={confirmGenerate}
        configs={genConfigs}
        effective={genEffective}
        asset={genModal?.asset || null}
        mode={genModal?.mode}
        contentPreview={scriptPreview}
        projectId={id}
      />

      {/* AI 优化提示词确认弹窗（单资产 / 全项目共用）；执行期间保持打开，失败留在弹窗 */}
      <AnalysisParamsModal
        open={!!autoPromptModal}
        onClose={() => setAutoPromptModal(null)}
        onConfirm={(params) => {
          const m = autoPromptModal;
          if (!m) return undefined;
          const p = { configId: params.configId, temperature: params.temperature };
          if (m?.batch) return onAutoPromptBatch(p);
          return onAutoPrompt(m.assetId, p);
        }}
        configs={genConfigs}
        effective={genEffective}
        contentPreview=""
        title="AI 优化提示词确认"
        okText="开始优化"
        projectId={id}
        promptKey="asset_optimize"
        assetId={autoPromptModal?.batch ? undefined : autoPromptModal?.assetId}
      />

      {/* 合并重复确认弹窗：展示将保留/删除的明细，用户确认后才真正删除 */}
      <Modal
        title="合并重复资产"
        open={!!mergeModal}
        onCancel={() => setMergeModal(null)}
        onOk={confirmMerge}
        okText="确认合并"
        okButtonProps={{ danger: true, loading: merging }}
        width={640}
      >
        <Alert
          type="warning" showIcon style={{ marginBottom: 12 }}
          message={`检测到 ${mergeModal?.groups?.length || 0} 组同名同类型资产，共 ${mergeModal?.total || 0} 条将被删除。保留内容最全/有图/有历史的一条，其余字段、生成历史与分镜引用都会迁移到保留条后删除。`}
        />
        <List
          size="small"
          dataSource={mergeModal?.groups || []}
          renderItem={(g) => (
            <List.Item>
              <div style={{ width: '100%' }}>
                <Space>
                  <Tag color={LABEL_COLOR[g.type] || 'default'}>{TYPE_META[g.type]?.label || g.type}</Tag>
                  <Text strong>{g.name}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>{g.count} 条 → 保留 1 条</Text>
                </Space>
                <div style={{ marginTop: 6, fontSize: 12 }}>
                  <Text type="success">
                    ✓ 保留：{g.keep.file_path ? '有图 ' : ''}{g.keep.hasLog ? '有历史' : ''}「{g.keep.name}」
                  </Text>
                  <div>
                    <Text type="secondary">将删除：</Text>
                    {g.removed.map((r) => (
                      <Text type="danger" key={r.id} style={{ marginRight: 8, fontSize: 12 }}>
                        「{r.name}」{r.file_path ? '(有图)' : ''}{r.hasLog ? '(有历史)' : ''}
                      </Text>
                    ))}
                  </div>
                </div>
              </div>
            </List.Item>
          )}
        />
      </Modal>
    </div>
  );
}
