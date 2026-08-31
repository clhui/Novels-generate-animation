import { useEffect } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { Spin } from 'antd';
import StepShell from '../components/Steps/StepShell';
import { STEPS, getStep } from '../components/Steps/stepConfig';
import { useProjectStore, keyForStep } from '../stores/projectStore';
import ImportStepPanel from '../components/Steps/panels/ImportStepPanel';
import AnalysisStepPanel from '../components/Steps/panels/AnalysisStepPanel';
import StrategyStepPanel from '../components/Steps/panels/StrategyStepPanel';
import AdaptationStepPanel from '../components/Steps/panels/AdaptationStepPanel';
import AssetsStepPanel from '../components/Steps/panels/AssetsStepPanel';
import EpisodesStepPanel from '../components/Steps/panels/EpisodesStepPanel';
import StoryboardStepPanel from '../components/Steps/panels/StoryboardStepPanel';
import GenerationStepPanel from '../components/Steps/panels/GenerationStepPanel';
import ComposeStepPanel from '../components/Steps/panels/ComposeStepPanel';

const PANELS = {
  import: ImportStepPanel,
  analysis: AnalysisStepPanel,
  strategy: StrategyStepPanel,
  adaptation: AdaptationStepPanel,
  characters: () => <AssetsStepPanel type="character" />,
  scenes: () => <AssetsStepPanel type="scene" />,
  episodes: EpisodesStepPanel,
  storyboard: StoryboardStepPanel,
  generation: GenerationStepPanel,
  compose: ComposeStepPanel,
};

export default function ProjectSteps() {
  const { id, stepKey } = useParams();
  const { currentProject, loadProject } = useProjectStore();

  useEffect(() => { loadProject(id); }, [id, loadProject]);

  // stepKey 非法 → 跳到项目当前步骤
  if (!getStep(stepKey)) {
    return <Navigate replace to={`/project/${id}/step/${keyForStep(currentProject?.current_step || 1)}`} />;
  }

  if (!currentProject) {
    return <Spin size="large" style={{ display: 'block', margin: '80px auto' }} />;
  }

  // URL 上的项目与 store 不同（切换中）时以 URL 为准，loadProject 正在跑
  const Panel = PANELS[stepKey];
  return (
    <StepShell stepKey={stepKey}>
      <Panel />
    </StepShell>
  );
}

export { STEPS };
