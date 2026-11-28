import { registrationLegalLinks, isProductionLegalSite, isSignupTrialQaSite, SIGNUP_PRODUCTION_VERSION } from './registration-legal.ts';
import { CURRENT_SIGNUP_PRODUCTION_VERSION, CURRENT_SIGNUP_QA_VERSION } from './contact-legal-versions.ts';

type LegalEnvironment = Parameters<typeof registrationLegalLinks>[0];

// Archived selectors/validators stay available to historical routes and tests.
// Active production must use the contact revision and explicit matching services.
export function currentRegistrationLegalLinks(environment: LegalEnvironment) {
  if (environment.PUBLIC_REGISTRATION_LEGAL_VERSION === SIGNUP_PRODUCTION_VERSION) {
    throw new Error('La selección productiva anterior está archivada. Usa 2026-11-28-contacto-reg-prod.');
  }
  return registrationLegalLinks(environment);
}

export function assertCurrentProductionLegalConfiguration(environment: LegalEnvironment): void {
  currentRegistrationLegalLinks(environment);
  if (environment.PUBLIC_REGISTRATION_LEGAL_VERSION !== CURRENT_SIGNUP_PRODUCTION_VERSION) return;
  if (environment.PUBLIC_SAAS_API_URL !== 'https://api.cripton.com.co'
    || environment.PUBLIC_POS_URL !== 'https://pos.cripton.com.co') {
    throw new Error('La selección legal productiva requiere API y POS productivos explícitos y concordantes.');
  }
}

export function readCurrentRegistrationDocuments(value: unknown, siteOrigin: string, version: string) {
  const production = version === CURRENT_SIGNUP_PRODUCTION_VERSION;
  if (!(production ? isProductionLegalSite(siteOrigin) : version === CURRENT_SIGNUP_QA_VERSION && isSignupTrialQaSite(siteOrigin))
    || !Array.isArray(value) || value.length !== 2) throw new Error('Catálogo legal de contacto incompatible.');
  return (['terms', 'privacy'] as const).map(type => {
    const matches = value.filter(item => item && typeof item === 'object' && item.type === type);
    const item = matches[0];
    if (matches.length !== 1 || item.version !== version || typeof item.contentUrl !== 'string') {
      throw new Error('Catálogo legal de contacto incompatible.');
    }
    const url = new URL(item.contentUrl, siteOrigin);
    if (!(production ? isProductionLegalSite(url.origin) : url.origin === 'https://staging.cripton.com.co')
      || url.username || url.password || url.search || url.hash
      || url.pathname !== `/legal/versiones/${version}/${type === 'terms' ? 'terminos' : 'privacidad'}/`) {
      throw new Error('Enlace legal de contacto incompatible.');
    }
    return { type, version, contentUrl: url.href };
  });
}
