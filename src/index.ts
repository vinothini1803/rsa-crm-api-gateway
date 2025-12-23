//Requirement;
require("dotenv").config();
import AppService from "./server";
const service = new AppService();

//Server and port connectivity;
if (
  require.main &&
  (process.env.NODE_ENV === "prod" ||
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "qc")
) {
  service.start();
} else {
  console.error("Server not started.");
}

//Port and service define;
export const port = process.env.NODE_DOCKER_PORT;
export const app = service.app;
// export const io = service.io;
