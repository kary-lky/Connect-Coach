/**
 * Domain error carrying an i18n key under the `errors` namespace.
 * Services throw these; server actions convert them into user-facing messages.
 */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status = 400,
  ) {
    super(code);
    this.name = "AppError";
  }
}

export type ErrorCode =
  | "unauthorized"
  | "forbidden"
  | "notFound"
  | "invalidInput"
  | "rateLimited"
  | "invalidCredentials"
  | "accountLocked"
  | "accountFrozen"
  | "emailTaken"
  | "slotUnavailable"
  | "slotFull"
  | "slotInPast"
  | "alreadyBooked"
  | "insufficientCredits"
  | "coachNotApproved"
  | "cannotBookSelf"
  | "bookingNotCancellable"
  | "bookingNotCompletable"
  | "alreadyReviewed"
  | "alreadyProcessed"
  | "insufficientEarnings"
  | "invalidFile"
  | "fileTooLarge"
  | "profileIncomplete"
  | "tokenInvalid"
  | "slotOverlap"
  | "wrongPassword";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: ErrorCode; fieldErrors?: Record<string, string[]> };
