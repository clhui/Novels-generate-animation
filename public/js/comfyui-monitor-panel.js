/**
 * ComfyUI监控面板模块
 * 提供实时显示ComfyUI运行状态和任务进度的UI面板
 */

class ComfyUIMonitorPanel extends EventTarget {
    constructor() {
        super();
        this.backendWS = null; // 后端 WebSocket 连接（统一的进度监听服务）
        this.isConnected = false;
        this.isConnecting = false; // 防止重复连接
        this.currentTasks = new Map(); // 存储当前任务的进度信息
        this.monitorInterval = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        // 从 localStorage 读取保存的地址，默认为 127.0.0.1:8188
        this.comfyUIHost = localStorage.getItem('comfyUIHost') || '127.0.0.1:8188';
        
        // 工作流执行追踪
        this.currentPromptId = null; // 当前执行的promptId
        this.executedNodeIds = []; // 已执行的节点ID数组
        this.totalNodes = 0; // 工作流的总节点数
        this.currentlyExecuting = null; // 当前正在执行的节点ID
        
        this.init();
    }

    /**
     * 初始化面板
     */
    init() {
        // 动态加载 ComfyUIProgressListener 库
        if (typeof ComfyUIProgressListener === 'undefined') {
            const script = document.createElement('script');
            script.src = '/js/comfyui-progress-listener.js';
            document.head.appendChild(script);
        }
        
        this.createPanelHTML();
        this.attachEventListeners();
        this.log('面板初始化完成', 'info');
    }

    /**
     * 创建面板HTML结构
     */
    createPanelHTML() {
        const panelHTML = `
            <!-- ComfyUI监控面板 -->
            <div id="comfyuiMonitorPanel" class="comfyui-monitor-panel">
                <!-- 设置面板 -->
                <div class="settings-panel" id="settingsPanel" style="display: none;">
                    <div class="settings-content">
                        <h4>ComfyUI 服务器设置</h4>
                        <div class="form-group">
                            <label>服务器地址</label>
                            <div style="display: flex; gap: 0.5rem;">
                                <input type="text" id="comfyUIHostInput" placeholder="例如: 127.0.0.1:8188" style="flex: 1; padding: 8px; border: 1px solid #ddd; border-radius: 4px; font-size: 0.9rem;">
                                <button class="btn-small" onclick="window.comfyUIMonitorPanel.testConnection()">测试</button>
                            </div>
                            <small style="color: #666; margin-top: 0.3rem; display: block;">请输入ComfyUI服务器的IP地址和端口，如本地可用127.0.0.1:8188</small>
                        </div>
                        <div style="display: flex; gap: 0.8rem; margin-top: 1rem;">
                            <button class="btn-small btn-primary" onclick="window.comfyUIMonitorPanel.saveSettings()">保存</button>
                            <button class="btn-small" onclick="window.comfyUIMonitorPanel.cancelSettings()">取消</button>
                        </div>
                    </div>
                </div>

                <!-- 面板内容：3行布局 -->
                <div class="panel-content">
                    <!-- 第一行：资源监控 + 状态 -->
                    <div class="monitor-row first-row">
                        <div class="monitor-mini-item">
                            <div class="progress-bar-mini">
                                <div class="progress-fill" id="cpuProgress" style="width: 0%"></div>
                                <div class="progress-label">CPU</div>
                                <div class="progress-value" id="cpuValue">--</div>
                            </div>
                        </div>
                        <div class="monitor-mini-item">
                            <div class="progress-bar-mini">
                                <div class="progress-fill" id="ramProgress" style="width: 0%"></div>
                                <div class="progress-label">RAM</div>
                                <div class="progress-value" id="ramValue">--</div>
                            </div>
                        </div>
                        <div class="monitor-mini-item">
                            <div class="progress-bar-mini">
                                <div class="progress-fill" id="vramProgress" style="width: 0%"></div>
                                <div class="progress-label">VRAM</div>
                                <div class="progress-value" id="vramValue">--</div>
                            </div>
                        </div>
                        <div class="monitor-mini-item">
                            <div class="progress-bar-mini">
                                <div class="progress-fill" id="gpuTempBar" style="width: 0%; background: linear-gradient(90deg, #4caf50, #ff9800, #f44336);"></div>
                                <div class="progress-label">GPU温</div>
                                <div class="progress-value" id="gpuTempValue">--°C</div>
                            </div>
                        </div>
                        <!-- 连接按钮和状态 -->
                        <div class="status-section">
                            <div class="status-indicator" id="statusIndicator">
                                <span class="status-dot disconnected"></span>
                                <span class="status-text">未连</span>
                            </div>
                            <button class="btn-icon" id="connectBtn" title="连接">🔗</button>
                            <button class="btn-icon btn-disconnect" id="disconnectBtn" title="断开" style="display: none;">✕</button>
                            <button class="btn-icon" id="settingsBtn" title="设置">⚙️</button>
                        </div>
                    </div>

                    <!-- 第二行：当前任务 -->
                    <div class="monitor-row second-row">
                        <div class="row-label"⍟⏣</div>
                        <div id="tasksContainer" class="tasks-container-compact">
                            <div class="empty-tasks-compact">暂无任务</div>
                        </div>
                    </div>

                    <!-- 第三行：工作流进度 -->
                    <div class="monitor-row third-row">
                        <div class="row-label">📈</div>
                        <div class="workflow-progress-compact" id="workflowProgressSection">
                            <div class="progress-bar-workflow">
                                <div class="progress-fill" id="workflowProgressBar" style="width: 0%; background: linear-gradient(90deg, #4caf50, #8bc34a);"></div>
                                <span class="progress-text-workflow" id="progressStats">0/0</span>
                            </div>
                            <div class="progress-bar-workflow">
                                <div class="progress-fill" id="samplerProgressBar" style="width: 0%; background: linear-gradient(90deg, #667eea, #764ba2);"></div>
                                <span class="progress-text-workflow" id="samplerStats">采样 0/0</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 面板浮动按钮 -->
            <div id="panelToggleBtn" class="panel-toggle-btn" title="打开ComfyUI监控">
                <span>🤖</span>
            </div>
        `;

        // 添加样式
        const styleHTML = `
            <style>
                /* ComfyUI监控面板样式 */
                .panel-toggle-btn {
                    position: fixed;
                    bottom: 100px;
                    left: 20px;
                    width: 50px;
                    height: 50px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    font-size: 1.5rem;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
                    transition: all 0.3s ease;
                    z-index: 10000;
                }

                .panel-toggle-btn:hover {
                    transform: scale(1.1);
                    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.3);
                }

                .comfyui-monitor-panel {
                    position: fixed;
                    bottom: 0;
                    left: 0;
                    right: 0;
                    width: 100%;
                    height: 80px;
                    background: white;
                    box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.1);
                    z-index: 9999;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                    border-top: 2px solid #e0e0e0;
                    transition: height 0.4s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.4s ease;
                }

                .comfyui-monitor-panel.collapsed {
                    height: 0;
                    overflow: hidden;
                    box-shadow: none;
                }

                .status-indicator {
                    display: flex !important;
                    align-items: center;
                    gap: 0.15rem;
                    font-size: 0.6rem;
                    background: transparent !important;
                    padding: 0;
                    border-radius: 0;
                    white-space: nowrap;
                    flex-shrink: 0;
                }
                
                .status-dot {
                    width: 4px;
                    height: 4px;
                    border-radius: 50%;
                    animation: pulse 2s infinite;
                    display: inline-block !important;
                }
                
                .status-text {
                    display: inline-block !important;
                    color: white !important;
                }

                .status-dot.connected {
                    background: #4caf50;
                }

                .status-dot.disconnected {
                    background: #f44336;
                    animation: none;
                }

                .status-dot.connecting {
                    background: #ff9800;
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }

                .header-right {
                    display: flex;
                    gap: 0.5rem;
                }

                .panel-btn {
                    background: rgba(255, 255, 255, 0.2);
                    color: white;
                    border: none;
                    padding: 6px 10px;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 1rem;
                    transition: all 0.3s ease;
                }

                .panel-btn:hover {
                    background: rgba(255, 255, 255, 0.3);
                }

                .btn-control-header {
                    background: rgba(255, 255, 255, 0.25);
                    color: white;
                    border: none;
                    padding: 4px 8px;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 0.9rem;
                    transition: all 0.3s ease;
                    white-space: nowrap;
                    flex-shrink: 0;
                }

                .btn-control-header:hover {
                    background: rgba(255, 255, 255, 0.35);
                }

                .btn-control-header:active {
                    background: rgba(255, 255, 255, 0.4);
                }

                .btn-icon {
                    background: transparent;
                    color: #333;
                    border: none;
                    padding: 0;
                    border-radius: 3px;
                    cursor: pointer;
                    font-size: 0.75rem;
                    transition: all 0.2s ease;
                    white-space: nowrap;
                    flex-shrink: 0;
                    line-height: 1;
                }

                .btn-icon:hover {
                    background: #f0f0f0;
                }

                .btn-icon:active {
                    background: #e0e0e0;
                }

                .settings-panel {
                    background: #f9f9f9;
                    border-bottom: 1px solid #ddd;
                    max-height: 300px;
                    overflow-y: auto;
                }

                .settings-content {
                    padding: 1rem;
                }

                .settings-content h4 {
                    margin: 0 0 1rem 0;
                    color: #333;
                    font-size: 0.95rem;
                }

                .form-group {
                    margin-bottom: 1rem;
                }

                .form-group label {
                    display: block;
                    font-size: 0.85rem;
                    font-weight: 600;
                    color: #333;
                    margin-bottom: 0.5rem;
                }

                .btn-small {
                    padding: 6px 12px;
                    border: 1px solid #ddd;
                    background: white;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 0.85rem;
                    transition: all 0.3s ease;
                }

                .btn-small:hover {
                    background: #f0f0f0;
                }

                .btn-small.btn-primary {
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border: none;
                }

                .btn-small.btn-primary:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
                }

                .panel-content {
                    flex: 1;
                    overflow: hidden;
                    padding: 0.25rem 0.4rem;
                    display: flex;
                    flex-direction: column;
                    gap: 0.15rem;
                    align-items: stretch;
                }

                .monitor-row {
                    display: flex;
                    gap: 0.3rem;
                    align-items: center;
                    flex: 1;
                    min-height: 0;
                    overflow: hidden;
                }

                .monitor-row.first-row {
                    flex: 1.2;
                    gap: 0.2rem;
                }

                .monitor-row.second-row {
                    flex: 0.8;
                }

                .monitor-row.third-row {
                    flex: 1.2;
                }

                .row-label {
                    font-size: 0.75rem;
                    font-weight: bold;
                    flex-shrink: 0;
                    min-width: 12px;
                }

                .status-section {
                    display: flex;
                    gap: 0.2rem;
                    align-items: center;
                    flex-shrink: 0;
                    padding: 0 0.2rem;
                    border-left: 1px solid #e0e0e0;
                    padding-left: 0.4rem;
                }

                .monitor-section {
                    padding: 0.6rem 0.8rem;
                    border-bottom: 1px solid #f0f0f0;
                }

                .monitor-section h4 {
                    margin: 0 0 0.5rem 0;
                    color: #333;
                    font-size: 0.8rem;
                }

                .monitor-section-horizontal {
                    flex: 1;
                    display: flex;
                    gap: 0.4rem;
                    min-width: 0;
                    overflow: hidden;
                }

                .monitor-section-horizontal.left-section {
                    flex: 2;
                }

                .monitor-section-horizontal.right-section {
                    flex: 1;
                    border-left: 1px solid #e0e0e0;
                    padding-left: 0.6rem;
                }

                .workflow-progress-compact {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 0.2rem;
                    align-items: center;
                    min-width: 0;
                }

                .progress-bar-workflow {
                    flex: 1;
                    width: 100%;
                    height: 16px;
                    background: #e0e0e0;
                    border-radius: 2px;
                    overflow: hidden;
                    min-width: 0;
                    position: relative;
                    display: flex;
                    align-items: center;
                    padding: 0 1px;
                    box-sizing: border-box;
                }

                .progress-text-workflow {
                    font-size: 0.65rem;
                    color: #fff;
                    white-space: nowrap;
                    position: absolute;
                    z-index: 2;
                    right: 1px;
                    background: rgba(0, 0, 0, 0.4);
                    padding: 0 1px;
                    border-radius: 2px;
                    font-weight: 600;
                }

                .log-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }

                .log-header h4 {
                    margin: 0;
                    color: #333;
                    font-size: 0.95rem;
                }

                .monitor-grid {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 0.6rem;
                }

                .monitor-mini-item {
                    display: flex;
                    flex-direction: column;
                    gap: 0.05rem;
                    flex: 1;
                    min-width: 0;
                }

                .progress-bar-mini {
                    width: 100%;
                    height: 14px;
                    background: #e0e0e0;
                    border-radius: 2px;
                    overflow: hidden;
                    margin-bottom: 0;
                    position: relative;
                    display: flex;
                    align-items: center;
                    padding: 0 2px;
                    box-sizing: border-box;
                }

                .progress-fill {
                    position: absolute;
                    left: 0;
                    height: 100%;
                    background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
                    transition: width 0.3s ease;
                    z-index: 1;
                }

                .progress-label {
                    font-size: 0.55rem;
                    color: #fff;
                    font-weight: 700;
                    white-space: nowrap;
                    z-index: 2;
                    margin-right: 1px;
                }

                .progress-value {
                    font-size: 0.55rem;
                    color: #000;
                    font-weight: 700;
                    white-space: nowrap;
                    z-index: 2;
                    margin-left: auto;
                }

                .monitor-item {
                    background: #f9f9f9;
                    padding: 0.4rem;
                    border-radius: 4px;
                }

                .monitor-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 0.2rem;
                }

                .monitor-item label {
                    display: inline;
                    font-size: 0.7rem;
                    color: #666;
                    font-weight: 600;
                    margin: 0;
                }

                .monitor-item .monitor-header span {
                    display: inline;
                    font-size: 0.75rem;
                    color: #333;
                    font-weight: 600;
                    margin: 0;
                }

                .progress-bar {
                    width: 100%;
                    height: 4px;
                    background: #e0e0e0;
                    border-radius: 2px;
                    overflow: hidden;
                    margin-bottom: 0;
                }

                .progress-fill {
                    height: 100%;
                    background: linear-gradient(90deg, #667eea 0%, #764ba2 100%);
                    transition: width 0.3s ease;
                }

                .gpu-temp-container {
                    display: flex;
                    flex-direction: column;
                    gap: 0rem;
                }

                .gpu-temp-value {
                    text-align: left;
                    font-weight: 600;
                    color: #333;
                    font-size: 0.9rem;
                    display: none;
                }

                .monitor-value {
                    background: #f9f9f9;
                    padding: 0.8rem;
                    border-radius: 6px;
                    text-align: center;
                    font-weight: 600;
                    color: #333;
                }

                .gpu-gauge-container {
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    height: 90px;
                    background: #f9f9f9;
                    border-radius: 6px;
                }

                .gpu-gauge {
                    width: 80px;
                    height: 80px;
                    filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
                }

                #gpuGaugeProgress {
                    transition: stroke-dasharray 0.5s ease;
                }

                #gpuTempValue {
                    font-family: 'Arial', sans-serif;
                }

                #gpuGaugeNeedle {
                    transition: transform 0.5s ease;
                    transform-origin: 60px 60px;
                }

                .sampler-info {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 1rem;
                }

                .sampler-step {
                    background: #f9f9f9;
                    padding: 0.8rem;
                    border-radius: 6px;
                    text-align: center;
                }

                .sampler-step label {
                    display: block;
                    font-size: 0.75rem;
                    color: #999;
                    margin-bottom: 0.5rem;
                    font-weight: 600;
                }

                .workflow-progress {
                    background: #f9f9f9;
                    padding: 0.8rem;
                    border-radius: 6px;
                }

                .workflow-progress-container {
                    background: #f9f9f9;
                    padding: 0.8rem;
                    border-radius: 6px;
                }

                .dual-progress-bar {
                    position: relative;
                    width: 100%;
                    height: 40px;
                    background: #e0e0e0;
                    border-radius: 4px;
                    overflow: hidden;
                    margin-bottom: 0.5rem;
                }

                .progress-layer {
                    position: absolute;
                    left: 0;
                    width: 100%;
                    height: 50%;
                    top: 0;
                }

                .progress-layer.steps-layer {
                    top: 50%;
                }

                .progress-bar-fill {
                    height: 100%;
                    width: 0%;
                    background: linear-gradient(90deg, #4caf50, #8bc34a);
                    transition: width 0.3s ease;
                }

                .progress-text-overlay {
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-size: 0.9rem;
                    font-weight: 600;
                    z-index: 10;
                    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
                }

                .progress-info {
                    font-size: 0.9rem;
                    color: #666;
                    margin-bottom: 0.5rem;
                }

                .tasks-container {
                    display: flex;
                    flex-direction: column;
                    gap: 0.4rem;
                    max-height: 150px;
                    overflow-y: auto;
                }

                .empty-tasks {
                    text-align: center;
                    color: #999;
                    padding: 0.5rem;
                    font-size: 0.8rem;
                }

                .tasks-container-compact {
                    display: flex;
                    flex-direction: column;
                    gap: 0.05rem;
                    width: 100%;
                    overflow: hidden;
                }

                .empty-tasks-compact {
                    text-align: left;
                    color: #999;
                    padding: 0;
                    font-size: 0.6rem;
                    line-height: 1.2;
                }

                .task-item-compact {
                    background: transparent;
                    padding: 0;
                    border: none;
                    font-size: 0.6rem;
                    line-height: 1.1;
                    color: #333;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                .task-item-compact .task-id {
                    font-size: 0.55rem;
                    color: #999;
                }

                .task-item-compact .task-status {
                    font-size: 0.6rem;
                    color: #667eea;
                }

                .task-item {
                    background: #f9f9f9;
                    padding: 0.5rem;
                    border-radius: 4px;
                    border-left: 3px solid #667eea;
                }

                .task-id {
                    font-size: 0.7rem;
                    color: #666;
                    margin-bottom: 0.2rem;
                    word-break: break-all;
                }

                .task-progress {
                    margin: 0.3rem 0;
                }

                .task-progress-bar {
                    width: 100%;
                    height: 20px;
                    background: #e0e0e0;
                    border-radius: 2px;
                    overflow: hidden;
                    margin-bottom: 0.2rem;
                    display: flex;
                    align-items: center;
                }

                .task-progress-fill {
                    height: 100%;
                    background: #4caf50;
                    transition: width 0.3s ease;
                }

                .task-status {
                    font-size: 0.7rem;
                    color: #666;
                }

                .task-node {
                    font-size: 0.7rem;
                    color: #667eea;
                    margin-top: 0.2rem;
                }

                .control-section {
                    padding: 1rem;
                    border-bottom: 1px solid #f0f0f0;
                    display: flex;
                    gap: 0.8rem;
                    flex-shrink: 0;
                }

                .btn-control {
                    flex: 1;
                    padding: 10px;
                    border: none;
                    border-radius: 5px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    cursor: pointer;
                    font-size: 0.9rem;
                    transition: all 0.3s ease;
                }

                .btn-control:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
                }

                .btn-control.btn-disconnect {
                    background: #f44336;
                }

                .btn-control.btn-disconnect:hover {
                    background: #d32f2f;
                    box-shadow: 0 4px 12px rgba(244, 67, 54, 0.4);
                }

                .log-box {
                    background: #f5f5f5;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    padding: 0.8rem;
                    max-height: 150px;
                    overflow-y: auto;
                    font-family: 'Courier New', monospace;
                    font-size: 0.75rem;
                }

                .log-item {
                    margin-bottom: 4px;
                    padding: 2px 4px;
                    word-break: break-word;
                }

                .log-item.info {
                    color: #1976d2;
                }

                .log-item.success {
                    color: #4caf50;
                }

                .log-item.warning {
                    color: #ff9800;
                }

                .log-item.error {
                    color: #f44336;
                }

                /* 滚动条样式 */
                .log-box::-webkit-scrollbar,
                .tasks-container::-webkit-scrollbar {
                    width: 6px;
                }

                .log-box::-webkit-scrollbar-track,
                .tasks-container::-webkit-scrollbar-track {
                    background: #f1f1f1;
                }

                .log-box::-webkit-scrollbar-thumb,
                .tasks-container::-webkit-scrollbar-thumb {
                    background: #ccc;
                    border-radius: 3px;
                }

                .log-box::-webkit-scrollbar-thumb:hover,
                .tasks-container::-webkit-scrollbar-thumb:hover {
                    background: #aaa;
                }
            </style>
        `;

        // 插入样式和HTML到页面
        const styleElement = document.createElement('div');
        styleElement.innerHTML = styleHTML;
        document.head.appendChild(styleElement);

        const panelElement = document.createElement('div');
        panelElement.innerHTML = panelHTML;
        document.body.appendChild(panelElement);

        // 更新面板结构
        this.panel = document.getElementById('comfyuiMonitorPanel');
        this.panelToggleBtn = document.getElementById('panelToggleBtn');
        this.logBox = null; // 已移除日志方案
    }

    /**
     * 绑定事件监听器
     */
    attachEventListeners() {
        // 浮动按钮 - 打开面板
        this.panelToggleBtn.addEventListener('click', () => this.togglePanel());

        // 设置按钮
        document.getElementById('settingsBtn').addEventListener('click', () => this.toggleSettings());

        // 连接按钮
        document.getElementById('connectBtn').addEventListener('click', () => this.connect());

        // 断开按钮
        document.getElementById('disconnectBtn').addEventListener('click', () => this.disconnect());

        // 最小化按钮（已移除）
        // document.getElementById('toggleBtn').addEventListener('click', () => this.togglePanel());

        // 初始化ComfyUI地址输入框
        document.getElementById('comfyUIHostInput').value = this.comfyUIHost;
    }

    /**
     * 打开/关闭设置面板
     */
    toggleSettings() {
        const settingsPanel = document.getElementById('settingsPanel');
        settingsPanel.style.display = settingsPanel.style.display === 'none' ? 'block' : 'none';
    }

    /**
     * 保存设置
     */
    saveSettings() {
        const newHost = document.getElementById('comfyUIHostInput').value.trim();
        if (!newHost) {
            this.log('服务器地址不能为空', 'warning');
            return;
        }
        this.comfyUIHost = newHost;
        localStorage.setItem('comfyUIHost', newHost);
        this.log(`✅ 已保存服务器地址: ${newHost}`, 'success');
        this.toggleSettings();
    }

    /**
     * 取消设置
     */
    cancelSettings() {
        document.getElementById('comfyUIHostInput').value = this.comfyUIHost;
        this.toggleSettings();
    }

    /**
     * 测试连接
     */
    testConnection() {
        const testHost = document.getElementById('comfyUIHostInput').value.trim();
        if (!testHost) {
            this.log('请输入服务器地址', 'warning');
            return;
        }
        // 正实测试不再是直接与ComfyUI连接，转而是是ComfyUI会自动连接此地址
        this.log(`已保存服务器地址: ${testHost} (后端会自动连接)`, 'success');
    }

    /**
     * 打开/关闭面板
     */
    togglePanel() {
        this.panel.classList.toggle('collapsed');
    }

    /**
     * 连接ComfyUI WebSocket
     */
    connect() {
        if (this.isConnected) {
            this.log('已连接，请勿重复连接', 'warning');
            return;
        }
        
        if (this.isConnecting) {
            this.log('正在连接中，请勿重复调用', 'warning');
            return;
        }

        this.isConnecting = true; // 设置为正在连接
        this.log('正在连接ComfyUI WebSocket...', 'info');
        this.updateStatus('connecting');

        // 优先尝试通过后台代理连接（避免CORS问题）
        this.connectThroughProxy();
    }

    /**
     * 通过后台代理连接ComfyUI
     */
    connectThroughProxy() {
        try {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${window.location.host}/ws-progress`;
            
            this.log(`通过后台代理连接: ${wsUrl}`, 'info');
            
            // 需要等待 ComfyUIProgressListener 加载
            const checkAndConnect = () => {
                if (typeof ComfyUIProgressListener === 'undefined') {
                    this.log('⏳ 正在等待 ComfyUIProgressListener 加载...', 'info');
                    setTimeout(checkAndConnect, 100);
                    return;
                }
                
                this.log('✅ ComfyUIProgressListener 已加载，开始创建实例...', 'info');
                
                // 使用新的 ComfyUIProgressListener
                this.backendWS = new ComfyUIProgressListener({
                    serverUrl: wsUrl,
                    autoReconnect: true,
                    maxReconnectAttempts: 5
                });
                
                this.log('🎯 ComfyUIProgressListener 实例已创建，URL: ' + wsUrl, 'info');
                
                let connectionTimeout = null;
                let connectionSuccess = false;
                
                // 设置事件监听
                this.backendWS.on('connected', () => {
                    connectionSuccess = true;
                    clearTimeout(connectionTimeout);
                    this.isConnected = true;
                    this.isConnecting = false; // 重置正在连接标签
                    this.log('✅ 已连接到后台进度监听服务', 'success');
                    this.updateStatus('connected');
                    this.toggleConnectButtons();
                    this.startMonitoring();
                    // 请求连接到 ComfyUI
                    this.backendWS.requestConnectComfyUI(`http://${this.comfyUIHost}`);
                });
                
                this.backendWS.on('disconnected', () => {
                    this.log('⚠️  后台进度监听服务已断开', 'warning');
                });
                
                this.backendWS.on('execution_start', (data) => {
                    this.handleComfyUIMessage({
                        type: 'execution_start',
                        prompt_id: data.promptId,
                        data: data.data
                    });
                });
                
                this.backendWS.on('executing', (data) => {
                    this.handleComfyUIMessage({
                        type: 'executing',
                        prompt_id: data.promptId,
                        node: data.data?.node,
                        data: data.data
                    });
                });
                
                this.backendWS.on('progress', (data) => {
                    this.handleComfyUIMessage({
                        type: 'progress',
                        prompt_id: data.promptId,
                        value: data.data?.value,
                        max: data.data?.max,
                        data: data.data
                    });
                });
                
                this.backendWS.on('execution_success', (data) => {
                    this.handleComfyUIMessage({
                        type: 'execution_success',
                        prompt_id: data.promptId,
                        data: data.data
                    });
                });
                
                this.backendWS.on('execution_error', (data) => {
                    this.handleComfyUIMessage({
                        type: 'execution_error',
                        prompt_id: data.promptId,
                        data: data.data
                    });
                });
                
                this.backendWS.on('executed', (data) => {
                    this.handleComfyUIMessage({
                        type: 'executed',
                        prompt_id: data.promptId,
                        data: data.data
                    });
                });
                
                this.backendWS.on('execution_cached', (data) => {
                    this.handleComfyUIMessage({
                        type: 'execution_cached',
                        prompt_id: data.promptId,
                        data: data.data
                    });
                });
                
                this.backendWS.on('execution_interrupted', (data) => {
                    this.handleComfyUIMessage({
                        type: 'execution_interrupted',
                        prompt_id: data.promptId,
                        data: data.data
                    });
                });
                
                this.backendWS.on('progress_state', (data) => {
                    // data 结构来自 ComfyUIProgressListener.emit('progress_state', {...})
                    // 包含: type, promptId, data, timestamp
                    // 其中 data 对象包含: prompt_id, nodes, totalNodeCount, allNodes 等
                    this.handleComfyUIMessage({
                        type: 'progress_state',
                        prompt_id: data.promptId,
                        data: data.data    // data.data 是完整的 progress_state 数据
                    });
                });
                
                this.backendWS.on('status', (data) => {
                    this.handleComfyUIMessage({
                        type: 'status',
                        data: data.data
                    });
                });
                
                this.backendWS.on('graphChanged', (data) => {
                    this.handleComfyUIMessage({
                        type: 'graphChanged',
                        data: data.data
                    });
                });
                
                this.backendWS.on('promptQueued', (data) => {
                    this.handleComfyUIMessage({
                        type: 'promptQueued',
                        data: data.data
                    });
                });
                
                this.backendWS.on('logs', (data) => {
                    this.handleComfyUIMessage({
                        type: 'logs',
                        data: data.data
                    });
                });
                
                this.backendWS.on('progress_text', (data) => {
                    this.handleComfyUIMessage({
                        type: 'progress_text',
                        data: data.data
                    });
                });
                
                this.backendWS.on('b_preview', (data) => {
                    this.handleComfyUIMessage({
                        type: 'b_preview',
                        data: data.data
                    });
                });
                
                this.backendWS.on('b_preview_with_metadata', (data) => {
                    this.handleComfyUIMessage({
                        type: 'b_preview_with_metadata',
                        data: data.data
                    });
                });
                
                this.backendWS.on('feature_flags', (data) => {
                    this.handleComfyUIMessage({
                        type: 'feature_flags',
                        data: data.data
                    });
                });
                
                this.backendWS.on('crystools.monitor', (data) => {
                    this.handleComfyUIMessage({
                        type: 'crystools.monitor',
                        data: data.data
                    });
                });
                
                // 设置超时回退到直连
                connectionTimeout = setTimeout(() => {
                    if (!connectionSuccess) {
                        this.log('❌ 后台进度监听服务连接超时(5秒),尝试直连ComfyUI...', 'warning');
                        this.isConnecting = false; // 超时时重置isConnecting
                        if (this.backendWS) {
                            this.backendWS.disconnect();
                        }
                        this.connectDirectly();
                    }
                }, 5000);
                
                // 连接到 WebSocket
                this.log('🔌 即将调用 backendWS.connect() 方法打开 WebSocket...', 'info');
                this.backendWS.connect();
                this.log('✔️ connect() 方法已调用,WebSocket 应该开始连接...', 'info');
            };
            
            checkAndConnect();

        } catch (error) {
            this.log(`后台连接失败: ${error.message}`, 'error');
            this.isConnecting = false; // 异常时重置isConnecting
            this.updateStatus('disconnected');
        }
    }

    /**
     * 断开WebSocket连接
     */
    disconnect() {
        if (this.backendWS) {
            this.backendWS.disconnect();
            this.isConnected = false;
            this.isConnecting = false; // 断开时也要重置isConnecting
            this.log('已断开连接', 'info');
            this.updateStatus('disconnected');
            this.toggleConnectButtons();
        }
    }

    /**
     * 发送自定义事件
     * @param {string} type - 事件类型
     * @param {*} detail - 事件数据
     */
    dispatchCustomEvent(type, detail = null) {
        const event = new CustomEvent(type, { detail });
        this.dispatchEvent(event);
    }

    /**
     * 处理ComfyUI消息
     * 参考官方实现: https://github.com/comfyorg/ComfyUI/blob/master/web/scripts/app.js (L453-L576)
     */
    handleComfyUIMessage(message) {
        // 调试:打印所有接收到的消息类型（过滤crystools.monitor）
        if (!['crystools.monitor'].includes(message.type)) {
            console.log('📨 ComfyUI消息:', message.type, message);
        }
        
        if (message.type === 'crystools.monitor') {
            // 系统监控信息（CPU、内存、GPU等）
            this.updateSystemMonitor(message.data);
        } else if (message.type === 'status') {
            // 服务器状态消息（sid、status等）
            this.dispatchCustomEvent('status', message.data);
        } else if (message.type === 'executing') {
            const promptId = message.prompt_id || message.data?.prompt_id;
            const node = message.node || message.data?.node;
            
            // 追踪工作流执行
            if (promptId !== this.currentPromptId) {
                // 新的任务开始
                this.currentPromptId = promptId;
                this.executedNodeIds = [];
                this.currentlyExecuting = node;
            } else if (node && !this.executedNodeIds.includes(node) && this.currentlyExecuting !== node) {
                // 不是第一次执行这个节点，且节点ID不相同，需要先保存前一个节点
                if (this.currentlyExecuting && !this.executedNodeIds.includes(this.currentlyExecuting)) {
                    this.executedNodeIds.push(this.currentlyExecuting);
                }
            }
            this.currentlyExecuting = node;
            
            this.updateTaskProgress(promptId, {
                node: node,
                status: 'executing'
            });
            // 更新工作流进度
            this.updateWorkflowProgress();
            // 发送执行节点事件
            this.dispatchCustomEvent('executing', { promptId, node });
        } else if (message.type === 'progress') {
            // 采样器进度
            const promptId = message.prompt_id || message.data?.prompt_id;
            const progressData = message.data?.data || message.data;
            const value = progressData?.value !== undefined ? progressData.value : message.value;
            const max = progressData?.max !== undefined ? progressData.max : message.max;
            const nodeId = progressData?.node || message.data?.node || message.node;
            
            this.log(`📊 progress 消息 - value: ${value}, max: ${max}, node: ${nodeId}`, 'debug');
            
            if (value !== undefined && max !== undefined) {
                this.updateSamplerProgress(value, max, promptId);
                // 发送进度事件
                this.dispatchCustomEvent('progress', {
                    promptId,
                    value: value,
                    max: max,
                    percentage: (value / max * 100).toFixed(1)
                });
            }
            if (promptId) {
                this.updateTaskProgress(promptId, {
                    progress: {
                        value: value || 0,
                        max: max || 1
                    },
                    status: 'in_progress'
                });
            }
        } else if (message.type === 'progress_state') {
            // 进度状态更新 - 基于节点状态更新进度显示
            const promptId = message.prompt_id || message.data?.prompt_id;
            
            // 正常情况下 message.data 已经是完整的数据（不册需要 message.data?.data）
            const progressData = message.data;
            
            this.log(`📊 progress_state 原始消息类型: ${message.type}`, 'debug');
            this.log(`📊 message 的键: ${Object.keys(message).join(',')}`, 'debug');
            this.log(`📊 message.data 的键: ${message.data ? Object.keys(message.data).join(',') : 'undefined'}`, 'debug');
            
            // 从后端获取的总节点数和节点数组
            const totalNodeCount = message.data?.totalNodeCount;
            const allNodes = message.data?.allNodes;
            
            this.log(`📊 提取的 totalNodeCount: ${totalNodeCount}, allNodes.length: ${allNodes ? allNodes.length : 'undefined'}`, 'debug');
            if (allNodes) {
                this.log(`📊 allNodes 内容: ${JSON.stringify(allNodes)}`, 'debug');
            }
            
            if (totalNodeCount && this.totalNodes === 0) {
                // 后端已经通过 history 接口获取了总节点数
                this.totalNodes = totalNodeCount;
                this.log(`📊 从后端获取总节点数: ${this.totalNodes}`, 'debug');
                
                // 如果后端提供了所有节点数组，可以直接使用
                if (allNodes && Array.isArray(allNodes)) {
                    this.log(`📊 从后端获取所有节点: ${allNodes.join(',')}`, 'debug');
                }
            }
            
            if (progressData && progressData.nodes) {
                // 根据 progress_state 消息中的节点状态信息计算进度
                const nodes = progressData.nodes;
                const nodeIds = Object.keys(nodes);
                
                this.log(`📊 progress_state 中的节点数: ${nodeIds.length}, 节点ID: ${nodeIds.join(',')}`, 'debug');
                
                // 统计当前消息中已完成和正在执行的节点
                let currentExecutingNode = null;
                
                for (const nodeId of nodeIds) {
                    const nodeState = nodes[nodeId];
                    // 只在这个节点状态为 'finished' 且尚未记录时，才标记为已完成
                    if (nodeState.state === 'finished' && !this.executedNodeIds.includes(nodeId)) {
                        this.executedNodeIds.push(nodeId);
                        this.log(`📊 标记节点 ${nodeId} 为已完成`, 'debug');
                    } else if (nodeState.state === 'running') {
                        currentExecutingNode = nodeId;
                    }
                }
                
                // 更新当前执行的节点
                if (currentExecutingNode) {
                    this.currentlyExecuting = currentExecutingNode;
                    this.log(`🔄 当前执行节点: ${currentExecutingNode}`, 'debug');
                }
                
                // 安全检查：如果已执行节点数超过总节点数，自动更新总节点数
                // 这可能是后端提供的 totalNodeCount 不正确，或者通过 allNodes 列表更新
                if (allNodes && Array.isArray(allNodes) && allNodes.length > this.totalNodes) {
                    this.totalNodes = allNodes.length;
                    this.log(`📊 从 allNodes 更新总节点数: ${this.totalNodes}`, 'debug');
                } else if (this.executedNodeIds.length > this.totalNodes) {
                    // 如果已执行节点数超过总节点数，使用更大的值
                    this.totalNodes = Math.max(this.executedNodeIds.length, allNodes ? allNodes.length : 0);
                    this.log(`📊 已执行节点数超过总数，自动更新总节点数: ${this.totalNodes}`, 'debug');
                }
                
                this.log(`📊 已完成节点总数: ${this.executedNodeIds.length}/${this.totalNodes}`, 'debug');
                
                // 更新工作流进度显示
                this.updateWorkflowProgress();
                
                // 渲染节点执行列表 - 使用 allNodes 列表
                if (allNodes && Array.isArray(allNodes)) {
                    this.renderNodesList(allNodes, nodes, currentExecutingNode);
                    this.log(`📊 已渲染节点列表: ${allNodes.length} 个节点`, 'debug');
                }
                
                // 发送进度状态事件 - 包含正确的已完成节点数
                this.dispatchCustomEvent('progress_state', {
                    promptId,
                    totalNodes: this.totalNodes,
                    finishedNodes: this.executedNodeIds.length,  // 使用累积的已完成节点数
                    executedNodeIds: [...this.executedNodeIds],
                    allNodes: allNodes || [],             // 来自后端的完整节点数组
                    currentNode: currentExecutingNode,
                    percentage: this.totalNodes > 0 ? (this.executedNodeIds.length / this.totalNodes * 100).toFixed(1) : 0
                });
            } else {
                this.log(`⚠️  progress_state 中没有找到 nodes 数据`, 'warning');
            }
        } else if (message.type === 'executed') {
            // 节点执行完成
            const promptId = message.prompt_id || message.data?.prompt_id;
            this.updateTaskProgress(promptId, {
                node: message.node || message.data?.node,
                status: 'completed'
            });
            this.dispatchCustomEvent('executed', { promptId });
        } else if (message.type === 'execution_start') {
            const promptId = message.prompt_id || message.data?.prompt_id;
            // 初始化工作流信息
            this.currentPromptId = promptId;
            this.executedNodeIds = [];
            this.totalNodes = 0; // 稍后会拉取提示词信息来了解节点数
            this.currentlyExecuting = null;
            
            // 从后端API获取提示词信息来计算节点总数
            this.fetchPromptInfo(promptId);
            
            this.addTask(promptId, {
                status: 'starting'
            });
            this.log(`🎬 任务启动: ${promptId}`, 'info');
            // 显示工作流进度和采样器部分
            this.showWorkflowProgress();
            // 发送事件
            this.dispatchCustomEvent('execution_start', { promptId });
        } else if (message.type === 'execution_error') {
            const promptId = message.prompt_id || message.data?.prompt_id;
            this.updateTaskProgress(promptId, {
                status: 'error',
                error: message.exception_message || message.data?.exception_message
            });
            this.log(`❌ 任务错误: ${message.exception_message || message.data?.exception_message}`, 'error');
            this.hideWorkflowProgress();
            // 发送错误事件
            this.dispatchCustomEvent('execution_error', {
                promptId,
                error: message.exception_message || message.data?.exception_message
            });
        } else if (message.type === 'execution_success') {
            const promptId = message.prompt_id || message.data?.prompt_id;
            // 记录最后一个执行的节点
            if (this.currentlyExecuting && !this.executedNodeIds.includes(this.currentlyExecuting)) {
                this.executedNodeIds.push(this.currentlyExecuting);
            }
            this.log(`✅ 任务成功: ${promptId}`, 'success');
            // 更新任务为成功状态
            this.updateTaskProgress(promptId, {
                status: 'completed'
            });
            this.hideWorkflowProgress();
            // 发送成功事件
            this.dispatchCustomEvent('execution_success', { promptId });
        } else if (message.type === 'execution_cached') {
            // 使用缓存的执行结果
            const promptId = message.prompt_id || message.data?.prompt_id;
            const cachedData = message.data?.data || message.data;
            
            this.log(`⚡ 使用缓存结果: ${promptId}`, 'info');
            
            // 从 execution_cached 消息中获取缓存的节点列表
            if (cachedData && cachedData.nodes && Array.isArray(cachedData.nodes)) {
                // 缓存节点列表中的节点都是已完成的
                const cachedNodeIds = cachedData.nodes;
                this.log(`📦 缓存节点数: ${cachedNodeIds.length}, 节点ID: ${cachedNodeIds.join(',')}`, 'debug');
                
                // 更新已执行节点列表
                for (const nodeId of cachedNodeIds) {
                    if (!this.executedNodeIds.includes(nodeId)) {
                        this.executedNodeIds.push(nodeId);
                    }
                }
                
                // 如果总节点数小于缓存节点数，更新总节点数
                if (cachedNodeIds.length > this.totalNodes) {
                    this.totalNodes = cachedNodeIds.length;
                    this.log(`📊 从缓存消息更新总节点数: ${this.totalNodes}`, 'debug');
                }
                
                // 更新进度
                this.updateWorkflowProgress();
                
                // 发送缓存事件，包含节点信息
                this.dispatchCustomEvent('execution_cached', {
                    promptId,
                    cachedNodes: cachedNodeIds,
                    cachedNodeCount: cachedNodeIds.length,
                    totalNodes: this.totalNodes,
                    executedNodeIds: [...this.executedNodeIds]
                });
            } else {
                this.dispatchCustomEvent('execution_cached', { promptId });
            }
        } else if (message.type === 'execution_interrupted') {
            // 执行被中断
            const promptId = message.prompt_id || message.data?.prompt_id;
            this.updateTaskProgress(promptId, {
                status: 'interrupted'
            });
            this.log(`⛔ 执行被中断: ${promptId}`, 'warning');
            this.hideWorkflowProgress();
            this.dispatchCustomEvent('execution_interrupted', { promptId });
        } else if (message.type === 'graphChanged') {
            // 工作流图变更
            this.log('📝 工作流图已更改', 'info');
            this.dispatchCustomEvent('graphChanged', message.data);
        } else if (message.type === 'promptQueued') {
            // 提示词队列更新 - 获取节点总数
            const promptQueued = message.data?.data || message.data || {};
            const promptData = promptQueued.prompt || promptQueued;
            
            this.log(`📋 promptQueued 数据: ${JSON.stringify(promptQueued).substring(0, 150)}...`, 'debug');
            
            if (promptData && typeof promptData === 'object' && Object.keys(promptData).length > 0) {
                // 计算节点总数：提示词对象中的key个数
                this.totalNodes = Object.keys(promptData).length;
                this.log(`📋 工作流节点总数: ${this.totalNodes}`, 'debug');
            } else {
                this.log(`⚠️  promptQueued 中没有找到 prompt 数据`, 'warning');
            }
            this.dispatchCustomEvent('promptQueued', message.data);
        } else if (message.type === 'logs') {
            // 服务器日志
            if (message.data?.message) {
                this.log(`📋 服务器日志: ${message.data.message}`, 'debug');
            }
            this.dispatchCustomEvent('logs', message.data);
        } else if (message.type === 'progress_text') {
            // 进度文本消息（如采样器信息）
            const nodeId = message.data?.nodeId;
            const text = message.data?.text;
            if (nodeId && text) {
                this.log(`📍 ${nodeId}: ${text}`, 'debug');
            }
            this.dispatchCustomEvent('progress_text', message.data);
        } else if (message.type === 'b_preview') {
            // 二进制图像预览（通常是采样结果预览）
            this.log('🖼️  接收到图像预览', 'debug');
            this.dispatchCustomEvent('b_preview', message.data);
        } else if (message.type === 'b_preview_with_metadata') {
            // 带元数据的图像预览
            this.log('🖼️  接收到带元数据的图像预览', 'debug');
            this.dispatchCustomEvent('b_preview_with_metadata', message.data);
        } else if (message.type === 'feature_flags') {
            // 服务器功能标志
            this.log('🚩 接收到功能标志', 'debug');
            this.dispatchCustomEvent('feature_flags', message.data);
        } else {
            // 其他未知消息类型
            console.warn('⚠️  未知消息类型:', message.type, message);
            this.dispatchCustomEvent(message.type, message.data);
        }
    }

    /**
     * 更新系统监控信息
     */
    updateSystemMonitor(data) {
        // 调试: 打印接收到的整个数据结构
        // console.log('📈 监控数据:', data);
        
        if (data.cpu_utilization !== undefined) {
            const cpuPercent = Math.round(data.cpu_utilization);
            document.getElementById('cpuProgress').style.width = cpuPercent + '%';
            document.getElementById('cpuValue').textContent = cpuPercent + '%';
        } else {
            console.warn('⚠️  没有 cpu_utilization 数据');
        }

        if (data.ram_used_percent !== undefined) {
            const ramPercent = Math.round(data.ram_used_percent);
            document.getElementById('ramProgress').style.width = ramPercent + '%';
            document.getElementById('ramValue').textContent = ramPercent + '%';
        } else {
            console.warn('⚠️  没有 ram_used_percent 数据');
        }

        if (data.gpus && data.gpus.length > 0) {
            const gpu = data.gpus[0];
            if (gpu.vram_used_percent !== undefined) {
                const vramPercent = Math.round(gpu.vram_used_percent);
                document.getElementById('vramProgress').style.width = vramPercent + '%';
                document.getElementById('vramValue').textContent = vramPercent + '%';
            } else {
                console.warn('⚠️  没有 vram_used_percent 数据');
            }
            if (gpu.gpu_temperature !== undefined) {
                const temp = parseFloat(gpu.gpu_temperature);
                document.getElementById('gpuTempValue').textContent = Math.round(temp) + '°C';
                // 更新温度长条: 最高100度
                const maxTemp = 100;
                const percentage = Math.min(temp / maxTemp, 1);
                document.getElementById('gpuTempBar').style.width = (percentage * 100) + '%';
            } else {
                console.warn('⚠️  没有 gpu_temperature 数据');
            }
        } else {
            console.warn('⚠️  没有 gpus 数据或 gpus 为空');
        }
    }

    /**
     * 添加或更新任务
     */
    addTask(promptId, info) {
        if (!this.currentTasks.has(promptId)) {
            this.currentTasks.set(promptId, {
                id: promptId,
                progress: 0,
                node: '',
                status: 'starting'
            });
            this.renderTasks();
        }
    }

    /**
     * 更新任务进度
     */
    updateTaskProgress(promptId, info) {
        if (!this.currentTasks.has(promptId)) {
            this.addTask(promptId, {});
        }

        const task = this.currentTasks.get(promptId);
        Object.assign(task, info);

        if (info.status === 'completed' || info.status === 'error') {
            setTimeout(() => {
                this.currentTasks.delete(promptId);
                this.renderTasks();
            }, 3000);
        } else {
            this.renderTasks();
        }
    }

    /**
     * 更新采样器执行步骤
     */
    updateSamplerProgress(currentStep, totalSteps, promptId) {
        const percentage = totalSteps > 0 ? (currentStep / totalSteps) * 100 : 0;
        const samplerProgressBar = document.getElementById('samplerProgressBar');
        if (samplerProgressBar) {
            samplerProgressBar.style.width = percentage.toFixed(1) + '%';
        }
        
        // 更新采样统计信息
        const samplerStats = document.getElementById('samplerStats');
        if (samplerStats) {
            samplerStats.textContent = `采样 ${Math.round(currentStep)}/${Math.round(totalSteps)}`;
        }
    }

    /**
     * 更新工作流执行进度
     * 基于已执行节点数与总节点数的比例计算进度
     */
    updateWorkflowProgress() {
        // 计算工作流进度：已执行节点数 / 总节点数
        let percentage = 0;
        if (this.totalNodes > 0 && this.executedNodeIds.length > 0) {
            percentage = (this.executedNodeIds.length / this.totalNodes) * 100;
        }
        
        const progressBar = document.getElementById('workflowProgressBar');
        const progressStats = document.getElementById('progressStats');
        const progressText = document.getElementById('progressText');
        
        this.log(`📈 更新工作流进度: ${percentage.toFixed(1)}% (${this.executedNodeIds.length}/${this.totalNodes})`, 'debug');
        
        if (progressBar) {
            progressBar.style.width = percentage.toFixed(1) + '%';
        }
        
        if (progressStats) {
            progressStats.textContent = `${this.executedNodeIds.length}/${this.totalNodes} 节点`;
        }
        
        if (progressText) {
            progressText.textContent = `${Math.round(percentage)}% (${this.executedNodeIds.length}/${this.totalNodes})`;
        }
    }

    /**
     * 渲染节点执行列表
     * @param {Array} allNodes - 所有节点ID列表
     * @param {Object} nodes - 当前执行状态的节点对象
     * @param {string} currentlyExecuting - 当前正在执行的节点ID
     */
    renderNodesList(allNodes, nodes, currentlyExecuting) {
        const nodesList = document.getElementById('nodesList');
        if (!nodesList || !allNodes || allNodes.length === 0) {
            return;
        }

        let html = '';
        for (const nodeId of allNodes) {
            const nodeData = nodes ? nodes[nodeId] : null;
            const isFinished = nodeData && nodeData.state === 'finished';
            const isRunning = nodeData && nodeData.state === 'running';
            
            let borderColor = '#d0d0d0';
            let bgColor = '#fafafa';
            
            if (isFinished) {
                borderColor = '#4caf50';
                bgColor = '#e8f5e9';
            } else if (isRunning) {
                borderColor = '#ff9800';
                bgColor = '#fff3e0';
            } else if (this.executedNodeIds.includes(nodeId)) {
                borderColor = '#4caf50';
                bgColor = '#e8f5e9';
            }
            
            html += `<div style="display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 2px; background-color: ${bgColor}; border: 1.5px solid ${borderColor}; font-size: 0.7rem; font-weight: 600; color: #333; cursor: default;">${nodeId}</div>`;
        }
        
        nodesList.innerHTML = `<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(32px, 1fr)); gap: 0.4rem; padding: 0.5rem;">${html}</div>`;
    }

    /**
     * 显示工作流进度部分
     */
    showWorkflowProgress() {
        document.getElementById('workflowProgressSection').style.display = 'block';
        this.resetWorkflowProgress();
    }

    /**
     * 隐藏工作流进度部分
     */
    hideWorkflowProgress() {
        setTimeout(() => {
            document.getElementById('workflowProgressSection').style.display = 'none';
        }, 2000);
    }

    /**
     * 重置工作流进度
     */
    resetWorkflowProgress() {
        document.getElementById('progressText').textContent = '执行中...';
        document.getElementById('workflowProgressBar').style.width = '0%';
        document.getElementById('progressStats').textContent = '0/0 节点';
        
        const samplerStats = document.getElementById('samplerStats');
        if (samplerStats) {
            samplerStats.textContent = '采样 0/0';
        }
        
        const samplerProgressBar = document.getElementById('samplerProgressBar');
        if (samplerProgressBar) {
            samplerProgressBar.style.width = '0%';
        }
    }

    /**
     * 渲染任务列表
     */
    renderTasks() {
        const container = document.getElementById('tasksContainer');

        if (this.currentTasks.size === 0) {
            container.innerHTML = '<div class="empty-tasks-compact">暂无任务</div>';
            return;
        }

        let html = '';
        this.currentTasks.forEach((task, id) => {
            // 计算进度百分比
            let progress = 0;
            if (task.progress && task.progress.max > 0) {
                progress = ((task.progress.value / task.progress.max) * 100).toFixed(0);
            }
            
            const statusText = {
                'starting': '启动',
                'executing': '执行中',
                'in_progress': '处理中',
                'completed': '✓',
                'error': '✕'
            }[task.status] || '?';

            // 渲染任务项，包含进度条
            html += `
                <div class="task-item-compact" title="节点: ${task.node || '未知'}">
                    <div style="display: flex; align-items: center; gap: 0.3rem; width: 100%;">
                        <span class="task-status" style="flex-shrink: 0;">${statusText}</span> 
                        ${task.node ? `<span style="flex-shrink: 0; font-size: 0.5rem;">${task.node.substring(0, 15)}</span>` : ''}
                        <div style="flex: 1; min-width: 0; height: 18px; background: #e0e0e0; border-radius: 2px; overflow: hidden; display: flex; align-items: center; position: relative;">
                            <div style="height: 100%; background: linear-gradient(90deg, #667eea, #764ba2); width: ${progress}%; transition: width 0.3s ease;"></div>
                            <span style="position: absolute; left: 50%; transform: translateX(-50%); font-size: 0.7rem; font-weight: bold; color: #333; white-space: nowrap;">${progress}%</span>
                        </div>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    /**
     * 开始监控系统资源
     */
    startMonitoring() {
        this.monitorInterval = setInterval(() => {
            // 由WebSocket消息自动推送，无需轮询
        }, 5000);
    }

    /**
     * 刷新数据
     */
    refreshData() {
        if (this.isConnected) {
            this.log('已刷新数据', 'info');
        } else {
            this.log('未连接，无法刷新', 'warning');
        }
    }

    /**
     * 更新连接状态指示器
     */
    updateStatus(status) {
        const indicator = document.querySelector('.status-indicator');
        const dot = document.querySelector('.status-dot');
        const text = document.querySelector('.status-text');

        dot.className = 'status-dot ' + status;
        const statusMap = {
            'connected': '已连接',
            'disconnected': '未连接',
            'connecting': '连接中'
        };
        text.textContent = statusMap[status] || '未知';
    }

    /**
     * 切换连接/断开按钮的显示
     */
    toggleConnectButtons() {
        const connectBtn = document.getElementById('connectBtn');
        const disconnectBtn = document.getElementById('disconnectBtn');

        if (this.isConnected) {
            connectBtn.style.display = 'none';
            disconnectBtn.style.display = 'block';
        } else {
            connectBtn.style.display = 'block';
            disconnectBtn.style.display = 'none';
        }
    }

    /**
     * 添加日志
     */
    log(message, type = 'info') {
        // 日志仅打印到控制台，不显示在UI中
        console.log(`[ComfyUIMonitor] ${type.toUpperCase()}: ${message}`);
    }

    /**
     * 清空A日志
     */
    clearLogs() {
        // 桉日志程序
    }

    /**
     * 从后端API获取提示词信息
     * 用于计算节点总数
     */
    fetchPromptInfo(promptId) {
        if (!promptId) return;
        
        try {
            // 先尝试从后端 API 获取
            fetch(`/api/prompt/${promptId}`)
                .then(response => {
                    if (response.ok) {
                        return response.json();
                    }
                    // 后端无数据，尝试从 ComfyUI 直接获取
                    return this.fetchPromptFromComfyUI(promptId);
                })
                .then(data => {
                    if (data && data.success) {
                        // 从后端 API 获取的格式
                        const nodeCount = data.nodeCount || Object.keys(data.prompt).length;
                        if (nodeCount > this.totalNodes) {
                            this.totalNodes = nodeCount;
                            this.log(`📋 从后端 API 获取节点总数: ${this.totalNodes}`, 'debug');
                            this.updateWorkflowProgress();
                        }
                    } else if (data && data.prompt) {
                        // 从 ComfyUI history 获取的格式
                        const nodeCount = Object.keys(data.prompt).length;
                        if (nodeCount > this.totalNodes) {
                            this.totalNodes = nodeCount;
                            this.log(`📋 从 ComfyUI 获取节点总数: ${this.totalNodes}`, 'debug');
                            this.updateWorkflowProgress();
                        }
                    }
                })
                .catch(error => {
                    this.log(`⚠️  获取提示词失败: ${error.message}`, 'warning');
                });
        } catch (error) {
            console.warn(`⚠️  获取提示词异常: ${error.message}`);
        }
    }

    /**
     * 从后台代理获取提示词信息
     * 避免直接调用ComfyUI接口导致的CORS问题
     */
    fetchPromptFromComfyUI(promptId) {
        // 使用后台代理API接口，传递comfyUIHost参数
        const comfyuiUrl = `http://${this.comfyUIHost}` || 'http://127.0.0.1:8188';
        
        return fetch(`/api/comfyui/history/${promptId}?comfyuiUrl=${encodeURIComponent(comfyuiUrl)}`)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`后台API返回 ${response.status}`);
                }
                return response.json();
            })
            .then(result => {
                if (result.success && result.data) {
                    const historyData = result.data;
                    const promptHistory = historyData[promptId];
                    if (!promptHistory || !promptHistory.prompt) {
                        throw new Error('找不到会话数据');
                    }
                    
                    // prompt is an array: [sequence, promptId, nodeMap, ...]
                    // nodeMap is the workflow nodes object
                    const promptArray = promptHistory.prompt;
                    if (Array.isArray(promptArray) && promptArray.length >= 3) {
                        const nodeMap = promptArray[2];
                        return {
                            success: true,
                            prompt: nodeMap
                        };
                    }
                    
                    throw new Error('提示词数组格式异常');
                } else {
                    throw new Error(result.message || '后台查询失败');
                }
            })
            .catch(error => {
                this.log(`从后台获取ComfyUI提示词失败: ${error.message}`, 'warning');
                return null;
            });
    }

    /**
     * 生成唯一的clientId
     */
    generateClientId() {
        const hex = () => Math.floor(Math.random() * 16).toString(16);
        const group = (count) => Array(count).fill(0).map(hex).join('');
        return `${group(8)}-${group(4)}-${group(4)}-${group(4)}-${group(12)}`;
    }
}

// 页面加载完毕后初始化
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.comfyUIMonitorPanel = new ComfyUIMonitorPanel();
    });
} else {
    window.comfyUIMonitorPanel = new ComfyUIMonitorPanel();
}
