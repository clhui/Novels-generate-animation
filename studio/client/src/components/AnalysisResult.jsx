import {
  Typography, Descriptions, Tag, Space, Alert, List, Avatar, Empty, Tabs,
} from 'antd';

const { Paragraph } = Typography;

/**
 * AI 分析结果 tabs（从原 ProjectWorkspace 提取）
 * @param {object} analysis project.analysis_data
 */
export default function AnalysisResult({ analysis = {} }) {
  const wb = analysis.worldbuilding || {};
  return (
    <Tabs
      items={[
        {
          key: 'summary',
          label: '故事梗概',
          children: <Paragraph>{analysis.summary || '（无）'}</Paragraph>,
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
              {wb.rules && <Alert type="info" showIcon message="世界观规则" description={wb.rules} style={{ marginBottom: 12 }} />}
              <List
                dataSource={wb.locations || []}
                renderItem={(l) => (
                  <List.Item>
                    <List.Item.Meta title={l.name} description={l.description || '-'} />
                  </List.Item>
                )}
              />
            </div>
          ),
        },
        {
          key: 'style',
          label: '艺术风格',
          children: <Paragraph>{analysis.artStyle || '（未分析）'}</Paragraph>,
        },
      ]}
    />
  );
}
