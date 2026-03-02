import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, PutCommand, QueryCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, created, badRequest, forbidden, notFound, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import { photoUrl, recalculateAllLeagues } from '../../shared/scoring';
import type { Episode, User, Chef } from '../../shared/types';

const SEASON = 23;
const SEASON_PK = `SEASON#${SEASON}`;
const episodeSK = (num: number): string => `EPISODE#${String(num).padStart(2, '0')}`;

const requireAdmin = async (userId: string): Promise<boolean> => {
  const result = await ddb.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: 'METADATA' } })
  );
  const user = result.Item as User | undefined;
  return user?.isAdmin === true;
};

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId } = getAuthContext(event);

    // Ensure user record exists (upsert on every admin request)
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    if (!(await requireAdmin(userId))) return forbidden('Admin only');

    // GET /api/v1/admin/leagues
    if (path === '/api/v1/admin/leagues' && method === 'GET') {
      // Scan for all league METADATA items (small dataset)
      const result = await ddb.send(
        new ScanCommand({
          TableName: TABLE_NAME,
          FilterExpression: 'SK = :sk',
          ExpressionAttributeValues: { ':sk': 'METADATA' },
        })
      );
      const leagues = (result.Items ?? []).filter((i) => (i.PK as string).startsWith('LEAGUE#'));
      return ok(leagues);
    }

    // GET /api/v1/admin/users
    if (path === '/api/v1/admin/users' && method === 'GET') {
      const result = await ddb.send(
        new ScanCommand({
          TableName: TABLE_NAME,
          FilterExpression: 'SK = :sk AND begins_with(PK, :prefix)',
          ExpressionAttributeValues: { ':sk': 'METADATA', ':prefix': 'USER#' },
        })
      );
      return ok(result.Items ?? []);
    }

    // PUT /api/v1/admin/users/{userId}
    const userMatch = path.match(/^\/api\/v1\/admin\/users\/([^/]+)$/);
    if (userMatch && method === 'PUT') {
      const targetUserId = userMatch[1];
      const body = parseBody<{ isAdmin: boolean }>(event);

      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: `USER#${targetUserId}`, SK: 'METADATA' },
          UpdateExpression: 'SET isAdmin = :isAdmin',
          ExpressionAttributeValues: { ':isAdmin': body.isAdmin },
        })
      );
      return ok({ userId: targetUserId, isAdmin: body.isAdmin });
    }

    // POST /api/v1/admin/chefs — add a new chef
    if (path === '/api/v1/admin/chefs' && method === 'POST') {
      const body = parseBody<{ name: string; hometown: string; chefId?: string }>(event);
      if (!body.name || !body.hometown) return badRequest('name and hometown are required');

      const chefId = body.chefId ?? body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const chef: Chef = {
        PK: `CHEF#${chefId}`,
        SK: 'METADATA',
        chefId,
        name: body.name,
        hometown: body.hometown,
        season: 23,
        photoS3Key: `chefs/season23/${chefId}.webp`,
        eliminated: false,
        eliminatedEpisode: null,
        createdAt: new Date().toISOString(),
        GSI3_PK: 23,
        GSI3_SK: chefId,
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: chef }));
      return created({ ...chef, photoUrl: photoUrl(chef.photoS3Key) });
    }

    // PUT /api/v1/admin/chefs/{chefId} — update chef (mark eliminated, etc.)
    const chefMatch = path.match(/^\/api\/v1\/admin\/chefs\/([^/]+)$/);
    if (chefMatch && method === 'PUT') {
      const chefId = chefMatch[1];
      const body = parseBody<Partial<Chef>>(event);

      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `CHEF#${chefId}`, SK: 'METADATA' } })
      );
      if (!existing.Item) return notFound('Chef not found');

      const updated: Chef = {
        ...(existing.Item as Chef),
        ...body,
        PK: `CHEF#${chefId}`,
        SK: 'METADATA',
        chefId,
        GSI3_PK: 23,
        GSI3_SK: chefId,
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: updated }));
      return ok({ ...updated, photoUrl: photoUrl(updated.photoS3Key) });
    }

    // GET /api/v1/admin/episodes
    if (path === '/api/v1/admin/episodes' && method === 'GET') {
      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: { ':pk': SEASON_PK, ':prefix': 'EPISODE#' },
          ScanIndexForward: true,
        })
      );
      return ok(result.Items ?? []);
    }

    // POST /api/v1/admin/episodes
    if (path === '/api/v1/admin/episodes' && method === 'POST') {
      const body = parseBody<{
        episodeNumber: number;
        airDate: string;
        title?: string;
        quickfireWinner?: string[];
        quickfireTop?: string[];
        quickfireBottom3?: string[];
        eliminationWinner?: string[];
        eliminationTop?: string[];
        eliminationBottom3?: string[];
        eliminated?: string | null;
      }>(event);

      if (!body.episodeNumber || !body.airDate) {
        return badRequest('episodeNumber and airDate are required');
      }

      const now = new Date().toISOString();
      const episode: Episode = {
        PK: SEASON_PK,
        SK: episodeSK(body.episodeNumber),
        season: SEASON,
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
        enteredAt: now,
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: episode }));

      if (body.eliminated) {
        await ddb.send(new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: `CHEF#${body.eliminated}`, SK: 'METADATA' },
          UpdateExpression: 'SET eliminated = :t, eliminatedEpisode = :ep',
          ExpressionAttributeValues: { ':t': true, ':ep': body.episodeNumber },
        }));
      }

      await recalculateAllLeagues();
      return created(episode);
    }

    // PUT /api/v1/admin/episodes/{episodeNum}
    const adminEpMatch = path.match(/^\/api\/v1\/admin\/episodes\/(\d+)$/);
    if (adminEpMatch && method === 'PUT') {
      const epNum = parseInt(adminEpMatch[1], 10);
      const body = parseBody<Partial<Episode>>(event);

      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: SEASON_PK, SK: episodeSK(epNum) } })
      );
      if (!existing.Item) return notFound('Episode not found');

      const updated: Episode = {
        ...(existing.Item as Episode),
        ...body,
        PK: SEASON_PK,
        SK: episodeSK(epNum),
        season: SEASON,
        episodeNumber: epNum,
        enteredBy: userId,
        enteredAt: new Date().toISOString(),
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: updated }));

      if (updated.eliminated && updated.eliminated !== (existing.Item as Episode).eliminated) {
        await ddb.send(new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: `CHEF#${updated.eliminated}`, SK: 'METADATA' },
          UpdateExpression: 'SET eliminated = :t, eliminatedEpisode = :ep',
          ExpressionAttributeValues: { ':t': true, ':ep': epNum },
        }));
      }

      await recalculateAllLeagues();
      return ok(updated);
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
