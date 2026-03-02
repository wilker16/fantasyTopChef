import type { PostConfirmationTriggerEvent } from 'aws-lambda';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../../shared/dynamodb';

/**
 * Cognito Post-Confirmation trigger.
 * Fires after a user confirms their email address.
 * Creates their User record in DynamoDB so the rest of the app can find them.
 */
export const handler = async (
  event: PostConfirmationTriggerEvent
): Promise<PostConfirmationTriggerEvent> => {
  // Only provision on new sign-up, not on "forgot password" confirmation
  if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') {
    return event;
  }

  const attrs = event.request.userAttributes;
  const userId = attrs['sub'];
  const email = attrs['email'] ?? event.userName;
  // Match the same fallback logic used by getAuthContext / JWT claims
  const displayName = attrs['name']?.trim() || email.split('@')[0];

  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          PK: `USER#${userId}`,
          SK: 'METADATA',
          userId,
          email,
          displayName,
          isAdmin: false,
          createdAt: new Date().toISOString(),
        },
        // Idempotent — silently skip if the record already exists
        ConditionExpression: 'attribute_not_exists(PK)',
      })
    );
    console.log(`Provisioned user: ${userId} (${email})`);
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      console.log(`User ${userId} already exists, skipping`);
    } else {
      // Re-throw so Cognito retries and the sign-up doesn't silently fail
      throw err;
    }
  }

  // Cognito triggers must return the event object
  return event;
};
