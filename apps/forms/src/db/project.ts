import  { type Project, getProject as fetchFromCentral } from '../utils/api';
import { getProject, setProject } from './index';

export async function get(id: number): Promise<Project> {
  const local = await getProject(id);
  if (local) {
    return local;
  }

  const remote = await fetchFromCentral(id);
  await setProject(remote);
  return remote;
};
