import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProject, type Project } from '../../src/utils/api';
import { get } from '../../src/db/project';
import { clearAllTables } from './clear';

vi.mock('../../src/utils/api', () => ({
  getProject: vi.fn()
}));

describe('project db', () => {

  beforeEach(async () => {
    await clearAllTables();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('get', () => {
    it('fetches when no local project found', async () => {
      const expected: Project = { id: 5, verbs: [ 'run' ] };
      vi.mocked(getProject).mockResolvedValue(expected);
      const actual = await get(5);
      expect(actual).toEqual(expected);
      expect(getProject).toHaveBeenCalledTimes(1);
    });

    it('fetches local project on subsequent requests', async () => {
      const expected: Project = { id: 5, verbs: [ 'run' ] };
      vi.mocked(getProject).mockResolvedValue(expected);
      await get(5);
      const actual = await get(5);
      expect(actual).toEqual(expected);
      expect(getProject).toHaveBeenCalledTimes(2);
    });

    it('updates local project when remote has changed', async () => {
      const initial: Project = { id: 5, verbs: [ 'run' ] };
      const expected: Project = { id: 5, verbs: [ 'walk' ] };
      vi.mocked(getProject)
        .mockResolvedValueOnce(initial)
        .mockResolvedValue(expected);
      const first = await get(5);
      const second = await get(5);
      expect(first).toEqual(initial);
      expect(second).toEqual(initial);
      await vi.waitFor(async () => {
        const actual = await get(5);
        expect(actual).toEqual(expected);
      });
    });
  });
});
