import { describe, expect, it } from 'vitest';
import { TIME_ZONE } from './index';

describe('shared', () => {
  it('uses Europe/Berlin as time zone', () => {
    expect(TIME_ZONE).toBe('Europe/Berlin');
  });
});
