//Requirement;
import express from "express";
import morgan from "morgan";
import routes from "./routes/index";
import passport from "passport";
import compression from "compression";
import bodyParser from "body-parser";
import fs from "fs";
import http from "http";
import path from "path";
import cors from "cors";
import cron from "node-cron";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./swagger/swagger";
// import { Server } from "socket.io"; // Import socket.io module
import securityMiddleware from "./middlewares/security";
import { secureFileServe } from "./middlewares/secureFileServe";

//Basic server config;
class AppService {
  public dbBootstraped = false;
  public esMigrated = false;
  public app: any;
  public port: any;
  public env: any;
  public server: any;
  // public io: Server | undefined; // Declare io as type Server from 'socket.io'

  constructor() {
    this.app = express();
    this.port = process.env.PORT;
    this.env = process.env.NODE_ENV;
    this.initializeApp();
    // this.initCronJobs();
  }

  public initializeApp() {
    // Enable trust proxy to get correct client IP when behind proxy/load balancer
    this.app.set("trust proxy", true);
    
    // CORS Configuration
    this.app.use(
      cors({
        origin: [
          "https://rsacrm.tvs.in",
          "https://rsacrm.uitoux.in",
          "https://project.tvs.in",
          "https://uatcrm.mytvs.in",
          "http://localhost:5173",
        ],
      })
    );

    // this.app.use(cors({ origin: "*" }));
    // this.app.use(cors({ origin: process.env.BASE_URL }));

    // SECURITY: Apply security headers FIRST
    this.app.use(securityMiddleware());

    // Logging
    this.app.use(morgan("dev"));

    // Body parsing with size limits
    this.app.use(express.json({ limit: "200mb" }));
    this.app.use(
      express.urlencoded({
        limit: "200mb",
        extended: true,
        parameterLimit: 50000,
      })
    );
    this.app.use(bodyParser.json({ limit: "200mb" }));
    this.app.use(
      bodyParser.urlencoded({
        limit: "200mb",
        extended: true,
        parameterLimit: 50000,
      })
    );

    // ============================================
    // SECURITY: Secure Static File Serving
    // ============================================

    this.app.use("/images", secureFileServe(path.join(__dirname, "../images")));
    this.app.use("/userProfiles", secureFileServe(path.join(__dirname, "../userProfiles")));
    this.app.use("/uploads", secureFileServe(path.join(__dirname, "../uploads")));
    this.app.use("/uploadAdditionalCharges", secureFileServe(path.join(__dirname, "../uploadAdditionalCharges")));
    this.app.use("/importTemplates", secureFileServe(path.join(__dirname, "../importTemplates")));
    this.app.use("/document/master", secureFileServe(path.join(__dirname, "../document/master")));
    this.app.use("/document/exports", secureFileServe(path.join(__dirname, "../document/exports")));
    this.app.use("/document/report", secureFileServe(path.join(__dirname, "../document/report")));
    this.app.use("/tdsAttachments", secureFileServe(path.join(__dirname, "../tdsAttachments")));
    this.app.use(
      "/auditLogs",
      express.static(path.join(__dirname, "../auditLogs"))
    );
    this.app.use("/logs", express.static(path.join(__dirname, "../logs")));

    // ============================================
    // ROUTES
    // ============================================

    this.app.use("/api/v1", routes);

    // ============================================
    // API Documentation
    // ============================================

    this.app.use("/api_doc", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

    // ============================================
    // SECURITY: Error Handling
    // ============================================

    // 404 handler
    this.app.use((req: any, res: any) => {
      res.status(404).json({
        success: false,
        error: "Resource not found",
      });
    });

    // Global error handler
    this.app.use((err: any, req: any, res: any, next: any) => {
      console.error("Global error:", err);

      // Don't expose error details in production
      const isDev = process.env.NODE_ENV === "development";

      res.status(err.status || 500).json({
        success: false,
        error: isDev ? err.message : "Internal server error",
        ...(isDev && { stack: err.stack }),
      });
    });
  }

  // public async initDB() {
  //   try {
  //     sequelize.sync()
  //       .then((data: any) => {
  //         this.dbBootstraped = true;
  //         console.log('connected to database')
  //       })
  //       .catch((err: any) => console.log(err))
  //   } catch (e: any) {
  //     console.log({
  //       message: e.message,
  //       stack: e.stack,
  //     })
  //     console.log('Error bootstraping the database.');
  //     this.app.set('HEALTH_STATUS', 'DB_MIGRATION_FAILED');
  //     return Promise.reject(e);
  //   }
  // }

  public async initCronJobs() {
    try {
      //   const cronJob = cron.schedule('0 0 */4 * * *', async function() {
      //     await cronJobs.syncActivities();
      //     console.log('Process running every 4 hours');
      //   });
      //   cronJob.start();
    } catch (e: any) {
      console.log({
        message: e.message,
      });
    }
  }

  public init() {
    console.log("Initializing backend-app");
    const { PORT, NODE_ENV } = process.env;

    // ENV Argument Checks
    if (!PORT || !NODE_ENV) {
      const msg =
        "Configuration Error: you must specify these ENV variables: PORT, NODE_ENV";
      console.log(msg);
      throw new Error(msg);
    }

    this.port = PORT;
    this.env = NODE_ENV;
  }

  // eslint-disable-next-line complexity

  public async start() {
    const DOCKER_HOST = "localhost";
    this.server = http.createServer(this.app);
    // this.io = new Server(this.server); // Initialize io as a new instance of Server

    this.server.listen(this.port, DOCKER_HOST, (err: any) => {
      if (err) {
        this.app.set("HEALTH_STATUS", "SERVER_LISTEN_FAILED");
        throw err;
      }

      console.log(`Server started on http://${DOCKER_HOST}:${this.port}`);
    });

    // if (!this.dbBootstraped) {
    //   await this.initDB();
    // }
    // Socket.IO logic here
    // this.io.on("connection", (socket) => {
    //   console.log("A user connected");

    //   socket.on("disconnect", () => {
    //     console.log("A user disconnected");
    //   });
    // });

    this.app.set("HEALTH_STATUS", "READY");
    console.log("Initialization successful. Service is Ready.");

    // Shutdown Hook
    process.on("SIGTERM", () => {
      this.stop();
    });
    process.on("unhandledRejection", (e: any) => {
      console.log({
        message: e.message,
        stack: e.stack,
      });
      console.log("Error due to unhandledRejection.");
    });

    console.log("backend-svc: Server started!");
    return Promise.resolve();
  }

  /**
   * Closes the connection and exits with status code 0 after 3000 ms.
   * Sets HEALTH_STATUS to SHUTTING_DOWN while in progress
   *
   * @memberof Service
   */
  public stop() {
    console.log("Starting graceful shutdown...");
    this.app.set("HEALTH_STATUS", "SHUTTING_DOWN");

    // LoadingDock.readShutdown();

    setTimeout(() => {
      this.app.close(() => {
        console.log("Shutdown Complete.");
        process.exit(0);
      });
    }, 3000);
  }

  public shouldCompress(req: any, res: any) {
    if (req.headers["x-no-compression"]) {
      // don't compress responses with this request header
      return false;
    }
    // fallback to standard filter function
    return compression.filter(req, res);
  }
}

export default AppService;
