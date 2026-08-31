import { useEffect, useState, useCallback, useRef, useImperativeHandle, forwardRef } from 'react';
import {
  Button, Card, Modal, Radio, Tag, Typography, Space, message, Tooltip, Empty, Skeleton,
} from 'antd';
import {
  PictureOutlined, VideoCameraOutlined, PlayCircleOutlined, AudioOutlined,
  StarOutlined, SettingOutlined, ReloadOutlined, RobotOutlined, EditOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { apiConfigApi } from '../services/studioApi';

const { Text } = Typography;

// 模块级引用：任意页面组件可调用 openModelSwitcher() 打开弹窗（挂在 AppLayout）
const modelSwitcherRef = { current: null };
export function openModelSwitcher() {
  modelSwitcherRef.current?.open();
}

// 能力 icon 名 → 组件映射（后端 /capabilities 返回 icon 字符串；未知回退 Robot）
const CAP_ICONS = {
  robot: <RobotOutlined />,
  picture: <PictureOutlined />,
  edit: <EditOutlined />,
  video: <VideoCameraOutlined />,
  play: <PlayCircleOutlined />,
  film: <VideoCameraOutlined />,
  audio: <AudioOutlined />,
  music: <AudioOutlined />,
};
const CAP_COLORS = ['blue', 'purple', 'cyan', 'green', 'orange', 'magenta', 'geekblue', 'gold'];
// antd 预设色名 → 十六进制（用于胶囊边框/底色/图标，支持 8 位 alpha 后缀）
const CAP_COLOR_HEX = {
  blue: '#1677ff', purple: '#722ed1', cyan: '#13c2c2', green: '#52c41a',
  orange: '#fa8c16', magenta: '#eb2f96', geekblue: '#2f54eb', gold: '#faad14',
};

/**
 * 全局「当前生成用的模型」切换器：
 * - 顶栏胶囊显示文生图/视频/语音当前生效配置，点击展开 Modal 调整默认
 * - open() 供生成场景（资产/画面生成/合成）在「模型」标签处打开
 */
const ModelSwitcher = forwardRef(function ModelSwitcher(_props, ref) {
  const navigate = useNavigate();
  const [effective, setEffective] = useState([]); // [{api_type, config, label}]
  const [configs, setConfigs] = useState([]);     // 全部（弹窗内候选）
  const [caps, setCaps] = useState([]);           // 能力清单（可自定义，含 ref2va）
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [eff, all, capList] = await Promise.all([apiConfigApi.effective(), apiConfigApi.list(), apiConfigApi.capabilities()]);
      setEffective(eff || []);
      setConfigs(all || []);
      setCaps(capList || []);
    } catch (e) {
      message.error('加载模型配置失败: ' + (e.message || e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useImperativeHandle(ref, () => ({ open: () => { setOpen(true); load(); }, refresh: load }));

  // 注册模块级引用，供 openModelSwitcher() 全局调用
  useEffect(() => {
    modelSwitcherRef.current = { open: () => { setOpen(true); load(); } };
    return () => { modelSwitcherRef.current = null; };
  }, [load]);

  const effOf = (apiType) => effective.find((e) => e.api_type === apiType);

  const onSetDefault = async (cfg) => {
    try {
      await apiConfigApi.setDefault(cfg.id);
      message.success(`已设为默认：${cfg.name}`);
      setOpen(false);
      await load();
    } catch (e) {
      message.error(e.message || '设置失败');
    }
  };

  // 能力清单 → 渲染用 CAPS（icon 名字符串 → 组件；未知回退 Robot；颜色轮转）
  const capsToCapsules = (caps || []).map((c, i) => ({
    apiType: c.key,
    label: c.label || c.key,
    desc: c.desc || '',
    icon: CAP_ICONS[c.icon] || <RobotOutlined />,
    color: CAP_COLORS[i % CAP_COLORS.length],
  }));

  const renderCapsule = (cap) => {
    const eff = effOf(cap.apiType);
    const color = CAP_COLOR_HEX[cap.color] || '#722ed1';
    return (
      <Tooltip title={`${cap.label}：${eff ? eff.label : '未配置'}（点击切换）`} key={cap.apiType}>
        <div
          onClick={() => { setOpen(true); load(); }}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 5,
            height: 22, padding: '0 9px', borderRadius: 999, cursor: 'pointer',
            background: eff ? `${color}14` : '#fafafa',
            border: `1px solid ${eff ? `${color}59` : '#e5e5e5'}`,
            fontSize: 12, whiteSpace: 'nowrap', lineHeight: 1,
            transition: 'background .15s, border-color .15s',
            flexShrink: 0,
          }}
        >
          <span style={{ color: eff ? color : '#bbb', fontSize: 12, lineHeight: 1 }}>{cap.icon}</span>
          <span style={{ color: eff ? color : '#aaa', fontWeight: 600, lineHeight: 1 }}>{cap.label}</span>
          {eff ? (
            <span
              style={{
                maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                color: '#555', background: '#fff', border: '1px solid #eee',
                padding: '1px 6px', borderRadius: 999, fontSize: 11, lineHeight: 1,
              }}
            >
              {eff.label}
            </span>
          ) : (
            <span style={{ color: '#999', borderBottom: '1px dashed #c0c0c0', fontSize: 11, lineHeight: 1, paddingBottom: 1 }}>未配置</span>
          )}
        </div>
      </Tooltip>
    );
  };

  return (
    <>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', overflowX: 'auto', whiteSpace: 'nowrap', scrollbarWidth: 'none' }}>
        {capsToCapsules.map(renderCapsule)}
      </div>

      <Modal
        title={<Space><PictureOutlined style={{ color: '#722ed1' }} /> 当前生成模型</Space>}
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        width={680}
      >
        {loading && <Skeleton active paragraph={{ rows: 4 }} />}
        {!loading && configs.length === 0 && (
          <Empty description="还没有配置任何 AI 能力">
            <Button type="primary" onClick={() => { setOpen(false); navigate('/settings/api'); }}>去 API 配置</Button>
          </Empty>
        )}

        {capsToCapsules.map((cap) => {
          const eff = effOf(cap.apiType);
          const candidates = configs.filter((c) => c.api_type === cap.apiType && c.enabled === 1);
          return (
            <Card
              key={cap.apiType}
              size="small"
              style={{ marginBottom: 12, borderColor: eff ? '#d3adf7' : '#e8e8e8' }}
              title={
                <Space>
                  <span style={{ color: cap.color }}>{cap.icon}</span>
                  <Text strong>{cap.label}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>{cap.desc}</Text>
                  {eff?.config?.is_default === 1
                    ? <Tag color="gold" icon={<StarOutlined />}>当前使用 · 默认</Tag>
                    : <Tag color="blue">当前使用</Tag>}
                </Space>
              }
              extra={
                <Button
                  size="small"
                  icon={<SettingOutlined />}
                  onClick={() => navigate('/settings/api')}
                >管理配置</Button>
              }
            >
              {candidates.length === 0 ? (
                <Text type="secondary">未启用配置，点击「管理配置」前往添加。</Text>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {candidates.map((c) => {
                    const isDefault = c.is_default === 1;
                    const isEffective = !!eff && c.id === eff.config?.id; // 当前真正会用到的那条
                    return (
                      <div key={c.id} style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '6px 8px', borderRadius: 6,
                        background: isEffective ? '#e6f4ff' : '#fafafa',
                        border: isEffective ? '1px solid #91caff' : '1px solid transparent',
                      }}>
                        <Space>
                          <Text strong={isEffective}>{c.name}</Text>
                          {c.endpoint && <Text type="secondary" style={{ fontSize: 11 }}>{c.endpoint}</Text>}
                          {isDefault && <Tag color="purple" style={{ fontSize: 11 }}>默认</Tag>}
                          {isEffective && <Tag color="green">使用中</Tag>}
                        </Space>
                        {!isDefault && (
                          <Button size="small" type="primary" ghost icon={<StarOutlined />} onClick={() => onSetDefault(c)}>
                            设为默认
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
        <div style={{ textAlign: 'right', marginTop: 8 }}>
          <Button size="small" icon={<ReloadOutlined />} onClick={load}>刷新</Button>
        </div>
      </Modal>
    </>
  );
});

export default ModelSwitcher;
