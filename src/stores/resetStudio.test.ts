import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_OUTPUT_CONFIG } from '../constants/output/index.ts';
import { DEFAULT_PRESET } from '../constants/presets/index.ts';
import { resetStudio } from './resetStudio.ts';
import { useOutputStore } from './useOutputStore.ts';
import { useSubjectStore } from './useSubjectStore.ts';

describe('resetStudio', () => {
  beforeEach(() => {
    resetStudio();
    useSubjectStore.getState().openStudio();
  });

  it('puts the category, the subject and the output back to what a first visit opens on', () => {
    useSubjectStore.getState().setCategory('ICON');
    useOutputStore.getState().setOutputField('targetModel', 'MIDJOURNEY');

    resetStudio();

    const { category, subject } = useSubjectStore.getState();
    expect(category).toBe(DEFAULT_PRESET.category);
    expect(subject).toEqual(DEFAULT_PRESET.subject);
    expect(useOutputStore.getState().output).toEqual(DEFAULT_OUTPUT_CONFIG);
  });

  it('is one act, so a single Undo has the whole studio back', () => {
    useSubjectStore.getState().setCategory('ICON');
    useOutputStore.getState().setOutputField('targetModel', 'MIDJOURNEY');
    const { subject } = useSubjectStore.getState();
    const { output } = useOutputStore.getState();

    resetStudio();
    useSubjectStore.getState().undoStudio();

    expect(useSubjectStore.getState().category).toBe('ICON');
    expect(useSubjectStore.getState().subject).toEqual(subject);
    expect(useOutputStore.getState().output).toEqual(output);
  });
});
