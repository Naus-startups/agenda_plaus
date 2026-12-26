import { z } from "zod";
import {
  appleAuthSchema,
  changeUnverifiedEmailSchema,
  checkResetLinkSchema,
  confirmEmailSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  googleMobileExchangeSchema,
  googleMobileStartSchema,
  googleUrlQuerySchema,
  loginSchema,
  pendingVerificationSchema,
  refreshSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
} from "../../modules/auth/auth.schema";
import { commonErrors, registry, successResponse, bearerAuth, authErrors } from "../registry";
import { authTokensSchema, loginResponseSchema, registerResponseSchema, userSchema } from "../schemas";

registry.registerPath({
  method: "post",
  path: "/auth/register",
  tags: ["Auth"],
  summary: "Criar conta (cliente)",
  description:
    "A conta fica por verificar e sem sessão: a API envia um e-mail com um código de 6 dígitos, válido durante 10 minutos. Com `company` e `category` (registo no painel), o espaço é criado quando o e-mail for confirmado. `turnstileToken` (Cloudflare Turnstile) é obrigatório no registo pelo painel e em qualquer registo com `company`.",
  request: { body: { content: { "application/json": { schema: registerSchema } } } },
  responses: {
    201: successResponse(registerResponseSchema, "Conta criada, e-mail por verificar"),
    ...commonErrors,
    403: { description: "TURNSTILE_REQUIRED ou TURNSTILE_FAILED" },
    503: { description: "TURNSTILE_UNAVAILABLE" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/login",
  tags: ["Auth"],
  summary: "Autenticar com email e senha",
  request: { body: { content: { "application/json": { schema: loginSchema } } } },
  responses: {
    200: successResponse(loginResponseSchema, "Autenticado"),
    ...commonErrors,
    401: authErrors[401],
    403: { description: "E-mail por verificar (EMAIL_NOT_VERIFIED, com `error.details.verificationToken`) ou, depois de várias falhas no painel, TURNSTILE_REQUIRED / TURNSTILE_FAILED" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/email-verification/confirm",
  tags: ["Auth"],
  summary: "Confirmar o e-mail com o código recebido",
  description:
    "`email` e `code` (6 dígitos, 5 tentativas por código). Um endereço sem conta recebe a mesma resposta que um código errado. `token` serve só os links enviados antes de haver códigos.",
  request: { body: { content: { "application/json": { schema: confirmEmailSchema } } } },
  responses: {
    200: successResponse(z.object({ emailVerified: z.literal(true), role: z.string(), loginEnabled: z.boolean() })),
    400: { description: "VERIFICATION_CODE_INVALID, VERIFICATION_CODE_USED ou VERIFICATION_CODE_EXPIRED (com `token`: VERIFICATION_TOKEN_*)" },
    429: { description: "RATE_LIMITED ou, só com `verificationToken`, VERIFICATION_ATTEMPTS_EXCEEDED" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/email-verification/status",
  tags: ["Auth"],
  summary: "Estado real de uma verificação pendente",
  request: { body: { content: { "application/json": { schema: pendingVerificationSchema } } } },
  responses: {
    200: successResponse(z.object({ emailVerified: z.boolean(), email: z.string().nullable(), canChangeEmail: z.boolean(), codeExpiresIn: z.number().nullable(), resendAvailableIn: z.number() })),
    ...commonErrors,
    401: { description: "VERIFICATION_SESSION_INVALID" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/email-verification/resend",
  tags: ["Auth"],
  summary: "Pedir outro e-mail de verificação",
  description:
    "Com `verificationToken`, diz se o e-mail foi enviado. Só com `email`, a resposta (202) é sempre a mesma, exista ou não a conta.",
  request: { body: { content: { "application/json": { schema: resendVerificationSchema } } } },
  responses: {
    200: successResponse(z.object({ emailVerified: z.boolean(), sent: z.boolean() })),
    202: { description: "Pedido por endereço recebido" },
    ...commonErrors,
    429: { description: "VERIFICATION_RECENTLY_SENT, VERIFICATION_SEND_LIMIT ou RATE_LIMITED" },
    502: { description: "EMAIL_SEND_FAILED" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/email-verification/change-email",
  tags: ["Auth"],
  summary: "Corrigir o e-mail de uma conta ainda por verificar (pede a palavra-passe)",
  request: { body: { content: { "application/json": { schema: changeUnverifiedEmailSchema } } } },
  responses: {
    200: successResponse(z.object({ email: z.string(), emailSent: z.boolean() })),
    ...commonErrors,
    403: { description: "Conta de funcionário (EMPLOYEE_EMAIL_CHANGE_FORBIDDEN)" },
    409: { description: "EMAIL_ALREADY_REGISTERED ou EMAIL_ALREADY_VERIFIED" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/password-reset/request",
  tags: ["Auth"],
  summary: "Pedir o link para escolher uma nova palavra-passe",
  description: "Só envia se o e-mail tiver conta. O link é válido durante 60 minutos e só serve uma vez.",
  request: { body: { content: { "application/json": { schema: forgotPasswordSchema } } } },
  responses: {
    200: successResponse(z.object({ message: z.string() }), "E-mail enviado"),
    ...commonErrors,
    404: { description: "EMAIL_NOT_REGISTERED" },
    429: { description: "RESET_RECENTLY_SENT ou RATE_LIMITED" },
    502: { description: "EMAIL_SEND_FAILED" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/password-reset/check",
  tags: ["Auth"],
  summary: "Saber se o link recebido ainda serve, sem o gastar",
  request: { body: { content: { "application/json": { schema: checkResetLinkSchema } } } },
  responses: {
    200: successResponse(z.object({ valid: z.literal(true) })),
    400: { description: "RESET_TOKEN_INVALID, RESET_TOKEN_USED ou RESET_TOKEN_EXPIRED" },
    429: { description: "RATE_LIMITED" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/password-reset/confirm",
  tags: ["Auth"],
  summary: "Definir a nova palavra-passe com o token do link recebido",
  description: "Termina todas as sessões da conta e não inicia nenhuma. O e-mail fica verificado, porque o link chegou a essa caixa de entrada.",
  request: { body: { content: { "application/json": { schema: resetPasswordSchema } } } },
  responses: {
    200: successResponse(z.object({ passwordReset: z.literal(true), role: z.string() })),
    400: { description: "RESET_TOKEN_INVALID, RESET_TOKEN_USED, RESET_TOKEN_EXPIRED ou VALIDATION_ERROR" },
    429: { description: "RATE_LIMITED" },
  },
});

registry.registerPath({
  method: "get",
  path: "/auth/google/url",
  tags: ["Auth"],
  summary: "Endereço da Google para escolher a conta (login com Google do painel)",
  description:
    "O painel redireciona o browser para o `url` devolvido. `redirectUri` tem de ser `<origem do painel>/api/auth/google/callback` e estar autorizado no cliente OAuth da Google Cloud.",
  request: { query: googleUrlQuerySchema },
  responses: {
    200: successResponse(z.object({ url: z.string().url() })),
    ...commonErrors,
    503: { description: "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET não configurados (GOOGLE_NOT_CONFIGURED)" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/google",
  tags: ["Auth"],
  summary: "Autenticar ou criar conta com o código devolvido pela Google",
  description:
    "`mode: login` só entra numa conta já existente com o mesmo email (SOCIAL_NOT_REGISTERED caso contrário). `mode: register` cria o dono e o seu espaço (`company` e `category` obrigatórios; EMAIL_ALREADY_REGISTERED se o email já existir).",
  request: { body: { content: { "application/json": { schema: googleAuthSchema } } } },
  responses: {
    200: successResponse(loginResponseSchema, "Autenticado"),
    ...commonErrors,
    401: authErrors[401],
    409: { description: "Email já registado (EMAIL_ALREADY_REGISTERED)" },
    503: { description: "Login com Google não configurado (GOOGLE_NOT_CONFIGURED)" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/google/mobile/start",
  tags: ["Auth"],
  summary: "App: iniciar o login/registo com Google",
  description:
    "Devolve o `url` a abrir no browser do telemóvel e um `verifier` que a app guarda. A Google devolve o browser a `/auth/google/mobile/callback`, que o reencaminha para `returnUrl` com `?handoff=…` (ou `?error=CÓDIGO`). A app troca o handoff por uma sessão em `/auth/google/mobile/exchange`.",
  request: { body: { content: { "application/json": { schema: googleMobileStartSchema } } } },
  responses: {
    200: successResponse(z.object({ url: z.string().url(), verifier: z.string() })),
    ...commonErrors,
    503: { description: "Login com Google não configurado (GOOGLE_NOT_CONFIGURED)" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/google/mobile/exchange",
  tags: ["Auth"],
  summary: "App: trocar o handoff do login com Google por uma sessão",
  request: { body: { content: { "application/json": { schema: googleMobileExchangeSchema } } } },
  responses: {
    200: successResponse(loginResponseSchema, "Autenticado"),
    ...commonErrors,
    401: authErrors[401],
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/apple",
  tags: ["Auth"],
  summary: "App (iOS): autenticar ou criar conta com o identityToken da Apple",
  description:
    "`mode: login` só entra numa conta já existente com o mesmo email (SOCIAL_NOT_REGISTERED caso contrário); `mode: register` cria uma conta de cliente (EMAIL_ALREADY_REGISTERED se já existir).",
  request: { body: { content: { "application/json": { schema: appleAuthSchema } } } },
  responses: {
    200: successResponse(loginResponseSchema, "Autenticado"),
    ...commonErrors,
    401: authErrors[401],
    409: { description: "Email já registado (EMAIL_ALREADY_REGISTERED)" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/apple/mobile/start",
  tags: ["Auth"],
  summary: "App (Android): iniciar o login/registo com Apple pelo browser",
  description:
    "Igual a `/auth/google/mobile/start`, com a página da Apple. Precisa de `APPLE_SERVICE_ID`. A Apple devolve o browser (form POST) a `/auth/apple/mobile/callback`; a app troca o handoff em `/auth/apple/mobile/exchange`.",
  request: { body: { content: { "application/json": { schema: googleMobileStartSchema } } } },
  responses: {
    200: successResponse(z.object({ url: z.string().url(), verifier: z.string() })),
    ...commonErrors,
    503: { description: "Login com Apple não configurado (APPLE_NOT_CONFIGURED)" },
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/apple/mobile/exchange",
  tags: ["Auth"],
  summary: "App (Android): trocar o handoff do login com Apple por uma sessão",
  request: { body: { content: { "application/json": { schema: googleMobileExchangeSchema } } } },
  responses: {
    200: successResponse(loginResponseSchema, "Autenticado"),
    ...commonErrors,
    401: authErrors[401],
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/refresh",
  tags: ["Auth"],
  summary: "Trocar um refresh token válido por um novo par de tokens",
  request: { body: { content: { "application/json": { schema: refreshSchema } } } },
  responses: {
    200: successResponse(authTokensSchema, "Novo par de tokens"),
    ...commonErrors,
    401: authErrors[401],
  },
});

registry.registerPath({
  method: "post",
  path: "/auth/logout",
  tags: ["Auth"],
  summary: "Terminar sessão",
  security: bearerAuth,
  responses: {
    200: successResponse(z.object({}).openapi({ description: "Vazio" })),
    ...authErrors,
  },
});

registry.registerPath({
  method: "get",
  path: "/auth/me",
  tags: ["Auth"],
  summary: "Dados do utilizador autenticado",
  security: bearerAuth,
  responses: {
    200: successResponse(userSchema),
    ...authErrors,
  },
});
