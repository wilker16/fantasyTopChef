import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({
  region: process.env.AWS_REGION ?? 'us-east-1',
});

// DocumentClient with automatic marshalling/unmarshalling
export const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertEmptyValues: false,
  },
  unmarshallOptions: {
    wrapNumbers: false,
  },
});

export const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME ?? 'TopChefFantasy';

// GSI names
export const GSI1_USER_LEAGUES = 'GSI1-UserLeagues';
export const GSI2_LEAGUE_STANDINGS = 'GSI2-LeagueStandings';
export const GSI3_CHEFS_BY_SEASON = 'GSI3-ChefsBySeason';
