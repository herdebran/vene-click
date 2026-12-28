import assert from "node:assert/strict";
import test from "node:test";
import { allocatePayment } from "./payments";

test("forgiveness is applied before payment, which settles penalty before base", () => {
  const allocations = allocatePayment(50, [{
    installmentId: 1, total: 100, basePaid: 0,
    penaltyAccrued: 20, penaltyPaid: 3, penaltyForgiven: 2,
  }], 1, 5);
  assert.deepEqual(allocations, [{
    installmentId: 1, amount: 50, installmentApplied: 40,
    penaltyApplied: 10, penaltyForgiven: 5,
  }]);
});

test("excess payment advances to following installments in order", () => {
  const allocations = allocatePayment(30, [
    { installmentId: 1, total: 100, basePaid: 90, penaltyAccrued: 5, penaltyPaid: 0, penaltyForgiven: 0 },
    { installmentId: 2, total: 100, basePaid: 0, penaltyAccrued: 0, penaltyPaid: 0, penaltyForgiven: 0 },
  ], 1, 0);
  assert.deepEqual(allocations, [
    { installmentId: 1, amount: 15, installmentApplied: 10, penaltyApplied: 5, penaltyForgiven: 0 },
    { installmentId: 2, amount: 15, installmentApplied: 15, penaltyApplied: 0, penaltyForgiven: 0 },
  ]);
});

test("rejects forgiveness above the pending penalty", () => {
  assert.throws(() => allocatePayment(1, [{
    installmentId: 1, total: 100, basePaid: 0,
    penaltyAccrued: 5, penaltyPaid: 2, penaltyForgiven: 1,
  }], 1, 3), /perdón supera/);
});

test("rejects payment beyond all provided balances", () => {
  assert.throws(() => allocatePayment(101, [{
    installmentId: 1, total: 100, basePaid: 0,
    penaltyAccrued: 0, penaltyPaid: 0, penaltyForgiven: 0,
  }], 1, 0), /supera el saldo/);
});

test("rejects amounts that round below one cent", () => {
  assert.throws(() => allocatePayment(0.001, [{
    installmentId: 1, total: 100, basePaid: 0,
    penaltyAccrued: 0, penaltyPaid: 0, penaltyForgiven: 0,
  }], 1, 0), /pago o un perdón/);
});