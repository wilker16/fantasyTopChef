import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export class DatabaseStack extends cdk.Stack {
  public readonly table: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Single-table DynamoDB design for all entities
    this.table = new dynamodb.Table(this, 'TopChefFantasyTable', {
      tableName: 'TopChefFantasy',
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: cdk.RemovalPolicy.RETAIN, // Don't delete data on stack destroy
    });

    // GSI-1: UserLeagues — get all leagues a user belongs to
    // Query: GSI1_PK = "USER#<userId>"
    this.table.addGlobalSecondaryIndex({
      indexName: 'GSI1-UserLeagues',
      partitionKey: { name: 'GSI1_PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI1_SK', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // GSI-2: LeagueStandings — get all member scores for a league sorted by totalPoints
    // Query: GSI2_PK = "LEAGUE#<leagueId>", sort by GSI2_SK (totalPoints as zero-padded string)
    this.table.addGlobalSecondaryIndex({
      indexName: 'GSI2-LeagueStandings',
      partitionKey: { name: 'GSI2_PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'GSI2_SK', type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // GSI-3: ChefsBySeason — list all chefs for a given season
    // Query: GSI3_PK = 23 (season number)
    this.table.addGlobalSecondaryIndex({
      indexName: 'GSI3-ChefsBySeason',
      partitionKey: { name: 'GSI3_PK', type: dynamodb.AttributeType.NUMBER },
      sortKey: { name: 'GSI3_SK', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // Output table name and ARN for use in other stacks
    new cdk.CfnOutput(this, 'TableName', {
      value: this.table.tableName,
      exportName: 'TopChefTableName',
    });

    new cdk.CfnOutput(this, 'TableArn', {
      value: this.table.tableArn,
      exportName: 'TopChefTableArn',
    });
  }
}
