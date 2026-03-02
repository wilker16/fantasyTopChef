import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from './dynamodb';
import type {
  Episode,
  ScoringRules,
  UserPicks,
  MemberScore,
  EpisodeScore,
  ScoreBreakdownLine,
  ScoringCategory,
} from './types';

/**
 * After episode results are entered or updated, recalculate scores
 * for ALL members of the league and persist them.
 */
export const recalculateLeagueScores = async (leagueId: string): Promise<void> => {
  const pk = `LEAGUE#${leagueId}`;

  // 1. Load all items for this league in a single Query
  const leagueItems = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': pk },
    })
  );

  const items = leagueItems.Items ?? [];

  // 2. Extract the data we need
  const scoringRulesItem = items.find((i) => i.SK === 'SCORING_RULES') as ScoringRules | undefined;
  const episodes = items.filter((i) => i.SK.startsWith('EPISODE#')) as Episode[];
  const memberPicks = items.filter((i) => i.SK.startsWith('PICKS#')) as UserPicks[];
  const existingScores = items.filter((i) => i.SK.startsWith('SCORE#')) as MemberScore[];

  if (!scoringRulesItem) {
    console.warn(`No scoring rules for league ${leagueId}, skipping recalculation`);
    return;
  }

  const rules = scoringRulesItem;

  // 3. Build score map keyed by userId
  const scoreMap: Record<string, Omit<MemberScore, 'GSI2_PK' | 'GSI2_SK'>> = {};

  for (const picks of memberPicks) {
    const existing = existingScores.find((s) => s.SK === `SCORE#${picks.userId}`);
    scoreMap[picks.userId] = {
      PK: pk,
      SK: `SCORE#${picks.userId}`,
      leagueId,
      userId: picks.userId,
      displayName: existing?.displayName ?? picks.userId,
      totalPoints: 0,
      episodeScores: {},
      tiebreakerScore: existing?.tiebreakerScore ?? 0,
      lastUpdated: new Date().toISOString(),
    };
  }

  // 4. For each episode, compute points for each member
  for (const episode of episodes) {
    const epScore = computeEpisodeScores(episode, rules);

    for (const picks of memberPicks) {
      const memberScore = scoreMap[picks.userId];
      if (!memberScore) continue;

      const userPickSet = new Set(picks.picks);
      let episodePoints = 0;
      const breakdown: ScoreBreakdownLine[] = [];

      for (const line of epScore) {
        if (userPickSet.has(line.chefId)) {
          episodePoints += line.points;
          breakdown.push(line);
        }
      }

      const episodeScore: EpisodeScore = {
        episodeNumber: episode.episodeNumber,
        points: episodePoints,
        breakdown,
      };

      memberScore.episodeScores[String(episode.episodeNumber)] = episodeScore;
      memberScore.totalPoints += episodePoints;
    }
  }

  // 5. Add tiebreaker scores to totals
  for (const userId of Object.keys(scoreMap)) {
    scoreMap[userId].totalPoints += scoreMap[userId].tiebreakerScore;
  }

  // 6. Persist all MemberScore records
  const writes = Object.values(scoreMap).map((score) => {
    const item: MemberScore = {
      ...score,
      GSI2_PK: pk,
      GSI2_SK: score.totalPoints,
    };
    return ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
      })
    );
  });

  await Promise.all(writes);
  console.log(`Recalculated scores for ${writes.length} members in league ${leagueId}`);
};

/**
 * Compute per-chef scoring lines for a single episode based on the rules.
 * Returns a flat list of (chefId, category, points) lines.
 */
const computeEpisodeScores = (
  episode: Episode,
  rules: ScoringRules
): ScoreBreakdownLine[] => {
  const lines: ScoreBreakdownLine[] = [];

  const add = (chefIds: string[], category: ScoringCategory, points: number) => {
    for (const chefId of chefIds) {
      if (points !== 0) {
        lines.push({ chefId, chefName: chefId, category, points });
      }
    }
  };

  add(episode.quickfireWinner, 'quickfireWin', rules.quickfireWin);
  add(episode.quickfireTop, 'quickfireTopMention', rules.quickfireTopMention);
  add(episode.quickfireBottom3, 'quickfireBottom3', rules.quickfireBottom3);
  add(episode.eliminationWinner, 'eliminationWin', rules.eliminationWin);
  add(episode.eliminationTop, 'eliminationTopMention', rules.eliminationTopMention);
  add(episode.eliminationBottom3, 'eliminationBottom3', rules.eliminationBottom3);

  return lines;
};

/**
 * Build the CloudFront URL for a chef photo given the S3 key.
 */
export const photoUrl = (photoS3Key: string): string => {
  const cdnBase = process.env.CDN_BASE_URL ?? '';
  return cdnBase ? `${cdnBase}/assets/${photoS3Key}` : `/assets/${photoS3Key}`;
};
