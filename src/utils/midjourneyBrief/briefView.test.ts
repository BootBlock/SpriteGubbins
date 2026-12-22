import { describe, expect, it } from 'vitest';
import { OBJECT_YAW } from '../../constants/promptText/index.ts';
import type { Direction } from '../../types/rendering.ts';
import { briefView } from './briefView.ts';

/**
 * Each facing as the brief words it, written out for all thirteen.
 *
 * Written out and not derived from the yaw table, so a turn that came to name the wrong side, which a
 * generator answers with a mirrored sprite, fails against words a person checked.
 */
const VIEWS: Readonly<Record<Direction, readonly [fromTheSide: string, fromAbove: string]>> = {
  front: ['facing the camera squarely, front in full view', 'front pointing to the bottom of the image'],
  'front-three-quarter': [
    'front turned three-quarters towards screen-right, its own right side leading',
    'front pointing to the bottom-right of the image',
  ],
  'right side': [
    'full profile facing screen-right, its own right side to the camera',
    'front pointing to the right of the image',
  ],
  'back-three-quarter': [
    'rear turned three-quarters to the camera, its own right side leading, front turned away',
    'front pointing to the top-right of the image',
  ],
  back: ['facing directly away, rear in full view', 'front pointing to the top of the image'],
  south: ['facing the camera squarely, front in full view', 'front pointing to the bottom of the image'],
  'south-west': [
    'front turned three-quarters towards screen-left, its own left side leading',
    'front pointing to the bottom-left of the image',
  ],
  west: [
    'full profile facing screen-left, its own left side to the camera',
    'front pointing to the left of the image',
  ],
  'north-west': [
    'rear turned three-quarters to the camera, its own left side leading, front turned away',
    'front pointing to the top-left of the image',
  ],
  north: ['facing directly away, rear in full view', 'front pointing to the top of the image'],
  'north-east': [
    'rear turned three-quarters to the camera, its own right side leading, front turned away',
    'front pointing to the top-right of the image',
  ],
  east: [
    'full profile facing screen-right, its own right side to the camera',
    'front pointing to the right of the image',
  ],
  'south-east': [
    'front turned three-quarters towards screen-right, its own right side leading',
    'front pointing to the bottom-right of the image',
  ],
};

const DIRECTIONS = Object.keys(VIEWS) as Direction[];

describe('briefView', () => {
  it('covers every facing the app can ask for', () => {
    expect([...DIRECTIONS].sort()).toEqual(Object.keys(OBJECT_YAW).sort());
    expect(DIRECTIONS).toHaveLength(13);
  });

  it.each(DIRECTIONS)(
    'names %s and which of the subject’s own sides is nearer, seen from the side',
    (direction) => {
      expect(briefView(direction, false)).toBe(`${direction} (${VIEWS[direction][0]})`);
    },
  );

  it.each(DIRECTIONS)('names %s and where the front points, seen from directly overhead', (direction) => {
    expect(briefView(direction, true)).toBe(`${direction} (${VIEWS[direction][1]})`);
  });

  it('names the left side for the western facings and the right side for the eastern ones', () => {
    // The mirror defect in one assertion: a facing and its mirror image must never read alike.
    for (const planView of [false, true]) {
      for (const [west, east] of [
        ['south-west', 'south-east'],
        ['west', 'east'],
        ['north-west', 'north-east'],
      ] as const) {
        const [left, right] = [briefView(west, planView), briefView(east, planView)];
        expect(left, west).toContain('left');
        expect(left, west).not.toContain('right');
        expect(right, east).toContain('right');
        expect(right, east).not.toContain('left');
      }
    }
  });

  it('says the same of a facing in the compass set and its twin in the classic set', () => {
    const worded = (direction: Direction, planView: boolean): string =>
      briefView(direction, planView).slice(direction.length);
    for (const planView of [false, true]) {
      for (const [classic, compass] of [
        ['front', 'south'],
        ['front-three-quarter', 'south-east'],
        ['right side', 'east'],
        ['back-three-quarter', 'north-east'],
        ['back', 'north'],
      ] as const) {
        expect(worded(classic, planView), classic).toBe(worded(compass, planView));
      }
    }
  });
});
