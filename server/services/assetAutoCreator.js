const { db } = require('../db/sqlite');
const { v4: uuidv4 } = require('uuid');

/**
 * 流水线资产自动创建服务
 * 当流水线步骤完成时，自动将生成的产物注册到资产库
 */
class AssetAutoCreator {
  /**
   * 从分镜创建资产
   */
  async createStoryboardAssets(projectId, scenes) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO assets (id, novel_id, type, category, name, description, prompt, file_path, tags, created_at, updated_at)
      VALUES (?, ?, 'storyboard', 'storyboard', ?, ?, ?, ?, '["分镜","auto"]', ?, ?)
    `);

    const created = [];
    for (const scene of scenes) {
      const id = uuidv4();
      stmt.run(id, projectId, scene.title || '分镜', scene.description || '', scene.prompt || '', scene.image_path || scene.animation_path || '', now, now);
      created.push(id);
    }
    return created;
  }

  /**
   * 从动画生成创建资产
   */
  async createAnimationAssets(projectId, scenes) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO assets (id, novel_id, type, category, name, description, file_path, tags, created_at, updated_at)
      VALUES (?, ?, 'animation', 'animation', ?, ?, ?, '["动画","auto"]', ?, ?)
    `);

    const created = [];
    for (const scene of scenes) {
      if (scene.animation_path) {
        const id = uuidv4();
        stmt.run(id, projectId, scene.title || '动画片段', scene.description || '', scene.animation_path, now, now);
        created.push(id);
      }
    }
    return created;
  }

  /**
   * 从配音创建资产
   */
  async createAudioAssets(projectId, audioResults) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO assets (id, novel_id, type, category, name, description, file_path, sub_type, tags, created_at, updated_at)
      VALUES (?, ?, 'audio', 'audio', ?, ?, ?, ?, '["配音","auto"]', ?, ?)
    `);

    const created = [];
    for (const audio of audioResults) {
      if (audio.path) {
        const id = uuidv4();
        stmt.run(id, projectId, audio.name || '配音', audio.description || '', audio.path, audio.sub_type || 'dialogue', now, now);
        created.push(id);
      }
    }
    return created;
  }

  /**
   * 从角色创建资产
   */
  async createCharacterAssets(projectId, characters) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO assets (id, novel_id, type, category, name, description, appearance_prompt, personality_prompt, voice_prompt, costume_prompt, file_path, tags, created_at, updated_at)
      VALUES (?, ?, 'character', 'character', ?, ?, ?, ?, ?, ?, ?, '["角色","auto"]', ?, ?)
    `);

    const created = [];
    for (const char of characters) {
      const id = uuidv4();
      stmt.run(id, projectId,
        char.name || '角色', char.description || '',
        char.appearance_prompt || '', char.personality_prompt || '',
        char.voice_prompt || '', char.costume_prompt || '',
        char.file_path || '', now, now);
      created.push(id);
    }
    return created;
  }
}

module.exports = new AssetAutoCreator();
