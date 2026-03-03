/**
 * Script to resize and upload chef photos to S3.
 * Run: npm run upload-photos (from repo root)
 *
 * Prerequisites:
 *   1. npm install sharp @aws-sdk/client-s3 (in root or this script's context)
 *   2. Place source photos in data/chef-photos/raw/<chefId>.<ext>
 *   3. Set ASSETS_BUCKET_NAME env var
 *   4. AWS credentials configured
 *
 * Photos will be resized to 400x400 WebP and uploaded to:
 *   s3://<ASSETS_BUCKET_NAME>/chefs/season23/<chefId>.webp
 */
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { readdir, readFile, mkdir } from 'fs/promises';
import { join, basename, extname, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const s3 = new S3Client({ region: process.env.AWS_REGION ?? 'us-east-1' });
const BUCKET = process.env.ASSETS_BUCKET_NAME;
const RAW_DIR = join(__dirname, '../data/chef-photos/raw');
const PROCESSED_DIR = join(__dirname, '../data/chef-photos/processed');

if (!BUCKET) {
  console.error('ASSETS_BUCKET_NAME env var is required');
  process.exit(1);
}

void (async () => {
  // Dynamic import for sharp (optional peer dependency)
  let sharp: typeof import('sharp') | null = null;
  try {
    sharp = (await import('sharp')).default as unknown as typeof import('sharp');
  } catch {
    console.warn('sharp not installed. Run: npm install sharp');
    console.warn('Falling back to raw upload without resizing.');
  }

  await mkdir(PROCESSED_DIR, { recursive: true });

  const files = await readdir(RAW_DIR);
  const imageFiles = files.filter((f) => /\.(jpg|jpeg|png|webp|avif)$/i.test(f));

  if (imageFiles.length === 0) {
    console.log(`No images found in ${RAW_DIR}`);
    console.log('Place chef photos there named as <chefId>.jpg (e.g., sieger-bayer.jpg)');
    process.exit(0);
  }

  let uploaded = 0;
  let errors = 0;

  for (const file of imageFiles) {
    const chefId = basename(file, extname(file));
    const s3Key = `assets/chefs/season23/${chefId}.webp`;
    const rawPath = join(RAW_DIR, file);
    const processedPath = join(PROCESSED_DIR, `${chefId}.webp`);

    try {
      let imageBuffer: Buffer;

      if (sharp) {
        // Resize to 400x400, convert to WebP
        imageBuffer = await (sharp as unknown as (input: Buffer) => import('sharp').Sharp)(await readFile(rawPath))
          .resize(400, 400, { fit: 'cover', position: 'top' })
          .webp({ quality: 85 })
          .toBuffer();

        // Save processed copy locally
        const { writeFile } = await import('fs/promises');
        await writeFile(processedPath, imageBuffer);
      } else {
        // No sharp — upload raw file
        imageBuffer = await readFile(rawPath);
      }

      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: s3Key,
          Body: imageBuffer,
          ContentType: 'image/webp',
          CacheControl: 'public, max-age=31536000, immutable',
        })
      );

      console.log(`✓ Uploaded: ${chefId} -> s3://${BUCKET}/${s3Key}`);
      uploaded++;
    } catch (err) {
      console.error(`✗ Failed: ${chefId}`, err);
      errors++;
    }
  }

  console.log(`\nDone. Uploaded: ${uploaded}, Errors: ${errors}`);
})();
