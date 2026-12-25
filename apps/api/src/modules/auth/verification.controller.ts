import type { Request, Response } from "express";
import { sendSuccess } from "../../shared/utils/apiResponse";
import type { ChangeUnverifiedEmailInput, ConfirmEmailInput, PendingVerificationInput, ResendVerificationInput } from "./auth.schema";
import { verificationService } from "./verification.service";

export const verificationController = {
  async confirm(req: Request, res: Response) {
    sendSuccess(res, await verificationService.confirm((req.body as ConfirmEmailInput).token));
  },

  async status(req: Request, res: Response) {
    sendSuccess(res, await verificationService.status((req.body as PendingVerificationInput).verificationToken));
  },

  async resend(req: Request, res: Response) {
    const body = req.body as ResendVerificationInput;
    if ("verificationToken" in body) {
      sendSuccess(res, await verificationService.resend(body.verificationToken));
      return;
    }
    verificationService.resendByEmail(body.email);
    sendSuccess(res, { message: "Se existir uma conta por verificar com este endereço, vais receber um e-mail dentro de instantes." }, 202);
  },

  async changeEmail(req: Request, res: Response) {
    sendSuccess(res, await verificationService.changeEmail(req.body as ChangeUnverifiedEmailInput));
  },
};
