import { useState, useEffect } from 'react';
import {
  Card,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tag,
  Space,
  Typography,
  Switch,
  Progress,
  message,
  Spin,
  Empty,
  Popconfirm,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  ApiOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  EditOutlined,
  DeleteOutlined,
  ThunderboltOutlined,
  KeyOutlined,
} from '@ant-design/icons';
import api from '../services/api';

const { Title, Text, Paragraph } = Typography;

const PROVIDER_OPTIONS = [
  { label: 'OpenAI', value: 'openai', color: '#10a37f' },
  { label: 'Alibaba (DashScope)', value: 'alibaba', color: '#ff6a00' },
  { label: 'Anthropic', value: 'anthropic', color: '#d4a574' },
  { label: 'DeepSeek', value: 'deepseek', color: '#4d6bfe' },
  { label: 'ComfyUI (本地)', value: 'comfyui', color: '#8b5cf6' },
];

const SCENE_NAMES = {
  text2text: '文生文',
  text2image: '文生图',
  image2image: '图生图',
  text2video: '文生视频',
  image2video: '图生视频',
  text2voice: '文生语音',
  voiceClone: '语音克隆',
  text2music: '文生音乐',
  text2sound: '文生音效',
  lip2video: '口型同步',
};

export default function ApiConfig() {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState(null);
  const [testing, setTesting] = useState({});
  const [form] = Form.useForm();
  const [testResults, setTestResults] = useState({});

  const fetchConfigs = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/api-configs');
      setConfigs(res.data || []);
    } catch (e) {
      message.error('获取配置失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfigs();
  }, []);

  const handleTest = async (configId) => {
    setTesting((s) => ({ ...s, [configId]: true }));
    try {
      const res = await api.post('/api/adapters/test', { configId });
      setTestResults((s) => ({ ...s, [configId]: res.data }));
      message.success(res.data.success ? '连接成功' : '连接失败');
    } catch {
      setTestResults((s) => ({
        ...s,
        [configId]: { success: false, error: '测试请求失败' },
      }));
      message.error('测试失败');
    } finally {
      setTesting((s) => ({ ...s, [configId]: false }));
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editingConfig) {
        await api.put(`/api/api-configs/${editingConfig.id}`, values);
        message.success('更新成功');
      } else {
        await api.post('/api/api-configs', values);
        message.success('添加成功');
      }
      setModalOpen(false);
      form.resetFields();
      setEditingConfig(null);
      fetchConfigs();
    } catch (e) {
      if (e.errorFields) return;
      message.error('保存失败');
    }
  };

  const handleDelete = async (configId) => {
    try {
      await api.delete(`/api/api-configs/${configId}`);
      message.success('已删除');
      fetchConfigs();
    } catch {
      message.error('删除失败');
    }
  };

  const handleEdit = (config) => {
    setEditingConfig(config);
    form.setFieldsValue(config);
    setModalOpen(true);
  };

  // 计算各配置的场景覆盖度
  const getCoverage = (config) => {
    const capabilities = config.capabilities || [];
    const total = 10; // 总场景数
    return Math.round((capabilities.length / total) * 100);
  };

  return (
    <div style={{ padding: 24, height: '100%', overflow: 'auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0 }}>
            <ApiOutlined /> API 配置
          </Title>
          <Text type="secondary">管理 AI 服务提供商的连接配置，支持多 API 热切换</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditingConfig(null);
            form.resetFields();
            setModalOpen(true);
          }}
        >
          添加 API
        </Button>
      </div>

      <Spin spinning={loading}>
        {configs.length === 0 && !loading ? (
          <Empty
            description="还没有配置 API，点击「添加 API」开始"
            style={{ marginTop: 80 }}
          />
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
              gap: 16,
            }}
          >
            {configs.map((config) => {
              const testResult = testResults[config.id];
              const provider = PROVIDER_OPTIONS.find(
                (p) => p.value === config.model_type
              );
              const coverage = getCoverage(config);

              return (
                <Card
                  key={config.id}
                  style={{ borderRadius: 8 }}
                  actions={[
                    <EditOutlined
                      key="edit"
                      onClick={() => handleEdit(config)}
                    />,
                    <Popconfirm
                      key="delete"
                      title="确认删除？"
                      onConfirm={() => handleDelete(config.id)}
                    >
                      <DeleteOutlined style={{ color: '#ff4d4f' }} />
                    </Popconfirm>,
                  ]}
                >
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
                    <Badge
                      status={
                        testResult?.success
                          ? 'success'
                          : testResult?.success === false
                          ? 'error'
                          : 'default'
                      }
                      style={{ marginRight: 8 }}
                    />
                    <Title level={5} style={{ margin: 0, flex: 1 }}>
                      {config.name || '未命名'}
                    </Title>
                    <Tag color={provider?.color || 'default'}>{provider?.label}</Tag>
                  </div>

                  <Space direction="vertical" size="small" style={{ width: '100%' }}>
                    <div>
                      <Text type="secondary">
                        <KeyOutlined /> API Key:{' '}
                      </Text>
                      <Text code>{config.api_key ? '●●●●●●●●' : '未设置'}</Text>
                    </div>

                    {config.endpoint && (
                      <div>
                        <Text type="secondary">端点: </Text>
                        <Text code style={{ fontSize: 12 }}>
                          {config.endpoint}
                        </Text>
                      </div>
                    )}

                    <div style={{ marginTop: 8 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        场景覆盖度
                      </Text>
                      <Progress
                        percent={coverage}
                        size="small"
                        strokeColor={coverage > 60 ? '#52c41a' : '#faad14'}
                      />
                    </div>

                    <div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        可用能力:{' '}
                      </Text>
                      {(config.capabilities || []).length > 0 ? (
                        (config.capabilities || []).map((cap) => (
                          <Tag key={cap} style={{ marginBottom: 4 }}>
                            {SCENE_NAMES[cap] || cap}
                          </Tag>
                        ))
                      ) : (
                        <Tag>未检测</Tag>
                      )}
                    </div>

                    <Button
                      type="default"
                      size="small"
                      icon={<ThunderboltOutlined />}
                      loading={testing[config.id]}
                      onClick={() => handleTest(config.id)}
                      style={{ marginTop: 8 }}
                    >
                      {testing[config.id] ? '测试中...' : '测试连接'}
                    </Button>

                    {testResult && (
                      <div
                        style={{
                          marginTop: 8,
                          padding: 8,
                          borderRadius: 6,
                          background:
                            testResult.success ? '#f6ffed' : '#fff2f0',
                          border: `1px solid ${
                            testResult.success ? '#b7eb8f' : '#ffccc7'
                          }`,
                        }}
                      >
                        <Space>
                          {testResult.success ? (
                            <CheckCircleOutlined style={{ color: '#52c41a' }} />
                          ) : (
                            <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                          )}
                          <Text type={testResult.success ? 'success' : 'danger'}>
                            {testResult.success
                              ? `连接成功 (${testResult.latency || '?'}ms)`
                              : testResult.error || '连接失败'}
                          </Text>
                        </Space>
                      </div>
                    )}
                  </Space>
                </Card>
              );
            })}
          </div>
        )}
      </Spin>

      {/* 添加/编辑弹窗 */}
      <Modal
        title={editingConfig ? '编辑 API 配置' : '添加 API'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => {
          setModalOpen(false);
          setEditingConfig(null);
          form.resetFields();
        }}
        okText="保存"
        cancelText="取消"
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="name"
            label="配置名称"
            rules={[{ required: true }]}
          >
            <Input placeholder="例如：我的 OpenAI Key" />
          </Form.Item>
          <Form.Item
            name="model_type"
            label="服务商"
            rules={[{ required: true }]}
          >
            <Select
              options={PROVIDER_OPTIONS}
              placeholder="选择 AI 服务商"
            />
          </Form.Item>
          <Form.Item
            name="api_key"
            label="API Key"
            rules={[{ required: true }]}
          >
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <Form.Item name="endpoint" label="自定义端点 (可选)">
            <Input placeholder="https://api.openai.com/v1" />
          </Form.Item>
          <Form.Item name="model" label="默认模型 (可选)">
            <Input placeholder="gpt-4o / qwen-max / deepseek-chat" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
