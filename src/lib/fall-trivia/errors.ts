export class GameError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "GameError";
    this.status = status;
  }
}

export function isGameError(error: unknown): error is GameError {
  if (error instanceof GameError) return true;
  if (!(error instanceof Error) || error.name !== "GameError") return false;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number";
}
