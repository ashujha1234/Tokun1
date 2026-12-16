/**
 * The age form, in up to two steps: a date of birth, and — only when that date
 * is 13 to 17 — the guardian declaration that makes an adult the account holder.
 *
 * Opened by whatever selling action was refused, and calls onPassed() when the
 * account is clear so that action can be retried. It never decides anything
 * itself: the server answers with `next`, and this component shows whichever
 * step that names. A copy of the age bands here is a copy that can disagree
 * with server/utils/ageGate.js.
 *
 * Hand-rolled `fixed inset-0` overlay rather than a Radix Dialog, matching
 * SellerLinkedAccountForm — it sits in the same flow, opened from the same
 * places, and two overlay mechanics in one journey look like two products.
 */
import { useEffect, useState } from "react";
import {
  declareDob,
  submitGuardianDeclaration,
  isTerminalAgeReason,
  type AgeGateReason,
} from "@/lib/ageGateApi";

type Props = {
  open: boolean;
  onClose: () => void;
  token: string;
  /** Called once the account is clear to transact — the caller retries its action. */
  onPassed: () => void;
  /**
   * Why the gate refused, if the caller already knows. Lets the modal open
   * straight onto the guardian step for an account that has a date of birth on
   * file but never finished the declaration, instead of asking for the date
   * again and bouncing on `already_declared`.
   */
  reason?: AgeGateReason | null;
  /** The server's wording for a refusal a form cannot fix. */
  message?: string | null;
  /**
   * Hands off to Tokun's identity verification.
   *
   * This is the seam the identity provider plugs into, and the only one. The
   * step it belongs to is unreachable until AGE_ID_VERIFICATION_REQUIRED is
   * turned on in the server environment, so leaving it unset is correct for
   * now — the step then explains itself and points at Support instead of
   * offering a button that does nothing.
   */
  onStartIdVerification?: () => void;
};

type Step = "dob" | "guardian" | "identity" | "blocked";

/* Today, as the value attribute wants it. Stops anyone picking a date in the
   future, which the server rejects anyway — this just says so sooner. */
function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function AgeGateModal({
  open,
  onClose,
  token,
  onPassed,
  reason = null,
  message = null,
  onStartIdVerification,
}: Props) {
  const [step, setStep] = useState<Step>("dob");
  const [dob, setDob] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* Guardian step */
  const [guardianName, setGuardianName] = useState("");
  const [relationship, setRelationship] = useState<"parent" | "legal_guardian">("parent");
  const [disclosureAck, setDisclosureAck] = useState(false);
  const [photoAck, setPhotoAck] = useState(false);
  const [taxAck, setTaxAck] = useState(false);

  /* Re-derive the opening step every time it opens. Without this, a modal
     closed on the guardian step reopens there for the next account action. */
  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setError(null);
    if (isTerminalAgeReason(reason)) setStep("blocked");
    else if (reason === "guardian_declaration_required") setStep("guardian");
    /* Without this branch, an account that has already declared a date of birth
       and only owes an identity check would open on the date-of-birth step and
       bounce straight off `already_declared` — a dead end with no way out. */
    else if (reason === "identity_not_verified") setStep("identity");
    else setStep("dob");
  }, [open, reason]);

  /* The overlay covers the page but the page underneath still scrolls on a
     wheel event — the same thing SellerLinkedAccountForm documents. */
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  const submitDob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dob || busy) return;

    setBusy(true);
    setError(null);

    const res = await declareDob(token, dob);
    setBusy(false);

    if (!res.ok) {
      /* Under 13 is an outcome, not a validation error: the account is closed
         and there is nothing to correct, so it gets the final panel rather than
         a red line under the field. */
      if (res.error === "under_13") {
        setStep("blocked");
        return;
      }
      setError(res.message);
      return;
    }

    if (res.data.next === "guardian_declaration") {
      setStep("guardian");
      return;
    }
    if (res.data.next === "blocked") {
      setStep("blocked");
      return;
    }

    onPassed();
  };

  const submitGuardian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    setBusy(true);
    setError(null);

    const res = await submitGuardianDeclaration(token, {
      guardianName,
      relationship,
      disclosureAck,
      photoAck,
      taxAck,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }

    onPassed();
  };

  const allAcked = disclosureAck && photoAck && taxAck;
  const canSubmitGuardian = !busy && guardianName.trim().length > 1 && allAcked;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Age verification"
          className="w-full max-w-[480px] rounded-2xl border border-white/10 bg-[#0d0d10] p-6 shadow-2xl"
        >
          {step === "dob" && (
            <form onSubmit={submitDob}>
              <h2 className="text-white text-[20px] font-semibold">
                One thing before you can sell
              </h2>
              <p className="mt-3 text-white/65 text-[14px] leading-relaxed">
                Selling on Tokun means entering into contracts with the people who
                buy from you, so we have to know you are old enough to. We ask
                this once.
              </p>

              <label htmlFor="age-dob" className="mt-6 block text-[13px] text-white/80">
                Date of birth
              </label>
              <input
                id="age-dob"
                type="date"
                required
                max={todayIso()}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-2 w-full h-[46px] rounded-[8px] bg-[#0F1520] border border-[#282C42] px-3 text-white focus:border-[#7D4DFF]/60 outline-none"
              />

              {error && <p className="mt-3 text-[13px] text-red-400">{error}</p>}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-[44px] rounded-[8px] border border-white/20 text-white text-[14px] hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!dob || busy}
                  className="flex-1 h-[44px] rounded-[8px] text-white text-[14px] font-semibold disabled:opacity-40 bg-gradient-to-r from-[#7D4DFF] via-[#A24BFF] to-[#FF2CC3]"
                >
                  {busy ? "Saving..." : "Continue"}
                </button>
              </div>
            </form>
          )}

          {step === "guardian" && (
            <form onSubmit={submitGuardian}>
              <h2 className="text-white text-[20px] font-semibold">
                This account needs a parent or guardian
              </h2>
              <p className="mt-3 text-white/65 text-[14px] leading-relaxed">
                Work by someone aged 13 to 17 can be sold on Tokun, but the
                account has to be owned and managed by their parent or legal
                guardian. The adult is the account holder and is the party to
                every sale made from it.
              </p>
              <p className="mt-3 text-white/50 text-[13px] leading-relaxed">
                If you are the parent or guardian, fill this in. If you are not,
                stop here and pass this to them.
              </p>

              <label htmlFor="guardian-name" className="mt-6 block text-[13px] text-white/80">
                Parent or guardian's full name
              </label>
              <input
                id="guardian-name"
                type="text"
                required
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="mt-2 w-full h-[46px] rounded-[8px] bg-[#0F1520] border border-[#282C42] px-3 text-white focus:border-[#7D4DFF]/60 outline-none"
              />

              <fieldset className="mt-4">
                <legend className="text-[13px] text-white/80">I am the</legend>
                <div className="mt-2 flex gap-3">
                  {([
                    ["parent", "Parent"],
                    ["legal_guardian", "Legal guardian"],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRelationship(value)}
                      className={`flex-1 h-[40px] rounded-[8px] border text-[13px] transition-colors ${
                        relationship === value
                          ? "border-[#7D4DFF] bg-[#7D4DFF]/15 text-white"
                          : "border-[#282C42] text-white/70 hover:bg-white/5"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="mt-5 space-y-3">
                {([
                  [
                    disclosureAck,
                    setDisclosureAck,
                    "I understand the public profile and every listing will say the work is done by a minor under my supervision.",
                  ],
                  [photoAck, setPhotoAck, "The profile photo will not show the minor."],
                  [
                    taxAck,
                    setTaxAck,
                    "The identity and tax details on this account will be mine, not the minor's.",
                  ],
                ] as const).map(([checked, set, label], i) => (
                  <label key={i} className="flex gap-3 text-[13px] text-white/70 leading-relaxed cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => set(e.target.checked)}
                      className="mt-[3px] h-4 w-4 shrink-0 accent-[#7D4DFF]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              {error && <p className="mt-3 text-[13px] text-red-400">{error}</p>}

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-[44px] rounded-[8px] border border-white/20 text-white text-[14px] hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmitGuardian}
                  className="flex-1 h-[44px] rounded-[8px] text-white text-[14px] font-semibold disabled:opacity-40 bg-gradient-to-r from-[#7D4DFF] via-[#A24BFF] to-[#FF2CC3]"
                >
                  {busy ? "Saving..." : "Confirm"}
                </button>
              </div>
            </form>
          )}

          {step === "identity" && (
            <div>
              <h2 className="text-white text-[20px] font-semibold">
                Verify your identity to start selling
              </h2>
              <p className="mt-3 text-white/65 text-[14px] leading-relaxed">
                {message ||
                  "Before your first listing goes live we need to confirm who you are. You'll need a government ID in the account holder's own name."}
              </p>
              <p className="mt-3 text-white/50 text-[13px] leading-relaxed">
                We ask for this once, and before the longer payout form — so you
                are not asked for a document after filling everything else in.
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 h-[44px] rounded-[8px] border border-white/20 text-white text-[14px] hover:bg-white/5"
                >
                  Cancel
                </button>
                {onStartIdVerification ? (
                  <button
                    type="button"
                    onClick={onStartIdVerification}
                    className="flex-1 h-[44px] rounded-[8px] text-white text-[14px] font-semibold bg-gradient-to-r from-[#7D4DFF] via-[#A24BFF] to-[#FF2CC3]"
                  >
                    Verify identity
                  </button>
                ) : (
                  /* No provider wired up yet. Showing a dead button would be
                     worse than saying so — this state is only reachable if the
                     server flag was turned on before the provider shipped. */
                  <a
                    href="/support"
                    className="flex-1 h-[44px] rounded-[8px] border border-white/20 text-white text-[14px] flex items-center justify-center hover:bg-white/5"
                  >
                    Contact Support
                  </a>
                )}
              </div>
            </div>
          )}

          {step === "blocked" && (
            <div>
              <h2 className="text-white text-[20px] font-semibold">
                This account can't be used for selling
              </h2>
              <p className="mt-3 text-white/65 text-[14px] leading-relaxed">
                {message ||
                  "Tokun cannot be used by anyone under 13. If you think this is a mistake, contact Support."}
              </p>
              <a
                href="/support"
                className="mt-5 inline-block text-[14px] text-[#2F80FF] hover:underline"
              >
                Contact Support
              </a>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 w-full h-[44px] rounded-[8px] border border-white/20 text-white text-[14px] hover:bg-white/5"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
