#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/stacks/DatabaseStack';
import { AppStack } from '../lib/stacks/AppStack';

const app = new cdk.App();

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
};

const dbStack = new DatabaseStack(app, 'TopChefDatabaseStack', { env });

new AppStack(app, 'TopChefAppStack', {
  env,
  table: dbStack.table,
});
