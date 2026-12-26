import type { Request, Response } from "express";
import { sendSuccess } from "../../shared/utils/apiResponse";
import type { CheckResetLinkInput, ForgotPasswordInput, ResetPasswordInput } from "./auth.schema";
import { passwordResetService } from "./passwordReset.service";

export const passwordResetController = {
  async request(req: Request, res: Response) {
    await passwordResetService.request((req.body as ForgotPasswordInput).email);
    sendSuccess(res, { message: "Enviámos o link para o teu e-mail. Se não o encontrares, vê também a pasta de spam." });
  },

  async check(req: Request, res: Response) {
    await passwordResetService.check((req.body as CheckResetLinkInput).token);
    sendSuccess(res, { valid: true });
  },

  async confirm(req: Request, res: Response) {
    sendSuccess(res, await passwordResetService.confirm(req.body as ResetPasswordInput));
  },
};
