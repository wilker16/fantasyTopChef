import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, created, badRequest, forbidden, notFound, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import { photoUrl } from '../../shared/scoring';
import type { User, Chef } from '../../shared/types';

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

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
