import {
  FileTextOutlined, RobotOutlined, UserOutlined, PictureOutlined,
  AppstoreOutlined, VideoCameraAddOutlined, PictureFilled, ExportOutlined,
  SnippetsOutlined,
} from '@ant-design/icons';

/**
 * 流水线权威定义（顺序与后端 pipelineService.js STEPS 一致）
 */
export const STEPS = [
  {
    key: 'import', title: '导入小说', icon: <FileTextOutlined />,
    desc: '上传或粘贴小说原文，建立项目档案',
    cta: '确认导入', ctaDesc: '确认原文无误后进入 AI 分析',
  },
  {
    key: 'analysis', title: 'AI 分析', icon: <RobotOutlined />,
    desc: '分析故事结构、角色、世界观与艺术风格',
    cta: '开始 AI 分析', ctaDesc: 'AI 将提取角色、场景、风格等设定',
  },
  {
    key: 'strategy', title: '改编战略', icon: <SnippetsOutlined />,
    desc: '生成企划书并逐模块拍板',
    cta: '生成改编战略', ctaDesc: 'AI 出 7 模块企划书，须逐模块拍板才算完成',
  },
  {
    key: 'adaptation', title: '改编稿', icon: <FileTextOutlined />,
    desc: '基于战略生成影视化改编稿',
    cta: '生成改编稿', ctaDesc: '作为后续剧集/分镜的文本基线',
  },
  {
    key: 'characters', title: '角色资产', icon: <UserOutlined />,
    desc: '生成角色设定档案与立绘形象',
    cta: '完成角色设计', ctaDesc: '逐个生成角色立绘后确认完成',
  },
  {
    key: 'scenes', title: '场景设计', icon: <PictureOutlined />,
    desc: '设计核心场景，生成场景首帧图',
    cta: '完成场景设计', ctaDesc: '逐个生成场景图后确认完成',
  },
  {
    key: 'episodes', title: '剧集拆分', icon: <AppstoreOutlined />,
    desc: '将小说拆分为可制作的剧集',
    cta: '拆分剧集', ctaDesc: 'AI 按剧情节奏拆分为 3-5 集',
  },
  {
    key: 'storyboard', title: '分镜脚本', icon: <VideoCameraAddOutlined />,
    desc: '为每集生成分镜与镜头提示词，归类机位',
    cta: '生成分镜', ctaDesc: 'AI 生成分镜并按机位自动归类',
  },
  {
    key: 'generation', title: '画面生成', icon: <PictureFilled />,
    desc: '批量生成分镜画面，同机位保持构图一致',
    cta: '批量生成画面', ctaDesc: '同机位分镜复用相同 seed 保证连续性',
  },
  {
    key: 'compose', title: '合成导出', icon: <ExportOutlined />,
    desc: '编排片段、配音与字幕，合成最终视频',
    cta: '编排时间轴', ctaDesc: '按分镜顺序生成合成方案并渲染',
  },
];

export const STEP_KEYS = STEPS.map((s) => s.key);

export function getStep(stepKey) {
  return STEPS.find((s) => s.key === stepKey) || null;
}
