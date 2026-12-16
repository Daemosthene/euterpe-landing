import crypto from 'crypto';
import { listDownloadKeys, statsClient, statsConfigured, summarize } from './_downloads.js';

// Download totals for the owner. Needs the STATS_TOKEN env var, sent as the
// x-stats-token header or as ?token= (so it can be opened in a browser).

function tokenMatches(given) {
  const expected = process.env.STATS_TOKEN || '';
  if (!expected || !given) {
    return false;
  }
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  if (!tokenMatches(req.headers['x-stats-token'] || req.query.token)) {
    return res.status(404).json({ error: 'Not found.' });
  }

  if (!statsConfigured()) {
    return res.status(503).json({ error: 'Download counting is not set up (R2_STATS_* keys missing).' });
  }

  try {
    const keys = await listDownloadKeys(statsClient());
    return res.status(200).json(summarize(keys));
  } catch (error) {
    console.error('download_stats.failed', {
      message: error instanceof Error ? error.message : 'Unknown error.'
    });
    return res.status(500).json({ error: 'Unable to read the download count.' });
  }
}
