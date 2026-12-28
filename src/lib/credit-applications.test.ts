import assert from "node:assert/strict";
import test from "node:test";
import { resolveApplicantIdentity, validateApprovedConditions } from "./credit-applications";

test("matches a customer by email and links the matching client account", () => {
  const client = { id: 8, email: "person@example.com", dni: "12345678", userId: null };
  const result = resolveApplicantIdentity({
    email: " PERSON@example.com ", dni: "12.345.678", emailMatches: [client], dniMatch: client,
    account: { id: 3, email: "person@example.com", role: "cliente", dni: "12345678" },
    linkedAccountEmail: null,
  });
  assert.deepEqual(result, { clientId: 8, userId: 3, error: null });
});

test("warns and blocks approval when the email has a different saved DNI", () => {
  const result = resolveApplicantIdentity({
    email: "person@example.com", dni: "87654321",
    emailMatches: [{ id: 8, email: "person@example.com", dni: "12345678", userId: null }],
    dniMatch: null, account: null, linkedAccountEmail: null,
  });
  assert.match(result.error || "", /otro DNI/);
});

test("blocks an email when the submitted DNI belongs to another customer", () => {
  const result = resolveApplicantIdentity({
    email: "new@example.com", dni: "12345678", emailMatches: [],
    dniMatch: { id: 8, email: "old@example.com", dni: "12345678", userId: null },
    account: null, linkedAccountEmail: null,
  });
  assert.match(result.error || "", /otro correo/);
});

test("blocks approval when a customer account has a different DNI", () => {
  const result = resolveApplicantIdentity({
    email: "person@example.com", dni: "87654321", emailMatches: [], dniMatch: null,
    account: { id: 3, email: "person@example.com", role: "cliente", dni: "12345678" },
    linkedAccountEmail: null,
  });
  assert.match(result.error || "", /no coincide/);
});

test("validates adjusted amount and term against the request line snapshots", () => {
  assert.equal(validateApprovedConditions({ amount: 500, term: 12, minAmount: 100, maxAmount: 1000, minTerm: 3, maxTerm: 24 }), null);
  assert.match(validateApprovedConditions({ amount: 1500, term: 12, minAmount: 100, maxAmount: 1000, minTerm: 3, maxTerm: 24 }) || "", /importe/);
  assert.match(validateApprovedConditions({ amount: 500, term: 2, minAmount: 100, maxAmount: 1000, minTerm: 3, maxTerm: 24 }) || "", /plazo/);
});