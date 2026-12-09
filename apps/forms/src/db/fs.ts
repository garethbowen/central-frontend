// TODO consider web worker

const FORM_XML_DIR = 'formxml';

async function read(dirname: string, filename: string): Promise<File | undefined> {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(dirname, { create: true });
  try {
    const fileHandle = await dir.getFileHandle(filename);
    return fileHandle.getFile();
  } catch {
    // file doesn't exist
    return;
  }
};

function generateXmlFilename(projectId: number, formId: string) {
  return `form-xml-${projectId}-${formId}.xml`;
}

export async function readFormXml(projectId: number, formId: string): Promise<File | undefined> {
  return read(FORM_XML_DIR, generateXmlFilename(projectId, formId));
};

export async function writeFormXml(projectId: number, formId: string, xml: string) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(FORM_XML_DIR, { create: true });
  const fileHandle = await dir.getFileHandle(generateXmlFilename(projectId, formId), { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(xml);
  await writable.close();
};
