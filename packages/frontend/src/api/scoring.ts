import { api } from './client';
import type { StandingEntry, EpisodePublic, MyScorePublic } from '../types';

export const scoringApi = {
  standings: (leagueId: string) =>
    api.get<StandingEntry[]>(`/api/v1/leagues/${leagueId}/standings`),
  myScores: (leagueId: string) =>
    api.get<MyScorePublic>(`/api/v1/leagues/${leagueId}/scores/me`),
  episodeScores: (leagueId: string, episodeNum: number) =>
    api.get<EpisodePublic>(`/api/v1/leagues/${leagueId}/scores/episode/${episodeNum}`),
  // Per-league read-only episode views
  getEpisodes: (leagueId: string) =>
    api.get<EpisodePublic[]>(`/api/v1/leagues/${leagueId}/episodes`),
};

// Admin-only episode management (global, not per-league)
export const adminEpisodesApi = {
  list: () =>
    api.get<EpisodePublic[]>('/api/v1/admin/episodes'),
  create: (data: unknown) =>
    api.post<EpisodePublic>('/api/v1/admin/episodes', data),
  update: (episodeNum: number, data: unknown) =>
    api.put<EpisodePublic>(`/api/v1/admin/episodes/${episodeNum}`, data),
};
