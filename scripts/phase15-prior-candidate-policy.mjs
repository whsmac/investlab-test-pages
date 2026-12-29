// Prior reconciliation outcomes permitted to publish a normal candidate batch.
export const priorStatusAllowsAdvance=status=>['not-configured','no-unresolved-prior-candidates','exact-readback-required'].includes(status);
