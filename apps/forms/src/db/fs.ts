// TODO consider web worker

const FORM_XML_DIR = 'formxml';
const FORM_ATTACHMENT_DIR = 'formattachment';

async function read(dirname: string, fileName: string): Promise<File | undefined> {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(dirname, { create: true });
  try {
    const fileHandle = await dir.getFileHandle(fileName);
    return fileHandle.getFile();
  } catch {
    // file doesn't exist
    return;
  }
};

function generateXmlFileName(projectId: number, formId: string) {
  return `form-xml-${projectId}-${formId}.xml`;
}

export async function readFormXml(projectId: number, formId: string): Promise<File | undefined> {
  return read(FORM_XML_DIR, generateXmlFileName(projectId, formId));
};

export async function writeFormXml(projectId: number, formId: string, xml: string) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(FORM_XML_DIR, { create: true });
  const fileHandle = await dir.getFileHandle(generateXmlFileName(projectId, formId), { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(xml);
  await writable.close();
};

function generateFormAttachmentFileName(projectId: number, formId: string, fileName: string) {
  return `form-attachment-${projectId}-${formId}-${fileName}`;
}

export async function writeFormAttachment(projectId: number, formId: string, fileName: string, response: Response) {
  // TODO change to taking the response.body and check before calling?
  if (!response.ok || !response.body) {
    return;
  }
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(FORM_ATTACHMENT_DIR, { create: true });
  const fileHandle = await dir.getFileHandle(generateFormAttachmentFileName(projectId, formId, fileName), { create: true });
  const writable = await fileHandle.createWritable();
  await response.body.pipeTo(writable);
};

export async function readFormAttachment(projectId: number, formId: string, fileName: string) {
  const combined = generateFormAttachmentFileName(projectId, formId, fileName);
  return read(FORM_ATTACHMENT_DIR, combined);
};
