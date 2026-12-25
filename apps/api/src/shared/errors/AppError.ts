export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  // Sent to the client next to the code; only for what it needs to act on the error.
  readonly details?: Record<string, unknown>;

  constructor(code: string, message: string, statusCode: number, details?: Record<string, unknown>) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, code = "VALIDATION_ERROR") {
    super(code, message, 400);
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Credenciais inválidas.", code = "AUTHENTICATION_ERROR") {
    super(code, message, 401);
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "Não tem permissão para esta ação.", code = "AUTHORIZATION_ERROR") {
    super(code, message, 403);
  }
}

export const EMAIL_NOT_VERIFIED_MESSAGE =
  "O teu endereço de e-mail ainda não foi verificado. Enviámos uma mensagem para a tua caixa de entrada. Verifica o teu e-mail para continuares.";

export class EmailNotVerifiedError extends AppError {
  constructor(details?: { verificationToken: string }) {
    super("EMAIL_NOT_VERIFIED", EMAIL_NOT_VERIFIED_MESSAGE, 403, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado.", code = "NOT_FOUND") {
    super(code, message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = "CONFLICT") {
    super(code, message, 409);
  }
}
