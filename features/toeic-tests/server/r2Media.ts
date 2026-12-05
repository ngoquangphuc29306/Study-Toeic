import { AwsClient } from 'aws4fetch';

export function r2MediaKey(folder: string, source: string) {
  const name = /^https:\/\//i.test(source)
    ? decodeURIComponent(new URL(source).pathname.split('/').at(-1) ?? '')
    : source;
  if (!name || !folder || [folder, name].some(value =>
    value.includes('\\') || value.split('/').some(segment => !segment || segment === '.' || segment === '..'))) {
    throw new Error('Invalid R2 object key');
  }
  return name.startsWith(folder + '/') ? name : folder + '/' + name;
}

export function createR2MediaClient() {
  const { TOEIC_R2_ACCOUNT_ID: account, TOEIC_R2_BUCKET: bucket, TOEIC_R2_ACCESS_KEY_ID: accessKeyId,
    TOEIC_R2_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!account || !/^[a-f0-9]{32}$/.test(account) || !bucket || !/^[a-z0-9-]+$/.test(bucket) || !accessKeyId || !secretAccessKey)
    throw new Error('Incomplete TOEIC R2 configuration');
  const client = new AwsClient({ accessKeyId, secretAccessKey, region: 'auto', service: 's3' });
  const url = (key: string) => new URL('https://' + account + '.r2.cloudflarestorage.com/' + bucket + '/' + key.split('/').map(encodeURIComponent).join('/'));
  return {
    async sign(key: string, expires: number) {
      const target = url(key);
      target.searchParams.set('X-Amz-Expires', String(expires));
      return (await client.sign(target, { aws: { signQuery: true } })).url;
    },
    async upload(key: string, body: Uint8Array<ArrayBuffer>, contentType: string) {
      const response = await client.fetch(url(key), { method: 'PUT', body, headers: { 'Content-Type': contentType, 'If-None-Match': '*' } });
      if (!response.ok && response.status !== 412) throw new Error('R2 upload failed for ' + key + ' (' + response.status + ')');
      return response.status === 412 ? 'existing' : 'uploaded';
    },
  };
}
