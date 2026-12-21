import  { type Project, getProject as fetchFromCentral } from '../utils/api';
import { getProject, setProject } from './index';

function equals(local: Project | undefined, remote: Project): boolean {
  return local?.id === remote.id &&
    local.verbs.length === remote.verbs.length &&
    local.verbs.every((verb) => remote.verbs.includes(verb));
}

async function getRemote(id: number, local: Project | undefined): Promise<Project> {
  const remote = await fetchFromCentral(id);
  if (!equals(local, remote)) {
    // TODO need to set some global dirty flag so we know to refresh on submit
    await setProject(remote);
  }
  return remote;
}

export async function get(id: number): Promise<Project> {
  const local = await getProject(id);
  const remote = getRemote(id, local);
  if (local) {
    return local;
  }
  return remote;
};
