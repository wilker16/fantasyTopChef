/**
 * Script to download Season 23 cheftestant headshots from Bravo.com.
 * Run: npm run download-photos (from repo root)
 *
 * Downloads to: data/chef-photos/raw/<chefId>.jpg
 * Then run: npm run upload-photos  to resize + push to S3
 */
import { mkdir, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAW_DIR = join(__dirname, '../data/chef-photos/raw');

// Hardcoded map: chefId -> Bravo.com headshot URL
// Source: https://www.bravotv.com/the-daily-dish/top-chef-season-23-cheftestants-official-cast-bios-photos-details
const CHEF_PHOTOS: Record<string, string> = {
  'sieger-bayer':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/sieger_bayer_single_208334_01630_cropped.jpg',
  'jassi-bindra':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/jassi_bindra_single_208334_00798_cropped.jpg',
  'sherry-cardoso':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/sherry_cardoso_single_208334_01697_cropped.jpg',
  'brittany-cochran':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/brittany_cochran_single_208334_01070_cropped.jpg',
  'brandon-dearden':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/brandon_dearden_single_208334_01287_cropped.jpg',
  'jonathan-dearden':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/jonathan_dearden_single_208334_00839_cropped.jpg',
  'oscar-diaz':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/oscar_diaz_208334_02436_cropped.jpg',
  'duyen-ha':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/duyen_ha_208334_02115_cropped.jpg',
  'jennifer-jackson':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/jennifer_jackson_208334_02281_cropped.jpg',
  'anthony-jones':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/anthony_jones_208334_02488_cropped.jpg',
  'day-joseph':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/day_joseph_single_208334_00599_cropped.jpg',
  'laurence-louie':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/laurence_louie_single_208334_01868_cropped.jpg',
  'rhoda-magbitang':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/rhoda_magbitang_208334_02582_cropped.jpg',
  'justin-tootla':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/justin_tootla_nup_208334_02012_cropped.jpg',
  'nana-araba-wilmot':
    'https://www.bravotv.com/sites/bravo/files/styles/scale_600/public/2026/01/nana_araba_wilmot_single_208334_01421_cropped.jpg',
};

void (async () => {
  await mkdir(RAW_DIR, { recursive: true });

  let downloaded = 0;
  let errors = 0;

  for (const [chefId, url] of Object.entries(CHEF_PHOTOS)) {
    const destPath = join(RAW_DIR, `${chefId}.jpg`);
    try {
      const res = await fetch(url, {
        headers: {
          // Bravo.com requires a browser-like User-Agent
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Referer: 'https://www.bravotv.com/',
        },
      });

      if (!res.ok) {
        console.error(`✗ HTTP ${res.status} for ${chefId}: ${url}`);
        errors++;
        continue;
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      await writeFile(destPath, buffer);
      console.log(`✓ ${chefId}`);
      downloaded++;
    } catch (err) {
      console.error(`✗ Failed ${chefId}:`, err);
      errors++;
    }
  }

  console.log(`\nDone. Downloaded: ${downloaded}, Errors: ${errors}`);
  if (downloaded > 0) {
    console.log('\nNext step: run   npm run upload-photos   to resize + upload to S3');
    console.log('Make sure ASSETS_BUCKET_NAME is set in your environment first.');
  }
})();
