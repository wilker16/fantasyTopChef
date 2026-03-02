/**
 * One-time script to seed Season 23 chef data into DynamoDB.
 * Run: npm run seed (from repo root)
 *
 * Prerequisites:
 *   - AWS credentials configured (aws configure or env vars)
 *   - DYNAMODB_TABLE_NAME env var set (or defaults to TopChefFantasy)
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const client = new DynamoDBClient({ region: process.env.AWS_REGION ?? 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME ?? 'TopChefFantasy';

interface ChefInput {
  chefId: string;
  name: string;
  hometown: string;
  season: number;
  photoS3Key: string;
  eliminated: boolean;
  eliminatedEpisode: number | null;
}

const chefsData: ChefInput[] = JSON.parse(
  readFileSync(join(__dirname, '../data/season23-chefs.json'), 'utf-8')
);

let seeded = 0;
let errors = 0;

for (const chef of chefsData) {
  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `CHEF#${chef.chefId}`,
          SK: 'METADATA',
          chefId: chef.chefId,
          name: chef.name,
          hometown: chef.hometown,
          season: chef.season,
          photoS3Key: chef.photoS3Key,
          eliminated: chef.eliminated,
          eliminatedEpisode: chef.eliminatedEpisode,
          createdAt: new Date().toISOString(),
          // GSI-3 keys for listing by season
          GSI3_PK: chef.season,
          GSI3_SK: chef.chefId,
        },
        // Don't overwrite if already exists (use ConditionExpression to protect)
        // Remove this condition if you want to force-update:
        // ConditionExpression: 'attribute_not_exists(PK)',
      })
    );
    console.log(`✓ Seeded: ${chef.name}`);
    seeded++;
  } catch (err) {
    console.error(`✗ Failed: ${chef.name}`, err);
    errors++;
  }
}

console.log(`\nDone. Seeded: ${seeded}, Errors: ${errors}`);
