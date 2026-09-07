import { Form, Input, InputNumber, Select, Collapse } from 'antd';
import MultiImageInput from './MultiImageInput';
import ResolutionSelectField from './ResolutionSelectField';
import { useParamRegistry } from '../context/ParamRegistryContext';

/**
 * 数据驱动的调试参数表单：按能力（capKey）从注册表取 scope 含 'debug' 的参数规格渲染控件。
 * type → 控件：textarea / number / enum / media_ref(MultiImageInput) / text(默认)。
 * advanced 组折叠；含 media_ref 时渲染「项目」选择器（ref2va 必填，其余可选，供资产库选图）。
 */
/**
 * 数据驱动的调试参数控件。注意：Form.Item 会把 value/onChange 注入到「直接子元素」，
 * 本组件是包装组件，必须把 value/onChange 转发给真正的控件，否则输入不落 store（失控）。
 */
function ParamControl({ p, projectId, value, onChange }) {
  if (p.type === 'textarea') return <Input.TextArea rows={3} value={value} onChange={onChange} />;
  if (p.type === 'number') return <InputNumber min={p.min} max={p.max} step={p.step} style={{ width: '100%' }} value={value} onChange={onChange} />;
  if (p.type === 'enum') return <Select allowClear options={(p.enum_values || []).map((v) => ({ value: v, label: v }))} value={value} onChange={onChange} />;
  if (p.type === 'media_ref') return <MultiImageInput projectId={projectId} mediaType={p.media || 'image'} maxCount={p.maxCount || 3} value={value} onChange={onChange} />;
  return <Input placeholder={p.placeholder} value={value} onChange={onChange} />;
}

export default function DebugParamForm({ capKey, projectId, projects = [], promptKey, promptInsert }) {
  const { paramsOf } = useParamRegistry();
  const params = paramsOf(capKey).filter((p) => (p.scope || []).includes('debug'));
  const hasMedia = params.some((p) => p.type === 'media_ref');
  const hasReqMedia = params.some((p) => p.type === 'media_ref' && p.required);
  const basic = params.filter((p) => p.group !== 'advanced');
  const advanced = params.filter((p) => p.group === 'advanced');

  const renderItem = (p) => {
    // 宽度/高度合并为一个「分辨率」固定选项下拉（宽度项承载，高度项跳过）
    if (p.key === 'height') return null;
    if (p.key === 'width' && params.some((x) => x.key === 'height')) {
      return (
        <Form.Item key="resolution" label="分辨率" style={{ marginBottom: 8 }}>
          <ResolutionSelectField />
        </Form.Item>
      );
    }
    // 提示词字段：允许尾部挂「插入已选资源占位符」按钮（无媒体时 promptInsert 为 null，不影响原 extra）
    const extra = p.key === promptKey && promptInsert ? <>{p.vendor_note}{promptInsert}</> : (p.vendor_note || undefined);
    return (
      <Form.Item
        key={p.key}
        name={p.key}
        label={p.label}
        rules={p.required ? [{ required: true, message: `请填写${p.label}` }] : undefined}
        extra={extra}
      >
        <ParamControl p={p} projectId={projectId} />
      </Form.Item>
    );
  };

  return (
    <>
      {hasMedia && (
        <Form.Item
          name="projectId"
          label="项目"
          rules={hasReqMedia ? [{ required: true, message: '请选择项目' }] : undefined}
          extra={hasReqMedia ? '参考图片/视频/音频均从该项目资产库选择' : '从资产库选图时需要（可选）'}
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
