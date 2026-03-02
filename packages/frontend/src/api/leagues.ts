import { api } from './client';
import type { LeaguePublic, ScoringRulesPublic } from '../types';

export const leaguesApi = {
  create: (body: { name: string; pickDeadline: string }) =>
    api.post<{ leagueId: string; inviteCode: string }>('/api/v1/leagues', body),
  myLeagues: () => api.get<LeaguePublic[]>('/api/v1/leagues/my'),
  get: (leagueId: string) => api.get<LeaguePublic>(`/api/v1/leagues/${leagueId}`),
  join: (inviteCode: string) =>
    api.post<{ leagueId: string }>('/api/v1/leagues/join', { inviteCode }),
  members: (leagueId: string) =>
    api.get<Array<{ userId: string; displayName: string; isCommissioner: boolean }>>(
      `/api/v1/leagues/${leagueId}/members`
    ),
  newInviteCode: (leagueId: string) =>
    api.post<{ inviteCode: string }>(`/api/v1/leagues/${leagueId}/invite`, {}),
  getScoringRules: (leagueId: string) =>
    api.get<ScoringRulesPublic>(`/api/v1/leagues/${leagueId}/scoring-rules`),
  setScoringRules: (leagueId: string, rules: ScoringRulesPublic) =>
    api.put<ScoringRulesPublic>(`/api/v1/leagues/${leagueId}/scoring-rules`, rules),
};
