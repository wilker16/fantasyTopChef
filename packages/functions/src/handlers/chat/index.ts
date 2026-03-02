import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ulid } from 'ulid';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, created, badRequest, notFound, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import type { SmackTalkMessage, LeagueMember, User } from '../../shared/types';

const MAX_MESSAGE_LENGTH = 500;

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId, displayName } = getAuthContext(event);
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    const chatMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/chat$/);
    if (!chatMatch) return notFound('Route not found');

    const leagueId = chatMatch[1];
    const chatPK = `LEAGUE#${leagueId}#CHAT`;

    if (method === 'GET') {
      const params = event.queryStringParameters ?? {};
      const limit = Math.min(parseInt(params.limit ?? '50', 10), 100);
      const cursor = params.cursor; // last SK value for pagination

      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: cursor
            ? 'PK = :pk AND SK < :cursor'
            : 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: cursor
            ? { ':pk': chatPK, ':cursor': cursor }
            : { ':pk': chatPK, ':prefix': 'MSG#' },
          ScanIndexForward: false, // newest first
          Limit: limit,
        })
      );

      const messages = (result.Items ?? []) as SmackTalkMessage[];
      const nextCursor = messages.length === limit ? messages[messages.length - 1].SK : null;

      return ok({
        messages: messages.reverse(), // return oldest-first for display
        nextCursor,
      });
    }

    if (method === 'POST') {
      const body = parseBody<{ message: string }>(event);
      if (!body.message?.trim()) return badRequest('message is required');
      if (body.message.length > MAX_MESSAGE_LENGTH) {
        return badRequest(`Message must be ${MAX_MESSAGE_LENGTH} characters or less`);
      }

      // Get user profile and league member (for teamName) in parallel
      const [userResult, memberResult] = await Promise.all([
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: 'METADATA' } })),
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })),
      ]);
      const user = userResult.Item as User | undefined;
      const member = memberResult.Item as LeagueMember | undefined;

      const now = Date.now();
      const messageId = ulid();
      const msg: SmackTalkMessage = {
        PK: chatPK,
        SK: `MSG#${now}#${messageId}`,
        messageId,
        leagueId,
        userId,
        displayName,
        teamName: member?.teamName,
        userPictureUrl: user?.googlePictureUrl ?? '',
        message: body.message.trim(),
        createdAt: new Date(now).toISOString(),
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: msg }));
      return created(msg);
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
