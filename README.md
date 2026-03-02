# Top Chef Fantasy League

A serverless AWS web application for running a Top Chef Season 23 Fantasy League.

## Architecture

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript + Tailwind CSS |
| Backend | AWS Lambda (Node 20, ARM64) + API Gateway HTTP API |
| Database | DynamoDB (single-table, on-demand billing) |
| Auth | Amazon Cognito (native email/password) |
| CDN/Hosting | CloudFront + S3 |
| IaC | AWS CDK (TypeScript) |

**Estimated cost: ~$0.60–$1.60/month for a small league group**

## Project Structure

```
packages/
  frontend/        # React SPA
  functions/       # Lambda handlers
  infrastructure/  # AWS CDK stacks
data/              # Chef roster JSON + photo source files
scripts/           # Seed and upload scripts
```

## Setup Guide

### Prerequisites

- Node.js 20+
- AWS CLI configured (`aws configure`)
- AWS CDK bootstrapped (`cdk bootstrap aws://ACCOUNT/REGION`)

No external OAuth app needed — auth is handled entirely by Cognito's built-in email/password system.

### 1. Install Dependencies

```bash
npm install
cd packages/frontend && npm install
cd ../functions && npm install
cd ../infrastructure && npm install
```

### 4. Deploy AWS Infrastructure

```bash
cd packages/infrastructure

# Deploy in order (dependencies matter)
npx cdk deploy TopChefDatabaseStack
npx cdk deploy TopChefStorageStack
npx cdk deploy TopChefAuthStack
npx cdk deploy TopChefApiStack
npx cdk deploy TopChefFrontendStack

# Or all at once:
npx cdk deploy --all --require-approval never
```

After deployment, note the outputs:
- `TopChefFrontendStack.CloudFrontUrl` — your app URL
- `TopChefAuthStack.CognitoDomain` — Cognito hosted UI domain
- `TopChefAuthStack.UserPoolClientId` — for frontend config

### 5. Update Cognito Callback URLs

After CloudFront is deployed, add your CloudFront URL to the Cognito App Client's allowed callback/logout URLs in the AWS Console (or update the AuthStack CDK code and redeploy).

### 6. Configure Frontend Environment

Copy `.env.example` to `.env.local` and fill in values from CDK outputs:

```bash
cp .env.example .env.local
# Edit .env.local with your values
```

### 7. Seed Chef Data

```bash
# Set environment variables
export DYNAMODB_TABLE_NAME=TopChefFantasy
export AWS_REGION=us-east-1

# Seed Season 23 chef roster
npm run seed
```

### 8. Upload Chef Photos

1. Download chef photos from Bravo's Season 23 press kit
2. Place them in `data/chef-photos/raw/` named as `<chefId>.jpg`
   - Example: `alisha-elenz.jpg`, `charly-pierre.jpg`
3. Run the upload script:

```bash
export ASSETS_BUCKET_NAME=topcheffantasy-assets-<YOUR_ACCOUNT_ID>
npm run upload-photos
```

### 9. Build and Deploy Frontend

```bash
cd packages/functions && npm run build      # Bundle Lambda handlers
cd packages/frontend && npm run build       # Build React SPA

# Deploy frontend to S3
aws s3 sync packages/frontend/dist/ s3://topcheffantasy-frontend-<ACCOUNT_ID>/ --delete

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id <DISTRIBUTION_ID> \
  --paths "/*"
```

## Development

```bash
# Start frontend dev server
cd packages/frontend && npm run dev

# The dev server proxies /api/* to VITE_API_BASE_URL
# Set this in .env.local to your API Gateway URL
```

## First-Time Setup (Admin)

1. Log in with Google — you'll be the first user
2. Manually set yourself as admin in DynamoDB:

```bash
aws dynamodb update-item \
  --table-name TopChefFantasy \
  --key '{"PK": {"S": "USER#<YOUR_COGNITO_SUB>"}, "SK": {"S": "METADATA"}}' \
  --update-expression "SET isAdmin = :true" \
  --expression-attribute-values '{":true": {"BOOL": true}}'
```

3. Your Cognito Sub is visible in the Cognito Console under the Users tab.
4. After setting admin, log out and back in to refresh your JWT.
5. Go to `/admin` to create leagues and manage the site.

## Usage Flow

1. **Admin** creates a league at `/admin/leagues/create` → gets invite code
2. **Commissioner** (or admin) sets scoring rules at `/leagues/{id}/scoring-rules`
3. **Commissioner** sets tiebreaker questions at `/leagues/{id}/tiebreaker-setup`
4. **Users** join the league at `/leagues/join` with the invite code
5. After Week 1 airs, **users** pick 6 chefs at `/leagues/{id}/team`
6. **Users** answer tiebreaker questions at `/leagues/{id}/tiebreakers`
7. After each episode, **commissioner** enters results at `/leagues/{id}/enter-scores`
8. Scores auto-calculate → **users** see standings at `/leagues/{id}/standings`
9. Everyone talks smack at `/leagues/{id}/chat`

## Scoring Categories

| Category | Default Points |
|---|---|
| Elimination Win | +5 |
| Quickfire Win | +3 |
| Elimination Top Mention | +2 |
| Quickfire Top Mention | +1 |
| Elimination Bottom 3 | -2 |
| Quickfire Bottom 3 | -1 |

Points are configurable per league by the commissioner.
