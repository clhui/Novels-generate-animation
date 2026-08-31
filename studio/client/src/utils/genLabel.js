/** 供应商中文名 */
export const PROVIDER_NAMES = {
  comfyui: 'ComfyUI',
  agnes: 'Agnes',
  alibaba: '阿里',
  openai: 'OpenAI',
  deepseek: 'DeepSeek',
  anthropic: 'Claude',
  ffmpeg: 'FFmpeg',
};

/**
 * 生成来源可读标签。
 * 优先显示配置名（api_configs.name，如 z-image），再补供应商 / 工作流 · 底模。
 * ComfyUI：配置名 · 供应商 · 工作流 · 底模；其余：配置名 · 供应商 · 模型。
 * @param {object} gb  generation_logs / metadata.generatedBy 里的 { provider, model, name, ckpt_name, workflow_name }
 */
export function genLabel(gb) {
  if (!gb) return '';
  const provider = PROVIDER_NAMES[String(gb.provider || '').toLowerCase()] || gb.provider || '';
  const isComfy = String(gb.provider || '').toLowerCase() === 'comfyui';
  const model = (isComfy && gb.workflow_name) ? gb.workflow_name : (gb.model || '');
  const ckpt = isComfy ? gb.ckpt_name : '';
  // 配置名最直观，放最前（如 z-image）
  const name = gb.name || '';
  return [name, provider, model, ckpt].filter(Boolean).join(' · ');
}
