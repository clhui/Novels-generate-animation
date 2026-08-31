import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card, Typography, Space, Button, Tag, Alert, Progress, Tabs, Select,
  Descriptions, List, Empty, Modal, Input, message, Spin, Tooltip,
} from 'antd';
import {
  RobotOutlined, ReloadOutlined, FileTextOutlined, CheckOutlined,
  EditOutlined, CloseOutlined, SnippetsOutlined, ApiOutlined,
} from '@ant-design/icons';
import { strategyApi, apiConfigApi } from '../services/studioApi';
import { useProjectStore } from '../stores/projectStore';
import { openModelSwitcher } from '../components/ModelSwitcher';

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
};
const DECISION_STATUS = {
  suggested: { color: 'default', label: '待拍板' },
  approved: { color: 'success', label: '已采纳' },
  modified: { color: 'gold', label: '已修改' },
  rejected: { color: 'error', label: '已拒绝' },
};
const IMPACT_COLOR = { high: 'red', medium: 'orange', low: 'green' };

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
                    {typeof item === 'object' ? JSON.stringify(item) : String(item)}
                  </List.Item>
                )}
              />
            ) : <Text type="secondary">（空）</Text>
          ) : v && typeof v === 'object' ? (
            <pre style={{ margin: 0, maxHeight: 180, overflow: 'auto', fontSize: 12 }}>
              {JSON.stringify(v, null, 2)}
            </pre>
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

  const refresh = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const s = await strategyApi.summary(id);
      setSummary(s);
      // 同步 currentProject（含 strategy_data 列 + 步骤状态）
      loadProject(id);
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '加载改编战略失败');
    } finally {
      setLoading(false);
    }
  }, [id, loadProject]);

  useEffect(() => { refresh(); }, [refresh]);

  const hasAnalysis = !!(currentProject?.analysis_data && (
    (currentProject.analysis_data.characters || []).length ||
    currentProject.analysis_data.artStyle ||
    currentProject.analysis_data.summary
  ));

  const genAll = async () => {
    setGenerating(true);
    try {
      const s = await strategyApi.generate(id);
      setSummary(s);
      loadProject(id);
      message.success('改编战略企划书已生成，请逐条拍板决策点');
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const regenModule = async (moduleKey) => {
    setRegenerating(moduleKey);
    try {
      const s = await strategyApi.regenerateModule(id, moduleKey);
      setSummary(s);
      loadProject(id);
      message.success('模块已重新生成，请重新拍板决策点');
    } catch (e) {
      message.error(e.response?.data?.error || e.message || '重生成失败');
    } finally {
      setRegenerating(null);
    }
  };

  const openDecide = (decision, status) => {
    setDecideTarget({ decision, status });
    setUserDecision(status === 'modified' ? decision.ai_suggestion : '');
    setUserReasoning('');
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
              <Button icon={<ReloadOutlined />} loading={generating} onClick={genAll}>重新生成全部</Button>
            </>
          ) : (
            <Button type="primary" icon={<RobotOutlined />} loading={generating} onClick={genAll}>生成改编战略</Button>
          )}
          {summary?.generatedAt && (
            <Button icon={<SnippetsOutlined />} onClick={() => setExportOpen(true)}>导出企划书</Button>
          )}
        </Space>
      </Space>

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
          <Button type="primary" icon={<RobotOutlined />} loading={generating} onClick={genAll}>生成改编战略</Button>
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
                        onClick={() => regenModule(m.key)}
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
                                    <List.Item style={{ padding: '2px 0' }}>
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
                <Text type="secondary">备选方案：</Text>
                {(decideTarget.decision.alternative_options || []).map((alt, i) => (
                  <Tag key={i} style={{ marginTop: 4 }}>{alt.label || '方案'}</Tag>
                ))}
              </div>
            )}
            {decideTarget.status === 'modified' && (
              <Input.TextArea
                rows={3}
                value={userDecision}
                onChange={(e) => setUserDecision(e.target.value)}
                placeholder="填写你的修改结论…"
              />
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
