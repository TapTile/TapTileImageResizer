// node generateKey.js
// This script generates a public/private key pair and saves them to files.
// It uses the Node.js crypto module to generate the keys and the fs module to write them
// to files. The keys are saved in PEM format, which is commonly used for public/private
// key pairs in various applications, including AWS services.
// Usage: Run this script using Node.js to generate the keys.
// Ensure you have Node.js installed and run the command: node generateKey.js
// The generated keys will be saved as private_key.pem and public_key.pem in the current directory
// Make sure to keep the private key secure and not expose it publicly.
// This script is used to generate a public/private key pair for use with AWS services, such as signing URLs for CloudFront.
// It is important to keep the private key secure and not expose it publicly.
// The public key can be shared with AWS to allow it to verify signatures created with the private
// key. The keys are generated using RSA with a modulus length of 2048 bits, which is a common
// and secure key size for RSA encryption.
// The private key is encoded in PKCS#1 format, which is required for AWS compatibility
// and the public key is encoded in SPKI format, which is a standard format for public
// keys. Both keys are saved in PEM format, which is a base64 encoded format with
// header and footer lines that indicate the type of key.

// IMPORTANT
// Store it in AWS Secrets Manager or AWS Systems Manager Parameter Store for secure access.
// Store the private key as base64 encoded string in AWS Secrets Manager (to avoid newline issues)
// cat private_key.pem | base64

import { generateKeyPairSync } from 'crypto';
import { writeFileSync } from 'fs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem'
  },
  privateKeyEncoding: {
    type: 'pkcs1', // this is required for AWS compatibility
    format: 'pem'
  }
});

writeFileSync('private_key.pem', privateKey);
writeFileSync('public_key.pem', publicKey);
writeFileSync('private_key_base64.txt', Buffer.from(privateKey).toString('base64'));

console.log('Keys saved as private_key.pem, public_key.pem and private_key_base64.txt');
