import { Form, Select } from 'antd';
import { keyOf, presetOfKey, groupedResolutionOptions } from '../utils/resolutionPresets';

/**
 * 分辨率固定选项下拉：把注册表里「宽度」「高度」两个独立数字参数合并成一个预设分辨率选择器。
 * - 选中某个预设 → 同时写入 width 与 height（两者仍是独立表单字段，供提交/工作流体检/尺寸提示使用）。
 * - value 完全由 form 里的 width/height 派生（Form.useWatch），无需额外存储，改选即可回显。
 * - 当前宽高若不在预设内（存量自定义），下拉会顶置一个「自定义」占位项避免显示为空。
 *
 * widthName/heightName 支持 AntD namePath（数组或字符串），适配扁平字段与 h3Params 嵌套字段。
 */
export default function ResolutionSelectField({
  widthName = 'width',
  heightName = 'height',
  placeholder = '选择分辨率',
  style,
  disabled,
}) {
  const form = Form.useFormInstance();
  const wPath = Array.isArray(widthName) ? widthName : [widthName];
  const hPath = Array.isArray(heightName) ? heightName : [heightName];
  const watchedW = Form.useWatch(wPath, form);
  const watchedH = Form.useWatch(hPath, form);
  const key = (!watchedW && !watchedH) ? undefined : keyOf(watchedW, watchedH);

  const handleChange = (newKey) => {
    const picked = presetOfKey(newKey);
    if (!picked) return;
    form.setFieldsValue({ [widthName]: picked.width, [heightName]: picked.height });
  };

  return (
    <Select
      value={key}
      options={groupedResolutionOptions(key)}
      onChange={handleChange}
      placeholder={placeholder}
      disabled={disabled}
      showSearch
      optionFilterProp="label"
      style={{ width: '100%', ...style }}
    />
  );
}
