import {
  Descriptions, Tag, Space, Alert, List, Avatar, Empty, Tabs,
} from 'antd';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** markdown 排版样式：全局类 .md-body（StrategyPage 等处同名复用），组件内联 <style>，不新建全局样式文件 */
const MD_BODY_CSS = `
.md-body { line-height: 1.6; word-break: break-word; }
.md-body > :last-child { margin-bottom: 0; }
.md-body p { margin: 0 0 8px; }
.md-body h1, .md-body h2, .md-body h3, .md-body h4 { margin: 12px 0 8px; }
.md-body ul, .md-body ol { margin: 0 0 8px; padding-left: 22px; }
.md-body pre { background: #f5f5f5; padding: 12px; border-radius: 6px; overflow: auto; margin: 8px 0; }
.md-body code { background: #f5f5f5; padding: 1px 6px; border-radius: 4px; font-size: 0.9em; }
.md-body pre code { background: transparent; padding: 0; font-size: 12px; }
.md-body table { border-collapse: collapse; margin: 8px 0; }
.md-body th, .md-body td { border: 1px solid #d9d9d9; padding: 6px 12px; }
.md-body th { background: #fafafa; }
.md-body blockquote { margin: 8px 0; padding: 2px 12px; border-left: 4px solid #d9d9d9; color: rgba(0, 0, 0, 0.45); }
.md-body a { color: #1677ff; }
`;

/**
 * 长文本字段（梗概/风格/规则/描述类）统一走 markdown 渲染；
 * 结构化字段（角色属性等短字段）仍保持原结构化展示。
 */
function Md({ text, fallback = '-' }) {
  if (typeof text !== 'string' || !text.trim()) return <>{fallback}</>;
  return (
    <div className="md-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </div>
  );
}

/**
 * AI 分析结果 tabs（从原 ProjectWorkspace 提取）
 * @param {object} analysis project.analysis_data
 */
export default function AnalysisResult({ analysis = {} }) {
  const wb = analysis.worldbuilding || {};
  return (
    <div>
      <style>{MD_BODY_CSS}</style>
      <Tabs
        items={[
          {
            key: 'summary',
            label: '故事梗概',
            children: <Md text={analysis.summary} fallback="（无）" />,
          },
          {
            key: 'structure',
          label: '结构分析',
          children: analysis.structure ? (
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="三幕结构">{analysis.structure.threeAct || '-'}</Descriptions.Item>
              <Descriptions.Item label="高潮点">{analysis.structure.climax || '-'}</Descriptions.Item>
              <Descriptions.Item label="主题">{Array.isArray(analysis.structure.themes) ? analysis.structure.themes.join('、') : '-'}</Descriptions.Item>
            </Descriptions>
          ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />,
        },
        {
          key: 'characters',
          label: `角色 (${(analysis.characters || []).length})`,
          children: (
            <List
              dataSource={analysis.characters || []}
              renderItem={(c) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<Avatar style={{ background: '#722ed1' }}>{String(c.name || '?')[0]}</Avatar>}
                    title={<Space>{c.name} <Tag>{c.role || '配角'}</Tag></Space>}
                    description={
                      <div>
                        <div><b>性格：</b>{c.personality || '-'}</div>
                        <div><b>外貌：</b>{c.appearance || '-'}</div>
                        {c.voice && <div><b>声音：</b>{c.voice}</div>}
                        {c.relationship && <div><b>关系：</b>{c.relationship}</div>}
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          ),
        },
        {
          key: 'world',
          label: `世界观 (${(wb.locations || []).length})`,
          children: (
            <div>
              {wb.rules && <Alert type="info" showIcon message="世界观规则" description={<Md text={wb.rules} fallback="" />} style={{ marginBottom: 12 }} />}
              <List
                dataSource={wb.locations || []}
                renderItem={(l) => (
                  <List.Item>
                    <List.Item.Meta title={l.name} description={<Md text={l.description} fallback="-" />} />
                  </List.Item>
                )}
              />
            </div>
          ),
        },
        {
          key: 'style',
          label: '艺术风格',
          children: <Md text={analysis.artStyle} fallback="（未分析）" />,
        },
      ]}
      />
    </div>
  );
}
