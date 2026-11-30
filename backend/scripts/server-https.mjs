import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { parse } from 'node:url';
import next from 'next';
import forge from 'node-forge';

const dev = process.env.NODE_ENV !== 'production';
const port = Number(process.env.HTTPS_PORT || 3443);
const hostname = '0.0.0.0';

const backendRoot = path.resolve(import.meta.dirname, '..');
const certsDir = path.join(backendRoot, 'certs');
const keyPath = process.env.TLS_KEY_PATH || path.join(certsDir, 'localhost-key.pem');
const certPath = process.env.TLS_CERT_PATH || path.join(certsDir, 'localhost-cert.pem');

function ensureSelfSignedCert() {
  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    return {
      key: fs.readFileSync(keyPath, 'utf8'),
      cert: fs.readFileSync(certPath, 'utf8'),
    };
  }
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

  const pemKey = forge.pki.privateKeyToPem(keys.privateKey);
  const pemCert = forge.pki.certificateToPem(cert);
  fs.writeFileSync(keyPath, pemKey, 'utf8');
  fs.writeFileSync(certPath, pemCert, 'utf8');
  return { key: pemKey, cert: pemCert };
}

const tlsCreds = ensureSelfSignedCert();
const app = next({ dev, hostname, port, dir: backendRoot });
const handle = app.getRequestHandler();

await app.prepare();

https
  .createServer(tlsCreds, (req, res) => {
    const parsedUrl = parse(req.url || '/', true);
    req.headers['x-forwarded-proto'] = 'https';
    handle(req, res, parsedUrl);
  })
  .listen(port, hostname, () => {
    process.stdout.write(
      `SwasthyaSaathi HTTPS backend ready on https://localhost:${port} (env=${dev ? 'dev' : 'production'})\n`
    );
  });
