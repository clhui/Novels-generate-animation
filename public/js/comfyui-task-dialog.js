/**
 * ComfyUI 任务参数输入对话框
 * 根据场景类型动态生成参数表单，收集用户输入后提交任务
 */

class ComfyUITaskDialog {
  constructor() {
    this.scenarioParams = null;
    this.currentScenarioType = null;
    
    // 注入全局样式
    this.injectStyles();
  }

  /**
   * 注入必要的CSS样式
   */
  injectStyles() {
    // 检查样式是否已经存在
    if (document.getElementById('comfyui-task-dialog-styles')) {
      return;
    }
    
    const style = document.createElement('style');
    style.id = 'comfyui-task-dialog-styles';
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      
      .comfyui-progress-bar {
        width: 100%;
        height: 6px;
        background: rgba(25, 118, 210, 0.2);
        border-radius: 3px;
        margin-top: 5px;
        overflow: hidden;
      }
      
      .comfyui-progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #1976d2, #42a5f5);
        border-radius: 3px;
        transition: width 0.3s ease;
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * 显示任务参数输入对话框
   * @param {string} scenarioType - 场景类型
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Object} workflow - 工作流配置（包含节点映射等）
   * @param {Function} onSubmit - 提交时的回调函数
   * @param {Object} defaultValues - 默认值编练器
   */
  showTaskDialog(scenarioType, comfyuiUrl, workflow, onSubmit, defaultValues = {}) {
    this.currentScenarioType = scenarioType;
    this.comfyuiUrl = comfyuiUrl;  // 保存 ComfyUI URL
    this.onSubmit = onSubmit;
    this.defaultValues = defaultValues;  // 保存默认值

    // 获取参数模板
    this.fetchScenarioParams(scenarioType, (params) => {
      this.scenarioParams = params;
      this.renderDialog(scenarioType, params);
    });
  }

  /**
   * 从后端获取参数模板
   */
  fetchScenarioParams(scenarioType, callback) {
    // 如果在浏览器端，可以调用后端 API 获取参数模板
    // 或者在浏览器端定义参数模板
    const paramTemplates = {
      'text2image': [
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的图像内容', rows: 3 },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想生成的内容', rows: 2 },
        { name: 'sampler', label: '采样器', type: 'select', required: false, options: ['DPM++ 2M Karras', 'Euler', 'LCM'] },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 },
        { name: 'cfg_scale', label: 'CFG值', type: 'number', required: false, default: 7, min: 1, max: 30 }
      ],
      'image2image': [
        { name: 'image', label: '输入图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传要转换的图像' },
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的图像内容', rows: 3 },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想生成的内容', rows: 2 },
        { name: 'strength', label: '强度', type: 'number', required: false, default: 0.7, min: 0, max: 1, step: 0.1 },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 }
      ],
      'text2video': [
        { name: 'prompt', label: '正向提示词', type: 'textarea', required: true, placeholder: '描述要生成的视频内容', rows: 3 },
        { name: 'negative_prompt', label: '反向提示词', type: 'textarea', required: false, placeholder: '描述不想生成的内容', rows: 2 },
        { name: 'duration', label: '时長（秒）', type: 'number', required: false, default: 5, min: 1, max: 60 },
        { name: 'fps', label: '帧率', type: 'select', required: false, options: [12, 24, 30, 60], default: 24 },
        { name: 'resolution', label: '分辨率', type: 'select', required: false, options: ['480p', '720p', '1080p', '2k'], default: '720p' },
        { name: 'sampler', label: '采样器', type: 'select', required: false, options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 },
        { name: 'seed', label: '随机种子', type: 'number', required: false, placeholder: '有效例子：123456、987654' }
      ],
      'image2video': [
        { name: 'image', label: '输入图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传要转换的图像' },
        { name: 'prompt', label: '正向提示词', type: 'textarea', required: true, placeholder: '描述要添加的加速度、位移等动作描述', rows: 3 },
        { name: 'negative_prompt', label: '反向提示词', type: 'textarea', required: false, placeholder: '描述不想要的效果', rows: 2 },
        { name: 'duration', label: '时長（秒）', type: 'number', required: false, default: 5, min: 1, max: 60 },
        { name: 'fps', label: '帧率', type: 'select', required: false, options: [12, 24, 30, 60], default: 24 },
        { name: 'resolution', label: '分辨率', type: 'select', required: false, options: ['480p', '720p', '1080p', '2k'], default: '720p' },
        { name: 'strength', label: '转换强度', type: 'number', required: false, default: 0.7, min: 0, max: 1, step: 0.1 },
        { name: 'sampler', label: '采样器', type: 'select', required: false, options: ['DPM++ 2M Karras', 'Euler', 'LCM', 'DDIM'], default: 'DPM++ 2M Karras' },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 },
        { name: 'seed', label: '随机种子', type: 'number', required: false, placeholder: '有效例子：123456、987654' }
      ],
      'text2voice': [
        { name: 'text', label: '文本内容', type: 'textarea', required: true, placeholder: '输入要转换成语音的文本', rows: 4 },
        { name: 'voice_preset', label: '声音预设', type: 'select', required: false, options: ['female', 'male', 'child'] },
        { name: 'speed', label: '语速', type: 'number', required: false, default: 1, min: 0.5, max: 2, step: 0.1 }
      ],
      'text2music': [
        { name: 'prompt', label: '音乐描述', type: 'text', required: true, placeholder: '描述要生成的音乐', rows: 3 },
        { name: 'lyrics', label: '歌词', type: 'textarea', required: false, placeholder: '输入歌词（可选）', rows: 4 },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 30, min: 5, max: 300 },
        { name: 'temperature', label: '采样温度', type: 'number', required: false, default: 0.7, min: 0, max: 1, step: 0.1 }
      ],
      'text2sound': [
        { name: 'prompt', label: '音效描述', type: 'text', required: true, placeholder: '描述要生成的音效', rows: 3 },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 10, min: 1, max: 60 }
      ],
      'lip2video': [
        { name: 'image', label: '人物图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传人物照片' },
        { name: 'audio', label: '音频文件', type: 'file', required: true, accept: 'audio/*', placeholder: '上传音频文件' },
        { name: 'prompt', label: '视频描述', type: 'textarea', required: false, placeholder: '描述对口型视频的风格和效果', rows: 2 },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 5, min: 1, max: 60 },
        { name: 'strength', label: '对口型强度', type: 'number', required: false, default: 0.8, min: 0, max: 1, step: 0.1 },
        { name: 'fps', label: '帧率', type: 'number', required: false, default: 25, min: 5, max: 120, step: 0.5 },
        { name: 'dynamic_scale', label: '动态缩放', type: 'number', required: false, default: 1.0, min: 0.5, max: 2.0, step: 0.1 },
        { name: 'inference_steps', label: '推理步数', type: 'number', required: false, default: 25, min: 1, max: 1024 },
        { name: 'resolution', label: '分辨率', type: 'select', required: false, options: ['480p', '720p', '1080p', '2k'], default: '720p' },
        { name: 'seed', label: '随机种子', type: 'number', required: false, placeholder: '有效例子：123456、987654' }
      ]
    };

    callback(paramTemplates[scenarioType] || []);
  }

  /**
   * 渲染对话框 HTML
   */
  renderDialog(scenarioType, params) {
    const dialogId = 'comfyui-task-dialog';
    const existingDialog = document.getElementById(dialogId);
    if (existingDialog) {
      existingDialog.remove();
    }

    const sceneLabel = {
      'text2image': '📸 文生图',
      'image2image': '🖼️ 图生图',
      'text2video': '🎬 文生视频',
      'image2video': '🎥 图生视频',
      'text2voice': '🎤 文生语音',
      'text2music': '🎵 文生音乐',
      'text2sound': '🔊 文生音效',
      'lip2video': '🗣️ 对口型'
    };

    let formHTML = '';
    for (const param of params) {
      formHTML += this.renderFormField(param);
    }

    const dialogHTML = `
      <div id="comfyui-task-dialog" style="
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
      ">
        <div style="
          background: white;
          border-radius: 12px;
          padding: 30px;
          max-width: 600px;
          width: 90%;
          max-height: 80vh;
          overflow-y: auto;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
        ">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #333;">${sceneLabel[scenarioType] || scenarioType} - 任务参数</h2>
            <button onclick="document.getElementById('comfyui-task-dialog').remove()" style="
              background: none;
              border: none;
              font-size: 24px;
              cursor: pointer;
              color: #999;
            ">&times;</button>
          </div>

          <form id="comfyui-task-form" style="display: flex; flex-direction: column; gap: 15px;">
            ${formHTML}
          </form>

          <div style="display: flex; gap: 10px; margin-top: 25px; justify-content: flex-end;">
            <button type="button" onclick="document.getElementById('comfyui-task-dialog').remove()" style="
              padding: 10px 20px;
              border: 1px solid #ddd;
              border-radius: 6px;
              background: #f5f5f5;
              color: #333;
              cursor: pointer;
              font-size: 14px;
            ">取消</button>
            <button type="submit" form="comfyui-task-form" style="
              padding: 10px 25px;
              border: none;
              border-radius: 6px;
              background: #667eea;
              color: white;
              cursor: pointer;
              font-size: 14px;
              font-weight: 600;
            ">🚀 提交任务</button>
          </div>

          <div id="comfyui-task-status" style="
            margin-top: 15px;
            padding: 12px;
            border-radius: 6px;
            display: none;
            font-size: 14px;
            min-height: 60px;
            overflow: visible;
          "></div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', dialogHTML);

    // 绑定表单提交事件
    document.getElementById('comfyui-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleFormSubmit(scenarioType);
    });
  }

  /**
   * 渲染单个表单字段
   */
  renderFormField(param) {
    const requiredMark = param.required ? '<span style="color: #f44336;">*</span>' : '';
    // 从默认值中获取此字段的值
    const defaultValue = this.defaultValues && this.defaultValues[param.name] ? this.defaultValues[param.name] : (param.default || '');

    let fieldHTML = '';

    if (param.type === 'text' || param.type === 'textarea') {
      const rows = param.rows || 2;
      fieldHTML = `
        <div>
          <label style="display: block; margin-bottom: 8px; color: #333; font-weight: 500; font-size: 14px;">
            ${param.label} ${requiredMark}
          </label>
          <textarea 
            name="${param.name}"
            placeholder="${param.placeholder || ''}"
            ${param.required ? 'required' : ''}
            rows="${rows}"
            style="
              width: 100%;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 6px;
              font-size: 14px;
              font-family: inherit;
              box-sizing: border-box;
            "
          >${defaultValue}</textarea>
        </div>
      `;
    } else if (param.type === 'number') {
      fieldHTML = `
        <div>
          <label style="display: block; margin-bottom: 8px; color: #333; font-weight: 500; font-size: 14px;">
            ${param.label} ${requiredMark}
          </label>
          <input 
            type="number"
            name="${param.name}"
            placeholder="${param.placeholder || ''}"
            ${param.required ? 'required' : ''}
            value="${defaultValue}"
            min="${param.min || ''}"
            max="${param.max || ''}"
            step="${param.step || '1'}"
            style="
              width: 100%;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 6px;
              font-size: 14px;
              box-sizing: border-box;
            "
          />
        </div>
      `;
    } else if (param.type === 'select') {
      const options = param.options.map(opt => `<option value="${opt}" ${defaultValue === opt ? 'selected' : ''}>${opt}</option>`).join('');
      fieldHTML = `
        <div>
          <label style="display: block; margin-bottom: 8px; color: #333; font-weight: 500; font-size: 14px;">
            ${param.label} ${requiredMark}
          </label>
          <select 
            name="${param.name}"
            ${param.required ? 'required' : ''}
            style="
              width: 100%;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 6px;
              font-size: 14px;
              box-sizing: border-box;
            "
          >
            <option value="">-- 请选择 --</option>
            ${options}
          </select>
        </div>
      `;
    } else if (param.type === 'file') {
      fieldHTML = `
        <div>
          <label style="display: block; margin-bottom: 8px; color: #333; font-weight: 500; font-size: 14px;">
            ${param.label} ${requiredMark}
          </label>
          <input 
            type="file"
            name="${param.name}"
            ${param.required ? 'required' : ''}
            accept="${param.accept || ''}"
            style="
              width: 100%;
              padding: 10px;
              border: 1px solid #ddd;
              border-radius: 6px;
              font-size: 14px;
              box-sizing: border-box;
            "
          />
          <small style="color: #999; margin-top: 5px; display: block;">${param.placeholder || ''}</small>
        </div>
      `;
    }

    return fieldHTML;
  }

  /**
   * 处理表单提交
   */
  async handleFormSubmit(scenarioType) {
    const form = document.getElementById('comfyui-task-form');
    const formData = new FormData(form);

    // 将表单数据转换为对象
    const params = {};
    const filePromises = [];

    for (const [key, value] of formData.entries()) {
      if (value instanceof File) {
        // 为File对象，执行文件读取
        const filePromise = new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            params[key] = {
              type: 'dataurl',
              value: e.target.result,
              mimeType: value.type,
              fileName: value.name
            };
            resolve();
          };
          reader.onerror = () => {
            console.error('文件读取失败:', key);
            resolve();
          };
          reader.readAsDataURL(value);
        });
        filePromises.push(filePromise);
      } else {
        params[key] = value;
      }
    }

    // 等待所有文件读取完成
    await Promise.all(filePromises);

    // 关闭对话框
    const dialog = document.getElementById('comfyui-task-dialog');
    if (dialog) {
      dialog.remove();
    }

    // 调用提交回调
    if (this.onSubmit) {
      this.onSubmit(params);
    }
  }

  /**
   * 监听任务进度 - 支持WebSocket和REST API两种方式
   */
  async monitorProgress(promptId, maxCheckCount = 600) {
    const statusDiv = document.getElementById('comfyui-task-status');
    
    // 使用变量中保存的 ComfyUI URL
    if (!this.comfyuiUrl) {
      console.error('❌ 缺少 ComfyUI URL，无法监听进度');
      return;
    }
    
    // 注意：showProcessingToast() 已在提交时调用过，此处不再重复调用
    
    // 优先使用REST API轮询（更可靠），WebSocket作为实时更新的补充
    console.log('⏳ 使用REST API轮询监听任务进度');
    await this.restAPIProgress(promptId, statusDiv, maxCheckCount);
    
    // 注意：不再建立新的WebSocket连接，复用监控面板的WebSocket连接
    // 监控面板的WebSocket会自动接收任务进度消息
  }

  /**
   * 尝试使用WebSocket连接（优先使用后台代理）
   */
  tryWebSocketProgress(promptId, statusDiv) {
    try {
      // 保存promptId以便在消息处理中使用
      this.currentPromptId = promptId;
      
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws-progress`;
      
      const ws = new WebSocket(wsUrl);
      let connectionTimeout = null;
      
      ws.onopen = () => {
        console.log('🔌 WebSocket已连接');
        clearTimeout(connectionTimeout);
        
        // 订阅任务进度（后台代理会自动转发相关消息）
        ws.send(JSON.stringify({
          type: 'subscribe',
          promptId: promptId
        }));
      };
      
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // 处理 progress_state 消息（ComfyUI 工作流执行进度）
          if (data.type === 'progress_state' && data.prompt_id === this.currentPromptId) {
            const nodeData = data.data?.nodes || {};
            const totalNodes = Object.keys(nodeData).length;
            const executedNodes = Object.values(nodeData).filter(node => node.finished).length;
            const percentage = totalNodes > 0 ? Math.round((executedNodes / totalNodes) * 100) : 0;
            
            this.updateProgressUI(statusDiv, percentage, 'executing', false);
          }
          // 处理 progress 消息（采样器采样进度）
          else if (data.type === 'progress' && data.prompt_id === this.currentPromptId) {
            const percentage = data.data?.value ? Math.round((data.data.value / data.data.max) * 100) : 0;
            this.updateProgressUI(statusDiv, percentage, 'sampling', false);
          }
          // 处理 execution_success 消息（任务完成）
          else if (data.type === 'execution_success' && data.prompt_id === this.currentPromptId) {
            this.updateProgressUI(statusDiv, 100, 'completed', true);
            ws.close();
          }
          // 处理 execution_error 消息（任务失败）
          else if (data.type === 'execution_error' && data.prompt_id === this.currentPromptId) {
            statusDiv.style.background = '#ffebee';
            statusDiv.style.color = '#c62828';
            statusDiv.innerHTML = `❌ 任务失败: ${data.data?.message || '未知错误'}`;
            ws.close();
          }
        } catch (error) {
          console.error('❌ 处理WebSocket消息出错:', error);
        }
      };

      ws.onerror = (error) => {
        console.error('❌ WebSocket错误:', error);
        ws.close();
      };
      
      // 5秒超时上限
      connectionTimeout = setTimeout(() => {
        console.warn('⚠️ WebSocket连接超时');
        ws.close();
      }, 5000);
      
      this.currentWebSocket = ws;
      return true;
    } catch (error) {
      console.warn('⚠️ WebSocket连接失败:', error);
      return false;
    }
  }

  /**
   * REST API轮询方式
   */
  async restAPIProgress(promptId, statusDiv, maxCheckCount = 600) {
    let checkCount = 0;
    let lastPercentage = 0;

    const checkProgress = async () => {
      try {
        // 调用新的进度API端点，使用保存的 ComfyUI URL
        const response = await fetch(`/api/comfyui/task/progress/${promptId}?comfyuiUrl=${encodeURIComponent(this.comfyuiUrl)}`);
        const result = await response.json();

        if (!statusDiv) return;

        if (result.success && result.data) {
          const { status, progress, error } = result.data;
          const completed = status === 'completed' || status === 'error';
          
          lastPercentage = progress;
          this.updateProgressUI(statusDiv, progress, status, completed);

          if (completed) {
            if (status === 'error') {
              statusDiv.style.background = '#ffebee';
              statusDiv.style.color = '#c62828';
              statusDiv.innerHTML = `❌ 任务失败: ${error || '未知错误'}`;
            }
            return;
          }
        } else {
          console.warn('进度查询失败:', result.message);
        }

        checkCount++;
        if (checkCount < maxCheckCount) {
          setTimeout(checkProgress, 5000);
        } else {
          statusDiv.style.background = '#fff3e0';
          statusDiv.style.color = '#e65100';
          statusDiv.innerHTML = '⚠️ 任务超时，请稍后检查结果。(最后进度: ' + lastPercentage + '%)';
        }
      } catch (error) {
        console.error('监听进度失败:', error);
        checkCount++;
        if (checkCount < maxCheckCount) {
          setTimeout(checkProgress, 5000);
        } else {
          statusDiv.style.background = '#ffebee';
          statusDiv.style.color = '#c62828';
          statusDiv.innerHTML = '❌ 监听进度出错: ' + error.message;
        }
      }
    };

    await checkProgress();
  }

  /**
   * 更新进度UI
   */
  updateProgressUI(statusDiv, percentage, status, completed) {
    statusDiv.style.display = 'block';
    statusDiv.style.background = '#e3f2fd';
    statusDiv.style.color = '#1976d2';
    statusDiv.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px;">
        <div style="width: 20px; height: 20px; border: 2px solid rgba(25,118,210,0.3); border-top: 2px solid #1976d2; border-radius: 50%; animation: spin 1s linear infinite; flex-shrink: 0;"></div>
        <div style="flex: 1;">
          <div style="font-weight: 500;">⏳ 任务处理中: ${percentage}%</div>
          <div class="comfyui-progress-bar">
            <div class="comfyui-progress-fill" style="width: ${percentage}%;"></div>
          </div>
        </div>
      </div>
    `;

    // 也更新 toast 中的进度条
    // 注意：toast 中的进度条已经被移除，无需更新

    if (completed) {
      statusDiv.style.background = '#e8f5e9';
      statusDiv.style.color = '#2e7d32';
      statusDiv.innerHTML = '✅ 任务完成！';
      
      // 任务完成时关闭toast
      if (window.comfyuiProcessingToast) {
        setTimeout(() => {
          window.comfyuiProcessingToast.close();
        }, 1000);
      }
    }
  }

  /**
   * 显示处理中的 toast 通知
   */
  showProcessingToast(promptId) {
    // 移除旧的 toast
    const oldToast = document.getElementById('comfyui-processing-toast');
    if (oldToast) oldToast.remove();
    
    const toast = document.createElement('div');
    toast.id = 'comfyui-processing-toast';
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: white;
      padding: 12px 15px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 10001;
      max-width: 320px;
      min-width: 200px;
      animation: slideIn 0.3s ease-out;
    `;
    
    // 只显示标题，不显示taskId
    toast.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px; flex-direction: column; text-align: center;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="width: 16px; height: 16px; border: 2px solid rgba(25,118,210,0.3); border-top: 2px solid #1976d2; border-radius: 50%; animation: spin 1s linear infinite; flex-shrink: 0;"></div>
          <span style="color: #1976d2; font-size: 13px; font-weight: 500;">⏳ 任务处理中</span>
        </div>
        <span style="color: #666; font-size: 12px; font-weight: 400; line-height: 1.4;">请不要退出界面，耐心等待...</span>
      </div>
    `;
    
    document.body.appendChild(toast);
    
    // 保存为全局变量，便于后续操作
    window.comfyuiProcessingToast = {
      close: () => {
        const elem = document.getElementById('comfyui-processing-toast');
        if (elem) elem.remove();
      }
    };
  }

  /**
   * 显示提交结果
   */
  showResult(success, message, data = null) {
    const statusDiv = document.getElementById('comfyui-task-status');
    if (!statusDiv) return;

    statusDiv.style.display = 'block';

    if (success) {
      statusDiv.style.background = '#e8f5e9';
      statusDiv.style.color = '#2e7d32';
      statusDiv.textContent = `✅ ${message}`;

      // 2 秒后自动关闭对话框
      setTimeout(() => {
        const dialog = document.getElementById('comfyui-task-dialog');
        if (dialog) dialog.remove();
      }, 2000);
    } else {
      statusDiv.style.background = '#ffebee';
      statusDiv.style.color = '#c62828';
      statusDiv.textContent = `❌ ${message}`;
    }
  }
}

// 创建全局实例
window.comfyUITaskDialog = new ComfyUITaskDialog();
