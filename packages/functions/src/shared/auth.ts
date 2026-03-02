import type { APIGatewayProxyEventV2WithJWTAuthorizer } from 'aws-lambda';

export interface AuthContext {
  userId: string; // Cognito sub
  email: string;
  displayName: string;
}

/**
 * Extracts the authenticated user's identity from the JWT claims
 * injected by API Gateway's Cognito JWT Authorizer.
 */
export const getAuthContext = (
  event: APIGatewayProxyEventV2WithJWTAuthorizer
): AuthContext => {
  const claims = event.requestContext.authorizer.jwt.claims;

  return {
    userId: claims['sub'] as string,
    email: (claims['email'] as string) ?? '',
    displayName: (claims['name'] as string) ?? (claims['email'] as string) ?? 'Unknown',
  };
};

/**
 * Parse and validate request body JSON.
 * Throws on invalid JSON.
 */
export const parseBody = <T>(event: APIGatewayProxyEventV2WithJWTAuthorizer): T => {
  if (!event.body) {
    throw new Error('Missing request body');
  }
  return JSON.parse(event.body) as T;
};
