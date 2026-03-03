import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as apigatewayv2Integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as apigatewayv2Authorizers from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as cloudfrontOrigins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as path from 'path';
import { Construct } from 'constructs';

interface AppStackProps extends cdk.StackProps {
  table: dynamodb.Table;
}

/**
 * Single application stack combining Auth, Storage, API, and Frontend.
 * Keeping everything in one stack avoids the CDK cross-stack OAC cycle where
 * S3 bucket policies (in StorageStack) must reference the CloudFront distribution
 * ARN (in FrontendStack), creating a circular dependency.
 */
export class AppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);

    const { table } = props;

    // ── S3 Buckets ──────────────────────────────────────────────────────────────

    const assetsBucket = new s3.Bucket(this, 'AssetsBucket', {
      bucketName: `topcheffantasy-assets-${this.account}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      cors: [{
        allowedMethods: [s3.HttpMethods.GET],
        allowedOrigins: ['*'],
        allowedHeaders: ['*'],
        maxAge: 3000,
      }],
    });

    const frontendBucket = new s3.Bucket(this, 'FrontendBucket', {
      bucketName: `topcheffantasy-frontend-${this.account}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // ── Cognito User Pool ────────────────────────────────────────────────────────

    const userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: 'TopChefFantasyUserPool',
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
        fullname: { required: false, mutable: true },
      },
      customAttributes: {
        isAdmin: new cognito.StringAttribute({ mutable: true }),
        displayName: new cognito.StringAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireDigits: true,
        requireSymbols: false,
        requireUppercase: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    new cognito.UserPoolDomain(this, 'UserPoolDomain', {
      userPool,
      cognitoDomain: { domainPrefix: `topchef-fantasy-${this.account}` },
    });

    // ── Post-Confirmation Trigger ────────────────────────────────────────────────
    // Fires after email verification; creates the User record in DynamoDB so
    // the rest of the app can look up the user by their Cognito sub.

    const authTriggerLambda = new lambda.Function(this, 'AuthTrigger', {
      functionName: 'TopChef-AuthTrigger',
      runtime: lambda.Runtime.NODEJS_20_X,
      architecture: lambda.Architecture.ARM_64,
      handler: 'handlers/auth/index.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../../functions/dist')),
      environment: {
        DYNAMODB_TABLE_NAME: table.tableName,
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
      },
      timeout: cdk.Duration.seconds(10),
      memorySize: 128,
      logGroup: new logs.LogGroup(this, 'AuthTriggerLogGroup', {
        logGroupName: '/aws/lambda/TopChef-AuthTrigger',
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      }),
    });
    table.grantWriteData(authTriggerLambda);
    userPool.addTrigger(cognito.UserPoolOperation.POST_CONFIRMATION, authTriggerLambda);

    // ── Lambda Role & Functions ──────────────────────────────────────────────────

    const lambdaRole = new iam.Role(this, 'LambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole'),
      ],
    });
    table.grantReadWriteData(lambdaRole);
    assetsBucket.grantReadWrite(lambdaRole);

    const functionsDistPath = path.join(__dirname, '../../../functions/dist');

    const lambdaEnv: Record<string, string> = {
      DYNAMODB_TABLE_NAME: table.tableName,
      ASSETS_BUCKET_NAME: assetsBucket.bucketName,
      USER_POOL_ID: userPool.userPoolId,
      AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
    };

    const createLambda = (name: string, handler: string, description: string): lambda.Function => {
      return new lambda.Function(this, name, {
        functionName: `TopChef-${name}`,
        runtime: lambda.Runtime.NODEJS_20_X,
        architecture: lambda.Architecture.ARM_64,
        handler,
        code: lambda.Code.fromAsset(functionsDistPath),
        environment: lambdaEnv,
        role: lambdaRole,
        timeout: cdk.Duration.seconds(29),
        memorySize: 256,
        description,
        logGroup: new logs.LogGroup(this, `${name}LogGroup`, {
          logGroupName: `/aws/lambda/TopChef-${name}`,
          retention: logs.RetentionDays.ONE_WEEK,
          removalPolicy: cdk.RemovalPolicy.DESTROY,
        }),
      });
    };

    const chefsLambda      = createLambda('Chefs',       'handlers/chefs/index.handler',       'Chef CRUD');
    const leaguesLambda    = createLambda('Leagues',     'handlers/leagues/index.handler',     'League management');
    const picksLambda      = createLambda('Picks',       'handlers/picks/index.handler',       'Chef picks');
    const episodesLambda   = createLambda('Episodes',    'handlers/episodes/index.handler',    'Episode scoring entry');
    const standingsLambda  = createLambda('Standings',   'handlers/standings/index.handler',   'Standings and score breakdowns');
    const tiebreakersLambda = createLambda('Tiebreakers', 'handlers/tiebreakers/index.handler', 'Tiebreaker questions and answers');
    const chatLambda       = createLambda('Chat',        'handlers/chat/index.handler',        'Smack talk chat');
    const adminLambda      = createLambda('Admin',       'handlers/admin/index.handler',       'Admin operations');

    // ── HTTP API ─────────────────────────────────────────────────────────────────

    const httpApi = new apigatewayv2.HttpApi(this, 'HttpApi', {
      apiName: 'TopChefFantasyApi',
      description: 'Top Chef Fantasy League API',
      corsPreflight: {
        allowOrigins: ['http://localhost:5173', 'https://*'],
        allowMethods: [apigatewayv2.CorsHttpMethod.ANY],
        allowHeaders: ['Authorization', 'Content-Type'],
        maxAge: cdk.Duration.days(1),
      },
    });

    // ── CloudFront Distribution ──────────────────────────────────────────────────
    // Must be in same stack as S3 buckets so OAC bucket policies don't cross stacks.

    const frontendOAC = new cloudfront.S3OriginAccessControl(this, 'FrontendOAC', {
      description: 'OAC for Top Chef frontend S3 bucket',
    });

    const assetsOAC = new cloudfront.S3OriginAccessControl(this, 'AssetsOAC', {
      description: 'OAC for Top Chef assets S3 bucket',
    });

    const immutableCachePolicy = new cloudfront.CachePolicy(this, 'ImmutableCachePolicy', {
      cachePolicyName: 'TopChefImmutableAssets',
      defaultTtl: cdk.Duration.days(365),
      maxTtl: cdk.Duration.days(365),
      minTtl: cdk.Duration.days(365),
      enableAcceptEncodingGzip: true,
      enableAcceptEncodingBrotli: true,
    });

    const apiCachePolicy = new cloudfront.CachePolicy(this, 'ApiCachePolicy', {
      cachePolicyName: 'TopChefApiNoCache',
      defaultTtl: cdk.Duration.seconds(0),
      maxTtl: cdk.Duration.seconds(0),
      minTtl: cdk.Duration.seconds(0),
    });

    const apiOriginDomain = `${httpApi.apiId}.execute-api.${this.region}.amazonaws.com`;

    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      comment: 'Top Chef Fantasy League',
      defaultBehavior: {
        origin: cloudfrontOrigins.S3BucketOrigin.withOriginAccessControl(
          frontendBucket,
          { originAccessControl: frontendOAC }
        ),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        compress: true,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      },
      additionalBehaviors: {
        '/assets/chefs/*': {
          origin: cloudfrontOrigins.S3BucketOrigin.withOriginAccessControl(
            assetsBucket,
            { originAccessControl: assetsOAC }
          ),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
          cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
          compress: true,
          cachePolicy: immutableCachePolicy,
        },
        '/api/*': {
          origin: new cloudfrontOrigins.HttpOrigin(apiOriginDomain, {
            protocolPolicy: cloudfront.OriginProtocolPolicy.HTTPS_ONLY,
          }),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
          cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
          compress: false,
          cachePolicy: apiCachePolicy,
          originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
        },
      },
      errorResponses: [
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) },
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: '/index.html', ttl: cdk.Duration.seconds(0) },
      ],
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
    });

    // ── Cognito UserPoolClient (callback URLs use CloudFront domain) ─────────────
    // Created after the distribution so we can reference distributionDomainName.
    // CDK resolves the token at CloudFormation deployment time — no circular dep
    // because CloudFront does not depend on Cognito.

    const userPoolClient = new cognito.UserPoolClient(this, 'UserPoolClient', {
      userPool,
      userPoolClientName: 'TopChefWebClient',
      generateSecret: false,
      authFlows: { userSrp: true },
      supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.COGNITO],
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [cognito.OAuthScope.EMAIL, cognito.OAuthScope.OPENID, cognito.OAuthScope.PROFILE],
        callbackUrls: [
          'http://localhost:5173/auth/callback',
          `https://${distribution.distributionDomainName}/auth/callback`,
        ],
        logoutUrls: [
          'http://localhost:5173',
          `https://${distribution.distributionDomainName}`,
        ],
      },
      readAttributes: new cognito.ClientAttributes()
        .withStandardAttributes({ email: true, fullname: true })
        .withCustomAttributes('isAdmin', 'displayName'),
      writeAttributes: new cognito.ClientAttributes()
        .withStandardAttributes({ email: true, fullname: true })
        .withCustomAttributes('displayName'),
    });

    // ── JWT Authorizer ───────────────────────────────────────────────────────────

    const authorizer = new apigatewayv2Authorizers.HttpJwtAuthorizer(
      'CognitoAuthorizer',
      `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`,
      {
        jwtAudience: [userPoolClient.userPoolClientId],
        identitySource: ['$request.header.Authorization'],
      }
    );

    // ── API Routes ───────────────────────────────────────────────────────────────

    const addRoute = (
      method: apigatewayv2.HttpMethod,
      routePath: string,
      fn: lambda.Function,
      requiresAuth = true
    ) => {
      httpApi.addRoutes({
        path: routePath,
        methods: [method],
        integration: new apigatewayv2Integrations.HttpLambdaIntegration(
          `${method}-${routePath.replace(/[^a-zA-Z0-9]/g, '-')}`,
          fn
        ),
        authorizer: requiresAuth ? authorizer : undefined,
      });
    };

    // Health check (public)
    httpApi.addRoutes({
      path: '/api/v1/health',
      methods: [apigatewayv2.HttpMethod.GET],
      integration: new apigatewayv2Integrations.HttpLambdaIntegration('HealthCheck', chefsLambda),
    });

    // Chefs (public reads)
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/chefs',          chefsLambda, false);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/chefs/{chefId}', chefsLambda, false);

    // Leagues
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues',                              leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/my',                           leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}',                   leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/invite',            leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/join',                         leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/members',           leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/members/me',        leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/leagues/{leagueId}/members/me',        leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/leagues/{leagueId}/members/{userId}',  leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/scoring-rules',     leaguesLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/leagues/{leagueId}/scoring-rules',     leaguesLambda);

    // Picks
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/picks',             picksLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/picks',             picksLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/picks/all',         picksLambda);

    // Episodes (read-only per-league; writes are admin-only via /admin/episodes)
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/episodes',                        episodesLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/episodes/{episodeNum}',            episodesLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/leagues/{leagueId}/episodes/{episodeNum}/recap',      leaguesLambda);

    // Standings
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/standings',                 standingsLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/scores/me',                 standingsLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/scores/episode/{num}',      standingsLambda);

    // Tiebreakers
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/tiebreakers',               tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/leagues/{leagueId}/tiebreakers',               tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/tiebreakers/grade',         tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/tiebreakers/answers/me',    tiebreakersLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/tiebreakers/answers',       tiebreakersLambda);

    // Chat / Smack Talk
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/leagues/{leagueId}/chat',             chatLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/leagues/{leagueId}/chat',             chatLambda);

    // Admin
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/admin/leagues',                    adminLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/admin/users',                      adminLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/admin/users/{userId}',             adminLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/admin/chefs',                      adminLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/admin/chefs/{chefId}',             adminLambda);
    addRoute(apigatewayv2.HttpMethod.GET,  '/api/v1/admin/episodes',                   adminLambda);
    addRoute(apigatewayv2.HttpMethod.POST, '/api/v1/admin/episodes',                   adminLambda);
    addRoute(apigatewayv2.HttpMethod.PUT,  '/api/v1/admin/episodes/{episodeNum}',      adminLambda);

    // ── Outputs ──────────────────────────────────────────────────────────────────

    new cdk.CfnOutput(this, 'CloudFrontUrl', {
      value: `https://${distribution.distributionDomainName}`,
      exportName: 'TopChefCloudFrontUrl',
    });
    new cdk.CfnOutput(this, 'DistributionId', {
      value: distribution.distributionId,
      exportName: 'TopChefDistributionId',
    });
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: httpApi.url ?? '',
      exportName: 'TopChefApiUrl',
    });
    new cdk.CfnOutput(this, 'UserPoolId', {
      value: userPool.userPoolId,
      exportName: 'TopChefUserPoolId',
    });
    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: userPoolClient.userPoolClientId,
      exportName: 'TopChefUserPoolClientId',
    });
    new cdk.CfnOutput(this, 'CognitoDomain', {
      value: `topchef-fantasy-${this.account}.auth.${this.region}.amazoncognito.com`,
      exportName: 'TopChefCognitoDomain',
    });
    new cdk.CfnOutput(this, 'AssetsBucketName', {
      value: assetsBucket.bucketName,
      exportName: 'TopChefAssetsBucketName',
    });
    new cdk.CfnOutput(this, 'FrontendBucketName', {
      value: frontendBucket.bucketName,
      exportName: 'TopChefFrontendBucketName',
    });
  }
}
