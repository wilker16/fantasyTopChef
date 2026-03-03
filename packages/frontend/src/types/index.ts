/** Frontend-facing type definitions (mirrors backend types/index.ts) */

export interface ChefPublic {
  chefId: string;
  name: string;
  hometown: string;
  season: number;
  photoUrl: string;
  eliminated: boolean;
  eliminatedEpisode: number | null;
}

export interface LeaguePublic {
  leagueId: string;
  name: string;
  commissionerId: string;
  season: number;
  pickDeadline: string;
  isActive: boolean;
  isCommissioner: boolean;
  inviteCode?: string; // only returned to commissioner/admin
}

export interface ScoringRulesPublic {
  leagueId: string;
  quickfireWin: number;
  eliminationWin: number;
  quickfireBottom3: number;
  eliminationBottom3: number;
  quickfireTopMention: number;
  eliminationTopMention: number;
}

export interface UserPicksPublic {
  leagueId: string;
  userId: string;
  picks: string[]; // chefIds
  submittedAt: string;
  isLocked: boolean;
}

export type ScoringCategory =
  | 'quickfireWin'
  | 'eliminationWin'
  | 'quickfireBottom3'
  | 'eliminationBottom3'
  | 'quickfireTopMention'
  | 'eliminationTopMention';

export const SCORING_CATEGORY_LABELS: Record<ScoringCategory, string> = {
  quickfireWin: 'Quickfire Win',
  eliminationWin: 'Elimination Win',
  quickfireBottom3: 'Quickfire Bottom 3',
  eliminationBottom3: 'Elimination Bottom 3',
  quickfireTopMention: 'Quickfire Top Mention',
  eliminationTopMention: 'Elimination Top Mention',
};

export interface ScoreBreakdownLine {
  chefId: string;
  chefName: string;
  category: ScoringCategory;
  points: number;
}

export interface EpisodeScore {
  episodeNumber: number;
  points: number;
  breakdown: ScoreBreakdownLine[];
}

export interface MyScorePublic {
  userId: string;
  displayName: string;
  totalPoints: number;
  tiebreakerScore: number;
  episodeScores: Record<string, EpisodeScore>;
}

export interface StandingEntry {
  rank: number;
  userId: string;
  displayName: string;
  teamName?: string;
  totalPoints: number;
  tiebreakerScore: number;
  episodeScores: Record<string, number>;
  picks?: ChefPublic[];
}

export interface EpisodePublic {
  season: number;
  episodeNumber: number;
  airDate: string;
  title: string;
  quickfireWinner: string[];
  quickfireTop: string[];
  quickfireBottom3: string[];
  eliminationWinner: string[];
  eliminationTop: string[];
  eliminationBottom3: string[];
  eliminated: string | null;
  recap?: string;
}

export type TiebreakerQuestionType = 'chef_pick' | 'number' | 'free_text';

export interface TiebreakerQuestion {
  questionId: string;
  text: string;
  type: TiebreakerQuestionType;
  pointValue: number;
  correctAnswer: string | null;
}

export interface TiebreakerQuestionsPublic {
  leagueId: string;
  questions: TiebreakerQuestion[];
  answerDeadline: string | null;
}

export interface ChatMessage {
  messageId: string;
  leagueId: string;
  userId: string;
  displayName: string;
  teamName?: string;
  userPictureUrl: string;
  message: string;
  createdAt: string;
  SK: string;
}

export interface ChatResponse {
  messages: ChatMessage[];
  nextCursor: string | null;
}
