#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/stacks/DatabaseStack';
import { StorageStack } from '../lib/stacks/StorageStack';
import { AuthStack } from '../lib/stacks/AuthStack';
import { ApiStack } from '../lib/stacks/ApiStack';
import { FrontendStack } from '../lib/stacks/FrontendStack';

const app = new cdk.App();

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

const dbStack = new DatabaseStack(app, 'TopChefDatabaseStack', { env });
const storageStack = new StorageStack(app, 'TopChefStorageStack', { env });
const authStack = new AuthStack(app, 'TopChefAuthStack', { env });

const apiStack = new ApiStack(app, 'TopChefApiStack', {
  env,
  table: dbStack.table,
  assetsBucket: storageStack.assetsBucket,
  userPool: authStack.userPool,
  userPoolClient: authStack.userPoolClient,
});

new FrontendStack(app, 'TopChefFrontendStack', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'us-east-1' }, // CloudFront must be in us-east-1
  frontendBucket: storageStack.frontendBucket,
  assetsBucket: storageStack.assetsBucket,
  httpApi: apiStack.httpApi,
});
