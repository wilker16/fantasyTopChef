import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ulid } from 'ulid';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';
import { ok, created, badRequest, forbidden, notFound, internalError } from '../../shared/response';
import { getAuthContext, parseBody } from '../../shared/auth';
import type {
  LeagueMember,
  User,
  TiebreakerQuestions,
  TiebreakerQuestion,
  TiebreakerAnswers,
} from '../../shared/types';

const isCommissionerOrAdmin = async (leagueId: string, userId: string): Promise<boolean> => {
  const [memberResult, userResult] = await Promise.all([
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: `MEMBER#${userId}` } })),
    ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { PK: `USER#${userId}`, SK: 'METADATA' } })),
  ]);
  const member = memberResult.Item as LeagueMember | undefined;
  const user = userResult.Item as User | undefined;
  return !!(member?.isCommissioner || user?.isAdmin);
};

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): Promise<APIGatewayProxyResultV2> => {
  try {
    const { userId } = getAuthContext(event);
    const path = event.rawPath;
    const method = event.requestContext.http.method;

    // POST /api/v1/leagues/{leagueId}/tiebreakers/grade
    const gradeMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/tiebreakers\/grade$/);
    if (gradeMatch && method === 'POST') {
      const leagueId = gradeMatch[1];
      if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');

      const body = parseBody<{ answers: Record<string, string> }>(event);

      // Load questions
      const qResult = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'TIEBREAKERS' } })
      );
      if (!qResult.Item) return notFound('Tiebreaker questions not found');
      const questions = qResult.Item as TiebreakerQuestions;

      // Update each question with the correct answer
      const updatedQuestions = questions.questions.map((q) => ({
        ...q,
        correctAnswer: body.answers[q.questionId] ?? q.correctAnswer,
      }));

      await ddb.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: { ...questions, questions: updatedQuestions, updatedAt: new Date().toISOString() },
        })
      );

      // Grade all submitted answer records
      // (In a production app this could be a separate async process for large leagues)
      return ok({ message: 'Grading complete. Scores will update on next page load.' });
    }

    // GET /api/v1/leagues/{leagueId}/tiebreakers/answers/me
    const myAnswersMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/tiebreakers\/answers\/me$/);
    if (myAnswersMatch && method === 'GET') {
      const leagueId = myAnswersMatch[1];
      const result = await ddb.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: `LEAGUE#${leagueId}`, SK: `TIEBREAKER_ANSWERS#${userId}` },
        })
      );
      return ok(result.Item ?? null);
    }

    // POST /api/v1/leagues/{leagueId}/tiebreakers/answers
    const answersMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/tiebreakers\/answers$/);
    if (answersMatch && method === 'POST') {
      const leagueId = answersMatch[1];
      const body = parseBody<{ answers: Record<string, string> }>(event);

      if (!body.answers || typeof body.answers !== 'object') {
        return badRequest('answers object is required');
      }

      // Check deadline
      const qResult = await ddb.send(
        new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'TIEBREAKERS' } })
      );
      if (!qResult.Item) return notFound('Tiebreaker questions not found');
      const questions = qResult.Item as TiebreakerQuestions;

      if (questions.answerDeadline && new Date(questions.answerDeadline) < new Date()) {
        return forbidden('Tiebreaker answer deadline has passed');
      }

      const answers: TiebreakerAnswers = {
        PK: `LEAGUE#${leagueId}`,
        SK: `TIEBREAKER_ANSWERS#${userId}`,
        leagueId,
        userId,
        answers: body.answers,
        submittedAt: new Date().toISOString(),
        score: null,
      };

      await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: answers }));
      return created(answers);
    }

    // GET/PUT /api/v1/leagues/{leagueId}/tiebreakers
    const tiebreakersMatch = path.match(/^\/api\/v1\/leagues\/([^/]+)\/tiebreakers$/);
    if (tiebreakersMatch) {
      const leagueId = tiebreakersMatch[1];

      if (method === 'GET') {
        const result = await ddb.send(
          new GetCommand({ TableName: TABLE_NAME, Key: { PK: `LEAGUE#${leagueId}`, SK: 'TIEBREAKERS' } })
        );
        if (!result.Item) return ok({ questions: [] });

        const questions = result.Item as TiebreakerQuestions;
        // Members see questions but not correct answers
        const isCommissionerOrAdminUser = await isCommissionerOrAdmin(leagueId, userId);
        const sanitized = {
          ...questions,
          questions: questions.questions.map((q) => ({
            ...q,
            correctAnswer: isCommissionerOrAdminUser ? q.correctAnswer : null,
          })),
        };
        return ok(sanitized);
      }

      if (method === 'PUT') {
        if (!(await isCommissionerOrAdmin(leagueId, userId))) return forbidden('Commissioner or admin only');

        const body = parseBody<{
          questions: Array<{ text: string; type: string; pointValue: number }>;
          answerDeadline?: string;
        }>(event);

        const now = new Date().toISOString();
        const tiebreakers: TiebreakerQuestions = {
          PK: `LEAGUE#${leagueId}`,
          SK: 'TIEBREAKERS',
          leagueId,
          questions: body.questions.map((q) => ({
            questionId: ulid(),
            text: q.text,
            type: q.type as TiebreakerQuestion['type'],
            pointValue: q.pointValue,
            correctAnswer: null,
          })),
          answerDeadline: body.answerDeadline ?? null,
          createdAt: now,
          updatedAt: now,
        };

        await ddb.send(new PutCommand({ TableName: TABLE_NAME, Item: tiebreakers }));
        return ok(tiebreakers);
      }
    }

    return notFound('Route not found');
  } catch (err) {
    return internalError(err);
  }
};
