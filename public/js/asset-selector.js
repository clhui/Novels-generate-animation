/**
 * 资产选择器组件
 * 用于在工作流中选择和管理跨步骤的资产
 */
class AssetSelector {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      novelId: options.novelId || null,
      stepNumber: options.stepNumber || 1,
      allowMultiple: options.allowMultiple !== false,
      allowAutoSelect: options.allowAutoSelect !== false,
      onSelect: options.onSelect || (() => {}),
      onDeselect: options.onDeselect || (() => {}),
      ...options
    };

    this.selectedAssets = new Set();
    this.availableAssets = [];
    this.recommendedAssets = [];
    this.init();
  }

  /**
   * 初始化组件
   */
  async init() {
    console.log('🎨 初始化资产选择器...');
    this.render();
    await this.loadAvailableAssets();
  }

  /**
   * 加载可用资产
   */
  async loadAvailableAssets() {
    try {
      console.log(`📦 加载第${this.options.stepNumber}步的可用资产...`);

      // 加载可用资产
      const availableRes = await fetch(
        `/api/global-assets/available/${this.options.novelId}/${this.options.stepNumber}`
      );
      const availableData = await availableRes.json();
      this.availableAssets = availableData.data || [];

      // 加载推荐资产
      const recommendedRes = await fetch(
        `/api/global-assets/recommended/${this.options.novelId}/${this.options.stepNumber}?limit=10`
      );
      const recommendedData = await recommendedRes.json();
      this.recommendedAssets = recommendedData.data || [];

      // 加载该步骤的已选资产
      const selectionsRes = await fetch(
        `/api/global-assets/step-summary/${this.options.novelId}/${this.options.stepNumber}`
      );
      const selectionsData = await selectionsRes.json();
      const summary = selectionsData.data;

      if (summary && summary.selections) {
        summary.selections.forEach(sel => {
          this.selectedAssets.add(sel.assetId);
        });
      }

      this.renderAssetsList();
      console.log(`✅ 已加载${this.availableAssets.length}个可用资产`);
    } catch (error) {
      console.error('❌ 加载资产失败:', error.message);
      this.showError('加载资产失败: ' + error.message);
    }
  }

  /**
   * 渲染组件框架
   */
  render() {
    if (!this.container) {
      console.error('❌ 容器元素不存在');
      return;
    }

    this.container.innerHTML = `
      <div class="asset-selector" style="
        padding: 20px;
        background: #f5f5f5;
        border-radius: 8px;
        border: 1px solid #ddd;
      ">
        <!-- 标题栏 -->
        <div class="selector-header" style="
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          padding-bottom: 15px;
          border-bottom: 2px solid #e0e0e0;
        ">
          <h3 style="margin: 0; color: #333;">
            📦 第${this.options.stepNumber}步 - 资产选择
          </h3>
          <div style="display: flex; gap: 10px;">
            <button id="btn-auto-select" class="btn btn-primary" style="padding: 8px 16px; font-size: 0.9rem;">
              🤖 AI推荐
            </button>
            <button id="btn-clear-select" class="btn btn-secondary" style="padding: 8px 16px; font-size: 0.9rem;">
              🗑️ 清除选择
            </button>
          </div>
        </div>

        <!-- 搜索和筛选 -->
        <div class="selector-filters" style="margin-bottom: 20px;">
          <div style="display: flex; gap: 15px; flex-wrap: wrap;">
            <input 
              type="text" 
              id="search-assets"
              placeholder="搜索资产..."
              style="
                flex: 1;
                min-width: 200px;
                padding: 10px;
                border: 1px solid #ddd;
                border-radius: 4px;
                font-size: 0.9rem;
              "
            />
            <select 
              id="filter-category"
              style="
                padding: 10px;
                border: 1px solid #ddd;
                border-radius: 4px;
                font-size: 0.9rem;
                background: white;
              "
            >
              <option value="">全部分类</option>
              <option value="character">🎭 角色</option>
              <option value="scene">🎬 场景</option>
              <option value="prop">🎁 道具</option>
              <option value="music">🎵 音乐</option>
              <option value="sound">🔊 音效</option>
              <option value="video">📹 视频</option>
            </select>
          </div>
        </div>

        <!-- 标签页容器 -->
        <div class="selector-tabs" style="
          display: flex;
          gap: 10px;
          margin-bottom: 15px;
          border-bottom: 2px solid #ddd;
        ">
          <button class="tab-btn active" data-tab="available" style="
            padding: 10px 20px;
            background: none;
            border: none;
            border-bottom: 3px solid transparent;
            color: #666;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.3s;
          ">
            📋 可用资产
            <span id="count-available" style="
              display: inline-block;
              background: #e8e8ff;
              color: #5555cc;
              padding: 2px 8px;
              border-radius: 12px;
              margin-left: 8px;
              font-size: 0.8rem;
            ">0</span>
          </button>
          <button class="tab-btn" data-tab="recommended" style="
            padding: 10px 20px;
            background: none;
            border: none;
            border-bottom: 3px solid transparent;
            color: #666;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.3s;
          ">
            ⭐ 推荐资产
            <span id="count-recommended" style="
              display: inline-block;
              background: #fff3cd;
              color: #856404;
              padding: 2px 8px;
              border-radius: 12px;
              margin-left: 8px;
              font-size: 0.8rem;
            ">0</span>
          </button>
          <button class="tab-btn" data-tab="selected" style="
            padding: 10px 20px;
            background: none;
            border: none;
            border-bottom: 3px solid transparent;
            color: #666;
            cursor: pointer;
            font-weight: 500;
            transition: all 0.3s;
          ">
            ✅ 已选资产
            <span id="count-selected" style="
              display: inline-block;
              background: #d4edda;
              color: #155724;
              padding: 2px 8px;
              border-radius: 12px;
              margin-left: 8px;
              font-size: 0.8rem;
            ">0</span>
          </button>
        </div>

        <!-- 资产列表容器 -->
        <div id="assets-list-container" style="
          background: white;
          border-radius: 4px;
          padding: 15px;
          min-height: 300px;
          max-height: 500px;
          overflow-y: auto;
        ">
          <p style="text-align: center; color: #999;">加载中...</p>
        </div>

        <!-- 统计信息 -->
        <div id="selector-stats" style="
          margin-top: 15px;
          padding: 15px;
          background: #f0f7ff;
          border-radius: 4px;
          display: none;
        ">
          <h4 style="margin: 0 0 10px 0; color: #333;">📊 选择统计</h4>
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
            <div style="text-align: center;">
              <div style="font-size: 1.5rem; font-weight: bold; color: #5555cc;" id="stat-total">0</div>
              <div style="font-size: 0.85rem; color: #666;">总计选择</div>
            </div>
            <div style="text-align: center;">
              <div style="font-size: 1.5rem; font-weight: bold; color: #28a745;" id="stat-manual">0</div>
              <div style="font-size: 0.85rem; color: #666;">手动选择</div>
            </div>
            <div style="text-align: center;">
              <div style="font-size: 1.5rem; font-weight: bold; color: #ffc107;" id="stat-auto">0</div>
              <div style="font-size: 0.85rem; color: #666;">AI选择</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // 绑定事件
    this.bindEvents();
  }

  /**
   * 绑定事件
   */
  bindEvents() {
    // 标签页切换
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.tab-btn').forEach(b => {
          b.style.borderBottomColor = 'transparent';
          b.style.color = '#666';
        });
        e.target.closest('.tab-btn').style.borderBottomColor = '#5555cc';
        e.target.closest('.tab-btn').style.color = '#5555cc';
        
        const tabName = e.target.closest('.tab-btn').dataset.tab;
        this.switchTab(tabName);
      });
    });

    // 搜索功能
    document.getElementById('search-assets')?.addEventListener('input', (e) => {
      this.filterAssets(e.target.value);
    });

    // 分类筛选
    document.getElementById('filter-category')?.addEventListener('change', (e) => {
      this.filterAssets(null, e.target.value);
    });

    // AI推荐按钮
    document.getElementById('btn-auto-select')?.addEventListener('click', () => {
      this.autoSelectAssets();
    });

    // 清除选择按钮
    document.getElementById('btn-clear-select')?.addEventListener('click', () => {
      if (await showConfirm('确定要清除所有选择吗？')) {
        this.clearSelection();
      }
    });
  }

  /**
   * 渲染资产列表
   */
  renderAssetsList() {
    const container = document.getElementById('assets-list-container');
    if (!container) return;

    const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab || 'available';
    let assetsToRender = [];

    switch (activeTab) {
      case 'available':
        assetsToRender = this.availableAssets;
        break;
      case 'recommended':
        assetsToRender = this.recommendedAssets;
        break;
      case 'selected':
        assetsToRender = this.availableAssets.filter(a => this.selectedAssets.has(a.asset_id));
        break;
    }

    if (assetsToRender.length === 0) {
      container.innerHTML = '<p style="text-align: center; color: #999;">暂无资产</p>';
      return;
    }

    container.innerHTML = assetsToRender.map(asset => this.renderAssetItem(asset)).join('');

    // 重新绑定项目事件
    container.querySelectorAll('.asset-item').forEach(item => {
      item.addEventListener('click', () => {
        const assetId = item.dataset.assetId;
        this.toggleAssetSelection(assetId, asset => asset.asset_id === assetId);
      });
    });

    this.updateCounts();
  }

  /**
   * 渲染单个资产项
   */
  renderAssetItem(asset) {
    const isSelected = this.selectedAssets.has(asset.asset_id);
    const confidence = asset.confidence ? Math.round(asset.confidence * 100) : 0;

    return `
      <div class="asset-item" data-asset-id="${asset.asset_id}" style="
        padding: 12px;
        margin-bottom: 10px;
        border: 2px solid ${isSelected ? '#28a745' : '#ddd'};
        border-radius: 6px;
        background: ${isSelected ? '#f0fff4' : '#fff'};
        cursor: pointer;
        transition: all 0.3s;
      " onmouseover="this.style.boxShadow='0 2px 8px rgba(0,0,0,0.1)'" onmouseout="this.style.boxShadow='none'">
        <div style="display: flex; gap: 12px;">
          <div style="
            width: 40px;
            height: 40px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            flex-shrink: 0;
          ">${this.getCategoryIcon(asset.category)}</div>
          
          <div style="flex: 1;">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 5px;">
              <h4 style="margin: 0; color: #333; font-weight: 600;">${asset.name}</h4>
              <div style="display: flex; gap: 8px; align-items: center;">
                <span style="
                  background: ${this.getCategoryColor(asset.category)};
                  color: white;
                  padding: 2px 8px;
                  border-radius: 3px;
                  font-size: 0.75rem;
                  font-weight: 600;
                ">${asset.category}</span>
                ${asset.confidence ? `
                  <span style="
                    background: #fff3cd;
                    color: #856404;
                    padding: 2px 8px;
                    border-radius: 3px;
                    font-size: 0.75rem;
                  ">相关度 ${confidence}%</span>
                ` : ''}
                ${isSelected ? `<span style="
                  background: #28a745;
                  color: white;
                  padding: 2px 8px;
                  border-radius: 3px;
                  font-size: 0.75rem;
                  font-weight: 600;
                ">✓ 已选</span>` : ''}
              </div>
            </div>
            
            <p style="margin: 5px 0; color: #666; font-size: 0.9rem;">
              ${asset.description || '暂无描述'}
            </p>
            
            <div style="font-size: 0.85rem; color: #999; margin-top: 8px;">
              📝 来自第 ${asset.generated_at_step || '?'} 步 | 
              🔄 版本 ${asset.latest_version || '1'} | 
              ⏰ ${asset.last_updated ? new Date(asset.last_updated).toLocaleDateString('zh-CN') : '未知'}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * 切换资产选择
   */
  async toggleAssetSelection(assetId, asset) {
    try {
      if (this.selectedAssets.has(assetId)) {
        // 取消选择
        this.selectedAssets.delete(assetId);
        this.options.onDeselect(assetId);
      } else {
        // 进行选择
        if (!this.options.allowMultiple && this.selectedAssets.size > 0) {
          this.selectedAssets.clear();
        }
        this.selectedAssets.add(assetId);

        // 调用API记录选择
        const response = await fetch('/api/global-assets/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            novelId: this.options.novelId,
            stepNumber: this.options.stepNumber,
            assetId: assetId,
            reason: '用户手动选择'
          })
        });

        const data = await response.json();
        if (data.success) {
          this.options.onSelect(assetId, data.data);
          console.log(`✅ 资产${assetId}选择成功`);
        }
      }

      this.renderAssetsList();
    } catch (error) {
      console.error('❌ 选择失败:', error.message);
      this.showError('选择失败: ' + error.message);
    }
  }

  /**
   * AI自动选择资产
   */
  async autoSelectAssets() {
    try {
      const loading = this.showLoading('正在AI推荐资产...');

      const response = await fetch('/api/global-assets/auto-select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          novelId: this.options.novelId,
          stepNumber: this.options.stepNumber,
          criteria: {
            limit: 5
          }
        })
      });

      const data = await response.json();
      loading.remove();

      if (data.success && data.data) {
        data.data.forEach(selection => {
          this.selectedAssets.add(selection.assetId);
        });
        
        this.renderAssetsList();
        this.showSuccess(`AI成功推荐${data.data.length}个资产`);
        console.log(`✅ AI推荐完成: ${data.data.length}个资产`);
      }
    } catch (error) {
      console.error('❌ AI推荐失败:', error.message);
      this.showError('AI推荐失败: ' + error.message);
    }
  }

  /**
   * 清除所有选择
   */
  clearSelection() {
    this.selectedAssets.clear();
    this.renderAssetsList();
  }

  /**
   * 筛选资产
   */
  filterAssets(searchText = null, category = null) {
    // 这里可以实现筛选逻辑
    // 简化实现，重新渲染
    this.renderAssetsList();
  }

  /**
   * 切换标签页
   */
  switchTab(tabName) {
    document.querySelectorAll('[data-tab]').forEach(el => {
      el.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`)?.classList.add('active');
    this.renderAssetsList();
  }

  /**
   * 更新计数
   */
  updateCounts() {
    const availableCount = this.availableAssets.length;
    const recommendedCount = this.recommendedAssets.length;
    const selectedCount = this.selectedAssets.size;

    document.getElementById('count-available').textContent = availableCount;
    document.getElementById('count-recommended').textContent = recommendedCount;
    document.getElementById('count-selected').textContent = selectedCount;

    // 更新统计信息
    const stats = document.getElementById('selector-stats');
    if (selectedCount > 0) {
      stats.style.display = 'block';
      document.getElementById('stat-total').textContent = selectedCount;
      // 这里可以添加更多统计数据
    } else {
      stats.style.display = 'none';
    }
  }

  /**
   * 获取分类图标
   */
  getCategoryIcon(category) {
    const icons = {
      'character': '🎭',
      'scene': '🎬',
      'prop': '🎁',
      'music': '🎵',
      'sound': '🔊',
      'video': '📹'
    };
    return icons[category] || '📦';
  }

  /**
   * 获取分类颜色
   */
  getCategoryColor(category) {
    const colors = {
      'character': '#5555cc',
      'scene': '#28a745',
      'prop': '#ffc107',
      'music': '#ff6b6b',
      'sound': '#00bcd4',
      'video': '#ff9800'
    };
    return colors[category] || '#999';
  }

  /**
   * 显示加载指示器
   */
  showLoading(message) {
    const loader = document.createElement('div');
    loader.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: white;
      padding: 30px;
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      z-index: 1000;
      text-align: center;
    `;
    loader.innerHTML = `
      <div style="
        width: 40px;
        height: 40px;
        border: 4px solid #f0f0f0;
        border-top: 4px solid #5555cc;
        border-radius: 50%;
        animation: spin 1s linear infinite;
        margin: 0 auto 15px;
      "></div>
      <p style="margin: 0; color: #666;">${message}</p>
    `;
    
    const style = document.createElement('style');
    style.textContent = `
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `;
    document.head.appendChild(style);
    document.body.appendChild(loader);
    return loader;
  }

  /**
   * 显示成功消息
   */
  showSuccess(message) {
    this.showNotification(message, 'success');
  }

  /**
   * 显示错误消息
   */
  showError(message) {
    this.showNotification(message, 'error');
  }

  /**
   * 显示通知
   */
  showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    const colors = {
      'success': { bg: '#d4edda', text: '#155724', icon: '✓' },
      'error': { bg: '#f8d7da', text: '#721c24', icon: '✕' },
      'info': { bg: '#d1ecf1', text: '#0c5460', icon: 'ℹ' }
    };
    
    const color = colors[type] || colors['info'];
    notification.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: ${color.bg};
      color: ${color.text};
      padding: 15px 20px;
      border-radius: 4px;
      border-left: 4px solid ${color.text};
      z-index: 1001;
      animation: slideIn 0.3s ease-in-out;
      max-width: 400px;
    `;
    notification.innerHTML = `
      <strong>${color.icon} ${message}</strong>
    `;
    
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideIn {
        from { transform: translateX(400px); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
    `;
    document.head.appendChild(style);
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.style.animation = 'slideOut 0.3s ease-in-out';
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }

  /**
   * 获取已选资产列表
   */
  getSelectedAssets() {
    return Array.from(this.selectedAssets);
  }
}

// 导出给全局使用
window.AssetSelector = AssetSelector;
