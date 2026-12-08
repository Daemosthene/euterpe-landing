import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

// Euterpe is free to download. The same exe runs as the free edition until a Euterpe Pro licence
// key is pasted in (Upgrade to Pro in the app), so the download needs no payment check.
// Links from older success pages still carry ?token=...; it is ignored.

function createR2Client() {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
    }
  });
}

function fileNameFromKey(key) {
  const parts = key.split('/');
  return parts[parts.length - 1] || 'Euterpe.exe';
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const requiredEnv = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET', 'R2_OBJECT_KEY'];
  const missing = requiredEnv.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    return res.status(500).json({ error: `Missing configuration: ${missing.join(', ')}` });
  }

  try {
    const objectKey = process.env.R2_OBJECT_KEY;
    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: objectKey,
      ResponseContentType: 'application/octet-stream',
      ResponseContentDisposition: `attachment; filename="${fileNameFromKey(objectKey)}"`
    });

    // Short-lived, so a link copied out of the redirect stops working after two minutes.
    const signedUrl = await getSignedUrl(createR2Client(), command, { expiresIn: 120 });

    res.setHeader('Cache-Control', 'no-store');
    console.info('download.redirect', { expiresInSeconds: 120 });
    res.writeHead(302, { Location: signedUrl });
    return res.end();
  } catch (error) {
    console.error('download.failed', {
      message: error instanceof Error ? error.message : 'Unknown download error.'
    });

    return res.status(500).json({
      error: 'Unable to start the download right now. Please retry in a moment.'
    });
  }
}
