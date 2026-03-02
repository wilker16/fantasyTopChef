import type { APIGatewayProxyResultV2 } from 'aws-lambda';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Content-Type': 'application/json',
};

export const ok = (body: unknown): APIGatewayProxyResultV2 => ({
  statusCode: 200,
  headers: corsHeaders,
  body: JSON.stringify(body),
});

export const created = (body: unknown): APIGatewayProxyResultV2 => ({
  statusCode: 201,
  headers: corsHeaders,
  body: JSON.stringify(body),
});

export const noContent = (): APIGatewayProxyResultV2 => ({
  statusCode: 204,
  headers: corsHeaders,
  body: '',
});

export const badRequest = (message: string): APIGatewayProxyResultV2 => ({
  statusCode: 400,
  headers: corsHeaders,
  body: JSON.stringify({ error: message }),
});

export const unauthorized = (message = 'Unauthorized'): APIGatewayProxyResultV2 => ({
  statusCode: 401,
  headers: corsHeaders,
  body: JSON.stringify({ error: message }),
});

export const forbidden = (message = 'Forbidden'): APIGatewayProxyResultV2 => ({
  statusCode: 403,
  headers: corsHeaders,
  body: JSON.stringify({ error: message }),
});

export const notFound = (message = 'Not found'): APIGatewayProxyResultV2 => ({
  statusCode: 404,
  headers: corsHeaders,
  body: JSON.stringify({ error: message }),
});

export const conflict = (message: string): APIGatewayProxyResultV2 => ({
  statusCode: 409,
  headers: corsHeaders,
  body: JSON.stringify({ error: message }),
});

export const internalError = (err: unknown): APIGatewayProxyResultV2 => {
  console.error('Internal error:', err);
  return {
    statusCode: 500,
    headers: corsHeaders,
    body: JSON.stringify({ error: 'Internal server error' }),
  };
};
