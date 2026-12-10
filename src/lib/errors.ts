import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = "BAD_REQUEST") {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function jsonError(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.statusCode }
    );
  }

  if (err instanceof ZodError) {
    const first = err.issues[0];
    const message = first
      ? `${first.path.join(".") || "input"}: ${first.message}`
      : "Validation failed";
    return NextResponse.json(
      { error: message, code: "VALIDATION_ERROR", issues: err.issues },
      { status: 400 }
    );
  }

  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred";
  console.error("[API Error]", err);
  return NextResponse.json(
    {
      error:
        process.env.NODE_ENV === "production"
          ? "Internal server error"
          : message,
      code: "INTERNAL_ERROR",
    },
    { status: 500 }
  );
}
