import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { QueryCommand, GetCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME, GSI3_CHEFS_BY_SEASON } from '../../shared/dynamodb';
import { ok, notFound, internalError } from '../../shared/response';
import { photoUrl } from '../../shared/scoring';
import type { Chef, ChefPublic } from '../../shared/types';

type Event = APIGatewayProxyEventV2 | APIGatewayProxyEventV2WithJWTAuthorizer;

const toPublic = (chef: Chef): ChefPublic => ({
  chefId: chef.chefId,
  name: chef.name,
  hometown: chef.hometown,
  season: chef.season,
  photoUrl: photoUrl(chef.photoS3Key),
  eliminated: chef.eliminated,
  eliminatedEpisode: chef.eliminatedEpisode,
});

export const handler = async (event: Event): Promise<APIGatewayProxyResultV2> => {
  try {
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // GET /api/v1/health
    if (path === '/api/v1/health' && method === 'GET') {
      return ok({ status: 'ok', timestamp: new Date().toISOString() });
    }

    // GET /api/v1/chefs
    if (path === '/api/v1/chefs' && method === 'GET') {
      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: GSI3_CHEFS_BY_SEASON,
          KeyConditionExpression: 'GSI3_PK = :season',
          ExpressionAttributeValues: { ':season': 23 },
        })
      );
      const chefs = (result.Items ?? []) as Chef[];
      return ok(chefs.map(toPublic));
    }

    // GET /api/v1/chefs/{chefId}
    const chefMatch = path.match(/^\/api\/v1\/chefs\/([^/]+)$/);
    if (chefMatch && method === 'GET') {
      const chefId = chefMatch[1];
      const result = await ddb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: `CHEF#${chefId}`, SK: 'METADATA' },
        })
      );
      if (!result.Item) return notFound('Chef not found');
      return ok(toPublic(result.Item as Chef));
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
