import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card, Typography, Space, Button, Tag, Alert, Progress, Tabs, Select,
  Descriptions, List, Empty, Modal, Input, message, notification, Spin, Tooltip,
} from 'antd';
import {
  RobotOutlined, ReloadOutlined, FileTextOutlined, CheckOutlined,
  EditOutlined, CloseOutlined, SnippetsOutlined, ApiOutlined, LoadingOutlined, DownloadOutlined,
} from '@ant-design/icons';
import { strategyApi, apiConfigApi } from '../services/studioApi';
import { downloadText, safeFileName } from '../services/exportFile';
import { useProjectStore } from '../stores/projectStore';
import { openModelSwitcher } from '../components/ModelSwitcher';
import { useWebSocket } from '../hooks/useWebSocket';
import AnalysisParamsModal from '../components/AnalysisParamsModal';
import PromptConfig from '../components/PromptConfig';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const { Paragraph, Text, Title } = Typography;

const MODULES = [
  { key: 'capacity', title: '容量规划' },
  { key: 'narrative', title: '叙事重构' },
  { key: 'medium', title: '载体适配' },
  { key: 'worldbuilding', title: '世界观确立' },
  { key: 'style', title: '动画风格定位' },
  { key: 'plot', title: '主线与支线管理' },
  { key: 'theme', title: '主题与内核' },
];

const MEDIUM_TYPES = [
  { value: 'movie', label: '动画电影' },
  { value: 'short', label: '短片' },
  { value: 'series12', label: '12集季播' },
  { value: 'series24', label: '24集季播' },
  { value: 'series52', label: '52集年番' },
];
const AUDIENCES = [
  { value: 'children', label: '儿童' },
  { value: 'teen', label: '青少年' },
  { value: 'adult', label: '成人' },
  { value: 'all', label: '全年龄' },
];

const STATUS_META = {
  draft: { color: 'default', label: '草稿' },
  in_progress: { color: 'processing', label: '进行中' },
  finalized: { color: 'success', label: '已定稿' },
  revising: { color: 'warning', label: '修订中' },
};
// 下游产物过期项 → 对应 step 路由（characters 与 scenes 是不同 step，资产提示词统一跳 characters）
const STALE_LINKS = [
  { key: 'adaptation', label: '改编稿', step: 'adaptation' },
  { key: 'episodes', label: '拆分剧集', step: 'episodes' },
  { key: 'assetPrompts', label: '资产提示词', step: 'characters' },
  { key: 'storyboards', label: '分镜', step: 'storyboard' },
];
const DECISION_STATUS = {
  suggested: { color: 'default', label: '待拍板' },
  approved: { color: 'success', label: '已采纳' },
  modified: { color: 'gold', label: '已修改' },
  rejected: { color: 'error', label: '已拒绝' },
};
const IMPACT_COLOR = { high: 'red', medium: 'orange', low: 'green' };

/** 秒数 → 「X 分 Y 秒」/「Y 秒」 */
const fmtDur = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s} 秒`;
};

// 生成耗时数分钟，用户常切到别的标签页/窗口：结束时若页面在后台，闪动标签页标题提醒，
// 回到前台自动恢复原标题（同一时刻只保留一次闪动，重复通知沿用最初标题）
let titleFlash = null;
function flashTabTitle(text) {
  if (typeof document === 'undefined' || !document.hidden) return;
  if (!titleFlash) {
    titleFlash = { base: document.title };
    const onVis = () => {
      if (!document.hidden && titleFlash) {
        document.title = titleFlash.base;
        titleFlash = null;
        document.removeEventListener('visibilitychange', onVis);
      }
    };
    document.addEventListener('visibilitychange', onVis);
  }
  document.title = text;
}

/** 长任务结束提醒：右上角常驻通知（不自动关闭）+ 后台时闪动标签页标题 */
function notifyDone(type, title, desc) {
  notification[type]({ message: title, description: desc, duration: 0, placement: 'topRight' });
  flashTabTitle(`${type === 'success' ? '✅' : '❌'} ${title}`);
}

/** 模块 data 只读渲染：数组 → List，对象 → 折叠 JSON，其余 → 文本 */
function DataView({ data }) {
  if (!data || typeof data !== 'object') return <Paragraph>{String(data || '（空）')}</Paragraph>;
  const entries = Object.entries(data);
  if (entries.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="模块暂无内容" />;
  return (
    <Descriptions column={1} size="small" bordered style={{ marginTop: 12 }}>
      {entries.map(([k, v]) => (
        <Descriptions.Item key={k} label={k}>
          {Array.isArray(v) ? (
            v.length ? (
              <List
                size="small"
                dataSource={v}
                renderItem={(item) => (
                  <List.Item style={{ padding: '4px 0' }}>
                    {item && typeof item === 'object'
                      ? Object.entries(item).map(([ik, val]) => `${ik}: ${Array.isArray(val) ? val.join('、') : val}`).join('；')
                      : String(item)}
                  </List.Item>
                )}
              />
            ) : <Text type="secondary">（空）</Text>
          ) : v && typeof v === 'object' ? (
            <div className="md-body" style={{ maxHeight: 180, overflow: 'auto' }}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{'```json\n' + JSON.stringify(v, null, 2) + '\n```'}</ReactMarkdown>
            </div>
          ) : typeof v === 'string' ? (
            <div className="md-body"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(v)}</ReactMarkdown></div>
          ) : (
            <Paragraph style={{ margin: 0 }}>{String(v ?? '')}</Paragraph>
          )}
        </Descriptions.Item>
      ))}
    </Descriptions>
  );
}

export default function StrategyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentProject, loadProject } = useProjectStore();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [regenerating, setRegenerating] = useState(null);
  const [activeModule, setActiveModule] = useState('capacity');
  const [decideTarget, setDecideTarget] = useState(null); // { decision, status }
  const [userDecision, setUserDecision] = useState('');
  const [userReasoning, setUserReasoning] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportData, setExportData] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [selectedAlt, setSelectedAlt] = useState(''); // 拍板弹窗里当前选中的备选方案 label（选备选方案 = 以「修改」拍板）
  const [textModal, setTextModal] = useState(null); // {mode:'genAll'} | {mode:'regenModule', moduleKey}
  const [apiConfigs, setApiConfigs] = useState([]);
  const [apiEffective, setApiEffective] = useState([]);
  const [stale, setStale] = useState(null); // 下游产物过期检测（改编稿/拆分/资产提示词/分镜）
  // 工作台流水线执行改编战略步骤时的 WS 进度（完成后本页自动刷新，嵌入面板也能看到新企划书）
  const { messages: wsMessages, latestFor: latestWs } = useWebSocket(['pipeline-progress']);

  // 拉取下游产物过期信息；失败静默降级为 null，不阻塞主流程
  const loadStaleness = useCallback(async () => {
    try {
      setStale(await strategyApi.staleness(id));
    } catch {
      setStale(null);
    }
  }, [id]);

  const refresh = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      // 并行拉取企划书摘要与下游产物过期信息（staleness 失败已在 loadStaleness 内静默）
      const [s] = await Promise.all([strategyApi.summary(id), loadStaleness()]);
      setSummary(s);
      // 同步 currentProject（含 strategy_data 列 + 步骤状态）
      loadProject(id);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '加载改编战略失败');
    } finally {
      setLoading(false);
    }
  }, [id, loadProject, loadStaleness]);

  useEffect(() => { refresh(); }, [refresh]);

  // 流水线改编战略步骤（工作台入口）：完成 → 自动刷新企划书与过期状态；失败 → 显式提示（否则表现为「点了没反应」）
  useEffect(() => {
    const latest = latestWs(id, 'pipeline-progress');
    if (!latest || latest.step !== 'strategy') return;
    if (latest.error) {
      message.error(`改编战略生成失败：${latest.message || '未知错误'}`);
    } else if (latest.progress >= 100) {
      refresh();
      loadStaleness();
    }
  }, [wsMessages, id, latestWs, refresh, loadStaleness]);

  // 生成期间秒表：弹窗关闭后页面有明确「进行中」反馈（生成需数分钟，仅按钮转圈不明显）
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!generating && !regenerating) return undefined;
    setElapsed(0);
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Date.now() - t0), 1000);
    return () => clearInterval(timer);
  }, [generating, regenerating]);

  const hasAnalysis = !!(currentProject?.analysis_data && (
    (currentProject.analysis_data.characters || []).length ||
    currentProject.analysis_data.artStyle ||
    currentProject.analysis_data.summary
  ));

  const genAll = async (data) => {
    setGenerating(true);
    const t0 = Date.now();
    try {
      const s = await strategyApi.generate(id, data);
      setSummary(s);
      loadProject(id);
      loadStaleness();
      // 重生成延续拍板统计：终态决策（已拍板）数 + 新 AI 建议（待拍板）数；首次生成无延续，不显示统计
      const decs = s.decisions || [];
      const kept = decs.filter((d) => ['approved', 'modified', 'rejected'].includes(d.status)).length;
      const fresh = decs.filter((d) => d.status === 'suggested').length;
      const stats = kept > 0 ? `，延续拍板 ${kept} 条，新建议 ${fresh} 条待拍板` : '';
      notifyDone('success', '改编战略已生成', `7 模块企划书已就绪（耗时 ${fmtDur(Date.now() - t0)}），请逐条拍板决策点${stats}。`);
    } catch (e) {
      notifyDone('error', '改编战略生成失败', e.response?.data?.error || e.message || '请检查网络与所选模型配置');
      return false; // 确认弹窗约定：false = 失败，保持打开
    } finally {
      setGenerating(false);
      notification.close('strategy-gen');
    }
    return undefined;
  };

  const regenModule = async (moduleKey, data) => {
    setRegenerating(moduleKey);
    const t0 = Date.now();
    try {
      const s = await strategyApi.regenerateModule(id, moduleKey, data);
      setSummary(s);
      loadProject(id);
      loadStaleness();
      // 延续拍板统计只统计该模块的决策
      const decs = (s.decisions || []).filter((d) => d.module_key === moduleKey);
      const kept = decs.filter((d) => ['approved', 'modified', 'rejected'].includes(d.status)).length;
      const fresh = decs.filter((d) => d.status === 'suggested').length;
      const stats = kept > 0 ? `，延续拍板 ${kept} 条，新建议 ${fresh} 条待拍板` : '';
      notifyDone('success', '模块已重新生成', `「${MODULES.find((m) => m.key === moduleKey)?.title || moduleKey}」已更新（耗时 ${fmtDur(Date.now() - t0)}），请重新拍板该模块的决策点${stats}。`);
    } catch (e) {
      notifyDone('error', '模块重生成失败', e.response?.data?.error || e.message || '请检查网络与所选模型配置');
      return false;
    } finally {
      setRegenerating(null);
      notification.close('strategy-regen');
    }
    return undefined;
  };

  // 打开文生文确认弹窗：先加载 API 配置，确认后才执行 genAll / regenModule
  const doOpenTextModal = async (target) => {
    try {
      const [list, eff] = await Promise.all([apiConfigApi.list(), apiConfigApi.effective()]);
      setApiConfigs(list || []);
      setApiEffective(eff || []);
    } catch (e) {
      message.warning(e.message || '读取配置失败');
    }
    setTextModal(target);
  };

  // 重生成入口（全量/单模块）：企划书已完成或已定稿/修订中时，先确认重生成后果再进入原流程
  const openTextModal = (target) => {
    const isRegen = target.mode === 'genAll' || target.mode === 'regenModule';
    const hasResolved = !!(summary?.isComplete || ['finalized', 'revising'].includes(summary?.status));
    if (!isRegen || !hasResolved) {
      doOpenTextModal(target); // 首次生成或未完成态：无需确认
      return;
    }
    // 已拍板决策条数（全量取全部；单模块按 moduleKey 过滤）
    const resolved = (summary?.decisions || []).filter(
      (d) => ['approved', 'modified', 'rejected'].includes(d.status)
        && (target.mode !== 'regenModule' || d.module_key === target.moduleKey),
    ).length;
    const scope = target.mode === 'regenModule'
      ? `重新生成模块「${MODULES.find((m) => m.key === target.moduleKey)?.title || target.moduleKey}」将`
      : '重新生成将';
    Modal.confirm({
      title: target.mode === 'regenModule' ? '重新生成此模块' : '重新生成全部',
      okText: '继续重生成',
      cancelText: '取消',
      content: `当前企划书已完成（${resolved} 条决策已拍板${summary?.status === 'finalized' ? '，已定稿' : ''}）。${scope}：① 生成新版本方案，已拍板决策值自动保留写入新方案；② 新 AI 建议会作为待拍板项出现，已拍板字段不会被静默覆盖；③ 状态变为「修订中」，重新拍板后可再次定稿；④ 改编稿/拆分剧集等下游产物将提示「可能过期」。`,
      onOk: () => doOpenTextModal(target),
    });
  };

  const openDecide = (decision, status) => {
    setDecideTarget({ decision, status });
    setUserDecision(status === 'modified' ? decision.ai_suggestion : '');
    setUserReasoning('');
    setSelectedAlt('');
  };

  // 决策行里点选某个备选方案 → 直接以「修改」拍板，结论 = 该方案的 label
  const openDecideAlt = (decision, alt) => {
    const label = alt.label || '';
    setDecideTarget({ decision, status: 'modified' });
    setUserDecision(label);
    setUserReasoning('');
    setSelectedAlt(label);
  };

  // 拍板弹窗内切换选中的备选方案（选了即代表「修改」，结论跟随 label）
  const pickAlt = (label) => {
    setSelectedAlt(label);
    setUserDecision(label);
    setDecideTarget((prev) => (prev ? { ...prev, status: 'modified' } : prev));
  };

  const submitDecide = async () => {
    if (!decideTarget) return;
    const { decision, status } = decideTarget;
    if (status === 'modified' && !userDecision.trim()) {
      message.warning('「修改」需填写人工结论');
      return;
    }
    try {
      const s = await strategyApi.decide(id, {
        decisionId: decision.id, status,
        userDecision: userDecision.trim(), userReasoning: userReasoning.trim(),
      });
      setSummary(s);
      loadProject(id);
      setDecideTarget(null);
      message.success(`决策已${status === 'approved' ? '采纳' : status === 'modified' ? '修改' : '拒绝'}并留痕`);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '拍板失败');
    }
  };

  const doExport = async (format) => {
    setExporting(true);
    try {
      const r = await strategyApi.exportDoc(id, format);
      setExportData(r);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '导出失败');
    } finally {
      setExporting(false);
    }
  };

  const updateMetaField = async (field, value) => {
    try {
      const s = await strategyApi.updateMeta(id, { [field]: value });
      setSummary(s);
      loadProject(id);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '保存失败');
    }
  };

  const completeCount = summary ? Object.values(summary.completionStatus || {}).filter(Boolean).length : 0;

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap' }}>
        <Space size={8}>
          <Title level={4} style={{ margin: 0 }}>改编战略</Title>
          {summary && (
            <Tag color={STATUS_META[summary.status]?.color || 'default'}>
              {STATUS_META[summary.status]?.label || summary.status}
              {summary.version ? ` · v${summary.version}` : ''}
            </Tag>
          )}
        </Space>
        <Space wrap>
          {summary?.effectiveModel ? (
            <Tooltip title={`当前「改编战略」使用的文本大模型：${summary.effectiveModel.label}${summary.effectiveModel.config?.isDefault ? '（默认）' : ''}。点击可切换或管理 API 配置`}>
              <div
                onClick={() => openModelSwitcher()}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '4px 10px', borderRadius: 999, cursor: 'pointer',
                  background: '#e6f4ff', border: '1px solid #91caff', fontSize: 12, whiteSpace: 'nowrap',
                }}
              >
                <RobotOutlined style={{ color: '#1677ff' }} />
                <span style={{ fontWeight: 600, color: '#1677ff' }}>文本模型</span>
                <span style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', color: '#555' }}>{summary.effectiveModel.label}</span>
              </div>
            </Tooltip>
          ) : (
            <Tooltip title="尚未配置文本大模型，AI 生成需要它">
              <Tag icon={<RobotOutlined />} color="orange" style={{ cursor: 'pointer', margin: 0 }} onClick={() => openModelSwitcher()}>文本模型未配置</Tag>
            </Tooltip>
          )}
          <Button size="small" icon={<ApiOutlined />} onClick={() => openModelSwitcher()}>配置模型</Button>
          <PromptConfig projectId={id} stepKey="strategy" hideModel />
          {summary?.generatedAt ? (
            <>
              <Select
                value={summary.mediumType || undefined}
                placeholder="载体形态"
                options={MEDIUM_TYPES}
                style={{ width: 130 }}
                onChange={(v) => updateMetaField('mediumType', v)}
              />
              <Select
                value={summary.targetAudience || undefined}
                placeholder="目标观众"
                options={AUDIENCES}
                style={{ width: 110 }}
                onChange={(v) => updateMetaField('targetAudience', v)}
              />
              <Button icon={<ReloadOutlined />} loading={generating} onClick={() => openTextModal({ mode: 'genAll' })}>重新生成全部</Button>
            </>
          ) : (
            <Button type="primary" icon={<RobotOutlined />} loading={generating} onClick={() => openTextModal({ mode: 'genAll' })}>生成改编战略</Button>
          )}
          {summary?.generatedAt && (
            <Button icon={<SnippetsOutlined />} onClick={() => setExportOpen(true)}>导出企划书</Button>
          )}
        </Space>
      </Space>

      {/* 下游产物过期黄条：企划书在产物生成之后又被修订过 → 提示「可能过期」并提供跳转 */}
      {stale?.revisedAt && STALE_LINKS.some((it) => stale[it.key]?.stale) && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`企划书已更新（修订 v${stale.revision}），以下产物基于旧版战略`}
          description={(
            <Space wrap size={4}>
              {STALE_LINKS.filter((it) => stale[it.key]?.stale).map((it) => (
                <Button
                  key={it.key}
                  type="link"
                  size="small"
                  style={{ padding: 0 }}
                  onClick={() => navigate(`/project/${id}/step/${it.step}`)}
                >
                  {it.label}
                </Button>
              ))}
            </Space>
          )}
        />
      )}

      {(generating || regenerating) && (
        <Alert
          type="info"
          showIcon
          icon={<LoadingOutlined spin />}
          style={{ marginBottom: 16 }}
          message={generating
            ? `正在生成改编战略（7 模块串行）… 已用时 ${fmtDur(elapsed)}`
            : `正在重新生成模块「${MODULES.find((m) => m.key === regenerating)?.title || regenerating}」… 已用时 ${fmtDur(elapsed)}`}
          description="AI 生成通常需要 1～5 分钟。完成或失败都会在右上角弹出提醒并闪动标签页标题；期间请勿关闭本页。"
        />
      )}

      {loading ? (
        <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />
      ) : !hasAnalysis ? (
        <Alert
          type="warning"
          showIcon
          message="请先完成 AI 分析"
          description="改编战略基于小说分析（结构/角色/世界观/风格）生成，请先到步骤 2 运行 AI 分析。"
          action={<Button type="primary" onClick={() => navigate(`/project/${id}/step/analysis`)}>前往 AI 分析</Button>}
        />
      ) : !summary?.generatedAt ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="尚未生成改编战略企划书。AI 将基于小说分析输出 7 模块方案与关键决策点，由你逐条拍板。"
        >
          <Button type="primary" icon={<RobotOutlined />} loading={generating} onClick={() => openTextModal({ mode: 'genAll' })}>生成改编战略</Button>
        </Empty>
      ) : (
        <>
          <Card size="small" style={{ marginBottom: 16, background: '#fafafa' }}>
            <Space style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap' }} align="center">
              <Space size={16}>
                <span>模块完成度</span>
                <Progress
                  type="circle"
                  size={44}
                  percent={Math.round((completeCount / 7) * 100)}
                  format={() => `${completeCount}/7`}
                />
                <Space wrap size={4}>
                  {MODULES.map((m) => (
                    <Tag key={m.key} color={summary.completionStatus[m.key] ? 'success' : 'default'}>
                      {m.title}{summary.completionStatus[m.key] ? ' ✓' : ''}
                    </Tag>
                  ))}
                </Space>
              </Space>
              {summary.isComplete && (
                <Button type="primary" ghost onClick={() => updateMetaField('status', 'finalized')}>
                  定稿企划书
                </Button>
              )}
            </Space>
            {(summary.validation?.issues || []).filter((i) => i.level !== 'info').length > 0 && (
              <Alert
                style={{ marginTop: 12 }}
                type="warning"
                showIcon
                message="企划书仍有待完善项"
                description={(summary.validation.issues || [])
                  .filter((i) => i.level !== 'info')
                  .map((i) => i.message)
                  .join('；')}
              />
            )}
          </Card>

          <Tabs
            activeKey={activeModule}
            onChange={setActiveModule}
            items={MODULES.map((m) => {
              const mod = summary.modules?.[m.key];
              const decisions = (summary.decisions || []).filter((d) => d.module_key === m.key);
              return {
                key: m.key,
                label: (
                  <span>
                    {m.title}{mod?.completed ? ' ✓' : ''}
                  </span>
                ),
                children: (
                  <div>
                    <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 12 }}>
                      {mod?.summary ? <Text type="secondary">{mod.summary}</Text> : <Text type="secondary">（暂无摘要）</Text>}
                      <Button
                        size="small"
                        icon={<ReloadOutlined />}
                        loading={regenerating === m.key}
                        onClick={() => openTextModal({ mode: 'regenModule', moduleKey: m.key })}
                      >
                        重新生成此模块
                      </Button>
                    </Space>

                    <DataView data={mod?.data} />

                    <Title level={5} style={{ marginTop: 20 }}>决策点（{decisions.length}）</Title>
                    {decisions.length === 0 ? (
                      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="该模块暂无决策点" />
                    ) : (
                      decisions.map((d) => (
                        <Card
                          key={d.id}
                          size="small"
                          style={{ marginBottom: 12 }}
                          styles={{ body: { padding: 12 } }}
                        >
                          <Space style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                            <Space wrap>
                              <Text strong>{d.decision_point}</Text>
                              <Tag color={IMPACT_COLOR[d.impact_level] || 'default'}>
                                影响 {d.impact_level}
                              </Tag>
                              <Tag color={DECISION_STATUS[d.status]?.color}>{DECISION_STATUS[d.status]?.label}</Tag>
                              {d.conflictWithResolved && (
                                <Tooltip title="重生成后 AI 新建议与该字段已拍板的值不一致，以你重新拍板的结果为准">
                                  <Tag color="error" style={{ fontSize: 11 }}>与已拍板值不同</Tag>
                                </Tooltip>
                              )}
                            </Space>
                            {d.status === 'suggested' && (
                              <Space size={4}>
                                <Tooltip title="采纳 AI 建议">
                                  <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => openDecide(d, 'approved')}>采纳</Button>
                                </Tooltip>
                                <Tooltip title="在 AI 建议基础上修改">
                                  <Button size="small" icon={<EditOutlined />} onClick={() => openDecide(d, 'modified')}>修改</Button>
                                </Tooltip>
                                <Tooltip title="拒绝该建议并说明理由">
                                  <Button size="small" danger icon={<CloseOutlined />} onClick={() => openDecide(d, 'rejected')}>拒绝</Button>
                                </Tooltip>
                              </Space>
                            )}
                          </Space>
                          <div style={{ marginTop: 8 }}>
                            <Text type="secondary">AI 建议：</Text>
                            <Paragraph style={{ margin: '4px 0 0' }}>{d.ai_suggestion || '（空）'}</Paragraph>
                            {d.impact_description && (
                              <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>影响说明：{d.impact_description}</Text>
                            )}
                            {(d.alternative_options || []).length > 0 && (
                              <div style={{ marginTop: 8 }}>
                                <Text type="secondary" style={{ fontSize: 12 }}>备选方案：</Text>
                                <List
                                  size="small"
                                  dataSource={d.alternative_options}
                                  renderItem={(alt) => (
                                    <List.Item
                                      style={{ padding: '2px 0', cursor: 'pointer' }}
                                      onClick={() => openDecideAlt(d, alt)}
                                    >
                                      <Text>
                                        <Tag style={{ marginRight: 4 }}>{alt.label || '方案'}</Tag>
                                        {alt.pros && <Text type="success" style={{ fontSize: 12 }}>优：{alt.pros} </Text>}
                                        {alt.cons && <Text type="danger" style={{ fontSize: 12 }}>劣：{alt.cons}</Text>}
                                      </Text>
                                    </List.Item>
                                  )}
                                />
                              </div>
                            )}
                            {(d.user_decision || d.user_reasoning) && (
                              <Alert
                                style={{ marginTop: 8 }}
                                type="info"
                                showIcon
                                message={
                                  <span>
                                    <Text strong>拍板：{d.user_decision || '（拒绝）'}</Text>
                                    {d.user_reasoning && <span style={{ marginLeft: 8 }}>理由：{d.user_reasoning}</span>}
                                    {d.decided_by && <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>by {d.decided_by} · {d.decided_at}</Text>}
                                  </span>
                                }
                              />
                            )}
                          </div>
                        </Card>
                      ))
                    )}
                  </div>
                ),
              };
            })}
          />
        </>
      )}

      {/* 文生文确认弹窗：生成/重生成改编战略前确认模型与温度；执行期间弹窗保持打开显示进度 */}
      <AnalysisParamsModal
        open={!!textModal}
        onClose={() => setTextModal(null)}
        onConfirm={async (params) => {
          const m = textModal;
          if (!m) return undefined;
          const data = { configId: params.configId, temperature: params.temperature, contentOverride: params.contentOverride };
          // 右上角常驻「进行中」提醒，结束时由 genAll/regenModule 关闭并弹结果
          notification.info({
            key: m.mode === 'regenModule' ? 'strategy-regen' : 'strategy-gen',
            message: m.mode === 'regenModule' ? '已开始重新生成模块' : '已开始生成改编战略',
            description: 'AI 生成中（通常 1～5 分钟），完成或失败会再次在此提醒。',
            duration: 0,
            placement: 'topRight',
          });
          if (m.mode === 'regenModule') return regenModule(m.moduleKey, data);
          return genAll(data);
        }}
        configs={apiConfigs}
        effective={apiEffective}
        contentPreview={(currentProject?.adapted_script || '').trim() || currentProject?.content || ''}
        title="生成改编战略确认"
        okText="开始生成"
        projectId={currentProject?.id}
        promptKey="strategy"
      />

      {/* 拍板弹窗 */}
      <Modal
        open={!!decideTarget}
        onOk={submitDecide}
        onCancel={() => setDecideTarget(null)}
        okText="确认拍板"
        cancelText="取消"
        title={decideTarget ? `决策：${decideTarget.decision.decision_point}` : ''}
      >
        {decideTarget && (
          <div>
            <Alert
              type="info"
              showIcon
              message="AI 建议"
              description={decideTarget.decision.ai_suggestion || '（空）'}
              style={{ marginBottom: 12 }}
            />
            {(decideTarget.decision.alternative_options || []).length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <Text type="secondary">备选方案（点击选择，将作为「修改」结论）：</Text>
                <Space direction="vertical" style={{ width: '100%', marginTop: 8 }} size={6}>
                  {decideTarget.decision.alternative_options.map((alt, i) => {
                    const on = selectedAlt === (alt.label || '');
                    return (
                      <div
                        key={i}
                        onClick={() => pickAlt(alt.label || '')}
                        style={{
                          border: on ? '1px solid #1677ff' : '1px solid #f0f0f0',
                          borderRadius: 6, padding: '6px 10px', cursor: 'pointer',
                          background: on ? '#e6f4ff' : '#fafafa',
                        }}
                      >
                        <Space size={6}>
                          <CheckOutlined style={{ color: on ? '#1677ff' : '#bbb' }} />
                          <Text strong>{alt.label || '方案'}</Text>
                        </Space>
                        {(alt.pros || alt.cons) && (
                          <div style={{ marginTop: 2, fontSize: 12 }}>
                            {alt.pros && <Text type="success">优：{alt.pros} </Text>}
                            {alt.cons && <Text type="danger" style={{ marginLeft: 6 }}>劣：{alt.cons}</Text>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </Space>
              </div>
            )}
            {decideTarget.status === 'modified' && (
              <div style={{ marginBottom: 12 }}>
                <Input.TextArea
                  rows={3}
                  value={userDecision}
                  onChange={(e) => {
                    setUserDecision(e.target.value);
                    if (e.target.value !== selectedAlt) setSelectedAlt(''); // 手动改写即取消选中态
                  }}
                  placeholder="填写你的修改结论（可点选上方备选方案，或自行填写）…"
                />
                <Input.TextArea
                  rows={2}
                  value={userReasoning}
                  onChange={(e) => setUserReasoning(e.target.value)}
                  placeholder="修改理由（建议，可空）…"
                  style={{ marginTop: 8 }}
                />
              </div>
            )}
            {decideTarget.status === 'rejected' && (
              <Input.TextArea
                rows={2}
                value={userReasoning}
                onChange={(e) => setUserReasoning(e.target.value)}
                placeholder="填写拒绝理由（建议）…"
              />
            )}
          </div>
        )}
      </Modal>

      {/* 导出弹窗 */}
      <Modal
        open={exportOpen}
        onCancel={() => { setExportOpen(false); setExportData(null); }}
        footer={[
          <Button key="json" onClick={() => doExport('json')} loading={exporting}>导出 JSON</Button>,
          <Button key="md" type="primary" onClick={() => doExport('markdown')} loading={exporting}>导出 Markdown</Button>,
          // 预览后落盘：把当前预览内容保存为本地文件（此前只能手动复制）
          ...(exportData ? [<Button
            key="save"
            type="primary"
            icon={<DownloadOutlined />}
            onClick={() => {
              const base = `改编战略_${safeFileName(currentProject?.title)}`;
              if (exportData.format === 'json') {
                downloadText(`${base}.json`, JSON.stringify(exportData.data, null, 2), 'application/json;charset=utf-8');
              } else {
                downloadText(`${base}_企划书.md`, exportData.text, 'text/markdown;charset=utf-8');
              }
              message.success('已保存为文件');
            }}
          >保存为文件</Button>] : []),
        ]}
        title="导出企划书"
        width={720}
      >
        {exportData?.format === 'json' && (
          <pre style={{ maxHeight: 480, overflow: 'auto', fontSize: 12 }}>
            {JSON.stringify(exportData.data, null, 2)}
          </pre>
        )}
        {exportData?.format === 'markdown' && (
          <pre style={{ maxHeight: 480, overflow: 'auto', fontSize: 12, whiteSpace: 'pre-wrap' }}>
            {exportData.text}
          </pre>
        )}
        {!exportData && <Text type="secondary">选择格式导出企划书（含 7 模块正文 + 决策摘要）。</Text>}
      </Modal>
    </Card>
  );
}
