//Requirement file;
import bodyParser from "body-parser";
import { Router } from "express";
const router = Router();
const jsonParser = bodyParser.json({ limit: "50mb" });
import { user, master, cases, report } from "./masterRoutes";
import buddyApp from "./buddyApp";

//API Gateway working conformation API
router.get("/", (req: any, res: any, next: any) => {
  res.status(200).send({
    status: true,
    message: "Welcome to the API Gateway Service!",
  });
  return;
});

//All service URL point;
router.use("/user", jsonParser, user);
router.use("/master", jsonParser, master);
router.use("/case", jsonParser, cases);
router.use("/report", jsonParser, report);
router.use("/buddyApp", jsonParser, buddyApp);

//Export router endpoint;
export default router;
