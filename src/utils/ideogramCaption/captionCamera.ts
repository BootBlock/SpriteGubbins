import { isPlanView, PROJECTION_TEXT, statesCameraElevation } from '../../constants/promptText/index.ts';
import type { SheetFacts } from '../promptFacts.ts';
import { facingPhrase } from '../facingPhrase.ts';

/** The camera the sheet is drawn through, and how a component with no facing of its own is turned. */
export function captionCamera({
  plan,
  projection,
  cameraElevation,
  assemblyDirection,
}: SheetFacts): readonly string[] {
  if (plan.orientation === 'PICTURE_PLANE') {
    return ['Every component is a flat shape lying in the picture plane, square to the screen'];
  }
  const elevation = statesCameraElevation(projection)
    ? `The camera is ${String(cameraElevation)}° above the horizon`
    : '';
  const turn =
    plan.orientation === 'OWN_POSE'
      ? 'Each component is turned to whatever angle shows its silhouette best'
      : plan.facings === 'run'
        ? `Every component is turned the same way: ${facingPhrase(assemblyDirection, isPlanView(cameraElevation))}`
        : 'A component drawn at several angles is one unchanged object that turns';
  return [PROJECTION_TEXT[projection], elevation, 'The same camera sees every component', turn];
}
