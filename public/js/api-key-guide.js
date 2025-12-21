/**
 * API Key 获取指南数据和相关方法
 */

// API Key获取指南数据
const apiKeyGuides = {
    'ComfyUI': {
        title: 'ComfyUI - 本地部署',
        description: '本地部署的ComfyUI不需要API Key。',
        steps: [
            '<strong>第一步：</strong>安装並运行ComfyUI',
            '<strong>第二步：</strong>默认运行地址是 <code>http://localhost:8188</code>',
            '<strong>第三步：</strong>配置工作流模板或找到已有模板',
            '<strong>第四步：</strong>根据需要填写节点ID和模型配置'
        ],
        note: '⚠️ <strong>注意</strong>: ComfyUI的API Key字段可以不填或留空'
    },
    '通义万相': {
        title: '阿里云通义万相 (Wanx) 和 Stable Diffusion 3.5',
        description: '阿里云通义万相和Stable Diffusion 3.5是AI文生图像模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://dashscope.aliyun.com/" target="_blank" class="guide-link">阿里云DashScope控制台</a>',
            '<strong>第二步：</strong>登录你的阿里云账户',
            '<strong>第三步：</strong>找到所需的API服务，批量流输出 → <strong>API-KEY管理</strong>',
            '<strong>第四步：</strong>点击<strong>添加新密钥</strong>或使用现有的API Key',
            '<strong>第五步：</strong>复制你的API Key',
            '<strong>第六步：</strong>对于Stable Diffusion 3.5模型，需要在模型广场申请使用权限'
        ],
        note: '💳 <strong>注意</strong>: 阿里云API是按量付费，Stable Diffusion 3.5目前仅供免费体验，免费额度用完后不可调用且不支持付费'
    },
    '通义千问': {
        title: '阿里云通义千问 (Qwen)',
        description: '阿里云通义千问是大型語言模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://dashscope.aliyun.com/" target="_blank" class="guide-link">阿里云DashScope控制台</a>',
            '<strong>第二步：</strong>登录你的阿里云账户',
            '<strong>第三步：</strong>回到首页 → <strong>API-KEY管理</strong>',
            '<strong>第四步：</strong>点击<strong>创建新密钥</strong>或使用已有的API Key',
            '<strong>第五步：</strong>复制API Key'
        ],
        note: '💳 <strong>估算费用</strong>: 按token数量计费'
    },
    '通义视频': {
        title: '阿里云通义视频',
        description: '阿里云通义视频是AI文生视频模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://dashscope.aliyun.com/" target="_blank" class="guide-link">阿里云DashScope控制台</a>',
            '<strong>第二步：</strong>登录你的阿里云账户',
            '<strong>第三步：</strong>找到<strong>批量流输出 → API-KEY管理</strong>',
            '<strong>第四步：</strong>新增或使用API Key',
            '<strong>第五步：</strong>复制API Key'
        ],
        note: '🎞️ <strong>注意</strong>: 视频生成需要较高的计算成本'
    },
    'DALL-E 3': {
        title: 'OpenAI DALL-E 3',
        description: 'OpenAI的DALL-E 3是先进的文生图像模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://platform.openai.com/account/api-keys" target="_blank" class="guide-link">OpenAI API密钥管理</a>',
            '<strong>第二步：</strong>注册或登录OpenAI账户',
            '<strong>第三步：</strong>点击<strong>Create new secret key</strong>',
            '<strong>第四步：</strong>复制生成的API Key（注意仅最后一次在网站上会显示）',
            '<strong>第五步：</strong>确保你的账户有足够的余额'
        ],
        note: '💳 <strong>估算费用</strong>: 按tokens计算，图像生成费用更高'
    },
    'GPT-4': {
        title: 'OpenAI GPT-4',
        description: 'OpenAI的GPT-4是强大的大型語言模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://platform.openai.com/account/api-keys" target="_blank" class="guide-link">OpenAI API密钥管理</a>',
            '<strong>第二步：</strong>登录OpenAI账户',
            '<strong>第三步：</strong>点击<strong>Create new secret key</strong>',
            '<strong>第四步：</strong>复制API Key',
            '<strong>第五步：</strong>需要接受GPT-4的候补名单（联系 OpenAI 支持）'
        ],
        note: '🔐 <strong>費用限制</strong>: 需要先付费及認證，费用最高'
    },
    'Midjourney': {
        title: 'Midjourney',
        description: 'Midjourney是强大的AI绘画平台文生图像模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://www.midjourney.com" target="_blank" class="guide-link">Midjourney的官网</a>',
            '<strong>第二步：</strong>登录或注册账户',
            '<strong>第三步：</strong>选择一个按需付费的计划',
            '<strong>第四步：</strong>前往Discord或Web界面进行调用',
            '<strong>第五步：</strong>使用 API或接入第三方平台获取API Key'
        ],
        note: '🐋 <strong>认证方式</strong>: 需要认证订阅方式，API方式不总是可用'
    },
    'Claude': {
        title: 'Anthropic Claude',
        description: 'Anthropic的Claude是一个强大的AI助手。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://console.anthropic.com/" target="_blank" class="guide-link">Anthropic Console</a>',
            '<strong>第二步：</strong>登录你的Anthropic账户',
            '<strong>第三步：</strong>前往<strong>API Keys</strong>页面',
            '<strong>第四步：</strong>点击<strong>Create Key</strong>',
            '<strong>第五步：</strong>复制生成的API Key'
        ],
        note: '💳 <strong>估算方式</strong>: 按输入token数量计算'
    },
    'DeepSeek': {
        title: 'DeepSeek',
        description: 'DeepSeek是一个高性能的AI大模型。',
        steps: [
            '<strong>第一步：</strong>访问<a href="https://platform.deepseek.com/" target="_blank" class="guide-link">DeepSeek平台</a>',
            '<strong>第二步：</strong>注册或登录DeepSeek账户',
            '<strong>第三步：</strong>前往<strong>API管理</strong>页面',
            '<strong>第四步：</strong>点击<strong>创建API密钥</strong>',
            '<strong>第五步：</strong>复制生成的API Key'
        ],
        note: '💳 <strong>计费方式</strong>: 按tokens消耗计费，价格相对较低'
    }
};

/**
 * 显示API Key获取指南
 */
function showApiKeyGuide() {
    const modelType = document.getElementById('modelType').value;
    const guideContent = document.getElementById('guideContent');
    
    if (!modelType) {
        if (window.APIUIHelper) {
            window.APIUIHelper.showAlert('请先选择模型类型', 'error');
        }
        return;
    }

    const guide = apiKeyGuides[modelType] || apiKeyGuides['ComfyUI'];
    
    let html = `
        <div class="guide-section">
            <h3>${guide.title}</h3>
            <p>${guide.description}</p>
        </div>
        <div class="guide-section">
            <h3>📄 获取步骤</h3>
    `;
    
    guide.steps.forEach((step, index) => {
        html += `<div class="guide-step">${step}</div>`;
    });
    
    html += `
        </div>
        <div class="guide-section" style="background: #e0e7ff; padding: 1rem; border-radius: 4px;">
            ${guide.note}
        </div>
    `;
    
    guideContent.innerHTML = html;
    document.getElementById('apiKeyGuide').classList.add('active');
}

/**
 * 关闭API Key获取指南
 */
function closeApiKeyGuide() {
    document.getElementById('apiKeyGuide').classList.remove('active');
}

/**
 * 初始化适配器选项卡
 */
async function initializeAdapterTab() {
    // 检查 API 适配器脚本是否存在
    if (typeof AdapterFormEngine === 'undefined' || !window.adapterIntegration) {
        console.warn('AdapterFormEngine 或 adapterIntegration 未加载');
    } else {
        console.log('API 适配器脚本已加载');
    }
}

// 导出到全局作用域
window.showApiKeyGuide = showApiKeyGuide;
window.closeApiKeyGuide = closeApiKeyGuide;
window.initializeAdapterTab = initializeAdapterTab;
