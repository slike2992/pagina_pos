// Synthetic API view shared by the account/controller regression harnesses.
export const trialPurchaseFixture = (subscription, changes = {}) => ({
  subscriptionId:subscription.subscriptionId, trialPlan:{...subscription.plan},
  choice:{revision:0, planCode:subscription.plan.code, planName:subscription.plan.name,
    priceId:'00000002-1111-4111-8111-111111111111', ...subscription.price},
  canSelect:true, canCheckout:true, blockingReason:null, converted:false,
  resources:['users.max','branches.max','registers.max','items.max'].map(code => ({code, used:0, limit:10, source:'plan', fits:true})),
  currentOrder:null, ...changes,
});
