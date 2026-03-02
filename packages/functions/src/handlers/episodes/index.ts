import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, notFound, internalError } from '../../shared/response';
import { getAuthContext } from '../../shared/auth';
import type { Episode } from '../../shared/types';

const SEASON_PK = 'SEASON#23';
const episodeSK = (num: number): string => `EPISODE#${String(num).padStart(2, '0')}`;

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    getAuthContext(event); // validate auth
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // GET /api/v1/leagues/{leagueId}/episodes/{episodeNum}
    const singleEpMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/episodes\/(\d+)$/);
    if (singleEpMatch && method === 'GET') {
      const epNum = parseInt(singleEpMatch[2], 10);
      const result = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: SEASON_PK, SK: episodeSK(epNum) } })
      );
      if (!result.Item) return notFound('Episode not found');
      return ok(result.Item as Episode);
    }

    // GET /api/v1/leagues/{leagueId}/episodes
    const episodesMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/episodes$/);
    if (episodesMatch && method === 'GET') {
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

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
