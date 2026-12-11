import { createContext, useContext, type ReactNode } from 'react';
import { httpApi, type Api } from './api';

const ApiContext = createContext<Api>(httpApi);

export function ApiProvider({ api, children }: { api: Api; children: ReactNode }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export const useApi = (): Api => useContext(ApiContext);
