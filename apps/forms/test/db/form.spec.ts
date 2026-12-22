import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getFormAttachments, getFormByFormId, getFormAttachment as fetchFormAttachment, getFormXml as fetchFormXml, type Form, getFormByEnketoId } from '../../src/utils/api';
import { getByEnketoId, getById, getFormAttachment, getFormXml } from '../../src/db/form';
import { clearAllTables, clearFs } from './clear';

vi.mock('../../src/utils/api', () => ({
  getFormByFormId: vi.fn(),
  getFormByEnketoId: vi.fn(),
  getFormAttachment: vi.fn(),
  getFormAttachments: vi.fn(),
  getFormXml: vi.fn(),
}));

describe('form db', () => {

  beforeEach(async () => {
    await clearAllTables();
    await clearFs();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  const FORM: Form = {
    name: 'questions',
    xmlFormId: 'qs',
    version: 'v1',
    projectId: 5,
    enketoId: 'abc',
    enketoOnceId: 'def',
    state: 'open',
    draft: false,
    webformsEnabled: true,
    autosaveEnabled: true,
    once: false
  };

  describe('getById', () => {

    it('throws when offline and no cache', async () => {
      vi.mocked(getFormByFormId).mockThrow(new TypeError('offline'));
      await expect(() => getById(5, 'qs', false)).rejects.toThrow();
    });

    it('fetches when no local form found', async () => {
      vi.mocked(getFormByFormId).mockResolvedValue(FORM);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([]);
      const actual = await getById(5, 'qs', false);
      expect(actual.name).toEqual('questions');
      expect(actual.version).toEqual('v1');
      expect(getFormByFormId).toHaveBeenCalledTimes(1);
      expect(getFormAttachments).toHaveBeenCalledTimes(1);
    });

    it('loads from cache when offline', async () => {
      vi.mocked(getFormByFormId)
        .mockResolvedValueOnce(FORM)
        .mockThrow(new TypeError('offline'));
      vi.mocked(fetchFormXml)
        .mockResolvedValueOnce('<xml/>')
        .mockThrow(new TypeError('offline'));
      vi.mocked(getFormAttachments)
        .mockResolvedValueOnce([])
        .mockThrow(new TypeError('offline'));
      const actual = await getById(5, 'qs', false);
      expect(actual.name).toEqual('questions');
      expect(actual.version).toEqual('v1');
      const cached = await getById(5, 'qs', false);
      expect(cached.name).toEqual('questions');
      expect(cached.version).toEqual('v1');
    });

    it('fetches all attachments', async () => {
      vi.mocked(getFormByFormId).mockResolvedValue(FORM);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([ { name: 'found.csv' } ]);
      vi.mocked(fetchFormAttachment).mockResolvedValue(new Response('my,csv,file'));
      const actual = await getById(5, 'qs', false);
      expect(actual.name).toEqual('questions');
      expect(actual.version).toEqual('v1');
      expect(getFormByFormId).toHaveBeenCalledTimes(1);
      const actualAttachment = await getFormAttachment(FORM, 'found.csv');
      const attachmentBody = await actualAttachment.text();
      expect(attachmentBody).toEqual('my,csv,file');
    });

    it('updates local form when remote has changed', async () => {
      const updatedForm = { ...FORM, version: 'v2' };
      vi.mocked(getFormByFormId)
        .mockResolvedValueOnce(FORM)
        .mockResolvedValue(updatedForm);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([]);
      const first = await getById(5, 'qs', false);
      const second = await getById(5, 'qs', false);
      expect(first).toEqual(FORM);
      expect(second).toEqual(FORM);
      expect(getFormByFormId).toHaveBeenCalledTimes(2);
      await vi.waitFor(async () => {
        const actual = await getById(5, 'qs', false);
        expect(actual.version).toEqual('v2');
      });
    });

    it('draft requests skip the cache', async () => {
      const updatedForm = { ...FORM, version: 'v2' };
      vi.mocked(getFormByFormId)
        .mockResolvedValueOnce(FORM)
        .mockResolvedValue(updatedForm);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([]);
      const first = await getById(5, 'qs', false);
      const draft = await getById(5, 'qs', true);
      expect(first).toEqual(FORM);
      expect(draft).toEqual(updatedForm);
      expect(getFormByFormId).toHaveBeenCalledTimes(2);
    });
  });

  describe('getByEnketoId', () => {
    it('fetches when no local form found', async () => {
      vi.mocked(getFormByEnketoId).mockResolvedValue(FORM);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([]);
      const actual = await getByEnketoId('abc');
      expect(actual.name).toEqual('questions');
      expect(actual.version).toEqual('v1');
      expect(getFormByEnketoId).toHaveBeenCalledTimes(1);
      expect(getFormAttachments).toHaveBeenCalledTimes(1);
    });

    it('fetches all attachments', async () => {
      vi.mocked(getFormByEnketoId).mockResolvedValue(FORM);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([ { name: 'found.csv' } ]);
      vi.mocked(fetchFormAttachment).mockResolvedValue(new Response('my,csv,file'));
      const actual = await getByEnketoId('abc');
      expect(actual.name).toEqual('questions');
      expect(actual.version).toEqual('v1');
      expect(getFormByEnketoId).toHaveBeenCalledTimes(1);
      const actualAttachment = await getFormAttachment(FORM, 'found.csv');
      const attachmentBody = await actualAttachment.text();
      expect(attachmentBody).toEqual('my,csv,file');
    });

    it('updates local form when remote has changed', async () => {
      const updatedForm = { ...FORM, version: 'v2' };
      vi.mocked(getFormByEnketoId)
        .mockResolvedValueOnce(FORM)
        .mockResolvedValue(updatedForm);
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      vi.mocked(getFormAttachments).mockResolvedValue([]);
      const first = await getByEnketoId('abc');
      const second = await getByEnketoId('abc');
      expect(first).toEqual(FORM);
      expect(second).toEqual(FORM);
      expect(getFormByEnketoId).toHaveBeenCalledTimes(2);
      await vi.waitFor(async () => {
        const actual = await getByEnketoId('abc');
        expect(actual.version).toEqual('v2');
      });
    });
  });

  describe('getFormXml', () => {
    it('fetches when no local xml found', async () => {
      vi.mocked(fetchFormXml).mockResolvedValue('<xml/>');
      const actual = await getFormXml(5, 'qs', false);
      expect(actual).toEqual('<xml/>');
    });

    it('skips cache when draft', async () => {
      vi.mocked(fetchFormXml)
        .mockResolvedValueOnce('<xml>1</xml>')
        .mockResolvedValue('<xml>2</xml>');
      const actual = await getFormXml(5, 'qs', false);
      expect(actual).toEqual('<xml>1</xml>');
      const cached = await getFormXml(5, 'qs', false);
      expect(cached).toEqual('<xml>1</xml>');
      const updated = await getFormXml(5, 'qs', true);
      expect(updated).toEqual('<xml>2</xml>');
    });
  });
});

