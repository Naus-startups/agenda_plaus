import { Router, type Request, type Response } from "express";
import { authenticate } from "../../shared/middleware/authenticate";
import { authorize } from "../../shared/middleware/authorize";
import { validateQuery } from "../../shared/middleware/validate";
import { sendSuccess } from "../../shared/utils/apiResponse";
import { staffActivityQuerySchema, staffSummaryQuerySchema, type StaffActivityQuery, type StaffSummaryQuery } from "./staffActivity.schema";
import { staffActivityService } from "./staffActivity.service";

export const staffActivityRoutes = Router();

// The service also checks that the space belongs to this owner.
staffActivityRoutes.use(authenticate, authorize("OWNER"));

staffActivityRoutes.get("/", validateQuery(staffActivityQuerySchema), async (req: Request, res: Response) => {
  sendSuccess(res, await staffActivityService.list(req.user!.id, req.validatedQuery as unknown as StaffActivityQuery));
});
staffActivityRoutes.get("/summary", validateQuery(staffSummaryQuerySchema), async (req: Request, res: Response) => {
  sendSuccess(res, await staffActivityService.summary(req.user!.id, req.validatedQuery as unknown as StaffSummaryQuery));
});
