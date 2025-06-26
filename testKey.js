import fs from 'fs';
import { getSignedUrl } from '@aws-sdk/cloudfront-signer';

const privateKey = fs.readFileSync('./private_key.pem', 'utf8');
const signedUrl = getSignedUrl({
  url: 'https://secure-cdn.usetaptile.com/uploads/123/2.jpeg',
  keyPairId: 'KCM98Q3HWMJK',
  dateLessThan: new Date(Date.now() + 3600 * 1000), // 1 hour from now
  privateKey
});

console.log(signedUrl);
