import type { SheetPlan } from '../../types/components.ts';
import type { SubjectCategory } from '../../types/subject.ts';
import { listsRepeatingPieces } from './exclusions.ts';

/**
 * What `CATEGORY_EXCLUSION_TEXT` bans, per category, worded for a caption as the state each ban protects.
 *
 * Ideogram takes no negative prompt and advises "Say what you want, not what you don't", so a rider is
 * kept off a mount by calling it riderless rather than by naming a rider to avoid. Each sentence follows
 * the one that describes the background, which is what “that background” refers to.
 * https://docs.ideogram.ai/prompting/prompting
 */
export const CAPTION_EXCLUSION_TEXT: Readonly<Record<SubjectCategory, (plan: SheetPlan) => string>> = {
  CHARACTER: () =>
    'Each component is alone on that background, with only the clothing and equipment the subject description gives it',
  CREATURE: () =>
    'Each component is the creature alone, riderless and unattended, wearing only the tack the subject description names',
  OBJECT: () => 'Each component is the object by itself, free-standing and untouched',
  ITEM: () => 'Each component is the item by itself, free-standing and unheld',
  BUILDING: () => 'The architecture is unoccupied and uncluttered, with only that background around it',
  VEHICLE: () =>
    'Each component is the vehicle by itself, unoccupied, with clean, clear space under and around it',
  EFFECT: () =>
    'Each component is the effect by itself, with empty space where its source and its target would be',
  INTERFACE: () =>
    'Every panel, frame and button has only its own decoration, its content area left blank for the game to fill',
  TERRAIN: (plan) =>
    `The ground is natural, uninhabited and unbuilt${listsRepeatingPieces(plan) ? ', and a tile meant to repeat is evenly detailed across its whole face' : ''}`,
  PORTRAIT: () =>
    'The sitter is alone in every portrait, with only what the subject description gives them, and that background reaches right up to the silhouette',
  ICON: (plan) =>
    plan.backdrop === 'OWN_SQUARE'
      ? 'Each square contains its one listed subject and a simple backdrop, both kept inside its edges'
      : 'Each component is its one listed subject alone, and that background reaches right up to its silhouette',
  BACKGROUND: (plan) =>
    `Each component is scenery alone, unpeopled, leaving the playfield itself for the game to add${listsRepeatingPieces(plan) ? ', and each looping band is evenly detailed with two ends that match' : ''}`,
  FONT: () =>
    'Each character stands directly on that background, drawn exactly as its own entry describes it',
};
