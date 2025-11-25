const ScenarioAdapter = require('./ScenarioAdapter');

/**
 * 文生文场景适配器
 * 用于AI文本处理、内容润色、摘要生成等
 * 
 * 输入格式: { text: string, requirement?: string }
 * 输出格式: { text: string, originalText?: string }
 */
class Text2TextScenario extends ScenarioAdapter {
  constructor() {
    super();
    this.scenarioType = 'text2text';
    this.requiredInputFields = ['text'];
  }

  /**
   * 转换输入为API格式
   */
  transformInput(input) {
    const { text, requirement = '请优化这段文本', seed } = input;

    const transformed = {
      prompt: text,
      requirement: requirement,
      type: 'text2text'
    };

    // 种子可选，仅在提供时添加
    if (seed !== undefined && seed !== null) {
      transformed.seed = parseInt(seed);
    }

    return transformed;
  }

  /**
   * 转换API响应为场景输出
   */
  transformOutput(response) {
    if (!response || !response.success) {
      throw new Error('API响应失败');
    }

    const content = response.data || response.content;
    
    return {
      text: content,
      originalText: this.lastInput?.text,
      processingTime: response.processingTime
    };
  }

  /**
   * 处理请求（重写以保存输入）
   */
  async processRequest(input, apiAdapter) {
    this.lastInput = input; // 保存用于后续引用
    return super.processRequest(input, apiAdapter);
  }

  /**
   * 获取表单Schema
   */
  getFormSchema() {
    return {
      fields: [
        {
          name: 'text',
          label: '原始文本',
          type: 'textarea',
          required: true,
          placeholder: '输入需要处理的文本内容'
        },
        {
          name: 'requirement',
          label: '处理要求',
          type: 'select',
          required: false,
          options: [
            { value: '优化', label: '✨ 优化语言' },
            { value: '润色', label: '✏️ 润色内容' },
            { value: '总结', label: '📋 生成摘要' },
            { value: '扩写', label: '📖 扩写内容' },
            { value: '翻译为英文', label: '🌍 翻译为英文' }
          ]
        },
        {
          name: 'seed',
          label: '随机种子',
          type: 'number',
          required: false,
          min: 0,
          max: 4294967295,
          placeholder: '为了重新生成的文本，输入相同的种子值（不填字段时为随机）'
        }
      ]
    };
  }

}

module.exports = Text2TextScenario;
