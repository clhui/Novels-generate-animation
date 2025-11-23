/**
 * ComfyUI 任务参数输入对话框
 * 根据场景类型动态生成参数表单，收集用户输入后提交任务
 */

class ComfyUITaskDialog {
  constructor() {
    this.scenarioParams = null;
    this.currentScenarioType = null;
  }

  /**
   * 显示任务参数输入对话框
   * @param {string} scenarioType - 场景类型
   * @param {string} comfyuiUrl - ComfyUI 服务器地址
   * @param {Object} workflow - 工作流配置（包含节点映射等）
   * @param {Function} onSubmit - 提交时的回调函数
   */
  showTaskDialog(scenarioType, comfyuiUrl, workflow, onSubmit) {
    this.currentScenarioType = scenarioType;
    this.onSubmit = onSubmit;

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
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的视频内容', rows: 3 },
        { name: 'negative_prompt', label: '反向提示词', type: 'text', required: false, placeholder: '描述不想生成的内容', rows: 2 },
        { name: 'frames', label: '帧数', type: 'number', required: false, default: 24, min: 8, max: 120 },
        { name: 'steps', label: '采样步数', type: 'number', required: false, default: 20, min: 1, max: 100 }
      ],
      'image2video': [
        { name: 'image', label: '输入图像', type: 'file', required: true, accept: 'image/*', placeholder: '上传要转换的图像' },
        { name: 'prompt', label: '正向提示词', type: 'text', required: true, placeholder: '描述要生成的视频内容', rows: 3 },
        { name: 'frames', label: '帧数', type: 'number', required: false, default: 24, min: 8, max: 120 }
      ],
      'text2voice': [
        { name: 'text', label: '文本内容', type: 'textarea', required: true, placeholder: '输入要转换成语音的文本', rows: 4 },
        { name: 'voice_preset', label: '声音预设', type: 'select', required: false, options: ['female', 'male', 'child'] },
        { name: 'speed', label: '语速', type: 'number', required: false, default: 1, min: 0.5, max: 2, step: 0.1 }
      ],
      'text2music': [
        { name: 'prompt', label: '音乐描述', type: 'text', required: true, placeholder: '描述要生成的音乐', rows: 3 },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 30, min: 5, max: 300 },
        { name: 'temperature', label: '采样温度', type: 'number', required: false, default: 0.7, min: 0, max: 1, step: 0.1 }
      ],
      'text2sound': [
        { name: 'prompt', label: '音效描述', type: 'text', required: true, placeholder: '描述要生成的音效', rows: 3 },
        { name: 'duration', label: '时长（秒）', type: 'number', required: false, default: 10, min: 1, max: 60 }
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
      'text2sound': '🔊 文生音效'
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
          ></textarea>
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
            value="${param.default || ''}"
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
      const options = param.options.map(opt => `<option value="${opt}">${opt}</option>`).join('');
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
    const statusDiv = document.getElementById('comfyui-task-status');
    const formData = new FormData(form);

    // 显示处理状态
    statusDiv.style.display = 'block';
    statusDiv.style.background = '#e3f2fd';
    statusDiv.style.color = '#1976d2';
    statusDiv.textContent = '⏳ 任务处理中，请稍候...';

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

    // 调用提交回调
    if (this.onSubmit) {
      this.onSubmit(params);
    }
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
