// Register the contract regressions through the existing test:web entrypoint.
import './customer-contract.test.mjs';
import './customer-support.test.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { readAccountPlans, loadAccountPlans, selectAccountPlan, accountPlanLabel } from '../src/lib/account-plans.ts';
import { readPendingPlanChange, readUpgradeCheckout, paidPlanChangeWindow, paidPlanDate } from '../src/lib/subscription-upgrade.ts';
import { readSubscriptionTrial, readTrialCheckout } from '../src/lib/subscription-trial.ts';
import { readTrialPurchase, trialPurchaseOfferMatches } from '../src/lib/trial-purchase.ts';
import { trialPurchaseFixture } from './trial-purchase-fixture.mjs';

const codes = ['basic', 'professional', 'enterprise', 'basic-fe', 'professional-fe', 'enterprise-fe'];
const published = () => ({ country: 'CO', currency: 'COP', plans: codes.map((code, index) => ({
  code, name: `Publicado ${code}`, monthly: { amountMinor: 123451 + index, currency: 'COP' },
  annual: { amountMinor: 987651 + index, currency: 'COP' }, implementation: { amountMinor: 0, currency: 'COP' },
  electronicInvoicing: code.endsWith('-fe'), highlighted: false,
})) });
const context = { country: 'CO', currency: 'COP', billingInterval: 'monthly' };
const reply = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const flush = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => Promise.withResolvers();
const plain = value => JSON.parse(JSON.stringify(value));

test('actual public schema exposes six plans, FE flags, names and only the current published period price', () => {
  for (const billingInterval of ['monthly', 'annual']) {
    const raw = published(), catalog = readAccountPlans(raw, { ...context, billingInterval });
    assert.deepEqual(catalog.plans.map(plan => plan.code), codes);
    assert.equal(catalog.plans.filter(plan => plan.electronicInvoicing).length, 3);
    for (let index = 0; index < codes.length; index++) {
      assert.equal(catalog.plans[index].amountMinor, raw.plans[index][billingInterval].amountMinor);
      assert.equal(catalog.plans[index].name, raw.plans[index].name);
      assert.ok(accountPlanLabel(catalog.plans[index]).includes(billingInterval === 'annual' ? '/ año' : '/ mes'));
    }
    assert.equal(selectAccountPlan(catalog, 'professional-fe'), 'professional-fe');
    assert.equal(selectAccountPlan(catalog, 'professional-fe', 'not-published'), 'professional-fe');
  }
});

for (const mutate of [
  raw => { raw.country = 'US'; }, raw => { raw.currency = 'USD'; }, raw => { raw.plans = []; },
  raw => { raw.plans[0].monthly.amountMinor = -1; }, raw => { raw.plans[0].annual.amountMinor = 2.5; },
  raw => { raw.plans[0].annual.currency = 'USD'; }, raw => { delete raw.plans[0].monthly; },
  raw => { raw.plans[3].electronicInvoicing = false; }, raw => { raw.plans[1].code = raw.plans[0].code; },
  raw => { raw.plans[0].code = 'unpublished'; }, raw => { raw.plans[0].name = ''; },
]) test(`malformed catalogue fails closed (${mutate.toString()})`, () => {
  const raw = published(); mutate(raw);
  assert.throws(() => readAccountPlans(raw, context), /catálogo publicado/);
});

test('unsupported currency/period and missing current plan never fall back to basic/monthly', async () => {
  for (const market of [{ ...context, currency: 'USD' }, { ...context, country: 'US' }, { ...context, billingInterval: 'weekly' }]) {
    let calls = 0;
    await assert.rejects(loadAccountPlans('https://api.example.invalid', market, async () => { calls++; return reply(published()); }));
    assert.equal(calls, 0);
  }
  const raw = published(); raw.plans = raw.plans.filter(plan => plan.code !== 'professional-fe');
  assert.throws(() => selectAccountPlan(readAccountPlans(raw, context), 'professional-fe'), /plan actual/);
});

test('catalogue fetch uses only the existing public endpoint and does not send account authorization', async () => {
  const calls = [];
  await loadAccountPlans('https://api.example.invalid/', context, async (...args) => { calls.push(args); return reply(published()); });
  assert.equal(calls[0][0], 'https://api.example.invalid/v1/public/plans?country=CO&currency=COP');
  assert.deepEqual(calls[0][1], { headers: { accept: 'application/json' } });
});

const compile = source => ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
const page = await readFile(new URL('../src/pages/cuenta.astro', import.meta.url), 'utf8');
const accountCode = compile(page.match(/<script>([\s\S]*?)<\/script>/)[1]);
const plansCode = compile(await readFile(new URL('../src/lib/account-plans.ts', import.meta.url), 'utf8'));
const recoveryCode = compile(await readFile(new URL('../src/lib/subscription-recovery.ts', import.meta.url), 'utf8'));
const returnCode = compile(await readFile(new URL('../src/lib/checkout-return.ts', import.meta.url), 'utf8'));
const upgradeCode = compile(await readFile(new URL('../src/lib/subscription-upgrade.ts', import.meta.url), 'utf8'));
const trialCode = compile(await readFile(new URL('../src/lib/subscription-trial.ts', import.meta.url), 'utf8'));
const trialPurchaseCode = compile(await readFile(new URL('../src/lib/trial-purchase.ts', import.meta.url), 'utf8'));
const portalCode = compile(await readFile(new URL('../src/lib/portal-return.ts', import.meta.url), 'utf8'));

function browser(options = {}) {
  const elements = new Map(), calls = [], navigations = [], windowEvents = new Map(), contractReviews = [], contractEvents = [];
  let clock = options.now ?? Date.now();
  const get = selector => {
    if (!elements.has(selector)) elements.set(selector, element());
    return elements.get(selector);
  };
  function element() {
    const attrs = new Map(), listeners = new Map();
    return { value: '', textContent: '', children: [], hidden: false, disabled: false, dataset: {}, checked: false,
      querySelector: get, focus() {}, reset() {}, open:false,
      showModal() { this.hidden = false; this.open = true; }, close() { this.hidden = true; this.open = false; },
      addEventListener(name, callback) { listeners.set(name, callback); },
      async dispatch(name) { return listeners.get(name)?.({ preventDefault() {} }); },
      setAttribute: (key, value) => attrs.set(key, value), getAttribute: key => attrs.get(key) ?? null,
      removeAttribute(key) { attrs.delete(key); if (key === 'href') delete this.href; },
      replaceChildren(...children) { this.children = children; }, appendChild(child) { this.children.push(child); },
    };
  }
  const root = get('#account'); root.dataset = { apiUrl: 'https://api.example.invalid', posUrl: 'https://pos.example.invalid' };
  let loginCount = 0, key = 0;
  const model = { subscriptionId: '11111111-1111-4111-8111-111111111111', status: 'active', plan: { code: options.planCode || 'professional-fe', name: 'Suscripción confirmada FE' },
    price: { amountMinor: 123451, currency: 'COP', billingInterval: options.period || 'monthly' },
    currentPeriodStart: '2020-01-01T00:00:00Z', currentPeriodEnd: '2099-01-01T00:00:00Z', cancelAtPeriodEnd: false,
    ...(options.pendingChange !== undefined ? { pendingChange: options.pendingChange } : {}), ...options.subscription };
  let tenant;
  const sandbox = { URL, URLSearchParams, Intl, Error,
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } static now() { return clock; } }, console,
    document: { querySelector: get, createElement: element },
    window: { addEventListener: (event, listener) => windowEvents.set(event, listener), location: { href: 'https://web.example.invalid/cuenta', origin: 'https://web.example.invalid', search: '?targetPlanCode=basic', assign: url => navigations.push(url) } },
    sessionStorage: { setItem() { assert.fail('Upgrade must not persist hidden checkout data'); }, getItem() { return null; } },
    crypto: { randomUUID: () => `synthetic-${++key}` },
    Option: class { constructor(text, value) { this.text = text; this.value = value; } },
    FormData: class { get(name) { return name === 'email' ? 'qa@example.invalid' : name === 'password' ? 'synthetic' : null; } },
    async fetch(url, init = {}) {
      const call = { url, method: init.method || 'GET', ...plain(init) }; calls.push(call);
      const route = new URL(url).pathname;
      if (route === '/v1/auth/login') { loginCount++; tenant = { tenantId: `tenant-${loginCount}`, tenantKey: `qa-${loginCount}`, name: `Empresa ${loginCount}`, role: options.role || 'owner', status: 'active' };
        return reply({ accessToken: `synthetic-${loginCount}`, principal: { displayName: 'QA' }, tenant }); }
      if (route === '/v1/me/subscription') return options.readSubscription ? options.readSubscription(call, model, loginCount) : reply(structuredClone(model));
      if (route === '/v1/me/subscription/trial-purchase') return options.trialPurchase ? options.trialPurchase(call, model, loginCount) : reply(trialPurchaseFixture(model,
        model.trial?.payment ? {currentOrder:{orderId:trialReceipt().orderId,reference:model.trial.payment.reference,
          status:model.trial.payment.status==='expired'?'expired':'pending_payment',expiresAt:model.trial.payment.expiresAt}} : {}));
      if (route === '/v1/me/subscription/trial-purchase/cancel-payment') return options.cancelTrialPayment ? options.cancelTrialPayment(call, model, loginCount) : assert.fail('Unexpected cancellation');
      if (route === '/v1/me/subscription/recovery') return options.recovery ? options.recovery(call,model) : assert.fail('Unexpected recovery offer');
      if (route === '/v1/me/tenants') return reply({ activeTenantId: tenant.tenantId, tenants: [tenant] });
      if (route === '/v1/public/plans') return options.catalog ? options.catalog(call, loginCount) : reply(published());
      if (route === '/v1/me/billing/payment-sources') return reply({ paymentSource: null });
      if (route === '/v1/public/payment-source-config') return reply({ error: { message: 'Proveedor simulado no configurado' } }, 503);
      if (route === '/v1/auth/pos-sso') return options.sso ? options.sso(call) : reply({ redirectUrl: 'https://pos.example.invalid/auth/sso?ticket=synthetic' });
      if (route === '/v1/me/subscription/cancel') { model.cancelAtPeriodEnd = true; return reply(structuredClone(model)); }
      if (route === '/v1/me/subscription/reactivate') { model.cancelAtPeriodEnd = false; return reply(structuredClone(model)); }
      if (route === '/v1/me/subscription/change') return options.change ? options.change(call) : reply({ subscriptionChangeId: '33333333-3333-4333-8333-333333333333', changeType: 'downgrade', status: 'scheduled',
        toPlan: { code: 'enterprise-fe', name: 'Plan publicado' }, quote: { amountMinor: 0, currency: 'COP', expiresAt: null }, effectiveAt: model.currentPeriodEnd, nextAction: 'wait_for_period_end' });
      if (route === '/v1/me/billing/checkout-sessions') return options.checkout ? options.checkout(call) : assert.fail('Unexpected checkout');
      if (route === '/v1/me/subscription/trial-checkout') return options.trialCheckout ? options.trialCheckout(call) : assert.fail('Unexpected trial checkout');
      assert.fail(`unexpected request ${route}`);
    },
  };
  sandbox.location = sandbox.window.location;
  const context = vm.createContext(sandbox);
  const run = (code, require = name => assert.fail(`Unexpected import ${name}`)) => {
    const exports = {}; vm.runInContext(`(function(exports,require){${code}\n})`, context)(exports, require); return exports;
  };
  const checkoutReturn = run(returnCode);
  const recovery = run(recoveryCode, name => name === './checkout-return' ? checkoutReturn : assert.fail(name));
  run(accountCode, name => {
    if (name === '../lib/customer-support') return { bindCustomerSupport: () => ({ reset() {}, refresh() {} }) };
    if (name === '../lib/customer-billing') return { bindCustomerBilling: () => ({ reset() {}, refresh() {} }) };
    if (name === '../lib/customer-contract') return { bindCustomerContract: (_root,binding) => ({ reset() {contractEvents.push('reset');}, refresh() {contractEvents.push('refresh');}, isEngaged:()=>options.contractEngaged ?? false, beforeCheckout: async () => options.beforeTrialCheckout ? options.beforeTrialCheckout(binding.getPurchaseChoice?.()) : true, canContinue: () => true, beforeOperation: async () => true, canOperate: () => true,
      beforePlanChange: async review => { contractReviews.push(plain(review)); return true; } }) };
    if (name === '../lib/account-plans') return run(plansCode);
    if (name === '../lib/subscription-upgrade') return run(upgradeCode);
    if (name === '../lib/subscription-trial') return run(trialCode);
    if (name === '../lib/trial-purchase') return run(trialPurchaseCode);
    if (name === '../lib/portal-return') return run(portalCode);
    if (name === '../lib/subscription-recovery') return recovery;
    if (name === '../scripts/client-idempotency') return { createIdempotencyKey: () => `key-${++key}` };
    if (name === '../lib/wompi-client') return { prepareWompiSession() { assert.fail('No provider calls allowed'); } };
    assert.fail(name);
  });
  return { get, calls, navigations, model, contractReviews, contractEvents, setNow(value) { clock = value; },
    async restoreFromCheckout() { windowEvents.get('pageshow')?.({ persisted: true }); await flush(); },
    async login() { await get('#login-form').dispatch('submit'); await flush(); },
    async click(action) { await get(`[data-action='${action}']`).dispatch('click'); await flush(); },
    async confirm() { await get('#confirm-plan-change').dispatch('click'); await flush(); },
  };
}
const changes = h => h.calls.filter(call => new URL(call.url).pathname === '/v1/me/subscription/change');

test('paid change eligibility opens exactly at period start and closes at period end without changing renewal policy', () => {
  const start = '2030-01-02T01:00:00Z', end = '2030-02-02T01:00:00Z', at = Date.parse(start);
  assert.equal(paidPlanChangeWindow(start, end, at - 1), 'not_started');
  assert.equal(paidPlanChangeWindow(start, end, at), 'current');
  assert.equal(paidPlanChangeWindow(start, end, at + 1), 'current');
  assert.equal(paidPlanChangeWindow(start, end, Date.parse(end)), 'expired');
  for (const [first, last] of [[null, end], ['invalid', end], [end, start], [start, start]])
    assert.equal(paidPlanChangeWindow(first, last, at), 'invalid');
  assert.match(paidPlanDate(start), /1 de enero de 2030.*20:00:00.*hora Colombia/);
});

for (const delta of [-1, 0, 1]) test(`paid period start boundary ${delta} blocks both review and programmatic confirm until eligible`, async () => {
  const start = '2030-01-02T01:00:00Z';
  const quote = { ...pendingFixture(), status: 'quoted', nextAction: 'review_contract' };
  const h = browser({ now: Date.parse(start) + delta, subscription: { currentPeriodStart: start, currentPeriodEnd: '2030-02-02T01:00:00Z' },
    change: () => reply({ ...quote, toPlan: { code: 'enterprise-fe', name: 'Empresarial FE' } }) });
  await h.login(); h.get('#target-plan').value = 'enterprise-fe'; await h.get('#target-plan').dispatch('change');
  assert.equal(h.get("[data-action='change-plan']").disabled, delta < 0);
  await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, delta < 0 ? 0 : 1); assert.equal(checkoutCalls(h).length, 0);
  assert.equal(h.get("[data-action='cancel']").disabled, false);
  assert.equal(h.get("[data-action='open-pos']").getAttribute('aria-disabled'), null);
  if (delta < 0) assert.match(h.get("[data-field='plan-change-availability']").textContent, /1 de enero de 2030.*hora Colombia/);
});

test('same plan never offers an unnecessary review even through programmatic clicks', async () => {
  const h = browser(); await h.login();
  assert.equal(h.get('#target-plan').value, h.model.plan.code);
  assert.equal(h.get("[data-action='change-plan']").disabled, true);
  await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 0); assert.equal(h.contractReviews.length, 0);
});

test('refresh after paid start opens only plan changes; a new session cannot reuse the old pre-start review', async () => {
  const start = '2030-01-02T01:00:00Z', h = browser({ now: Date.parse(start) - 1,
    subscription: { currentPeriodStart: start, currentPeriodEnd: '2030-02-02T01:00:00Z' } });
  await h.login(); assert.equal(h.get('#target-plan').disabled, true);
  const access = browser({ now: Date.parse(start) - 1,
    subscription: { currentPeriodStart: start, currentPeriodEnd: '2030-02-02T01:00:00Z' } });
  await access.login(); await access.click('open-pos'); assert.equal(access.navigations.length, 1);
  h.setNow(Date.parse(start)); await h.click('refresh-recovery');
  assert.equal(h.get('#target-plan').disabled, false);
  assert.equal(h.get("[data-field='plan-change-availability']").hidden, true);
  h.get('#target-plan').value = 'enterprise-fe'; await h.get('#target-plan').dispatch('change'); await h.click('change-plan');
  await h.click('logout'); await h.login(); await h.confirm(); assert.equal(changes(h).length, 0);
});

test('expired quoted downgrades can explicitly request a new contract quote; requires_review is read-only', async () => {
  const expired = { ...pendingFixture(), changeType: 'downgrade', status: 'quoted', nextAction: 'requote',
    quote: { amountMinor: 0, currency: 'COP', expiresAt: '2020-01-01T00:00:00Z' } };
  const fresh = { ...expired, subscriptionChangeId: '66666666-6666-4666-8666-666666666666', nextAction: 'review_contract',
    quote: { ...expired.quote, expiresAt: '2099-01-01T00:00:00Z' } };
  const h = browser({ pendingChange: expired, change: () => reply(fresh) });
  await h.login(); await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 1); assert.equal(checkoutCalls(h).length, 0); assert.equal(h.contractReviews.length, 1);
  const blocked = browser({ pendingChange: { ...expired, status: 'requires_review', nextAction: 'review' } });
  await blocked.login(); await blocked.click('change-plan'); await blocked.confirm(); assert.equal(changes(blocked).length, 0);
});

for (const available of [true,false]) test(`manual renewal without a saved source uses the server offer: ${available?'available':'not due'}`,async()=>{
  const h=browser({subscription:{autoRenew:false},recovery:(_call,model)=>reply({type:'recovery',
    subscriptionId:model.subscriptionId,status:available?'available':'blocked',blockReason:available?null:'not_due',
    periodStart:'2099-01-01T00:00:00.000Z',periodEnd:'2099-02-01T00:00:00.000Z',amountMinor:123451,
    currency:'COP',needsFurtherRecovery:false,orderId:null,checkoutSessionId:null,expiresAt:null})});
  await h.login();
  assert.equal(h.calls.filter(c=>new URL(c.url).pathname==='/v1/me/subscription/recovery').length,1);
  assert.equal(h.get("[data-section='recovery']").hidden,!available);
  if(available){
    assert.equal(h.get("[data-field='recovery-heading']").textContent,'Renovar tu plan');
    assert.equal(h.get("[data-action='prepare-recovery']").textContent,'Preparar renovación');
    assert.equal(h.get("[data-action='prepare-recovery']").disabled,false);
    assert.match(h.get("[data-field='recovery-intro']").textContent,/no activas cobros automáticos/);
  }
  assert.ok(h.calls.every(c=>!new URL(c.url).pathname.endsWith('/checkout-sessions')));
});

test('real account groups six published options, keeps current FE, and confirms only the reviewed published code', async () => {
  const h = browser(); await h.login();
  const select = h.get('#target-plan');
  assert.equal(select.value, 'professional-fe');
  assert.deepEqual(select.children.map(group => group.label), ['Sin facturación electrónica', 'Con facturación electrónica']);
  assert.equal(select.children.flatMap(group => group.children).length, 6);
  assert.equal(h.get("[data-field='plan']").textContent, 'Publicado professional-fe');
  select.value = 'enterprise-fe'; await select.dispatch('change');
  await h.click('change-plan');
  assert.equal(h.get("[data-field='target-plan-name']").textContent, 'Publicado enterprise-fe');
  await h.confirm();
  assert.deepEqual(JSON.parse(changes(h)[0].body), { targetPlanCode: 'enterprise-fe' });
  assert.ok(changes(h)[0].headers.authorization);
});

test('annual account displays only annual catalogue amounts and keeps FE after refresh', async () => {
  const h = browser({ period: 'annual' }); await h.login();
  const select = h.get('#target-plan');
  assert.ok(select.children.flatMap(group => group.children).every(option => option.text.endsWith('/ año')));
  await h.click('refresh-recovery');
  assert.equal(select.value, 'professional-fe');
  assert.equal(select.disabled, false);
});

for (const failure of ['http', 'shape']) test(`catalogue ${failure} disables only plan changes, allows POS/renewal, and retries`, async () => {
  let fail = true;
  const h = browser({ catalog: () => fail ? reply(failure === 'shape' ? { plans: [] } : {}, failure === 'http' ? 503 : 200) : reply(published()) });
  await h.login();
  assert.equal(h.get('#target-plan').disabled, true);
  assert.equal(h.get("[data-action='change-plan']").disabled, true);
  assert.equal(h.get("[data-action='retry-plans']").hidden, false);
  assert.equal(h.get("[data-action='open-pos']").getAttribute('aria-disabled'), null);
  assert.equal(h.get("[data-action='cancel']").disabled, false);
  await h.click('open-pos'); assert.equal(h.navigations.length, 1);
  await h.click('cancel'); await h.get('#confirm-cancel').dispatch('click'); await flush();
  assert.equal(h.model.cancelAtPeriodEnd, true);
  await h.click('reactivate');
  fail = false; await h.click('retry-plans');
  assert.equal(h.get('#target-plan').disabled, false);
  assert.equal(h.get('#target-plan').value, 'professional-fe');
});

test('late catalogue responses after logout or a new tenant login cannot restore old controls/names', async () => {
  const first = deferred();
  const h = browser({ catalog: (_call, login) => login === 1 ? first.promise : reply(published()) });
  await h.login(); await h.click('logout'); await h.login();
  assert.equal(h.get("[data-field='tenant-name']").textContent, 'Empresa 2');
  const old = published(); old.plans.forEach(plan => { plan.name = 'RESPUESTA ANTIGUA'; });
  first.resolve(reply(old)); await flush();
  assert.equal(h.get("[data-field='plan']").textContent, 'Publicado professional-fe');
  assert.equal(h.get('#target-plan').value, 'professional-fe');
  assert.equal(changes(h).length, 0);
});

test('an unpublished DOM target or a changed review cannot authorize a plan change', async () => {
  const h = browser(); await h.login();
  const select = h.get('#target-plan');
  select.value = 'forged'; await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 0);
  select.value = 'enterprise-fe'; await select.dispatch('change'); await h.click('change-plan');
  select.value = 'basic'; await h.confirm();
  assert.equal(changes(h).length, 0);
});

test('member cannot acquire plan-management controls or send a change through programmatic clicks', async () => {
  const h = browser({ role: 'member' }); await h.login();
  assert.equal(h.get("[data-section='plan-management']").hidden, true);
  h.get('#target-plan').value = 'enterprise-fe'; await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 0);
  assert.equal(h.calls.some(call => new URL(call.url).pathname === '/v1/public/plans'), false);
});

const pendingFixture = (nextAction = 'checkout') => ({
  subscriptionChangeId: '33333333-3333-4333-8333-333333333333', changeType: 'upgrade', status: 'pending_payment',
  toPlan: { code: 'basic-fe', name: 'Básico FE publicado' },
  quote: { amountMinor: 1230017, currency: 'COP', expiresAt: '2099-01-01T00:00:00.000Z' },
  effectiveAt: '2026-11-13T00:00:00.000Z',
  orderId: '44444444-4444-4444-8444-444444444444', checkoutSessionId: '55555555-5555-4555-8555-555555555555',
  orderStatus: 'pending_payment', nextAction,
});
const upgradeCheckout = (change = pendingFixture()) => ({ orderId: change.orderId, checkoutSessionId: change.checkoutSessionId,
  amountInCents: change.quote.amountMinor, currency: 'COP', expirationTime: '2099-01-01T00:00:00.000Z',
  checkoutUrl: `https://checkout.wompi.co/p/?reference=QA-SAME-ORDER&redirect-url=${encodeURIComponent(`https://web.example.invalid/pago/resultado?checkoutSessionId=${change.checkoutSessionId}`)}` });
const checkoutCalls = h => h.calls.filter(call => new URL(call.url).pathname === '/v1/me/billing/checkout-sessions');

test('fresh login discovers pending upgrade, keeps Basic, and explicitly resumes the same server checkout without another change', async () => {
  const expected = upgradeCheckout();
  const h = browser({ planCode: 'basic', pendingChange: pendingFixture(), checkout: () => reply(expected) });
  await h.login();
  assert.equal(h.get("[data-field='plan']").textContent, 'Publicado basic');
  assert.equal(h.get('#target-plan').value, 'basic'); assert.equal(h.get('#target-plan').disabled, true);
  assert.match(h.get("[data-field='pending-plan-summary']").textContent, /Básico FE.*misma orden vigente/);
  assert.equal(checkoutCalls(h).length, 0);
  await h.click('change-plan');
  assert.equal(checkoutCalls(h).length, 1); assert.equal(changes(h).length, 0);
  assert.deepEqual(JSON.parse(checkoutCalls(h)[0].body), { subscriptionChangeId: pendingFixture().subscriptionChangeId });
  assert.equal(h.navigations[0], expected.checkoutUrl);
  assert.equal(h.get("[data-field='plan']").textContent, 'Publicado basic');
});

for (const nextAction of ['wait_for_payment', 'wait_for_activation', 'wait_for_period_end', 'review']) test(`pending ${nextAction} never offers or submits another payment`, async () => {
  const change = pendingFixture(nextAction);
  if (nextAction === 'wait_for_period_end') { change.changeType = 'downgrade'; change.status = 'scheduled'; }
  const h = browser({ planCode: 'basic', pendingChange: change }); await h.login();
  assert.equal(h.get("[data-action='change-plan']").disabled, true);
  assert.equal(h.get("[data-section='pending-plan-change']").hidden, false);
  await h.click('change-plan'); await h.confirm();
  assert.equal(checkoutCalls(h).length, 0); assert.equal(changes(h).length, 0);
  assert.equal(h.get("[data-action='open-pos']").getAttribute('aria-disabled'), null);
});

test('expired quote requires explicit requote and reviews the returned exact change contract before any checkout', async () => {
  const expired = pendingFixture('requote'); expired.quote.expiresAt = '2020-01-01T00:00:00.000Z'; expired.orderStatus = 'expired';
  const fresh = { ...pendingFixture(), status: 'quoted', nextAction: 'review_contract', subscriptionChangeId: '66666666-6666-4666-8666-666666666666', orderId: null, checkoutSessionId: null, orderStatus: null };
  const h = browser({ planCode: 'basic', pendingChange: expired, change: () => reply(fresh), checkout: () => reply(upgradeCheckout()) });
  await h.login(); assert.equal(changes(h).length, 0); assert.equal(checkoutCalls(h).length, 0);
  h.get('#target-plan').value = 'enterprise';
  await h.click('change-plan'); assert.equal(changes(h).length, 0);
  assert.match(h.get("[data-field='plan-change-copy']").textContent, /cotización anterior venció/);
  await h.confirm();
  assert.equal(changes(h).length, 1); assert.deepEqual(JSON.parse(changes(h)[0].body), { targetPlanCode: 'basic-fe' });
  assert.ok(changes(h)[0].headers['idempotency-key']);
  assert.equal(checkoutCalls(h).length, 0); assert.equal(h.navigations.length, 0);
  assert.equal(h.contractReviews.length, 1); assert.equal(h.contractReviews[0].change.subscriptionChangeId, fresh.subscriptionChangeId);
  assert.equal(h.get("[data-field='plan']").textContent, 'Publicado basic');
});

test('resume synchronous guard blocks double click and fast confirmation; transport failure allows retry with same key', async () => {
  const first = deferred(); let calls = 0;
  const h = browser({ planCode: 'basic', pendingChange: pendingFixture(), checkout: () => ++calls === 1 ? first.promise : reply(upgradeCheckout()) });
  await h.login();
  const opening = h.click('change-plan'); await flush();
  await h.click('change-plan'); await h.confirm(); await h.click('refresh-plan-change');
  assert.equal(checkoutCalls(h).length, 1);
  first.reject(new Error('Synthetic transport failure')); await opening;
  assert.equal(h.navigations.length, 0); assert.equal(h.get("[data-action='change-plan']").disabled, false);
  await h.click('change-plan');
  assert.equal(checkoutCalls(h).length, 2);
  assert.equal(checkoutCalls(h)[0].headers['idempotency-key'], checkoutCalls(h)[1].headers['idempotency-key']);
  assert.equal(h.navigations.length, 1);
  await h.click('change-plan');
  assert.equal(checkoutCalls(h).length, 2, 'navigation locks the current view against another checkout POST');
});

test('late checkout after logout/new login cannot navigate or replace the new tenant', async () => {
  const first = deferred();
  const h = browser({ pendingChange: pendingFixture(), checkout: () => first.promise });
  await h.login(); const opening = h.click('change-plan'); await flush();
  await h.click('logout'); delete h.model.pendingChange; await h.login();
  first.resolve(reply(upgradeCheckout())); await opening;
  assert.equal(h.navigations.length, 0);
  assert.equal(h.get("[data-field='tenant-name']").textContent, 'Empresa 2');
  assert.equal(h.get("[data-section='pending-plan-change']").hidden, true);
});

test('refresh confirms applied plan and clears pending UI only from the new server subscription', async () => {
  const h = browser({ planCode: 'basic', pendingChange: pendingFixture('wait_for_activation') }); await h.login();
  assert.equal(h.get('#target-plan').value, 'basic');
  h.model.pendingChange = null; h.model.plan = { code: 'basic-fe', name: 'Básico FE servidor' };
  await h.click('refresh-plan-change');
  assert.equal(h.get('#target-plan').value, 'basic-fe');
  assert.equal(h.get("[data-section='pending-plan-change']").hidden, true);
  assert.equal(h.get("[data-field='plan']").textContent, 'Publicado basic-fe');
  assert.equal(checkoutCalls(h).length, 0); assert.equal(changes(h).length, 0);
});

test('malformed pending metadata blocks only plan writes and preserves SSO/renewal', async () => {
  for (const extra of [{ nextAction: 'forged' }, { orderId: null }, { quote: { amountMinor: -1, currency: 'COP', expiresAt: null } }]) {
    const h = browser({ planCode: 'basic', pendingChange: { ...pendingFixture(), ...extra } }); await h.login();
    assert.equal(h.get("[data-action='change-plan']").disabled, true);
    assert.equal(h.get("[data-action='cancel']").disabled, false);
    assert.equal(h.get("[data-action='open-pos']").getAttribute('aria-disabled'), null);
    await h.click('change-plan'); await h.confirm(); assert.equal(changes(h).length, 0); assert.equal(checkoutCalls(h).length, 0);
  }
});

test('member cannot consume hidden pending metadata or execute its checkout/requote', async () => {
  const h = browser({ role: 'member', pendingChange: pendingFixture() }); await h.login();
  assert.equal(h.get("[data-section='pending-plan-change']").hidden, true);
  await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 0); assert.equal(checkoutCalls(h).length, 0);
});

test('checkout validation preserves signed URL and rejects foreign URLs, expired receipts or a different order', () => {
  const change = readPendingPlanChange(pendingFixture()), valid = upgradeCheckout();
  assert.equal(readUpgradeCheckout(valid, change, 'https://web.example.invalid').checkoutUrl, valid.checkoutUrl);
  for (const extra of [{ orderId: '77777777-7777-4777-8777-777777777777' },
    { checkoutSessionId: '77777777-7777-4777-8777-777777777777' }, { expirationTime: '2020-01-01T00:00:00.000Z' },
    { amountInCents: 1 }, { currency: 'USD' }, { checkoutUrl: 'https://foreign.example.invalid/p/' },
    { checkoutUrl: valid.checkoutUrl.replace('web.example.invalid', 'other.example.invalid') }]) {
    assert.throws(() => readUpgradeCheckout({ ...valid, ...extra }, change, 'https://web.example.invalid'));
  }
});

test('requote response requesting payment wait cannot trigger checkout automatically', async () => {
  const h = browser({ pendingChange: pendingFixture('requote'), change: () => reply(pendingFixture('wait_for_payment')) });
  await h.login(); await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 1); assert.equal(checkoutCalls(h).length, 0);
  assert.match(h.get("[data-field='pending-plan-summary']").textContent, /pago pendiente de confirmación/);
  assert.equal(h.get("[data-action='change-plan']").disabled, true);
});

test('requote returning another plan never opens a checkout for the unreviewed target', async () => {
  const other = pendingFixture(); other.toPlan = { code: 'enterprise', name: 'Otro plan' };
  const h = browser({ pendingChange: pendingFixture('requote'), change: () => reply(other) });
  await h.login(); await h.click('change-plan'); await h.confirm();
  assert.equal(checkoutCalls(h).length, 0); assert.equal(h.navigations.length, 0);
  assert.match(h.get('.account-status').textContent, /otro plan/);
});

test('requote double confirmation is single flight and a failed request retries the same idempotency key', async () => {
  const first = deferred(); let count = 0;
  const h = browser({ pendingChange: pendingFixture('requote'), change: () => ++count === 1 ? first.promise : reply(pendingFixture('review')) });
  await h.login(); await h.click('change-plan'); const confirming = h.confirm(); await flush();
  await h.confirm(); await h.click('change-plan');
  assert.equal(changes(h).length, 1);
  first.resolve(reply({ error: { message: 'Temporary requote failure' } }, 503)); await confirming;
  await h.click('change-plan'); await h.confirm();
  assert.equal(changes(h).length, 2);
  assert.equal(changes(h)[0].headers['idempotency-key'], changes(h)[1].headers['idempotency-key']);
  assert.equal(checkoutCalls(h).length, 0);
});

test('legacy review-only changes cannot enable checkout; only quoted changes may request an explicit requote', async () => {
  for (const status of ['requested', 'quoted']) {
    const pending = { ...pendingFixture('review'), status };
    assert.equal(readPendingPlanChange(pending).status, status);
    for (const nextAction of ['checkout', 'requote', 'wait_for_payment', 'wait_for_activation']) {
      if (status === 'quoted' && nextAction === 'requote') {
        assert.equal(readPendingPlanChange({ ...pending, nextAction }).nextAction, 'requote'); continue;
      }
      assert.throws(() => readPendingPlanChange({ ...pending, nextAction }));
    }
    const h = browser({ pendingChange: pending }); await h.login();
    assert.equal(h.get("[data-action='change-plan']").disabled, true);
    await h.click('change-plan'); await h.confirm();
    assert.equal(checkoutCalls(h).length, 0); assert.equal(changes(h).length, 0);
  }
});

test('uncommitted prorated quote keeps 19.897,80 COP visible and never opens payment before its contract', async () => {
  const change = { ...pendingFixture(), status: 'quoted', nextAction: 'review_contract' }; change.quote.amountMinor = 1989780;
  const h = browser({ planCode: 'basic', change: () => reply(change) });
  await h.login(); h.get('#target-plan').value = 'basic-fe'; await h.click('change-plan');
  const confirming = h.confirm(); await flush();
  assert.match(h.get('.account-status').textContent, /Cargo proporcional cotizado: 19\.897,80 COP/);
  await confirming;
  assert.match(h.get("[data-field='pending-plan-summary']").textContent, /Importe cotizado: 19\.897,80 COP/);
  assert.equal(checkoutCalls(h).length, 0); assert.equal(h.contractReviews.length, 1);
});


test('commercial onboarding follows the current published FE flag and refreshes after an applied plan change', async () => {
  const h = browser({ planCode: 'basic' }); await h.login();
  assert.equal(h.get("[data-section='fiscal-onboarding']").hidden, false);
  assert.match(h.get("[data-field='fiscal-plan-guidance']").textContent, /no incluye/);
  assert.equal(h.get("[data-field='fiscal-setup-steps']").hidden, true);
  assert.equal(h.get("[data-action='configure-fiscal']").hidden, true);
  h.model.plan.code = 'basic-fe';
  await h.click('refresh-recovery');
  assert.match(h.get("[data-field='fiscal-plan-guidance']").textContent, /incluye electrónica/);
  assert.equal(h.get("[data-field='fiscal-setup-steps']").hidden, false);
  assert.equal(h.get("[data-action='configure-fiscal']").disabled, false);
});

test('fiscal setup reuses authenticated SSO with a named destination while ordinary entry stays unchanged', async () => {
  const h = browser(); await h.login(); await h.click('configure-fiscal');
  const target = new URL(h.navigations[0]);
  assert.equal(target.origin, 'https://pos.example.invalid');
  assert.equal(target.pathname, '/auth/sso');
  assert.equal(target.searchParams.get('destination'), 'fiscal-setup');
  assert.equal(h.calls.filter(c => new URL(c.url).pathname === '/v1/auth/pos-sso').length, 1);
  const ordinary = browser(); await ordinary.login(); await ordinary.click('open-pos');
  assert.equal(new URL(ordinary.navigations[0]).searchParams.has('destination'), false);
});

for (const role of ['billing', 'member']) test(`fiscal setup does not offer administration to ${role}`, async () => {
  const h = browser({ role }); await h.login();
  assert.equal(h.get("[data-action='configure-fiscal']").hidden, true);
  await h.click('configure-fiscal');
  assert.equal(h.navigations.length, 0);
  assert.equal(h.calls.filter(c => new URL(c.url).pathname === '/v1/auth/pos-sso').length, 0);
});

test('late SSO configuration response cannot navigate after logout, and onboarding is cleared', async () => {
  const pending = deferred();
  const h = browser({ sso: () => pending.promise }); await h.login();
  const opening = h.click('configure-fiscal'); await flush();
  await h.click('logout');
  pending.resolve(reply({ redirectUrl: 'https://pos.example.invalid/auth/sso?ticket=synthetic' })); await opening;
  assert.equal(h.navigations.length, 0);
  assert.equal(h.get("[data-section='fiscal-onboarding']").hidden, true);
  assert.equal(h.get("[data-field='fiscal-plan-guidance']").textContent, '');
});


const trial = (status = 'active') => ({ status, durationDays: 15,
  startsAt: '2030-01-01T00:00:00.000Z', endsAt: '2030-01-16T00:00:00.000Z', convertedAt: null, canConvert: true });
const trialSubscription = (status = 'active') => ({ status: status === 'expired' ? 'trial_expired' : 'trialing',
  trial: trial(status), currentPeriodStart: null, currentPeriodEnd: null });
const trialReceipt = () => {
  const id = '55555555-5555-4555-8555-555555555555';
  const url = new URL('https://checkout.wompi.co/p/');
  url.searchParams.set('redirect-url', `https://web.example.invalid/pago/resultado?checkoutSessionId=${id}`);
  return { checkoutSessionId: id, orderId: '66666666-6666-4666-8666-666666666666', provider: 'wompi',
    checkoutUrl: url.href, expirationTime: '2099-01-01T00:00:00Z', amountInCents: 123451, currency: 'COP' };
};

test('trial DTO preserves paid legacy and validates exactly fifteen server-owned days', () => {
  assert.equal(readSubscriptionTrial(undefined), null); assert.equal(readSubscriptionTrial(null), null);
  assert.deepEqual(readSubscriptionTrial(trial()), trial());
  for (const patch of [{durationDays: 14}, {canConvert: 'true'}, {startsAt: null}, {endsAt: '2030-02-01T00:00:00Z'},
    {status: 'unknown'}, {convertedAt: '2030-01-02T00:00:00Z'}, {status: 'converted'},
    {status: 'provisioning'}, {endsAt: 'bad'}]) assert.throws(() => readSubscriptionTrial({...trial(), ...patch}));
  assert.equal(readSubscriptionTrial({...trial('provisioning'), startsAt: null, endsAt: null, canConvert: false}).status, 'provisioning');
});

for (const state of ['active', 'expired']) test(`real account trial ${state} displays its dates and forbids all automatic billing/recovery actions`, async () => {
  const h = browser({ subscription: trialSubscription(state) }); await h.login();
  assert.equal(h.get("[data-section='subscription-trial']").hidden, false);
  for (const section of ['plan-management','payment-source','recovery']) assert.equal(h.get(`[data-section='${section}']`).hidden, true);
  for (const action of ['cancel','reactivate']) assert.equal(h.get(`[data-action='${action}']`).hidden, true);
  assert.equal(h.get("[data-action='contract-trial']").hidden, false);
  assert.match(h.get("[data-field='period-end']").textContent, /Sin período pagado/);
  assert.match(h.get("[data-field='price']").textContent, /después de la prueba/);
  assert.equal(h.get("[data-field='trial-guidance']").textContent,
    state === 'active'
      ? 'Puedes contratar ahora, sin esperar al vencimiento. Si pagas durante la prueba conservas el tiempo gratis restante. La prueba no se cobra ni renueva automáticamente.'
      : 'La prueba no se cobra ni renueva automáticamente. Para continuar, contrata el plan de esta empresa mediante el pago seguro.');
  assert.doesNotMatch(h.get("[data-field='access-guidance']").textContent, /No pudimos confirmar un período/);
  assert.ok(h.calls.every(call => !/payment-source|subscription\/recovery|trial-checkout/.test(call.url)));
  await h.click('cancel'); await h.click('change-plan');
  assert.equal(h.calls.filter(call=>call.method==='POST').length, 1, 'Only login, no billing mutation');
});

test('converted trial displays the paid period without inviting another purchase or promising automatic renewal', async () => {
  assert.match(page, /<p data-field="trial-guidance"><\/p>/);
  const h = browser({ subscription: { trial: { ...trial('converted'), convertedAt: '2030-01-10T00:00:00.000Z', canConvert: false } } });
  await h.login();
  assert.match(h.get("[data-field='trial-summary']").textContent, /El servidor confirmó la contratación/);
  assert.equal(h.get("[data-field='trial-guidance']").textContent,
    'Consulta las fechas de tu período pagado en la suscripción. La contratación no activa la renovación automática.');
  assert.doesNotMatch(h.get("[data-field='period-end']").textContent, /Sin período pagado/);
  assert.doesNotMatch(h.get("[data-field='price']").textContent, /después de la prueba/);
  assert.equal(h.get("[data-action='contract-trial']").hidden, true);
  assert.ok(h.calls.every(call => !call.url.endsWith('/trial-checkout')));
});

test('refresh replaces the trial purchase invitation after conversion and clears it when trial is absent', async () => {
  const h = browser({ subscription: trialSubscription() }); await h.login();
  assert.match(h.get("[data-field='trial-guidance']").textContent, /Puedes contratar ahora, sin esperar/);
  Object.assign(h.model, { status: 'active', currentPeriodStart: '2030-01-16T00:00:00Z', currentPeriodEnd: '2099-01-01T00:00:00Z',
    trial: { ...trial('converted'), convertedAt: '2030-01-10T00:00:00.000Z', canConvert: false } });
  await h.click('refresh-recovery');
  assert.match(h.get("[data-field='trial-guidance']").textContent, /período pagado/);
  assert.doesNotMatch(h.get("[data-field='trial-guidance']").textContent, /Puedes contratar ahora/);
  assert.equal(h.get("[data-action='contract-trial']").hidden, true);
  h.model.trial = null;
  await h.click('refresh-recovery');
  assert.equal(h.get("[data-section='subscription-trial']").hidden, true);
  assert.equal(h.get("[data-field='trial-guidance']").textContent, '');
});

test('member trial sees dates and POS access without any checkout or billing controls', async () => {
  const h = browser({ role:'member', subscription: trialSubscription() }); await h.login();
  assert.equal(h.get("[data-action='contract-trial']").hidden, true);
  await h.click('contract-trial');
  assert.ok(h.calls.every(call=>!call.url.endsWith('/trial-checkout')));
  assert.equal(h.get("[data-action='open-pos']").getAttribute('aria-disabled'), null);
});

test('trial explicit double click posts one server subscription ID and preserves the exact checkout URL', async () => {
  const hold = deferred(), receipt = trialReceipt();
  const h = browser({ subscription:trialSubscription('expired'), trialCheckout:()=>hold.promise }); await h.login();
  const first = h.click('contract-trial'), second = h.click('contract-trial'); await flush();
  const calls=h.calls.filter(call=>call.url.endsWith('/trial-checkout'));
  assert.equal(calls.length,1); assert.deepEqual(JSON.parse(calls[0].body),{subscriptionId:h.model.subscriptionId,purchaseRevision:0});
  assert.ok(calls[0].headers['idempotency-key']);
  hold.resolve(reply(receipt)); await Promise.all([first,second]);
  assert.deepEqual(h.navigations,[receipt.checkoutUrl]);
});

test('late trial checkout cannot navigate after logout', async () => {
  const hold=deferred(), h=browser({subscription:trialSubscription(),trialCheckout:()=>hold.promise}); await h.login();
  const pending=h.click('contract-trial'); await flush(); await h.click('logout'); hold.resolve(reply(trialReceipt())); await pending;
  assert.deepEqual(h.navigations,[]); assert.equal(h.get("[data-section='subscription-trial']").hidden,true);
});

test('trial denied or malformed checkout stays in account and reuses its idempotency key', async () => {
  const keys=[]; let calls=0;
  const h=browser({subscription:trialSubscription(),trialCheckout:call=>{keys.push(call.headers['idempotency-key']);
    return ++calls===1 ? reply({error:{message:'Pago pendiente; actualiza el estado'}},409) : reply({...trialReceipt(),checkoutUrl:'https://foreign.invalid/'});}});
  await h.login(); await h.click('contract-trial'); await h.click('contract-trial');
  assert.equal(keys.length,2); assert.equal(keys[0],keys[1]); assert.deepEqual(h.navigations,[]);
  assert.equal(h.get('.account-status').dataset.state,'error');
});

test('trial checkout validates Wompi origin, expiration, currency and same-origin exact return context', () => {
  const receipt=trialReceipt(); assert.equal(readTrialCheckout(receipt,'https://web.example.invalid').checkoutUrl,receipt.checkoutUrl);
  for (const patch of [{provider:'local_demo'}, {amountInCents:-1}, {currency:'USD'}, {expirationTime:'2000-01-01T00:00:00Z'},
    {orderId:'bad'}, {checkoutUrl:'https://evil.invalid/'}, {checkoutUrl:receipt.checkoutUrl.replace('web.example.invalid','foreign.invalid')}]) {
    assert.throws(()=>readTrialCheckout({...receipt,...patch},'https://web.example.invalid'));
  }
});


test('plan change, upgrade checkout and trial checkout 401 reset the account before JSON and never replay or navigate', async () => {
  for (const action of ['change', 'checkout', 'trial']) {
    const denied = () => ({ ok: false, status: 401, json() { assert.fail('401 body must not be read'); } });
    const h = browser({ ...(action === 'checkout' ? { pendingChange: pendingFixture() } : {}),
      ...(action === 'trial' ? { subscription: trialSubscription() } : {}),
      change: denied, checkout: denied, trialCheckout: denied });
    await h.login();
    if (action === 'change') { h.get('#target-plan').value = 'enterprise-fe'; await h.get('#target-plan').dispatch('change'); await h.click('change-plan'); await h.confirm(); }
    else await h.click(action === 'trial' ? 'contract-trial' : 'change-plan');
    assert.equal(h.get('.account-panel').hidden, true); assert.equal(h.get('#login-form').hidden, false);
    assert.match(h.get('.status').textContent, /sesión.*expiró.*iniciar sesión/);
    assert.equal(h.get('#plan-dialog').hidden, true); assert.equal(h.navigations.length, 0);
    const calls = h.calls.length;
    await h.confirm(); await h.click('change-plan'); await h.click('contract-trial'); assert.equal(h.calls.length, calls);
  }
});

test('late plan change, upgrade checkout and trial checkout 401 cannot reset a new session', async () => {
  for (const action of ['change', 'checkout', 'trial']) {
    const hold = deferred();
    const h = browser({ ...(action === 'checkout' ? { pendingChange: pendingFixture() } : {}),
      ...(action === 'trial' ? { subscription: trialSubscription() } : {}),
      change: () => hold.promise, checkout: () => hold.promise, trialCheckout: () => hold.promise });
    await h.login(); let pending;
    if (action === 'change') { h.get('#target-plan').value = 'enterprise-fe'; await h.get('#target-plan').dispatch('change'); await h.click('change-plan'); pending = h.confirm(); }
    else pending = h.click(action === 'trial' ? 'contract-trial' : 'change-plan');
    await flush(); await h.click('logout'); await h.login();
    let bodyReads = 0;
    hold.resolve({ ok: false, status: 401, json() { bodyReads++; return {}; } }); await pending;
    assert.equal(bodyReads, 0);
    assert.equal(h.get('.account-panel').hidden, false); assert.equal(h.get('#login-form').hidden, true);
    assert.equal(h.get('.account-status').textContent, ''); assert.equal(h.navigations.length, 0);
  }
});
const payment = (status = 'declined', expiresAt = '2099-01-01T00:00:00Z') => ({
  checkoutSessionId: '55555555-5555-4555-8555-555555555555', reference: 'SYNTHETIC-NEQUI-ORDER', status, expiresAt,
});
test('trial payment metadata validates session, reference, status and dates without trusting a return URL', () => {
  assert.deepEqual(readSubscriptionTrial({ ...trial(), payment: payment() }).payment, payment());
  assert.equal(readSubscriptionTrial({ ...trial(), payment: null }).payment, null);
  for (const patch of [{checkoutSessionId:'https://evil.invalid'}, {status:'retry-anyway'}, {expiresAt:'invalid'}, {reference:''}]) {
    assert.throws(() => readSubscriptionTrial({ ...trial(), payment:{...payment(),...patch} }));
  }
});
test('failed trial shows a direct safe self-service path and preserves the single subscription request', async () => {
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment()}},trialCheckout:()=>reply(trialReceipt())});
  await h.login();
  assert.equal(h.get("[data-action='contract-trial']").textContent,'Reintentar pago en Wompi');
  assert.match(h.get("[data-field='trial-payment']").textContent,/SYNTHETIC-NEQUI-ORDER.*no se completó/);
  assert.equal(h.get("[data-action='trial-payment-result']").href,'/pago/resultado/?checkoutSessionId=55555555-5555-4555-8555-555555555555');
  await h.click('contract-trial');
  const request=h.calls.find(c=>c.url.endsWith('/trial-checkout'));
  assert.deepEqual(JSON.parse(request.body),{subscriptionId:h.model.subscriptionId,purchaseRevision:0});
  assert.deepEqual(h.navigations,[trialReceipt().checkoutUrl]);
});
test('expired checkout can refresh and prepare a new key, while ambiguous live failures retain their key', async () => {
  for(const expired of [true,false]) {
    let calls=0;
    const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment('declined',expired?'2020-01-01T00:00:00Z':'2099-01-01T00:00:00Z')}},
      trialCheckout:()=>++calls===1?reply({error:{message:'El enlace venció. Prepara un nuevo intento desde Mi cuenta.'}},409):reply(trialReceipt())});
    await h.login();await h.click('contract-trial');await h.click('refresh-trial-payment');await h.click('contract-trial');
    const requests=h.calls.filter(c=>c.url.endsWith('/trial-checkout'));
    assert.equal(requests.length,2);
    assert.equal(requests[0].headers['idempotency-key']===requests[1].headers['idempotency-key'],!expired);
  }
});
test('confirmed trial payment cannot submit another checkout even if its disabled action is invoked', async () => {
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment('approved')}}});await h.login();
  assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  await h.click('contract-trial');assert.ok(h.calls.every(c=>!c.url.endsWith('/trial-checkout')));
  assert.match(h.get("[data-field='trial-payment']").textContent,/no realices otro pago/);
});
test('restoring Mi cuenta from the Wompi back cache refreshes state and unlocks explicit retry once', async () => {
  const h=browser({subscription:trialSubscription(),trialCheckout:()=>reply(trialReceipt())});await h.login();
  const before=h.calls.length;await h.restoreFromCheckout();assert.equal(h.calls.length,before);
  await h.click('contract-trial');assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  h.model.trial={...trial(),payment:payment()};await h.restoreFromCheckout();
  assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  assert.equal(h.get("[data-action='contract-trial']").textContent,'Reintentar pago en Wompi');
  await h.click('contract-trial');assert.equal(h.navigations.length,2);
  const requests=h.calls.filter(c=>c.url.endsWith('/trial-checkout'));
  assert.notEqual(requests[0].headers['idempotency-key'],requests[1].headers['idempotency-key']);
});

const purchaseCalls = (h, method) => h.calls.filter(call => call.url.endsWith('/trial-purchase') && (!method || call.method === method));
const chooseTrial = async (h, code) => { h.get('#trial-purchase-plan').value = code; await h.get('#trial-purchase-plan').dispatch('change'); };
const purchaseContext = model => ({subscriptionId:model.subscriptionId, trialPlanCode:model.plan.code,
  currency:model.price.currency, billingInterval:model.price.billingInterval});
const resourceText = h => h.get("[data-field='trial-purchase-resources']").children.map(row=>row.textContent).join('\n');

test('trial purchase parses a distinct target and effective Control resources without replacing the trial plan', () => {
  const model = {subscriptionId:'11111111-1111-4111-8111-111111111111', plan:{code:'enterprise-fe',name:'Trial'}, price:{amountMinor:123451,currency:'COP',billingInterval:'annual'}};
  const view=trialPurchaseFixture(model); view.choice={...view.choice,planCode:'basic',planName:'Destino',revision:8};
  view.resources[0]={code:'users.max',used:20,limit:null,source:'override',fits:true};
  assert.deepEqual(readTrialPurchase(view,purchaseContext(model)),view);
  assert.equal(view.trialPlan.code,'enterprise-fe');
  assert.equal(trialPurchaseOfferMatches(view.choice,view.choice),true);
  for(const patch of [{planCode:'professional'},{priceId:'different'},{amountMinor:1},{currency:'USD'},{billingInterval:'monthly'}]) {
    assert.equal(trialPurchaseOfferMatches({...view.choice,...patch},view.choice),false);
  }
});

for(const mutate of [
  v=>{v.subscriptionId='22222222-2222-4222-8222-222222222222';}, v=>{v.trialPlan.code='basic';},
  v=>{v.choice.revision=-1;}, v=>{v.choice.revision=1.5;}, v=>{v.choice.revision=Number.MAX_SAFE_INTEGER+1;},
  v=>{v.choice.planCode='invented';}, v=>{v.choice.priceId='not-an-id';}, v=>{v.choice.amountMinor=-1;},
  v=>{v.choice.amountMinor=0;}, v=>{v.choice.revision=null;}, v=>{v.resources=[];}, v=>{v.resources.pop();},
  v=>{v.resources[0].code='unknown.max';}, v=>{v.resources[0].used=11;v.resources[0].fits=true;},
  v=>{v.resources[0].fits=false;}, v=>{v.resources[0].limit=null;v.resources[0].fits=false;},
  v=>{v.converted=true;v.canCheckout=true;},
  v=>{v.choice.currency='USD';}, v=>{v.choice.billingInterval='weekly';}, v=>{v.canSelect='true';},
  v=>{v.canCheckout=null;}, v=>{v.blockingReason={};}, v=>{v.resources[0].used=-1;},
  v=>{v.resources[0].limit=1.5;}, v=>{v.resources[0].source='client';}, v=>{v.resources[0].fits='true';},
  v=>{v.resources[1]={...v.resources[0]};}, v=>{delete v.currentOrder;}, v=>{v.converted='false';},
  v=>{v.currentOrder={orderId:'bad',reference:'QA',status:'pending',expiresAt:'bad'};},
]) test(`trial purchase rejects malformed or foreign view: ${mutate.toString()}`, () => {
  const model={subscriptionId:'11111111-1111-4111-8111-111111111111',plan:{code:'professional-fe',name:'Trial'},price:{amountMinor:123451,currency:'COP',billingInterval:'monthly'}};
  const view=trialPurchaseFixture(model);mutate(view);assert.throws(()=>readTrialPurchase(view,purchaseContext(model)));
});

for(const [from,to] of [['basic','enterprise-fe'],['enterprise-fe','basic']]) test(`trial choice ${from} to ${to} is explicit, revisioned and preserves trial data and dates`, async()=>{
  let server;
  const h=browser({planCode:from,subscription:trialSubscription(),trialPurchase:(call,model)=>{
    server??=trialPurchaseFixture(model);
    if(call.method==='PUT') {const body=JSON.parse(call.body);assert.deepEqual(body,{targetPlanCode:to,expectedRevision:0});
      server={...server,choice:{...server.choice,revision:1,planCode:to,planName:'Destino servidor',amountMinor:7890017}};}
    return reply(server);
  }});
  await h.login();const plan=h.get("[data-field='plan']").textContent,dates=plain(h.model.trial);
  await chooseTrial(h,to);assert.equal(purchaseCalls(h,'PUT').length,0);assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  await h.click('choose-trial-plan');assert.equal(purchaseCalls(h,'PUT').length,1);
  const put=purchaseCalls(h,'PUT')[0];assert.ok(put.headers['idempotency-key']);assert.equal(put.headers.authorization,'Bearer synthetic-1');
  assert.equal(put.credentials,'omit');assert.equal(put.cache,'no-store');assert.equal(put.redirect,'error');
  assert.equal(h.model.plan.code,from);assert.deepEqual(h.model.trial,dates);assert.equal(h.get("[data-field='plan']").textContent,plan);
  assert.equal(h.get('#trial-purchase-plan').value,to);assert.match(h.get("[data-field='trial-purchase-choice']").textContent,/Destino servidor.*sin prorrateo/);
  assert.equal(h.calls.some(call=>/subscription\/change|trial-checkout/.test(call.url)),false);
});

test('login restores the server purchase choice instead of substituting the trial plan or URL plan',async()=>{
  const h=browser({planCode:'enterprise-fe',subscription:trialSubscription(),trialPurchase:(_call,model)=>{
    const v=trialPurchaseFixture(model);v.choice={...v.choice,planCode:'basic',planName:'Compra guardada',revision:3};return reply(v);
  }});await h.login();assert.equal(h.get('#trial-purchase-plan').value,'basic');
  assert.equal(h.model.plan.code,'enterprise-fe');assert.equal(purchaseCalls(h,'PUT').length,0);
});

test('Control refresh rechecks resource overrides and server checkout permission without choosing or deleting data',async()=>{
  let allowed=false;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>{
    const v=trialPurchaseFixture(model,{canCheckout:allowed,blockingReason:allowed?null:'users_capacity'});
    v.resources[0]={code:'users.max',used:5,limit:allowed?8:1,source:allowed?'override':'plan',fits:allowed};return reply(v);
  }});await h.login();assert.equal(h.get("[data-action='contract-trial']").disabled,true);assert.match(resourceText(h),/uso supera/);
  assert.equal(h.get('#trial-purchase-plan').disabled,false);await chooseTrial(h,'basic');
  assert.equal(h.get("[data-action='choose-trial-plan']").disabled,false);await chooseTrial(h,'professional-fe');
  await h.click('contract-trial');assert.equal(h.calls.some(c=>c.url.endsWith('/trial-checkout')),false);
  allowed=true;await h.click('refresh-trial-purchase');assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  assert.match(resourceText(h),/excepción de Control/);assert.equal(purchaseCalls(h,'PUT').length,0);assert.equal(h.calls.some(c=>c.method==='DELETE'),false);
});

for(const status of ['pending','unresolved','approved']) test(`a ${status} order obeys server flags even if the old link date is past`,async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{
    canSelect:false,canCheckout:false,blockingReason:'payment_unresolved',currentOrder:{orderId:'33333333-3333-4333-8333-333333333333',reference:'QA-ORDER',status,expiresAt:'2000-01-01T00:00:00Z'},
  }))});await h.login();await chooseTrial(h,'basic');await h.click('choose-trial-plan');await h.click('contract-trial');
  assert.equal(purchaseCalls(h,'PUT').length,0);assert.equal(h.calls.some(c=>c.url.endsWith('/trial-checkout')),false);
  assert.match(h.get("[data-field='trial-purchase-order']").textContent,/QA-ORDER/);
});

test('trial purchase order states are Spanish and unknown states never leak their raw codes or change server permissions',async()=>{
  for(const [status,label] of [['draft','En preparación'],['pending','Pendiente'],['pending_payment','Pago pendiente'],
    ['paid','Pago confirmado'],['approved','Pago confirmado'],['fulfilled','Orden completada'],['declined','Pago rechazado'],
    ['expired','Orden vencida'],['cancelled','Pago cancelado'],['refunded','Pago reembolsado'],
    ['partially_refunded','Pago reembolsado parcialmente'],['future_order_status','Estado por confirmar'],['constructor','Estado por confirmar']]) {
    const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{
      canSelect:false,canCheckout:true,currentOrder:{orderId:trialReceipt().orderId,reference:'QA-ORDER',status,expiresAt:'2026-12-01T18:01:34.683Z'},
    }))});await h.login();
    assert.equal(h.get("[data-field='trial-purchase-order']").textContent,
      `Orden QA-ORDER: ${label}. Vencimiento 2026-12-01 13:01:34 (hora Colombia). No se cancela al elegir otro plan; el servidor decide cuándo es seguro cambiar.`);
    assert.equal(h.get('#trial-purchase-plan').disabled,true);
    assert.equal(h.get("[data-action='contract-trial']").disabled,false);
    assert.equal(purchaseCalls(h,'PUT').length,0);assert.equal(h.navigations.length,0);
  }
});

test('trial purchase expiration uses Colombia time across midnight and ISO offsets without rewriting trial dates',async()=>{
  for(const expiresAt of ['2026-12-01T01:01:34.683Z','2026-12-01T03:01:34.683+02:00']) {
    const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{
      currentOrder:{orderId:trialReceipt().orderId,reference:'QA-DATE',status:'pending_payment',expiresAt},
    }))});const dates=plain(h.model.trial);await h.login();
    const displayed=h.get("[data-field='trial-purchase-order']").textContent;
    assert.match(displayed,/Vencimiento 2026-11-30 20:01:34 \(hora Colombia\)\./);
    assert.doesNotMatch(displayed,/T\d\d:\d\d|\.683|pending_payment/);
    assert.deepEqual(h.model.trial,dates);
  }
});

test('trial purchase composes server reasons with one sentence boundary and retains existing punctuation',async()=>{
  for(const [reason,sentence] of [['Hay un enlace vigente','Hay un enlace vigente.'],['Hay un enlace vigente.','Hay un enlace vigente.'],
    ['  Hay un enlace vigente.  ','Hay un enlace vigente.'],['Consulta su estado!','Consulta su estado!'],['¿Hay un pago pendiente?','¿Hay un pago pendiente?']]) {
    for(const canCheckout of [true,false]) {
      const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{
        canSelect:false,canCheckout,blockingReason:reason,
      }))});await h.login();
      assert.equal(h.get("[data-field='trial-purchase-blocking']").textContent,canCheckout
        ? `No puedes cambiar la elección en este momento: ${sentence} Puedes continuar el pago vigente.`
        : `Motivo indicado por el servidor: ${sentence}`);
      assert.equal(h.get("[data-action='contract-trial']").disabled,!canCheckout);
    }
  }
});

test('uncertain PUT is never replayed and an explicit verified retry retains the exact payload and key',async()=>{
  let saves=0;
  const h=browser({subscription:trialSubscription(),trialPurchase:(call,model)=>{
    const v=trialPurchaseFixture(model);if(call.method==='PUT') {if(++saves===1)throw Error('private network text');v.choice={...v.choice,revision:1,planCode:'basic'};}return reply(v);
  }});await h.login();await chooseTrial(h,'basic');await h.click('choose-trial-plan');
  assert.equal(saves,1);assert.match(h.get("[data-field='trial-purchase-status']").textContent,/No pudimos confirmar/);
  await h.click('contract-trial');assert.equal(h.calls.some(c=>c.url.endsWith('/trial-checkout')),false);
  await h.click('refresh-trial-purchase');await h.click('choose-trial-plan');
  const puts=purchaseCalls(h,'PUT');assert.equal(puts.length,2);assert.equal(puts[0].body,puts[1].body);assert.equal(puts[0].headers['idempotency-key'],puts[1].headers['idempotency-key']);
});

test('PUT conflict shows the backend message and cannot continue with a stale choice',async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(call,model)=>call.method==='PUT'?reply({message:'Capacidad insuficiente; revisa la excepción en Control.'},409):reply(trialPurchaseFixture(model))});
  await h.login();await chooseTrial(h,'basic');await h.click('choose-trial-plan');assert.match(h.get("[data-field='trial-purchase-status']").textContent,/Capacidad insuficiente/);
  await h.click('contract-trial');assert.equal(h.calls.some(c=>c.url.endsWith('/trial-checkout')),false);assert.equal(h.model.plan.code,'professional-fe');
});

test('deferred choice PUT excludes duplicates and refresh, and preserves a draft edited before its reply',async()=>{
  const hold=deferred();let model;
  const h=browser({subscription:trialSubscription(),trialPurchase:(call,value)=>{model=value;return call.method==='PUT'?hold.promise:reply(trialPurchaseFixture(value));}});
  await h.login();await chooseTrial(h,'basic');const saving=h.click('choose-trial-plan');await flush();
  await h.click('choose-trial-plan');await h.click('refresh-recovery');assert.equal(purchaseCalls(h,'PUT').length,1);
  assert.equal(h.calls.filter(c=>new URL(c.url).pathname==='/v1/me/subscription').length,1);
  await chooseTrial(h,'enterprise');const v=trialPurchaseFixture(model);v.choice={...v.choice,planCode:'basic',revision:1};hold.resolve(reply(v));await saving;
  assert.equal(h.get('#trial-purchase-plan').value,'enterprise');assert.equal(h.get("[data-action='contract-trial']").disabled,true);
});

for(const phase of ['GET','PUT']) test(`late ${phase} choice response/401 cannot replace or sign out a later membership`,async()=>{
  const hold=deferred();let first=true;
  const options={subscription:trialSubscription(),trialPurchase:(call,model,login)=>{
    if(login===1 && call.method===phase && first){first=false;return hold.promise;}return reply(trialPurchaseFixture(model));
  }};const h=browser(options);await h.login();let pending;
  if(phase==='PUT'){await chooseTrial(h,'basic');pending=h.click('choose-trial-plan');await flush();}
  options.role='member';await h.login();hold.resolve(reply({},401));await pending;await flush();
  assert.equal(h.get('.account-panel').hidden,false);assert.equal(h.get("[data-section='trial-purchase']").hidden,true);
  assert.equal(h.get("[data-field='principal-name']").textContent,'QA · member');
});

test('checkout amount must equal the full server-selected price, without client proration',()=>{
  assert.doesNotThrow(()=>readTrialCheckout(trialReceipt(),'https://web.example.invalid',{amountMinor:123451,currency:'COP'}));
  assert.throws(()=>readTrialCheckout(trialReceipt(),'https://web.example.invalid',{amountMinor:1,currency:'COP'}));
});

test('an existing checkout remains available when the server permits paying but forbids selecting another plan',async()=>{
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment('pending')}},trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{
    canSelect:false,canCheckout:true,blockingReason:'live_checkout',currentOrder:{orderId:trialReceipt().orderId,reference:'QA-LIVE',status:'pending',expiresAt:'2099-01-01T00:00:00Z'},
  })),trialCheckout:()=>reply(trialReceipt())});
  await h.login();assert.equal(h.get('#trial-purchase-plan').disabled,true);assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  assert.match(h.get("[data-field='trial-purchase-blocking']").textContent,/Puedes continuar el pago vigente/);
  await h.click('contract-trial');assert.equal(h.navigations.length,1);assert.equal(purchaseCalls(h,'PUT').length,0);
});

test('a converted purchase cannot select or pay while the account subscription awaits its next refresh',async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{converted:true,canSelect:true,canCheckout:false}))});
  await h.login();await chooseTrial(h,'basic');await h.click('choose-trial-plan');await h.click('contract-trial');
  assert.equal(purchaseCalls(h,'PUT').length,0);assert.equal(h.navigations.length,0);assert.match(h.get("[data-field='trial-purchase-status']").textContent,/confirmó la conversión/);
});

for(const phase of ['GET','PUT']) test(`a delayed successful ${phase} JSON body cannot show another membership's choice`,async()=>{
  const hold=deferred();let waiting=false;
  const options={subscription:trialSubscription(),trialPurchase:(call,model,login)=>{
    if(login===1 && call.method===phase) {waiting=true;return {ok:true,status:200,json:()=>hold.promise};}return reply(trialPurchaseFixture(model));
  }};const h=browser(options);await h.login();let pending;
  if(phase==='PUT'){await chooseTrial(h,'basic');pending=h.click('choose-trial-plan');await flush();}
  assert.equal(waiting,true);options.role='member';await h.login();
  hold.resolve({private:'response from another membership'});await pending;await flush();
  assert.equal(h.get('.account-panel').hidden,false);assert.equal(h.get("[data-section='trial-purchase']").hidden,true);
  assert.equal(h.get("[data-field='trial-purchase-status']").textContent,'');
});

for(const phase of ['GET','PUT']) test(`current ${phase} purchase 401 clears the account without reading or replaying its body`,async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(call,model)=>call.method===phase
    ? {ok:false,status:401,json(){assert.fail('401 JSON must not be read');}} : reply(trialPurchaseFixture(model))});
  await h.login();if(phase==='PUT'){await chooseTrial(h,'basic');await h.click('choose-trial-plan');}
  assert.equal(h.get('.account-panel').hidden,true);assert.equal(h.get('#login-form').hidden,false);
  assert.equal(h.get("[data-section='trial-purchase']").hidden,true);assert.equal(h.navigations.length,0);
});

test('returning from POS through back cache refreshes the choice before another explicit trial purchase',async()=>{
  const h=browser({subscription:trialSubscription(),trialCheckout:()=>reply(trialReceipt())});await h.login();await h.click('open-pos');
  await h.click('contract-trial');assert.equal(h.calls.some(c=>c.url.endsWith('/trial-checkout')),false);
  await h.restoreFromCheckout();await h.click('contract-trial');
  assert.equal(h.calls.filter(c=>c.url.endsWith('/trial-checkout')).length,1);assert.equal(purchaseCalls(h,'GET').length,2);
});

const cancellationMessages = {
  waiting_expiry:'Cancelación solicitada. El enlace anterior sigue vigente hasta la fecha indicada; no lo pagues. No se prepararán más enlaces y conservas tu prueba.',
  review_required:'El enlace venció. Soporte debe confirmar con Wompi que no hay pagos en curso antes de habilitar otro plan. Conservas tu prueba; no tienes que pagar el plan equivocado.',
};
const cancellation = (state = 'available', changes = {}) => ({state, canRequest:state === 'available',
  requestedAt:state === 'available' ? null : '2026-12-01T01:01:34.683Z', safeAfter:null,
  message:cancellationMessages[state] ?? 'Consulta el estado del intento anterior.', ...changes});
const cancellablePurchase = (model, changes = {}) => trialPurchaseFixture(model, {canSelect:false, canCheckout:true,
  blockingReason:'Hay un enlace vigente', currentOrder:{orderId:trialReceipt().orderId, reference:'QA-CANCEL',
    status:'pending_payment', expiresAt:'2099-01-01T00:00:00Z'}, cancellation:cancellation(), ...changes});
const cancellationCalls = h => h.calls.filter(call => call.url.endsWith('/trial-purchase/cancel-payment'));
const confirmTrialCancellation = async h => {await h.click('cancel-trial-payment'); await h.click('confirm-cancel-trial-payment');};
const selfServicePurchase = (model, fields = {}) => cancellablePurchase(model, {
  currentOrder: {...cancellablePurchase(model).currentOrder, status:'expired', expiresAt:'2000-01-01T10:15:00Z'},
  cancellation:cancellation('review_required',{canRequest:true, requestedAt:'2000-01-01T10:00:00Z',safeAfter:'2000-01-01T10:15:00Z',
    verificationAvailable:true,recheckAt:'2000-01-01T10:18:00Z',message:'Consulta Wompi para verificar si se puede cancelar.',...fields}),
});

test('self-service metadata is optional and round-trips booleans/ISO without adding fields to legacy snapshots',()=>{
  const model={subscriptionId:'11111111-1111-4111-8111-111111111111',plan:{code:'professional-fe',name:'Prueba'},price:{amountMinor:123451,currency:'COP',billingInterval:'monthly'}};
  const raw=selfServicePurchase(model),parsed=readTrialPurchase(raw,purchaseContext(model));
  assert.deepEqual(parsed.cancellation,raw.cancellation);assert.equal(parsed.canCheckout,false);
  assert.equal(Object.hasOwn(readTrialPurchase(cancellablePurchase(model),purchaseContext(model)).cancellation,'verificationAvailable'),false);
});

for(const fields of [{verificationAvailable:null},{verificationAvailable:'true'},{verificationAvailable:1},{recheckAt:null},{recheckAt:0},
  {recheckAt:'soon'},{recheckAt:'2000-02-30T10:18:00Z'},{recheckAt:'2000-01-01T24:00:00Z'},{recheckAt:'2000-01-01'},
  {canRequest:false},{state:'waiting_expiry'},{state:'cancelled'}]) test(`invalid self-service fields block both parsing and synthetic actions: ${JSON.stringify(fields)}`,async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(selfServicePurchase(model,fields))});await h.login();
  assert.throws(()=>readTrialPurchase(selfServicePurchase(h.model,fields),purchaseContext(h.model)));
  assert.equal(h.get("[data-action='cancel-trial-payment']").hidden,true);await confirmTrialCancellation(h);
  assert.equal(cancellationCalls(h).length,0);assert.equal(h.get("[data-action='contract-trial']").disabled,true);
});

test('configured waiting shows recheck date in Colombia and requires refresh plus explicit verification even after its date',async()=>{
  let ready=false;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(selfServicePurchase(model,{verificationAvailable:ready,canRequest:ready,
    recheckAt:'2000-01-01T10:18:00Z'})),cancelTrialPayment:(_call,model)=>reply(selfServicePurchase(model,{verificationAvailable:false,canRequest:false}))});
  await h.login();assert.equal(h.get("[data-action='cancel-trial-payment']").hidden,true);
  const detail=h.get("[data-field='trial-purchase-cancellation']").textContent;
  assert.match(detail,/2000-01-01 05:18:00 \(hora Colombia\)/);assert.match(detail,/no se realiza automáticamente/);
  await confirmTrialCancellation(h);assert.equal(cancellationCalls(h).length,0);
  ready=true;await flush();await confirmTrialCancellation(h);assert.equal(cancellationCalls(h).length,0);
  await h.click('refresh-trial-purchase');assert.equal(h.get("[data-action='cancel-trial-payment']").textContent,'Verificar y cancelar');
  await h.click('cancel-trial-payment');assert.equal(cancellationCalls(h).length,0);
  assert.equal(h.get('#trial-payment-cancel-title').textContent,'Verificar y cancelar');
  assert.match(h.get('#trial-payment-cancel-copy').textContent,/servidor consultará Wompi por GET/);
  assert.match(h.get('#trial-payment-cancel-copy').textContent,/no hay pagos ni transacciones en curso/);
  assert.doesNotMatch(h.get('#trial-payment-cancel-copy').textContent,/fallo confirmado|fallo del intento/);
  assert.equal(h.get("[data-action='confirm-cancel-trial-payment']").textContent,'Verificar y cancelar');
  const events=h.contractEvents.length;await h.click('confirm-cancel-trial-payment');
  assert.equal(cancellationCalls(h).length,1);assert.deepEqual(JSON.parse(cancellationCalls(h)[0].body),{expectedOrderId:trialReceipt().orderId,expectedRevision:0});
  assert.deepEqual(h.contractEvents.slice(events),['reset','refresh']);assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  assert.equal(h.calls.filter(call=>call.method==='POST'&&!call.url.includes('/auth/')).length,1);
});

test('future recheck defensively hides verification despite an inconsistent true flag and never posts',async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(selfServicePurchase(model,{recheckAt:'2099-01-01T10:18:00Z'}))});await h.login();
  assert.equal(h.get("[data-action='cancel-trial-payment']").hidden,true);assert.match(h.get("[data-field='trial-purchase-cancellation']").textContent,/2099-01-01 05:18:00/);
  await confirmTrialCancellation(h);assert.equal(cancellationCalls(h).length,0);
});

test('self-service refresh invalidates an open confirmation; an uncertain explicit retry keeps the payload/key without automatic replay',async()=>{
  let ready=true,attempts=0;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(selfServicePurchase(model,{verificationAvailable:ready,canRequest:ready})),
    cancelTrialPayment:()=>{attempts++;throw new Error('network');}});await h.login();await h.click('cancel-trial-payment');
  ready=false;await h.click('refresh-trial-purchase');await h.click('confirm-cancel-trial-payment');assert.equal(attempts,0);
  ready=true;await h.click('refresh-trial-purchase');await confirmTrialCancellation(h);assert.equal(attempts,1);
  await h.click('refresh-trial-purchase');assert.equal(attempts,1);await confirmTrialCancellation(h);
  const [first,second]=cancellationCalls(h);assert.equal(attempts,2);assert.equal(first.body,second.body);assert.equal(first.headers['idempotency-key'],second.headers['idempotency-key']);
});

test('cancellation is optional for legacy API views and every supported state retains its server detail', () => {
  const model = {subscriptionId:'11111111-1111-4111-8111-111111111111',plan:{code:'professional-fe',name:'Prueba'},
    price:{amountMinor:123451,currency:'COP',billingInterval:'monthly'}};
  assert.equal(Object.hasOwn(readTrialPurchase(trialPurchaseFixture(model),purchaseContext(model)),'cancellation'),false);
  for(const state of ['available','waiting_expiry','review_required','cancelled']) {
    const raw = cancellablePurchase(model,{cancellation:cancellation(state)});
    const parsed = readTrialPurchase(raw,purchaseContext(model));
    assert.deepEqual(parsed.cancellation,raw.cancellation);
    assert.equal(parsed.canCheckout,['available','cancelled'].includes(state));
  }
});

for(const patch of [null, [], {state:undefined}, {state:'unknown'}, {canRequest:'true'}, {message:''},
  {requestedAt:undefined}, {requestedAt:'yesterday'}, {requestedAt:'2026-12-01'},
  {safeAfter:undefined}, {safeAfter:'2099-13-01T00:00:00Z'}]) test(`malformed cancellation blocks the view: ${JSON.stringify(patch)}`,async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model,{
    cancellation:patch === null || Array.isArray(patch) ? patch : {...cancellation(),...patch},
  }))}); await h.login();
  assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  assert.equal(h.get("[data-action='cancel-trial-payment']").hidden,true);
  assert.match(h.get("[data-field='trial-purchase-status']").textContent,/No pudimos verificar/);
});

test('legacy, denied and member scopes cannot request cancellation even through synthetic clicks',async()=>{
  for(const mode of ['legacy','denied','member']) {
    const h=browser({role:mode === 'member' ? 'member' : 'owner',subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(
      mode === 'legacy' ? trialPurchaseFixture(model) : cancellablePurchase(model,{cancellation:cancellation('available',{canRequest:false})}))});
    await h.login();assert.equal(h.get("[data-action='cancel-trial-payment']").hidden,true);
    await confirmTrialCancellation(h);assert.equal(cancellationCalls(h).length,0);
    if(mode === 'member') assert.equal(purchaseCalls(h).length,0);
    if(mode === 'legacy') assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  }
});

test('confirmation identifies the existing order and sends only the expected revision/order with private request options',async()=>{
  let pending=false;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model)),
    cancelTrialPayment:(_call,model)=>{pending=true;return reply(cancellablePurchase(model,{canCheckout:false,cancellation:cancellation('waiting_expiry')}));}});
  await h.login();const dates=plain(h.model.trial);
  assert.equal(h.get("[data-action='cancel-trial-payment']").hidden,false);
  assert.doesNotMatch(h.get("[data-field='trial-purchase-status']").textContent,/Elección actualizada|Plan elegido/);
  assert.match(h.get("[data-field='trial-purchase-status']").textContent,/No pagues un plan equivocado/);
  await h.click('cancel-trial-payment');assert.equal(h.get('#trial-payment-cancel-dialog').open,true);
  assert.match(h.get("[data-field='trial-payment-cancel-order']").textContent,/QA-CANCEL/);
  assert.equal(cancellationCalls(h).length,0);await h.click('close-cancel-trial-payment');
  await h.click('confirm-cancel-trial-payment');assert.equal(cancellationCalls(h).length,0);
  const events=h.contractEvents.length;
  await confirmTrialCancellation(h);assert.equal(pending,true);
  const [call]=cancellationCalls(h);assert.equal(call.method,'POST');
  assert.deepEqual(JSON.parse(call.body),{expectedOrderId:trialReceipt().orderId,expectedRevision:0});
  assert.equal(call.headers.authorization,'Bearer synthetic-1');assert.equal(call.headers['content-type'],'application/json');
  assert.ok(call.headers['idempotency-key']);
  assert.equal(call.credentials,'omit');assert.equal(call.cache,'no-store');assert.equal(call.redirect,'error');assert.equal(call.referrerPolicy,'no-referrer');
  assert.deepEqual(h.contractEvents.slice(events),['reset','refresh']);
  assert.equal(h.get('#trial-payment-cancel-dialog').open,false);
  assert.deepEqual(h.model.trial,dates);assert.equal(h.navigations.length,0);
  assert.equal(h.calls.filter(c=>c.method !== 'GET' && c.url !== call.url && !c.url.endsWith('/auth/login')).length,0);
});

for(const [state,label] of [['waiting_expiry','En espera de vencimiento'],['review_required','Requiere revisión'],['cancelled','Cancelación registrada']])
test(`${state} displays Colombia timestamps and waits for a manual server refresh without an automatic checkout`,async()=>{
  let available=false;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model,{
    canSelect:available,canCheckout:true,blockingReason:cancellation(state).message,
    cancellation:available ? cancellation('cancelled') : cancellation(state,{safeAfter:'2026-12-01T03:01:34.683+02:00'}),
  }))});await h.login();
  const message=h.get("[data-field='trial-purchase-cancellation']").textContent;
  assert.ok(message.includes(label));assert.match(message,/2026-11-30 20:01:34 \(hora Colombia\)/);
  assert.match(message,/Solicitud registrada: .*Fecha límite:/);
  assert.equal(h.get("[data-field='trial-purchase-blocking']").textContent,'');
  const displayed=['trial-purchase-status','trial-purchase-blocking','trial-purchase-cancellation']
    .map(name=>h.get(`[data-field='${name}']`).textContent).join('\n');
  assert.equal(displayed.split(cancellation(state).message).length-1,1);
  assert.doesNotMatch(message,/revocación inmediata|Revisión de seguridad|se (?:hará|verificará|revisará).*automáticamente/);
  if(state !== 'cancelled') {
    await h.click('contract-trial');assert.equal(h.get("[data-action='contract-trial']").disabled,true);
    assert.equal(h.navigations.length,0);
  }
  const calls=h.calls.length;h.setNow(Date.parse('2100-01-01T00:00:00Z'));await flush();assert.equal(h.calls.length,calls);
  available=true;await h.click('refresh-trial-purchase');
  assert.equal(h.get('#trial-purchase-plan').disabled,false);assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  assert.equal(purchaseCalls(h,'GET').length,2);assert.equal(cancellationCalls(h).length,0);
  assert.equal(purchaseCalls(h,'PUT').length,0);assert.equal(h.calls.some(c=>c.url.endsWith('/trial-checkout')),false);
});

test('in-flight cancellation excludes duplicate requests, refresh, selection, SSO and checkout',async()=>{
  const hold=deferred();let model;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,value)=>{model=value;return reply(cancellablePurchase(value));},cancelTrialPayment:()=>hold.promise});
  await h.login();await h.click('cancel-trial-payment');const cancelling=h.click('confirm-cancel-trial-payment');await flush();
  assert.equal(h.get("[data-section='trial-purchase']").getAttribute('aria-busy'),'true');
  for(const action of ['cancel-trial-payment','confirm-cancel-trial-payment','refresh-trial-purchase','refresh-recovery','choose-trial-plan','contract-trial','open-pos']) await h.click(action);
  assert.equal(cancellationCalls(h).length,1);assert.equal(purchaseCalls(h,'GET').length,1);
  assert.equal(h.calls.filter(c=>new URL(c.url).pathname === '/v1/me/subscription').length,1);
  assert.equal(h.navigations.length,0);
  hold.resolve(reply(cancellablePurchase(model,{cancellation:cancellation('review_required')})));await cancelling;
  assert.equal(h.get("[data-section='trial-purchase']").getAttribute('aria-busy'),'false');
  assert.equal(h.get("[data-action='refresh-trial-purchase']").disabled,false);
  assert.equal(h.get("[data-action='contract-trial']").disabled,true);
});

for(const failure of ['network','conflict','malformed']) test(`${failure} cancellation requires explicit refresh and retry with a stable idempotency key`,async()=>{
  let attempts=0;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model)),cancelTrialPayment:(_call,model)=>{
    if(++attempts === 1) {
      if(failure === 'network') throw Error('private transport failure');
      if(failure === 'conflict') return reply({message:'El intento cambió; consulta su estado.'},409);
      return reply({...cancellablePurchase(model),cancellation:{state:'invalid'}});
    }
    return reply(cancellablePurchase(model,{cancellation:cancellation('waiting_expiry')}));
  }});await h.login();await confirmTrialCancellation(h);
  assert.equal(attempts,1);assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  if(failure === 'conflict') assert.match(h.get("[data-field='trial-purchase-status']").textContent,/El intento cambió/);
  await confirmTrialCancellation(h);assert.equal(attempts,1);
  await h.click('refresh-trial-purchase');assert.equal(attempts,1);await confirmTrialCancellation(h);
  const calls=cancellationCalls(h);assert.equal(calls.length,2);assert.equal(calls[0].body,calls[1].body);
  assert.equal(calls[0].headers['idempotency-key'],calls[1].headers['idempotency-key']);
  assert.equal(h.navigations.length,0);
});

test('new order or revision requires fresh confirmation and an idempotency key for its own payload',async()=>{
  let revision=0,orderId=trialReceipt().orderId;
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>{
    const view=cancellablePurchase(model);view.choice.revision=revision;view.currentOrder.orderId=orderId;return reply(view);
  },cancelTrialPayment:()=>reply({message:'Actualiza el intento.'},409)});
  await h.login();await confirmTrialCancellation(h);
  await h.click('refresh-trial-purchase');await h.click('cancel-trial-payment');
  revision=1;orderId='77777777-7777-4777-8777-777777777777';await h.click('refresh-trial-purchase');
  assert.equal(h.get('#trial-payment-cancel-dialog').open,false);await h.click('confirm-cancel-trial-payment');assert.equal(cancellationCalls(h).length,1);
  await confirmTrialCancellation(h);const [first,second]=cancellationCalls(h);
  assert.notEqual(first.headers['idempotency-key'],second.headers['idempotency-key']);
  assert.deepEqual(JSON.parse(second.body),{expectedOrderId:orderId,expectedRevision:revision});
});

test('a contract in review blocks opening and confirming cancellation without losing the account',async()=>{
  const options={subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model)),
    cancelTrialPayment:(_call,model)=>reply(cancellablePurchase(model,{cancellation:cancellation('waiting_expiry')}))};const h=browser(options);
  await h.login();await h.click('cancel-trial-payment');options.contractEngaged=true;
  await h.click('confirm-cancel-trial-payment');assert.equal(cancellationCalls(h).length,0);
  assert.equal(h.get('.account-panel').hidden,false);assert.equal(h.get('#trial-payment-cancel-dialog').open,true);
  options.contractEngaged=false;await h.click('confirm-cancel-trial-payment');assert.equal(cancellationCalls(h).length,1);
});

for(const phase of ['http','json','401']) test(`late cancellation ${phase} cannot change or sign out a later membership`,async()=>{
  const hold=deferred();let oldView;
  const options={subscription:trialSubscription(),trialPurchase:(_call,model)=>{oldView=cancellablePurchase(model);return reply(oldView);},
    cancelTrialPayment:()=>phase === 'json' ? {ok:true,status:200,json:()=>hold.promise} : hold.promise};
  const h=browser(options);await h.login();await h.click('cancel-trial-payment');const pending=h.click('confirm-cancel-trial-payment');await flush();
  options.role='member';await h.login();const events=h.contractEvents.length;
  hold.resolve(phase === 'json' ? oldView : phase === '401' ? {ok:false,status:401,json(){assert.fail('old 401 body');}} : reply(oldView));
  await pending;assert.equal(h.get('.account-panel').hidden,false);
  assert.equal(h.get("[data-section='trial-purchase']").hidden,true);
  assert.equal(h.get("[data-field='trial-purchase-cancellation']").textContent,'');
  assert.equal(h.get("[data-field='principal-name']").textContent,'QA · member');
  assert.equal(h.contractEvents.length,events);assert.equal(h.navigations.length,0);
});

test('a current cancellation 401 clears the account without reading the body',async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model)),
    cancelTrialPayment:()=>({ok:false,status:401,json(){assert.fail('current 401 body');}})});
  await h.login();await confirmTrialCancellation(h);
  assert.equal(h.get('.account-panel').hidden,true);assert.equal(h.get('#login-form').hidden,false);
  assert.equal(h.get('#trial-payment-cancel-dialog').open,false);assert.equal(cancellationCalls(h).length,1);
});

// Exercise the controller's scope guards independently of account's reset on login.
function cancellationScopeHarness() {
  const elements=new Map(),calls=[],events=[];
  const get=selector=>{
    if(!elements.has(selector)) {
      const listeners=new Map();elements.set(selector,{textContent:'',value:'',children:[],open:false,
        querySelector:get,setAttribute(){},replaceChildren(...children){this.children=children;},appendChild(child){this.children.push(child);},
        addEventListener(name,callback){listeners.set(name,callback);},dispatch(name){return listeners.get(name)?.({preventDefault(){}});},
        showModal(){this.open=true;},close(){this.open=false;}});
    }
    return elements.get(selector);
  };
  const model={subscriptionId:'11111111-1111-4111-8111-111111111111',plan:{code:'professional-fe',name:'Prueba'},
    price:{amountMinor:123451,currency:'COP',billingInterval:'monthly'}};
  let context={...purchaseContext(model),accessToken:'same-token',tenantId:'tenant-a',session:{}},key=0,transport=()=>reply(cancellablePurchase(model));
  const sandbox=vm.createContext({Intl,Date,URL,document:{createElement:()=>({textContent:''})},
    Option:class {constructor(text,value){this.text=text;this.value=value;}},
    fetch:(url,init)=>{calls.push({url,...init});return transport(url,init);}});
  const exports={};vm.runInContext(`(function(exports){${trialPurchaseCode}\n})`,sandbox)(exports);
  const controller=exports.bindTrialPurchase(get('#account'),{apiUrl:'https://api.example.invalid',getContext:()=>context,
    getCatalog:()=>null,isBlocked:()=>false,createKey:()=>`scope-key-${++key}`,renderPlans(){},refreshCatalog:async()=>{},
    onUnauthorized:()=>events.push('unauthorized'),onInvalidate:()=>events.push('invalidate'),
    reloadContract:async()=>events.push('contract'),onBusy:busy=>events.push(`busy:${busy}`)});
  return {get,calls,events,controller,model,get context(){return context;},setContext:value=>{context=value;},setTransport:value=>{transport=value;},
    async cancel(){get("[data-action='cancel-trial-payment']").dispatch('click');return get("[data-action='confirm-cancel-trial-payment']").dispatch('click');}};
}

for(const changed of ['tenantId','subscriptionId','session']) test(`same-token ${changed} change ignores old cancellation JSON and cannot release a newer operation`,async()=>{
  const h=cancellationScopeHarness();await h.controller.refresh();
  const old=deferred(),next=deferred();h.setTransport(()=>({ok:true,status:200,json:()=>old.promise}));
  const cancelling=h.cancel();await flush();
  h.setContext({...h.context,[changed]:changed === 'session' ? {} : changed === 'tenantId' ? 'tenant-b' : '22222222-2222-4222-8222-222222222222'});
  h.controller.reset();h.setTransport(()=>next.promise);const refreshing=h.controller.refresh();await flush();const events=h.events.length;
  old.resolve(cancellablePurchase(h.model,{cancellation:cancellation('cancelled')}));await cancelling;
  assert.equal(h.events.length,events);assert.equal(h.controller.canCheckout(),false);
  assert.equal(h.get("[data-field='trial-purchase-cancellation']").textContent,'');
  next.resolve(reply({...cancellablePurchase(h.model),subscriptionId:h.context.subscriptionId}));await refreshing;
  assert.equal(h.get("[data-action='cancel-trial-payment']").disabled,false);
  assert.equal(h.events.includes('unauthorized'),false);
});

test('changing scope before confirmation cannot submit the order from the previous tenant',async()=>{
  const h=cancellationScopeHarness();await h.controller.refresh();
  h.get("[data-action='cancel-trial-payment']").dispatch('click');h.setContext({...h.context,tenantId:'tenant-b'});
  await h.get("[data-action='confirm-cancel-trial-payment']").dispatch('click');
  assert.equal(h.calls.length,1);assert.equal(h.get('#trial-payment-cancel-dialog').open,false);
});

test('cancellation markup stays inside plan selection and uses the native account dialog pattern without terms',()=>{
  const section=page.match(/<section data-section="trial-purchase"[\s\S]*?<\/section>/)[0];
  assert.match(section,/<p[^>]*data-field="trial-purchase-cancellation"[^>]*data-trial-self-service="reference-api"/);
  assert.equal(page.split('data-trial-self-service="reference-api"').length-1,1);
  assert.match(section,/<button[^>]*data-action="cancel-trial-payment"[^>]*hidden disabled>Cancelar intento de pago<\/button>/);
  const dialog=page.match(/<dialog id="trial-payment-cancel-dialog"[\s\S]*?<\/dialog>/)[0];
  assert.match(dialog,/aria-labelledby="trial-payment-cancel-title" aria-describedby="trial-payment-cancel-copy"/);
  assert.match(dialog,/<form method="dialog">/);assert.match(dialog,/no acepta términos ni ordena un cobro/);
  assert.doesNotMatch(dialog,/type="checkbox"/);
});

test('a saved selection that the server locks does not report a successful plan choice',async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(call,model)=>{
    const view=trialPurchaseFixture(model);
    if(call.method === 'PUT') {view.choice={...view.choice,planCode:'basic',revision:1};view.canSelect=false;view.canCheckout=false;}
    return reply(view);
  }});await h.login();await chooseTrial(h,'basic');await h.click('choose-trial-plan');
  const status=h.get("[data-field='trial-purchase-status']").textContent;
  assert.doesNotMatch(status,/Plan elegido|Elección actualizada/);assert.match(status,/No pagues un plan equivocado/);
  assert.equal(h.get("[data-action='contract-trial']").disabled,true);
});

for(const state of ['waiting_expiry','review_required']) test(`canCheckout() denies ${state} with an inconsistent true server flag and restores only after explicit refresh`,async()=>{
  const h=cancellationScopeHarness();let pending=true;
  h.setTransport(()=>reply(cancellablePurchase(h.model,{canCheckout:true,
    cancellation:cancellation(pending?state:'cancelled')})));
  await h.controller.refresh();assert.equal(h.controller.canCheckout(),false);
  pending=false;await flush();assert.equal(h.controller.canCheckout(),false);
  await h.controller.refresh(true);assert.equal(h.controller.canCheckout(),true);
});

test('web publication contract requires the exact cancellation API feature alongside existing trial and paid-plan capabilities',async()=>{
  const contract=JSON.parse(await readFile(new URL('../contracts/api-features.json',import.meta.url),'utf8'));
  assert.equal(contract.schema,1);
  assert.deepEqual(contract.apiFeatures,['subscription.trials.v1','subscriptions.trial-plan-purchase.v1',
    'subscriptions.paid-plan-contracts.v1','subscriptions.trial-payment-cancellation.v1','subscriptions.trial-payment-self-service.v1']);
  assert.equal(new Set(contract.apiFeatures).size,contract.apiFeatures.length);
});

for(const state of ['waiting_expiry','review_required']) for(const paymentStatus of ['expired','declined','pending'])
test(`trial payment presentation suppresses ${paymentStatus} retry during ${state} but preserves read-only consultation and refresh`,async()=>{
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment(paymentStatus)}},
    trialPurchase:(_call,model)=>reply(cancellablePurchase(model,{canCheckout:true,
      blockingReason:cancellation(state).message,cancellation:cancellation(state)}))});
  await h.login();const trialBefore=plain(h.model.trial);
  const assertPresentation=()=>{
    const action=h.get("[data-action='contract-trial']"),detail=h.get("[data-field='trial-payment']");
    assert.equal(action.hidden,true);assert.equal(action.disabled,true);
    assert.doesNotMatch(`${action.textContent} ${detail.textContent}`,/Generar nuevo enlace|Reintentar pago|Continuar pago|Puedes preparar otro|volver a Wompi|puedes continuar/);
    assert.equal(detail.textContent,'La cancelación del intento está pendiente. Consulta el detalle en «Plan que vas a contratar».');
    assert.match(detail.textContent,/Plan que vas a contratar/);
    const displayed=['trial-payment','trial-purchase-cancellation','trial-purchase-blocking','trial-purchase-status']
      .map(name=>h.get(`[data-field='${name}']`).textContent).join('\n');
    assert.equal(displayed.split(cancellation(state).message).length-1,1);
    const result=h.get("[data-action='trial-payment-result']");
    assert.equal(result.hidden,false);assert.equal(result.href,`/pago/resultado/?checkoutSessionId=${trialBefore.payment.checkoutSessionId}`);
    assert.equal(h.get("[data-action='refresh-trial-payment']").hidden,false);
    assert.equal(h.get("[data-action='refresh-trial-payment']").disabled,false);
    assert.equal(h.get("[data-action='refresh-trial-purchase']").disabled,false);
  };
  assertPresentation();await h.click('contract-trial');
  await h.click('refresh-trial-payment');assertPresentation();
  await h.click('refresh-trial-purchase');assertPresentation();
  assert.deepEqual(h.model.trial,trialBefore);assert.equal(h.navigations.length,0);
  assert.equal(h.calls.some(call=>call.url.endsWith('/trial-checkout') || call.url.endsWith('/cancel-payment')),false);
  assert.equal(h.calls.filter(call=>new URL(call.url).pathname === '/v1/me/subscription').length,2);
});

for(const [status,label,detail] of [['expired','Generar nuevo enlace de pago',/Puedes preparar otro enlace/],
  ['declined','Reintentar pago en Wompi',/Puedes volver a Wompi/],['pending','Continuar pago en Wompi',/puedes continuar/]])
test(`trial payment presentation preserves the legacy ${status} offer when optional cancellation is absent`,async()=>{
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment(status)}}});await h.login();
  const action=h.get("[data-action='contract-trial']");assert.equal(action.hidden,false);assert.equal(action.disabled,false);
  assert.equal(action.textContent,label);assert.match(h.get("[data-field='trial-payment']").textContent,detail);
  assert.equal(h.get("[data-action='trial-payment-result']").hidden,false);assert.equal(h.navigations.length,0);
});

test('verified refresh with no current order clears pending cancellation and its retired payment without opening checkout',async()=>{
  let pending=true;
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment('expired')}},
    trialPurchase:(_call,model)=>reply(pending?cancellablePurchase(model,{cancellation:cancellation('review_required')}):trialPurchaseFixture(model))});
  await h.login();assert.equal(h.get("[data-action='contract-trial']").hidden,true);
  pending=false;await h.click('refresh-trial-purchase');
  assert.equal(h.get("[data-action='contract-trial']").hidden,false);assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  assert.equal(h.get("[data-action='contract-trial']").textContent,`Contratar ${h.model.plan.name}`);
  assert.equal(h.get("[data-field='trial-payment']").textContent,'');
  assert.equal(h.get("[data-action='trial-payment-result']").hidden,true);
  assert.equal(h.get("[data-field='trial-purchase-cancellation']").textContent,'');
  assert.equal(h.calls.some(call=>call.url.endsWith('/trial-checkout')),false);assert.equal(h.navigations.length,0);
});

for(const status of ['expired','declined','pending']) test(`retired cancellation clears the old ${status} checkout through Professional selection and contract preparation`,async()=>{
  let cancelled=false,selected=false;
  const oldPayment={...payment(status),reference:'OLD-BASIC-REFERENCE'},contractChoices=[];
  const view=model=>{
    const snapshot=trialPurchaseFixture(model,{currentOrder:cancelled?null:{orderId:trialReceipt().orderId,reference:oldPayment.reference,status:'expired',expiresAt:oldPayment.expiresAt},
      canSelect:cancelled,canCheckout:cancelled,...(!selected?{cancellation:cancellation(cancelled?'cancelled':'review_required',{canRequest:!cancelled})}:{})});
    if(selected)snapshot.choice={...snapshot.choice,revision:1,planCode:'professional',planName:'Profesional',priceId:'99999999-9999-4999-8999-999999999999',amountMinor:8990000};
    return snapshot;
  };
  const newId='88888888-8888-4888-8888-888888888888',newUrl=new URL('https://checkout.wompi.co/p/');
  newUrl.searchParams.set('redirect-url',`https://web.example.invalid/pago/resultado?checkoutSessionId=${newId}`);
  const h=browser({planCode:'basic',subscription:{...trialSubscription(),trial:{...trial(),payment:oldPayment}},
    trialPurchase:(call,model)=>{if(call.method==='PUT')selected=true;return reply(view(model));},
    cancelTrialPayment:(_call,model)=>{cancelled=true;return reply(view(model));},
    beforeTrialCheckout:choice=>{contractChoices.push(plain(choice));return true;},
    trialCheckout:()=>reply({...trialReceipt(),checkoutSessionId:newId,orderId:'77777777-7777-4777-8777-777777777777',checkoutUrl:newUrl.href,amountInCents:8990000})});
  await h.login();const originalTrial=plain(h.model.trial);
  await confirmTrialCancellation(h);
  const assertRetired=()=>{
    assert.equal(h.get("[data-field='trial-payment']").textContent,'');assert.equal(h.get("[data-field='trial-payment']").hidden,true);
    assert.equal(h.get("[data-action='trial-payment-result']").hidden,true);assert.equal(h.get("[data-action='trial-payment-result']").href,undefined);
    assert.doesNotMatch(h.get("[data-action='contract-trial']").textContent,/Generar nuevo enlace|Reintentar pago|Continuar pago/);
  };
  assertRetired();await chooseTrial(h,'professional');await h.click('choose-trial-plan');assertRetired();
  await h.click('refresh-trial-purchase');assertRetired();
  assert.equal(h.get("[data-action='contract-trial']").textContent,'Contratar Profesional');assert.equal(h.get("[data-action='contract-trial']").disabled,false);
  assert.deepEqual(h.model.trial,originalTrial);assert.equal(h.model.plan.code,'basic');assert.equal(h.navigations.length,0);
  assert.equal(h.calls.filter(call=>call.url.endsWith('/trial-checkout')).length,0);assert.equal(contractChoices.length,0);
  await h.click('contract-trial');assert.equal(contractChoices[0].planCode,'professional');
  assert.deepEqual(JSON.parse(h.calls.find(call=>call.url.endsWith('/trial-checkout')).body),{subscriptionId:h.model.subscriptionId,purchaseRevision:1});
  assert.deepEqual(h.navigations,[newUrl.href]);assert.deepEqual(h.model.trial,originalTrial);
});

for(const status of ['approved','fulfilled']) test(`a no-current-order snapshot never hides ${status} financial evidence or enables another checkout`,async()=>{
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment(status)}},
    trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{currentOrder:null,cancellation:cancellation('cancelled',{canRequest:false})}))});
  await h.login();assert.match(h.get("[data-field='trial-payment']").textContent,/fue confirmado/);
  assert.equal(h.get("[data-action='trial-payment-result']").hidden,false);assert.equal(h.get("[data-action='contract-trial']").disabled,true);
  await h.click('contract-trial');assert.equal(h.calls.some(call=>call.url.endsWith('/trial-checkout')),false);assert.equal(h.navigations.length,0);
});

test('a new current order cannot resume stale payment metadata from a different reference',async()=>{
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:{...payment('expired'),reference:'OLD-RETIRED'}}},
    trialPurchase:(_call,model)=>reply(trialPurchaseFixture(model,{currentOrder:{orderId:'77777777-7777-4777-8777-777777777777',reference:'NEW-CURRENT',status:'pending_payment',expiresAt:'2099-01-01T00:00:00Z'}}))});
  await h.login();assert.equal(h.get("[data-field='trial-payment']").textContent,'');assert.equal(h.get("[data-action='trial-payment-result']").hidden,true);
  assert.doesNotMatch(h.get("[data-action='contract-trial']").textContent,/Generar nuevo enlace|Continuar pago|Reintentar pago/);
  assert.match(h.get("[data-field='trial-purchase-order']").textContent,/NEW-CURRENT/);assert.equal(h.navigations.length,0);
});

test('trial payment presentation without payment metadata still hides contracting while cancellation awaits review',async()=>{
  const h=browser({subscription:trialSubscription(),trialPurchase:(_call,model)=>reply(cancellablePurchase(model,{cancellation:cancellation('review_required')}))});
  await h.login();assert.equal(h.get("[data-action='contract-trial']").hidden,true);
  assert.equal(h.get("[data-field='trial-payment']").textContent,'La cancelación del intento está pendiente. Consulta el detalle en «Plan que vas a contratar».');
  assert.equal(h.get("[data-action='trial-payment-result']").hidden,true);
  assert.equal(h.get("[data-action='trial-payment-result']").getAttribute('href'),null);
  assert.equal(h.get("[data-action='refresh-trial-purchase']").disabled,false);
});

for(const canRequest of [true,false]) test(`review_required keeps checkout blocked and permits explicit cancellation only with server canRequest=${canRequest}`,async()=>{
  const currentOrder={orderId:trialReceipt().orderId,reference:'QA-EXPIRED-REVIEW',status:'expired',expiresAt:'2000-01-01T00:00:00Z'};
  const h=browser({subscription:{...trialSubscription(),trial:{...trial(),payment:payment('expired')}},
    trialPurchase:(_call,model)=>reply(cancellablePurchase(model,{currentOrder,canCheckout:true,
      cancellation:cancellation('review_required',{canRequest})})),
    cancelTrialPayment:(_call,model)=>reply(cancellablePurchase(model,{currentOrder,canSelect:true,canCheckout:true,
      cancellation:cancellation('cancelled',{canRequest:false})}))});
  await h.login();await h.click('refresh-trial-purchase');
  const cancel=h.get("[data-action='cancel-trial-payment']"),checkout=h.get("[data-action='contract-trial']");
  assert.equal(cancel.hidden,!canRequest);assert.equal(cancel.disabled,!canRequest);
  assert.equal(checkout.hidden,true);assert.equal(checkout.disabled,true);
  assert.equal(h.get("[data-field='trial-payment']").textContent,'La cancelación del intento está pendiente. Consulta el detalle en «Plan que vas a contratar».');
  assert.equal(cancellationCalls(h).length,0,'GET only offers another explicit cancellation; it cannot close it');
  await h.click('contract-trial');await h.click('cancel-trial-payment');
  assert.equal(h.get('#trial-payment-cancel-dialog').open,canRequest);
  assert.equal(cancellationCalls(h).length,0,'opening confirmation cannot close the cancellation');
  assert.equal(checkout.disabled,true);
  await h.click('confirm-cancel-trial-payment');
  assert.equal(cancellationCalls(h).length,canRequest?1:0);
  if(canRequest) {
    assert.deepEqual(JSON.parse(cancellationCalls(h)[0].body),{expectedOrderId:currentOrder.orderId,expectedRevision:0});
    assert.equal(checkout.hidden,false);assert.equal(checkout.disabled,false);
  } else {
    assert.equal(checkout.hidden,true);assert.equal(checkout.disabled,true);
  }
  assert.equal(h.calls.some(call=>call.url.endsWith('/trial-checkout')),false);assert.equal(h.navigations.length,0);
});
