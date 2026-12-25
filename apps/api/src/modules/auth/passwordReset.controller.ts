import type { Request, Response } from "express";
import { sendSuccess } from "../../shared/utils/apiResponse";
import type { ForgotPasswordInput, ResetPasswordInput } from "./auth.schema";
import { passwordResetService } from "./passwordReset.service";

export const passwordResetController = {
  request(req: Request, res: Response) {
    passwordResetService.request((req.body as ForgotPasswordInput).email);
    sendSuccess(res, { message: "Se existir uma conta com este endereço, vais receber um e-mail dentro de instantes." }, 202);
  },

  async confirm(req: Request, res: Response) {
    sendSuccess(res, await passwordResetService.confirm(req.body as ResetPasswordInput));
  },
};
