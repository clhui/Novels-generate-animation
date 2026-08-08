import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Upload,
  Space,
  Tag,
  Popconfirm,
  Empty,
  Spin,
  message,
  Typography,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  UploadOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import useProjectStore from '../stores/projectStore';

const { TextArea } = Input;
const { Title } = Typography;

const STATUS_MAP = {
  draft: { color: 'default', label: '草稿' },
  in_progress: { color: 'processing', label: '制作中' },
  completed: { color: 'success', label: '已完成' },
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { projects, loading, fetchProjects, createProject, deleteProject } =
    useProjectStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      setCreating(true);
      const project = await createProject(values);
      message.success('项目创建成功');
      setModalOpen(false);
      form.resetFields();
      navigate(`/project/${project.id}`);
    } catch (err) {
      if (err.errorFields) return; // 表单验证错误
      message.error('创建失败: ' + (err.response?.data?.error || err.message));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteProject(id);
      message.success('已删除');
    } catch {
      message.error('删除失败');
    }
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
        <Title level={3} style={{ margin: 0 }}>
          我的项目
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          size="large"
          onClick={() => setModalOpen(true)}
        >
          新建项目
        </Button>
      </div>

      <Spin spinning={loading}>
        {projects.length === 0 && !loading ? (
          <Empty
            description="还没有项目，点击「新建项目」上传小说开始创作"
            style={{ marginTop: 80 }}
          >
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setModalOpen(true)}
            >
              新建项目
            </Button>
          </Empty>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
              gap: 16,
            }}
          >
            {projects.map((project) => (
              <Card
                key={project.id}
                hoverable
                onClick={() => navigate(`/project/${project.id}`)}
                style={{ borderRadius: 8 }}
                actions={[
                  <EditOutlined
                    key="edit"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/project/${project.id}`);
                    }}
                  />,
                  <Popconfirm
                    key="delete"
                    title="确认删除此项目？"
                    onConfirm={(e) => {
                      e?.stopPropagation();
                      handleDelete(project.id);
                    }}
                    onCancel={(e) => e?.stopPropagation()}
                  >
                    <DeleteOutlined
                      onClick={(e) => e.stopPropagation()}
                      style={{ color: '#ff4d4f' }}
                    />
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  avatar={
                    <FileTextOutlined
                      style={{ fontSize: 32, color: '#1677ff' }}
                    />
                  }
                  title={
                    <Space>
                      {project.title}
                      <Tag color={STATUS_MAP[project.status]?.color}>
                        {STATUS_MAP[project.status]?.label || project.status}
                      </Tag>
                    </Space>
                  }
                  description={
                    <div>
                      <div style={{ marginBottom: 8 }}>
                        {project.author && (
                          <Tag>{project.author}</Tag>
                        )}
                        {project.genre && (
                          <Tag color="blue">{project.genre}</Tag>
                        )}
                      </div>
                      <div style={{ color: '#8c8c8c', fontSize: 12 }}>
                        创建于{' '}
                        {new Date(project.created_at).toLocaleDateString(
                          'zh-CN'
                        )}
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <Tag
                          icon={<PlayCircleOutlined />}
                          color="blue"
                        >
                          步骤 {project.current_step || 1}/7
                        </Tag>
                      </div>
                    </div>
                  }
                />
              </Card>
            ))}
          </div>
        )}
      </Spin>

      {/* 新建项目弹窗 */}
      <Modal
        title="新建项目"
        open={modalOpen}
        onOk={handleCreate}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
        }}
        confirmLoading={creating}
        okText="创建"
        cancelText="取消"
        width={560}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="title"
            label="项目名称"
            rules={[{ required: true, message: '请输入项目名称' }]}
          >
            <Input placeholder="例如：三体·第一章" />
          </Form.Item>
          <Form.Item name="author" label="作者">
            <Input placeholder="原著作者" />
          </Form.Item>
          <Form.Item name="genre" label="类型">
            <Select
              placeholder="选择类型"
              allowClear
              options={[
                { label: '科幻', value: '科幻' },
                { label: '玄幻', value: '玄幻' },
                { label: '都市', value: '都市' },
                { label: '历史', value: '历史' },
                { label: '悬疑', value: '悬疑' },
                { label: '言情', value: '言情' },
                { label: '武侠', value: '武侠' },
                { label: '其他', value: '其他' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="content"
            label="小说内容"
            rules={[{ required: true, message: '请粘贴小说内容或上传文件' }]}
          >
            <TextArea
              rows={8}
              placeholder="在此粘贴小说文本内容..."
            />
          </Form.Item>
          <Form.Item name="file" label="或上传文件">
            <Upload beforeUpload={() => false} maxCount={1}>
              <Button icon={<UploadOutlined />}>选择 .txt 文件</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
