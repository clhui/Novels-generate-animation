const db = require('../sqlite');

class SceneDAO {
  static findAll() {
    const stmt = db.prepare('SELECT * FROM scenes ORDER BY scene_number ASC');
    return stmt.all();
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM scenes WHERE id = ?');
    return stmt.get(id);
  }

  static findByEpisodeId(episodeId) {
    const stmt = db.prepare('SELECT * FROM scenes WHERE episode_id = ? ORDER BY scene_number ASC');
    return stmt.all(episodeId);
  }

  static create(sceneData) {
    const id = Date.now().toString();
    const now = new Date().toISOString();
    
    const stmt = db.prepare(`
      INSERT INTO scenes (
        id, episode_id, scene_number, description, duration, status,
        original_text, dialogue_text, emotion_prompt, visual_prompt,
        selected_character_id, character_expression, character_action,
        selected_costume_id, selected_scene_id, scene_objects, lighting_style,
        first_frame_image, video_clip_path, voice_audio_path, composed_video_path,
        continuation_of,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      id,
      sceneData.episodeId || sceneData.episode_id,
      sceneData.sceneNumber || sceneData.scene_number,
      sceneData.description || null,
      sceneData.duration || null,
      sceneData.status || 'pending',
      sceneData.original_text || sceneData.originalText || null,
      sceneData.dialogue_text || sceneData.dialogueText || null,
      sceneData.emotion_prompt || sceneData.emotionPrompt || null,
      sceneData.visual_prompt || sceneData.visualPrompt || null,
      sceneData.selected_character_id || sceneData.selectedCharacterId || null,
      sceneData.character_expression || sceneData.characterExpression || null,
      sceneData.character_action || sceneData.characterAction || null,
      sceneData.selected_costume_id || sceneData.selectedCostumeId || null,
      sceneData.selected_scene_id || sceneData.selectedSceneId || null,
      sceneData.scene_objects ? JSON.stringify(sceneData.scene_objects) : null,
      sceneData.lighting_style || sceneData.lightingStyle || null,
      sceneData.first_frame_image || sceneData.firstFrameImage || null,
      sceneData.video_clip_path || sceneData.videoClipPath || null,
      sceneData.voice_audio_path || sceneData.voiceAudioPath || null,
      sceneData.composed_video_path || sceneData.composedVideoPath || null,
      sceneData.continuation_of || sceneData.continuationOf || null,
      now,
      now
    );

    return this.findById(id);
  }

  static update(id, updates) {
    const fields = [];
    const values = [];

    const fieldMap = {
      description: 'description',
      duration: 'duration',
      status: 'status',
      originalText: 'original_text',
      original_text: 'original_text',
      dialogueText: 'dialogue_text',
      dialogue_text: 'dialogue_text',
      emotionPrompt: 'emotion_prompt',
      emotion_prompt: 'emotion_prompt',
      visualPrompt: 'visual_prompt',
      visual_prompt: 'visual_prompt',
      selectedCharacterId: 'selected_character_id',
      selected_character_id: 'selected_character_id',
      characterExpression: 'character_expression',
      character_expression: 'character_expression',
      characterAction: 'character_action',
      character_action: 'character_action',
      selectedCostumeId: 'selected_costume_id',
      selected_costume_id: 'selected_costume_id',
      selectedSceneId: 'selected_scene_id',
      selected_scene_id: 'selected_scene_id',
      sceneObjects: 'scene_objects',
      scene_objects: 'scene_objects',
      lightingStyle: 'lighting_style',
      lighting_style: 'lighting_style',
      firstFrameImage: 'first_frame_image',
      first_frame_image: 'first_frame_image',
      videoClipPath: 'video_clip_path',
      video_clip_path: 'video_clip_path',
      voiceAudioPath: 'voice_audio_path',
      voice_audio_path: 'voice_audio_path',
      composedVideoPath: 'composed_video_path',
      composed_video_path: 'composed_video_path'
    };

    for (const [key, value] of Object.entries(updates)) {
      const dbField = fieldMap[key];
      if (dbField) {
        fields.push(`${dbField} = ?`);
        if (dbField === 'scene_objects' && typeof value === 'object') {
          values.push(JSON.stringify(value));
        } else {
          values.push(value);
        }
      }
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(id);

    const stmt = db.prepare(`UPDATE scenes SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);

    return this.findById(id);
  }

  static delete(id) {
    const stmt = db.prepare('DELETE FROM scenes WHERE id = ?');
    return stmt.run(id);
  }
}

module.exports = SceneDAO;
