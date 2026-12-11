import Dexie, { type EntityTable } from 'dexie';
import type { ClientConfig } from './client-config';
import type { Form, Project } from '../utils/api';

const SINGLETON_ID = 1;

interface ClientConfigDbo extends ClientConfig {
  id: number;
};

// TODO needs to be opt-out
// TODO we need to fetch even if a local one exists so we can update if it's changed
export const db = new Dexie('ODKWebForms') as Dexie & {
  clientConfig: EntityTable<ClientConfigDbo, 'id'>;
  project: EntityTable<Project, 'id'>;
  form: EntityTable<Form>
};

// TODO i think i need a better api here. something that wraps the utils/api.ts and this so caching is transparent
db.version(1).stores({
  clientConfig: '&id',
  project: '&id',
  form: '[projectId+xmlFormId], &enketoId'
});

export async function getClientConfig(): Promise<ClientConfig | undefined> {
  return db.clientConfig.get(SINGLETON_ID);
};

export function setClientConfig(clientConfig: ClientConfig) {
  const clientConfigDbo = { ...clientConfig, id: SINGLETON_ID };
  return db.clientConfig.upsert(SINGLETON_ID, clientConfigDbo);
};

export async function getProject(id: number): Promise<Project | undefined>  {
  return await db.project.get(id);
};

export function setProject(project: Project) {
  return db.project.put(project);
};

export async function getFormById(projectId: number, formId: string): Promise<Form | undefined> {
  return db.form.get([projectId, formId]);
};

export async function getFormByEnketoId(enketoId: string): Promise<Form | undefined> {
  const forms = await db.form.where({enketoId}).toArray();
  return forms[0];
};

export function setForm(form: Form) {
  return db.form.put(form);
};
