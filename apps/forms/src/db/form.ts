import  {
  type Form,
  getFormByFormId as fetchByFormId,
  getFormByEnketoId as fetchByEnketoId,
  getFormXml as fetchFormXml,
  getFormAttachments as fetchFormAttachments,
  getFormAttachment as fetchFormAttachment
} from '../utils/api';
import { readFormXml, writeFormXml, writeFormAttachment, readFormAttachment } from './fs';
import { getFormById, getFormByEnketoId, setForm } from './index';

async function updateAllAttachments(form: Form, draft: boolean, st?: string | null) {
  const attachments = await fetchFormAttachments(form.projectId, form.xmlFormId, draft, st);
  await Promise.all(attachments.map(async attachment => {
    const response = await fetchFormAttachment(form, attachment.name, st);
    return writeFormAttachment(form.projectId, form.xmlFormId, attachment.name, response);
  }));
};

async function updateFormXml(projectId: number, formId: string, draft: boolean, st?: string | null): Promise<string> {
  const xml = await fetchFormXml(projectId, formId, draft, st);
  await writeFormXml(projectId, formId, xml);
  return xml;
}

async function updateForm(local: Form | undefined, remote: Form, draft: boolean, st?: string | null): Promise<Form> {
  if (local?.version === remote.version) {
    return local;
  }
  await Promise.all([
    updateAllAttachments(remote, draft, st),
    updateFormXml(remote.projectId, remote.xmlFormId, draft, st)
  ]);
  await setForm(remote);
  return remote;
};

async function getRemoteById(local: Form | undefined, projectId: number, xmlFormId: string, draft: boolean, st?: string | null): Promise<Form> {
  const remote = await fetchByFormId(projectId, xmlFormId, draft, st);
  return updateForm(local, remote, draft, st);
};

async function getRemoteByEnketoId(local: Form | undefined, enketoId: string, st?: string | null): Promise<Form> {
  const remote = await fetchByEnketoId(enketoId, st);
  return updateForm(local, remote, false, st);
};

async function tryUpdateCache<T>(local: T | undefined, update: () => Promise<T>): Promise<T> {
  const remote = update(); // don't await, so the update happens in the background
  void remote.catch(() => {
    // quietly handle errors when updating the cache in the background
  });
  if (local) {
    return local;
  }
  return remote;
};

export async function getById(projectId: number, xmlFormId: string, draft: boolean, st?: string | null): Promise<Form> {
  if (draft) {
    return fetchByFormId(projectId, xmlFormId, draft, st);
  }
  const local = await getFormById(projectId, xmlFormId);
  return tryUpdateCache(local, () => getRemoteById(local, projectId, xmlFormId, draft, st));
};

export async function getByEnketoId(enketoId: string, st?: string | null): Promise<Form> {
  const local = await getFormByEnketoId(enketoId);
  return tryUpdateCache(local, () => getRemoteByEnketoId(local, enketoId, st));
};

export async function getFormXml(projectId: number, formId: string, draft: boolean, st?: string | null): Promise<string> {
  if (draft) {
    return await fetchFormXml(projectId, formId, draft, st);
  }
  const local = await readFormXml(projectId, formId);
  if (local) {
    return await local.text();
  }
  return updateFormXml(projectId, formId, draft, st);
};

export async function getFormAttachment(form: Form, fileName: string, st?: string | null): Promise<Response> {
  if (form.draft) {
    return await fetchFormAttachment(form, fileName, st);
  }
  const local = await readFormAttachment(form.projectId, form.xmlFormId, fileName);
  if (local) {
    return new Response(local, {
      status: 200,
      headers: {
        'Content-Type': local.type,
        'Content-Length': local.size.toString(),
      },
    });
  }
  const remote = await fetchFormAttachment(form, fileName, st);
  await writeFormAttachment(form.projectId, form.xmlFormId, fileName, remote);
  return remote;
};
