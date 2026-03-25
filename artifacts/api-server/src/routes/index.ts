import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import fieldsRouter from "./fields";
import bookingsRouter from "./bookings";
import penaltiesRouter from "./penalties";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/fields", fieldsRouter);
router.use("/bookings", bookingsRouter);
router.use("/penalties", penaltiesRouter);
router.use("/admin", adminRouter);

export default router;
