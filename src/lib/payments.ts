import { round2 } from "./finance";

export type InstallmentPaymentBalance = {
  installmentId: number;
  total: number;
  basePaid: number;
  penaltyAccrued: number;
  penaltyPaid: number;
  penaltyForgiven: number;
};

export type InstallmentPaymentAllocation = {
  installmentId: number;
  amount: number;
  installmentApplied: number;
  penaltyApplied: number;
  penaltyForgiven: number;
};

export function allocatePayment(
  amount: number,
  balances: InstallmentPaymentBalance[],
  forgiveInstallmentId: number,
  penaltyForgiven: number,
) {
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(penaltyForgiven) || penaltyForgiven < 0) {
    throw new RangeError("Pago y perdón deben ser importes válidos no negativos");
  }
  const normalizedAmount = round2(amount);
  const normalizedForgiveness = round2(penaltyForgiven);
  if (normalizedAmount === 0 && normalizedForgiveness === 0) {
    throw new RangeError("Ingresá un pago o un perdón de punitorios");
  }

  let remainingPayment = normalizedAmount;
  let forgivenessApplied = false;
  const allocations: InstallmentPaymentAllocation[] = [];

  for (const balance of balances) {
    const penaltyOutstanding = round2(Math.max(0, balance.penaltyAccrued - balance.penaltyPaid - balance.penaltyForgiven));
    let forgiven = 0;
    if (balance.installmentId === forgiveInstallmentId && normalizedForgiveness > 0) {
      if (normalizedForgiveness > penaltyOutstanding) throw new RangeError("El perdón supera los punitorios pendientes de la cuota");
      forgiven = normalizedForgiveness;
      forgivenessApplied = true;
    }

    const penaltyDue = round2(penaltyOutstanding - forgiven);
    const penaltyApplied = round2(Math.min(remainingPayment, penaltyDue));
    remainingPayment = round2(remainingPayment - penaltyApplied);
    const baseOutstanding = round2(Math.max(0, balance.total - balance.basePaid));
    const installmentApplied = round2(Math.min(remainingPayment, baseOutstanding));
    remainingPayment = round2(remainingPayment - installmentApplied);
    const allocatedAmount = round2(penaltyApplied + installmentApplied);

    if (allocatedAmount > 0 || forgiven > 0) {
      allocations.push({
        installmentId: balance.installmentId,
        amount: allocatedAmount,
        installmentApplied,
        penaltyApplied,
        penaltyForgiven: forgiven,
      });
    }
  }

  if (normalizedForgiveness > 0 && !forgivenessApplied) {
    throw new RangeError("No se encontró la cuota seleccionada para perdonar punitorios");
  }
  if (remainingPayment > 0) throw new RangeError("El pago supera el saldo total de las cuotas seleccionadas");
  return allocations;
}