import { useEffect, useState } from 'react';
import {
  Card, Table, Button, Space, Tag, Typography, Modal, Form, Input, Select,
  Upload, message, Popconfirm, Empty, Tooltip,
} from 'antd';
import {
  PlusOutlined, UploadOutlined, DeleteOutlined, PlayCircleOutlined,
  FileTextOutlined, RightOutlined, RocketOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { projectApi } from '../services/studioApi';
import { STEPS } from '../components/Steps/stepConfig';

const GENRE_OPTIONS = ['科幻', '奇幻', '玄幻', '都市', '历史', '古典名著', '悬疑', '爱情', '喜剧', '其他'];

// 流程步骤由 stepConfig 权威定义（含 改编战略/改编稿），Dashboard 复用，避免与主流程步数错位
const STEP_TITLES = STEPS.map((s) => s.title);
const STEP_KEYS = STEPS.map((s) => s.key);

function MiniStepDots({ current, onPick }) {
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      {STEPS.map((s, i) => {
        const done = current > i + 1;
        const active = current === i + 1;
        return (
          <Tooltip key={s.key} title={`${i + 1}. ${s.title}`}>
            <span
              onClick={(e) => { e.stopPropagation(); onPick && onPick(i + 1); }}
              style={{
                width: 12, height: 12, borderRadius: 6, cursor: onPick ? 'pointer' : 'default',
                background: done ? '#52c41a' : active ? '#722ed1' : '#e0d6f0',
                boxShadow: active ? '0 0 0 3px rgba(114,46,209,.2)' : undefined,
                display: 'inline-block',
              }}
            />
          </Tooltip>
        );
      })}
    </div>
  );
}

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const list = await projectApi.list();
      setProjects(list);
    } catch (e) {
      message.error(e.message || '加载项目失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onCreate = async () => {
    const values = await form.validateFields();
    try {
      const p = await projectApi.create(values);
      message.success('项目创建成功');
      setModalOpen(false);
      form.resetFields();
      navigate(`/project/${p.id}`);
    } catch (e) {
      message.error(e.message || '创建失败');
    }
  };

  const onUpload = async (file) => {
    setUploading(true);
    try {
      const p = await projectApi.upload(file, form.getFieldValue('genre'));
      message.success(`导入成功：${p.title}`);
      setModalOpen(false);
      form.resetFields();
      navigate(`/project/${p.id}`);
    } catch (e) {
      message.error(e.message || '导入失败');
    } finally {
      setUploading(false);
    }
    return false; // 阻止默认上传
  };

  const onDelete = async (id) => {
    try {
      await projectApi.remove(id);
      message.success('已删除');
      load();
    } catch (e) {
      message.error(e.message || '删除失败');
    }
  };

  // 继续制作：最近的进行中项目（无则取最近更新）
  const hero = projects.find((p) => p.status === 'in_progress') || projects.find((p) => p.status !== 'completed') || projects[0];
  const statusColor = { draft: 'default', in_progress: 'processing', completed: 'success' };

  const columns = [
    { title: '标题', dataIndex: 'title', render: (t, r) => (
      <Space>
        <FileTextOutlined style={{ color: '#722ed1' }} />
        <Typography.Link onClick={() => navigate(`/project/${r.id}`)}>{t}</Typography.Link>
      </Space>
    )},
    { title: '作者', dataIndex: 'author', width: 110 },
    { title: '类型', dataIndex: 'genre', width: 100, render: (g) => g ? <Tag>{g}</Tag> : '-' },
    { title: '状态', dataIndex: 'status', width: 95, render: (s) => <Tag color={statusColor[s]}>{({ draft: '草稿', in_progress: '制作中', completed: '已完成' })[s] || s}</Tag> },
    { title: '进度', dataIndex: 'current_step', width: 170, render: (v, r) => (
      <Space size={10}>
        <MiniStepDots current={v} onPick={(step) => navigate(`/project/${r.id}/step/${STEP_KEYS[Math.min(Math.max(step, 1), STEP_KEYS.length) - 1]}`)} />
        <span style={{ fontSize: 12, color: '#888' }}>{STEP_TITLES[Math.min(Math.max(v, 1), STEP_KEYS.length) - 1]}</span>
      </Space>
    )},
    { title: '更新时间', dataIndex: 'updated_at', width: 150, render: (v) => v ? dayjs(v).format('MM-DD HH:mm') : '-' },
    { title: '操作', width: 170, render: (_, r) => (
      <Space>
        <Button size="small" type="primary" ghost icon={<PlayCircleOutlined />} onClick={() => navigate(`/project/${r.id}`)}>进入</Button>
        <Button
          size="small"
          type="primary"
          icon={<RightOutlined />}
          onClick={() => navigate(`/project/${r.id}/step/${STEP_KEYS[Math.min(Math.max(r.current_step || 1, 1), STEP_KEYS.length) - 1]}`)}
        >
          下一步
        </Button>
        <Popconfirm title="确定删除该项目？" onConfirm={() => onDelete(r.id)}>
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      </Space>
    )},
  ];

  const stepKeys = STEP_KEYS;

  return (
    <div>
      {/* 继续制作 hero 卡 */}
      {hero && (
        <Card
          style={{ marginBottom: 16, background: 'linear-gradient(135deg, #f9f0ff 0%, #fff 70%)', borderColor: '#d3adf7' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <Space size={20} align="center" wrap>
              <div style={{
                width: 52, height: 52, borderRadius: 26, background: '#722ed1', color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24,
              }}>
                <RocketOutlined />
              </div>
              <div>
                <Space size={8}>
                  <Typography.Text strong style={{ fontSize: 17 }}>继续制作：{hero.title}</Typography.Text>
                  {hero.genre && <Tag color="purple">{hero.genre}</Tag>}
                </Space>
                <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 10 }}>
                  <MiniStepDots current={hero.current_step} onPick={(s) => navigate(`/project/${hero.id}/step/${stepKeys[s - 1]}`)} />
                  <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                    下一步：{STEP_TITLES[Math.min(Math.max(hero.current_step || 1, 1), STEP_KEYS.length) - 1]}
                  </Typography.Text>
                </div>
              </div>
            </Space>
            <Button
              type="primary"
              size="large"
              icon={<RightOutlined />}
              onClick={() => navigate(`/project/${hero.id}/step/${stepKeys[Math.min(Math.max(hero.current_step || 1, 1), STEP_KEYS.length) - 1]}`)}
            >
              继续制作
            </Button>
          </div>
        </Card>
      )}

      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>项目列表</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>新建项目</Button>
      </Space>

      <Card>
        {projects.length === 0 && !loading ? (
          <Empty description="还没有项目，点击右上角新建">
            <Button type="primary" onClick={() => setModalOpen(true)}>新建项目</Button>
          </Empty>
        ) : (
          <Table rowKey="id" columns={columns} dataSource={projects} loading={loading} pagination={{ pageSize: 10 }} />
        )}
      </Card>

      <Modal title="新建项目" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={onCreate} okText="创建" width={520} confirmLoading={uploading}>
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="title" label="项目标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="例如：量子信使" />
          </Form.Item>
          <Form.Item name="author" label="作者">
            <Input placeholder="原作者（可选）" />
          </Form.Item>
          <Form.Item name="genre" label="类型" initialValue="科幻">
            <Select options={GENRE_OPTIONS.map((g) => ({ value: g, label: g }))} allowClear placeholder="选择类型" />
          </Form.Item>
          <Form.Item name="description" label="简介">
            <Input.TextArea rows={2} placeholder="一句话简介（可选）" />
          </Form.Item>
          <Form.Item label="小说原文" tooltip="粘贴小说内容，或通过下方按钮上传 TXT 文件">
            <Form.Item name="content" noStyle>
              <Input.TextArea rows={6} placeholder="粘贴小说原文…" />
            </Form.Item>
          </Form.Item>
          <Form.Item label="或上传文件" extra="支持 .txt 文件">
            <Upload beforeUpload={onUpload} showUploadList={false} accept=".txt,.md">
              <Button icon={<UploadOutlined />} loading={uploading}>上传小说文件</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
