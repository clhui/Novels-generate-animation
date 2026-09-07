import { useEffect, useState } from 'react';
import { Card, Empty, Space, Typography, message, Alert, Tag, Collapse, Tooltip, Modal, Button } from 'antd';
import { FileTextOutlined, DownloadOutlined } from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import { useProjectStore } from '../../../stores/projectStore';
import { projectApi, strategyApi } from '../../../services/studioApi';
import { downloadText, safeFileName } from '../../../services/exportFile';
import { StepRunButton } from '../StepShell';
import PromptConfig from '../../PromptConfig';

const { Paragraph } = Typography;

// —— 改编稿完整度判断 ——
// 原文低于此字数时，字数比必然 ≥1（短原文一展开就"变长"），"完整/多出%"没有意义，不能用来衡量完整度
const MIN_SOURCE_FOR_RATIO = 200;

/** 从 API endpoint 提取域名用于展示（完整 URL 放 Tooltip）；解析失败返回空串 */
function hostOf(u) {
  try { return new URL(u).host; } catch { return ''; }
}

/** 改编稿是否疑似被中途截断：结尾停在未收尾的标记 / 半句 / 分场（模型中途收笔的典型残影） */
function looksTruncated(text) {
  const t = (text || '').trimEnd();
  if (!t) return false;
  const tail = t.slice(-32);
  if (/[，、；,;]$/.test(t)) return true;                        // 停在逗号/顿号/分号 = 半句（完整的中文文本不会这样收尾）
  if (/[一-鿿]$/.test(t) && !/[完终]$/.test(t)) return true;  // 停在一个汉字上 = 半字被掐断（如「然后——它咬住林」）；但「完/终」收尾是完结标记
  if (/[（(“『「]$/.test(t)) return true;                       // 停在未闭合括号/引号（直引号 " ' 开闭同形，不能判）
  if (/…{2,}/.test(tail)) return true;                          // 省略号收尾
  if (/未完待续|待续|（略）|\[略\]|此处省略/.test(tail)) return true;   // 显式"略"
  if (/#{1,6}\s*[^\n]*第[^\n]*[集幕][^\n]*$/.test(t)) return true;   // 正文戛然而止于分集/分场标题（含带剧名的标题行）
  // 停在小节标签/标题行上（如「**【镜头2·中景】**」「### 【场景一】… · 日」）：标签后面必然还有正文。
  // 用户 v10 案例：结尾正是完整闭合的 **【镜头2·中景·林尘独行】**，成对 ** / 无标点异常，此前规则全部漏检。
  // 「【全剧终】【完】」这类完结标记是合法收尾，须排除。
  const lastLine = t.slice(t.lastIndexOf('\n') + 1);
  if (/^#{1,6}\s+\S/.test(lastLine) && !/完|终/.test(lastLine)) return true;
  const label = t.match(/(\*{0,2})【([^】]{0,30})】\1\s*$/) || t.match(/\*{0,2}\[([^\]\n]{1,30})\]\*{0,2}\s*$/);
  if (label && !/完|终|谢/.test(label[2] || label[3] || '')) return true;
  // 未闭合加粗：只看末尾 500 字。真实截断永远发生在输出末尾；正文中间残留的孤立 **（续写不会回头补闭合）
  // 若按全局计数会永久为奇数，导致截断误报永不消失
  if (((t.slice(-500).match(/\*\*/g) || []).length % 2) === 1) return true;
  if (/《[^》]*$/.test(t)) return true;                          // 未闭合书名号
  if (/[：—]$/.test(tail)) return true;                          // 停在未闭合冒号/破折号
  return false;
}

/**
 * 步骤4 改编稿：基于已拍板改编战略生成影视化改编稿，作为后续剧集/分镜的全文基线。
 */
export default function AdaptationStepPanel() {
  const { currentProject, patchProject } = useProjectStore();
  const { id } = useParams();
  const adapted = currentProject?.adapted_script || '';
  const [staleness, setStaleness] = useState(null);
  const [meta, setMeta] = useState(null);
  const [history, setHistory] = useState([]);

  // 改编战略重生成后，改编稿可能基于旧版战略（接口失败静默忽略）
  useEffect(() => {
    if (!id) return;
    strategyApi.staleness(id).then(setStaleness).catch(() => {});
  }, [id]);

  // 当前改编稿的模型/温度/时间戳等元信息（接口失败静默，不影响截断判断与字数比）
  const loadAdaptationMeta = () => {
    if (!id) { setMeta(null); return; }
    projectApi.adaptationMeta(id).then(setMeta).catch(() => {});
  };
  // 改编稿历史版本（最新在前；接口失败静默）
  const loadAdaptationHistory = () => {
    if (!id) { setHistory([]); return; }
    projectApi.adaptationHistory(id).then((data) => setHistory(Array.isArray(data) ? data : [])).catch(() => {});
  };

  useEffect(() => { loadAdaptationMeta(); }, [id]);
  useEffect(() => { loadAdaptationHistory(); }, [id]);

  // 改编前后字数对比，帮助察觉细节丢失
  const originalLen = Math.min((currentProject?.content || '').length, 12000); // 后端喂给模型的原文上限
  const adaptedLen = adapted.length;
  const ratio = originalLen ? adaptedLen / originalLen : 1;
  const truncated = looksTruncated(adapted);

  // 完整度判定：优先看「是否疑似截断」；其次原文过短时字数比失真（短原文一展开必然变长，"完整/多出%"无意义）；否则才用比值
  const coverage = truncated
    ? { alertType: 'warning', color: 'warning', text: '疑似截断（未写完）' }
    : (originalLen && originalLen < MIN_SOURCE_FOR_RATIO)
      ? { alertType: 'info', color: 'default', text: '原文过短，请核对覆盖' }
      : ratio >= 1
        ? { alertType: 'success', color: 'success', text: '内容完整（未压缩）' }
        : ratio >= 0.8
          ? { alertType: 'info', color: 'blue', text: '保留良好' }
          : { alertType: 'warning', color: 'warning', text: '内容保留偏低，注意细节丢失' };

  const coverageHint = truncated
    ? '改编稿结尾像中途停笔（残留在未收尾的标记/半句），建议重新生成一次。'
    : (originalLen && originalLen < MIN_SOURCE_FOR_RATIO)
      ? `原文仅 ${originalLen} 字，改编稿由模型据此展开；字数比已失真，请人工核对剧情是否覆盖完整。`
      : ratio < 1
        ? `改编后比改编依据少了约 ${((1 - ratio) * 100).toFixed(0)}% 字数`
        : `改编后比改编依据多出约 ${((ratio - 1) * 100).toFixed(0)}% 字数（剧本化展开属正常）`;

  const handleRestore = (v) => {
    Modal.confirm({
      title: '恢复此版本',
      content: `确定将改编稿恢复为 v${v.version} 版本吗？当前改编稿将被该版本覆盖。`,
      okText: '恢复',
      cancelText: '取消',
      onOk: () =>
        projectApi.adaptationRestore(id, v.id)
          .then((p) => {
            patchProject(p);
            message.success('已恢复该版本');
            loadAdaptationHistory();
            loadAdaptationMeta();
          })
          .catch((e) => message.error(e.message || '恢复失败')),
    });
  };

  const genAdaptation = async () => {
    try {
      const p = await projectApi.adaptation(id);
      patchProject(p);
      message.success('改编稿已生成，后续步骤将基于改编稿');
    } catch (e) {
      message.error(e.message || '生成失败');
    }
  };

  // 导出当前改编稿为 TXT（带元信息头），纯前端下载
  const handleExport = () => {
    const header = [
      `项目：${currentProject?.title || ''}`,
      `版本：${meta ? `v${meta.version}` : '当前稿'}`,
      `生成时间：${meta?.created_at || ''}`,
      `模型：${meta?.model || '未知'}（配置：${meta?.config_name || '未知'} · 接口：${meta?.endpoint || '未知'}）`,
      `字数：${adaptedLen}`,
      ''.padEnd(40, '='),
      '',
    ].join('\n');
    downloadText(
      `改编稿_${safeFileName(currentProject?.title)}_${meta ? `v${meta.version}_` : ''}${adaptedLen}字.txt`,
      header + adapted
    );
    message.success('改编稿已导出');
  };

  return (
    <Card>
      {staleness?.adaptation?.stale && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`改编战略已更新（修订 v${staleness.revision}），当前改编稿基于旧版战略，建议重新生成`}
        />
      )}
      <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
        <PromptConfig projectId={id} stepKey="adaptation" />
        <StepRunButton stepKey="adaptation" ctaLabel={adapted ? '重新生成改编稿' : '生成改编稿'} showParams="text" title="生成改编稿确认" okText="开始生成" />
      </Space>
      {adapted ? (
        <Card
          size="small"
          title={<Space><FileTextOutlined /> 改编稿</Space>}
          extra={<Button size="small" icon={<DownloadOutlined />} onClick={handleExport}>导出 TXT</Button>}
          style={{ background: '#fafafa' }}
        >
          <Alert
            type={coverage.alertType}
            showIcon
            style={{ marginBottom: 12 }}
            message={
              <Space wrap>
                <span>改编依据 {originalLen.toLocaleString()} 字</span>
                <span>→</span>
                <strong>改编后 {adaptedLen.toLocaleString()} 字</strong>
                <Tag color={coverage.color}>{coverage.text}</Tag>
                {meta && (
                  <Space size={4} wrap>
                    <Tooltip title={`API 接口 ${meta.endpoint || '未知'} · 供应商 ${meta.provider || '未知'} · temp ${meta.temperature || '-'} · ${meta.created_at || ''}`}>
                      <Tag color="geekblue" style={{ marginInlineEnd: 0 }}>v{meta.version}</Tag>
                    </Tooltip>
                    <Tooltip title={`API 接口 ${meta.endpoint || '未知'}（配置：${meta.config_name || '未知'}）`}>
                      <Tag color="cyan" style={{ marginInlineEnd: 0 }}>{hostOf(meta.endpoint) || meta.provider || '未知接口'}</Tag>
                    </Tooltip>
                    <Tooltip title={`配置 ${meta.config_name || '未知'} · 供应商 ${meta.provider || '未知'} · temp ${meta.temperature || '-'} · ${meta.created_at || ''}`}>
                      <Tag color="purple" style={{ marginInlineEnd: 0 }}>由 {meta.model || meta.config_name || '未知模型'} 生成</Tag>
                    </Tooltip>
                  </Space>
                )}
              </Space>
            }
            description={coverageHint}
          />
          <Paragraph className="prompt-text" style={{ maxHeight: 460, overflow: 'auto', marginBottom: 0 }}>
            {adapted}
          </Paragraph>
          {history.length > 0 && (
            <Collapse
              ghost
              style={{ marginTop: 12 }}
              items={[
                {
                  key: 'history',
                  label: `历史版本（${history.length}）`,
                  children: (
                    <Collapse
                      ghost
                      items={history.map((v, idx) => {
                        // 当前版本以 meta 的判定为准（恢复旧版本后最新行 ≠ 当前稿），meta 未加载时退回首行
                        const isCurrent = meta ? v.version === meta.version : idx === 0;
                        const canRestore = !!v.script && !isCurrent;
                        return {
                          key: String(v.id),
                          label: (
                            <Space style={{ width: '100%', justifyContent: 'space-between' }} wrap>
                              <span>
                                v{v.version} · {v.model || '未知模型'} · {hostOf(v.endpoint) || v.provider || '未知接口'} · {v.content_len}字 · {v.created_at}
                              </span>
                              {isCurrent && <Tag color="success">当前</Tag>}
                            </Space>
                          ),
                          children: (
                            <>
                              {v.script ? (
                                <Paragraph className="prompt-text" style={{ maxHeight: 200, overflow: 'auto', marginBottom: 8 }}>
                                  {v.script}
                                </Paragraph>
                              ) : (
                                <Paragraph style={{ color: '#999', marginBottom: 8 }}>旧版本无全文快照，仅保留元信息</Paragraph>
                              )}
                              {canRestore && (
                                <Button size="small" onClick={() => handleRestore(v)}>恢复此版本</Button>
                              )}
                            </>
                          ),
                        };
                      })}
                    />
                  ),
                },
              ]}
            />
          )}
        </Card>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="尚未生成改编稿">
          <FileTextOutlined />
          <div style={{ marginTop: 8 }}>完成「改编战略」拍板后，点击「生成改编稿」</div>
        </Empty>
      )}
    </Card>
  );
}
