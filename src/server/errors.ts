/**
 * Erreurs métier : elles portent un code stable (pour le client) et un statut
 * HTTP. Toute autre erreur est considérée comme inattendue (500, message générique).
 */
export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "BAD_REQUEST"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "INSUFFICIENT_FUNDS"
  | "DAILY_BONUS_ALREADY_CLAIMED"
  | "INVALID_INPUT"
  | "ILLEGAL_ACTION"
  | "GAME_IN_PROGRESS"
  | "GAME_FINISHED"
  | "VERSION_CONFLICT";

const STATUS: Record<AppErrorCode, number> = {
  INVALID_INPUT: 400,
  ILLEGAL_ACTION: 400,
  GAME_IN_PROGRESS: 409,
  GAME_FINISHED: 409,
  VERSION_CONFLICT: 409,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INSUFFICIENT_FUNDS: 422,
  DAILY_BONUS_ALREADY_CLAIMED: 409,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: AppErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = STATUS[code];
  }
}

export class InsufficientFundsError extends AppError {
  constructor(required: number, available?: number) {
    super("INSUFFICIENT_FUNDS", "Solde insuffisant.", { required, available });
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/** Code d'erreur Prisma (P2002 = contrainte d'unicité, P2025 = ligne introuvable…). */
export function prismaErrorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "string") return code;
  }
  return undefined;
}
