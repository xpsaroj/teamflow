// Reuse the resolved production rule in a Docker-only Traefik instance.
// No Docker socket, external DNS, port publishing or provider credentials.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
const { services } = JSON.parse(readFileSync(0, 'utf8'));
assert.ok(!services.web);
const { labels, environment } = services.server;
const host = 'teamflow.example.test';
assert.equal(environment.WEB_URL, 'https://' + host);
assert.equal(environment.CORS_ORIGIN, environment.WEB_URL);
assert.equal(environment.PUBLIC_API_URL, 'https://api.' + host);
assert.equal(
  labels['traefik.http.services.teamflow-api.loadbalancer.server.port'],
  '4000',
);
for (const service of Object.values(services))
  assert.ok(!service.ports?.length);
const rule = labels['traefik.http.routers.teamflow-api.rule'];
assert.ok(rule.includes('api.' + host));

execFileSync(
  'openssl',
  [
    'req',
    '-x509',
    '-newkey',
    'rsa:2048',
    '-nodes',
    '-days',
    '1',
    '-subj',
    '/CN=' + host,
    '-addext',
    'subjectAltName=DNS:' + host + ',DNS:api.' + host,
    '-keyout',
    '/tls/key.pem',
    '-out',
    '/tls/cert.pem',
  ],
  { stdio: 'ignore' },
);
const route = (service, rule) => ({
  entryPoints: ['websecure'],
  service,
  rule,
  tls: {},
});
const target = (url) => ({ loadBalancer: { servers: [{ url }] } });
writeFileSync(
  '/tls/routes.yml',
  JSON.stringify({
    tls: {
      certificates: [{ certFile: '/tls/cert.pem', keyFile: '/tls/key.pem' }],
    },
    http: {
      routers: {
        web: route('web', 'Host(`' + host + '`)'),
        api: route('api', rule),
      },
      services: {
        web: target('http://web:3000'),
        api: target('http://server:4000'),
      },
    },
  }),
);
