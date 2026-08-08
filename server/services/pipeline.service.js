const { db } = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');
const assetAutoCreator = require('./assetAutoCreator');

/**
 * 流水线步骤执行器
 * 每个步骤对应一个 AI 生成任务
 */
async function executePipelineStep(project, step, onProgress) {
  switch (step) {
    case 'upload':
      return await handleUpload(project, onProgress);
    case 'analysis':
      return await handleAnalysis(project, onProgress);
    case 'episode':
      return await handleEpisodeSplit(project, onProgress);
    case 'storyboard':
      return await handleStoryboard(project, onProgress);
    case 'animation':
      return await handleAnimation(project, onProgress);
    case 'audio':
      return await handleAudio(project, onProgress);
    case 'compose':
      return await handleCompose(project, onProgress);
    default:
      throw new Error(`未知步骤: ${step}`);
  }
}

async function handleUpload(project, onProgress) {
  onProgress(50, '保存小说内容...');
  // 内容已在创建项目时保存
  onProgress(100, '上传完成');
  return { message: '小说已就绪' };
}

async function handleAnalysis(project, onProgress) {
  onProgress(10, '正在分析小说结构...');

  const orchestrator = require('./orchestrator');

  // 调用 AI 分析
  onProgress(30, '识别角色关系...');
  onProgress(60, '分析世界观设定...');

  const analysisResult = await orchestrator.analyzeNovel(project.content || project.original_content || '', project.id);

  // 保存分析结果
  db.prepare('UPDATE novels SET analysis_data = ?, updated_at = ? WHERE id = ?')
    .run(JSON.stringify(analysisResult), new Date().toISOString(), project.id);

  onProgress(100, '分析完成');

  // 自动从分析结果创建角色资产
  if (analysisResult.characters?.length > 0) {
    await assetAutoCreator.createCharacterAssets(project.id, analysisResult.characters);
  }

  return analysisResult;
}

async function handleEpisodeSplit(project, onProgress) {
  onProgress(10, '正在拆分剧集...');

  const orchestrator = require('./orchestrator');
  const episodes = await orchestrator.splitEpisodes(project, onProgress);

  // 保存剧集
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO episodes (id, novel_id, episode_number, title, summary, content, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  episodes.forEach((ep, i) => {
    stmt.run(ep.id || uuidv4(), project.id, i + 1, ep.title, ep.summary, ep.content,
      new Date().toISOString(), new Date().toISOString());
  });

  onProgress(100, `已拆分 ${episodes.length} 集`);
  return { episodes };
}

async function handleStoryboard(project, onProgress) {
  onProgress(10, '正在生成分镜脚本...');

  const orchestrator = require('./orchestrator');
  const episodes = db.prepare('SELECT * FROM episodes WHERE novel_id = ? ORDER BY episode_number').all(project.id);
  const allScenes = [];

  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    onProgress(10 + Math.round((i / episodes.length) * 80), `分镜: 第${ep.episode_number}集...`);
    const scenes = await orchestrator.generateStoryboard(ep, project);
    allScenes.push(...scenes);

    // 保存分镜
    const stmt = db.prepare(`
      INSERT INTO scenes (id, novel_id, episode_id, scene_number, title, description, script, prompt, status, duration, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    scenes.forEach((s, j) => {
      stmt.run(s.id || uuidv4(), project.id, ep.id, j + 1, s.title, s.description, s.script, s.prompt, 'draft', s.duration || 5,
        new Date().toISOString(), new Date().toISOString());
    });
  }

  onProgress(100, `已生成 ${allScenes.length} 个分镜`);

  // 自动注册分镜资产
  if (allScenes.length > 0) {
    await assetAutoCreator.createStoryboardAssets(project.id, allScenes);
  }

  return { scenes: allScenes };
}

async function handleAnimation(project, onProgress) {
  onProgress(10, '正在调用 AI 生成动画...');

  const orchestrator = require('./orchestrator');
  const scenes = db.prepare('SELECT * FROM scenes WHERE novel_id = ? ORDER BY scene_number').all(project.id);
  const total = scenes.length;

  for (let i = 0; i < total; i++) {
    const scene = scenes[i];
    onProgress(10 + Math.round((i / total) * 85), `动画: ${i + 1}/${total} - ${scene.title}`);
    const result = await orchestrator.generateAnimation(scene, project);

    // 保存生成的动画路径
    if (result.path) {
      db.prepare('UPDATE scenes SET animation_path = ?, status = ?, updated_at = ? WHERE id = ?')
        .run(result.path, 'completed', new Date().toISOString(), scene.id);
    }
  }

  onProgress(100, `已生成 ${total} 个动画片段`);

  // 自动注册动画资产
  const updatedScenes = db.prepare('SELECT * FROM scenes WHERE novel_id = ? AND animation_path IS NOT NULL').all(project.id);
  if (updatedScenes.length > 0) {
    await assetAutoCreator.createAnimationAssets(project.id, updatedScenes);
  }

  return { total };
}

async function handleAudio(project, onProgress) {
  onProgress(10, '正在生成配音...');

  const orchestrator = require('./orchestrator');
  const scenes = db.prepare('SELECT * FROM scenes WHERE novel_id = ? ORDER BY scene_number').all(project.id);
  const characters = db.prepare("SELECT * FROM assets WHERE novel_id = ? AND type = 'character'").all(project.id);

  for (let i = 0; i < Math.min(scenes.length, 10); i++) {
    onProgress(10 + Math.round((i / Math.min(scenes.length, 10)) * 85), `配音: ${i + 1}`);
    await orchestrator.generateAudio(scenes[i], characters, project);
  }

  onProgress(100, '配音生成完成');
  return { message: '配音完成' };
}

async function handleCompose(project, onProgress) {
  onProgress(50, '正在合成最终视频...');
  // 合成逻辑由视频编辑器触发
  onProgress(100, '准备就绪，请前往视频编辑器');
  return { message: '已就绪' };
}

module.exports = { executePipelineStep };
