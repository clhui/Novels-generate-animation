#!/usr/bin/env node

/**
 * 修复数据库表结构脚本
 * 为 api_configs 表添加缺失的列
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'data/novels.db');
console.log(`📂 数据库文件: ${dbPath}`);

try {
  const db = new Database(dbPath);
  
  console.log('\n🔍 检查表结构...');
  const tableInfo = db.prepare("PRAGMA table_info(api_configs)").all();
  const columnNames = tableInfo.map(col => col.name);
  console.log('已存在的列:', columnNames);
  
  // 添加缺失的列
  let modifiedCount = 0;
  
  if (!columnNames.includes('vendor')) {
    console.log('\n📝 添加列: vendor');
    try {
      db.exec('ALTER TABLE api_configs ADD COLUMN vendor TEXT');
      console.log('✅ vendor 列已添加');
      modifiedCount++;
    } catch (e) {
      console.warn('⚠️ vendor 列添加失败:', e.message);
    }
  }
  
  if (!columnNames.includes('model_series')) {
    console.log('\n📝 添加列: model_series');
    try {
      db.exec('ALTER TABLE api_configs ADD COLUMN model_series TEXT');
      console.log('✅ model_series 列已添加');
      modifiedCount++;
    } catch (e) {
      console.warn('⚠️ model_series 列添加失败:', e.message);
    }
  }
  
  if (!columnNames.includes('category')) {
    console.log('\n📝 添加列: category');
    try {
      db.exec('ALTER TABLE api_configs ADD COLUMN category TEXT');
      console.log('✅ category 列已添加');
      modifiedCount++;
    } catch (e) {
      console.warn('⚠️ category 列添加失败:', e.message);
    }
  }
  
  // 验证
  console.log('\n✍️ 最终验证表结构...');
  const finalTableInfo = db.prepare("PRAGMA table_info(api_configs)").all();
  const finalColumnNames = finalTableInfo.map(col => col.name);
  console.log('最终列名:', finalColumnNames);
  
  const hasVendor = finalColumnNames.includes('vendor');
  const hasModelSeries = finalColumnNames.includes('model_series');
  const hasCategory = finalColumnNames.includes('category');
  
  if (hasVendor && hasModelSeries && hasCategory) {
    console.log('\n✅ 数据库修复完成！所有必需的列都已存在');
    console.log(`   修改了 ${modifiedCount} 个列`);
  } else {
    console.error('\n❌ 数据库修复不完整！缺失的列:', {
      vendor: hasVendor,
      model_series: hasModelSeries,
      category: hasCategory
    });
    process.exit(1);
  }
  
  db.close();
  
} catch (error) {
  console.error('❌ 修复失败:', error.message);
  console.error('完整错误:', error);
  process.exit(1);
}
