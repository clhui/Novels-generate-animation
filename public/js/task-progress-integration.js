/**
 * ComfyUI 任务进度集成模块
 * 将 TaskProgressMonitor 集成到 ComfyUI 工作流任务提交流程中
 */

class TaskProgressIntegration {
  constructor(options = {}) {
    this.monitor = null;
    this.pollInterval = options.pollInterval || 5000;
    this.apiBaseUrl = options.apiBaseUrl || '/api/comfyui';
    this.comfyuiUrl = options.comfyuiUrl || 'http://127.0.0.1:8188';
    this.showNotifications = options.showNotifications !== false;
  }

  /**
   * 初始化进度监听系统
   */
  init() {
    if (!this.monitor) {
      this.monitor = new TaskProgressMonitor({
        pollInterval: this.pollInterval,
        apiBaseUrl: this.apiBaseUrl,
        onProgressUpdate: this.handleProgressUpdate.bind(this),
        onStatusChange: this.handleStatusChange.bind(this),
        onComplete: this.handleComplete.bind(this),
        onError: this.handleError.bind(this)
      });
    }
    return this;
  }

  /**
   * 开始监听任务进度（通常在任务提交后调用）
   * @param {string} taskId - 任务 ID
   * @param {Object} options - 选项
   *   - statusElement: HTML 元素，用于显示状态
   *   - progressElement: 进度条元素
   *   - onProgress: 自定义进度回调
   */
  startMonitoring(taskId, options = {}) {
    this.init();

    const { 
      statusElement, 
      progressElement,
      onProgress 
    } = options;

    // 存储 UI 元素引用
    this.currentTaskId = taskId;
    this.statusElement = statusElement || document.getElementById('comfyui-task-status');
    this.progressElement = progressElement;

    console.log(`🎯 开始监听任务进度: ${taskId}`);

    // 显示初始状态
    if (this.statusElement) {
      this.showStatus('waiting', '⏳ 等待任务开始...');
    }

    // 开始监听
    this.monitor.monitorTask(taskId, this.comfyuiUrl, onProgress);
  }

  /**
   * 停止监听
   * @param {string} taskId - 任务 ID
   */
  stopMonitoring(taskId) {
    if (this.monitor) {
      this.monitor.stopMonitoring(taskId);
      console.log(`⏹️ 停止监听任务: ${taskId}`);
    }
  }

  /**
   * 处理进度更新
   */
  handleProgressUpdate(data) {
    const { taskId, progress, status } = data;

    console.log(`📊 进度更新: ${taskId} - ${progress}%`);

    // 更新状态显示
    if (this.statusElement) {
      const statusText = this.getStatusText(status);
      this.showStatus('progress', `${statusText} ${progress}%`);
    }

    // 更新进度条
    if (this.progressElement) {
      this.updateProgressBar(progress);
    }

    // 显示通知
    if (this.showNotifications && progress % 25 === 0) {
      this.showNotification(`任务进度: ${progress}%`, 'info');
    }
  }

  /**
   * 处理状态变化
   */
  handleStatusChange(data) {
    const { taskId, status, statusText } = data;

    console.log(`📍 状态变化: ${taskId} - ${statusText}`);

    if (this.statusElement) {
      this.showStatus(status, statusText);
    }

    if (this.showNotifications) {
      this.showNotification(statusText, 'info');
    }
  }

  /**
   * 处理任务完成
   */
  handleComplete(data) {
    const { taskId, outputs, durationStr } = data;

    console.log(`✅ 任务完成: ${taskId}, 耗时 ${durationStr}`);

    if (this.statusElement) {
      this.showStatus('success', `✅ 任务已完成 (耗时 ${durationStr})`);
    }

    if (this.progressElement) {
      this.updateProgressBar(100);
    }

    if (this.showNotifications) {
      this.showNotification(`任务完成！耗时 ${durationStr}`, 'success');
    }

    // 延迟 2 秒后关闭对话框
    setTimeout(() => {
      this.closeDialog();
    }, 2000);
  }

  /**
   * 处理错误
   */
  handleError(data) {
    const { taskId, error } = data;

    console.error(`❌ 任务错误: ${taskId} - ${error}`);

    if (this.statusElement) {
      this.showStatus('error', `❌ 错误: ${error}`);
    }

    if (this.showNotifications) {
      this.showNotification(`任务出错: ${error}`, 'error');
    }
  }

  /**
   * 显示状态信息
   */
  showStatus(type, message) {
    if (!this.statusElement) return;

    const colorMap = {
      'waiting': '#1976d2',
      'progress': '#1976d2',
      'queued': '#f39c12',
      'executing': '#1976d2',
      'success': '#27ae60',
      'completed': '#27ae60',
      'error': '#e74c3c'
    };

    const backgroundColorMap = {
      'waiting': '#e3f2fd',
      'progress': '#e3f2fd',
      'queued': '#fef5e7',
      'executing': '#e3f2fd',
      'success': '#d5f4e6',
      'completed': '#d5f4e6',
      'error': '#fadbd8'
    };

    this.statusElement.style.display = 'block';
    this.statusElement.style.color = colorMap[type] || '#333';
    this.statusElement.style.background = backgroundColorMap[type] || '#f0f0f0';
    this.statusElement.style.padding = '12px';
    this.statusElement.style.borderRadius = '6px';
    this.statusElement.innerHTML = message;
  }

  /**
   * 更新进度条
   */
  updateProgressBar(progress) {
    if (!this.progressElement) return;

    const progressFill = this.progressElement.querySelector('.comfyui-progress-fill');
    if (progressFill) {
      progressFill.style.width = progress + '%';
    }

    // 更新进度文本（如果存在）
    const progressText = this.progressElement.parentElement.querySelector('.progress-text');
    if (progressText) {
      progressText.textContent = `${progress}%`;
    }
  }

  /**
   * 获取状态文本
   */
  getStatusText(status) {
    const statusMap = {
      'queued': '📋 队列中',
      'executing': '⚙️ 执行中',
      'completed': '✅ 已完成',
      'error': '❌ 出错',
      'unknown': '❓ 未知'
    };
    return statusMap[status] || status;
  }

  /**
   * 显示通知
   */
  showNotification(message, type = 'info') {
    // 尝试使用浏览器原生通知
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('ComfyUI 任务', {
        body: message,
        icon: '/favicon.ico'
      });
    }

    // 也可以显示页面内通知
    this.showInPageNotification(message, type);
  }

  /**
   * 显示页面内通知
   */
  showInPageNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 15px 20px;
      background: white;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 10001;
      max-width: 300px;
      animation: slideIn 0.3s ease-out;
    `;

    const colorMap = {
      'info': '#1976d2',
      'success': '#27ae60',
      'warning': '#f39c12',
      'error': '#e74c3c'
    };

    notification.style.borderLeft = `4px solid ${colorMap[type] || '#1976d2'}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    // 3 秒后自动移除
    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease-out';
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  /**
   * 关闭对话框
   */
  closeDialog() {
    const dialog = document.getElementById('comfyui-task-dialog');
    if (dialog) {
      dialog.remove();
    }
  }

  /**
   * 清理资源
   */
  destroy() {
    if (this.monitor) {
      this.monitor.clearAll();
    }
    this.statusElement = null;
    this.progressElement = null;
  }

  /**
   * 获取任务数据
   */
  getTaskData(taskId) {
    if (this.monitor) {
      return this.monitor.getTaskData(taskId);
    }
    return null;
  }

  /**
   * 获取所有任务
   */
  getAllTasks() {
    if (this.monitor) {
      return this.monitor.getAllTasks();
    }
    return new Map();
  }
}

// 导出为全局对象
if (typeof window !== 'undefined') {
  window.TaskProgressIntegration = TaskProgressIntegration;
}
