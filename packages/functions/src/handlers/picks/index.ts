import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, created, badRequest, forbidden, notFound, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import type { League, LeagueMember, User, UserPicks } from '../../shared/types';

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId } = getAuthContext(event);
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // GET /api/v1/leagues/{leagueId}/picks/all
    const allPicksMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/picks\/all$/);
    if (allPicksMatch && method === 'GET') {
      const leagueId = allPicksMatch[1];

      // Only commissioner/admin can see all picks, OR if deadline has passed
      const [memberResult, userResult, leagueResult] = await Promise.all([
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })),
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: 'METADATA' } })),
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'METADATA' } })),
      ]);

      const member = memberResult.Item as LeagueMember | undefined;
      const user = userResult.Item as User | undefined;
      const league = leagueResult.Item as League | undefined;

      if (!league) return notFound('League not found');

      const isCommissionerOrAdmin = member?.isCommissioner || user?.isAdmin;
      const deadlinePassed = new Date(league.pickDeadline) < new Date();

      if (!isCommissionerOrAdmin && !deadlinePassed) {
        return forbidden('Picks are hidden until the pick deadline passes');
      }

      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: { ':pk': `LEAGUE#${leagueId}`, ':prefix': 'PICKS#' },
        })
      );
      return ok(result.Items ?? []);
    }

    // GET /api/v1/leagues/{leagueId}/picks  — my picks
    // POST /api/v1/leagues/{leagueId}/picks — submit picks
    const picksMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/picks$/);
    if (picksMatch) {
      const leagueId = picksMatch[1];

      if (method === 'GET') {
        const result = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `PICKS#${userId}` } })
        );
        return ok(result.Item ?? null);
      }

      if (method === 'POST') {
        // Validate deadline
        const leagueResult = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'METADATA' } })
        );
        const league = leagueResult.Item as League | undefined;
        if (!league) return notFound('League not found');

        if (new Date(league.pickDeadline) < new Date()) {
          return forbidden('Pick deadline has passed');
        }

        const body = parseBody<{ picks: string[] }>(event);
        if (!Array.isArray(body.picks) || body.picks.length !== 6) {
          return badRequest('You must pick exactly 6 chefs');
        }

        // Validate uniqueness
        if (new Set(body.picks).size !== 6) {
          return badRequest('Picks must be unique chefs');
        }

        const userPicks: UserPicks = {
          PK: `LEAGUE#${leagueId}`,
          SK: `PICKS#${userId}`,
          leagueId,
          userId,
          picks: body.picks,
          submittedAt: new Date().toISOString(),
          isLocked: false,
        };

        await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: userPicks }));
        return created(userPicks);
      }
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
