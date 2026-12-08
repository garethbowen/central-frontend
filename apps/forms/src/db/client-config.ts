import { getClientConfig, setClientConfig } from './index';

export interface ClientConfig {
  sentryDsn?: string;
  googleMapsKey?: string;
};

const fetchFromCentral = async (): Promise<ClientConfig> => {
  try {
    const response = await fetch('/client-config.json');
    // TODO check equality before updating stored?
    const result = await response.json() as ClientConfig;
    await setClientConfig(result);
    return result;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Failed to fetch /client-config.json', error);
    return {};
  }
};

export async function get(): Promise<ClientConfig> {
  const localConfig = await getClientConfig();
  // TODO we need to fetch even if a local one exists so we can update if it's changed
  if (localConfig) {
    return localConfig;
  }

  return fetchFromCentral();
};
