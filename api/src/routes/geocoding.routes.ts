import { Router } from "express";

import { reverseGeocode } from "../controllers/geocoding.controller.js";

export const geocodingRouter = Router();

geocodingRouter.post(
  "/reverse",
  reverseGeocode,
);
