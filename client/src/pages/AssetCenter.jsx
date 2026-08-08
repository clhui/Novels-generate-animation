import { useEffect, useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import {
  Card,
  Input,
  Select,
  Button,
  Space,
  Tag,
  Typography,
  Image,
  Spin,
  Empty,
  Segmented,
  Tree,
  Dropdown,
  message,
  Popconfirm,
  Table,
  Tooltip,
  Badge,
} from 'antd';
import {
  SearchOutlined,
  PlusOutlined,
  DeleteOutlined,
  ExportOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  FileTextOutlined,
  UserOutlined,
  EnvironmentOutlined,
  ToolOutlined,
  SkinOutlined,
  SoundOutlined,
  PictureOutlined,
  EyeOutlined,
  EditOutlined,
  DownloadOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import useAssetStore from '../stores/assetStore';
import AssetFormDialog from '../components/AssetFormDialog';

const { Title, Text } = Typography;

const ASSET_TYPES = [
  { key: 'character', label: '角色', icon: <UserOutlined />, color: '#1677ff' },
  { key: 'scene', label: '场景', icon: <EnvironmentOutlined />, color: '#52c41a' },
  { key: 'prop', label: '道具', icon: <ToolOutlined />, color: '#fa8c16' },
  { key: 'costume', label: '服装', icon: <SkinOutlined />, color: '#722ed1' },
  { key: 'audio', label: '音频', icon: <SoundOutlined />, color: '#eb2f96' },
  { key: 'storyboard', label: '分镜', icon: <PictureOutlined />, color: '#13c2c2' },
];

export default function AssetCenter() {
  const { id } = useParams();
  const {
    assets,
    filtered,
    selectedIds,
    viewMode,
    loading,
    fetchAssets,
    setFilter,
    setSearch,
    toggleSelect,
    selectAll,
    clearSelection,
    setViewMode,
    deleteAsset,
    batchDelete,
  } = useAssetStore();

  const [filterType, setFilterType] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [detailAsset, setDetailAsset] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editAsset, setEditAsset] = useState(null);

  useEffect(() => {
    fetchAssets(id);
  }, [id, fetchAssets]);

  const handleTypeFilter = (type) => {
    const newType = filterType === type ? null : type;
    setFilterType(newType);
    setFilter(newType);
  };

  const handleSearch = (value) => {
    setSearchText(value);
    setSearch(value);
  };

  // 统计
  const counts = useMemo(() => {
    const c = {};
    ASSET_TYPES.forEach((t) => {
      c[t.key] = assets.filter((a) => a.type === t.key).length;
    });
    return c;
  }, [assets]);

  // 表格列定义
  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <Space>
          {record.file_path ? (
            <Image
              src={record.file_path}
              width={32}
              height={32}
              style={{ borderRadius: 4, objectFit: 'cover' }}
              preview={{ mask: <EyeOutlined /> }}
            />
          ) : (
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 4,
                background: '#f0f0f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileTextOutlined />
            </div>
          )}
          <Text strong>{name}</Text>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 80,
      render: (type) => {
        const t = ASSET_TYPES.find((at) => at.key === type);
        return <Tag color={t?.color}>{t?.label || type}</Tag>;
      },
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      width: 200,
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (d) => new Date(d).toLocaleDateString('zh-CN'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="预览">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => setDetailAsset(record)}
            />
          </Tooltip>
          <Tooltip title="重新生成">
            <Button type="text" size="small" icon={<ReloadOutlined />} />
          </Tooltip>
          <Popconfirm
            title="确认删除？"
            onConfirm={() => deleteAsset(id, record.id)}
          >
            <Tooltip title="删除">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 120 }}>
        <Spin size="large" tip="加载资产..." />
      </div>
    );
  }

  return (
    <div style={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      {/* 左侧类型导航 */}
      <div
        style={{
          width: 200,
          borderRight: '1px solid #f0f0f0',
          padding: 16,
          overflow: 'auto',
          flexShrink: 0,
          background: '#fafafa',
        }}
      >
        <Title level={5} style={{ marginBottom: 12 }}>
          资产分类
        </Title>
        {ASSET_TYPES.map((t) => (
          <div
            key={t.key}
            onClick={() => handleTypeFilter(t.key)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderRadius: 6,
              cursor: 'pointer',
              marginBottom: 4,
              background: filterType === t.key ? '#e6f4ff' : 'transparent',
              color: filterType === t.key ? '#1677ff' : 'inherit',
              transition: 'all 0.2s',
            }}
          >
            <Space>
              {t.icon}
              <span>{t.label}</span>
            </Space>
            <Badge count={counts[t.key]} size="small" overflowCount={999} />
          </div>
        ))}
      </div>

      {/* 右侧主内容 */}
      <div style={{ flex: 1, padding: 16, overflow: 'auto' }}>
        {/* 工具栏 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            gap: 12,
          }}
        >
          <Space>
            <Input
              placeholder="搜索资产..."
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => handleSearch(e.target.value)}
              allowClear
              style={{ width: 280 }}
            />
            {filterType && (
              <Tag
                closable
                onClose={() => handleTypeFilter(filterType)}
                color={
                  ASSET_TYPES.find((t) => t.key === filterType)?.color
                }
              >
                {ASSET_TYPES.find((t) => t.key === filterType)?.label}
              </Tag>
            )}
          </Space>

          <Space>
            {selectedIds.length > 0 && (
              <>
                <Text type="secondary">已选 {selectedIds.length} 项</Text>
                <Popconfirm
                  title={`确认删除选中的 ${selectedIds.length} 个资产？`}
                  onConfirm={() => batchDelete(id)}
                >
                  <Button danger icon={<DeleteOutlined />} size="small">
                    批量删除
                  </Button>
                </Popconfirm>
                <Button icon={<ExportOutlined />} size="small">
                  批量导出
                </Button>
              </>
            )}
            <Segmented
              size="small"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'grid', icon: <AppstoreOutlined /> },
                { value: 'list', icon: <UnorderedListOutlined /> },
              ]}
            />
            <Button type="primary" icon={<PlusOutlined />} size="small"
              onClick={() => { setEditAsset(null); setFormOpen(true); }}>
              新建资产
            </Button>
          </Space>
        </div>

        {/* 内容区 */}
        {filtered.length === 0 ? (
          <Empty
            description={
              filterType || searchText
                ? '没有匹配的资产'
                : '还没有资产，开始生成吧'
            }
            style={{ marginTop: 60 }}
          />
        ) : viewMode === 'grid' ? (
          /* 网格视图 */
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
              gap: 12,
            }}
          >
            {filtered.map((asset) => {
              const typeInfo = ASSET_TYPES.find((t) => t.key === asset.type);
              const isSelected = selectedIds.includes(asset.id);
              return (
                <Card
                  key={asset.id}
                  hoverable
                  size="small"
                  style={{
                    borderRadius: 8,
                    border: isSelected ? '2px solid #1677ff' : undefined,
                  }}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey) {
                      toggleSelect(asset.id);
                    } else {
                      setDetailAsset(asset);
                    }
                  }}
                  cover={
                    asset.file_path ? (
                      <div
                        style={{
                          height: 140,
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: '#f5f5f5',
                        }}
                      >
                        <img
                          src={asset.file_path}
                          alt={asset.name}
                          style={{
                            maxWidth: '100%',
                            maxHeight: '100%',
                            objectFit: 'cover',
                          }}
                        />
                      </div>
                    ) : (
                      <div
                        style={{
                          height: 140,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: '#f5f5f5',
                          fontSize: 36,
                          color: '#d9d9d9',
                        }}
                      >
                        {typeInfo?.icon || <FileTextOutlined />}
                      </div>
                    )
                  }
                >
                  <Card.Meta
                    title={
                      <Text
                        ellipsis
                        style={{ fontSize: 13 }}
                      >
                        {asset.name}
                      </Text>
                    }
                    description={
                      <Tag color={typeInfo?.color} style={{ fontSize: 11 }}>
                        {typeInfo?.label}
                      </Tag>
                    }
                  />
                </Card>
              );
            })}
          </div>
        ) : (
          /* 列表视图 */
          <Table
            rowKey="id"
            dataSource={filtered}
            columns={columns}
            size="small"
            pagination={{ pageSize: 20, showSizeChanger: false }}
            rowSelection={{
              selectedRowKeys: selectedIds,
              onChange: (keys) => {
                clearSelection();
                keys.forEach((k) => toggleSelect(k));
              },
            }}
            onRow={(record) => ({
              onClick: () => setDetailAsset(record),
              style: { cursor: 'pointer' },
            })}
            scroll={{ y: 'calc(100vh - 320px)' }}
          />
        )}

        {/* 资产详情抽屉 */}
        {detailAsset && (
          <Card
            title={detailAsset.name}
            extra={
              <Space>
                <Button type="link" icon={<EditOutlined />}
                  onClick={() => { setEditAsset(detailAsset); setFormOpen(true); }}>
                  编辑
                </Button>
                <Button type="text" onClick={() => setDetailAsset(null)}>
                  关闭
                </Button>
              </Space>
            }
            style={{ marginTop: 16 }}
          >
            <div style={{ display: 'flex', gap: 16 }}>
              {detailAsset.file_path && (
                <Image
                  src={detailAsset.file_path}
                  width={300}
                  style={{ borderRadius: 8 }}
                />
              )}
              <div style={{ flex: 1 }}>
                <Space direction="vertical" size="small">
                  <Tag
                    color={
                      ASSET_TYPES.find((t) => t.key === detailAsset.type)?.color
                    }
                  >
                    {ASSET_TYPES.find((t) => t.key === detailAsset.type)?.label}
                  </Tag>
                  <Text>{detailAsset.description || '暂无描述'}</Text>
                  {detailAsset.prompt && (
                    <div>
                      <Text type="secondary">生成提示词：</Text>
                      <Paragraph
                        style={{
                          marginTop: 4,
                          padding: 8,
                          background: '#fafafa',
                          borderRadius: 4,
                          fontSize: 12,
                        }}
                      >
                        {detailAsset.prompt}
                      </Paragraph>
                    </div>
                  )}
                </Space>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* 资产创建/编辑对话框 */}
      <AssetFormDialog
        projectId={id}
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditAsset(null); }}
        editAsset={editAsset}
        characters={assets.filter((a) => a.type === 'character')}
      />
    </div>
  );
}
