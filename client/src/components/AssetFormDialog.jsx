import { useEffect, useState } from 'react';
import { Modal, Form, Input, Select, Button, Space, Tag, Image, Upload, message, Tabs, Divider } from 'antd';
import {
  UserOutlined, EnvironmentOutlined, ToolOutlined, SkinOutlined,
  SoundOutlined, PictureOutlined, UploadOutlined, RobotOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import api from '../services/api';
import useAssetStore from '../stores/assetStore';

const { TextArea } = Input;
const { Option } = Select;

// 各资产类型的专属字段配置
const TYPE_FIELDS = {
  character: {
    label: '角色',
    icon: <UserOutlined />,
    color: '#1677ff',
    tabs: ['基本信息', '外貌设定', '语音设定'],
    fields: [
      { name: 'name', label: '角色名称', required: true, tab: 0, component: Input, placeholder: '例如：叶文洁' },
      { name: 'description', label: '角色简介', tab: 0, component: TextArea, placeholder: '角色背景和性格描述...', rows: 3 },
      { name: 'personality_prompt', label: '性格设定', tab: 0, component: TextArea, placeholder: '性格特征描述...', rows: 2 },
    ],
    appearance: [
      { name: 'appearance_prompt', label: '外貌描述', required: true, component: TextArea, placeholder: '外貌特征、着装风格等...', rows: 3 },
      { name: 'costume_prompt', label: '服装描述', component: TextArea, placeholder: '服装风格、颜色搭配等...', rows: 2 },
      { name: 'file_path', label: '参考图片', component: Upload, accept: 'image/*' },
    ],
    voice: [
      { name: 'voice_prompt', label: '语音描述', component: TextArea, placeholder: '语调、语速、音色特点等...', rows: 2 },
    ],
  },

  scene: {
    label: '场景',
    icon: <EnvironmentOutlined />,
    color: '#52c41a',
    tabs: ['基本信息', '场景详细'],
    fields: [
      { name: 'name', label: '场景名称', required: true, tab: 0, component: Input, placeholder: '例如：红岸基地外景' },
      { name: 'description', label: '场景描述', tab: 0, component: TextArea, placeholder: '场景概述...', rows: 2 },
    ],
    appearance: [
      { name: 'scene_overview_prompt', label: '全景描述', component: TextArea, placeholder: '场景整体构图和氛围...', rows: 3 },
      { name: 'scene_objects_prompt', label: '关键物件', component: TextArea, placeholder: '场景中的重要道具和细节...', rows: 2 },
    ],
    voice: [],
  },

  prop: {
    label: '道具',
    icon: <ToolOutlined />,
    color: '#fa8c16',
    tabs: ['基本信息'],
    fields: [
      { name: 'name', label: '道具名称', required: true, tab: 0, component: Input, placeholder: '例如：红岸发射器' },
      { name: 'description', label: '道具描述', tab: 0, component: TextArea, placeholder: '外观、用途、象征意义...', rows: 3 },
      { name: 'prompt', label: 'AI 生成提示词', tab: 0, component: TextArea, placeholder: '用于 AI 生成的英文提示词...', rows: 2 },
    ],
    appearance: [],
    voice: [],
  },

  costume: {
    label: '服装',
    icon: <SkinOutlined />,
    color: '#722ed1',
    tabs: ['基本信息'],
    fields: [
      { name: 'name', label: '服装名称', required: true, tab: 0, component: Input, placeholder: '例如：叶文洁-日常服' },
      { name: 'description', label: '服装描述', tab: 0, component: TextArea, placeholder: '服装风格和细节...', rows: 2 },
      { name: 'prompt', label: 'AI 生成提示词', tab: 0, component: TextArea, placeholder: '英文提示词...', rows: 2 },
      { name: 'related_character_id', label: '所属角色', tab: 0, component: Select, placeholder: '选择关联角色' },
    ],
    appearance: [],
    voice: [],
  },

  audio: {
    label: '音频',
    icon: <SoundOutlined />,
    color: '#eb2f96',
    tabs: ['基本信息'],
    fields: [
      { name: 'name', label: '音频名称', required: true, tab: 0, component: Input, placeholder: '例如：叶文洁-独白1' },
      { name: 'sub_type', label: '音频类型', tab: 0, component: Select, placeholder: '选择类型', options: [
        { label: '对话', value: 'dialogue' },
        { label: '旁白', value: 'narration' },
        { label: '背景音乐', value: 'bgm' },
        { label: '音效', value: 'sfx' },
      ]},
      { name: 'description', label: '文字内容/描述', tab: 0, component: TextArea, placeholder: '对白文本或音效描述...', rows: 3 },
      { name: 'related_character_id', label: '所属角色 (对话)', tab: 0, component: Select, placeholder: '选择关联角色' },
    ],
    appearance: [],
    voice: [],
  },

  storyboard: {
    label: '分镜',
    icon: <PictureOutlined />,
    color: '#13c2c2',
    tabs: ['基本信息'],
    fields: [
      { name: 'name', label: '分镜名称', required: true, tab: 0, component: Input, placeholder: '例如：第1场-宇宙全景' },
      { name: 'description', label: '画面描述', tab: 0, component: TextArea, placeholder: '构图、机位、动作...', rows: 3 },
      { name: 'prompt', label: 'AI 生成提示词', tab: 0, component: TextArea, placeholder: '用于 AI 生成动画的提示词...', rows: 3 },
    ],
    appearance: [],
    voice: [],
  },
};

export default function AssetFormDialog({ projectId, open, onClose, editAsset, characters = [] }) {
  const [form] = Form.useForm();
  const [assetType, setAssetType] = useState('character');
  const [activeTab, setActiveTab] = useState('0');
  const [generating, setGenerating] = useState(false);
  const { fetchAssets } = useAssetStore();

  useEffect(() => {
    if (open) {
      if (editAsset) {
        setAssetType(editAsset.type || 'character');
        form.setFieldsValue(editAsset);
      } else {
        setAssetType('character');
        form.resetFields();
      }
      setActiveTab('0');
    }
  }, [open, editAsset, form]);

  const typeDef = TYPE_FIELDS[assetType] || TYPE_FIELDS.character;

  const handleGeneratePrompt = async () => {
    const name = form.getFieldValue('name');
    const description = form.getFieldValue('description');
    if (!description) return message.warning('请先填写描述');

    setGenerating(true);
    try {
      const res = await api.post('/api/adapters/call-ai-service', {
        scenario: 'text2text',
        prompt: `为以下${assetType}生成一段详细的AI绘画/生成提示词（简洁英文即可）：
名称: ${name}
描述: ${description}
${assetType === 'character' ? '重点: 外貌特征、服饰风格、面部表情、姿态' : ''}
${assetType === 'scene' ? '重点: 环境氛围、光线、构图、色彩' : ''}`,
      });

      const generatedPrompt = res.data?.content || res.data?.text || '';
      if (generatedPrompt) {
        form.setFieldsValue({ prompt: generatedPrompt });
        message.success('提示词已生成');
      }
    } catch {
      message.error('提示词生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        ...values,
        type: assetType,
        tags: values.tags || [],
      };

      if (editAsset) {
        await api.put(`/api/projects/${projectId}/assets/${editAsset.id}`, payload);
        message.success('资产已更新');
      } else {
        await api.post(`/api/projects/${projectId}/assets`, payload);
        message.success('资产已创建');
      }

      fetchAssets(projectId);
      onClose();
    } catch (err) {
      if (err.errorFields) return;
      message.error('保存失败');
    }
  };

  // 渲染上传组件
  const renderUpload = (field) => (
    <Upload
      beforeUpload={() => false}
      maxCount={1}
      listType="picture-card"
      accept={field.accept || 'image/*'}
    >
      <div>
        <PlusOutlined />
        <div style={{ marginTop: 8 }}>上传</div>
      </div>
    </Upload>
  );

  // 渲染表单字段
  const renderField = (field) => {
    if (field.name === 'related_character_id') {
      return (
        <Select placeholder={field.placeholder} allowClear showSearch
          filterOption={(input, option) => option?.label?.toLowerCase().includes(input.toLowerCase())}
          options={characters.map((c) => ({ label: c.name, value: c.id }))}
        />
      );
    }
    if (field.name === 'sub_type') {
      return (
        <Select placeholder={field.placeholder} allowClear
          options={field.options || []}
        />
      );
    }
    if (field.name === 'file_path') {
      return renderUpload(field);
    }
    const Comp = field.component;
    return <Comp placeholder={field.placeholder} rows={field.rows} />;
  };

  return (
    <Modal
      title={editAsset ? `编辑${typeDef.label}` : `新建${typeDef.label}`}
      open={open}
      onOk={handleSubmit}
      onCancel={onClose}
      okText={editAsset ? '更新' : '创建'}
      cancelText="取消"
      width={680}
      style={{ top: 30 }}
    >
      {/* 类型选择器 */}
      {!editAsset && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, color: '#666', fontSize: 13 }}>资产类型</div>
          <Space wrap>
            {Object.entries(TYPE_FIELDS).map(([key, def]) => (
              <Tag.CheckableTag
                key={key}
                checked={assetType === key}
                onChange={() => {
                  setAssetType(key);
                  form.resetFields();
                  setActiveTab('0');
                }}
                style={{
                  padding: '4px 12px',
                  border: assetType === key ? `1px solid ${def.color}` : '1px solid #d9d9d9',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                <Space size={4}>
                  {def.icon}
                  {def.label}
                </Space>
              </Tag.CheckableTag>
            ))}
          </Space>
        </div>
      )}

      <Divider style={{ margin: '12px 0' }} />

      <Form form={form} layout="vertical">
        {/* 多标签表单 */}
        {typeDef.tabs.length > 1 ? (
          <Tabs activeKey={activeTab} onChange={setActiveTab} size="small"
            items={typeDef.tabs.map((tab, idx) => ({
              key: String(idx),
              label: tab,
              children: (
                <div style={{ minHeight: 200 }}>
                  {typeDef.fields
                    .filter((f) => (f.tab ?? 0) === idx)
                    .map((field) => (
                      <Form.Item
                        key={field.name}
                        name={field.name}
                        label={field.label}
                        rules={field.required ? [{ required: true, message: `请输入${field.label}` }] : []}
                      >
                        {renderField(field)}
                      </Form.Item>
                    ))}
                  {idx === 1 && typeDef.appearance?.length > 0 && typeDef.appearance.map((field) => (
                    <Form.Item key={field.name} name={field.name} label={field.label}
                      rules={field.required ? [{ required: true, message: `请输入${field.label}` }] : []}>
                      {renderField(field)}
                    </Form.Item>
                  ))}
                  {idx === 2 && typeDef.voice?.length > 0 && typeDef.voice.map((field) => (
                    <Form.Item key={field.name} name={field.name} label={field.label}>
                      {renderField(field)}
                    </Form.Item>
                  ))}
                </div>
              ),
            }))}
          />
        ) : (
          <div style={{ minHeight: 200 }}>
            {typeDef.fields.map((field) => (
              <Form.Item
                key={field.name}
                name={field.name}
                label={field.label}
                rules={field.required ? [{ required: true, message: `请输入${field.label}` }] : []}
              >
                {renderField(field)}
              </Form.Item>
            ))}
            {typeDef.appearance?.length > 0 && typeDef.appearance.map((field) => (
              <Form.Item key={field.name} name={field.name} label={field.label}>
                {renderField(field)}
              </Form.Item>
            ))}
          </div>
        )}

        {/* AI 生成提示词快捷按钮（适用于有 prompt 字段的类型） */}
        {(assetType === 'character' || assetType === 'scene' || assetType === 'prop' || assetType === 'storyboard') && (
          <Form.Item name="prompt" label="AI 生成提示词">
            <TextArea rows={3} placeholder="用于 AI 生成图像/动画的提示词（英文最佳）..." />
          </Form.Item>
        )}
        <Button
          icon={<RobotOutlined />}
          loading={generating}
          onClick={handleGeneratePrompt}
          size="small"
          type="dashed"
          style={{ marginBottom: 8 }}
        >
          AI 自动生成提示词
        </Button>

        <Form.Item name="tags" label="标签">
          <Select mode="tags" placeholder="添加标签分类..." allowClear />
        </Form.Item>
      </Form>
    </Modal>
  );
}
