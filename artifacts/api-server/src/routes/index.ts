import { Router } from "express";
import health from "./health";
import auth from "./auth";
import professionals from "./professionals";
import services from "./services";
import clients from "./clients";
import appointments from "./appointments";
import availability from "./availability";
import inventory from "./inventory";
import settings from "./settings";
import dashboard from "./dashboard";
import gallery from "./gallery";
import storage from "./storage";
import waitingList from "./waiting-list";
import cashRegister from "./cash-register";
import reports from "./reports";
import upload from "./upload";

const router = Router();

router.use("/healthz", health);
router.use("/storage", storage);
router.use("/auth", auth);
router.use("/professionals", professionals);
router.use("/services", services);
router.use("/clients", clients);
router.use("/appointments", appointments);
router.use("/availability", availability);
router.use("/inventory", inventory);
router.use("/settings", settings);
router.use("/dashboard", dashboard);
router.use("/gallery", gallery);
router.use("/waiting-list", waitingList);
router.use("/cash-register", cashRegister);
router.use("/reports", reports);
router.use("/upload", upload);

export default router;
