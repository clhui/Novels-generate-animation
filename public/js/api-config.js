// ﻿﻿// API绫诲瀷鏄犲皠锛堝巶鍟嗭級
//         const apiTypes = {
//             text2image: ['闃块噷浜?, 'OpenAI', 'Anthropic', '鑵捐', 'Stable Diffusion', 'ComfyUI'],
//             image2image: ['闃块噷浜?, 'OpenAI', 'Stable Diffusion', 'ComfyUI'],
//             text2video: ['闃块噷浜?, 'Runway', 'Pika', '鑵捐', '瀛楄妭'],
//             image2video: ['闃块噷浜?, 'Runway', 'Pika', '鑵捐'],
//             text2text: ['闃块噷浜?, 'OpenAI', 'Anthropic', 'DeepSeek', '鑵捐', 'Meta'],
//             text2voice: ['闃块噷浜?, 'OpenAI', 'ComfyUI'],
//             text2music: ['ComfyUI', '闃块噷浜?, '鐧惧害鏂囧績', '鑵捐', 'Google', 'Meta'],
//             text2sound: ['ComfyUI', '闃块噷浜?, '鐧惧害鏂囧績', '鑵捐', 'Azure', 'Google']
//         };

//         // 妯″瀷鍚嶇О鏄犲皠
//         const modelNames = {
//             // 闃块噷浜?- 2025骞?0鏈堟渶鏂版ā鍨嬪垪琛?
//             '闃块噷浜?: {
//                 text2image: [
//                     'wan2.5-t2i-preview',     // 瓒呯骇浼樺寲鐗堬紙鎺ㄨ崘锛?
//                     'wan2.2-t2i-flash',       // 鏋侀€熺増
//                     'wan2.2-t2i-plus',        // 涓撲笟鐗?
//                     'wanx2.1-t2i-turbo',      // 鏋侀€熺増
//                     'wanx2.1-t2i-plus',       // 涓撲笟鐗?
//                     'stable-diffusion-3.5-large',     // 馃啎 Stable Diffusion 3.5 澶у瀷鐗堬紙鍏嶈垂浣撻獙锛?
//                     'stable-diffusion-3.5-large-turbo' // 馃啎 Stable Diffusion 3.5 澶у瀷鏋侀€熺増锛堝厤璐逛綋楠岋級
//                 ],
//                 image2image: [
//                     'wan2.5-i2i-preview'
//                 ],
//                 text2video: [
//                     'video-generation-v1',
//                     'video-generation-v2',
//                     'wan2.5-t2v-preview',
//                     'wan2.2-s2v',
//                     'wan2.2-s2v-detect'
//                 ],
//                 image2video: [
//                     'image-video-v1',
//                     'wan2.5-i2v-preview',
//                     'wan2.2-kf2v-flash',
//                     'wan2.2-animate-move',
//                     'wan2.2-animate-mix'
//                 ],
//                 text2text: [
//                     'qwen-turbo',
//                     'qwen-plus',
//                     'qwen-plus-2025-09-11',
//                     'qwen-max',
//                     'qwen-max-2025-01-25',
//                     'qwen-long',
//                     'qwen3-max',
//                     'qwen3-max-2025-09-23',
//                     'qwen3-max-preview',
//                     'qwen3-next-80b-a3b-thinking',
//                     'qwen3-next-80b-a3b-instruct',
//                     'qwen3-coder-plus-2025-09-23'
//                 ],
//                 text2voice: [
//                     'qwen3-tts-flash',
//                     'qwen3-tts-standard',
//                     'qwen3-tts-longform',
//                     'cosyvoice-v1',
//                     'cosyvoice-premium'
//                 ],
//                 text2music: [
//                     'qwen3-music-generation'
//                 ],
//                 text2sound: [
//                     'qwen3-sound-generation'
//                 ]
//             },
//             // OpenAI - 2025骞?0鏈堟渶鏂版ā鍨嬪垪琛?
//             'OpenAI': {
//                 text2image: [
//                     'dall-e-2',
//                     'dall-e-3'
//                 ],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [
//                     'gpt-3.5-turbo',
//                     'gpt-3.5-turbo-0125',
//                     'gpt-4',
//                     'gpt-4-turbo',
//                     'gpt-4o',
//                     'gpt-4o-2024-08-06',
//                     'gpt-4o-mini',
//                     'o1',
//                     'o1-mini',
//                     'o1-preview'
//                 ],
//                 text2voice: [
//                     'tts-1',
//                     'tts-1-hd'
//                 ],
//                 text2music: [],
//                 text2sound: []
//             },
//             // Anthropic - 2025骞?0鏈堟渶鏂版ā鍨嬪垪琛?
//             'Anthropic': {
//                 text2image: [],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [
//                     'claude-3-5-sonnet-20241022',
//                     'claude-3-5-sonnet-20240620',
//                     'claude-3-5-haiku-20241022',
//                     'claude-3-opus-20240229',
//                     'claude-3-sonnet-20240229',
//                     'claude-3-haiku-20240307'
//                 ],
//                 text2voice: [],
//                 text2music: [],
//                 text2sound: []
//             },
//             // 鑵捐
//             '鑵捐': {
//                 text2image: ['hunyuan-image-v1'],
//                 image2image: [],
//                 text2video: ['hunyuan-video-v1'],
//                 image2video: ['hunyuan-image2video-v1'],
//                 text2text: ['hunyuan-large', 'hunyuan-standard'],
//                 text2voice: [],
//                 text2music: ['hunyuan-music-v1'],
//                 text2sound: ['hunyuan-sound-v1']
//             },
//             // Stable Diffusion
//             'Stable Diffusion': {
//                 text2image: ['stable-diffusion-v1', 'stable-diffusion-v2', 'stable-diffusion-xl'],
//                 image2image: ['stable-diffusion-v1', 'stable-diffusion-v2', 'stable-diffusion-xl'],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [],
//                 text2voice: [],
//                 text2music: [],
//                 text2sound: []
//             },
//             // ComfyUI
//             'ComfyUI': {
//                 text2image: ['comfyui-sdxl', 'comfyui-anime', 'comfyui-realistic'],
//                 image2image: ['comfyui-sdxl', 'comfyui-anime', 'comfyui-realistic'],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [],
//                 text2voice: ['comfyui-tts-nova', 'comfyui-tts-onyx', 'comfyui-tts-alloy', 'comfyui-indextts'],
//                 text2music: ['comfyui-stable-audio'],
//                 text2sound: ['comfyui-audioldm']
//             },
//             // Runway
//             'Runway': {
//                 text2video: ['gen-3-alpha', 'gen-2'],
//                 image2video: ['gen-3-alpha', 'gen-2']
//             },
//             // Pika
//             'Pika': {
//                 text2video: ['pika-v1', 'pika-v2'],
//                 image2video: ['pika-v1', 'pika-v2']
//             },
//             // 瀛楄妭
//             '瀛楄妭': {
//                 text2video: ['feitian-v1', 'feitian-v2']
//             },
//             // Meta
//             'Meta': {
//                 text2text: ['llama-2-7b', 'llama-2-13b', 'llama-3-8b', 'llama-3-70b']
//             },
//             // DeepSeek
//             'DeepSeek': {
//                 text2image: [],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [
//                     'deepseek-chat',
//                     'deepseek-coder',
//                     'deepseek-reasoner'
//                 ],
//                 text2voice: [],
//                 text2music: [],
//                 text2sound: []
//             },
//             // 鐧惧害鏂囧績
//             '鐧惧害鏂囧績': {
//                 text2image: [],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [],
//                 text2voice: [],
//                 text2music: ['ernie-music-5.0', 'ernie-music-pro'],
//                 text2sound: ['ernie-sound-5.0']
//             },
//             // 鑵捐娣峰厓 - 鎵╁睍闊充箰鍜岄煶鏁?
//             'Google': {
//                 text2image: [],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [],
//                 text2voice: [],
//                 text2music: ['musiclm', 'musiclm-long-form'],
//                 text2sound: ['musiclm-sound-effects']
//             },
//             // Meta
//             'Meta': {
//                 text2image: [],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: ['llama-2-7b', 'llama-2-13b', 'llama-3-8b', 'llama-3-70b'],
//                 text2voice: [],
//                 text2music: ['musicgen', 'musicgen-stereo', 'musicgen-melody'],
//                 text2sound: ['audiocraft-effects']
//             },
//             // Azure
//             'Azure': {
//                 text2image: [],
//                 image2image: [],
//                 text2video: [],
//                 image2video: [],
//                 text2text: [],
//                 text2voice: [],
//                 text2music: [],
//                 text2sound: ['speech-synthesis', 'audio-generation']
//             }
//         };

//         // API绔偣鏄犲皠琛?(2025骞?0鏈堟洿鏂?
//         const endpointMap = {
//             // 闃块噷浜?- 鏂囩敓鏂?AI娑﹁壊
//             'qwen-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
//             'qwen-plus': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
//             'qwen-plus-2025-09-11': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
//             'qwen-max': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
//             'qwen-max-2025-01-25': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
//             'qwen-long': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation',
//             'qwen3-max': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
//             'qwen3-max-2025-09-23': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
//             'qwen3-max-preview': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
//             'qwen3-next-80b-a3b-thinking': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
//             'qwen3-next-80b-a3b-instruct': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
//             'qwen3-coder-plus-2025-09-23': 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
            
//             // 闃块噷浜?- 鏂囩敓璇煶 (Qwen TTS)
//             'qwen3-tts-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
//             'qwen3-tts-standard': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
//             'qwen3-tts-longform': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
//             'cosyvoice-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
//             'cosyvoice-premium': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation',
            
//             // 闃块噷浜?- 鏂囩敓鍥?
//             // 鏂囩敓鍥炬ā鍨?(Text to Image)
//             'wan2.5-t2i-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'wan2.2-t2i-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'wan2.2-t2i-plus': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'wanx2.1-t2i-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'wanx2.1-t2i-plus': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'wanx2.0-t2i-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'stable-diffusion-3.5-large': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
//             'stable-diffusion-3.5-large-turbo': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2image/image-synthesis',
            
//             // 闃块噷浜?- 鍥剧敓鍥?
//             'wan2.5-i2i-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2image/generation',
            
//             // 闃块噷浜?- 鏂囩敓瑙嗛
//             'video-generation-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
//             'video-generation-v2': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
//             'wan2.5-t2v-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2video/generation',
//             'wan2.2-s2v': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
//             'wan2.2-s2v-detect': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/generation',
            
//             // 闃块噷浜?- 鍥剧敓瑙嗛
//             'image-video-v1': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
//             'wan2.5-i2v-preview': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
//             'wan2.2-kf2v-flash': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
//             'wan2.2-animate-move': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
//             'wan2.2-animate-mix': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/image2video/generation',
            
//             // OpenAI
//             'gpt-3.5-turbo': 'https://api.openai.com/v1/chat/completions',
//             'gpt-3.5-turbo-0125': 'https://api.openai.com/v1/chat/completions',
//             'gpt-4': 'https://api.openai.com/v1/chat/completions',
//             'gpt-4-turbo': 'https://api.openai.com/v1/chat/completions',
//             'gpt-4o': 'https://api.openai.com/v1/chat/completions',
//             'gpt-4o-2024-08-06': 'https://api.openai.com/v1/chat/completions',
//             'gpt-4o-mini': 'https://api.openai.com/v1/chat/completions',
//             'o1': 'https://api.openai.com/v1/chat/completions',
//             'o1-mini': 'https://api.openai.com/v1/chat/completions',
//             'o1-preview': 'https://api.openai.com/v1/chat/completions',
//             'dall-e-2': 'https://api.openai.com/v1/images/generations',
//             'dall-e-3': 'https://api.openai.com/v1/images/generations',
            
//             // Anthropic
//             'claude-3-5-sonnet-20241022': 'https://api.anthropic.com/v1/messages',
//             'claude-3-5-sonnet-20240620': 'https://api.anthropic.com/v1/messages',
//             'claude-3-5-haiku-20241022': 'https://api.anthropic.com/v1/messages',
//             'claude-3-opus-20240229': 'https://api.anthropic.com/v1/messages',
//             'claude-3-sonnet-20240229': 'https://api.anthropic.com/v1/messages',
//             'claude-3-haiku-20240307': 'https://api.anthropic.com/v1/messages',
            
//             // 鑵捐
//             'hunyuan-large': 'https://hunyuan.tencentcloudapi.com/',
//             'hunyuan-standard': 'https://hunyuan.tencentcloudapi.com/',
//             'hunyuan-image-v1': 'https://hunyuan.tencentcloudapi.com/',
            
//             // Stable Diffusion
//             'stable-diffusion-v1': 'https://api.stability.ai/v1/generate',
//             'stable-diffusion-v2': 'https://api.stability.ai/v1/generate',
//             'stable-diffusion-xl': 'https://api.stability.ai/v1/generate',
            
//             // ComfyUI
//             'ComfyUI': 'http://localhost:8188/prompt',
            
//             // Runway
//             'gen-3-alpha': 'https://api.runwayml.com/v1/generations',
//             'gen-2': 'https://api.runwayml.com/v1/generations',
            
//             // Pika
//             'pika-v1': 'https://api.pika.art/v1/generate',
//             'pika-v2': 'https://api.pika.art/v1/generate',
            
//             // DeepSeek
//             'deepseek-chat': 'https://api.deepseek.com/v1/chat/completions',
//             'deepseek-coder': 'https://api.deepseek.com/v1/chat/completions',
//             'deepseek-reasoner': 'https://api.deepseek.com/v1/chat/completions',
            
//             // 闃块噷浜?- 鏂囩敓闊充箰/闊虫晥
//             'qwen3-music-generation': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/music-generation/generation',
//             'qwen3-sound-generation': 'https://dashscope.aliyuncs.com/api/v1/services/aigc/sound-generation/generation',
            
//             // 鑵捐 - 鏂囩敓闊充箰/闊虫晥
//             'hunyuan-music-v1': 'https://hunyuan.tencentcloudapi.com/',
//             'hunyuan-sound-v1': 'https://hunyuan.tencentcloudapi.com/',
            
//             // 鐧惧害鏂囧績 - 鏂囩敓闊充箰/闊虫晥
//             'ernie-music-5.0': 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/music/generation',
//             'ernie-music-pro': 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/music/generation',
//             'ernie-sound-5.0': 'https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/sound/generation',
            
//             // Google - 鏂囩敓闊充箰/闊虫晥
//             'musiclm': 'https://generativelanguage.googleapis.com/v1beta/models/musiclm:generateContent',
//             'musiclm-long-form': 'https://generativelanguage.googleapis.com/v1beta/models/musiclm:generateContent',
//             'musiclm-sound-effects': 'https://generativelanguage.googleapis.com/v1beta/models/soundlm:generateContent',
            
//             // Meta - 鏂囩敓闊充箰/闊虫晥
//             'musicgen': 'https://api.meta.ai/v1/musicgen/generate',
//             'musicgen-stereo': 'https://api.meta.ai/v1/musicgen/generate',
//             'musicgen-melody': 'https://api.meta.ai/v1/musicgen/generate',
//             'audiocraft-effects': 'https://api.meta.ai/v1/audiocraft/generate',
            
//             // Azure - 闊抽鐢熸垚
//             'speech-synthesis': 'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1',
//             'audio-generation': 'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1'
//         };

//         // ComfyUI涓撶敤閰嶇疆瀛楁
//         const comfyuiConfigFields = [
//             'workflow_template',
//             'positive_prompt_node_id', 
//             'negative_prompt_node_id',
//             'checkpoint_loader_node_id',
//             'default_checkpoint',
//             'default_steps',
//             'default_cfg',
//             'default_sampler'
//         ];

//         // API Key鑾峰彇鎸囧崡鏁版嵁
//         const apiKeyGuides = {
//             'ComfyUI': {
//                 title: 'ComfyUI - 鏈湴閮ㄧ讲',
//                 description: '鏈湴閮ㄧ讲鐨凜omfyUI涓嶉渶瑕丄PI Key銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>瀹夎涓﹁繍琛孋omfyUI',
//                     '<strong>绗簩姝ワ細</strong>榛樿杩愯鍦板潃鏄?<code>http://localhost:8188</code>',
//                     '<strong>绗笁姝ワ細</strong>閰嶇疆宸ヤ綔娴佹ā鏉挎垨鎵惧埌宸叉湁妯℃澘',
//                     '<strong>绗洓姝ワ細</strong>鏍规嵁闇€瑕佸～鍐欒妭鐐笽D鍜屾ā鍨嬮厤缃?
//                 ],
//                 note: '鈿狅笍 <strong>娉ㄦ剰</strong>: ComfyUI鐨凙PI Key瀛楁鍙互涓嶅～鎴栫暀绌?
//             },
//             '閫氫箟涓囩浉': {
//                 title: '闃块噷浜戦€氫箟涓囩浉 (Wanx) 鍜?Stable Diffusion 3.5',
//                 description: '闃块噷浜戦€氫箟涓囩浉鍜孲table Diffusion 3.5鏄疉I鏂囩敓鍥惧儚妯″瀷銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://dashscope.aliyun.com/" target="_blank" class="guide-link">闃块噷浜慏ashScope鎺у埗鍙?/a>',
//                     '<strong>绗簩姝ワ細</strong>鐧诲綍浣犵殑闃块噷浜戣处鎴?,
//                     '<strong>绗笁姝ワ細</strong>鎵惧埌鎵€闇€鐨凙PI鏈嶅姟锛屾壒閲忔祦杈撳嚭 鈫?<strong>API-KEY绠＄悊</strong>',
//                     '<strong>绗洓姝ワ細</strong>鐐瑰嚮<strong>娣诲姞鏂板瘑閽?/strong>鎴栦娇鐢ㄧ幇鏈夌殑API Key',
//                     '<strong>绗簲姝ワ細</strong>澶嶅埗浣犵殑API Key',
//                     '<strong>绗叚姝ワ細</strong>瀵逛簬Stable Diffusion 3.5妯″瀷锛岄渶瑕佸湪妯″瀷骞垮満鐢宠浣跨敤鏉冮檺'
//                 ],
//                 note: '馃挸 <strong>娉ㄦ剰</strong>: 闃块噷浜慉PI鏄寜閲忎粯璐癸紝Stable Diffusion 3.5鐩墠浠呬緵鍏嶈垂浣撻獙锛屽厤璐归搴︾敤瀹屽悗涓嶅彲璋冪敤涓斾笉鏀寔浠樿垂'
//             },
//             '閫氫箟鍗冮棶': {
//                 title: '闃块噷浜戦€氫箟鍗冮棶 (Qwen)',
//                 description: '闃块噷浜戦€氫箟鍗冮棶鏄ぇ鍨嬭獮瑷€妯″瀷銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://dashscope.aliyun.com/" target="_blank" class="guide-link">闃块噷浜慏ashScope鎺у埗鍙?/a>',
//                     '<strong>绗簩姝ワ細</strong>鐧诲綍浣犵殑闃块噷浜戣处鎴?,
//                     '<strong>绗笁姝ワ細</strong>鍥炲埌棣栭〉 鈫?<strong>API-KEY绠＄悊</strong>',
//                     '<strong>绗洓姝ワ細</strong>鐐瑰嚮<strong>姹€闆惰传瀹㈡柊澧?/strong>鎴栦娇鐢ㄥ凡鏈夌殑API Key',
//                     '<strong>绗簲姝ワ細</strong>澶嶅埗API Key'
//                 ],
//                 note: '馃挸 <strong>浼扮畻璐圭敤</strong>: 鎸塼oken鏁伴噺瑷堥不'
//             },
//             '閫氫箟瑙嗛': {
//                 title: '闃块噷浜戦€氫箟瑙嗛',
//                 description: '闃块噷浜戦€氫箟瑙嗛鏄疉I鏂囩敓瑙嗛妯″瀷銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://dashscope.aliyun.com/" target="_blank" class="guide-link">闃块噷浜慏ashScope鎺у埗鍙?/a>',
//                     '<strong>绗簩姝ワ細</strong>鐧诲綍鑷ｇ殑闃块噷浜戣处鎴?,
//                     '<strong>绗笁姝ワ細</strong>鎵惧埌<strong>鎵归噺娴佽緭鍑?鈫?API-KEY绠＄悊</strong>',
//                     '<strong>绗洓姝ワ細</strong>鏂板鎴栦娇鐢ˋPI Key',
//                     '<strong>绗簲姝ワ細</strong>澶嶅埗API Key'
//                 ],
//                 note: '馃帪锔?<strong>娉ㄦ剰</strong>: 瑙嗛鐢熸垚闇€瑕佽緝鐨勮绠楁垚鏈?
//             },
//             'DALL-E 3': {
//                 title: 'OpenAI DALL-E 3',
//                 description: 'OpenAI鐨凞ALL-E 3鏄厛杩涚殑鏂囩敓鍥惧儚妯″瀷銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://platform.openai.com/account/api-keys" target="_blank" class="guide-link">OpenAI API瀵嗛挜绠＄悊</a>',
//                     '<strong>绗簩姝ワ細</strong>绛惧笎鎴栫櫥褰昈penAI璐︽埛',
//                     '<strong>绗笁姝ワ細</strong>鐐瑰嚮<strong>Create new secret key</strong>',
//                     '<strong>绗洓姝ワ細</strong>澶嶅埗鐢熸垚鐨凙PI Key锛堣濮嬩粎鏈€鍚庢潵涓€娆＄綉绔欎笂浼氭樉绀猴級',
//                     '<strong>绗簲姝ワ細</strong>纭繚浣犵殑璐︽埛鏈夎冻澶熺殑浣欓'
//                 ],
//                 note: '馃挸 <strong>浼扮畻璐圭敤</strong>: 鎸塼okens瑷堢畻锛屽畠姣旀弿杩版寔璐圭敤鏇撮珮'
//             },
//             'GPT-4': {
//                 title: 'OpenAI GPT-4',
//                 description: 'OpenAI鐨凣PT-4鏄殑澶у瀷瑾炶█妯″瀷銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://platform.openai.com/account/api-keys" target="_blank" class="guide-link">OpenAI API瀵嗛挜绠＄悊</a>',
//                     '<strong>绗簩姝ワ細</strong>鐧诲綍OpenAI璐︽埛',
//                     '<strong>绗笁姝ワ細</strong>鐐瑰嚮<strong>Create new secret key</strong>',
//                     '<strong>绗洓姝ワ細</strong>澶嶅埗API Key',
//                     '<strong>绗簲姝ワ細</strong>闇€瑕佹帴鍙桮PT-4鐨勪綂鍊欏悕鍗曪紙鑱旂郴 OpenAI 鏀寔锛?
//                 ],
//                 note: '馃攼 <strong>璨荤敤闄愬埗</strong>: 闇€瑕佸厛浠樿垂鍙婅獚鍙紝鍘嬪€兼渶楂?
//             },
//             'Midjourney': {
//                 title: 'Midjourney',
//                 description: 'Midjourney鏄殑AI绲电敾骞冲綋浼肩殑鏂囩敓鍥惧儚妯″瀷銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://www.midjourney.com" target="_blank" class="guide-link">Midjourney鐨勫畼妤?/a>',
//                     '<strong>绗簩姝ワ細</strong>鐧诲綍鎴栦笉澶?涓叮婕殑璐︽埛',
//                     '<strong>绗笁姝ワ細</strong>閫夋嫨涓€涓寜闇€浠樿垂鐨勮鍒?,
//                     '<strong>绗洓姝ワ細</strong>鍓嶅線Discord鎴朩eb鐣岄潰璧风兢璋冪敤',
//                     '<strong>绗簲姝ワ細</strong>浣跨敤 API鎴栨帴鍏ョ涓夋柟骞冲彴鑾峰彇API Key'
//                 ],
//                 note: '馃悑 <strong>璁よ瘉鏂瑰紡</strong>: 鏅€氶渶瑕佽璇佹墍鏈夎▊鍘℃柟寮忥紝Api鏂瑰紡涓嶆€绘槸鍙敤'
//             },
//             'Claude': {
//                 title: 'Anthropic Claude',
//                 description: 'Anthropic鐨凜laude鏄竴涓己澶х殑AI鍔╂墜銆?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://console.anthropic.com/" target="_blank" class="guide-link">Anthropic Console</a>',
//                     '<strong>绗簩姝ワ細</strong>鐧诲綍浣犵殑Anthropic璐︽埛',
//                     '<strong>绗笁姝ワ細</strong>鍓嶅線<strong>API Keys</strong>椤甸潰',
//                     '<strong>绗洓姝ワ細</strong>鐐瑰嚮<strong>Create Key</strong>',
//                     '<strong>绗簲姝ワ細</strong>澶嶅埗鐢熸垚鐨凙PI Key'
//                 ],
//                 note: '馃挸 <strong>浼扮畻鏂瑰紡</strong>: 鎸夎緭鍏ユ爣瑷樻暟閲忚▓绠?
//             },
//             'DeepSeek': {
//                 title: 'DeepSeek',
//                 description: 'DeepSeek鏄竴涓珮鎬ц兘鐨凙I澶фā鍨嬨€?,
//                 steps: [
//                     '<strong>绗竴姝ワ細</strong>璁块棶<a href="https://platform.deepseek.com/" target="_blank" class="guide-link">DeepSeek骞冲彴</a>',
//                     '<strong>绗簩姝ワ細</strong>娉ㄥ唽鎴栫櫥褰旸eepSeek璐︽埛',
//                     '<strong>绗笁姝ワ細</strong>鍓嶅線<strong>API绠＄悊</strong>椤甸潰',
//                     '<strong>绗洓姝ワ細</strong>鐐瑰嚮<strong>鍒涘缓API瀵嗛挜</strong>',
//                     '<strong>绗簲姝ワ細</strong>澶嶅埗鐢熸垚鐨凙PI Key'
//                 ],
//                 note: '馃挸 <strong>璁¤垂鏂瑰紡</strong>: 鎸塼okens娑堣€楄璐癸紝浠锋牸鐩稿杈冧綆'
//             }
//         };

//         // 鏄剧ずAPI Key鑾峰彇鎸囧崡
//         function showApiKeyGuide() {
//             const modelType = document.getElementById('modelType').value;
//             const guideContent = document.getElementById('guideContent');
            
//             if (!modelType) {
//                 showAlert('璇峰厛閫夋嫨妯″瀷绫诲瀷', 'error');
//                 return;
//             }

//             const guide = apiKeyGuides[modelType] || apiKeyGuides['ComfyUI'];
            
//             let html = `
//                 <div class="guide-section">
//                     <h3>${guide.title}</h3>
//                     <p>${guide.description}</p>
//                 </div>
//                 <div class="guide-section">
//                     <h3>馃搫 鑾峰彇姝ラ</h3>
//             `;
            
//             guide.steps.forEach((step, index) => {
//                 html += `<div class="guide-step">${step}</div>`;
//             });
            
//             html += `
//                 </div>
//                 <div class="guide-section" style="background: #e0e7ff; padding: 1rem; border-radius: 4px;">
//                     ${guide.note}
//                 </div>
//             `;
            
//             guideContent.innerHTML = html;
//             document.getElementById('apiKeyGuide').classList.add('active');
//         }

//         // 鍏抽棴API Key鑾峰彇鎸囧崡
//         function closeApiKeyGuide() {
//             document.getElementById('apiKeyGuide').classList.remove('active');
//         }

//         // 鐐瑰嚮鐏澶栭儴鍏抽棴
//         document.addEventListener('click', function(event) {
//             const guide = document.getElementById('apiKeyGuide');
//             if (event.target === guide) {
//                 closeApiKeyGuide();
//             }
//         });

//         // 鍏ㄥ眬鍙橀噺瀹氫箟
//         // 鍏ㄥ眬閿欒澶勭悊 - 闃叉娴忚鍣ㄦ彃浠堕棶棰樺鑷寸殑閿欒
//         window.addEventListener('unhandledrejection', function(event) {
//             if (event.reason && typeof event.reason === 'object') {
//                 if (event.reason.message && event.reason.message.includes('port closed')) {
//                     event.preventDefault();
//                     return;
//                 }
//             }
//         });

//         let currentTab = 'all';
//         let currentConfigs = [];

//         // 椤甸潰鍔犺浇
//         document.addEventListener('DOMContentLoaded', function() {
//             loadApiConfigs();
//             updateModelTypes();
//             loadAllWorkflows(); // 鍔犺浇鎵€鏈夊伐浣滄祦
//         });

//         // 鍔犺浇API閰嶇疆鍒楄〃
//         function loadApiConfigs() {
//             console.log('馃摜 寮€濮嬪姞杞紸PI閰嶇疆...');
//             fetch('/api/configs')
//                 .then(response => {
//                     console.log('鉁?鏀跺埌鍝嶅簲锛岀姸鎬佺爜:', response.status);
//                     if (!response.ok) {
//                         throw new Error(`HTTP ${response.status}: ${response.statusText}`);
//                     }
//                     return response.json();
//                 })
//                 .then(configs => {
//                     console.log('鉁?閰嶇疆JSON瑙ｆ瀽鎴愬姛锛屾暟閲?', configs.length);
//                     currentConfigs = configs;
//                     console.log('馃帹 寮€濮嬫覆鏌撻厤缃崱鐗?..');
//                     renderConfigs();
//                     console.log('鉁?閰嶇疆鍔犺浇瀹屾垚');
//                 })
//                 .catch(error => {
//                     console.error('鉂?鑾峰彇API閰嶇疆澶辫触:', error);
//                     console.error('閿欒璇︽儏:', error.message);
//                     showAlert('鑾峰彇API閰嶇疆澶辫触: ' + error.message, 'error');
//                 });
//         }

//         // 娓叉煋API閰嶇疆鍗＄墖
//         function renderConfigs() {
//             const container = document.getElementById('apiContainer');
//             let filtered = currentConfigs;

//             // 鎸夋爣绛捐繃婊?
//             if (currentTab !== 'all') {
//                 filtered = currentConfigs.filter(config => config.apiType === currentTab);
//             }

//             if (filtered.length === 0) {
//                 container.innerHTML = `
//                     <div class="empty-state" style="grid-column: 1 / -1;">
//                         <div class="empty-state-icon">馃搵</div>
//                         <p>${currentTab === 'all' ? '鏆傛棤API閰嶇疆' : '姝ょ被鍨嬫殏鏃燗PI閰嶇疆'}锛岀偣鍑?娣诲姞鏂癆PI閰嶇疆"寮€濮?/p>
//                     </div>
//                 `;
//                 return;
//             }

//             container.innerHTML = filtered.map(config => `
//                 <div class="api-card">
//                     <div class="api-card-header">
//                         <div>
//                             <div class="api-card-title">${config.name}</div>
//                             <span class="api-type-badge">${getApiTypeLabel(config.apiType)}</span>
//                             <span class="model-badge">${config.modelType}</span>
//                         </div>
//                     </div>

//                     <div class="api-info">
//                         <div class="api-info-item">
//                             <span class="status-indicator ${config.enabled ? 'status-enabled' : 'status-disabled'}"></span>
//                             <span>${config.enabled ? '宸插惎鐢? : '宸茬鐢?}</span>
//                         </div>
//                         <div class="api-info-item">
//                             <span class="api-info-label">绔偣:</span>
//                             <span class="api-info-value" title="${config.endpoint}">${truncate(config.endpoint, 40)}</span>
//                         </div>
//                         <div class="api-info-item">
//                             <span class="api-info-label">API Key:</span>
//                             <span class="api-info-value">****${config.apiKey ? config.apiKey.slice(-4) : '(鏈缃?'}</span>
//                         </div>
//                         ${config.secretKey ? `
//                         <div class="api-info-item">
//                             <span class="api-info-label">Secret:</span>
//                             <span class="api-info-value">****${config.secretKey.slice(-4)}</span>
//                         </div>
//                         ` : ''}
//                         <div class="api-info-item">
//                             <span class="api-info-label">鍒涘缓鏃堕棿:</span>
//                             <span class="api-info-value">${formatDate(config.createdAt)}</span>
//                         </div>
//                     </div>

//                     <div class="api-actions">
//                         <button class="action-btn action-btn-edit" onclick="editConfig('${config.id}')">缂栬緫</button>
//                         <button class="action-btn action-btn-toggle" onclick="toggleConfig('${config.id}')">${config.enabled ? '绂佺敤' : '鍚敤'}</button>
//                         <button class="action-btn action-btn-delete" onclick="deleteConfig('${config.id}')">鍒犻櫎</button>
//                     </div>
//                 </div>
//             `).join('');
//         }

//         // 鑾峰彇API绫诲瀷鏍囩
//         function getApiTypeLabel(apiType) {
//             const labels = {
//                 'text2image': '鏂囩敓鍥?,
//                 'image2image': '鍥剧敓鍥?,
//                 'text2video': '鏂囩敓瑙嗛',
//                 'image2video': '鍥剧敓瑙嗛',
//                 'text2text': '鏂囩敓鏂?,
//                 'text2voice': '馃帳 鏂囩敓璇煶',
//                 'text2music': '馃幍 鏂囩敓闊充箰',
//                 'text2sound': '馃攰 鏂囩敓闊虫晥'
//             };
//             return labels[apiType] || apiType;
//         }

//         // 鎴柇鏂囨湰
//         function truncate(str, length) {
//             if (!str) return '-';
//             return str.length > length ? str.substring(0, length) + '...' : str;
//         }

//         // 鏍煎紡鍖栨棩鏈?
//         function formatDate(dateString) {
//             if (!dateString) return '-';
//             const date = new Date(dateString);
//             if (isNaN(date.getTime())) return '-';
//             return date.toLocaleString('zh-CN', {
//                 year: 'numeric',
//                 month: '2-digit',
//                 day: '2-digit',
//                 hour: '2-digit',
//                 minute: '2-digit'
//             });
//         }

//         // 鍒囨崲鏍囩
//         function switchTab(tab) {
//             currentTab = tab;
//             document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
//             event.target.classList.add('active');
            
//             // 闅愯棌鎵€鏈塼ab鍐呭
//             const apiContainer = document.getElementById('apiContainer');
//             const apiAdaptersTab = document.getElementById('api-adapters-tab');
//             const workflowManagementTab = document.getElementById('workflow-management-tab');
            
//             if (tab === 'api-adapters') {
//                 // 鏄剧ずAPI閫傞厤鍣ㄩ€夐」鍗?
//                 apiContainer.style.display = 'none';
//                 apiAdaptersTab.style.display = 'block';
//                 workflowManagementTab.style.display = 'none';
//             } else if (tab === 'workflow-management') {
//                 // 鏄剧ず宸ヤ綔娴佺鐞嗛€夐」鍗?
//                 apiContainer.style.display = 'none';
//                 apiAdaptersTab.style.display = 'none';
//                 workflowManagementTab.style.display = 'block';
//             } else {
//                 // 鏄剧ず浼犵粺閰嶇疆鍒楄〃
//                 apiContainer.style.display = 'grid';
//                 apiAdaptersTab.style.display = 'none';
//                 workflowManagementTab.style.display = 'none';
//                 renderConfigs();
//             }
//         }

//         // 浣跨敤榛樿绔偣 - 鏍规嵁閫変腑鐨勬ā寰嬬被鍨嬪～鍏呯鐐?
//         function useDefaultEndpoint() {
//             const modelType = document.getElementById('modelType').value;
//             const endpointInput = document.getElementById('endpoint');
            
//             if (!modelType) {
//                 showAlert('璇峰厛閫夋嫨妯″瀷绫诲瀷', 'warning');
//                 return;
//             }
            
//             // 濡傛灉鏄?ComfyUI锛屽皾璇曚粠鍏ㄥ眬閰嶇疆鍔犺浇鏈嶅姟鍣ㄥ湴鍧€
//             if (modelType === 'ComfyUI') {
//                 loadComfyUIServerConfig();
//             } else if (modelType && endpointMap[modelType]) {
//                 endpointInput.value = endpointMap[modelType];
//                 showAlert('榛樿绔偣宸插～鍏?, 'success');
//             } else {
//                 showAlert('姝ゆā寰嬬被鍨嬩笉鏈夐粯璁ょ鐐归厤缃?, 'warning');
//             }
//         }
        
//         // 浠庡叏灞€ ComfyUI 閰嶇疆鍔犺浇鏈嶅姟鍣ㄥ湴鍧€
//         async function loadComfyUIServerConfig() {
//             try {
//                 const response = await fetch('/api/comfyui/config');
//                 const data = await response.json();
                
//                 if (data.success && data.config.serverUrl) {
//                     document.getElementById('endpoint').value = data.config.serverUrl;
//                     showAlert(`鉁?ComfyUI 鏈嶅姟鍣ㄥ湴鍧€宸插姞杞? ${data.config.serverUrl}`, 'success');
//                 } else {
//                     showAlert('鉂?ComfyUI 閰嶇疆鏈壘鍒帮紝璇峰厛鍦ㄦ湇鍔″櫒閰嶇疆椤甸潰璁剧疆', 'warning');
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇 ComfyUI 閰嶇疆澶辫触:', error);
//                 showAlert('鉂?鍔犺浇 ComfyUI 閰嶇疆澶辫触: ' + error.message, 'error');
//             }
//         }

//         // 鍒囨崲瀵嗛挜鍙鎬?
//         function togglePasswordVisibility(inputId, buttonId) {
//             const input = document.getElementById(inputId);
//             const button = document.getElementById(buttonId);
            
//             if (input.type === 'password') {
//                 input.type = 'text';
//                 button.textContent = '馃毇';
//                 button.title = '闅愯棌瀵嗛挜';
//             } else {
//                 input.type = 'password';
//                 button.textContent = '馃憗锔?;
//                 button.title = '鏌ョ湅瀵嗛挜';
//             }
//         }

//         // 鍒囨崲閰嶇疆鍖哄煙鏄剧ず
//         function toggleConfigSections() {
//             const modelType = document.getElementById('modelType').value;
//             const comfyuiSection = document.getElementById('comfyuiConfigSection');
//             const cloudSection = document.getElementById('cloudConfigSection');
//             const modelNameGroup = document.getElementById('modelNameGroup');
//             const customWorkflowSection = document.getElementById('customWorkflowSection');
//             const savedWorkflowConfigSection = document.getElementById('savedWorkflowConfigSection');
            
//             if (modelType === 'ComfyUI') {
//                 // 闅愯棌鏃х殑閰嶇疆鏂瑰紡锛堟墜鍔ㄩ厤缃妭鐐笽D锛?
//                 comfyuiSection.style.display = 'none';
//                 customWorkflowSection.style.display = 'none';
//                 // 鏄剧ず鏂扮殑閰嶇疆鏂瑰紡锛堥€夋嫨宸蹭繚瀛樼殑宸ヤ綔娴侀厤缃級
//                 savedWorkflowConfigSection.style.display = 'block';
//                 cloudSection.style.display = 'none'; // ComfyUI涓嶉渶瑕佹樉绀篈PI绔偣鍜孉PI Key
//                 modelNameGroup.style.display = 'none'; // 闅愯棌妯″瀷鍚嶇О閫夋嫨
//                 // ComfyUI涓嶉渶瑕丄PI Key锛岃缃负鍙€?
//                 document.getElementById('apiKey').removeAttribute('required');
//                 document.getElementById('endpoint').removeAttribute('required');
//                 // 鍔犺浇宸蹭繚瀛樼殑宸ヤ綔娴侀厤缃?
//                 refreshSavedWorkflowConfigs();
//             } else {
//                 comfyuiSection.style.display = 'none';
//                 customWorkflowSection.style.display = 'none';
//                 savedWorkflowConfigSection.style.display = 'none';
//                 cloudSection.style.display = 'block';
//                 modelNameGroup.style.display = 'block'; // 鏄剧ず妯″瀷鍚嶇О閫夋嫨
//                 // 鍏朵粬API闇€瑕丄PI Key
//                 document.getElementById('apiKey').setAttribute('required', 'required');
//                 document.getElementById('endpoint').setAttribute('required', 'required');
//             }
//         }
        
//         // 鏍规嵁API鍦烘櫙鏇存柊ComfyUI鍙傛暟鏄剧ず
//         function updateComfyUIParamsSections() {
//             const apiType = document.getElementById('apiType').value;
            
//             // 鍏堥殣钘忔墍鏈夊弬鏁板尯鍩?
//             document.getElementById('promptParamsSection').style.display = 'none';
//             document.getElementById('imageParamsSection').style.display = 'none';
//             document.getElementById('textParamsSection').style.display = 'none';
//             document.getElementById('audioParamsSection').style.display = 'none';
//             document.getElementById('samplerParamsSection').style.display = 'none';
            
//             // 鏍规嵁鍦烘櫙鏄剧ず瀵瑰簲鐨勫弬鏁板尯鍩?
//             switch (apiType) {
//                 case 'text2image':
//                 case 'text2video':
//                     // 鏂囩敓鍥俱€佹枃鐢熻棰戦渶瑕佹彁绀鸿瘝鍜岄噰鏍峰櫒鍙傛暟
//                     document.getElementById('promptParamsSection').style.display = 'block';
//                     document.getElementById('samplerParamsSection').style.display = 'block';
//                     break;
//                 case 'image2image':
//                 case 'image2video':
//                     // 鍥剧敓鍥俱€佸浘鐢熻棰戦渶瑕佹彁绀鸿瘝銆佸浘鍍忓拰閲囨牱鍣ㄥ弬鏁?
//                     document.getElementById('promptParamsSection').style.display = 'block';
//                     document.getElementById('imageParamsSection').style.display = 'block';
//                     document.getElementById('samplerParamsSection').style.display = 'block';
//                     break;
//                 case 'text2voice':
//                     // 鏂囩敓璇煶闇€瑕佹枃鏈弬鏁?
//                     document.getElementById('textParamsSection').style.display = 'block';
//                     break;
//                 case 'text2music':
//                 case 'text2sound':
//                     // 鏂囩敓闊充箰銆佹枃鐢熼煶鏁堥渶瑕侀煶棰戝弬鏁?
//                     document.getElementById('audioParamsSection').style.display = 'block';
//                     break;
//                 default:
//                     // 榛樿鏄剧ず閲囨牱鍣ㄥ弬鏁?
//                     document.getElementById('samplerParamsSection').style.display = 'block';
//             }
//         }

//         // 鏇存柊API绫诲瀷閫夐」锛堝巶鍟嗭級
//         function updateModelTypes() {
//             const apiType = document.getElementById('apiType').value;
//             const modelSelect = document.getElementById('modelType');
//             const modelNameSelect = document.getElementById('modelName');

//             if (!apiType) {
//                 modelSelect.innerHTML = '<option value="">璇峰厛閫夋嫨API浣跨敤鍦烘櫙</option>';
//                 modelNameSelect.innerHTML = '<option value="">璇峰厛閫夋嫨API绫诲瀷</option>';
//                 return;
//             }

//             const models = apiTypes[apiType] || [];
//             modelSelect.innerHTML = [
//                 '<option value="">璇烽€夋嫨API绫诲瀷</option>',
//                 ...models.map(model => `<option value="${model}">${model}</option>`)
//             ].join('');
            
//             // 娓呯┖妯″瀷鍚嶇О閫夐」
//             modelNameSelect.innerHTML = '<option value="">璇烽€夋嫨妯″瀷鎴栨墜鍔ㄨ緭鍏?/option>';
            
//             // 娉ㄦ剰锛氭鏃秏odelSelect.value杩樻槸绌虹殑锛屾墍浠ヤ笉瑕佸湪杩欓噷璋冪敤toggleConfigSections
//             // 褰撶敤鎴烽€夋嫨鍏蜂綋鐨勬ā鍨嬬被鍨嬫椂锛屼細瑙﹀彂updateModelNames锛岄偅閲屼細澶勭悊ComfyUI鐨勭壒娈婇€昏緫
//         }
        
//         // 鏄剧ずAPI浣跨敤鍦烘櫙淇℃伅
//         function showApiTypeInfo() {
//             const apiType = document.getElementById('apiType').value;
//             const infoDiv = document.getElementById('apiTypeInfo');
//             const titleSpan = document.getElementById('apiTypeTitle');
//             const descSpan = document.getElementById('apiTypeDesc');
            
//             const apiTypeInfo = {
//                 'text2image': {
//                     title: '馃挭鏂囩敓鍥?- 寮傛澶勭悊',
//                     desc: '鏂囩敓鍥句娇鐢ㄥ紓姝PI锛屽熀浜庢枃鏈弿杩扮敓鎴愬浘鐗囥€傚鐞嗘椂闂撮€氬父闇€瑕?0-120绉掋€傛柟妗堬細闃块噷浜?wan2.5-t2i-preview銆丱penAI DALL-E 3銆丼table Diffusion 3.5锛堝厤璐逛綋楠岋級銆?,
//                 },
//                 'image2image': {
//                     title: '馃挭鍥剧敓鍥?- 浜屾鏀规垚',
//                     desc: '鍩轰簬瀛樺湪鐨勫浘鐗囪繘琛岀紪杈戙€侀绠楁垨閽堝鏀瑰銆傛柟妗堬細闃块噷浜?wan2.5-i2i-preview銆丼table Diffusion銆?,
//                 },
//                 'text2video': {
//                     title: '馃帨鏂囩敓瑙嗛 - 娴佺畝澶勭悊',
//                     desc: '鏍规嵁鏂囨湰鎻忚堪鐢熸垚璐ㄩ噺瑙嗛銆傚鐞嗘椂闂磋緝闀匡紙2-5鍒嗛挓锛夈€傛柟妗堬細闃块噷浜?wan2.5-t2v-preview銆丷unway Gen-3 Alpha銆?,
//                 },
//                 'image2video': {
//                     title: '馃帨鍥剧敓瑙嗛 - 鍒嗙被澶勭悊',
//                     desc: '鍩轰簬鍥剧墖鐢熸垚鎶ユ捀瑙嗛銆備竴鏉胯冻鐗规晥銆傛柟妗堬細闃块噷浜?wan2.5-i2v-preview銆丷unway銆?,
//                 },
//                 'text2text': {
//                     title: '馃搫鏂囩敓鏂?- 鍗虫椂澶勭悊',
//                     desc: '鏂囨湰澶勭悊涓庣敓鎴愶紝澶嶆鍐呭鏀瑰啓绛夈€備綔鐢ㄦ椂闂翠竴鑸皯浜庡咕绉掋€傛柟妗堬細闃块噷浜?Qwen銆丱penAI GPT-4銆丆laude銆?,
//                 },
//                 'text2voice': {
//                     title: '馃帳鏂囩敓璇煶 - 鍗虫椂澶勭悊',
//                     desc: '鏂囨湰杞闊筹紝涓鸿鑹茬敓鎴愪釜鎬у寲璇煶銆傛敮鎸佸绉嶅０鑹层€佽閫熴€佽瑷€閰嶇疆銆傛柟妗堬細ComfyUI (鏈湴)銆丄zure TTS銆侀樋閲屼簯璇煶銆丒levenLabs銆傚鐞嗘椂闂撮€氬父10-30绉掋€?,
//                 },
//                 'text2music': {
//                     title: '馃幍鏂囩敓闊充箰 - 寮傛澶勭悊',
//                     desc: '鏍规嵁鏂囨湰鎻忚堪鐢熸垚鑳屾櫙闊充箰銆傛敮鎸佹椂闀裤€佽妭濂忋€佹儏鎰熺瓑鍙傛暟鎺у埗銆傛柟妗堬細ComfyUI (Stable Audio)銆丷iffusion銆傚鐞嗘椂闂撮€氬父30-120绉掋€?,
//                 },
//                 'text2sound': {
//                     title: '馃攰鏂囩敓闊虫晥 - 寮傛澶勭悊',
//                     desc: '鏍规嵁鏂囨湰鎻忚堪鐢熸垚闊虫晥鍜岀幆澧冮煶銆傜敤浜庡満鏅殑娌夋蹈寮忛煶鏁堢敓鎴愩€傛柟妗堬細ComfyUI (AudioLDM)銆丄udioLDM2銆傚鐞嗘椂闂撮€氬父20-60绉掋€?,
//                 }
//             };
            
//             if (apiType && apiTypeInfo[apiType]) {
//                 const info = apiTypeInfo[apiType];
//                 titleSpan.textContent = info.title;
//                 descSpan.textContent = info.desc;
//                 infoDiv.style.display = 'block';
//             } else {
//                 infoDiv.style.display = 'none';
//             }
//         }

//         // 鏍规嵁API鍦烘櫙鍔犺浇ComfyUI宸ヤ綔娴?
//         async function loadWorkflows(apiType) {
//             try {
//                 const response = await fetch(`/api/workflows/category/${apiType}`);
//                 if (response.ok) {
//                     const workflows = await response.json();
//                     const workflowSelect = document.getElementById('workflowTemplate');
                    
//                     if (workflows.length === 0) {
//                         workflowSelect.innerHTML = `<option value="">鏆傛棤 ${apiType} 宸ヤ綔娴?/option>`;
//                         return;
//                     }
                    
//                     workflowSelect.innerHTML = [
//                         '<option value="">璇烽€夋嫨宸ヤ綔娴佹ā鏉?/option>',
//                         ...workflows.map(w => `<option value="${w.filename}" data-id="${w.id}" data-name="${w.name}" data-desc="${w.description || ''}">${w.name}</option>`)
//                     ].join('');
//                     console.log(`鉁?宸插姞杞?${workflows.length} 涓?${apiType} 宸ヤ綔娴乣);
//                 } else {
//                     console.warn(`鏃犳硶鍔犺浇 ${apiType} 宸ヤ綔娴乣);
//                     document.getElementById('workflowTemplate').innerHTML = `<option value="">鍔犺浇宸ヤ綔娴佸け璐?/option>`;
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇宸ヤ綔娴佸け璐?', error);
//                 document.getElementById('workflowTemplate').innerHTML = `<option value="">鍔犺浇宸ヤ綔娴佸け璐?/option>`;
//             }
//         }

//         // 浠?ComfyUI 鏈嶅姟鍣ㄥ姞杞藉伐浣滄祦 (鐢ㄤ簬 API 閰嶇疆椤甸潰)
//         async function loadRemoteWorkflowsToApiConfig() {
//             const workflowSelect = document.getElementById('workflowTemplate');
            
//             // 绂佺敤鎸夐挳骞舵樉绀哄姞杞戒俊鎭?
//             const btn = event.target;
//             btn.disabled = true;
//             const originalText = btn.textContent;
//             btn.textContent = '姝ｅ湪鍔犺浇...';
            
//             try {
//                 const response = await fetch('/api/comfyui/fetch-remote-workflows');
//                 const data = await response.json();
                
//                 if (data.success && data.workflows && data.workflows.length > 0) {
//                     // 鎴愬姛鍔犺浇宸ヤ綔娴佸垪琛?
//                     workflowSelect.innerHTML = '<option value="">璇烽€夋嫨宸ヤ綔娴佹ā鏉?/option>';
//                     data.workflows.forEach(workflow => {
//                         const option = document.createElement('option');
//                         option.value = workflow.id;
//                         option.textContent = `${workflow.name} ${workflow.type ? `(${workflow.type})` : ''}`;
//                         option.setAttribute('data-name', workflow.name);
//                         workflowSelect.appendChild(option);
//                     });
                    
//                     showAlert(`鉁?鎴愬姛鍔犺浇 ${data.workflows.length} 涓伐浣滄祦浠?ComfyUI 鏈嶅姟鍣╜, 'success');
//                     console.log(`鉁?鎴愬姛鍔犺浇 ${data.workflows.length} 涓伐浣滄祦`);
//                 } else if (data.serverOnline) {
//                     // 鏈嶅姟鍣ㄥ湪绾夸絾鏃犳硶鑷姩鑾峰彇宸ヤ綔娴?
//                     workflowSelect.innerHTML = '<option value="">鏈嶅姟鍣ㄥ湪绾匡紝浣嗘棤娉曡嚜鍔ㄨ幏鍙栧伐浣滄祦</option>';
//                     showAlert(data.message, 'warning');
//                 } else {
//                     // 鏃犳硶杩炴帴鍒版湇鍔″櫒
//                     workflowSelect.innerHTML = '<option value="">鏃犳硶杩炴帴 ComfyUI 鏈嶅姟鍣?/option>';
//                     showAlert(data.message, 'error');
//                 }
//             } catch (error) {
//                 workflowSelect.innerHTML = '<option value="">鍔犺浇澶辫触</option>';
//                 showAlert('浠?ComfyUI 鏈嶅姟鍣ㄥ姞杞藉伐浣滄祦澶辫触: ' + error.message, 'error');
//                 console.error('鍔犺浇杩滅▼宸ヤ綔娴佸垪琛ㄥけ璐?', error);
//             } finally {
//                 // 鎭㈠鎸夐挳缃€?
//                 btn.disabled = false;
//                 btn.textContent = originalText;
//             }
//         }

//         // 閫夋嫨宸ヤ綔娴佺被鍨?(鍐呯疆鎴栬嚜瀹氫箟)
//         function selectWorkflowType(type) {
//             const builtinBtn = document.getElementById('builtinWorkflowBtn');
//             const customBtn = document.getElementById('customWorkflowBtn');
//             const builtinSection = document.getElementById('builtinWorkflowSection');
//             const customSection = document.getElementById('customWorkflowSection');
            
//             if (type === 'builtin') {
//                 // 閫夋嫨鍐呯疆宸ヤ綔娴?
//                 builtinBtn.style.borderColor = '#667eea';
//                 builtinBtn.style.background = '#f0f5ff';
//                 customBtn.style.borderColor = '#e5e7eb';
//                 customBtn.style.background = 'white';
//                 builtinSection.style.display = 'block';
//                 customSection.style.display = 'none';
                
//                 // 娓呯┖鑷畾涔夊伐浣滄祦閫夋嫨
//                 document.getElementById('customWorkflowId').value = '';
                
//                 // 鑷姩鍔犺浇鍐呯疆宸ヤ綔娴?
//                 loadBuiltinWorkflows();
//             } else {
//                 // 閫夋嫨鑷畾涔夊伐浣滄祦
//                 builtinBtn.style.borderColor = '#e5e7eb';
//                 builtinBtn.style.background = 'white';
//                 customBtn.style.borderColor = '#667eea';
//                 customBtn.style.background = '#f0f5ff';
//                 builtinSection.style.display = 'none';
//                 customSection.style.display = 'block';
                
//                 // 娓呯┖鍐呯疆宸ヤ綔娴侀€夋嫨
//                 document.getElementById('workflowTemplate').value = '';
                
//                 // 鑷姩鍔犺浇鑷畾涔夊伐浣滄祦
//                 loadCustomWorkflows();
//             }
//         }

//         // 鍔犺浇鍐呯疆宸ヤ綔娴佸垪琛?
//         async function loadBuiltinWorkflows() {
//             try {
//                 const apiType = document.getElementById('apiType').value;
//                 const response = await fetch(`/api/workflows-builtin`);
//                 const data = await response.json();
                
//                 if (data.success && data.workflows) {
//                     const workflowTemplate = document.getElementById('workflowTemplate');
//                     workflowTemplate.innerHTML = '<option value="">璇烽€夋嫨宸ヤ綔娴?/option>';
                    
//                     // 鏍规嵁 API 绫诲瀷绛涢€夊伐浣滄祦
//                     const filteredWorkflows = apiType 
//                         ? data.workflows.filter(w => w.category === apiType)
//                         : data.workflows;
                    
//                     if (filteredWorkflows.length === 0) {
//                         workflowTemplate.innerHTML = `<option value=''>璇ョ被鍨嬫病鏈夊唴缃伐浣滄祦</option>`;
//                         return;
//                     }
                    
//                     filteredWorkflows.forEach(workflow => {
//                         const option = document.createElement('option');
//                         option.value = workflow.id;
//                         option.textContent = workflow.name;
//                         option.setAttribute('data-name', workflow.name);
//                         option.setAttribute('data-desc', workflow.description || '');
//                         workflowTemplate.appendChild(option);
//                     });
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇鍐呯疆宸ヤ綔娴佸け璐?', error);
//                 showAlert('鍔犺浇鍐呯疆宸ヤ綔娴佸け璐?, 'error');
//             }
//         }

//         // 鍔犺浇鑷畾涔夊伐浣滄祦鍒楄〃
//         async function loadCustomWorkflows() {
//             try {
//                 const response = await fetch(`/api/workflows-custom`);
//                 const data = await response.json();
                
//                 if (data.success && data.workflows) {
//                     const workflowSelect = document.getElementById('customWorkflowId');
//                     workflowSelect.innerHTML = '<option value="">涓€涓竴涓嚜瀹氫箟宸ヤ綔娴?..</option>';
                    
//                     if (data.workflows.length === 0) {
//                         workflowSelect.innerHTML = '<option value="">娌℃湁鑷畾涔夊伐浣滄祦</option>';
//                         return;
//                     }
                    
//                     data.workflows.forEach(workflow => {
//                         const option = document.createElement('option');
//                         option.value = workflow.id;
//                         option.textContent = `${workflow.name} (${workflow.category})`;
//                         option.setAttribute('data-name', workflow.name);
//                         option.setAttribute('data-desc', workflow.description || '');
//                         workflowSelect.appendChild(option);
//                     });
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇鑷畾涔夊伐浣滄祦澶辫触:', error);
//                 showAlert('鍔犺浇鑷畾涔夊伐浣滄祦澶辫触', 'error');
//             }
//         }

//         // 鏇存柊宸ヤ綔娴佷俊鎭?
//         function updateWorkflowInfo() {
//             const workflowTemplate = document.getElementById('workflowTemplate');
//             const selectedOption = workflowTemplate.options[workflowTemplate.selectedIndex];
//             const workflowInfo = document.getElementById('workflowInfo');
//             const workflowTitle = document.getElementById('workflowTitle');
//             const workflowDesc = document.getElementById('workflowDesc');
            
//             if (selectedOption.value) {
//                 workflowTitle.textContent = selectedOption.text;
//                 workflowDesc.textContent = selectedOption.getAttribute('data-desc') || '';
//                 workflowInfo.style.display = 'block';
//             } else {
//                 workflowInfo.style.display = 'none';
//             }
//         }

//         // 鏇存柊鑷畾涔夊伐浣滄祦淇℃伅
//         function updateCustomWorkflowInfo() {
//             const customWorkflowSelect = document.getElementById('customWorkflowId');
//             const selectedOption = customWorkflowSelect.options[customWorkflowSelect.selectedIndex];
//             const customWorkflowInfo = document.getElementById('customWorkflowInfo');
//             const customWorkflowTitle = document.getElementById('customWorkflowTitle');
//             const customWorkflowDesc = document.getElementById('customWorkflowDesc');
            
//             if (selectedOption.value) {
//                 customWorkflowTitle.textContent = selectedOption.text;
//                 customWorkflowDesc.textContent = selectedOption.getAttribute('data-desc') || '';
//                 customWorkflowInfo.style.display = 'block';
//             } else {
//                 customWorkflowInfo.style.display = 'none';
//             }
//         }

//         // 鎵撳紑宸ヤ綔娴佷笂浼犳ā鎬佹
//         function openWorkflowUploadModal() {
//             // 璺宠浆鍒板伐浣滄祦绠＄悊椤甸潰
//             window.open('/workflow-manager.html', '_blank');
//         }

//         // 鏇存柊妯″瀷鍚嶇О閫夐」
//         function updateModelNames() {
//             const apiType = document.getElementById('apiType').value;
//             const modelType = document.getElementById('modelType').value;
//             const modelNameSelect = document.getElementById('modelName');
//             const customModelInput = document.getElementById('customModelName');

//             if (!modelType) {
//                 modelNameSelect.innerHTML = '<option value="">璇峰厛閫夋嫨API绫诲瀷</option>';
//                 const syncBtn = modelNameSelect.parentNode.querySelector('.sync-models-btn');
//                 if (syncBtn) syncBtn.remove();
//                 return;
//             }

//             // 閲嶈锛氬綋閫夋嫨妯″瀷绫诲瀷鏃讹紝瑙﹀彂閰嶇疆鍖哄煙鍒囨崲
//             toggleConfigSections();

//             // 濡傛灉閫夋嫨鐨勬槸 ComfyUI锛屽姞杞藉搴斿満鏅殑宸ヤ綔娴?
//             if (modelType === 'ComfyUI') {
//                 loadWorkflows(apiType);
//                 // 鏇存柊ComfyUI鍙傛暟鏄剧ず
//                 updateComfyUIParamsSections();
//             }

//             // 鑾峰彇棰勫畾涔夌殑妯″瀷鍒楄〃
//             const models = (modelNames[modelType] && modelNames[modelType][apiType]) || [];
            
//             modelNameSelect.innerHTML = [
//                 '<option value="">璇烽€夋嫨妯″瀷鎴栨墜鍔ㄨ緭鍏?/option>',
//                 ...models.map(model => `<option value="${model}">${model}</option>`)
//             ].join('');
            
//             // 濡傛灉鏄敮鎸佸姩鎬佽幏鍙栨ā鍨嬪垪琛ㄧ殑鍘傚晢锛屾坊鍔犲悓姝ユ寜閽?
//             const existingSyncBtn = modelNameSelect.parentNode.querySelector('.sync-models-btn');
//             if (existingSyncBtn) existingSyncBtn.remove();
            
//             if (modelType === '闃块噷浜? || modelType === 'OpenAI' || modelType === 'Anthropic') {
//                 const syncBtn = document.createElement('button');
//                 syncBtn.type = 'button';
//                 syncBtn.className = 'btn btn-default btn-small sync-models-btn';
//                 syncBtn.textContent = '馃攧 鍚屾鏈€鏂版ā鍨?;
//                 syncBtn.style.cssText = 'margin-top: 10px; width: 100%;';
//                 syncBtn.onclick = () => syncModelNames(modelType);
//                 modelNameSelect.parentNode.appendChild(syncBtn);
//             }
            
//             // 娓呯┖鑷畾涔夋ā鍨嬪悕绉拌緭鍏ユ
//             customModelInput.value = '';
//         }

//         // 妯″瀷涓嬫媺妗嗗彉鍖栨椂锛屾竻绌烘墜濉緭鍏?
//         function onModelSelectChange() {
//             const modelNameSelect = document.getElementById('modelName');
//             const customModelInput = document.getElementById('customModelName');
            
//             if (modelNameSelect.value) {
//                 customModelInput.value = '';  // 閫夋嫨浜嗕笅鎷夋锛屾竻绌烘墜濉?
//             }
//         }

//         // 鎵嬪～杈撳叆鍙樺寲鏃讹紝娓呯┖涓嬫媺妗嗛€夋嫨
//         function onCustomModelInput() {
//             const modelNameSelect = document.getElementById('modelName');
//             const customModelInput = document.getElementById('customModelName');
            
//             if (customModelInput.value.trim()) {
//                 modelNameSelect.value = '';  // 杈撳叆浜嗘墜濉唴瀹癸紝娓呯┖涓嬫媺妗?
//             }
//         }

//         // 鏇存柊绔偣URL
//         function updateEndpoint() {
//             const modelName = document.getElementById('modelName').value;
//             const endpointInput = document.getElementById('endpoint');
//             const customModelInput = document.getElementById('customModelName');
            
//             // 濡傛灉閫夋嫨浜嗛瀹氫箟妯″瀷锛岃嚜鍔ㄥ～鍏呯鐐?
//             if (modelName && endpointMap[modelName]) {
//                 endpointInput.value = endpointMap[modelName];
//                 customModelInput.value = modelName; // 鍚屾鍒拌嚜瀹氫箟杈撳叆妗?
//             }
//         }

//         // 浣跨敤榛樿绔偣 - 鏍规嵁閫変腑鐨勬ā鍨嬪悕绉板～鍏呯鐐?
//         function useDefaultEndpoint() {
//             const modelName = document.getElementById('modelName').value;
//             const customModelName = document.getElementById('customModelName').value;
//             const endpointInput = document.getElementById('endpoint');
            
//             // 浼樺厛浣跨敤閫夋嫨鐨勬ā鍨嬪悕绉帮紝鐒跺悗鏄嚜瀹氫箟杈撳叆鐨勬ā鍨嬪悕绉?
//             const selectedModel = modelName || customModelName;
            
//             if (!selectedModel) {
//                 showAlert('璇峰厛閫夋嫨妯″瀷鎴栬緭鍏ユā鍨嬪悕绉?, 'warning');
//                 return;
//             }
            
//             if (endpointMap[selectedModel]) {
//                 endpointInput.value = endpointMap[selectedModel];
//                 showAlert('榛樿绔偣宸插～鍏?, 'success');
//             } else {
//                 showAlert('姝ゆā鍨嬫病鏈夐粯璁ょ鐐归厤缃?, 'warning');
//             }
//         }

//         // 打开创建模态框
//         function openCreateModal() {
//             document.getElementById('configId').value = '';
//             document.getElementById('configForm').reset();
//             // 创建新配置模式，启用apiType下拉框
//             document.getElementById('apiType').disabled = false;
//             document.getElementById('modalTitle').textContent = '添加新API配置';
//             // 重置配置区域显示状态
//             document.getElementById('cloudConfigSection').style.display = 'block';
//             document.getElementById('comfyuiConfigSection').style.display = 'none';
//             document.getElementById('savedWorkflowConfigSection').style.display = 'none';
//             document.getElementById('modelNameGroup').style.display = 'block';
//             document.getElementById('configModal').classList.add('active');
//         }

//         // 关闭API配置模态框
//         function closeModal() {
//             document.getElementById('configModal').classList.remove('active');
//             // 关闭配置区域显示状态
//             document.getElementById('cloudConfigSection').style.display = 'none';
//             document.getElementById('comfyuiConfigSection').style.display = 'none';
//             document.getElementById('savedWorkflowConfigSection').style.display = 'none';
//             document.getElementById('modelNameGroup').style.display = 'none';
//             // 关闭下拉框，启用apiType下拉框
//             document.getElementById('apiType').disabled = false;
//             document.getElementById('configForm').reset();
//         }

//         // 保存配置
//         function saveConfig(event) {
//             event.preventDefault();

//             const configId = document.getElementById('configId').value;
//             const modelType = document.getElementById('modelType').value;
            
//             let selectedModel;
//             let workflowSource = 'builtin'; // 鏍囪鏄娇鐢ㄥ唴缃繕鏄嚜瀹氫箟宸ヤ綔娴?
            
//             // 濡傛灉鏄疌omfyUI锛岄渶瑕佹鏌ユ槸鍐呯疆杩樻槸鑷畾涔夊伐浣滄祦
//             if (modelType === 'ComfyUI') {
//                 const workflowTemplate = document.getElementById('workflowTemplate').value;
//                 const customWorkflowId = document.getElementById('customWorkflowId').value;
                
//                 if (workflowTemplate) {
//                     // 浣跨敤鍐呯疆宸ヤ綔娴?
//                     workflowSource = 'builtin';
//                     const workflowSelect = document.getElementById('workflowTemplate');
//                     const selectedOption = workflowSelect.options[workflowSelect.selectedIndex];
//                     selectedModel = selectedOption.getAttribute('data-name') || workflowTemplate;
//                 } else if (customWorkflowId) {
//                     // 浣跨敤鑷畾涔夊伐浣滄祦
//                     workflowSource = 'custom';
//                     const customWorkflowSelect = document.getElementById('customWorkflowId');
//                     const selectedOption = customWorkflowSelect.options[customWorkflowSelect.selectedIndex];
//                     selectedModel = selectedOption.getAttribute('data-name') || customWorkflowId;
//                 }
//             } else {
//                 const modelName = document.getElementById('modelName').value;
//                 const customModelName = document.getElementById('customModelName').value;
//                 selectedModel = modelName || customModelName;
//             }

//             const formData = {
//                 name: document.getElementById('configName').value,
//                 apiType: document.getElementById('apiType').value, // API浣跨敤鍦烘櫙
//                 modelType: modelType, // API绫诲瀷锛堝巶鍟嗭級
//                 modelName: selectedModel, // 妯″瀷鍚嶇О锛圕omfyUI涓哄伐浣滄祦鍚嶇О锛?
//                 endpoint: document.getElementById('endpoint').value,
//                 apiKey: document.getElementById('apiKey').value,
//                 secretKey: document.getElementById('secretKey').value,
//                 enabled: document.getElementById('enabled').checked
//             };

//             // 妫€鏌ュ繀瑕佸瓧娈?
//             if (!formData.name) {
//                 showAlert('璇疯緭鍏ラ厤缃悕绉?, 'error');
//                 return;
//             }
//             if (!formData.apiType) {
//                 showAlert('璇烽€夋嫨API浣跨敤鍦烘櫙', 'error');
//                 return;
//             }
//             if (!formData.modelType) {
//                 showAlert('璇烽€夋嫨API绫诲瀷', 'error');
//                 return;
//             }
            
//             // 瀵笴omfyUI鍜岄潪 ComfyUI鐨勯獙璇佷笉鍚?
//             if (formData.modelType === 'ComfyUI') {
//                 const workflowTemplate = document.getElementById('workflowTemplate').value;
//                 const customWorkflowId = document.getElementById('customWorkflowId').value;
                            
//                 if (!workflowTemplate && !customWorkflowId) {
//                     showAlert('璇烽€夋嫨鎴栦笂浼犲伐浣滄祦锛堥€夋嫨涓€涓唴缃垨鑷畾涔夊伐浣滄祦锛?, 'error');
//                     return;
//                 }
//             } else {
//                 if (!formData.modelName) {
//                     showAlert('璇烽€夋嫨妯″瀷鎴栬緭鍏ユā鍨嬪悕绉?, 'error');
//                     return;
//                 }
//             }
            
//             // ComfyUI涓嶉渶瑕侀獙璇乪ndpoint鍜孉PI Key
//             if (formData.modelType !== 'ComfyUI') {
//                 if (!formData.endpoint) {
//                     showAlert('璇疯緭鍏PI绔偣', 'error');
//                     return;
//                 }
                
//                 if (!formData.apiKey) {
//                     showAlert('璇疯緭鍏PI Key', 'error');
//                     return;
//                 }
//             }

//             // 鏍规嵁妯″瀷绫诲瀷澶勭悊棰濆閰嶇疆
//             if (formData.modelType === 'ComfyUI') {
//                 // ComfyUI涓撶敤閰嶇疆
//                 const apiType = document.getElementById('apiType').value;
//                 const workflowSource = document.getElementById('workflowTemplate').value ? 'builtin' : 'custom';
                
//                 formData.extraConfig = {
//                     workflow_source: workflowSource, // 鏍囪鏄唴缃繕鏄嚜瀹氫箟
//                     workflow_template: document.getElementById('workflowTemplate').value || document.getElementById('customWorkflowId').value,
//                 };
                            
//                 // 鏍规嵁API鍦烘櫙娣诲姞瀵瑰簲鐨勫弬鏁?
//                 switch (apiType) {
//                     case 'text2image':
//                     case 'text2video':
//                     case 'image2image':
//                     case 'image2video':
//                         // 闇€瑕佹彁绀鸿瘝鍙傛暟
//                         formData.extraConfig.positive_prompt_node_id = document.getElementById('positivePromptNodeId').value;
//                         formData.extraConfig.negative_prompt_node_id = document.getElementById('negativePromptNodeId').value;
//                         // 闇€瑕侀噰鏍峰櫒鍙傛暟
//                         formData.extraConfig.checkpoint_loader_node_id = document.getElementById('checkpointLoaderNodeId').value;
//                         formData.extraConfig.default_checkpoint = document.getElementById('defaultCheckpoint').value;
//                         formData.extraConfig.default_steps = parseInt(document.getElementById('defaultSteps').value) || 20;
//                         formData.extraConfig.default_cfg = parseFloat(document.getElementById('defaultCfg').value) || 7.0;
//                         formData.extraConfig.default_sampler = document.getElementById('defaultSampler').value;
                                    
//                         // 鍙湁鍥剧敓鍥俱€佸浘鐢熻棰戦渶瑕佸浘鍍忓弬鏁?
//                         if (apiType === 'image2image' || apiType === 'image2video') {
//                             formData.extraConfig.image_input_node_id = document.getElementById('imageInputNodeId').value;
//                             formData.extraConfig.strength_node_id = document.getElementById('strengthNodeId').value;
//                         }
//                         break;
//                     case 'text2voice':
//                         // 鏂囩敓璇煶鍙傛暟
//                         formData.extraConfig.text_input_node_id = document.getElementById('textInputNodeId').value;
//                         formData.extraConfig.voice_preset_node_id = document.getElementById('voicePresetNodeId').value;
//                         formData.extraConfig.default_voice_preset = document.getElementById('defaultVoicePreset').value;
//                         formData.extraConfig.default_voice_speed = parseFloat(document.getElementById('defaultVoiceSpeed').value) || 1.0;
//                         break;
//                     case 'text2music':
//                     case 'text2sound':
//                         // 鏂囩敓闊充箰銆佹枃鐢熼煶鏁堝弬鏁?
//                         formData.extraConfig.audio_prompt_node_id = document.getElementById('audioPromptNodeId').value;
//                         formData.extraConfig.duration_node_id = document.getElementById('durationNodeId').value;
//                         formData.extraConfig.default_duration = parseInt(document.getElementById('defaultDuration').value) || 30;
//                         formData.extraConfig.default_temperature = parseFloat(document.getElementById('defaultTemperature').value) || 0.7;
//                         break;
//                 }
//             } else {
//                 // 浜戠 API閰嶇疆
//                 const extraConfigText = document.getElementById('extraConfig').value.trim();
//                 if (extraConfigText) {
//                     try {
//                         formData.extraConfig = JSON.parse(extraConfigText);
//                         // 灏嗘ā鍨嬪悕绉版坊鍔犲埌棰濆閰嶇疆涓?
//                         formData.extraConfig.model = formData.modelName;
//                     } catch (e) {
//                         showAlert('棰濆閰嶇疆JSON鏍煎紡閿欒: ' + e.message, 'error');
//                         return;
//                     }
//                 } else {
//                     // 濡傛灉娌℃湁棰濆閰嶇疆锛屽垱寤轰竴涓寘鍚ā鍨嬪悕绉扮殑閰嶇疆
//                     formData.extraConfig = { model: formData.modelName };
//                 }
//             }

//             // 鍏堥獙璇丄PI锛岄獙璇佹垚鍔熷悗鎵嶄繚瀛?
//             validateApiConfig(formData).then(isValid => {
//                 if (!isValid) {
//                     return;
//                 }

//                 // API楠岃瘉鎴愬姛锛屾墽琛屼繚瀛?
//                 const url = configId ? `/api/configs/${configId}` : '/api/configs';
//                 const method = configId ? 'PUT' : 'POST';

//                 fetch(url, {
//                     method: method,
//                     headers: { 'Content-Type': 'application/json' },
//                     body: JSON.stringify(formData)
//                 })
//                 .then(response => response.json())
//                 .then(result => {
//                     showAlert(configId ? 'API閰嶇疆鏇存柊鎴愬姛' : 'API閰嶇疆鍒涘缓鎴愬姛', 'success');
//                     closeModal();
//                     loadApiConfigs();
//                 })
//                 .catch(error => {
//                     console.error('淇濆瓨API閰嶇疆澶辫触:', error);
//                     showAlert('淇濆瓨API閰嶇疆澶辫触', 'error');
//                 });
//             });
//         }

//         // 缂栬緫閰嶇疆
//         async function editConfig(configId) {
//             const config = currentConfigs.find(c => c.id === configId);
//             if (!config) return;

//             document.getElementById('configId').value = config.id;
//             document.getElementById('configName').value = config.name;
//             document.getElementById('apiType').value = config.apiType;
//             // 缂栬緫妯″紡涓嬶紝绂佺敤apiType涓嬫媺鎵€锛屼笉鍏佽淇敼鍦烘櫙绫诲瀷
//             document.getElementById('apiType').disabled = true;
            
//             // 瑙﹀彂API绫诲瀷鏇存柊浠ュ～鍏呭巶鍟嗛€夐」
//             updateModelTypes();
//             document.getElementById('modelType').value = config.modelType;
            
//             // 瑙﹀彂鍘傚晢鏇存柊浠ュ～鍏呮ā鍨嬮€夐」
//             updateModelNames();
            
//             // 璁剧疆妯″瀷鍚嶇О
//             if (config.extraConfig && config.extraConfig.model) {
//                 // 妫€鏌ユ槸鍚︽槸棰勫畾涔夋ā鍨?
//                 const modelNameSelect = document.getElementById('modelName');
//                 const options = Array.from(modelNameSelect.options);
//                 const modelOption = options.find(option => option.value === config.extraConfig.model);
                
//                 if (modelOption) {
//                     document.getElementById('modelName').value = config.extraConfig.model;
//                     document.getElementById('customModelName').value = '';
//                 } else {
//                     document.getElementById('modelName').value = '';
//                     document.getElementById('customModelName').value = config.extraConfig.model;
//                 }
//             }
            
//             document.getElementById('endpoint').value = config.endpoint;
//             document.getElementById('apiKey').value = config.apiKey;
//             document.getElementById('secretKey').value = config.secretKey || '';
//             document.getElementById('enabled').checked = config.enabled;

//             // 鏍规嵁妯″瀷绫诲瀷璁剧疆棰濆閰嶇疆
//             if (config.modelType === 'ComfyUI' && config.extraConfig) {
//                 const workflowSource = config.extraConfig.workflow_source || 'builtin';
//                 const workflowId = config.extraConfig.workflow_template || '';
                
//                 // 鍏堥渶瑕侀€夋嫨宸ヤ綔娴佺被鍨?
//                 if (workflowSource === 'builtin') {
//                     selectWorkflowType('builtin');
//                     // 绛夊緟涓€涓嬪唴缃伐浣滄祦鍔犺浇瀹屾垚
//                     setTimeout(() => {
//                         document.getElementById('workflowTemplate').value = workflowId;
//                         updateWorkflowInfo();
//                     }, 200);
//                 } else {
//                     selectWorkflowType('custom');
//                     // 绛夊緟涓€涓嬭嚜瀹氫箟宸ヤ綔娴佸姞杞藉畬鎴?
//                     setTimeout(() => {
//                         document.getElementById('customWorkflowId').value = workflowId;
//                         updateCustomWorkflowInfo();
//                     }, 200);
//                 }
                
//                 // 鏍规嵁API鍦烘櫙鎭㈠鍙傛暟
//                 switch (config.apiType) {
//                     case 'text2image':
//                     case 'text2video':
//                     case 'image2image':
//                     case 'image2video':
//                         // 鎭㈠鎻愮ず璇嶅弬鏁?
//                         document.getElementById('positivePromptNodeId').value = config.extraConfig.positive_prompt_node_id || '';
//                         document.getElementById('negativePromptNodeId').value = config.extraConfig.negative_prompt_node_id || '';
//                         // 鎭㈠閲囨牱鍣ㄥ弬鏁?
//                         document.getElementById('checkpointLoaderNodeId').value = config.extraConfig.checkpoint_loader_node_id || '';
//                         document.getElementById('defaultCheckpoint').value = config.extraConfig.default_checkpoint || '';
//                         document.getElementById('defaultSteps').value = config.extraConfig.default_steps || 20;
//                         document.getElementById('defaultCfg').value = config.extraConfig.default_cfg || 7.0;
//                         document.getElementById('defaultSampler').value = config.extraConfig.default_sampler || 'euler';
                        
//                         // 闇€瑕佸浘鍍忓弬鏁?
//                         if (config.apiType === 'image2image' || config.apiType === 'image2video') {
//                             document.getElementById('imageInputNodeId').value = config.extraConfig.image_input_node_id || '';
//                             document.getElementById('strengthNodeId').value = config.extraConfig.strength_node_id || '';
//                         }
//                         break;
//                     case 'text2voice':
//                         // 鎭㈠鏂囩敓璇煶鍙傛暟
//                         document.getElementById('textInputNodeId').value = config.extraConfig.text_input_node_id || '';
//                         document.getElementById('voicePresetNodeId').value = config.extraConfig.voice_preset_node_id || '';
//                         document.getElementById('defaultVoicePreset').value = config.extraConfig.default_voice_preset || 'nova';
//                         document.getElementById('defaultVoiceSpeed').value = config.extraConfig.default_voice_speed || 1.0;
//                         break;
//                     case 'text2music':
//                     case 'text2sound':
//                         // 鎭㈠鏂囩敓闊充箰銆佹枃鐢熼煶鏁堝弬鏁?
//                         document.getElementById('audioPromptNodeId').value = config.extraConfig.audio_prompt_node_id || '';
//                         document.getElementById('durationNodeId').value = config.extraConfig.duration_node_id || '';
//                         document.getElementById('defaultDuration').value = config.extraConfig.default_duration || 30;
//                         document.getElementById('defaultTemperature').value = config.extraConfig.default_temperature || 0.7;
//                         break;
//                 }
//             } else {
//                 document.getElementById('extraConfig').value = JSON.stringify(config.extraConfig || {}, null, 2);
//             }

//             // 鍒囨崲鏄剧ず鍖哄煙
//             toggleConfigSections();

//             document.getElementById('modalTitle').textContent = '缂栬緫API閰嶇疆';
//             document.getElementById('configModal').classList.add('active');
//         }

//         // 鍚屾妯″瀷鍚嶇О
//         async function syncModelNames(modelType) {
//             const modelNameSelect = document.getElementById('modelName');
//             const syncBtn = modelNameSelect.parentNode.querySelector('.sync-models-btn');
            
//             if (!syncBtn) return;
            
//             // 淇濆瓨鍘熷鏂囨湰
//             const originalText = syncBtn.textContent;
//             syncBtn.textContent = '馃攧 鍚屾涓?..';
//             syncBtn.disabled = true;
            
//             try {
//                 // 璋冪敤鍚庣API鑾峰彇妯″瀷鍒楄〃
//                 const response = await fetch(`/api/models/${encodeURIComponent(modelType)}`);
//                 const result = await response.json();
                
//                 if (result.success && result.models.length > 0) {
//                     const models = result.models;
//                     // 鏇存柊妯″瀷涓嬫媺鍒楄〃
//                     const apiType = document.getElementById('apiType').value;
//                     const currentModels = (modelNames[modelType] && modelNames[modelType][apiType]) || [];
//                     const allModels = [...new Set([...currentModels, ...models])]; // 鍚堝苟骞跺幓閲?
                    
//                     modelNameSelect.innerHTML = [
//                         '<option value="">璇烽€夋嫨妯″瀷鎴栨墜鍔ㄨ緭鍏?/option>',
//                         ...allModels.map(model => `<option value="${model}">${model}</option>`)
//                     ].join('');
                    
//                     showAlert(`鉁?鎴愬姛鍚屾 ${models.length} 涓柊妯″瀷`, 'success');
//                 } else {
//                     showAlert('鈿狅笍 鏈幏鍙栧埌鏂版ā鍨?, 'warning');
//                 }
//             } catch (error) {
//                 console.error('鍚屾妯″瀷澶辫触:', error);
//                 showAlert(`鉂?鍚屾妯″瀷澶辫触: ${error.message}`, 'error');
//             } finally {
//                 syncBtn.textContent = originalText;
//                 syncBtn.disabled = false;
//             }
//         }

//         // 楠岃瘉API閰嶇疆
//         async function validateApiConfig(formData) {
//             // 妫€鏌ュ繀瑕佸瓧娈?
//             if (!formData.name) {
//                 showAlert('璇疯緭鍏ラ厤缃悕绉?, 'error');
//                 return false;
//             }
//             if (!formData.apiType) {
//                 showAlert('璇烽€夋嫨API浣跨敤鍦烘櫙', 'error');
//                 return false;
//             }
//             if (!formData.modelType) {
//                 showAlert('璇烽€夋嫨API绫诲瀷', 'error');
//                 return false;
//             }
            
//             // ComfyUI闇€瑕佸伐浣滄祦锛屽叾浠朅PI闇€瑕佹ā鍨嬪悕绉?
//             if (formData.modelType === 'ComfyUI') {
//                 const workflowTemplate = document.getElementById('workflowTemplate').value;
//                 if (!workflowTemplate) {
//                     showAlert('璇烽€夋嫨宸ヤ綔娴佹ā鏉?, 'error');
//                     return false;
//                 }
//             } else {
//                 if (!formData.modelName) {
//                     showAlert('璇烽€夋嫨妯″瀷鎴栬緭鍏ユā鍨嬪悕绉?, 'error');
//                     return false;
//                 }
//             }
            
//             if (!formData.endpoint) {
//                 showAlert('璇疯緭鍏PI绔偣', 'error');
//                 return false;
//             }
            
//             // ComfyUI涓嶉渶瑕丄PI Key
//             if (formData.modelType !== 'ComfyUI' && !formData.apiKey) {
//                 showAlert('璇疯緭鍏PI Key', 'error');
//                 return false;
//             }

//             // 鏄剧ず楠岃瘉涓殑鎻愮ず
//             const validateBtn = document.getElementById('validateBtn');
//             const originalText = validateBtn.textContent;
//             validateBtn.disabled = true;
//             validateBtn.textContent = '馃攧 楠岃瘉涓?..';

//             try {
//                 // 璋冪敤鍚庣楠岃瘉API
//                 const controller = new AbortController();
//                 const timeoutId = setTimeout(() => controller.abort(), 45000); // 45绉掕秴鏃讹紝鍓槓 DeepSeek 鍝嶅簲杈冩參
                                
//                 const response = await fetch('/api/validate-config', {
//                     method: 'POST',
//                     headers: { 'Content-Type': 'application/json' },
//                     body: JSON.stringify({
//                         endpoint: formData.endpoint,
//                         apiKey: formData.apiKey,
//                         modelType: formData.modelType, // 浣跨敤鍘傚晢绫诲瀷杩涜楠岃瘉
//                         modelName: formData.modelName, // 浼犻€掓ā鍨嬪悕绉?
//                         secretKey: formData.secretKey || null,
//                         apiType: formData.apiType, // 浼犻€掑満鏅被鍨嬶紙鎵€鏈堿PI閮戒紶閫掞紝涓嶄粎ComfyUI锛?
//                         // 濡傛灉鏄疌omfyUI锛屾坊鍔犲伐浣滄祦淇℃伅
//                         workflowTemplate: formData.modelType === 'ComfyUI' ? document.getElementById('workflowTemplate').value : undefined
//                     }),
//                     signal: controller.signal
//                 });
                                
//                 clearTimeout(timeoutId);

//                 const result = await response.json();

//                 if (result.success) {
//                     // 鏄剧ず璇︾粏鐨勯獙璇佹垚鍔熶俊鎭?
//                     let successMessage = `鉁?API楠岃瘉鎴愬姛锛乗n${result.message || '閰嶇疆鏈夋晥'}`;
                    
//                     // 濡傛灉鏈夌敓鎴愬唴瀹癸紝娣诲姞鍐呭棰勮
//                     if (result.data) {
//                         // 浣跨敤鎻愬彇鍑芥暟鑾峰彇瀵瑰簲鍐呭
//                         const extracted = extractContentFromAPIResponse(result.data, formData.modelType, formData.modelName);
                        
//                         successMessage += '\n\n馃搳 鐢熸垚鍐呭棰勮:';
                        
//                         if (extracted.audioUrl) {
//                             successMessage += `\n馃幍 闊抽: ${extracted.audioUrl}`;
//                         }
//                         if (extracted.text) {
//                             const textPreview = extracted.text.substring(0, 100);
//                             successMessage += `\n馃摑 鍐呭: ${textPreview}${extracted.text.length > 100 ? '...' : ''}`;
//                         }
//                         if (extracted.taskId) {
//                             successMessage += `\n馃搵 浠诲姟ID: ${extracted.taskId}`;
//                         }
//                     }
                    
//                     showAlert(successMessage, 'success');
                    
//                     // 濡傛灉鏈夎缁嗗唴瀹癸紝鏄剧ず璇︾粏淇℃伅妯℃€佹
//                     if (result.data) {
//                         console.log('馃搳 鍑嗗鏄剧ず楠岃瘉缁撴灉妯℃€佹锛屾暟鎹?', result.data);
//                         showValidationResultModal(result.data, formData.modelName, formData.modelType);
//                     } else {
//                         console.warn('鈿狅笍 result.data 涓虹┖锛屾棤娉曟樉绀鸿缁嗕俊鎭?);
//                     }
                    
//                     validateBtn.textContent = '鉁?楠岃瘉鎴愬姛';
//                     validateBtn.disabled = true;
//                     setTimeout(() => {
//                         validateBtn.textContent = originalText;
//                         validateBtn.disabled = false;
//                     }, 3000);
//                     return true;
//                 } else {
//                     showAlert(`鉂?API楠岃瘉澶辫触\n${result.message || '璇锋鏌PI Key鍜岀鐐规槸鍚︽纭?}`, 'error');
//                     validateBtn.textContent = originalText;
//                     validateBtn.disabled = false;
//                     return false;
//                 }
//             } catch (error) {
//                 console.error('API楠岃瘉鍑洪敊:', error);
//                 let errorMsg = '鉂?API楠岃瘉鍑洪敊';
                
//                 if (error.name === 'AbortError') {
//                     errorMsg = '鉂?楠岃瘉瓒呮椂锛堣秴杩?5绉掞級銆傚浜?DeepSeek 绛夊搷搴旇緝鎱㈢殑 API锛岃绋嶅悗閲嶈瘯';
//                 } else if (error.message.includes('Failed to fetch')) {
//                     errorMsg = '鉂?缃戠粶閿欒锛屾棤娉曡繛鎺ュ埌 API 鏈嶅姟鍣紝璇锋鏌ョ綉缁滆繛鎺?;
//                 } else {
//                     errorMsg = '鉂?' + error.message;
//                 }
                
//                 showAlert(errorMsg, 'error');
//                 validateBtn.textContent = originalText;
//                 validateBtn.disabled = false;
//                 return false;
//             }
//         }

//         // 鏍规嵁澶фā鍨嬪拰濯掍綋绫诲瀷鎻愬彇瀵瑰簲URL鎴栨枃鏈?
//         function extractContentFromAPIResponse(apiResponse, modelType, modelName) {
//             const extracted = {
//                 audioUrl: null,
//                 text: null,
//                 imageUrl: null,
//                 taskId: null,
//                 rawData: apiResponse
//             };
            
//             // Qwen TTS - 浠?output.audio.url 鎴?output.audio_url 鎴?output.audio 鎻愬彇闊抽
//             if (modelType === '闃块噷浜? && modelName && modelName.includes('tts')) {
//                 // 灏濊瘯澶氱鍙兘鐨勮矾寰?
//                 if (apiResponse?.output?.audio?.url) {
//                     extracted.audioUrl = apiResponse.output.audio.url;
//                 } else if (apiResponse?.output?.audio_url) {
//                     extracted.audioUrl = apiResponse.output.audio_url;
//                 } else if (apiResponse?.output?.audio) {
//                     extracted.audioUrl = apiResponse.output.audio;
//                 }
//                 // 瀵逛簬 TTS锛屼篃鎻愬彇娴嬭瘯鏂囨湰
//                 extracted.text = '浣犲ソ锛岃繖鏄竴鏉℃祴璇曟枃鏈€?;
//                 return extracted;
//             }
            
//             // 鏂囩敓鍥?API - 浠?output.results[0].url 鎻愬彇鍥剧墖URL锛堝紓姝ヤ换鍔″畬鎴愬悗锛?
//             if ((modelType === '闃块噷浜? || modelType === '闃块噷') && modelName && modelName.includes('2i')) {
//                 // 杞瀹屾垚鍚庣殑缁撴灉
//                 if (apiResponse?.output?.results?.[0]?.url) {
//                     extracted.imageUrl = apiResponse.output.results[0].url;
//                     extracted.text = `鐢熸垚鐨勫浘鐗囧凡灏辩华锛堝浘鐗囬摼鎺ユ湁鏁堟湡24灏忔椂锛塦;
//                     return extracted;
//                 }
//                 // 濡傛灉杩樻槸浠诲姟闃舵锛屽垯鏄剧ず浠诲姟ID
//                 if (apiResponse?.output?.task_id) {
//                     extracted.taskId = apiResponse.output.task_id;
//                     extracted.text = `浠诲姟ID: ${apiResponse.output.task_id}\n妯″瀷: ${modelName}\n鐘舵€? 浠诲姟澶勭悊涓?..`;
//                 }
//                 return extracted;
//             }
            
//             // Qwen 鏂囨湰鐢熸垚 - 浠?output.text 鎴?choices[0].message.content 鎻愬彇鏂囨湰
//             if (modelType === '闃块噷浜? || modelType === '闃块噷') {
//                 // DashScope 鍘熺敓鎺ュ彛杩斿洖鏍煎紡
//                 if (apiResponse?.output?.text) {
//                     extracted.text = apiResponse.output.text;
//                     return extracted;
//                 }
//                 // OpenAI 鍏煎鎺ュ彛杩斿洖鏍煎紡
//                 if (apiResponse?.choices?.[0]?.message?.content) {
//                     extracted.text = apiResponse.choices[0].message.content;
//                     return extracted;
//                 }
//             }
            
//             // OpenAI API - 浠?choices[0].message.content 鎻愬彇鏂囨湰
//             if (modelType === 'OpenAI') {
//                 if (apiResponse?.choices?.[0]?.message?.content) {
//                     extracted.text = apiResponse.choices[0].message.content;
//                     return extracted;
//                 }
//             }
            
//             // Claude API - 浠?content[0].text 鎻愬彇鏂囨湰
//             if (modelType === 'Anthropic') {
//                 if (apiResponse?.content?.[0]?.text) {
//                     extracted.text = apiResponse.content[0].text;
//                     return extracted;
//                 }
//             }
            
//             // DeepSeek API - 浠?choices[0].message.content 鎻愬彇鏂囨湰
//             if (modelType === 'DeepSeek') {
//                 if (apiResponse?.choices?.[0]?.message?.content) {
//                     extracted.text = apiResponse.choices[0].message.content;
//                     return extracted;
//                 }
//             }
            
//             return extracted;
//         }
        
//         // 鏄剧ず API 楠岃瘉缁撴灉鐨勬ā鎬佹
//         function showValidationResultModal(data, modelName, modelType) {
//             console.log('馃搳 showValidationResultModal 琚皟鐢紝鍙傛暟:', {data, modelName, modelType});
//             // 鏅鸿兘鎻愬彇鍐呭
//             const extracted = extractContentFromAPIResponse(data, modelType, modelName);
            
//             const modal = document.createElement('div');
//             modal.className = 'modal active';
//             modal.style.cssText = `
//                 position: fixed;
//                 top: 0;
//                 left: 0;
//                 right: 0;
//                 bottom: 0;
//                 background: rgba(0, 0, 0, 0.5);
//                 display: flex;
//                 align-items: center;
//                 justify-content: center;
//                 z-index: 2000;
//             `;
            
//             let contentHtml = `
//                 <div style="
//                     background: white;
//                     border-radius: 8px;
//                     padding: 30px;
//                     max-width: 700px;
//                     max-height: 80vh;
//                     overflow-y: auto;
//                     box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
//                 ">
//                     <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
//                         <h2 style="margin: 0; color: #27ae60;">馃帀 楠岃瘉鎴愬姛 - 鐢熸垚鍐呭</h2>
//                         <button onclick="this.closest('.modal').remove()" style="
//                             background: none;
//                             border: none;
//                             font-size: 24px;
//                             cursor: pointer;
//                             color: #666;
//                         ">脳</button>
//                     </div>
                    
//                     <div style="margin-bottom: 15px; padding: 10px; background: #f0f9ff; border-left: 4px solid #3498db; border-radius: 4px;">
//                         <strong>馃敎 妯″瀷鍚嶇О:</strong> ${modelName}
//                     </div>
//             `;
            
//             // 鏄剧ず鎻愬彇鐨勫浘鐗?
//             if (extracted.imageUrl) {
//                 contentHtml += `
//                     <div style="margin-bottom: 20px;">
//                         <strong>馃柤锔?鐢熸垚鐨勫浘鍍?</strong>
//                         <div style="margin-top: 10px; text-align: center;">
//                             <img src="${extracted.imageUrl}" 
//                                  style="max-width: 100%; max-height: 400px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);" 
//                                  alt="鐢熸垚鐨勫浘鐗?
//                                  onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22%3E%3Crect fill=%22%23f0f0f0%22 width=%22200%22 height=%22200%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22Arial%22%3E鍥剧墖鍔犺浇澶辫触%3C/text%3E%3C/svg%3E'">
//                         </div>
//                         <div style="margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 4px; word-break: break-all;">
//                             <small><strong>URL:</strong> ${extracted.imageUrl}</small>
//                         </div>
//                         <div style="margin-top: 8px; padding: 8px; background: #fff3cd; border-radius: 4px; font-size: 12px; color: #856404;">
//                             <strong>鈿狅笍 鎻愮ず:</strong> 鍥剧墖閾炬帴鏈夋晥鏈?4灏忔椂锛屽缓璁強鏃朵笅杞芥垨淇濆瓨
//                         </div>
//                     </div>
//                 `;
//             }
            
//             // 鏄剧ず鎻愬彇鐨勯煶棰?
//             if (extracted.audioUrl) {
//                 contentHtml += `
//                     <div style="margin-bottom: 20px;">
//                         <strong>馃幍 闊抽鍐呭:</strong>
//                         <div style="margin-top: 10px;">
//                             <audio controls style="width: 100%; height: 40px;">
//                                 <source src="${extracted.audioUrl}" type="audio/mpeg">
//                                 浣犵殑娴忚鍣ㄤ笉鏀寔 audio 鍏冪礌
//                             </audio>
//                         </div>
//                         <div style="margin-top: 10px; padding: 10px; background: #f5f5f5; border-radius: 4px; word-break: break-all;">
//                             <small><strong>URL:</strong> ${extracted.audioUrl}</small>
//                         </div>
//                     </div>
//                 `;
//             }
            
//             // 鏄剧ず鎻愬彇鐨勬枃鏈?
//             if (extracted.text) {
//                 contentHtml += `
//                     <div style="margin-bottom: 20px;">
//                         <strong>馃摑 鐢熸垚鐨勫唴瀹?</strong>
//                         <div style="margin-top: 10px; padding: 15px; background: #f9f9f9; border: 1px solid #ddd; border-radius: 4px; max-height: 300px; overflow-y: auto; white-space: pre-wrap; word-wrap: break-word;">
//                             ${extracted.text.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}
//                         </div>
//                     </div>
//                 `;
//             }
            
//             // 鏄剧ず JSON 鏍煎紡鐨勫師濮嬫暟鎹?
//             if (Object.keys(extracted.rawData).length > 0) {
//                 contentHtml += `
//                     <div style="margin-bottom: 20px;">
//                         <details style="cursor: pointer;">
//                             <summary style="padding: 10px; background: #f0f0f0; border-radius: 4px; font-weight: bold;">
//                                 馃搫 鏌ョ湅瀹屾暣API鍝嶅簲鏁版嵁 (JSON)
//                             </summary>
//                             <pre style="
//                                 margin-top: 10px;
//                                 padding: 15px;
//                                 background: #f5f5f5;
//                                 border: 1px solid #ddd;
//                                 border-radius: 4px;
//                                 overflow-x: auto;
//                                 font-size: 12px;
//                             ">${JSON.stringify(extracted.rawData, null, 2)}</pre>
//                         </details>
//                     </div>
//                 `;
//             }
            
//             // 鏄剧ず JSON 鏍煎紡鐨勫師濮嬫暟鎹?
//             if (Object.keys(data).length > 0) {
//                 contentHtml += `
//                     <div style="margin-bottom: 20px;">
//                         <details style="cursor: pointer;">
//                             <summary style="padding: 10px; background: #f0f0f0; border-radius: 4px; font-weight: bold;">
//                                 馃搫 鏌ョ湅璇︾粏鏁版嵁 (JSON)
//                             </summary>
//                             <pre style="
//                                 margin-top: 10px;
//                                 padding: 15px;
//                                 background: #f5f5f5;
//                                 border: 1px solid #ddd;
//                                 border-radius: 4px;
//                                 overflow-x: auto;
//                                 font-size: 12px;
//                             ">${JSON.stringify(data, null, 2)}</pre>
//                         </details>
//                     </div>
//                 `;
//             }
            
//             contentHtml += `
//                     <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #ddd;">
//                         <button onclick="this.closest('.modal').remove()" style="
//                             width: 100%;
//                             padding: 10px;
//                             background: #27ae60;
//                             color: white;
//                             border: none;
//                             border-radius: 4px;
//                             font-size: 14px;
//                             cursor: pointer;
//                         ">鉁?濂界殑锛屽叧闂璵odal</button>
//                     </div>
//                 </div>
//             `;
            
//             modal.innerHTML = contentHtml;
//             document.body.appendChild(modal);
//         }

//         // 鎵撳紑宸ヤ綔娴佺鐞嗗櫒
//         function showWorkflowManager() {
//             window.open('/workflow-manager.html', '_blank');
//         }

//         // 鍔犺浇鎵€鏈夊伐浣滄祦锛堝垵濮嬪寲鏃朵娇鐢級
//         async function loadAllWorkflows() {
//             try {
//                 const response = await fetch('/api/workflows');
//                 if (response.ok) {
//                     const workflows = await response.json();
//                     // 瀛樺偍鎵€鏈夊伐浣滄祦浠ヤ緵鍚庣画浣跨敤
//                     window.allWorkflows = workflows;
//                     console.log('鉁?宸插姞杞藉伐浣滄祦:', workflows.length);
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇宸ヤ綔娴佸け璐?', error);
//             }
//         }

//         // 鏍规嵁绫诲埆鍔犺浇宸ヤ綔娴?
//         async function loadWorkflowsByCategory(category) {
//             try {
//                 const response = await fetch(`/api/workflows/category/${category}`);
//                 if (response.ok) {
//                     const workflows = await response.json();
//                     updateWorkflowSelect(workflows);
//                 } else {
//                     console.warn(`鏃犳硶鍔犺浇绫诲埆 ${category} 鐨勫伐浣滄祦`);
//                     updateWorkflowSelect([]);
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇宸ヤ綔娴佸け璐?', error);
//                 updateWorkflowSelect([]);
//             }
//         }

//         // 鏇存柊宸ヤ綔娴侀€夋嫨鍣?
//         function updateWorkflowSelect(workflows) {
//             const select = document.getElementById('workflowTemplate');
//             if (!select) return;

//             if (workflows.length === 0) {
//                 select.innerHTML = '<option value="">鏆傛棤鍙敤宸ヤ綔娴?/option>';
//                 return;
//             }

//             select.innerHTML = [
//                 '<option value="">璇烽€夋嫨宸ヤ綔娴?/option>',
//                 ...workflows.map(w => `<option value="${w.filename}" data-id="${w.id}" data-name="${w.name}" data-desc="${w.description || ''}">${w.name}</option>`)
//             ].join('');
//         }

//         // 鏇存柊宸ヤ綔娴佷俊鎭樉绀?
//         function updateWorkflowInfo() {
//             const select = document.getElementById('workflowTemplate');
//             const selectedOption = select.options[select.selectedIndex];
//             const infoDiv = document.getElementById('workflowInfo');
//             const titleSpan = document.getElementById('workflowTitle');
//             const descSpan = document.getElementById('workflowDesc');
            
//             if (!selectedOption || !selectedOption.value) {
//                 infoDiv.style.display = 'none';
//                 return;
//             }
            
//             const workflowName = selectedOption.getAttribute('data-name') || selectedOption.text;
//             const workflowDesc = selectedOption.getAttribute('data-desc') || '鏃犳弿杩?;
            
//             titleSpan.textContent = `宸ヤ綔娴? ${workflowName}`;
//             descSpan.textContent = workflowDesc;
//             infoDiv.style.display = 'block';
//         }

//         // 椤甸潰鍔犺浇瀹屾垚鍚庣粦瀹氶獙璇佹寜閽簨浠?
//         document.addEventListener('DOMContentLoaded', function() {
//             // 缁戝畾楠岃瘉鎸夐挳鐐瑰嚮浜嬩欢
//             const validateBtn = document.getElementById('validateBtn');
//             if (validateBtn) {
//                 validateBtn.addEventListener('click', function() {
//                     // 鏀堕泦琛ㄥ崟鏁版嵁
//                     const modelName = document.getElementById('modelName').value;
//                     const customModelName = document.getElementById('customModelName').value;
//                     const selectedModel = modelName || customModelName;
                    
//                     const formData = {
//                         name: document.getElementById('configName').value,
//                         apiType: document.getElementById('apiType').value,
//                         modelType: document.getElementById('modelType').value,
//                         modelName: selectedModel,
//                         endpoint: document.getElementById('endpoint').value,
//                         apiKey: document.getElementById('apiKey').value,
//                         secretKey: document.getElementById('secretKey').value
//                     };
//                     validateApiConfig(formData);
//                 });
//             }
//         });

//         // 鍒囨崲鍚敤/绂佺敤
//         function toggleConfig(configId) {
//             const config = currentConfigs.find(c => c.id === configId);
//             if (!config) return;

//             fetch(`/api/configs/${configId}`, {
//                 method: 'PUT',
//                 headers: { 'Content-Type': 'application/json' },
//                 body: JSON.stringify({ enabled: !config.enabled })
//             })
//             .then(response => response.json())
//             .then(result => {
//                 showAlert(result.enabled ? '宸插惎鐢? : '宸茬鐢?, 'success');
//                 loadApiConfigs();
//             })
//             .catch(error => {
//                 console.error('鍒囨崲閰嶇疆鐘舵€佸け璐?', error);
//                 showAlert('鎿嶄綔澶辫触', 'error');
//             });
//         }

//         // 鍒犻櫎閰嶇疆
//         function deleteConfig(configId) {
//             if (!confirm('纭畾瑕佸垹闄よ繖涓狝PI閰嶇疆鍚楋紵姝ゆ搷浣滄棤娉曟挙閿€銆?)) return;

//             fetch(`/api/configs/${configId}`, {
//                 method: 'DELETE'
//             })
//             .then(response => response.json())
//             .then(result => {
//                 showAlert('API閰嶇疆宸插垹闄?, 'success');
//                 loadApiConfigs();
//             })
//             .catch(error => {
//                 console.error('鍒犻櫎API閰嶇疆澶辫触:', error);
//                 showAlert('鍒犻櫎API閰嶇疆澶辫触', 'error');
//             });
//         }

//         // 鏄剧ず鎻愮ず淇℃伅
//         function showAlert(message, type = 'success') {
//             const alertContainer = document.getElementById('alertContainer');
//             const alertHTML = `
//                 <div class="alert alert-${type}" style="display: none;">
//                     ${message}
//                 </div>
//             `;
//             alertContainer.insertAdjacentHTML('beforeend', alertHTML);

//             // 鑾峰彇鍒氭彃鍏ョ殑alert鍏冪礌骞舵樉绀?
//             const alerts = alertContainer.querySelectorAll('.alert');
//             const lastAlert = alerts[alerts.length - 1];
            
//             // 瑙﹀彂鍔ㄧ敾
//             setTimeout(() => {
//                 lastAlert.style.display = 'block';
//             }, 10);

//             // 3绉掑悗鑷姩娑堝け骞剁Щ闄?
//             setTimeout(() => {
//                 lastAlert.style.animation = 'slideOut 0.3s ease-out';
//                 setTimeout(() => {
//                     lastAlert.remove();
//                 }, 300);
//             }, 3000);
//         }

//         // 閫斿緟 API 閫傞厤鍣ㄨ剼鏈ā鍧楀姞杞?
//         async function initializeAdapterTab() {
//             // 妫€鏌?API 閫傞厤鍣ㄨ剼鏈槸鍚﹀瓨鍦?
//             if (typeof AdapterFormEngine === 'undefined' || !window.adapterIntegration) {
//                 console.warn('AdapterFormEngine 鎴?adapterIntegration 鏈姞杞?);
//                 // 鍙互鍦ㄦ帶鍒跺彴鏄剧ず鎻愮ず锛屼絾涓嶆槸闇€瑕佸墠绔嚜銆?
//             } else {
//                 console.log('API 閫傞厤鍣ㄨ剼鏈凡鍔犺浇');
//             }
//         }

//         // 宸ヤ綔娴佸弬鏁伴璁剧鐞嗗姛鑳藉凡杩佺Щ鍒?workflow-manager.html


//         // ========== 鏂板锛氬姞杞藉凡淇濆瓨鐨勫伐浣滄祦閰嶇疆 ==========
        
//         /**
//          * 鍒锋柊宸蹭繚瀛樼殑宸ヤ綔娴侀厤缃垪琛?
//          */
//         async function refreshSavedWorkflowConfigs() {
//             try {
//                 const response = await fetch('/api/comfyui/workflow-configs');
//                 if (!response.ok) {
//                     console.error('鑾峰彇宸ヤ綔娴侀厤缃け璐?', response.status);
//                     document.getElementById('savedWorkflowConfigId').innerHTML = '<option value="">鑾峰彇閰嶇疆澶辫触</option>';
//                     return;
//                 }

//                 const data = await response.json();
//                 const configs = data.data || [];
//                 const select = document.getElementById('savedWorkflowConfigId');

//                 if (configs.length === 0) {
//                     select.innerHTML = '<option value="">鏆傛棤宸蹭繚瀛樼殑宸ヤ綔娴侀厤缃?/option>';
//                     return;
//                 }

//                 select.innerHTML = [
//                     '<option value="">璇烽€夋嫨宸蹭繚瀛樼殑宸ヤ綔娴侀厤缃?/option>',
//                     ...configs.map(config => `<option value="${config.id}" data-scenario="${config.scenarioType}">${config.name} (${config.scenarioType})</option>`)
//                 ].join('');

//                 console.log(`鉁?宸插姞杞?${configs.length} 涓伐浣滄祦閰嶇疆`);
//             } catch (error) {
//                 console.error('鍒锋柊宸ヤ綔娴侀厤缃け璐?', error);
//                 document.getElementById('savedWorkflowConfigId').innerHTML = '<option value="">鍔犺浇澶辫触</option>';
//             }
//         }

//         /**
//          * 鍔犺浇閫夊畾鐨勫伐浣滄祦閰嶇疆
//          */
//         async function loadSavedWorkflowConfig() {
//             const configId = document.getElementById('savedWorkflowConfigId').value;
//             if (!configId) {
//                 document.getElementById('savedWorkflowConfigInfo').style.display = 'none';
//                 return;
//             }

//             try {
//                 const response = await fetch(`/api/comfyui/workflow-config/${configId}`);
//                 if (!response.ok) {
//                     console.error('鑾峰彇宸ヤ綔娴侀厤缃け璐?', response.status);
//                     return;
//                 }

//                 const config = await response.json();
                
//                 // 鏄剧ず閰嶇疆淇℃伅
//                 document.getElementById('savedConfigTitle').textContent = `馃搵 ${config.name}`;
//                 document.getElementById('savedConfigDesc').innerHTML = `
//                     <strong>鍦烘櫙绫诲瀷:</strong> ${config.scenarioType}<br>
//                     <strong>鑺傜偣鎬绘暟:</strong> ${config.nodeCount}<br>
//                     <strong>宸查厤缃弬鏁?</strong> ${config.mappedParams.join(', ') || '鏃?}
//                 `;
//                 document.getElementById('savedWorkflowConfigInfo').style.display = 'block';

//                 // 灏嗗伐浣滄祦閰嶇疆淇濆瓨鍒拌〃鍗曚腑锛堢敤浜庡悗缁彁浜わ級
//                 document.getElementById('currentWorkflowConfig').value = JSON.stringify(config);

//                 console.log('鉁?宸插姞杞藉伐浣滄祦閰嶇疆:', config.name);
//             } catch (error) {
//                 console.error('鍔犺浇宸ヤ綔娴侀厤缃け璐?', error);
//                 showAlert('鍔犺浇宸ヤ綔娴侀厤缃け璐? ' + error.message, 'error');
//             }
//         }
        
//         // ========== 椤甸潰鍔犺浇瀹屾垚鍚庡垵濮嬪寲 ==========
//         document.addEventListener('DOMContentLoaded', () => {
//             initializeAdapterTab();
//         });
//     /*
//                 // 妯℃嫙楠岃瘉涓婅浇
//                 if (!configGuideSelectedFile) {
//                     alert('璇烽€夋嫨宸ヤ綔娴?JSON 鏂囦欢');
//                     return;
//                 }

//                 try {
//                     const fileContent = await configGuideSelectedFile.text();
//                     const workflowData = JSON.parse(fileContent);
                    
//                     // 澶勭悊宸ヤ綔娴佹暟鎹?
//                     if (workflowData.nodes && Array.isArray(workflowData.nodes)) {
//                         configGuideWorkflowData = {};
//                         workflowData.nodes.forEach(node => {
//                             configGuideWorkflowData[node.id] = {
//                                 id: node.id,
//                                 type: node.type,
//                                 title: node.title || '',
//                                 class_type: node.type,
//                                 inputs: node.inputs || []
//                             };
//                         });
//                     } else {
//                         configGuideWorkflowData = workflowData;
//                     }

//                     document.getElementById('configGuideNodeCount').textContent = `\u8282鐐规暟: ${Object.keys(configGuideWorkflowData).length}`;
//                     configGuideCurrentStep = 2;
//                     document.getElementById('configGuideStep2').style.display = 'block';
//                 } catch (error) {
//                     alert('鉁?JSON 鏍煎紡閿欒: ' + error.message);
//                 }
//             } else if (configGuideCurrentStep === 2) {
//                 const scenarioType = document.getElementById('configGuideScenarioType').value;
//                 if (!scenarioType) {
//                     alert('璇烽€夋嫨鍦烘櫙绫诲瀷');
//                     return;
//                 }
//                 configGuideCurrentStep = 3;
//                 document.getElementById('configGuideStep3').style.display = 'block';
//             } else if (configGuideCurrentStep === 3) {
//                 configGuideCurrentStep = 4;
//                 document.getElementById('configGuideStep4').style.display = 'block';
//                 configGuideRenderSummary();
//             }
//         }

//         // 涓婁竴姝?
//         function configGuidePrevStep() {
//             if (configGuideCurrentStep > 1) {
//                 configGuideCurrentStep--;
//                 // 闅愯棌褰撳墠姝ラ
//                 document.getElementById('configGuideStep2').style.display = configGuideCurrentStep >= 2 ? 'block' : 'none';
//                 document.getElementById('configGuideStep3').style.display = configGuideCurrentStep >= 3 ? 'block' : 'none';
//                 document.getElementById('configGuideStep4').style.display = configGuideCurrentStep >= 4 ? 'block' : 'none';
//             }
//         }

//         // 鍔犺浇鍦烘櫙鍙傛暟
//         async function configGuideLoadParams() {
//             const scenarioType = document.getElementById('configGuideScenarioType').value;

//             if (!scenarioType) {
//                 document.getElementById('configGuideScenarioInfo').style.display = 'none';
//                 return;
//             }

//             try {
//                 const response = await fetch(`/api/scenarios/${scenarioType}/schema`);
//                 const data = await response.json();

//                 if (data.success && data.schema) {
//                     configGuideScenarioParams = data.schema;
//                     configGuideSelectedScenario = scenarioType;

//                     const requiredFields = data.schema.fields
//                         .filter(f => f.required)
//                         .map(f => f.label)
//                         .join(', ');

//                     document.getElementById('configGuideRequiredFields').textContent = requiredFields || '鏃?;
//                     document.getElementById('configGuideScenarioInfo').style.display = 'block';

//                     // 娓叉煋鍙傛暟鏄犲皠 UI
//                     configGuideRenderParamMapping();
//                 }
//             } catch (error) {
//                 console.error('鍔犺浇鍦烘櫙鍙傛暟澶辫触:', error);
//             }
//         }

//         // 娓叉煋鍙傛暟鏄犲皠 UI
//         function configGuideRenderParamMapping() {
//             const container = document.getElementById('configGuideParamMappingContainer');
//             if (!configGuideScenarioParams) {
//                 container.innerHTML = '';
//                 return;
//             }

//             const requiredFields = configGuideScenarioParams.fields.filter(f => f.required);
//             let html = '';

//             requiredFields.forEach((field, index) => {
//                 html += `
//                     <div style="padding: 1rem; border: 1px solid #ddd; border-radius: 5px; margin-bottom: 1rem; background: #fff;">
//                         <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 0.8rem;">
//                             <div style="background: #667eea; color: white; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.8rem;">${index + 1}</div>
//                             <div>
//                                 <h4 style="margin: 0; color: #333; font-size: 1rem;">${field.label}</h4>
//                                 <small style="color: #999; font-size: 0.8rem;">[瀛楁鏍囪瘑: ${field.name}]</small>
//                             </div>
//                         </div>
//                         <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
//                             <div>
//                                 <label style="font-weight: 600; color: #333; font-size: 0.9rem; margin-bottom: 5px; display: block;">馃搵 閫夋嫨鑺傜偣</label>
//                                 <select id="nodeSelect_${field.name}" onchange="configGuideUpdateFields('${field.name}')" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 3px;">
//                                     <option value="">璇烽€夋嫨...</option>
//                                     ${Object.entries(configGuideWorkflowData || {}).map(([nodeId, nodeData]) => `<option value="${nodeId}">鑺傜偣 #${nodeId} (${nodeData.type})</option>`).join('')}
//                                 </select>
//                             </div>
//                             <div>
//                                 <label style="font-weight: 600; color: #333; font-size: 0.9rem; margin-bottom: 5px; display: block;">馃幆 閫夋嫨瀛楁</label>
//                                 <select id="fieldSelect_${field.name}" style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 3px;">
//                                     <option value="">鍏堥€夋嫨鑺傜偣</option>
//                                 </select>
//                             </div>
//                         </div>
//                     </div>
//                 `;
//             });

//             container.innerHTML = html;
//         }

//         // 鏇存柊瀛楁閫夋嫨
//         async function configGuideUpdateFields(fieldName) {
//             const nodeId = document.getElementById(`nodeSelect_${fieldName}`).value;
//             if (!nodeId || !configGuideWorkflowData[nodeId]) return;

//             try {
//                 const nodeType = configGuideWorkflowData[nodeId].type;
//                 const response = await fetch(`/api/comfyui/node-info/${nodeType}`);
//                 const data = await response.json();

//                 if (data.success && data.inputNames) {
//                     const fieldSelect = document.getElementById(`fieldSelect_${fieldName}`);
//                     fieldSelect.innerHTML = data.inputNames.map(name => `<option value="${name}">${name}</option>`).join('');
                    
//                     // 淇濆瓨鏄犲皠
//                     configGuideNodeMapping[fieldName] = {
//                         nodeId: nodeId,
//                         classType: nodeType,
//                         paramLabel: document.querySelector(`label:contains("${fieldName}")`).textContent
//                     };
//                 }
//             } catch (error) {
//                 console.error('鑾峰彇鑺傜偣淇℃伅澶辫触:', error);
//             }
//         }

//         // 娓叉煋姹囨€?
//         function configGuideRenderSummary() {
//             const summary = document.getElementById('configGuideSummary');
//             let html = `
//                 <h4>馃搫 閰嶇疆淇℃伅</h4>
//                 <p><strong>宸ヤ綔娴佸悕绉?</strong> ${configGuideSelectedFile ? configGuideSelectedFile.name.replace(/\.json$/, '') : '鏈€夋嫨'}</p>
//                 <p><strong>鍦烘櫙绫诲瀷:</strong> ${configGuideSelectedScenario || '鏈€夋嫨'}</p>
//                 <p><strong>鑺傜偣鎬绘暟:</strong> ${Object.keys(configGuideWorkflowData || {}).length}</p>
//                 <p><strong>鏄捐鍙傛暟:</strong> ${Object.keys(configGuideNodeMapping || {}).length}</p>
//             `;
//             summary.innerHTML = html;
//         }

//         // 淇濆瓨閰嶇疆
//         async function configGuideSaveConfiguration() {
//             const customName = configGuideSelectedFile.name.replace(/\.json$/, '');
//             const config = {
//                 workflowName: customName,
//                 scenarioType: configGuideSelectedScenario,
//                 nodeMapping: configGuideNodeMapping,
//                 workflow: configGuideWorkflowData
//             };

//             try {
//                 const response = await fetch('/api/comfyui/save-workflow-config', {
//                     method: 'POST',
//                     headers: { 'Content-Type': 'application/json' },
//                     body: JSON.stringify(config)
//                 });

//                 const data = await response.json();

//                 if (data.success) {
//                     const statusDiv = document.getElementById('configGuideStatus');
//                     statusDiv.style.background = '#d4edda';
//                     statusDiv.style.borderColor = '#c3e6cb';
//                     statusDiv.style.color = '#155724';
//                     statusDiv.textContent = '鉁?' + data.message;
//                     statusDiv.style.display = 'block';
//                     setTimeout(() => configGuideRestart(), 2000);
//                 } else {
//                     alert('鉁?' + data.message);
//                 }
//             } catch (error) {
//                 alert('鉁?淇濆瓨澶辫触: ' + error.message);
//             }
//         }*/
