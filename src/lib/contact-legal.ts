import qaContract from '../../contracts/legal/staging-contact-2026-11-28.json' with { type: 'json' };
import qaSignup from '../../contracts/legal/signup-contact-qa-2026-11-28.json' with { type: 'json' };
import productionContract from '../../contracts/legal/production-contact-2026-11-28.json' with { type: 'json' };
import productionSignup from '../../contracts/legal/signup-production-contact-2026-11-28.json' with { type: 'json' };
import { readContractPackage } from './customer-contract';
import { signupLegalDigest } from './signup-trial-legal';
import { CURRENT_CONTRACT_QA_VERSION, CURRENT_SIGNUP_QA_VERSION,
  CURRENT_CONTRACT_PRODUCTION_VERSION, CURRENT_SIGNUP_PRODUCTION_VERSION } from './contact-legal-versions';

function contractSource<T extends typeof qaContract | typeof productionContract>(packet: T, version: string, scope: string) {
  readContractPackage(packet);
  if (packet.version !== version || packet.scope !== scope
    || packet.documents.map(document => document.slug).join(',') !== 'terminos,privacidad,tratamiento-por-cuenta-del-cliente') {
    throw new Error('Fuente contractual de contacto incompatible.');
  }
  const documents = packet.documents.map(document => Object.freeze({ ...document, sha256: signupLegalDigest(document) }));
  const terms = documents[0];
  const slaSections = terms.sections.filter(section => section.id === 'soporte-y-continuidad' || section.id.startsWith('ans-'));
  if (slaSections.map(section => section.id).join(',') !==
    'soporte-y-continuidad,ans-alcance,ans-plazos,ans-prioridades,ans-resolucion,ans-mantenimiento,ans-derechos') {
    throw new Error('Secciones del ANS de contacto incompletas.');
  }
  return { packet, documents, terms, slaSections, sha256: signupLegalDigest(packet) };
}

function signupSource<T extends typeof qaSignup | typeof productionSignup>(packet: T, version: string, scope: string) {
  if (packet.version !== version || packet.scope !== scope || packet.documents.length !== 2
    || packet.documents[0]?.type !== 'terms' || packet.documents[0]?.slug !== 'terminos'
    || packet.documents[1]?.type !== 'privacy' || packet.documents[1]?.slug !== 'privacidad') {
    throw new Error('Fuente de registro de contacto incompatible.');
  }
  for (const document of packet.documents) {
    const ids = document.sections.map(section => section.id);
    if (!document.title.trim() || !ids.length || new Set(ids).size !== ids.length || document.sections.some(section =>
      !/^[a-z][a-z0-9-]*$/.test(section.id) || !section.heading.trim() || !section.paragraphs.length
      || section.paragraphs.some(paragraph => !paragraph.trim()))) throw new Error('Documento de registro incompleto.');
  }
  return { packet, sha256: signupLegalDigest(packet),
    documents: packet.documents.map(document => Object.freeze({ ...document, sha256: signupLegalDigest(document) })) };
}

export const contactQaContract = contractSource(qaContract, CURRENT_CONTRACT_QA_VERSION, 'staging_qa');
export const contactQaSignup = signupSource(qaSignup, CURRENT_SIGNUP_QA_VERSION, 'staging_trial_qa');
export const contactProductionContract = contractSource(productionContract, CURRENT_CONTRACT_PRODUCTION_VERSION, 'production');
export const contactProductionSignup = signupSource(productionSignup, CURRENT_SIGNUP_PRODUCTION_VERSION, 'production_signup');

// Canonical identities of the exact four supplied SaaS packets (not file hashes).
export const contactLegalPins = Object.freeze({
  qaContract: '51d9973d210e1363b6aaa4ca921458e337d629b872356275ec64728d339d6c5c',
  qaSignup: '5a90706d260ab36df8e4cb84de4e52d95712665e43edbd25c812e33c36f95050',
  productionContract: '18427eb8eaf5ada56907065796d266d56a7268f3fb87c9ee04221214f8a1e9c4',
  productionSignup: 'af3346734a0e6e2b7ac9d012c64625be0defb0d123cc5254d74150e726092ee4',
});
for (const [source, expected] of [[contactQaContract, contactLegalPins.qaContract], [contactQaSignup, contactLegalPins.qaSignup],
  [contactProductionContract, contactLegalPins.productionContract], [contactProductionSignup, contactLegalPins.productionSignup]] as const) {
  if (source.sha256 !== expected) throw new Error('Huella canónica de contacto incompatible.');
}
