import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';

export class AuthStack extends cdk.Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly userPoolDomain: cognito.UserPoolDomain;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Cognito User Pool — native email/password auth, no external IdP required
    this.userPool = new cognito.UserPool(this, 'UserPool', {
      userPoolName: 'TopChefFantasyUsers',
      selfSignUpEnabled: true, // Users can create their own accounts via Hosted UI
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: {
        email: { required: true, mutable: true },
        givenName: { required: false, mutable: true },
        familyName: { required: false, mutable: true },
      },
      customAttributes: {
        isAdmin: new cognito.BooleanAttribute({ mutable: true }),
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: false,
        requireDigits: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // App client for the SPA — Cognito native auth only
    this.userPoolClient = new cognito.UserPoolClient(this, 'AppClient', {
      userPool: this.userPool,
      userPoolClientName: 'TopChefFantasySPA',
      generateSecret: false,
      supportedIdentityProviders: [
        cognito.UserPoolClientIdentityProvider.COGNITO,
      ],
      oAuth: {
        flows: { authorizationCodeGrant: true },
        scopes: [
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.PROFILE,
        ],
        // Update callbackUrls and logoutUrls after CloudFront domain is known
        callbackUrls: [
          'http://localhost:5173/auth/callback', // dev
          // 'https://your-cloudfront-domain.cloudfront.net/auth/callback', // prod — add after deploy
        ],
        logoutUrls: [
          'http://localhost:5173/', // dev
          // 'https://your-cloudfront-domain.cloudfront.net/', // prod
        ],
      },
      accessTokenValidity: cdk.Duration.hours(1),
      idTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.days(30),
      authFlows: {
        userSrp: true,
      },
      preventUserExistenceErrors: true,
    });

    // Cognito Hosted UI domain (subdomain of auth.amazoncognito.com)
    // Change this prefix to something unique for your deployment
    this.userPoolDomain = this.userPool.addDomain('HostedUIDomain', {
      cognitoDomain: {
        domainPrefix: `topchef-fantasy-${this.account}`,
      },
    });

    // Store config in SSM for Lambda functions to read at runtime
    new ssm.StringParameter(this, 'UserPoolIdParam', {
      parameterName: '/topchef/cognito/userPoolId',
      stringValue: this.userPool.userPoolId,
    });

    new ssm.StringParameter(this, 'ClientIdParam', {
      parameterName: '/topchef/cognito/clientId',
      stringValue: this.userPoolClient.userPoolClientId,
    });

    new cdk.CfnOutput(this, 'UserPoolId', {
      value: this.userPool.userPoolId,
      exportName: 'TopChefUserPoolId',
    });

    new cdk.CfnOutput(this, 'UserPoolClientId', {
      value: this.userPoolClient.userPoolClientId,
      exportName: 'TopChefUserPoolClientId',
    });

    new cdk.CfnOutput(this, 'CognitoDomain', {
      value: this.userPoolDomain.baseUrl(),
      exportName: 'TopChefCognitoDomain',
    });
  }
}
