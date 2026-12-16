// Download counter, kept in its own R2 bucket (euterpe-stats) with its own read/write key, so the
// key that serves the exe can stay read-only.
//
// Each download writes one empty object whose key holds everything we count:
//   stats/downloads/2026-12-16/153012-k3f9a~tiktok~US~h
//   (day / time-random ~ source ~ country ~ h for a person, b for a bot)
// One object per download means two downloads at once can never overwrite each other, and the
// stats endpoint only has to list keys, not read them. No IP address or user agent is stored.
// Files starting with "_" are not deployed as endpoints.
import { S3Client, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';

export const PREFIX = 'stats/downloads/';
const SITE_HOSTS = new Set(['euterpeapp.com', 'www.euterpeapp.com']);
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|curl|wget|python|headless/i;

function client(accessKeyId, secretAccessKey) {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey }
  });
}

// Read-only key for the exe bucket.
export function r2Client() {
  return client(process.env.R2_ACCESS_KEY_ID, process.env.R2_SECRET_ACCESS_KEY);
}

export function statsBucket() {
  return process.env.R2_STATS_BUCKET || 'euterpe-stats';
}

export function statsConfigured() {
  return Boolean(process.env.R2_ACCOUNT_ID && process.env.R2_STATS_ACCESS_KEY_ID && process.env.R2_STATS_SECRET_ACCESS_KEY);
}

// Read/write key for the stats bucket only.
export function statsClient() {
  return client(process.env.R2_STATS_ACCESS_KEY_ID, process.env.R2_STATS_SECRET_ACCESS_KEY);
}

function clean(value, fallback) {
  const text = String(value || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40);
  return text || fallback;
}

// Where the download came from: the page's ?utm_source= if the button was on our own site,
// the other site's name if someone linked straight to /api/download, otherwise "direct".
export function downloadSource(referer) {
  if (!referer) {
    return 'direct';
  }
  try {
    const url = new URL(referer);
    const host = url.hostname.toLowerCase();
    if (SITE_HOSTS.has(host) || host.endsWith('.vercel.app')) {
      return clean(url.searchParams.get('utm_source'), 'site');
    }
    return clean(host.replace(/^www\./, ''), 'direct');
  } catch {
    return 'direct';
  }
}

export function downloadKey(req, now = new Date()) {
  const iso = now.toISOString();
  const day = iso.slice(0, 10);
  const time = iso.slice(11, 19).replace(/:/g, '');
  const random = Math.random().toString(36).slice(2, 7);
  const source = downloadSource(req.headers.referer || req.headers.referrer);
  const country = clean(req.headers['x-vercel-ip-country'], 'xx').toUpperCase();
  const kind = BOT_UA.test(req.headers['user-agent'] || '') ? 'b' : 'h';
  return `${PREFIX}${day}/${time}-${random}~${source}~${country}~${kind}`;
}

// Never lets counting slow down or break the download: gives up after 1.5 seconds.
export async function recordDownload(client, req) {
  const put = client.send(new PutObjectCommand({
    Bucket: statsBucket(),
    Key: downloadKey(req),
    Body: new Uint8Array(0),
    ContentLength: 0
  }));
  const timeout = new Promise((resolve) => setTimeout(() => resolve('timeout'), 1500));
  try {
    const result = await Promise.race([put, timeout]);
    if (result === 'timeout') {
      console.warn('download.count_timeout');
    }
  } catch (error) {
    console.error('download.count_failed', {
      message: error instanceof Error ? error.message : 'Unknown error.'
    });
  }
}

export function parseKey(key) {
  const rest = key.slice(PREFIX.length);
  const [day, name = ''] = rest.split('/');
  const [, source = 'direct', country = 'XX', kind = 'h'] = name.split('~');
  return { day, source, country, bot: kind === 'b' };
}

export async function listDownloadKeys(client) {
  const keys = [];
  let token;
  do {
    const page = await client.send(new ListObjectsV2Command({
      Bucket: statsBucket(),
      Prefix: PREFIX,
      ContinuationToken: token
    }));
    for (const item of page.Contents || []) {
      keys.push(item.Key);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return keys;
}

function countBy(rows, field) {
  const counts = {};
  for (const row of rows) {
    counts[row[field]] = (counts[row[field]] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]));
}

export function summarize(keys) {
  const rows = keys.map(parseKey);
  const people = rows.filter((row) => !row.bot);
  const byDay = countBy(people, 'day');
  return {
    downloads: people.length,
    botDownloads: rows.length - people.length,
    countingSince: rows.length ? rows.map((row) => row.day).sort()[0] : null,
    byDay: Object.fromEntries(Object.entries(byDay).sort((a, b) => b[0].localeCompare(a[0]))),
    bySource: countBy(people, 'source'),
    byCountry: countBy(people, 'country')
  };
}
