import Dexie, { type EntityTable } from 'dexie';
import type { ClientConfig } from './client-config';
import type { Project } from '../utils/api';

interface ClientConfigDbo extends ClientConfig {
  id: number;
};

// TODO needs to be opt-out
export const db = new Dexie('ODKWebForms') as Dexie & {
  clientConfig: EntityTable<ClientConfigDbo, 'id'>;
  project: EntityTable<Project, 'id'>
};

const SINGLETON_ID = 1;

db.version(1).stores({
  clientConfig: 'id',
  project: 'id'
});

export function getClientConfig() {
  return db.clientConfig.get(SINGLETON_ID);
};

export function setClientConfig(clientConfig: ClientConfig) {
  const clientConfigDbo = { ...clientConfig, id: SINGLETON_ID };
  return db.clientConfig.upsert(SINGLETON_ID, clientConfigDbo);
};

export function getProject(id: number) {
  return db.project.get(id);
};

export function setProject(project: Project) {
  return db.project.put(project);
};
