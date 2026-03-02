import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME, GSI2_LEAGUE_STANDINGS } from '../../shared/dynamodb';
import { ok, notFound, internalError } from '../../shared/response';
import { getAuthContext } from '../../shared/auth';
import type { MemberScore, StandingEntry, Chef } from '../../shared/types';

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId } = getAuthContext(event);
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // GET /api/v1/leagues/{leagueId}/standings
    const standingsMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/standings$/);
    if (standingsMatch && method === 'GET') {
      const leagueId = standingsMatch[1];

      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: GSI2_LEAGUE_STANDINGS,
          KeyConditionExpression: 'GSI2_PK = :pk',
          ExpressionAttributeValues: { ':pk': `LEAGUE#${leagueId}` },
          ScanIndexForward: false, // descending by totalPoints
        })
      );

      const scores = (result.Items ?? []) as MemberScore[];
      const standings: StandingEntry[] = scores.map((s, i) => ({
        rank: i + 1,
        userId: s.userId,
        displayName: s.displayName,
        teamName: s.teamName,
        totalPoints: s.totalPoints,
        tiebreakerScore: s.tiebreakerScore,
        episodeScores: Object.fromEntries(
          Object.entries(s.episodeScores).map(([ep, es]) => [ep, es.points])
        ),
      }));

      return ok(standings);
    }

    // GET /api/v1/leagues/{leagueId}/scores/me
    const myScoresMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/scores\/me$/);
    if (myScoresMatch && method === 'GET') {
      const leagueId = myScoresMatch[1];
      const result = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `SCORE#${userId}` } })
      );
      if (!result.Item) return ok({ totalPoints: 0, episodeScores: {}, tiebreakerScore: 0 });

      const score = result.Item as MemberScore;

      // Enrich breakdown lines with chef names
      const enrichedScores = await enrichEpisodeScores(score);
      return ok({ ...score, episodeScores: enrichedScores });
    }

    // GET /api/v1/leagues/{leagueId}/scores/episode/{num}
    const epScoresMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/scores\/episode\/(\d+)$/);
    if (epScoresMatch && method === 'GET') {
      const leagueId = epScoresMatch[1];
      const epNum = epScoresMatch[2];

      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: GSI2_LEAGUE_STANDINGS,
          KeyConditionExpression: 'GSI2_PK = :pk',
          ExpressionAttributeValues: { ':pk': `LEAGUE#${leagueId}` },
          ScanIndexForward: false,
        })
      );

      const scores = (result.Items ?? []) as MemberScore[];
      const epScores = scores.map((s) => ({
        userId: s.userId,
        displayName: s.displayName,
        episodePoints: s.episodeScores[epNum]?.points ?? 0,
        breakdown: s.episodeScores[epNum]?.breakdown ?? [],
      }));

      return ok(epScores.sort((a, b) => b.episodePoints - a.episodePoints));
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};

/** Enrich score breakdown lines with chef names from DynamoDB */
const enrichEpisodeScores = async (score: MemberScore): Promise<typeof score.episodeScores> => {
  // Collect all unique chefIds referenced in breakdowns
  const chefIds = new Set<string>();
  for (const es of Object.values(score.episodeScores)) {
    for (const line of es.breakdown) chefIds.add(line.chefId);
  }

  // Batch fetch chef names
  const chefNames: Record<string, string> = {};
  await Promise.all(
    [...chefIds].map(async (id) => {
      const r = await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `CHEF#${id}`, SK: 'METADATA' } }));
      if (r.Item) {
        const chef = r.Item as Chef;
        chefNames[id] = chef.name;
      }
    })
  );

  // Inject names
  const enriched = { ...score.episodeScores };
  for (const es of Object.values(enriched)) {
    for (const line of es.breakdown) {
      line.chefName = chefNames[line.chefId] ?? line.chefId;
    }
  }
  return enriched;
};
