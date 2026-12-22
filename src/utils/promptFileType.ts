import type { TargetModelId } from '../types/output.ts';
import { takesCaption } from './takesCaption.ts';

/** What a downloaded prompt is saved as: the end of its name and the type the browser is told. */
export interface PromptFileType {
  readonly extension: 'md' | 'json';
  readonly mime: 'text/markdown' | 'application/json';
}

/**
 * The file type of a target's compiled prompt.
 *
 * The specification is Markdown. The caption is JSON, and a JSON file under a Markdown name opens in
 * the wrong editor and reads as a document with no markup.
 */
export function promptFileType(target: TargetModelId): PromptFileType {
  return takesCaption(target)
    ? { extension: 'json', mime: 'application/json' }
    : { extension: 'md', mime: 'text/markdown' };
}
