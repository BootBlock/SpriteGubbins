import { afterEach, beforeEach, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QUANTISE_DEFAULT_DIALS } from '../../constants/quantiseDials.ts';
import { sheetSeriesFor } from '../../constants/sheetPlans/index.ts';
import { useOutputStore } from '../../stores/useOutputStore.ts';
import { useQuantiseAnswerStore } from '../../stores/useQuantiseAnswerStore.ts';
import { useQuantiseStore } from '../../stores/useQuantiseStore.ts';
import { useSubjectStore } from '../../stores/useSubjectStore.ts';
import { FULL_BLEED_OVERLAY } from '../../test/fullBleedOverlay.ts';
import { quantiseImage } from '../../utils/quantiseImage.ts';
import { AtlasMeasuredSprites } from './AtlasMeasuredSprites.tsx';

/** The answer store as the worker leaves it over a sheet that came apart like the overlay sheet. */
beforeEach(() => {
  const image = new ImageData(1, 1);
  const settings = { ...QUANTISE_DEFAULT_DIALS, grid: 1, key: null, reduction: null };
  useQuantiseStore.getState().setSource({ name: 'icons_fullbleed.png', image });
  useQuantiseAnswerStore.setState({
    succeeded: { settings, result: { ...quantiseImage(image, settings), sprites: FULL_BLEED_OVERLAY } },
  });
  useSubjectStore.getState().setCategory('ICON');
  const { category, subject } = useSubjectStore.getState();
  const { directionalMode, directions } = useOutputStore.getState().output;
  // The overlay sheet closes the series.
  const { length } = sheetSeriesFor(category, subject, directionalMode, directions);
  useOutputStore.getState().setOutputField('sheetIndex', length - 1);
});

afterEach(() => {
  useQuantiseStore.getState().clear();
  useOutputStore.setState(useOutputStore.getInitialState());
  useSubjectStore.setState(useSubjectStore.getInitialState());
});

it('holds the pieces a download writes against the plan, as the Sprites panel does', () => {
  render(<AtlasMeasuredSprites componentCount={14} usableBounds={256} />);

  expect(screen.getByText('✓ 18 sprites in 14 pieces, as asked for')).toBeInTheDocument();
});

it('still reports a sheet that holds another number of pieces', () => {
  render(<AtlasMeasuredSprites componentCount={12} usableBounds={256} />);

  expect(screen.getByText('⚠ 18 sprites in 14 pieces, against 12 asked for')).toBeInTheDocument();
});
