import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import {
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { ulid } from 'ulid';
import { ddb, TABLE_NAME, GSI1_USER_LEAGUES } from '../../shared/dynamodb';
import { ok, created, badRequest, forbidden, notFound, conflict, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import type { League, LeagueMember, ScoringRules, User } from '../../shared/types';

/** Generate a random 6-char alphanumeric invite code */
const generateCode = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no confusable chars
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

const isCommissionerOrAdmin = async (leagueId: string, userId: string): Promise<boolean> => {
  const [memberResult, userResult] = await Promise.all([
    ddb.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` },
    })),
    ddb.send(new GetCommand({
      TableName: TABLE_NAME,
      Key: { PK: `USER#${userId}`, SK: 'METADATA' },
    })),
  ]);
  const member = memberResult.Item as LeagueMember | undefined;
  const user = userResult.Item as User | undefined;
  return !!(member?.isCommissioner || user?.isAdmin);
};

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId, displayName } = getAuthContext(event);
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // GET /api/v1/leagues/my
    if (path === '/api/v1/leagues/my' && method === 'GET') {
      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          IndexName: GSI1_USER_LEAGUES,
          KeyConditionExpression: 'GSI1_PK = :userPk',
          ExpressionAttributeValues: { ':userPk': `USER#${userId}` },
        })
      );
      const memberships = (result.Items ?? []) as LeagueMember[];
      const leagues = await Promise.all(
        memberships.map(async (m) => {
          const lg = await ddb.send(
            new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${m.leagueId}`, SK: 'METADATA' } })
          );
          return lg.Item ? { ...(lg.Item as League), isCommissioner: m.isCommissioner } : null;
        })
      );
      return ok(leagues.filter(Boolean));
    }

    // POST /api/v1/leagues/join
    if (path === '/api/v1/leagues/join' && method === 'POST') {
      const { inviteCode } = parseBody<{ inviteCode: string }>(event);
      if (!inviteCode) return badRequest('inviteCode is required');

      const inviteResult = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `INVITE#${inviteCode.toUpperCase()}`, SK: 'METADATA' } })
      );
      if (!inviteResult.Item) return notFound('Invalid invite code');

      const { leagueId } = inviteResult.Item;

      // Check not already a member
      const existing = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })
      );
      if (existing.Item) return conflict('Already a member of this league');

      const member: LeagueMember = {
        PK: `LEAGUE#${leagueId}`,
        SK: `MEMBER#${userId}`,
        leagueId,
        userId,
        displayName,
        isCommissioner: false,
        joinedAt: new Date().toISOString(),
        GSI1_PK: `USER#${userId}`,
        GSI1_SK: `LEAGUE#${leagueId}`,
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: member }));
      return ok({ leagueId });
    }

    // POST /api/v1/leagues  (admin only)
    if (path === '/api/v1/leagues' && method === 'POST') {
      const userResult = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: 'METADATA' } })
      );
      const user = userResult.Item as User | undefined;
      if (!user?.isAdmin) return forbidden('Admin only');

      const body = parseBody<{ name: string; pickDeadline: string }>(event);
      if (!body.name || !body.pickDeadline) return badRequest('name and pickDeadline are required');

      const leagueId = ulid();
      const inviteCode = generateCode();
      const now = new Date().toISOString();

      const league: League = {
        PK: `LEAGUE#${leagueId}`,
        SK: 'METADATA',
        leagueId,
        name: body.name,
        commissionerId: userId,
        inviteCode,
        season: 23,
        pickDeadline: body.pickDeadline,
        isActive: true,
        createdAt: now,
      };

      const commissioner: LeagueMember = {
        PK: `LEAGUE#${leagueId}`,
        SK: `MEMBER#${userId}`,
        leagueId,
        userId,
        displayName,
        isCommissioner: true,
        joinedAt: now,
        GSI1_PK: `USER#${userId}`,
        GSI1_SK: `LEAGUE#${leagueId}`,
      };

      const invite = {
        PK: `INVITE#${inviteCode}`,
        SK: 'METADATA',
        inviteCode,
        leagueId,
        createdAt: now,
      };

      const defaultRules: ScoringRules = {
        PK: `LEAGUE#${leagueId}`,
        SK: 'SCORING_RULES',
        leagueId,
        quickfireWin: 3,
        eliminationWin: 5,
        quickfireBottom3: -1,
        eliminationBottom3: -2,
        quickfireTopMention: 1,
        eliminationTopMention: 2,
        updatedAt: now,
      };

      await ddb.send(
        new TransactWriteCommand({
          TransactItems: [
            { Put: { TableName: TABLE_NAME, Item: league } },
            { Put: { TableName: TABLE_NAME, Item: commissioner } },
            { Put: { TableName: TABLE_NAME, Item: invite } },
            { Put: { TableName: TABLE_NAME, Item: defaultRules } },
          ],
        })
      );

      return created({ leagueId, inviteCode });
    }

    // GET /api/v1/leagues/{leagueId}
    const leagueMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)$/);
    if (leagueMatch && method === 'GET') {
      const leagueId = leagueMatch[1];
      const [lgResult, memberResult] = await Promise.all([
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'METADATA' } })),
        ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })),
      ]);
      if (!lgResult.Item) return notFound('League not found');
      const member = memberResult.Item as LeagueMember | undefined;
      return ok({ ...(lgResult.Item as League), isCommissioner: member?.isCommissioner ?? false });
    }

    // GET /api/v1/leagues/{leagueId}/members/me  and  PUT /api/v1/leagues/{leagueId}/members/me
    const membersMeMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/members\/me$/);
    if (membersMeMatch) {
      const leagueId = membersMeMatch[1];

      if (method === 'GET') {
        const result = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })
        );
        if (!result.Item) return notFound('Not a member of this league');
        return ok(result.Item);
      }

      if (method === 'PUT') {
        const body = parseBody<{ teamName: string }>(event);
        if (!body.teamName?.trim()) return badRequest('teamName is required');
        const teamName = body.teamName.trim().slice(0, 50);
        await ddb.send(new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` },
          UpdateExpression: 'SET teamName = :teamName',
          ExpressionAttributeValues: { ':teamName': teamName },
        }));
        return ok({ teamName });
      }
    }

    // PUT /api/v1/leagues/{leagueId}/members/{userId} — commissioner/admin: toggle hasPaid
    const memberUpdateMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/members\/([^/]+)$/);
    if (memberUpdateMatch && method === 'PUT') {
      const leagueId = memberUpdateMatch[1];
      const targetUserId = memberUpdateMatch[2];
      if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');
      const body = parseBody<{ hasPaid: boolean }>(event);
      await ddb.send(new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${targetUserId}` },
        UpdateExpression: 'SET hasPaid = :hasPaid',
        ExpressionAttributeValues: { ':hasPaid': body.hasPaid === true },
      }));
      return ok({ userId: targetUserId, hasPaid: body.hasPaid === true });
    }

    // GET /api/v1/leagues/{leagueId}/members
    const membersMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/members$/);
    if (membersMatch && method === 'GET') {
      const leagueId = membersMatch[1];
      const result = await ddb.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: { ':pk': `LEAGUE#${leagueId}`, ':prefix': 'MEMBER#' },
        })
      );
      return ok(result.Items ?? []);
    }

    // POST /api/v1/leagues/{leagueId}/invite — generate new invite code (commissioner/admin)
    const inviteMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/invite$/);
    if (inviteMatch && method === 'POST') {
      const leagueId = inviteMatch[1];
      if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');

      const newCode = generateCode();
      const now = new Date().toISOString();

      await Promise.all([
        ddb.send(new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: `LEAGUE#${leagueId}`, SK: 'METADATA' },
          UpdateExpression: 'SET inviteCode = :code',
          ExpressionAttributeValues: { ':code': newCode },
        })),
        ddb.send(new PutCommand({
          TableName: TABLE_NAME,
          Item: { PK: `INVITE#${newCode}`, SK: 'METADATA', inviteCode: newCode, leagueId, createdAt: now },
        })),
      ]);

      return ok({ inviteCode: newCode });
    }

    // PUT /api/v1/leagues/{leagueId}/episodes/{episodeNum}/recap — commissioner/admin
    const episodeRecapMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/episodes\/(\d+)\/recap$/);
    if (episodeRecapMatch && method === 'PUT') {
      const leagueId = episodeRecapMatch[1];
      const episodeNum = parseInt(episodeRecapMatch[2], 10);
      if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');
      const body = parseBody<{ recap: string }>(event);
      const sk = `EPISODE#${String(episodeNum).padStart(2, '0')}`;
      await ddb.send(new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: 'SEASON#23', SK: sk },
        UpdateExpression: 'SET recap = :recap',
        ExpressionAttributeValues: { ':recap': body.recap ?? '' },
      }));
      return ok({ episodeNumber: episodeNum, recap: body.recap ?? '' });
    }

    // GET /api/v1/leagues/{leagueId}/scoring-rules
    const rulesMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/scoring-rules$/);
    if (rulesMatch) {
      const leagueId = rulesMatch[1];

      if (method === 'GET') {
        const result = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'SCORING_RULES' } })
        );
        if (!result.Item) return notFound('Scoring rules not found');
        return ok(result.Item);
      }

      if (method === 'PUT') {
        if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');
        const body = parseBody<Partial<ScoringRules>>(event);
        const now = new Date().toISOString();
        const updated: ScoringRules = {
          PK: `LEAGUE#${leagueId}`,
          SK: 'SCORING_RULES',
          leagueId,
          quickfireWin: body.quickfireWin ?? 3,
          eliminationWin: body.eliminationWin ?? 5,
          quickfireBottom3: body.quickfireBottom3 ?? -1,
          eliminationBottom3: body.eliminationBottom3 ?? -2,
          quickfireTopMention: body.quickfireTopMention ?? 1,
          eliminationTopMention: body.eliminationTopMention ?? 2,
          updatedAt: now,
        };
        await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: updated }));
        return ok(updated);
      }
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
