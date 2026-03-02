import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, created, badRequest, forbidden, notFound, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import { recalculateLeagueScores } from '../../shared/scoring';
import type { Episode, LeagueMember, User } from '../../shared/types';

const isCommissionerOrAdmin = async (leagueId: string, userId: string): Promise<boolean> => {
  const [memberResult, userResult] = await Promise.all([
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })),
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: 'METADATA' } })),
  ]);
  const member = memberResult.Item as LeagueMember | undefined;
  const user = userResult.Item as User | undefined;
  return !!(member?.isCommissioner || user?.isAdmin);
};

const episodeSK = (num: number): string => `EPISODE#${String(num).padStart(2, '0')}`;

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId } = getAuthContext(event);
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // GET /api/v1/leagues/{leagueId}/episodes/{episodeNum}
    const singleEpMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/episodes\/(\d+)$/);
    if (singleEpMatch) {
      const leagueId = singleEpMatch[1];
      const epNum = parseInt(singleEpMatch[2], 10);

      if (method === 'GET') {
        const result = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: episodeSK(epNum) } })
        );
        if (!result.Item) return notFound('Episode not found');
        return ok(result.Item);
      }

      if (method === 'PUT') {
        if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');

        const body = parseBody<Partial<Episode>>(event);
        const existing = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: episodeSK(epNum) } })
        );
        if (!existing.Item) return notFound('Episode not found');

        const updated: Episode = {
          ...(existing.Item as Episode),
          ...body,
          PK: `LEAGUE#${leagueId}`,
          SK: episodeSK(epNum),
          leagueId,
          episodeNumber: epNum,
          enteredBy: userId,
          enteredAt: new Date().toISOString(),
        };

        await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: updated }));
        // Recalculate all scores after update
        await recalculateLeagueScores(leagueId);
        return ok(updated);
      }
    }

    // GET/POST /api/v1/leagues/{leagueId}/episodes
    const episodesMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/episodes$/);
    if (episodesMatch) {
      const leagueId = episodesMatch[1];

      if (method === 'GET') {
        const result = await ddb.send(
          new QueryCommand({
            TableName: TABLE_NAME,
            KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
            ExpressionAttributeValues: { ':pk': `LEAGUE#${leagueId}`, ':prefix': 'EPISODE#' },
            ScanIndexForward: true, // ascending episode order
          })
        );
        return ok(result.Items ?? []);
      }

      if (method === 'POST') {
        if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');

        const body = parseBody<{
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
        }>(event);

        if (!body.episodeNumber || !body.airDate) {
          return badRequest('episodeNumber and airDate are required');
        }

        const episode: Episode = {
          PK: `LEAGUE#${leagueId}`,
          SK: episodeSK(body.episodeNumber),
          leagueId,
          episodeNumber: body.episodeNumber,
          airDate: body.airDate,
          title: body.title ?? `Episode ${body.episodeNumber}`,
          quickfireWinner: body.quickfireWinner ?? [],
          quickfireTop: body.quickfireTop ?? [],
          quickfireBottom3: body.quickfireBottom3 ?? [],
          eliminationWinner: body.eliminationWinner ?? [],
          eliminationTop: body.eliminationTop ?? [],
          eliminationBottom3: body.eliminationBottom3 ?? [],
          eliminated: body.eliminated ?? null,
          enteredBy: userId,
          enteredAt: new Date().toISOString(),
        };

        await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: episode }));

        // Mark chef as eliminated if provided
        if (body.eliminated) {
          await ddb.send(
            new PutCommand({
              TableName: TABLE_NAME,
              Item: {
                PK: `CHEF#${body.eliminated}`,
                SK: 'METADATA',
              },
            })
          );
          // Use an UpdateCommand to avoid overwriting chef data
          const { UpdateCommand } = await import('@aws-sdk/lib-dynamodb');
          await ddb.send(
            new UpdateCommand({
              TableName: TABLE_NAME,
              Key: { PK: `CHEF#${body.eliminated}`, SK: 'METADATA' },
              UpdateExpression: 'SET eliminated = :true, eliminatedEpisode = :ep',
              ExpressionAttributeValues: { ':true': true, ':ep': body.episodeNumber },
            })
          );
        }

        // Recalculate all scores after new episode entry
        await recalculateLeagueScores(leagueId);

        return created(episode);
      }
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
