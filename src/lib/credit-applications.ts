export type ExistingApplicantClient = {
  id: number;
  email: string;
  dni: string;
  userId: number | null;
};

export type ApplicantAccount = {
  id: number;
  email: string;
  role: string;
  dni: string | null;
};

export type ApplicantIdentityResolution = {
  clientId: number | null;
  userId: number | null;
  error: string | null;
};

export function normalizeApplicantEmail(email: string) {
  return email.trim().toLowerCase();
}

export function normalizeApplicantDni(dni: string) {
  return dni.trim().toUpperCase().replace(/[\s.-]/g, "");
}

export function resolveApplicantIdentity(input: {
  email: string;
  dni: string;
  emailMatches: ExistingApplicantClient[];
  dniMatch: ExistingApplicantClient | null;
  account: ApplicantAccount | null;
  linkedAccountEmail: string | null;
}): ApplicantIdentityResolution {
  const email = normalizeApplicantEmail(input.email);
  const dni = normalizeApplicantDni(input.dni);
  const applicantUserId = input.account?.role === "cliente" ? input.account.id : null;

  if (input.emailMatches.length > 1) {
    return { clientId: null, userId: null, error: "Hay varias fichas de cliente con ese correo; corregí los datos antes de aprobar." };
  }
  if (applicantUserId && input.account?.dni && normalizeApplicantDni(input.account.dni) !== dni) {
    return { clientId: null, userId: null, error: "El DNI no coincide con el de la cuenta asociada al correo. Corregí el DNI antes de aprobar." };
  }

  const clientByEmail = input.emailMatches[0] ?? null;
  if (clientByEmail && normalizeApplicantDni(clientByEmail.dni) !== dni) {
    return { clientId: null, userId: null, error: "El correo ya está asociado a un cliente con otro DNI. Corregí el DNI antes de aprobar." };
  }
  if (clientByEmail?.userId && applicantUserId && clientByEmail.userId !== applicantUserId) {
    return { clientId: null, userId: null, error: "El correo está vinculado a otra cuenta. Corregí los datos antes de aprobar." };
  }
  if (clientByEmail?.userId && input.linkedAccountEmail && normalizeApplicantEmail(input.linkedAccountEmail) !== email) {
    return { clientId: null, userId: null, error: "El correo está vinculado a otra cuenta. Corregí los datos antes de aprobar." };
  }
  if (!clientByEmail && input.dniMatch && normalizeApplicantEmail(input.dniMatch.email) !== email) {
    return { clientId: null, userId: null, error: "El DNI ya está asociado a otro correo. Corregí los datos antes de aprobar." };
  }

  return {
    clientId: clientByEmail?.id ?? null,
    userId: clientByEmail?.userId ?? applicantUserId,
    error: null,
  };
}

export function validateApprovedConditions(input: {
  amount: number;
  term: number;
  minAmount: number;
  maxAmount: number;
  minTerm: number;
  maxTerm: number;
}) {
  if (!Number.isFinite(input.amount) || input.amount < input.minAmount || input.amount > input.maxAmount) {
    return "El importe aprobado debe respetar los límites de la línea.";
  }
  if (!Number.isInteger(input.term) || input.term < input.minTerm || input.term > input.maxTerm) {
    return "El plazo aprobado debe respetar los límites de la línea.";
  }
  return null;
}