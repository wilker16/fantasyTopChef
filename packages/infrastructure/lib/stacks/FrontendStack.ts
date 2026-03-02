import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as cloudfrontOrigins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { Construct } from 'constructs';

interface FrontendStackProps extends cdk.StackProps {
  frontendBucket: s3.Bucket;
  assetsBucket: s3.Bucket;
  httpApi: apigatewayv2.HttpApi;
}

export class FrontendStack extends cdk.Stack {
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: FrontendStackProps) {
    super(scope, id, props);

    const { frontendBucket, assetsBucket, httpApi } = props;

    // Origin Access Control for S3 origins (modern replacement for OAI)
    const frontendOAC = new cloudfront.S3OriginAccessControl(this, 'FrontendOAC', {
      description: 'OAC for Top Chef frontend S3 bucket',
    });

    const assetsOAC = new cloudfront.S3OriginAccessControl(this, 'AssetsOAC', {
      description: 'OAC for Top Chef assets S3 bucket',
    });

    // Cache policy for immutable frontend assets (Vite content-hashed filenames)
    const immutableCachePolicy = new cloudfront.CachePolicy(this, 'ImmutableCachePolicy', {
      cachePolicyName: 'TopChefImmutableAssets',
      defaultTtl: cdk.Duration.days(365),
      maxTtl: cdk.Duration.days(365),
      minTtl: cdk.Duration.days(365),
      enableAcceptEncodingGzip: true,
      enableAcceptEncodingBrotli: true,
    });

    // Cache policy for API (no caching)
    const apiCachePolicy = new cloudfront.CachePolicy(this, 'ApiCachePolicy', {
      cachePolicyName: 'TopChefApiNoCache',
      defaultTtl: cdk.Duration.seconds(0),
      maxTtl: cdk.Duration.seconds(0),
      minTtl: cdk.Duration.seconds(0),
    });

    // Extract API Gateway hostname from URL
    const apiUrl = httpApi.url ?? '';
    // httpApi.url is like https://xxxxxxxxxx.execute-api.us-east-1.amazonaws.com/
    // We need just the domain for CloudFront
    const apiId = httpApi.apiId;
    const apiOriginDomain = `${apiId}.execute-api.${this.region}.amazonaws.com`;

    this.distribution = new cloudfront.Distribution(this, 'Distribution', {
      comment: 'Top Chef Fantasy League',
      defaultBehavior: {
        // Default: serve from frontend S3 bucket (SPA)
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
        // Chef photos and other assets from S3 assets bucket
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
        // API routes: forward to API Gateway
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
      // SPA fallback: all 404s return index.html with 200 status
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.seconds(0),
        },
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.seconds(0),
        },
      ],
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100, // US, Canada, Europe only (cheapest)
    });

    new cdk.CfnOutput(this, 'CloudFrontUrl', {
      value: `https://${this.distribution.distributionDomainName}`,
      exportName: 'TopChefCloudFrontUrl',
    });

    new cdk.CfnOutput(this, 'DistributionId', {
      value: this.distribution.distributionId,
      exportName: 'TopChefDistributionId',
    });
  }
}
