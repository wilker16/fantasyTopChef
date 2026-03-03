/**
 * DynamoDB entity type definitions.
 * All entities live in the single TopChefFantasy table.
 *
 * PK / SK patterns:
 *   Chef:             PK=CHEF#<chefId>         SK=METADATA
 *   User:             PK=USER#<userId>          SK=METADATA
 *   League:           PK=LEAGUE#<leagueId>      SK=METADATA
 *   LeagueMember:     PK=LEAGUE#<leagueId>      SK=MEMBER#<userId>
 *   ScoringRules:     PK=LEAGUE#<leagueId>      SK=SCORING_RULES
 *   UserPicks:        PK=LEAGUE#<leagueId>      SK=PICKS#<userId>
 *   Episode:          PK=SEASON#<season>        SK=EPISODE#<nn>  (global, not per-league)
 *   MemberScore:      PK=LEAGUE#<leagueId>      SK=SCORE#<userId>
 *   TiebreakerQs:     PK=LEAGUE#<leagueId>      SK=TIEBREAKERS
 *   TiebreakerAs:     PK=LEAGUE#<leagueId>      SK=TIEBREAKER_ANSWERS#<userId>
 *   SmackTalk:        PK=LEAGUE#<leagueId>#CHAT SK=MSG#<timestamp>#<msgId>
 *   InviteIndex:      PK=INVITE#<inviteCode>    SK=METADATA
 */

export interface Chef {
  PK: string; // CHEF#<chefId>
  SK: 'METADATA';
  chefId: string;
  name: string;
  hometown: string;
  season: number; // 23
  photoS3Key: string; // chefs/season23/<chefId>.webp
  eliminated: boolean;
  eliminatedEpisode: number | null;
  createdAt: string;
  // GSI-3
  GSI3_PK: number; // season number
  GSI3_SK: string; // chefId
}

export interface User {
  PK: string; // USER#<userId>
  SK: 'METADATA';
  userId: string; // Cognito sub
  email: string;
  displayName: string;
  googlePictureUrl: string;
  isAdmin: boolean;
  createdAt: string;
}

export interface League {
  PK: string; // LEAGUE#<leagueId>
  SK: 'METADATA';
  leagueId: string;
  name: string;
  commissionerId: string;
  inviteCode: string;
  season: number;
  pickDeadline: string; // ISO 8601 — when picks lock
  isActive: boolean;
  createdAt: string;
}

export interface LeagueMember {
  PK: string; // LEAGUE#<leagueId>
  SK: string; // MEMBER#<userId>
  leagueId: string;
  userId: string;
  displayName: string;
  teamName?: string;
  hasPaid?: boolean;
  isCommissioner: boolean;
  joinedAt: string;
  // GSI-1: get leagues for a user
  GSI1_PK: string; // USER#<userId>
  GSI1_SK: string; // LEAGUE#<leagueId>
}

export interface ScoringRules {
  PK: string; // LEAGUE#<leagueId>
  SK: 'SCORING_RULES';
  leagueId: string;
  quickfireWin: number;
  eliminationWin: number;
  quickfireBottom3: number; // typically negative
  eliminationBottom3: number; // typically negative
  quickfireTopMention: number;
  eliminationTopMention: number;
  updatedAt: string;
}

export interface UserPicks {
  PK: string; // LEAGUE#<leagueId>
  SK: string; // PICKS#<userId>
  leagueId: string;
  userId: string;
  picks: string[]; // exactly 6 chefIds
  submittedAt: string;
  isLocked: boolean;
}

export interface Episode {
  PK: string; // SEASON#<season>
  SK: string; // EPISODE#<nn> zero-padded (e.g., EPISODE#03)
  season: number; // 23
  episodeNumber: number;
  airDate: string;
  title: string;
  quickfireWinner: string[]; // chefIds
  quickfireTop: string[]; // chefIds (top mention, not winner)
  quickfireBottom3: string[]; // chefIds
  eliminationWinner: string[]; // chefIds
  eliminationTop: string[]; // chefIds (top mention, not winner)
  eliminationBottom3: string[]; // chefIds
  eliminated: string | null; // chefId of eliminated contestant
  recap?: string; // optional episode blog recap written by admin
  enteredBy: string; // userId of admin
  enteredAt: string;
}

export interface EpisodeScore {
  episodeNumber: number;
  points: number;
  breakdown: ScoreBreakdownLine[];
}

export interface ScoreBreakdownLine {
  chefId: string;
  chefName: string;
  category: ScoringCategory;
  points: number;
}

export type ScoringCategory =
  | 'quickfireWin'
  | 'eliminationWin'
  | 'quickfireBottom3'
  | 'eliminationBottom3'
  | 'quickfireTopMention'
  | 'eliminationTopMention';

export interface MemberScore {
  PK: string; // LEAGUE#<leagueId>
  SK: string; // SCORE#<userId>
  leagueId: string;
  userId: string;
  displayName: string;
  teamName?: string;
  totalPoints: number;
  episodeScores: Record<string, EpisodeScore>; // keyed by episodeNumber string
  tiebreakerScore: number;
  lastUpdated: string;
  // GSI-2: standings sorted by score
  GSI2_PK: string; // LEAGUE#<leagueId>
  GSI2_SK: number; // totalPoints (number for range sort)
}

export type TiebreakerQuestionType = 'chef_pick' | 'number' | 'free_text';

export interface TiebreakerQuestion {
  questionId: string;
  text: string;
  type: TiebreakerQuestionType;
  pointValue: number;
  correctAnswer: string | null; // null until commissioner grades
}

export interface TiebreakerQuestions {
  PK: string; // LEAGUE#<leagueId>
  SK: 'TIEBREAKERS';
  leagueId: string;
  questions: TiebreakerQuestion[];
  answerDeadline: string | null; // ISO 8601, null = no deadline set
  createdAt: string;
  updatedAt: string;
}

export interface TiebreakerAnswers {
  PK: string; // LEAGUE#<leagueId>
  SK: string; // TIEBREAKER_ANSWERS#<userId>
  leagueId: string;
  userId: string;
  answers: Record<string, string>; // questionId -> answer string
  submittedAt: string;
  score: number | null; // null until graded
}

export interface SmackTalkMessage {
  PK: string; // LEAGUE#<leagueId>#CHAT
  SK: string; // MSG#<timestamp-ms>#<messageId>
  messageId: string;
  leagueId: string;
  userId: string;
  displayName: string;
  teamName?: string;
  userPictureUrl: string;
  message: string;
  createdAt: string;
}

export interface InviteIndex {
  PK: string; // INVITE#<inviteCode>
  SK: 'METADATA';
  inviteCode: string;
  leagueId: string;
  createdAt: string;
}

// API response shapes (what the frontend sees)
export interface ChefPublic {
  chefId: string;
  name: string;
  hometown: string;
  season: number;
  photoUrl: string; // CloudFront URL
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
  memberCount: number;
}

export interface StandingEntry {
  rank: number;
  userId: string;
  displayName: string;
  teamName?: string;
  totalPoints: number;
  tiebreakerScore: number;
  episodeScores: Record<string, number>;
  picks?: ChefPublic[]; // populated if picks are revealed
}
