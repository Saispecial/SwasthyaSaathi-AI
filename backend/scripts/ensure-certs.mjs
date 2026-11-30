import fs from 'node:fs';
import path from 'node:path';
import forge from 'node-forge';

const backendRoot = path.resolve(import.meta.dirname, '..');
const certsDir = path.join(backendRoot, 'certs');
const keyPath = path.join(certsDir, 'localhost-key.pem');
const certPath = path.join(certsDir, 'localhost-cert.pem');

if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
  fs.mkdirSync(certsDir, { recursive: true });
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = '01' + Date.now().toString(16);
  cert.validity.notBefore = new Date(Date.now() - 24 * 3600 * 1000);
  cert.validity.notAfter = new Date(Date.now() + 365 * 24 * 3600 * 1000);

  const attrs = [{ name: 'commonName', value: 'localhost' }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: 'basicConstraints', cA: true },
    {
      name: 'subjectAltName',
      altNames: [
        { type: 2, value: 'localhost' },
        { type: 7, ip: '127.0.0.1' },
        { type: 7, ip: '10.0.2.2' },
      ],
    },
  ]);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  fs.writeFileSync(keyPath, forge.pki.privateKeyToPem(keys.privateKey), 'utf8');
  fs.writeFileSync(certPath, forge.pki.certificateToPem(cert), 'utf8');
  console.log('Generated local HTTPS dev certificate.');
} else {
  console.log('Local HTTPS dev certificate already exists.');
}
