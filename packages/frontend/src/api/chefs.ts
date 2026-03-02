import { api } from './client';
import type { ChefPublic } from '../types';

export const chefsApi = {
  list: () => api.get<ChefPublic[]>('/api/v1/chefs'),
  get: (chefId: string) => api.get<ChefPublic>(`/api/v1/chefs/${chefId}`),
};
