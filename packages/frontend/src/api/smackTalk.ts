import { api } from './client';
import type { ChatMessage, ChatResponse } from '../types';

export const chatApi = {
  list: (leagueId: string, cursor?: string, limit = 50) =>
    api.get<ChatResponse>(
      `/api/v1/leagues/${leagueId}/chat?limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`
    ),
  post: (leagueId: string, message: string) =>
    api.post<ChatMessage>(`/api/v1/leagues/${leagueId}/chat`, { message }),
};
