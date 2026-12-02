import type { AccountPlanCatalog } from "./account-plans";

export type TrialPurchaseChoice = Readonly<{
  revision: number; planCode: string; planName: string; priceId: string;
  amountMinor: number; currency: "COP"; billingInterval: "monthly" | "annual";
}>;
export type TrialPurchaseCancellation = Readonly<{
  state: "available" | "waiting_expiry" | "review_required" | "cancelled";
  canRequest: boolean; requestedAt: string | null; safeAfter: string | null; message: string;
  verificationAvailable?: boolean; recheckAt?: string;
}>;
export type TrialPurchase = Readonly<{
  subscriptionId: string; trialPlan: { code: string; name: string }; choice: TrialPurchaseChoice;
  canSelect: boolean; canCheckout: boolean; blockingReason: string | null; converted: boolean;
  resources: readonly { code: "users.max" | "branches.max" | "registers.max" | "items.max";
    used: number; limit: number | null; source: "plan" | "override"; fits: boolean }[];
  currentOrder: { orderId: string; reference: string; status: string; expiresAt: string } | null;
  cancellation?: TrialPurchaseCancellation;
}>;
export type TrialPurchaseContext = Readonly<{
  accessToken: string; tenantId: string; subscriptionId: string; session: object;
  trialPlanCode: string; currency: string; billingInterval: string;
}>;
const codes = new Set(["basic", "professional", "enterprise", "basic-fe", "professional-fe", "enterprise-fe"]);
const resourceNames = { "users.max": "Usuarios", "branches.max": "Sucursales", "registers.max": "Cajas", "items.max": "Ítems" };
const orderStatusLabels: Record<string, string> = {
  draft: "En preparación", pending: "Pendiente", pending_payment: "Pago pendiente",
  paid: "Pago confirmado", approved: "Pago confirmado", fulfilled: "Orden completada",
  declined: "Pago rechazado", expired: "Orden vencida", cancelled: "Pago cancelado",
  refunded: "Pago reembolsado", partially_refunded: "Pago reembolsado parcialmente",
};
const orderStatusLabel = (status: string) => Object.hasOwn(orderStatusLabels, status) ? orderStatusLabels[status] : "Estado por confirmar";
const orderExpiration = (value: string) => new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
}).format(new Date(value)) + " (hora Colombia)";
const sentence = (value: string) => /[.!?…]$/.test(value) ? value : `${value}.`;
const invalid = () => new Error("No pudimos verificar el plan que vas a contratar. Actualiza la elección antes de continuar.");
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  return value as Record<string, unknown>;
};
const text = (value: unknown, max = 200): value is string => typeof value === "string" && Boolean(value.trim()) && value.length <= max;
const uuid = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const integer = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
const instant = (value: unknown): value is string => text(value)
  && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value.slice(0, 10)).toISOString().slice(0, 10) === value.slice(0, 10);
const cancellationPending = (view: TrialPurchase) => ["waiting_expiry", "review_required"].includes(view.cancellation?.state ?? "");
const verificationConfigured = (view: TrialPurchase) => view.cancellation?.verificationAvailable !== undefined || view.cancellation?.recheckAt !== undefined;

export function readTrialPurchase(value: unknown, context: Pick<TrialPurchaseContext, "subscriptionId" | "trialPlanCode" | "currency" | "billingInterval">): TrialPurchase {
  const row = object(value), trial = object(row.trialPlan), choice = object(row.choice);
  if (!uuid(row.subscriptionId) || row.subscriptionId.toLowerCase() !== context.subscriptionId.toLowerCase()
    || trial.code !== context.trialPlanCode || !codes.has(trial.code as string) || !text(trial.name)
    || !integer(choice.revision) || !codes.has(choice.planCode as string) || !text(choice.planName) || !uuid(choice.priceId)
    || !integer(choice.amountMinor) || choice.amountMinor <= 0 || choice.currency !== "COP" || choice.currency !== context.currency
    || !["monthly", "annual"].includes(choice.billingInterval as string) || choice.billingInterval !== context.billingInterval
    || typeof row.canSelect !== "boolean" || typeof row.canCheckout !== "boolean" || typeof row.converted !== "boolean"
    || row.converted && row.canCheckout
    || !(row.blockingReason === null || text(row.blockingReason, 1000)) || !Array.isArray(row.resources) || row.resources.length !== 4) throw invalid();
  const seen = new Set<string>();
  const resources = row.resources.map(value => {
    const item = object(value);
    if (!Object.hasOwn(resourceNames, item.code as string) || seen.has(item.code as string) || !integer(item.used)
      || !(item.limit === null || integer(item.limit)) || !["plan", "override"].includes(item.source as string)
      || typeof item.fits !== "boolean" || item.fits !== (item.limit === null || item.used <= item.limit)) throw invalid();
    seen.add(item.code as string);
    return { code:item.code, used:item.used, limit:item.limit, source:item.source, fits:item.fits } as TrialPurchase["resources"][number];
  });
  let currentOrder: TrialPurchase["currentOrder"] = null;
  if (row.currentOrder !== null) {
    const order = object(row.currentOrder);
    if (!uuid(order.orderId) || !text(order.reference, 100) || !text(order.status, 100)
      || !text(order.expiresAt) || !Number.isFinite(Date.parse(order.expiresAt))) throw invalid();
    currentOrder = { orderId:order.orderId, reference:order.reference, status:order.status, expiresAt:order.expiresAt };
  }
  let cancellation: TrialPurchaseCancellation | undefined;
  if (row.cancellation !== undefined) {
    const item = object(row.cancellation);
    if (!["available", "waiting_expiry", "review_required", "cancelled"].includes(item.state as string)
      || typeof item.canRequest !== "boolean" || !text(item.message, 1000)
      || !(item.requestedAt === null || instant(item.requestedAt))
      || !(item.safeAfter === null || instant(item.safeAfter))
      || item.verificationAvailable !== undefined && typeof item.verificationAvailable !== "boolean"
      || item.recheckAt !== undefined && !instant(item.recheckAt)
      || item.verificationAvailable === true && (!item.canRequest || !["available", "review_required"].includes(item.state as string)
        || !currentOrder || !["pending_payment", "expired"].includes(currentOrder.status))
      || item.canRequest && (!currentOrder || row.converted)) throw invalid();
    cancellation = { state:item.state as TrialPurchaseCancellation["state"], canRequest:item.canRequest,
      requestedAt:item.requestedAt as string | null, safeAfter:item.safeAfter as string | null, message:item.message,
      ...(item.verificationAvailable !== undefined ? {verificationAvailable:item.verificationAvailable as boolean} : {}),
      ...(item.recheckAt !== undefined ? {recheckAt:item.recheckAt as string} : {}) };
  }
  return { subscriptionId:row.subscriptionId, trialPlan:{code:trial.code as string, name:trial.name},
    choice:{ revision:choice.revision, planCode:choice.planCode as string, planName:choice.planName,
      priceId:choice.priceId, amountMinor:choice.amountMinor, currency:"COP", billingInterval:choice.billingInterval as "monthly" | "annual" },
    canSelect:row.canSelect, canCheckout:row.canCheckout && !["waiting_expiry", "review_required"].includes(cancellation?.state ?? ""),
    blockingReason:row.blockingReason as string | null,
    converted:row.converted, resources, currentOrder, ...(cancellation ? {cancellation} : {}) };
}

export function trialPurchaseOfferMatches(offer: unknown, choice: TrialPurchaseChoice): boolean {
  if (!offer || typeof offer !== "object" || Array.isArray(offer)) return false;
  const row = offer as Record<string, unknown>;
  return ["planCode", "priceId", "amountMinor", "currency", "billingInterval"].every(key => row[key] === choice[key as keyof TrialPurchaseChoice]);
}

export function bindTrialPurchase(root: HTMLElement, options: {
  apiUrl: string; getContext: () => TrialPurchaseContext | null;
  getCatalog: () => AccountPlanCatalog | null; isBlocked: () => boolean;
  createKey: () => string;
  renderPlans: (select: HTMLSelectElement, catalog: AccountPlanCatalog, selected: string) => void;
  refreshCatalog: () => Promise<void>; onUnauthorized: () => void;
  onInvalidate: (reason?: "cancel-payment") => void; reloadContract: () => Promise<unknown>; onBusy: (busy: boolean) => void;
}) {
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const section = get("[data-section='trial-purchase']");
  const select = get<HTMLSelectElement>("#trial-purchase-plan");
  const choose = get<HTMLButtonElement>("[data-action='choose-trial-plan']");
  const refreshButton = get<HTMLButtonElement>("[data-action='refresh-trial-purchase']");
  const cancelButton = get<HTMLButtonElement>("[data-action='cancel-trial-payment']");
  const cancelDialog = get<HTMLDialogElement>("#trial-payment-cancel-dialog");
  const confirmCancel = get<HTMLButtonElement>("[data-action='confirm-cancel-trial-payment']");
  const status = get("[data-field='trial-purchase-status']");
  let generation = 0, busy = false, owner: TrialPurchaseContext | null = null;
  let view: TrialPurchase | null = null, catalogRendered: AccountPlanCatalog | null = null;
  let draft = "", draftVersion = 0, draftTouched = false;
  let attempt: { body: string; key: string } | null = null;
  const cancellationKeys = new Map<string, string>();
  let confirmation: {context:TrialPurchaseContext; version:number; orderId:string; revision:number} | null = null;
  const current = (context: TrialPurchaseContext, version = generation) => {
    const now = options.getContext();
    return version === generation && now?.accessToken === context.accessToken && now.tenantId === context.tenantId
      && now.subscriptionId === context.subscriptionId && now.session === context.session;
  };
  const state = () => owner && current(owner) ? view : null;
  const getChoice = () => state()?.choice ?? null;
  const getCurrentOrder = () => state()?.currentOrder;
  const getPendingCancellation = () => {
    const cancellation = state()?.cancellation?.state;
    return cancellation === "waiting_expiry" || cancellation === "review_required" ? cancellation : null;
  };
  const canCancel = () => {
    const next = state(), cancellation = next?.cancellation;
    return Boolean(next && cancellation?.canRequest && next.currentOrder && !next.converted &&
      (!verificationConfigured(next) || cancellation.verificationAvailable === true &&
        (!cancellation.recheckAt || Date.parse(cancellation.recheckAt) <= Date.now())));
  };
  const canCheckout = () => {
    const next = state();
    const pendingCancellation = Boolean(next && cancellationPending(next));
    return Boolean(!busy && next?.canCheckout && !pendingCancellation && !next.converted
      && next.resources.every(item => item.fits) && (!draft || draft === next.choice.planCode));
  };
  const amount = (choice: {amountMinor:number; currency:string; billingInterval:string}) =>
    `${new Intl.NumberFormat("es-CO", {style:"currency", currency:choice.currency, maximumFractionDigits:2}).format(choice.amountMinor / 100)} / ${choice.billingInterval === "annual" ? "año" : "mes"}`;
  const render = () => {
    const context = options.getContext(), next = state(), catalog = options.getCatalog();
    section.hidden = !context;
    const locked = busy || options.isBlocked();
    select.disabled = !context || locked || !next?.canSelect || next.converted || !catalog;
    choose.disabled = select.disabled || !catalog?.plans.some(plan => plan.code === draft) || draft === next?.choice.planCode;
    refreshButton.disabled = !context || locked;
    cancelButton.hidden = !context || !canCancel();
    cancelButton.disabled = locked || !canCancel();
    cancelButton.textContent = next?.cancellation?.verificationAvailable === true ? "Verificar y cancelar" : "Cancelar intento de pago";
    confirmCancel.disabled = locked || !canCancel();
    if (confirmation && (!current(confirmation.context, confirmation.version) || !canCancel()
      || next?.currentOrder?.orderId !== confirmation.orderId || next.choice.revision !== confirmation.revision)) {
      confirmation = null; cancelDialog.close();
    }
    section.setAttribute("aria-busy", String(busy));
    if (context && catalog && catalogRendered !== catalog) {
      const selected = catalog.plans.some(plan => plan.code === draft) ? draft : next?.choice.planCode ?? context.trialPlanCode;
      options.renderPlans(select, catalog, selected);
      draft = select.value; catalogRendered = catalog;
    }
    get("[data-field='trial-plan-name']").textContent = next?.trialPlan.name ?? "";
    get("[data-field='trial-purchase-choice']").textContent = next ? `${next.choice.planName} · ${amount(next.choice)}. Valor completo del plan, sin prorrateo.` : "Elección sin verificar. Actualiza antes de contratar.";
    const proposed = catalog?.plans.find(plan => plan.code === draft);
    get("[data-field='trial-purchase-preview']").textContent = proposed && next && draft !== next.choice.planCode
      ? `Precio publicado de ${proposed.name}: ${amount(proposed)}. Pulsa Elegir este plan para validar la elección y sus capacidades con el servidor.` : "";
    const blockingReason = next?.blockingReason?.trim();
    const cancellation = next?.cancellation;
    const cancellationExplainsBlock = Boolean(next && cancellation && (cancellationPending(next)
      || blockingReason && sentence(blockingReason) === sentence(cancellation.message.trim())));
    get("[data-field='trial-purchase-blocking']").textContent = cancellationExplainsBlock ? "" : next && blockingReason
      ? next.canCheckout && !next.canSelect && !next.converted && next.resources.every(item => item.fits)
        ? `No puedes cambiar la elección en este momento: ${sentence(blockingReason)} Puedes continuar el pago vigente.`
        : `Motivo indicado por el servidor: ${sentence(blockingReason)}`
      : next && !next.canCheckout ? "El servidor todavía no permite preparar el pago. Actualiza la elección para consultar su estado." : "";
    const resources = get("[data-field='trial-purchase-resources']");
    resources.replaceChildren();
    for (const item of next?.resources ?? []) {
      const li = document.createElement("li");
      li.textContent = `${resourceNames[item.code]}: ${item.used} en uso; límite ${item.limit === null ? "sin límite" : item.limit}; ${item.source === "override" ? "excepción de Control" : "capacidad del plan"}. ${item.fits ? "Compatible con el uso actual." : "El uso supera la capacidad. Revisa el caso con administración; no se elimina información."}`;
      resources.appendChild(li);
    }
    const order = next?.currentOrder;
    get("[data-field='trial-purchase-order']").textContent = order
      ? `Orden ${order.reference}: ${orderStatusLabel(order.status)}. Vencimiento ${orderExpiration(order.expiresAt)}. No se cancela al elegir otro plan; el servidor decide cuándo es seguro cambiar.` : "";
    const cancellationLabels = {available:"Disponible para solicitar", waiting_expiry:"En espera de vencimiento",
      review_required:"Requiere revisión", cancelled:"Cancelación registrada"};
    get("[data-field='trial-purchase-cancellation']").textContent = cancellation
      ? `Cancelación del intento: ${next && verificationConfigured(next) && cancellation.state !== "cancelled" ? "Verificación pendiente" : cancellationLabels[cancellation.state]}. ${sentence(cancellation.message.trim())}`
        + (cancellation.requestedAt ? ` Solicitud registrada: ${orderExpiration(cancellation.requestedAt)}.` : "")
        + (cancellation.safeAfter ? ` Fecha límite: ${orderExpiration(cancellation.safeAfter)}.` : "")
        + (cancellation.recheckAt ? ` Verificación disponible desde: ${orderExpiration(cancellation.recheckAt)}. Actualiza el estado y confirma la consulta; no se realiza automáticamente.` : "")
      : "";
  };
  const setBusy = (value: boolean) => { busy = value; options.onBusy(value); render(); };
  const reset = () => {
    generation++; busy = false; owner = null; view = null; draft = ""; draftVersion++; draftTouched = false; attempt = null; catalogRendered = null;
    cancellationKeys.clear(); confirmation = null; cancelDialog.close();
    get("[data-field='trial-payment-cancel-order']").textContent = "";
    select.replaceChildren(new Option("Consulta los planes disponibles", "")); status.textContent = "";
    options.onBusy(false); render();
  };
  const request = async (context: TrialPurchaseContext, version: number, init: RequestInit = {}, suffix = "") => {
    const response = await fetch(`${options.apiUrl}/v1/me/subscription/trial-purchase${suffix}`, { ...init,
      headers:{ authorization:`Bearer ${context.accessToken}`, accept:"application/json", ...init.headers },
      credentials:"omit", cache:"no-store", redirect:"error", referrerPolicy:"no-referrer" });
    if (!current(context, version)) return null;
    if (response.status === 401) { reset(); options.onUnauthorized(); return null; }
    const body: unknown = await response.json();
    if (!current(context, version)) return null;
    if (!response.ok) {
      const error = body && typeof body === "object" ? body as {message?:unknown; error?:{message?:unknown}} : null;
      const message = error?.error?.message ?? error?.message;
      status.textContent = text(message, 1000) ? message : "No pudimos guardar o consultar la elección. Actualiza antes de volver a intentarlo.";
      return null;
    }
    return readTrialPurchase(body, context);
  };
  const refresh = async (explicit = false) => {
    const context = options.getContext();
    if (!context || busy || options.isBlocked()) { render(); return; }
    const version = ++generation, previous = state();
    owner = context; setBusy(true);
    status.textContent = "Consultando elección, capacidades y estado del pago…";
    let reload = false;
    try {
      const next = await request(context, version);
      if (!current(context, version)) return;
      if (!next) { view = null; return; }
      reload = !previous || explicit || JSON.stringify(previous.choice) !== JSON.stringify(next.choice);
      view = next;
      if (!draftTouched) { draft = next.choice.planCode; select.value = draft; }
      if (reload) options.onInvalidate();
      status.textContent = next.converted ? "El servidor confirmó la conversión. Actualiza la suscripción para consultar el plan pagado."
        : cancellationPending(next) ? "Estado consultado."
        : !next.canSelect ? "El servidor todavía no permite cambiar el plan elegido. No pagues un plan equivocado; actualiza el estado antes de continuar."
        : "Elección actualizada. Guardarla no cambia el plan de prueba ni inicia un pago.";
      if (explicit) await options.refreshCatalog();
    } catch {
      if (current(context, version)) { view = null; status.textContent = "No pudimos verificar la elección. Revisa tu conexión y actualiza antes de continuar."; }
    } finally {
      if (current(context, version)) { setBusy(false); if (reload) await options.reloadContract(); }
    }
  };
  const save = async () => {
    const context = options.getContext(), previous = state(), catalog = options.getCatalog();
    if (!context || busy || options.isBlocked() || !previous?.canSelect || previous.converted
      || draft === previous.choice.planCode || !catalog?.plans.some(plan => plan.code === draft)) { render(); return; }
    const version = ++generation, target = draft, edit = draftVersion;
    owner = context;
    const body = JSON.stringify({targetPlanCode:target, expectedRevision:previous.choice.revision});
    if (!attempt || attempt.body !== body) attempt = {body, key:options.createKey()};
    options.onInvalidate(); setBusy(true);
    status.textContent = "Validando el plan elegido sin modificar tu suscripción de prueba…";
    let reload = false;
    try {
      const next = await request(context, version, {method:"PUT", headers:{"content-type":"application/json", "idempotency-key":attempt.key}, body});
      if (!current(context, version)) return;
      if (!next) { view = null; return; }
      if (next.choice.planCode !== target || next.choice.revision < previous.choice.revision) throw invalid();
      view = next; attempt = null; reload = true;
      if (draftVersion === edit) { draft = next.choice.planCode; draftTouched = false; select.value = draft; }
      status.textContent = next.canSelect
        ? "Plan elegido. Revisa la nueva oferta y el contrato antes de continuar al pago. Tu plan de prueba y sus fechas se conservan."
        : "El servidor todavía no permite cambiar el plan elegido. No pagues un plan equivocado; actualiza el estado antes de continuar.";
    } catch {
      if (current(context, version)) { view = null; status.textContent = "No pudimos confirmar si se guardó la elección. Actualiza su estado antes de intentarlo otra vez; no se reenvía automáticamente."; }
    } finally {
      if (current(context, version)) { setBusy(false); if (reload) await options.reloadContract(); }
    }
  };
  cancelButton.addEventListener("click", () => {
    const context = options.getContext(), next = state();
    if (!context || busy || options.isBlocked() || !canCancel() || !next?.currentOrder) { render(); return; }
    confirmation = {context, version:generation, orderId:next.currentOrder.orderId, revision:next.choice.revision};
    get("[data-field='trial-payment-cancel-order']").textContent = `Orden ${next.currentOrder.reference} · ${next.choice.planName}`;
    const verifying = next.cancellation?.verificationAvailable === true;
    get("#trial-payment-cancel-title").textContent = verifying ? "Verificar y cancelar" : "Cancelar intento de pago";
    get("#trial-payment-cancel-copy").textContent = verifying
      ? "Al confirmar, el servidor consultará Wompi por GET y sólo cerrará este intento si comprueba que no hay pagos ni transacciones en curso. Esta acción no acepta términos ni inicia un nuevo cobro o enlace. No pagues un plan equivocado."
      : "Solicitarás cancelar este intento. Esta acción no acepta términos ni ordena un cobro, y no confirma la revocación inmediata del enlace ni la ausencia de pago. No pagues un plan equivocado.";
    confirmCancel.textContent = verifying ? "Verificar y cancelar" : "Solicitar cancelación";
    if (!cancelDialog.open) cancelDialog.showModal();
  });
  get("[data-action='close-cancel-trial-payment']").addEventListener("click", () => { confirmation = null; cancelDialog.close(); });
  cancelDialog.addEventListener("close", () => { confirmation = null; });
  confirmCancel.addEventListener("click", async event => {
    event.preventDefault();
    const confirmed = confirmation, previous = state();
    if (!confirmed || !current(confirmed.context, confirmed.version) || busy || options.isBlocked() || !canCancel()
      || previous?.currentOrder?.orderId !== confirmed.orderId || previous.choice.revision !== confirmed.revision) { render(); return; }
    const context = confirmed.context, version = ++generation;
    const body = JSON.stringify({expectedOrderId:confirmed.orderId, expectedRevision:confirmed.revision});
    let key = cancellationKeys.get(body);
    if (!key) { key = options.createKey(); cancellationKeys.set(body, key); }
    confirmation = null; cancelDialog.close(); owner = context;
    options.onInvalidate("cancel-payment"); setBusy(true);
    status.textContent = previous.cancellation?.verificationAvailable === true
      ? "Consultando Wompi para verificar si puede cancelarse el intento. No se inicia un nuevo cobro…"
      : "Solicitando la cancelación del intento de pago. Espera la comprobación del servidor…";
    let reload = false;
    try {
      const next = await request(context, version, {method:"POST", headers:{"content-type":"application/json", "idempotency-key":key}, body}, "/cancel-payment");
      if (!current(context, version)) return;
      if (!next) { view = null; status.textContent += " Actualiza el estado antes de reintentar la cancelación; no pagues un plan equivocado."; return; }
      view = next; reload = true;
      status.textContent = "Estado de la solicitud consultado.";
    } catch {
      if (current(context, version)) { view = null; status.textContent = "No pudimos confirmar la cancelación del intento. Actualiza su estado antes de reintentar; no se reenvía automáticamente. No pagues un plan equivocado."; }
    } finally {
      if (current(context, version)) { setBusy(false); if (reload) await options.reloadContract(); }
    }
  });
  select.addEventListener("change", () => { draft = select.value; draftTouched = true; draftVersion++; setBusy(busy); });
  choose.addEventListener("click", save);
  refreshButton.addEventListener("click", () => refresh(true));
  section.hidden = true;
  return {reset, refresh, render, getChoice, getCurrentOrder, getPendingCancellation, canCheckout};
}
