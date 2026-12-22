import { describe, expect, it } from 'vitest';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { DEFAULT_PRESET } from '../constants/presets/index.ts';
import { TARGET_MODEL_IDS } from '../types/output.ts';
import { generatePrompt } from './promptCompiler.ts';
import { promptFileName } from './promptFileName.ts';
import { promptFileType } from './promptFileType.ts';

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

describe('promptFileType', () => {
  it.each(TARGET_MODEL_IDS)(
    'names a JSON file for %s exactly where its compiled prompt is JSON',
    (targetModel) => {
      // Held to the compiler rather than to a list of targets: the file says what is in it.
      const prompt = generatePrompt(DEFAULT_PRESET.category, DEFAULT_PRESET.subject, {
        ...DEFAULT_OUTPUT_CONFIG,
        targetModel,
      });
      const type = promptFileType(targetModel);

      expect(type).toEqual(
        isJson(prompt)
          ? { extension: 'json', mime: 'application/json' }
          : { extension: 'md', mime: 'text/markdown' },
      );
    },
  );

  it('gives the caption’s file the same stem as a specification’s', () => {
    expect(promptFileName('Mobile UI Kit', promptFileType('IDEOGRAM').extension)).toBe(
      'mobile-ui-kit-prompt.json',
    );
  });
});
