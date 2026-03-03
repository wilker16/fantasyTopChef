/**
 * Script to remove old/placeholder chef records from DynamoDB and scrub
 * their IDs from any existing team picks.
 *
 * Run: npm run cleanup-chefs (from repo root)
 *
 * What it does:
 *   1. Loads the current season23-chefs.json as the authoritative chef list
 *   2. Scans DynamoDB for all CHEF# records
 *   3. Deletes any chef whose chefId is NOT in the current JSON
 *   4. Scans all PICKS# records across all leagues
 *   5. Removes stale chefIds from each picks array and saves the update
 */
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  ScanCommand,
  DeleteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const client = new DynamoDBClient({ region: process.env.AWS_REGION ?? 'us-east-1' });
const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME ?? 'TopChefFantasy';

const currentChefs: { chefId: string }[] = JSON.parse(
  readFileSync(join(__dirname, '../data/season23-chefs.json'), 'utf-8')
);
const validChefIds = new Set(currentChefs.map((c) => c.chefId));

async function main() {
  // ── Step 1: Find and delete stale CHEF# records ──────────────────────────

  console.log('Scanning for chef records...');
  const chefScan = await ddb.send(
    new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: 'begins_with(PK, :prefix) AND SK = :sk',
      ExpressionAttributeValues: { ':prefix': 'CHEF#', ':sk': 'METADATA' },
    })
  );

  const allChefs = chefScan.Items ?? [];
  const staleChefs = allChefs.filter((item) => !validChefIds.has(item.chefId as string));

  if (staleChefs.length === 0) {
    console.log('No stale chef records found.');
  } else {
    console.log(`Found ${staleChefs.length} stale chef(s) to delete:`);
    for (const chef of staleChefs) {
      const name = (chef.name as string) ?? chef.chefId;
      try {
        await ddb.send(
          new DeleteCommand({
            TableName: TABLE_NAME,
            Key: { PK: chef.PK, SK: 'METADATA' },
          })
        );
        console.log(`  ✓ Deleted chef: ${name} (${chef.chefId})`);
      } catch (err) {
        console.error(`  ✗ Failed to delete chef: ${name}`, err);
      }
    }
  }

  // ── Step 2: Find and clean stale chefIds from all picks records ──────────

  console.log('\nScanning for picks records...');
  const picksScan = await ddb.send(
    new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: 'begins_with(SK, :prefix)',
      ExpressionAttributeValues: { ':prefix': 'PICKS#' },
    })
  );

  const allPicks = picksScan.Items ?? [];
  console.log(`Found ${allPicks.length} picks record(s).`);

  let cleaned = 0;
  let skipped = 0;

  for (const item of allPicks) {
    const picks = (item.picks as string[]) ?? [];
    const stalePicks = picks.filter((id) => !validChefIds.has(id));

    if (stalePicks.length === 0) {
      skipped++;
      continue;
    }

    const newPicks = picks.filter((id) => validChefIds.has(id));
    const label = `${item.PK} / ${item.SK}`;
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { PK: item.PK, SK: item.SK },
          UpdateExpression: 'SET picks = :picks',
          ExpressionAttributeValues: { ':picks': newPicks },
        })
      );
      console.log(
        `  ✓ Cleaned picks for ${label}: removed [${stalePicks.join(', ')}] (${newPicks.length} remaining)`
      );
      cleaned++;
    } catch (err) {
      console.error(`  ✗ Failed to update picks for ${label}`, err);
    }
  }

  if (skipped > 0) console.log(`  (${skipped} picks record(s) had no stale chefIds)`);

  console.log(`\nDone. Chefs deleted: ${staleChefs.length}, Picks records cleaned: ${cleaned}`);
}

main();
