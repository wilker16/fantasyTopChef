import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as apigatewayv2Integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as apigatewayv2Authorizers from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as path from 'path';
import { Construct } from 'constructs';

interface ApiStackProps extends cdk.StackProps {
  table: dynamodb.Table;
  assetsBucket: s3.Bucket;
  userPool: cognito.UserPool;
  userPoolClient: cognito.UserPoolClient;
}

export class ApiStack extends cdk.Stack {
  public readonly httpApi: apigatewayv2.HttpApi;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    const { table, assetsBucket, userPool } = props;

    // Shared Lambda environment variables
    const lambdaEnv: Record<string, string> = {
      DYNAMODB_TABLE_NAME: table.tableName,
      ASSETS_BUCKET_NAME: assetsBucket.bucketName,
      USER_POOL_ID: userPool.userPoolId,
      AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
    };

    // Shared Lambda execution role
    const lambdaRole = new iam.Role(this, 'LambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });

    // DynamoDB permissions
    table.grantReadWriteData(lambdaRole);

    // S3 permissions (read/write assets)
    assetsBucket.grantReadWrite(lambdaRole);

    // Helper to create a Lambda function pointing to the functions package build
    const functionsDistPath = path.join(__dirname, '../../../../functions/dist');

    const createLambda = (name: string, handler: string, description: string): lambda.Function => {
      const fn = new lambda.Function(this, name, {
        functionName: `TopChef-${name}`,
        runtime: lambda.Runtime.NODEJS_20_X,
        architecture: lambda.Architecture.ARM_64, // Graviton2, 20% cheaper
        handler,
        code: lambda.Code.fromAsset(functionsDistPath),
        environment: lambdaEnv,
        role: lambdaRole,
        timeout: cdk.Duration.seconds(29), // API GW HTTP API max is 30s
        memorySize: 256,
        description,
        logRetention: logs.RetentionDays.ONE_WEEK,
      });
      return fn;
    };

    // Lambda functions (one per handler domain)
    const chefsLambda = createLambda('Chefs', 'handlers/chefs/index.handler', 'Chef CRUD');
    const leaguesLambda = createLambda('Leagues', 'handlers/leagues/index.handler', 'League management');
    const picksLambda = createLambda('Picks', 'handlers/picks/index.handler', 'Chef picks');
    const episodesLambda = createLambda('Episodes', 'handlers/episodes/index.handler', 'Episode scoring entry');
    const standingsLambda = createLambda('Standings', 'handlers/standings/index.handler', 'Standings and score breakdowns');
    const tiebreakersLambda = createLambda('Tiebreakers', 'handlers/tiebreakers/index.handler', 'Tiebreaker questions and answers');
    const chatLambda = createLambda('Chat', 'handlers/chat/index.handler', 'Smack talk chat');
    const adminLambda = createLambda('Admin', 'handlers/admin/index.handler', 'Admin operations');

    // HTTP API (much cheaper than REST API)
    this.httpApi = new apigatewayv2.HttpApi(this, 'HttpApi', {
      apiName: 'TopChefFantasyApi',
      description: 'Top Chef Fantasy League API',
      corsPreflight: {
        allowOrigins: ['http://localhost:5173', 'https://*'],
        allowMethods: [apigatewayv2.CorsHttpMethod.ANY],
        allowHeaders: ['Authorization', 'Content-Type'],
        maxAge: cdk.Duration.days(1),
      },
    });

    // Cognito JWT Authorizer
    const authorizer = new apigatewayv2Authorizers.HttpJwtAuthorizer(
      'CognitoAuthorizer',
      `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`,
      {
        jwtAudience: [props.userPoolClient.userPoolClientId],
        identitySource: ['$request.header.Authorization'],
      }
    );

    // Helper to add authenticated routes
    const addRoute = (
      method: apigatewayv2.HttpMethod,
      routePath: string,
      fn: lambda.Function,
      requiresAuth = true
    ) => {
      this.httpApi.addRoutes({
        path: routePath,
        methods: [method],
        integration: new apigatewayv2Integrations.HttpLambdaIntegration(
          `${method}-${routePath.replace(/[^a-zA-Z0-9]/g, '-')}`,
          fn
        ),
        authorizer: requiresAuth ? authorizer : undefined,
      });
    };

    // ── Health check (public) ──────────────────────────────────────────────────
    this.httpApi.addRoutes({
      path: '/api/v1/health',
      methods: [apigatewayv2.HttpMethod.GET],
      integration: new apigatewayv2Integrations.HttpLambdaIntegration('HealthCheck', chefsLambda),
    });

    // ── Chefs ─────────────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/chefs', chefsLambda, false);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/chefs/{chefId}', chefsLambda, false);

    // ── Leagues ───────────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues', leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/my', leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}', leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/invite', leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/join', leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/members', leaguesLambda);

    // ── Scoring Rules ─────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/scoring-rules', leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.PUT, '/api/v1/leagues/{leagueId}/scoring-rules', leaguesLambda);

    // ── Picks ─────────────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/picks', picksLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/picks', picksLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/picks/all', picksLambda);

    // ── Episodes ──────────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/episodes', episodesLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/episodes/{episodeNum}', episodesLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/episodes', episodesLambda);
    addRoute(apigatewayv2.HttpMethod.PUT, '/api/v1/leagues/{leagueId}/episodes/{episodeNum}', episodesLambda);

    // ── Standings & Scores ────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/standings', standingsLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/scores/me', standingsLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/scores/episode/{num}', standingsLambda);

    // ── Tiebreakers ───────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/tiebreakers', tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.PUT, '/api/v1/leagues/{leagueId}/tiebreakers', tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/tiebreakers/grade', tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/tiebreakers/answers/me', tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/tiebreakers/answers', tiebreakersLambda);

    // ── Chat / Smack Talk ─────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/leagues/{leagueId}/chat', chatLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/chat', chatLambda);

    // ── Admin ─────────────────────────────────────────────────────────────────
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/admin/leagues', adminLambda);
    addRoute(apigatewayv2.HttpMethod.GET, '/api/v1/admin/users', adminLambda);
    addRoute(apigatewayv2.HttpMethod.PUT, '/api/v1/admin/users/{userId}', adminLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/admin/chefs', adminLambda);
    addRoute(apigatewayv2.HttpMethod.PUT, '/api/v1/admin/chefs/{chefId}', adminLambda);

    new cdk.CfnOutput(this, 'ApiUrl', {
      value: this.httpApi.url ?? '',
      exportName: 'TopChefApiUrl',
    });
  }
}
