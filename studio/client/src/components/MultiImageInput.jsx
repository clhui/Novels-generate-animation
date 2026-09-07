import { useState } from 'react';
import { Upload, Button, Input, Space, message } from 'antd';
import { UploadOutlined, LinkOutlined, DeleteOutlined } from '@ant-design/icons';
import MediaAssetPicker from './MediaAssetPicker';
import { projectApi } from '../services/studioApi';

/**
 * 多媒媒体输入（调试/多模态用）：支持 上传 / 填 URL / 从资产库选（需 projectId）。
 * - 所有上传统一走服务端 → /uploads/xxx（图片不再前端转 base64；云端 API 由后端负责转 data:URI，
 *   ComfyUI 由 stageMedia 直接用本地路径）
 * value / onChange 为字符串数组：http(s) URL / /uploads/xxx
 */
export default function MultiImageInput({ value = [], onChange, projectId, maxCount = 3, mediaType = 'any', placeholder }) {
  const [url, setUrl] = useState('');
  const [assetSel, setAssetSel] = useState([]);
  const [uploading, setUploading] = useState(false);
  // Form.Item 传入的 value 初始可能是 undefined，归一化为数组，避免 [...undefined] 崩溃
  const items = Array.isArray(value) ? value : [];

  const add = (img) => {
    const s = String(img || '').trim();
    if (!s) return;
    onChange([...items, s].slice(0, maxCount));
  };
  const remove = (i) => onChange(items.filter((_, idx) => idx !== i));

  // 上传：图片/视频/音频统一 → 服务端 /uploads/xxx
  const onUpload = async (file) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const d = await projectApi.uploadMedia(fd);
      add(d.url);
      message.success('已上传');
    } catch (e) {
      message.error(e.message || '上传失败');
    } finally {
      setUploading(false);
    }
    return false;
  };

  const addUrl = () => {
    if (url.trim()) { add(url); setUrl(''); }
  };

  // 注意：不能写 const isVideo = /…/.test（脱离正规的 this 会抛 TypeError，渲染即白屏），必须包一层箭头函数
  const isVideo = (s) => /\.(mp4|mov|webm|mkv|avi)(\?|$)/i.test(s);
  const isAudio = (s) => /\.(wav|mp3|ogg|m4a)(\?|$)/i.test(s);
  // 预览类型：字段声明了 mediaType（video/audio/image）优先按它渲染，避免参考视频/音频
  // 路径无扩展名时被当成图片破图；'any' 才回退到扩展名判断。
  const kindOf = (s) => (mediaType !== 'any' ? mediaType : isVideo(s) ? 'video' : isAudio(s) ? 'audio' : 'image');

  return (
    <div>
      {items.length > 0 && (
        <Space wrap style={{ marginBottom: 8 }}>
          {items.map((img, i) => (
            <span key={i} style={{ position: 'relative', display: 'inline-block' }}>
              {kindOf(img) === 'video' ? (
                <video src={img} controls preload="metadata"
                  style={{ width: 160, height: 90, objectFit: 'cover', borderRadius: 4, border: '1px solid #eee', background: '#000', display: 'block' }} />
              ) : kindOf(img) === 'audio' ? (
                <audio src={img} controls preload="none"
                  style={{ width: 200, height: 34, borderRadius: 4, display: 'block' }} />
              ) : (
                <img src={img} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 4, border: '1px solid #eee' }} />
              )}
              <Button size="small" type="text" danger icon={<DeleteOutlined />}
                style={{ position: 'absolute', top: -8, right: -8, background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }}
                onClick={() => remove(i)} />
            </span>
          ))}
        </Space>
      )}
      <Space wrap>
        <Upload accept="image/*,video/*,audio/*" multiple={false} showUploadList={false} beforeUpload={onUpload} disabled={uploading}>
          <Button icon={<UploadOutlined />} loading={uploading}>上传</Button>
        </Upload>
        <Input value={url} onChange={(e) => setUrl(e.target.value)}
          placeholder="https://... 或 /uploads/xxx"
          style={{ width: 200 }}
          prefix={<LinkOutlined style={{ color: '#999' }} />}
          onPressEnter={addUrl} />
        <Button onClick={addUrl}>添加</Button>
        {projectId && (
          <MediaAssetPicker
            projectId={projectId}
            mediaType={mediaType === 'any' ? 'image' : mediaType}
            maxCount={maxCount}
            valueMode="file"
            value={assetSel}
            onChange={(files) => {
              if (files?.length) onChange([...items, ...files].slice(0, maxCount));
              setAssetSel([]);
            }}
            placeholder="资产库…"
          />
        )}
      </Space>
    </div>
  );
}
