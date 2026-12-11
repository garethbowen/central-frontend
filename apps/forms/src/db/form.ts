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

export async function getById(projectId: number, xmlFormId: string, draft: boolean, st?: string | null): Promise<Form> {
  // TODO if !draft ?
  const local = await getFormById(projectId, xmlFormId);
  if (local) {
    return local;
  }

  const remote = await fetchByFormId(projectId, xmlFormId, draft, st);
  if (!draft) {
    const attachments = await fetchFormAttachments(projectId, xmlFormId, draft, st);
    await Promise.all(attachments.map(async attachment => {
      const response = await fetchFormAttachment(remote, attachment.name, st);
      return writeFormAttachment(projectId, xmlFormId, attachment.name, response);
    }));
    await setForm(remote);
  }
  return remote;
};

export async function getByEnketoId(enketoId: string, st?: string | null): Promise<Form> {
  const local = await getFormByEnketoId(enketoId);
  if (local) {
    return local;
  }

  const remote = await fetchByEnketoId(enketoId, st);
  await setForm(remote);
  return remote;
};

export async function getFormXml(projectId: number, formId: string, draft: boolean, st?: string | null): Promise<string> {
  // TODO if !draft ?
  const local = await readFormXml(projectId, formId);
  if (local) {
    // TODO should we modify webforms vue component to take a file handle?
    return await local.text();
  }
  const xml = await fetchFormXml(projectId, formId, draft, st);
  await writeFormXml(projectId, formId, xml);
  return xml;
};

export async function getFormAttachment(form: Form, fileName: string, st?: string | null): Promise<Response> {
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
