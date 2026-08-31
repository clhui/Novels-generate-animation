import { Form, Input, InputNumber, Select, Collapse } from 'antd';
import MultiImageInput from './MultiImageInput';
import { useParamRegistry } from '../context/ParamRegistryContext';

/**
 * 数据驱动的调试参数表单：按能力（capKey）从注册表取 scope 含 'debug' 的参数规格渲染控件。
 * type → 控件：textarea / number / enum / media_ref(MultiImageInput) / text(默认)。
 * advanced 组折叠；含 media_ref 时渲染「项目」选择器（ref2va 必填，其余可选，供资产库选图）。
 */
function ParamControl({ p, projectId }) {
  if (p.type === 'textarea') return <Input.TextArea rows={3} />;
  if (p.type === 'number') return <InputNumber min={p.min} max={p.max} step={p.step} style={{ width: '100%' }} />;
  if (p.type === 'enum') return <Select allowClear options={(p.enum_values || []).map((v) => ({ value: v, label: v }))} />;
  if (p.type === 'media_ref') return <MultiImageInput projectId={projectId} mediaType={p.media || 'image'} maxCount={p.maxCount || 3} />;
  return <Input placeholder={p.placeholder} />;
}

export default function DebugParamForm({ capKey, projectId, projects = [] }) {
  const { paramsOf } = useParamRegistry();
  const params = paramsOf(capKey).filter((p) => (p.scope || []).includes('debug'));
  const hasMedia = params.some((p) => p.type === 'media_ref');
  const basic = params.filter((p) => p.group !== 'advanced');
  const advanced = params.filter((p) => p.group === 'advanced');

  const renderItem = (p) => (
    <Form.Item
      key={p.key}
      name={p.key}
      label={p.label}
      rules={p.required ? [{ required: true, message: `请填写${p.label}` }] : undefined}
      extra={p.vendor_note || undefined}
    >
      <ParamControl p={p} projectId={projectId} />
    </Form.Item>
  );

  return (
    <>
      {hasMedia && (
        <Form.Item
          name="projectId"
          label="项目"
          rules={capKey === 'ref2va' ? [{ required: true, message: '请选择项目' }] : undefined}
          extra={capKey === 'ref2va' ? '参考图片/视频/音频均从该项目资产库选择' : '从资产库选图时需要（可选）'}
        >
          <Select allowClear showSearch optionFilterProp="label" placeholder="选择项目…"
            options={(projects || []).map((p) => ({ value: p.id, label: p.title }))} />
        </Form.Item>
      )}
      {basic.map(renderItem)}
      {advanced.length > 0 && (
        <Collapse ghost size="small" items={[{ key: 'adv', label: `高级参数 (${advanced.length})`, children: <>{advanced.map(renderItem)}</> }]} />
      )}
    </>
  );
}
