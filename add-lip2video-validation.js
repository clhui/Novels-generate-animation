const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/utils/validationService.js');
let content = fs.readFileSync(filePath, 'utf8');

console.log('🔧 添加 lip2video 验证支持...\n');

// 找到 switch 语句中的 text2sound 之后的位置
const searchPattern = `      case 'text2sound':
        return this.validateText2Sound(config);
      default:`;

const replacement = `      case 'text2sound':
        return this.validateText2Sound(config);
      case 'lip2video':
        return this.validateLip2Video(config);
      default:`;

if (content.includes(searchPattern)) {
    content = content.replace(searchPattern, replacement);
    console.log('✅ 已在 switch 语句中添加 lip2video case');
} else {
    console.log('❌ 未找到 text2sound case');
    process.exit(1);
}

// 现在添加 validateLip2Video 方法
// 找到 validateText2Sound 方法之后的位置，添加新方法
const methodPattern = /(\s+\/\*\*
\s+\* 验证文生音效API
\s+\*\/
\s+static async validateText2Sound\(config\) \{[\s\S]*?
\s+\})

\s+(\/\*\*
\s+\* 处理验证错误)/;

const newMethod = `$1

  /**
   * 验证对口型视频API (lip2video)
   * 用于SONIC模型的对口型视频生成
   */
  static async validateLip2Video(config) {
    const { endpoint, apiKey, modelType, modelName, params } = config;

    try {
      // lip2video 仅支持 ComfyUI
      if (modelType === 'ComfyUI') {
        return this.validateComfyUI(config);
      }
      
      // 其他模型类型暂不支持
      return {
        success: false,
        message: '❌ 对口型视频(lip2video)目前仅支持ComfyUI模型类型'
      };
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }

  $2`;

if (content.match(methodPattern)) {
    content = content.replace(methodPattern, newMethod);
    console.log('✅ 已添加 validateLip2Video 方法');
} else {
    console.log('❌ 未找到插入点，尝试在文件末尾前添加');
    // 备选：在 module.exports 前添加
    const moduleExportPattern = /\n\nmodule\.exports = \{ ValidationService \};$/;
    
    if (content.match(moduleExportPattern)) {
        const insertMethod = `

  /**
   * 验证对口型视频API (lip2video)
   * 用于SONIC模型的对口型视频生成
   */
  static async validateLip2Video(config) {
    const { endpoint, apiKey, modelType, modelName, params } = config;

    try {
      // lip2video 仅支持 ComfyUI
      if (modelType === 'ComfyUI') {
        return this.validateComfyUI(config);
      }
      
      // 其他模型类型暂不支持
      return {
        success: false,
        message: '❌ 对口型视频(lip2video)目前仅支持ComfyUI模型类型'
      };
    } catch (error) {
      return this.handleValidationError(error, modelType);
    }
  }
}

module.exports = { ValidationService };`;

        content = content.replace(moduleExportPattern, insertMethod);
        console.log('✅ 已在文件末尾前添加 validateLip2Video 方法');
    }
}

fs.writeFileSync(filePath, content, 'utf8');

console.log('\n✨ 修改完成！');
console.log('\n验证修改：');

// 验证修改
const updated = fs.readFileSync(filePath, 'utf8');
if (updated.includes("case 'lip2video':")) {
    console.log('✅ lip2video case 已添加');
} else {
    console.log('❌ lip2video case 添加失败');
}

if (updated.includes('validateLip2Video')) {
    console.log('✅ validateLip2Video 方法已添加');
} else {
    console.log('❌ validateLip2Video 方法添加失败');
}

console.log('\n🚀 请重启 Node 服务器并重新测试');
