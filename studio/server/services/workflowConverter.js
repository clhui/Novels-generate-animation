/**
 * ComfyUI 工作流格式转换器
 *
 * 把 ComfyUI 编辑器导出的「图表格式」（{nodes:[...], links:[...]}）转换成
 * API 格式（{nodeId: {class_type, inputs}}），可直接 POST /prompt。
 *
 * 移植自旧版 comfyuiTaskService.convertToApiFormat，修复了 v3 原先
 * seedBuiltin.normalizeWorkflow 把 widgets_values 整段塞进 inputs 的 bug：
 * 这里按 object_info 节点定义把 widgets_values 按位置映射到具名字段。
 *
 * 依赖（可缺省）：
 *  - baseUrl 提供时，会请求 /object_info/<class> 获取节点定义做精确映射；
 *    连不上时降级用 DAG inputs 数组里的 widget.name 映射。
 */
const axios = require('axios');

// 不参与生成、应被跳过的辅助节点
const AUX_NODE_TYPES = ['Note', 'Reroute', 'PrimitiveNode', 'Comment'];

// 经链接（而非 widget）传输的输入类型——这些字段不从 widgets_values 填充
const LINK_TYPES = ['MODEL', 'CONDITIONING', 'LATENT', 'IMAGE', 'CLIP', 'VAE', 'AUDIO', 'MASK', 'CONTROL_NET'];

function isAuxNode(node) {
  const t = node?.class_type || node?.type || '';
  return !!t && AUX_NODE_TYPES.some((a) => t.includes(a));
}

/** 批量获取节点定义：/object_info/<class>，单个失败不阻塞整体 */
async function fetchNodeDefinitions(baseUrl, classes) {
  const defs = {};
  const base = String(baseUrl || '').replace(/\/$/, '');
  if (!base) return defs;
  for (const cls of classes) {
    try {
      const res = await axios.get(`${base}/object_info/${encodeURIComponent(cls)}`, { timeout: 5000 });
      const d = res.data?.[cls] || res.data;
      if (d?.input?.required) defs[cls] = d;
    } catch { /* 连不上/无该节点 → 走降级 */ }
  }
  return defs;
}

/**
 * 把图表格式工作流转成 API 格式
 * @param {object} raw 工作流 JSON（nodes 数组 + links，或已是 API 格式）
 * @param {string} [baseUrl] ComfyUI 地址（可选，用于获取节点定义做精确映射）
 * @returns {object} API 格式 {nodeId: {class_type, inputs}}
 */
async function convertToApiFormat(raw, baseUrl) {
  if (!raw || typeof raw !== 'object') throw new Error('无效的工作流 JSON');

  // 1. 规整为节点 map；区分「图表格式」与「API 格式」
  let nodes = {};
  let links = [];
  let isDag = false;

  if (Array.isArray(raw.nodes) && raw.nodes.length > 0) {
    isDag = true;
    raw.nodes.forEach((n) => { if (n?.id != null) nodes[String(n.id)] = n; });
    if (Array.isArray(raw.links)) links = raw.links;
  } else if (Array.isArray(raw)) {
    isDag = true;
    raw.forEach((n, i) => { nodes[String(n?.id ?? i)] = n; });
  } else {
    // API 格式或混入 links 元数据的对象：剔除元数据键
    for (const [id, n] of Object.entries(raw)) {
      if (['links', 'groups', 'config', 'extra', 'version'].includes(id)) {
        if (id === 'links' && Array.isArray(n)) links = n;
        continue;
      }
      nodes[id] = n;
    }
  }

  // 2. 检查 inputs 形态，判定是否已经是 API 格式
  if (!isDag) {
    let hasApiInputs = false;
    let hasDagInputs = false;
    for (const n of Object.values(nodes)) {
      if (!n || !n.inputs) continue;
      if (Array.isArray(n.inputs)) hasDagInputs = true;
      else if (typeof n.inputs === 'object') hasApiInputs = true;
    }
    if (hasApiInputs && !hasDagInputs) {
      // 已是 API 格式：直接返回，跳过辅助节点
      const out = {};
      for (const [id, n] of Object.entries(nodes)) {
        if (!n || isAuxNode(n)) continue;
        const classType = n.class_type || n.type;
        if (!classType) continue;
        out[id] = { class_type: classType, inputs: { ...(typeof n.inputs === 'object' ? n.inputs : {}) } };
        if (n._meta) out[id]._meta = n._meta;
      }
      return out;
    }
  }

  // 3. 构建 linkMap：linkId -> [srcNodeId, srcOutputIndex]
  const linkMap = {};
  for (const link of links) {
    if (Array.isArray(link) && link.length >= 3) linkMap[link[0]] = [String(link[1]), link[2]];
  }

  // 4. PrimitiveNode 值：widgets_values[0] 内联到目标 input
  const primitiveValues = {};
  for (const [id, n] of Object.entries(nodes)) {
    if (n?.class_type === 'PrimitiveNode' || n?.type === 'PrimitiveNode') {
      if (Array.isArray(n.widgets_values) && n.widgets_values.length > 0) primitiveValues[id] = n.widgets_values[0];
    }
  }

  // 5. 收集需要节点定义的 class，批量获取（失败走降级）
  const classesNeeded = new Set();
  for (const n of Object.values(nodes)) {
    if (!n || isAuxNode(n)) continue;
    const cls = n.class_type || n.type;
    if (cls && Array.isArray(n.widgets_values) && n.widgets_values.length > 0) classesNeeded.add(cls);
  }
  const nodeDefs = await fetchNodeDefinitions(baseUrl, [...classesNeeded]);

  // 6. 转换每个节点
  const prompt = {};
  for (const [id, n] of Object.entries(nodes)) {
    if (!n || typeof n !== 'object' || isAuxNode(n)) continue;
    const classType = n.class_type || n.type;
    if (!classType) continue;

    const out = { class_type: classType, inputs: {} };
    if (n._meta) out._meta = n._meta;

    if (n.inputs && typeof n.inputs === 'object' && !Array.isArray(n.inputs)) {
      // API 格式 inputs 对象：直接用，再用 widgets_values 补缺
      out.inputs = { ...n.inputs };
      if (Array.isArray(n.widgets_values) && n.widgets_values.length > 0) {
        mergeWidgetValues(out, n, nodeDefs[classType], { linkMap, sourceInputs: Array.isArray(n.inputs) ? n.inputs : [] });
      }
    } else if (Array.isArray(n.inputs)) {
      // DAG 格式 inputs 数组：解析链接 + 收集未链接的 widget 字段名
      const sourceInputs = n.inputs;
      for (const input of sourceInputs) {
        if (!input || !input.name) continue;
        if (input.link !== undefined) {
          const lv = linkMap[input.link];
          if (lv) {
            if (Object.prototype.hasOwnProperty.call(primitiveValues, lv[0])) {
              out.inputs[input.name] = primitiveValues[lv[0]];
            } else {
              out.inputs[input.name] = [lv[0], lv[1]];
            }
          }
          // link 不在 linkMap（脏数据）→ 跳过，避免无效链接
        } else if (input.widget?.name && !(input.widget.name in out.inputs)) {
          // 预登记 widget 字段名（值由 mergeWidgetValues 填）
          out.inputs[input.widget.name] = undefined;
        }
      }
      if (Array.isArray(n.widgets_values) && n.widgets_values.length > 0) {
        mergeWidgetValues(out, n, nodeDefs[classType], { linkMap, sourceInputs });
      }
    } else if (Array.isArray(n.widgets_values) && n.widgets_values.length > 0) {
      mergeWidgetValues(out, n, nodeDefs[classType], { linkMap, sourceInputs: [] });
    }

    prompt[id] = out;
  }

  // 7. 清理占位 undefined（未填值的 widget 字段）并校验链接有效性
  for (const [id, node] of Object.entries(prompt)) {
    if (node.inputs && typeof node.inputs === 'object') {
      for (const [k, v] of Object.entries(node.inputs)) {
        if (v === undefined || v === null) delete node.inputs[k];
        else if (Array.isArray(v) && (!v[0] || !prompt[v[0]])) delete node.inputs[k]; // 无效链接
      }
    }
  }

  return prompt;
}

/**
 * 把节点的 widgets_values 按位置映射到具名字段
 * 优先用 object_info 节点定义（input_order.required 决定顺序、链接类型字段不填充、
 * control_after_generate 占两个位置）；无定义时降级用 DAG inputs 数组的 widget.name。
 * 已通过链接/已有值的字段不覆盖。
 */
function mergeWidgetValues(out, sourceNode, nodeDef, { linkMap, sourceInputs } = {}) {
  const widgets = Array.isArray(sourceNode.widgets_values) ? sourceNode.widgets_values : [];

  if (nodeDef?.input?.required) {
    const inputOrder = (nodeDef.input_order?.required) || Object.keys(nodeDef.input.required);
    const required = nodeDef.input.required;
    let wi = 0;

    for (const fieldName of inputOrder) {
      const fieldDef = required[fieldName];
      if (!fieldDef) continue;

      const fieldType = Array.isArray(fieldDef) && fieldDef.length > 0 ? fieldDef[0] : null;
      const isLinkType = typeof fieldType === 'string' && LINK_TYPES.includes(fieldType);

      // 链接类型字段（MODEL/CLIP/VAE/IMAGE/AUDIO 等）只能走连线，从不占 widgets_values 位
      if (isLinkType) continue;

      // widget 字段（STRING/INT/FLOAT/COMBO/BOOLEAN 等）：无论是否被链接，
      // ComfyUI 都在 widgets_values 里为它保留一个占位（被链接时该位是占位值）。
      // 必须消费该位再决定是否填充，否则后续未链接字段会错位。
      if (wi >= widgets.length) break;
      const widgetVal = widgets[wi++];

      const cur = out.inputs[fieldName];
      if (cur === undefined || cur === null || cur === '') {
        out.inputs[fieldName] = widgetVal;
      }
      // 已链接/已有值 → 保留 cur，不覆盖（widgetVal 仅用于推进 wi）

      // control_after_generate 会额外占一个 widgets_values 位置
      if (Array.isArray(fieldDef) && fieldDef[1]?.control_after_generate) wi++;
    }
    return;
  }

  // 降级：按 DAG inputs 数组中 widget 字段的顺序填充
  // （链接类型/autogrow 槽无 widget.name，天然跳过）
  if (Array.isArray(sourceInputs)) {
    let wi = 0;
    for (const input of sourceInputs) {
      if (!input?.widget?.name) continue;
      if (wi >= widgets.length) break;
      const widgetVal = widgets[wi++];
      if (input.link !== undefined) continue; // 被链接 → 保留链接值，仅推进 wi
      if (out.inputs[input.widget.name] === undefined || out.inputs[input.widget.name] === null) {
        out.inputs[input.widget.name] = widgetVal;
      }
    }
  }
}

module.exports = { convertToApiFormat };
