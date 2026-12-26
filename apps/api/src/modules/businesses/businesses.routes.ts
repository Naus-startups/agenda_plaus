import { Router } from "express";
import { imageUpload as upload } from "../../shared/middleware/upload";
import { authenticate, optionalAuthenticate } from "../../shared/middleware/authenticate";
import { authorize } from "../../shared/middleware/authorize";
import { byUser, rateLimit } from "../../shared/middleware/rateLimit";
import { validate, validateQuery } from "../../shared/middleware/validate";
import { turnstile } from "../../shared/turnstile";
import { businessesController } from "./businesses.controller";
import { createBusinessSchema, getBusinessQuerySchema, listBusinessesQuerySchema, setBusinessHoursSchema, updateBusinessSchema } from "./businesses.schema";

export const businessesRoutes = Router();

// Public, but a signed-in user without coordinates on the request gets distances from
// their last saved position (see withStoredLocation).
businessesRoutes.get("/", optionalAuthenticate, validateQuery(listBusinessesQuerySchema), businessesController.list);
// These must come before /:id, or "mine"/"localities" would be parsed as an :id.
businessesRoutes.get("/mine", authenticate, businessesController.listMine);
businessesRoutes.get("/localities", businessesController.listLocalities);
businessesRoutes.get("/:id", optionalAuthenticate, validateQuery(getBusinessQuerySchema), businessesController.getById);
businessesRoutes.get("/:id/hours", businessesController.getHours);

// An OWNER adds another space freely. A CUSTOMER becomes an OWNER here, the same step as
// signing up with a space, so it needs the same check (`turnstileToken`), whoever is calling:
// a plain sign-up through the API needs none, and would otherwise be the way around it. The
// other roles are refused by the service. Sign-ups in the dashboard don't come through here:
// their space is created when the email is confirmed (or by Google's sign-up).
const createLimit = rateLimit("create-business", { windowMs: 60 * 60_000, max: 10, key: byUser });
const createCheck = turnstile("create-business", { when: (req) => req.user?.role === "CUSTOMER", ifUnavailable: "refuse" });
businessesRoutes.post("/", authenticate, authorize("OWNER", "CUSTOMER"), createLimit, createCheck, validate(createBusinessSchema), businessesController.create);
businessesRoutes.patch("/:id", authenticate, authorize("OWNER"), validate(updateBusinessSchema), businessesController.update);
businessesRoutes.post("/:id/logo", authenticate, authorize("OWNER"), upload.single("file"), businessesController.uploadLogo);
businessesRoutes.put("/:id/hours", authenticate, authorize("OWNER"), validate(setBusinessHoursSchema), businessesController.setHours);
businessesRoutes.delete("/:id", authenticate, authorize("OWNER"), businessesController.remove);
