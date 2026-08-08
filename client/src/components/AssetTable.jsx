import { useState, useCallback, useMemo } from 'react';
import { Table, Typography, Space, Image, Tag } from 'antd';
import { FileTextOutlined } from '@ant-design/icons';

const { Text } = Typography;

const ASSET_TYPES_MAP = {
  character: { label: '角色', color: '#1677ff' },
  scene: { label: '场景', color: '#52c41a' },
  prop: { label: '道具', color: '#fa8c16' },
  costume: { label: '服装', color: '#722ed1' },
  audio: { label: '音频', color: '#eb2f96' },
  storyboard: { label: '分镜', color: '#13c2c2' },
};

/**
 * 虚拟化资产表格
 * 使用 antd Table 内置虚拟滚动，支持大数据量高效渲染
 */
export default function AssetTable({ assets, selectedIds, onSelect, onRowClick, scrollY }) {
  const columns = useMemo(() => [
    {
      title: '预览',
      dataIndex: 'file_path',
      key: 'preview',
      width: 60,
      render: (path) =>
        path ? (
          <Image src={path} width={40} height={40} style={{ borderRadius: 4, objectFit: 'cover' }} preview={{ mask: null }} />
        ) : (
          <div style={{ width: 40, height: 40, borderRadius: 4, background: '#f5f5f5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileTextOutlined style={{ color: '#d9d9d9' }} />
          </div>
        ),
    },
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      ellipsis: true,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 80,
      filters: Object.entries(ASSET_TYPES_MAP).map(([k, v]) => ({ text: v.label, value: k })),
      onFilter: (value, record) => record.type === value,
      render: (type) => {
        const t = ASSET_TYPES_MAP[type] || {};
        return <Tag color={t.color}>{t.label || type}</Tag>;
      },
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      width: 250,
      ellipsis: true,
      render: (d) => d || <Text type="secondary">-</Text>,
    },
    {
      title: '标签',
      dataIndex: 'tags',
      key: 'tags',
      width: 150,
      render: (tags) =>
        tags && tags.length > 0
          ? tags.slice(0, 3).map((t) => <Tag key={t} style={{ fontSize: 11 }}>{t}</Tag>)
          : null,
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 110,
      sorter: (a, b) => new Date(a.created_at) - new Date(b.created_at),
      defaultSortOrder: 'descend',
      render: (d) => d ? new Date(d).toLocaleDateString('zh-CN') : '-',
    },
  ], []);

  const rowSelection = {
    selectedRowKeys: selectedIds,
    onChange: (keys) => onSelect?.(keys),
  };

  return (
    <Table
      rowKey="id"
      dataSource={assets}
      columns={columns}
      rowSelection={rowSelection}
      size="small"
      pagination={{
        pageSize: 50,
        showSizeChanger: true,
        showQuickJumper: true,
        pageSizeOptions: ['20', '50', '100', '200'],
        showTotal: (total, range) => `${range[0]}-${range[1]} / 共 ${total} 项`,
      }}
      onRow={(record) => ({
        onClick: () => onRowClick?.(record),
        style: { cursor: 'pointer' },
      })}
      scroll={{ y: scrollY || 'calc(100vh - 350px)', x: 900 }}
      locale={{ emptyText: '暂无资产' }}
    />
  );
}
