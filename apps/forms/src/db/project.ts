import  { type Project, getProject as fetchFromCentral } from '../utils/api';
import { getProject, setProject } from './index';

export async function get(id: number): Promise<Project> {
  const localConfig = await getProject(id);
  // TODO we need to fetch even if a local one exists so we can update if it's changed
  if (localConfig) {
    return localConfig;
  }

  const remote = await fetchFromCentral(id);
  await setProject(remote);
  return remote;
};
