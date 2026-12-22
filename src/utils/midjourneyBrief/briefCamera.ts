import { isPlanView, PROJECTION_TEXT, statesCameraElevation } from '../../constants/promptText/index.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { spokenList } from '../spokenList.ts';
import { briefView } from './briefView.ts';

/** The camera the sheet is drawn through, and how its components are turned to it. */
export function briefCamera(facts: CameraFacts, lean: boolean): readonly string[] {
  const { plan, projection, cameraElevation, oneSidedFeatures } = facts;
  if (plan.orientation === 'PICTURE_PLANE') {
    return ['Every component is a flat shape in the picture plane, seen square on'];
  }
  const described = PROJECTION_TEXT[projection];
  return [
    lean ? (described.split('. ')[0] ?? described) : described,
    statesCameraElevation(projection)
      ? `One camera sees every component, ${String(cameraElevation)}° above the horizon`
      : 'One camera sees every component',
    plan.orientation === 'OWN_POSE'
      ? 'Each component is turned to the angle that shows its silhouette best'
      : turned(facts),
    plan.orientation === 'SHEET_YAW' && oneSidedFeatures.length > 0
      ? `The ${spokenList(oneSidedFeatures)} ${oneSidedFeatures.length === 1 ? 'is' : 'are'} on the subject’s own left side alone, in every view`
      : '',
  ];
}

/** The facings of the sheet, once, in the order each component is drawn at them. */
function turned({ plan, cameraElevation, coveredDirections, assemblyDirection }: CameraFacts): string {
  const planView = isPlanView(cameraElevation);
  if (plan.facings === 'run') {
    return `Every component is turned the same way: ${briefView(assemblyDirection, planView)}`;
  }
  const views = coveredDirections.map((direction) => briefView(direction, planView));
  return views.length === 1
    ? `The view is ${views.join('')}`
    : `The ${String(views.length)} views are one unchanged object turning, in this order: ${views.join('; ')}`;
}

type CameraFacts = Pick<
  SheetFacts,
  'plan' | 'projection' | 'cameraElevation' | 'coveredDirections' | 'assemblyDirection' | 'oneSidedFeatures'
>;
