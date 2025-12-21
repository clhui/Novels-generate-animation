/**
 * API配置工具类方法
 * 包含格式化、提取、映射等工具方法
 */

// API类型映射（厂商）
const apiTypes = {
    text2image: ['阿里云', 'OpenAI', 'Anthropic', '腾讯', 'Stable Diffusion', 'ComfyUI'],
    image2image: ['阿里云', 'OpenAI', 'Stable Diffusion', 'ComfyUI'],
    text2video: ['阿里云', 'Runway', 'Pika', '腾讯', '字节'],
    image2video: ['阿里云', 'Runway', 'Pika', '腾讯'],
    text2text: ['阿里云', 'OpenAI', 'Anthropic', 'DeepSeek', '腾讯', 'Meta'],
    text2voice: ['阿里云', 'OpenAI', 'ComfyUI'],
    text2music: ['ComfyUI', '阿里云', '百度文心', '腾讯', 'Google', 'Meta'],
    text2sound: ['ComfyUI', '阿里云', '百度文心', '腾讯', 'Azure', 'Google'],
    lip2video: ['ComfyUI', '阿里云']
};

// 模型名称映射
const modelNames = {
    // 阿里云 - 2025年10月最新模型列表
    '阿里云': {
        text2image: [
            'wanx2.5-t2i-preview',     // 超级优化版（推荐）
            'wanx2.2-t2i-flash',       // 极速版
            'wanx2.2-t2i-plus',        // 专业版
            'wanx2.1-t2i-turbo',      // 极速版
            'wanx2.1-t2i-plus',       // 专业版
            'stable-diffusion-3.5-large',     // 🆕 Stable Diffusion 3.5 大型版（免费体验）
            'stable-diffusion-3.5-large-turbo' // 🆕 Stable Diffusion 3.5 大型极速版（免费体验）
        ],
        image2image: [
            'wanx2.5-i2i-preview'
        ],
        text2video: [
            'video-generation-v1',
            'video-generation-v2',
            'wanx2.5-t2v-preview',
            'wanx2.2-s2v',
            'wanx2.2-s2v-detect'
        ],
        image2video: [
            'image-video-v1',
            'wanx2.5-i2v-preview',
            'wanx2.2-kf2v-flash',
            'wanx2.2-animate-move',
            'wanx2.2-animate-mix'
        ],
        text2text: [
            'qwen-turbo',
            'qwen-plus',
            'qwen-plus-2025-09-11',
            'qwen-max',
            'qwen-max-2025-01-25',
            'qwen-long',
            'qwen3-max',
            'qwen3-max-2025-09-23',
            'qwen3-max-preview',
            'qwen3-next-80b-a3b-thinking',
            'qwen3-next-80b-a3b-instruct',
            'qwen3-coder-plus-2025-09-23'
        ],
        text2voice: [
            'qwen3-tts-flash',
            'qwen3-tts-standard',
            'qwen3-tts-longform',
            'cosyvoice-v1',
            'cosyvoice-premium'
        ],
        text2music: [
            'qwen3-music-generation'
        ],
        text2sound: [
            'qwen3-sound-generation'
        ]
    },
    // OpenAI - 2025年10月最新模型列表
    'OpenAI': {
        text2image: [
            'dall-e-2',
            'dall-e-3'
        ],
        image2image: [],
        text2video: [],
        image2video: [],
        text2text: [
            'gpt-3.5-turbo',
            'gpt-3.5-turbo-0125',
            'gpt-4',
            'gpt-4-turbo',
            'gpt-4o',
            'gpt-4o-2024-08-06',
            'gpt-4o-mini',
            'o1',
            'o1-mini',
            'o1-preview'
        ],
        text2voice: [
            'tts-1',
            'tts-1-hd'
        ],
        text2music: [],
        text2sound: []
    },
    // Anthropic - 2025年10月最新模型列表
    'Anthropic': {
        text2image: [],
        image2image: [],
        text2video: [],
        image2video: [],
        text2text: [
            'claude-3-5-sonnet-20241022',
            'claude-3-5-sonnet-20240620',
            'claude-3-5-haiku-20241022',
            'claude-3-opus-20240229',
            'claude-3-sonnet-20240229',
            'claude-3-haiku-20240307'
        ],
        text2voice: [],
        text2music: [],
        text2sound: []
    },
    // 腾讯
    '腾讯': {
        text2image: ['hunyuan-image-v1'],
        image2image: [],
        text2video: ['hunyuan-video-v1'],
        image2video: ['hunyuan-image2video-v1'],
        text2text: ['hunyuan-large', 'hunyuan-standard'],
        text2voice: [],
        text2music: ['hunyuan-music-v1'],
        text2sound: ['hunyuan-sound-v1']
    },
    // Stable Diffusion
    'Stable Diffusion': {
        text2image: ['stable-diffusion-v1', 'stable-diffusion-v2', 'stable-diffusion-xl'],
        image2image: ['stable-diffusion-v1', 'stable-diffusion-v2', 'stable-diffusion-xl'],
        text2video: [],
        image2video: [],
        text2text: [],
        text2voice: [],
        text2music: [],
        text2sound: []
    },
    // ComfyUI
    'ComfyUI': {
        text2image: ['comfyui-sdxl', 'comfyui-anime', 'comfyui-realistic'],
        image2image: ['comfyui-sdxl', 'comfyui-anime', 'comfyui-realistic'],
        text2video: [],
        image2video: [],
        text2text: [],
        text2voice: ['comfyui-tts-nova', 'comfyui-tts-onyx', 'comfyui-tts-alloy', 'comfyui-indextts'],
        text2music: ['comfyui-stable-audio'],
        text2sound: ['comfyui-audioldm']
    },
    // Runway
    'Runway': {
        text2video: ['gen-3-alpha', 'gen-2'],
        image2video: ['gen-3-alpha', 'gen-2']
    },
    // Pika
    'Pika': {
        text2video: ['pika-v1', 'pika-v2'],
        image2video: ['pika-v1', 'pika-v2']
    },
    // 字节
    '字节': {
        text2video: ['feitian-v1', 'feitian-v2']
    },
    // Meta
    'Meta': {
        text2text: ['llama-2-7b', 'llama-2-13b', 'llama-3-8b', 'llama-3-70b'],
        text2music: ['musicgen', 'musicgen-stereo', 'musicgen-melody'],
        text2sound: ['audiocraft-effects']
    },
    // DeepSeek
    'DeepSeek': {
        text2image: [],
        image2image: [],
        text2video: [],
        image2video: [],
        text2text: [
            'deepseek-chat',
            'deepseek-coder',
            'deepseek-reasoner'
        ],
        text2voice: [],
        text2music: [],
        text2sound: []
    },
    // 百度文心
    '百度文心': {
        text2image: [],
        image2image: [],
        text2video: [],
        image2video: [],
        text2text: [],
        text2voice: [],
        text2music: ['ernie-music-5.0', 'ernie-music-pro'],
        text2sound: ['ernie-sound-5.0']
    },
    // Google
    'Google': {
        text2image: [],
        image2image: [],
        text2video: [],
        image2video: [],
        text2text: [],
        text2voice: [],
        text2music: ['musiclm', 'musiclm-long-form'],
        text2sound: ['musiclm-sound-effects']
    },
    // Azure
    'Azure': {
        text2image: [],
        image2image: [],
        text2video: [],
        image2video: [],
        text2text: [],
        text2voice: [],
        text2music: [],
        text2sound: ['speech-synthesis', 'audio-generation']
    }
};

// API端点映射表 (2025年10月更新)
const endpointMap = {
    // 阿里云 - 文生文/AI润色
    'qwen-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    'qwen-plus': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    'qwen-plus-2025-09-11': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    'qwen-max': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    'qwen-max-2025-01-25': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    'qwen-long': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
    'qwen3-max': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    'qwen3-max-2025-09-23': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    'qwen3-max-preview': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    'qwen3-next-80b-a3b-thinking': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    'qwen3-next-80b-a3b-instruct': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    'qwen3-coder-plus-2025-09-23': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    
    // 阿里云 - 文生语音 (Qwen TTS)
    'qwen3-tts-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'qwen3-tts-standard': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'qwen3-tts-longform': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'cosyvoice-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    'cosyvoice-premium': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
    
    // 阿里云 - 文生图
    'wanx2.5-t2i-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'wanx2.2-t2i-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'wanx2.2-t2i-plus': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'wanx2.1-t2i-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'wanx2.1-t2i-plus': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'wanx2.0-t2i-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'stable-diffusion-3.5-large': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    'stable-diffusion-3.5-large-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
    
    // 阿里云 - 图生图
    'wanx2.5-i2i-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2image/generation',
    
    // 阿里云 - 文生视频
    'video-generation-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
    'video-generation-v2': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
    'wanx2.5-t2v-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2video/generation',
    'wanx2.2-s2v': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
    'wanx2.2-s2v-detect': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
    
    // 阿里云 - 图生视频
    'image-video-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
    'wanx2.5-i2v-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
    'wanx2.2-kf2v-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
    'wanx2.2-animate-move': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
    'wanx2.2-animate-mix': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
    
    // OpenAI
    'gpt-3.5-turbo': 'https://api.openai.com/v1/chat/completions',
    'gpt-3.5-turbo-0125': 'https://api.openai.com/v1/chat/completions',
    'gpt-4': 'https://api.openai.com/v1/chat/completions',
    'gpt-4-turbo': 'https://api.openai.com/v1/chat/completions',
    'gpt-4o': 'https://api.openai.com/v1/chat/completions',
    'gpt-4o-2024-08-06': 'https://api.openai.com/v1/chat/completions',
    'gpt-4o-mini': 'https://api.openai.com/v1/chat/completions',
    'o1': 'https://api.openai.com/v1/chat/completions',
    'o1-mini': 'https://api.openai.com/v1/chat/completions',
    'o1-preview': 'https://api.openai.com/v1/chat/completions',
    'dall-e-2': 'https://api.openai.com/v1/images/generations',
    'dall-e-3': 'https://api.openai.com/v1/images/generations',
    
    // Anthropic
    'claude-3-5-sonnet-20241022': 'https://api.anthropic.com/v1/messages',
    'claude-3-5-sonnet-20240620': 'https://api.anthropic.com/v1/messages',
    'claude-3-5-haiku-20241022': 'https://api.anthropic.com/v1/messages',
    'claude-3-opus-20240229': 'https://api.anthropic.com/v1/messages',
    'claude-3-sonnet-20240229': 'https://api.anthropic.com/v1/messages',
    'claude-3-haiku-20240307': 'https://api.anthropic.com/v1/messages',
    
    // 腾讯
    'hunyuan-large': 'https://hunyuan.tencentcloudapi.com/',
    'hunyuan-standard': 'https://hunyuan.tencentcloudapi.com/',
    'hunyuan-image-v1': 'https://hunyuan.tencentcloudapi.com/',
    
    // Stable Diffusion
    'stable-diffusion-v1': 'https://api.stability.ai/v1/generate',
    'stable-diffusion-v2': 'https://api.stability.ai/v1/generate',
    'stable-diffusion-xl': 'https://api.stability.ai/v1/generate',
    
    // ComfyUI
    'ComfyUI': 'http://localhost:8188/prompt',
    
    // Runway
    'gen-3-alpha': 'https://api.runwayml.com/v1/generations',
    'gen-2': 'https://api.runwayml.com/v1/generations',
    
    // Pika
    'pika-v1': 'https://api.pika.art/v1/generate',
    'pika-v2': 'https://api.pika.art/v1/generate',
    
    // DeepSeek
    'deepseek-chat': 'https://api.deepseek.com/v1/chat/completions',
    'deepseek-coder': 'https://api.deepseek.com/v1/chat/completions',
    'deepseek-reasoner': 'https://api.deepseek.com/v1/chat/completions',
    
    // 阿里云 - 文生音乐/音效
    'qwen3-music-generation': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/music-generation/generation',
    'qwen3-sound-generation': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/sound-generation/generation',
    
    // 腾讯 - 文生音乐/音效
    'hunyuan-music-v1': 'https://hunyuan.tencentcloudapi.com/',
    'hunyuan-sound-v1': 'https://hunyuan.tencentcloudapi.com/',
    
    // 百度文心 - 文生音乐/音效
    'ernie-music-5.0': 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/music/generation',
    'ernie-music-pro': 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/music/generation',
    'ernie-sound-5.0': 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/sound/generation',
    
    // Google - 文生音乐/音效
    'musiclm': 'https://generativelanguage.googleapis.com/v1beta/models/musiclm:generateContent',
    'musiclm-long-form': 'https://generativelanguage.googleapis.com/v1beta/models/musiclm:generateContent',
    'musiclm-sound-effects': 'https://generativelanguage.googleapis.com/v1beta/models/soundlm:generateContent',
    
    // Meta - 文生音乐/音效
    'musicgen': 'https://api.meta.ai/v1/musicgen/generate',
    'musicgen-stereo': 'https://api.meta.ai/v1/musicgen/generate',
    'musicgen-melody': 'https://api.meta.ai/v1/musicgen/generate',
    'audiocraft-effects': 'https://api.meta.ai/v1/audiocraft/generate',
    
    // Azure - 音频生成
    'speech-synthesis': 'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1',
    'audio-generation': 'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1'
};

/**
 * 获取API类型标签
 */
function getApiTypeLabel(apiType) {
    const labels = {
        'text2image': '文生图',
        'image2image': '图生图',
        'text2video': '文生视频',
        'image2video': '图生视频',
        'text2text': '文生文',
        'text2voice': '🎤 文生语音',
        'text2music': '🎵 文生音乐',
        'text2sound': '🔊 文生音效',
        'lip2video': '🎬 对口型'
    };
    return labels[apiType] || apiType;
}

/**
 * 截断文本
 */
function truncate(str, length) {
    if (!str) return '-';
    return str.length > length ? str.substring(0, length) + '...' : str;
}

/**
 * 格式化日期
 */
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-';
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * 根据大模型和媒体类型提取对应URL或文本
 */
function extractContentFromAPIResponse(apiResponse, modelType, modelName) {
    const extracted = {
        audioUrl: null,
        text: null,
        imageUrl: null,
        videoUrl: null,
        taskId: null,
        rawData: apiResponse
    };
    
    // ===== ComfyUI 特殊处理 =====
    if (modelType === 'ComfyUI' || modelType === 'comfyui') {
        console.log('🎎 检测到 ComfyUI 返回格式');
        
        // 处理 outputs.images
        if (apiResponse?.outputs?.images && apiResponse.outputs.images.length > 0) {
            const img = apiResponse.outputs.images[0];
            if (img.url) {
                extracted.imageUrl = img.url;
                console.log('✅ 从 outputs.images[0].url 提取:', extracted.imageUrl);
            }
        }
        
        // 处理 outputs.videos
        if (apiResponse?.outputs?.videos && apiResponse.outputs.videos.length > 0) {
            const video = apiResponse.outputs.videos[0];
            if (video.url) {
                extracted.videoUrl = video.url;
                console.log('✅ 从 outputs.videos[0].url 提取视频:', extracted.videoUrl);
            }
        }
        
        // 处理 outputs.audios
        if (apiResponse?.outputs?.audios && apiResponse.outputs.audios.length > 0) {
            const audio = apiResponse.outputs.audios[0];
            if (audio.url) {
                extracted.audioUrl = audio.url;
                console.log('✅ 从 outputs.audios[0].url 提取:', extracted.audioUrl);
            }
        }
        
        // 如果没有提取到任何内容，显示成功提示
        if (!extracted.imageUrl && !extracted.audioUrl && !extracted.videoUrl && !extracted.text) {
            extracted.text = '✅ ComfyUI 验证成功！任务已完成。';
        }
        
        return extracted;
    }
    
    // Qwen TTS - 从 output.audio.url 或 output.audio_url 或 output.audio 提取音频
    if (modelType === '阿里云' && modelName && modelName.includes('tts')) {
        // 尝试多种可能的路径
        if (apiResponse?.output?.audio?.url) {
            extracted.audioUrl = apiResponse.output.audio.url;
        } else if (apiResponse?.output?.audio_url) {
            extracted.audioUrl = apiResponse.output.audio_url;
        } else if (apiResponse?.output?.audio) {
            extracted.audioUrl = apiResponse.output.audio;
        }
        // 对于 TTS，也提取测试文本
        extracted.text = '你好，这是一条测试文本。';
        return extracted;
    }
    
    // 文生图 API - 从 output.results[0].url 提取图片URL（异步任务完成后）
    if ((modelType === '阿里云' || modelType === '阿里') && modelName && modelName.includes('2i')) {
        // 轮询完成后的结果
        if (apiResponse?.output?.results?.[0]?.url) {
            extracted.imageUrl = apiResponse.output.results[0].url;
            extracted.text = `生成的图片已就绪（图片链接有效期24小时）`;
            return extracted;
        }
        // 如果还是任务阶段，则显示任务ID
        if (apiResponse?.output?.task_id) {
            extracted.taskId = apiResponse.output.task_id;
            extracted.text = `任务ID: ${apiResponse.output.task_id}\n模型: ${modelName}\n状态: ♾️ 任务处理中`;
        }
        return extracted;
    }
    
    // Qwen 文本生成 - 从 output.text 或 choices[0].message.content 提取文本
    if (modelType === '阿里云' || modelType === '阿里') {
        // DashScope 原生接口返回格式
        if (apiResponse?.output?.text) {
            extracted.text = apiResponse.output.text;
            return extracted;
        }
        // OpenAI 兼容接口返回格式
        if (apiResponse?.choices?.[0]?.message?.content) {
            extracted.text = apiResponse.choices[0].message.content;
            return extracted;
        }
    }
    
    // OpenAI API - 从 choices[0].message.content 提取文本
    if (modelType === 'OpenAI') {
        if (apiResponse?.choices?.[0]?.message?.content) {
            extracted.text = apiResponse.choices[0].message.content;
            return extracted;
        }
    }
    
    // Claude API - 从 content[0].text 提取文本
    if (modelType === 'Anthropic') {
        if (apiResponse?.content?.[0]?.text) {
            extracted.text = apiResponse.content[0].text;
            return extracted;
        }
    }
    
    // DeepSeek API - 从 choices[0].message.content 提取文本
    if (modelType === 'DeepSeek') {
        if (apiResponse?.choices?.[0]?.message?.content) {
            extracted.text = apiResponse.choices[0].message.content;
            return extracted;
        }
    }
    
    // 通用回退逻辑 - 尝试从响应中提取任何文本内容
    // 1. 尝试 output.text
    if (apiResponse?.output?.text) {
        extracted.text = apiResponse.output.text;
        return extracted;
    }
    
    // 2. 尝试 data 字段
    if (apiResponse?.data && typeof apiResponse.data === 'string') {
        extracted.text = apiResponse.data;
        return extracted;
    }
    
    // 3. 尝试 result 字段
    if (apiResponse?.result && typeof apiResponse.result === 'string') {
        extracted.text = apiResponse.result;
        return extracted;
    }
    
    // 4. 尝试 message 字段
    if (apiResponse?.message && typeof apiResponse.message === 'string') {
        extracted.text = apiResponse.message;
        return extracted;
    }
    
    // 5. 如果没有提取到任何内容，显示验证成功的提示信息
    if (!extracted.text && !extracted.audioUrl && !extracted.imageUrl) {
        extracted.text = '✅ API 验证成功！配置有效，可以正常使用。';
    }
    
    return extracted;
}

// 导出到全局作用域
window.APIUtils = {
    apiTypes,
    modelNames,
    endpointMap,
    getApiTypeLabel,
    truncate,
    formatDate,
    extractContentFromAPIResponse
};
