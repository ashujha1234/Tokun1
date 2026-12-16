// lib/ageGateApi.ts
//
// Client for the age endpoints (server/routes/ageGateRoutes.js).
//
// The rule these serve is written out for users in PrivacyPolicyPage section 3
// and TermsPage section 2, and enforced in server/utils/ageGate.js. Nothing is
// decided here — this file only carries answers back and forth, because a
// second copy of "is 15 old enough" on the client is a second copy that can
// disagree with the first.
//
// Like freelancerApi.ts, every call returns a result object instead of
// throwing: each caller is a form that has to render something either way.

import type { ApiResult } from "@/lib/freelancerApi";

const API_BASE = (
  (import.meta as any).env?.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

/** Why an action was refused. Mirrors the keys in utils/ageGate.js. */
export type AgeGateReason =
  | "age_not_declared"
  | "under_13"
  | "guardian_declaration_required"
  | "identity_not_verified"
  | "account_restricted"
  | "account_blocked";

/** What the server wants to happen after a date of birth is recorded. */
export type AgeGateNext = "blocked" | "guardian_declaration" | "done" | "none";

export type AgeStatus = {
  asked: boolean;
  accountState: "ADULT" | "GUARDIAN_MANAGED" | "RESTRICTED" | "BLOCKED" | null;
  guardianDeclared: boolean;
  idVerificationStatus: string;
  allowed: boolean;
  reason: AgeGateReason | null;
  message: string | null;
};

export type GuardianDeclaration = {
  guardianName: string;
  relationship: "parent" | "legal_guardian";
  disclosureAck: boolean;
  photoAck: boolean;
  taxAck: boolean;
};

/* ApiResult is reused from freelancerApi.ts rather than redeclared here. Its
   own comment explains the shape: this project compiles with `strict: false`,
   and without strictNullChecks TypeScript will not narrow a union on a boolean
   discriminant, so the tidy `{ok: true; data: T} | {ok: false; error: string}`
   does not compile at the call sites. One flat shape is the house answer to
   that, and a second copy of it would be a second thing to keep in step. */
async function request<T>(
  path: string,
  token: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(init?.headers || {}),
      },
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.success === false) {
      return {
        ok: false,
        data: undefined as unknown as T,
        status: res.status,
        error: data?.error || "request_failed",
        /* The server's own wording is preferred over anything written here.
           It is the same string the policy pages use, and two phrasings of one
           rule is how they drift apart. */
        message: data?.message || "Something went wrong. Please try again.",
      };
    }

    return { ok: true, data: data as T, status: res.status };
  } catch {
    return {
      ok: false,
      data: undefined as unknown as T,
      error: "network_error",
      message: "Couldn't reach the server. Check your connection and try again.",
    };
  }
}

/** Where this account stands, and which form (if any) it still owes. */
export function getAgeStatus(token: string) {
  return request<AgeStatus>("/api/age/status", token);
}

/**
 * Record the date of birth.
 *
 * `next` is the useful part of the answer: "done" means the action that
 * triggered this can be retried, "guardian_declaration" means there is a second
 * form to fill, "blocked" means the account is closed.
 */
export function declareDob(token: string, dob: string) {
  return request<{ state: string | null; next: AgeGateNext }>("/api/age/declare", token, {
    method: "POST",
    body: JSON.stringify({ dob }),
  });
}

/** The adult taking the account on, for a declared 13-17 date of birth. */
export function submitGuardianDeclaration(token: string, payload: GuardianDeclaration) {
  return request<{ state: string }>("/api/age/guardian", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Does this failed response mean the age gate stopped us?
 *
 * Callers use it to tell "open the age form" apart from "show an error" without
 * matching on strings at every call site.
 */
export function isAgeGateReason(error: unknown): error is AgeGateReason {
  return (
    typeof error === "string" &&
    [
      "age_not_declared",
      "under_13",
      "guardian_declaration_required",
      "identity_not_verified",
      "account_restricted",
      "account_blocked",
    ].includes(error)
  );
}

/** The two reasons a form cannot fix — the account is closed or frozen. */
export function isTerminalAgeReason(reason: AgeGateReason | null | undefined) {
  return reason === "under_13" || reason === "account_blocked" || reason === "account_restricted";
}
