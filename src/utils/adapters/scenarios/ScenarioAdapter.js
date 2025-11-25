/**
 * 场景适配器基础类
 * 所有场景适配器的父类，定义场景统一接口
 * 
 * 每个场景都有特定的入参和出参格式：
 * - text2text: 入参{text} → 出参{text}
 * - text2image: 入参{prompt} → 出参{imageUrl}
 * - image2image: 入参{prompt, imageUrl} → 出参{imageUrl}
 * - text2video: 入参{prompt} → 出参{videoUrl}
 * - image2video: 入参{imageUrl, prompt} → 出参{videoUrl}
 * - text2voice: 入参{text, voice} → 出参{audioUrl}
 * - text2music: 入参{prompt} → 出参{audioUrl}
 * - text2sound: 入参{prompt} → 出参{audioUrl}
 */
class ScenarioAdapter {
  constructor() {
    this.scenarioType = null;
    this.requiredInputFields = [];
    this.outputFields = [];
  }

  /**
   * 获取场景信息
   */
  getScenarioInfo() {
    return {
      type: this.scenarioType,
      name: this.constructor.name,
      description: '场景适配器',
      requiredInputFields: this.requiredInputFields,
      outputFields: this.outputFields
    };
  }

  /**
   * 验证输入格式
   */
  validateInput(input) {
    const errors = [];
    
    if (!input || typeof input !== 'object') {
      return { valid: false, errors: ['输入必须是对象类型'] };
    }

    // 验证必填字段
    for (const field of this.requiredInputFields) {
      if (!(field in input)) {
        errors.push(`缺少必填字段: ${field}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * 转换输入格式为API调用格式
   * 由子类实现，将用户输入转换为API所需格式
   */
  transformInput(input) {
    throw new Error('transformInput 方法必须由子类实现');
  }

  /**
   * 转换API响应为场景输出格式
   * 由子类实现，将API响应转换为统一输出格式
   */
  transformOutput(response) {
    throw new Error('transformOutput 方法必须由子类实现');
  }

  /**
   * 完整的场景处理流程
   */
  async processRequest(input, apiAdapter) {
    // 1. 验证输入
    const validation = this.validateInput(input);
    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors
      };
    }

    // 2. 转换输入
    let transformedInput;
    try {
      transformedInput = this.transformInput(input);
    } catch (error) {
      return {
        success: false,
        error: `输入转换失败: ${error.message}`
      };
    }

    // 3. 调用API适配器
    let apiResponse;
    try {
      apiResponse = await apiAdapter.generateContent(transformedInput);
    } catch (error) {
      return {
        success: false,
        error: `API调用失败: ${error.message}`
      };
    }

    // 4. 转换输出
    let output;
    try {
      output = this.transformOutput(apiResponse);
    } catch (error) {
      return {
        success: false,
        error: `输出转换失败: ${error.message}`
      };
    }

    return {
      success: true,
      data: output
    };
  }

  /**
   * 获取场景的表单Schema
   */
  getFormSchema() {
    return {
      fields: this.requiredInputFields.map(field => ({
        name: field,
        label: this._getFieldLabel(field),
        type: this._getFieldType(field),
        required: true
      }))
    };
  }

  /**
   * 获取字段标签
   */
  _getFieldLabel(field) {
    const labels = {
      'text': '文本内容',
      'prompt': '提示词',
      'imageUrl': '图片URL',
      'voice': '音色',
      'description': '描述',
      'seed': '随机种子'
    };
    return labels[field] || field;
  }

  /**
   * 获取字段类型
   */
  _getFieldType(field) {
    if (field === 'seed') {
      return 'number';
    }
    if (field.includes('Url') || field.includes('url')) {
      return 'url';
    }
    if (field === 'voice' || field === 'speaker') {
      return 'select';
    }
    if (field === 'text' || field === 'prompt' || field === 'description') {
      return 'textarea';
    }
    return 'text';
  }
}

module.exports = ScenarioAdapter;
