import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';
import { currentRegistrationLegalLinks, assertCurrentProductionLegalConfiguration, readCurrentRegistrationDocuments } from '../src/lib/current-legal.ts';
import { SIGNUP_PRODUCTION_VERSION, readProductionRegistrationDocuments } from '../src/lib/registration-legal.ts';
import { CURRENT_SIGNUP_QA_VERSION, CURRENT_SIGNUP_PRODUCTION_VERSION } from '../src/lib/contact-legal-versions.ts';

const root = new URL('../', import.meta.url);
const read = relative => readFile(new URL(relative, root));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const canonical = value => value === null || typeof value !== 'object' ? JSON.stringify(value)
  : Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
  : `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
const sources = [
  ['staging-contact', 'staging-minimum', '16144baa9505492abd52ebd8c22fe51be16a4b183fe398db710d51b7ae857208', '51d9973d210e1363b6aaa4ca921458e337d629b872356275ec64728d339d6c5c'],
  ['signup-contact-qa', 'signup-minimum-qa', '06182a026c819e43911f23f7b6e49682e94f62e2769fb175515ba49f697e111f', '5a90706d260ab36df8e4cb84de4e52d95712665e43edbd25c812e33c36f95050'],
  ['production-contact', 'production-minimum', '3483e3aa46faf8a7031dc8aea6d09ca47ec044b957fb8f93851c809a3434b05a', '18427eb8eaf5ada56907065796d266d56a7268f3fb87c9ee04221214f8a1e9c4'],
  ['signup-production-contact', 'signup-production-minimum', 'c53d116c41a124bcc9712c7d6edc75efad76e4e0d9b4de00f18bed3a23e7e736', 'af3346734a0e6e2b7ac9d012c64625be0defb0d123cc5254d74150e726092ee4'],
];
const text = markup => markup.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '')
  .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&#x27;', "'").replace(/\s+/g, ' ').trim();
const lines = sections => sections.flatMap(section => [section.heading, ...(section.paragraphs ?? []), ...(section.items ?? []),
  ...(section.subsections ?? []).flatMap(part => [part.heading, ...(part.paragraphs ?? []), ...(part.items ?? [])])]).map(text);
const rendered = route => readFile(new URL(`${process.env.WEB_AUDIT_DIR ?? 'dist'}/${route.replace(/^\//, '')}/index.html`, root), 'utf8');

for (const [name, oldName, fileHash, digest] of sources) test(`${name}: exact supplied bytes, canonical digest and contact-only revision`, async () => {
  const bytes = await read(`contracts/legal/${name}-2026-11-28.json`);
  const packet = JSON.parse(bytes), old = (await read(`contracts/legal/${oldName}-2026-11-28.json`)).toString('utf8');
  assert.equal(hash(bytes), fileHash); assert.equal(hash(canonical(packet)), digest);
  const revised = old.replaceAll('2026-11-28-minimo-qa', '2026-11-28-contacto-qa')
    .replaceAll('2026-11-28-prueba-minima-qa', CURRENT_SIGNUP_QA_VERSION)
    .replaceAll('2026-11-28-minimo-prod', '2026-11-28-contacto-prod')
    .replaceAll('2026-11-28-registro-prod', CURRENT_SIGNUP_PRODUCTION_VERSION)
    .replaceAll('+57 321 959 7077', '+57 312 443 3217').replaceAll('573219597077', '573124433217');
  assert.deepEqual(packet, JSON.parse(revised));
  assert.doesNotMatch(bytes.toString('utf8'), /321\s*959\s*7077/);
  assert.match(bytes.toString('utf8'), /312\s*443\s*3217/);
  assert.equal(packet.documents.length, name.startsWith('signup-') ? 2 : 3);
  assert.ok(packet.version.length <= 30);
});

test('active production rejects the archived selector while its archived validator preserves its identity', () => {
  const env = { PUBLIC_SITE_URL: 'https://cripton.com.co', PUBLIC_REGISTRATION_LEGAL_VERSION: CURRENT_SIGNUP_PRODUCTION_VERSION,
    PUBLIC_SAAS_API_URL: 'https://api.cripton.com.co', PUBLIC_POS_URL: 'https://pos.cripton.com.co' };
  assert.doesNotThrow(() => assertCurrentProductionLegalConfiguration(env));
  assert.throws(() => currentRegistrationLegalLinks({ ...env, PUBLIC_REGISTRATION_LEGAL_VERSION: SIGNUP_PRODUCTION_VERSION }), /archivada/);
  for (const override of [{ PUBLIC_SAAS_API_URL: undefined }, { PUBLIC_POS_URL: 'https://pos-staging.cripton.com.co' },
    { PUBLIC_SITE_URL: 'https://staging.cripton.com.co' }, { PUBLIC_SITE_URL: 'https://cripton.com.co/path' }]) {
    assert.throws(() => assertCurrentProductionLegalConfiguration({ ...env, ...override }));
  }
  const catalog = version => ['terms', 'privacy'].map(type => ({ type, version,
    contentUrl: `/legal/versiones/${version}/${type === 'terms' ? 'terminos' : 'privacidad'}/` }));
  assert.equal(readProductionRegistrationDocuments(catalog(SIGNUP_PRODUCTION_VERSION), env.PUBLIC_SITE_URL)[0].version, SIGNUP_PRODUCTION_VERSION);
  assert.throws(() => readCurrentRegistrationDocuments(catalog(SIGNUP_PRODUCTION_VERSION), env.PUBLIC_SITE_URL, CURRENT_SIGNUP_PRODUCTION_VERSION));
  for (const [site, version] of [[env.PUBLIC_SITE_URL, CURRENT_SIGNUP_PRODUCTION_VERSION], ['https://www.cripton.com.co', CURRENT_SIGNUP_PRODUCTION_VERSION],
    ['https://staging.cripton.com.co', CURRENT_SIGNUP_QA_VERSION]]) {
    const links = currentRegistrationLegalLinks({ PUBLIC_SITE_URL: site, PUBLIC_REGISTRATION_LEGAL_VERSION: version });
    assert.equal(readCurrentRegistrationDocuments(catalog(version), site, version)[1].version, version);
    assert.equal(links.privacyHref, `/legal/versiones/${version}/privacidad/`);
    const invalid = catalog(version); invalid[1].contentUrl += '?old=1';
    assert.throws(() => readCurrentRegistrationDocuments(invalid, site, version));
    assert.throws(() => readCurrentRegistrationDocuments(catalog(version), site, 'unknown'));
  }
});

test('commercial fallback and formatted override share the official phone; stale override fails closed', async () => {
  const source = (await read('src/content/contact.ts')).toString('utf8');
  const evaluate = value => {
    const code = ts.transpileModule(source.replaceAll('import.meta.env.PUBLIC_WHATSAPP_NUMBER', JSON.stringify(value) ?? 'undefined'),
      { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    const exports = {}; vm.runInNewContext(code, { exports }); return exports;
  };
  for (const value of [undefined, '', '573124433217', '+57 3124433217']) {
    const contact = evaluate(value);
    assert.equal(contact.officialPhone, '+573124433217'); assert.equal(contact.officialPhoneDisplay, '+57 3124433217');
    assert.equal(contact.whatsappNumber, '573124433217');
  }
  for (const value of ['573219597077', '+57 321 959 7077', '123']) assert.throws(() => evaluate(value), /contacto oficial/);
});

test('built active links, tel, WhatsApp, cookies and account share the current profile', async () => {
  const legal = currentRegistrationLegalLinks(process.env);
  if (![CURRENT_SIGNUP_QA_VERSION, CURRENT_SIGNUP_PRODUCTION_VERSION].includes(legal.version)) return;
  const production = legal.version === CURRENT_SIGNUP_PRODUCTION_VERSION;
  for (const route of ['legal', 'legal/cookies', 'registro', 'cuenta']) {
    const html = await rendered(route);
    for (const href of [legal.termsHref, legal.privacyHref, legal.slaHref, 'tel:+573124433217', 'https://wa.me/573124433217']) assert.ok(html.includes(`href="${href}"`), `${route}: ${href}`);
    assert.match(text(html), /\+57 3124433217/); assert.doesNotMatch(html, /321\s*959\s*7077/);
  }
  const cookie = await rendered('legal/cookies'); assert.match(text(cookie), /Versión de este aviso de cookies: 2026-11-23/);
  const expected = sources[production ? 2 : 0];
  const packet = JSON.parse(await read(`contracts/legal/${expected[0]}-2026-11-28.json`));
  const account = await rendered('cuenta');
  assert.ok(account.includes(`data-production-contract-version="${packet.version}"`));
  assert.ok(account.includes(`data-production-contract-sha256="${expected[3]}"`));
});

test('built current documents and SLA exactly render canonical sections; old routes retain old text', async () => {
  const legal = currentRegistrationLegalLinks(process.env);
  if (![CURRENT_SIGNUP_QA_VERSION, CURRENT_SIGNUP_PRODUCTION_VERSION].includes(legal.version)) return;
  const production = legal.version === CURRENT_SIGNUP_PRODUCTION_VERSION;
  for (const [name, oldName, , digest] of sources.slice(production ? 2 : 0, production ? 4 : 2)) {
    const packet = JSON.parse(await read(`contracts/legal/${name}-2026-11-28.json`));
    for (const doc of packet.documents) {
      const html = await rendered(`legal/versiones/${packet.version}/${doc.slug}`);
      const article = html.match(/<article\b[^>]*data-(?:registration|contract)-legal-copy[^>]*>([\s\S]*?)<\/article>/)?.[1];
      assert.ok(article); assert.deepEqual([...article.matchAll(/<(h2|h3|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(match => text(match[2])), lines(doc.sections));
      assert.ok(html.includes(hash(canonical(doc)))); assert.ok(html.includes(digest));
      assert.doesNotMatch(html, /321\s*959\s*7077|<form\b|type="checkbox"/);
      assert.match(html, /name="robots" content="noindex, follow"/);
      for (const [, href] of html.matchAll(/href="(\/legal\/[^"?#]+)"/g)) await access(new URL(`${process.env.WEB_AUDIT_DIR ?? 'dist'}${href}index.html`, root));
    }
    const old = JSON.parse(await read(`contracts/legal/${oldName}-2026-11-28.json`));
    const html = await rendered(`legal/versiones/${old.version}/terminos`);
    assert.match(html, /\+57 321 959 7077/); assert.ok(html.includes(hash(canonical(old.documents[0]))));
    if (packet.documents.length === 3) {
      const sla = await rendered(`legal/versiones/${packet.version}/sla`);
      const article = sla.match(/<article\b[^>]*data-sla-legal-copy[^>]*>([\s\S]*?)<\/article>/)?.[1];
      assert.ok(article); assert.deepEqual([...article.matchAll(/<(h2|h3|p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(match => text(match[2])),
        lines(packet.documents[0].sections.filter(section => section.id === 'soporte-y-continuidad' || section.id.startsWith('ans-'))));
      assert.ok(sla.includes(hash(canonical(packet.documents[0])))); assert.ok(sla.includes(digest));
    }
  }
});
