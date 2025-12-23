import { Router } from "express";
import passport from "passport";
import axios from "axios";
import authMiddleware from "../middlewares/auth.middleware";
import userProfileImage from "../middlewares/userProfileImageUpload.middleware";
import fs from "fs";
import path from "path";
import masterImportMiddleware from "../middlewares/masterImportMiddleware";
import config from "../config/config.json";
import Utils from "../lib/utils";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { uploadRateLimiter } from "../middlewares/uploadRateLimiter";
const router = Router();

//API with endpoint
const userServiceUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.user}`;
const userServiceBaseUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}`;
const endpoint = config.userService.endpoint;

//User Master API Endpoint;
const userServiceMasterUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.userMaster}`;
const userServiceMasterEndpoint = config.userService.endpoint.master;

//API with endpoint (Master);
const masterService = `${config.MasterService.host}:${config.MasterService.port}/${config.MasterService.version}/${config.MasterService.serviceAccess.master}`;
const endpointMaster = config.MasterService.endpoint;

//API with endpoint (Case Service);
const caseServiceUrl = `${config.caseService.host}:${config.caseService.port}/${config.caseService.version}/${config.caseService.serviceAccess.case}`;
const caseServiceEndpoint = config.caseService.endpoint;

const headers = {
  "app-id": config.userService["app-id"],
  "api-key": config.userService["api-key"],
};

const loginLimiter = new RateLimiterMemory({
  points: 5, // 5 attempts
  duration: 120, // per 2 minute
});

//All user service endpoint's;
router.get("/auth/validate", authMiddleware, async (req: any, res: any) => {
  try {
    res.json({
      success: true,
      message: "Valid token",
    });
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//New user testing endpoint;
router.post("/test", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${config.userService.host}:${config.userService.port}/${config.userService.version}/`,
      {
        headers: headers,
      }
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//New User add endpoint;
router.post("/register", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.register}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//User login endpoint;
router.post("/login", async (req: any, res: any) => {
  try {
    const data: any = req.body;

    // Forward client IP to User-Service
    const clientIP = req.ip ||
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.headers['x-real-ip'] ||
      req.connection?.remoteAddress ||
      req.socket?.remoteAddress;

    const requestHeaders: any = {};
    if (clientIP) {
      requestHeaders['x-forwarded-for'] = clientIP;
      requestHeaders['x-real-ip'] = clientIP;
      requestHeaders['x-client-ip'] = clientIP;
    }

    const response = await axios.post(
      `${userServiceUrl}/${endpoint.login}`,
      data,
      { headers: requestHeaders }
    );
    if (response.data.success && response.data.user.profileName) {
      const profilePath = path.join(
        "./userProfiles",
        response.data.user.profileName
      );
      const fileExists = await fileExistsAsync(profilePath);
      if (!fileExists) {
        response.data.user.profileName = null;
      }
    }

    if (!response.data.success) {
      await loginLimiter.consume(data.username);
    } else {
      await loginLimiter.delete(data.username);
    }

    if (response.data.success) {
      const userObjectTokenDetails = Utils.issueJWT(response.data.user);

      const finalResponse = {
        success: true,
        expiresIn: response.data.expiresIn,
        token: response.data.token,
        userObjectTokenExpiresIn: userObjectTokenDetails.expires,
        userObjectToken: userObjectTokenDetails.token,
      };

      //Generate cookie token only for web portal
      if (data?.srcFrom == "web") {
        res.cookie("token", response.data.token, {
          httpOnly: true,
          secure: true,
          sameSite: "strict",
          path: "/",
        });
      }

      res.json(finalResponse);
    } else {
      res.json(response.data);
    }
  } catch (error: any) {
    if (error.msBeforeNext) {
      return res.status(200).json({
        success: false,
        error: `Too many failed login attempts. Try again in ${Math.ceil(
          error.msBeforeNext / 1000
        )} seconds.`,
      });
    }

    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/getAuthToken", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.getAuthToken}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//User change password endpoint;
router.post("/changePassword", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.changePassword}`,
      data
    );

    if (response.data.success) {
      const userObjectTokenDetails = Utils.issueJWT(response.data.user);

      const finalResponse = {
        success: true,
        expiresIn: response.data.expiresIn,
        token: response.data.token,
        userObjectTokenExpiresIn: userObjectTokenDetails.expires,
        userObjectToken: userObjectTokenDetails.token,
      };

      //Generate cookie token only for web portal
      if (data?.srcFrom == "web") {
        res.cookie("token", response.data.token, {
          httpOnly: true,
          secure: true,
          sameSite: "strict",
          path: "/",
        });
      }

      res.json(finalResponse);
    } else {
      res.json(response.data);
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Get All user's;
router.get("/allUsers", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, userTypeId, l2AgentOnly, callCenterId } = req.query;

    //Main URL;
    let url = `${userServiceUrl}/${endpoint.getAllUser}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (userTypeId) {
      url += `userTypeId=${userTypeId}&`;
    }
    if (l2AgentOnly) {
      url += `l2AgentOnly=${l2AgentOnly}&`;
    }
    if (callCenterId) {
      url += `callCenterId=${callCenterId}&`;
    }
    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Get User by id;
router.post("/getUser", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.getUser}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Get Entity User;
router.post("/getEntityUser", authMiddleware, async (req: any, res: any) => {
  try {
    const { userTypeId, entityId } = req.body;
    const response = await axios.get(
      `${userServiceUrl}/${endpoint.getEntityUser}?userTypeId=${userTypeId}&entityId=${entityId}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Update User By Id;
router.post("/update", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.update}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//user forgot password endpoint;
router.post("/forgotPassword", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.forgotPassword}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//user reset password endpoint;
router.post("/resetPassword", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.resetPassword}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//User change password endpoint;
router.post("/change-password", async (req: any, res: any) => {
  try {
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.updatePassword}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json({
      success: error.response.success,
      code: error.code,
      error: error.message,
      data: error.response.data,
    });
  }
});

//User logout endpoint;
router.post("/logout", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.logout}`,
      data
    );

    //Clear cookie token and firebase token only for web portal
    if (data?.srcFrom == "web") {
      res.clearCookie("token", {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
      });

      res.clearCookie("firebaseToken", {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
      });
    }

    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/getAllRoles", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.query;
    const response = await axios.post(
      `${userServiceBaseUrl}/${endpoint.getAllRoles}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//list the all role user service endpoint;
router.get("/listRoles", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.query;
    const response = await axios.post(
      `${userServiceBaseUrl}/${endpoint.listRole}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/role/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { roleId } = req.query;
    const response = await axios.get(
      `${userServiceBaseUrl}/${endpoint.roleGetFormData}?roleId=${roleId}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/role/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceBaseUrl}/${endpoint.saveRole}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/role/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceBaseUrl}/${endpoint.deleteRole}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/role/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceBaseUrl}/${endpoint.updateRoleStatus}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//create new role (User) service endpoint;
router.post("/addRole", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.addRole}`,
      req?.body,
      {
        headers: headers,
      }
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//list all role (User) service endpoint;
router.post("/listPermissions", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.listPermissions}`,
      req?.body,
      {
        headers: headers,
      }
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${userServiceBaseUrl}/${endpoint.getAllSeeder}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/permission", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${userServiceBaseUrl}/${endpoint.getAllSeeder}/permission`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/regionalManagerCreation", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${userServiceBaseUrl}/${endpoint.getAllSeeder}/regionalManager`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/userData", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${userServiceBaseUrl}/${endpoint.getAllSeeder}/userData`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/seeder/nationalAndZonalManagerMapping",
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${userServiceBaseUrl}/${endpoint.getAllSeeder}/nationalAndZonalManagerMapping`
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/permissionRole", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${userServiceBaseUrl}/${endpoint.getAllSeeder}/permissionRole`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/sendLoginCredentialMailToUser", async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${userServiceUrl}/${endpoint.sendLoginCredentialMailToUser}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//BACKEND PURPOSE WILL NOT BE USED IN THE FRONTEND
router.get("/generatePassword", async (req: any, res: any) => {
  try {
    const { username } = req.query;
    const response = await axios.get(
      `${userServiceUrl}/${endpoint.generatePassword}?username=${username}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//USER MASTER---------------CRUD;

//Get User List
router.post("/getList", authMiddleware, async (req: any, res: any) => {
  try {
    console.log(req.body);
    const { limit, offset, search, apiType, roleId } = req.body;

    let url = `${userServiceMasterUrl}/${userServiceMasterEndpoint.getList}?`;

    if (search) {
      url += `search=${search}&`;
    }
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (roleId) {
      url += `roleId=${roleId}&`;
    }

    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }

    const response: any = await axios.get(url);
    // CHECK PROFILE EXIST OR NOT
    if (apiType == "list" && response.data.success) {
      response.data.data.rows.forEach(async (user: any) => {
        if (user.profileName) {
          const profilePath = path.join("./userProfiles", user.profileName);
          const fileExists = await fileExistsAsync(profilePath);
          if (!fileExists) {
            user.profileName = null;
          }
        }
      });
    }
    res.status(200).json(response.data);
  } catch (error: any) {
    console.log(error);
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { userId } = req.query;
    const response = await axios.get(
      `${userServiceMasterUrl}/${userServiceMasterEndpoint.getFormData}?userId=${userId}`
    );
    // CHECK PROFILE EXIST OR NOT
    if (
      response.data.success &&
      response.data.data.user &&
      response.data.data.user.profileName
    ) {
      const profileName = response.data.data.user.profileName;
      const profilePath = path.join("./userProfiles", profileName);
      const fileExists = await fileExistsAsync(profilePath);
      if (!fileExists) {
        response.data.data.user.profileName = null;
      }
    }
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/save",
  authMiddleware,
  uploadRateLimiter,
  userProfileImage,
  async (req: any, res: any) => {
    const file: any = req.file; //User Profile (Optional)
    try {
      // const file: any = req.file; //User Profile (Optional)
      const userId = req.authUserId; //Login User Id;
      const data = req.body; //data

      if (file) {
        data.profileName = file.filename;
      }

      //NEW
      if (!data.userId) {
        data.createdById = userId;
      } else {
        data.updatedById = userId;
      }

      const response: any = await axios.post(
        `${userServiceMasterUrl}/${userServiceMasterEndpoint.save}`,
        data
      );

      if (response.data) {
        //FAILED DUE TO VALIDATION ERRORS
        if (!response.data.success) {
          //Remove user profile from path
          if (file) {
            const userProfileName = file.filename;
            const userProfilePath = path.join(
              "./userProfiles",
              userProfileName
            );
            Utils.removeFileFromPath(userProfilePath);
          }
        } else {
          //SUCCESS
          if (file) {
            //Remove user existing profile from path
            const userExistingProfileName = data.existingProfileName;
            if (userExistingProfileName) {
              const userExistingProfilePath = path.join(
                "./userProfiles",
                userExistingProfileName
              );
              Utils.removeFileFromPath(userExistingProfilePath);
            }
          }
        }
      }

      res.status(200).json(response.data);
    } catch (error: any) {
      if (file) {
        const userProfilePath = path.join("./userProfiles", file.filename);
        Utils.removeFileFromPath(userProfilePath);
      }

      res.status(error.response.status).json(error.response.data);
    }
  }
);

//User Status Active/Inactive API;
router.post("/updateStatus", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    //INACTIVE
    if (data.status == 0) {
      data.updatedById = userId;
      data.deletedById = userId;
    } else {
      //ACTIVE
      data.updatedById = userId;
      data.deletedById = null;
    }
    const response: any = await axios.put(
      `${userServiceMasterUrl}/${userServiceMasterEndpoint.updateStatus}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Multiple User Delete API;
router.post("/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.put(
      `${userServiceMasterUrl}/${userServiceMasterEndpoint.delete}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//User data Import;
router.post(
  "/userImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response = await axios.post(
        `${userServiceMasterUrl}/${userServiceMasterEndpoint.userImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );

      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/user/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `user_error_data_${dateFormatted}.xlsx`
          );

          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          return filePath;
        };

        if (response.data.success) {
          const { success, message, errorReportBuffer } = response.data;

          const errorFilePath = errorReportBuffer
            ? await handleReport(errorReportBuffer)
            : undefined;

          // return res.status(200).json({ success, message, errorFilePath });
          if (response.data.message == "No user created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: errorFilePath,
            });
          } else {
            return res.status(200).json({ success, message, errorFilePath });
          }
        }
      };

      const handleError = async () => {
        // const dir = "./document/master/user/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }

        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `user_error_data_${dateFormatted}.xlsx`
        // );

        // await fs.promises.writeFile(filePath, buffer);

        return res.status(200).json({
          success: response.data.success,
          // message: response.data.message,
          error: response.data.error,
          // errorFilePath: filePath,
        });
      };

      return response.data.success
        ? await handleSuccess()
        : await handleError();
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//User data Export;
router.post("/userExportMaster", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;

    let url = `${userServiceMasterUrl}/${userServiceMasterEndpoint.userExport}?`;

    if (format) {
      url += `format=${format}&`;
    }
    if (startDate) {
      url += `startDate=${startDate}&`;
    }

    if (endDate) {
      url += `endDate=${endDate}&`;
    }

    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }
    //Redirect the master Dealer service API;
    const response: any = await axios.get(url);
    if (response.data.success) {
      const dir = "./document/master/user/export";

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const buffer = Buffer.from(response.data.data.data);
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");
      const filePath = path.join(
        dir,
        `user_data_${dateFormatted}.${response.data.format}`
      );

      await fs.promises.writeFile(filePath, new Uint8Array(buffer));

      //In here you getting error report link also (If Error in Excel)
      res.status(200).json({
        success: response.data.success,
        message: response.data.message,
        path: filePath,
      });
    } else {
      //If It In Case You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
      res.status(200).json({
        success: response.data.success,
        message: response.data.message,
        error: response.data.error,
      });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/getUsersByRole", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${userServiceMasterUrl}/${userServiceMasterEndpoint.getUsersByRole}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Get FCM token;
router.post("/updateFcmToken", authMiddleware, async (req: any, res: any) => {
  try {
    const data = {
      ...req.body,
      id: req.authUserId // Use authenticated user ID from Bearer token
    };
    const response: any = await axios.post(
      `${userServiceUrl}/${endpoint.updateFcmToken}`,
      data
    );

    //Generate cookie fire base token only for web portal
    if (data?.srcFrom == "web" && response.data.success) {
      res.cookie("firebaseToken", data.fcm_token, {
        httpOnly: true,
        secure: true,
        sameSite: "strict",
        path: "/",
      });
    }

    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/attendance/startShift",
  authMiddleware,
  uploadRateLimiter,
  userProfileImage,
  async (req: any, res: any) => {
    const file: any = req.file;
    try {
      const data = req.body;
      data.routeOrigin = "user";
      const validateResponse = await axios.post(
        `${masterService}/${endpointMaster.attendanceValidateShift}`,
        data
      );
      if (!validateResponse.data.success) {
        Utils.logErrorToFile(
          `${userServiceUrl}/${endpoint.attendanceStartShift}`,
          data,
          validateResponse.data,
          req.authUserId
        );

        if (file) {
          const userSelfiePath = path.join("./userProfiles", file.filename);
          Utils.removeFileFromPath(userSelfiePath);
        }
        res.status(200).json(validateResponse.data);
      }

      data.maximumShiftHourInSeconds =
        validateResponse.data.data.maximumShiftHourInSeconds;
      // data.maxTimeInSecsToAllowShiftSubmit =
      //   validateResponse.data.data.maxTimeInSecsToAllowShiftSubmit;
      data.file = file;
      const attendanceResponse = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceStartShift}`,
        data
      );
      if (attendanceResponse.data.success == false) {
        Utils.logErrorToFile(
          `${userServiceUrl}/${endpoint.attendanceStartShift}`,
          data,
          attendanceResponse.data,
          req.authUserId
        );
      } else if (attendanceResponse.data.success == true) {
        Utils.logAuditToFile(
          `${userServiceUrl}/${endpoint.attendanceStartShift}`,
          data,
          attendanceResponse.data,
          req.authUserId
        );
      }
      if (!attendanceResponse.data.success && file) {
        const userSelfieName = file.filename;
        const userSelfiePath = path.join("./userProfiles", userSelfieName);
        Utils.removeFileFromPath(userSelfiePath);
      }
      res.status(200).json(attendanceResponse.data);
    } catch (error: any) {
      if (file) {
        const userSelfieName = file.filename;
        const userSelfiePath = path.join("./userProfiles", userSelfieName);
        Utils.removeFileFromPath(userSelfiePath);
      }
      Utils.logErrorToFile(
        `${userServiceUrl}/${endpoint.attendanceStartShift}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/vehicleChange",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const validateMasterDataResponse = await axios.post(
        `${masterService}/${endpointMaster.attendanceValidateVehicleChange}`,
        data
      );
      if (!validateMasterDataResponse.data.success) {
        res.status(200).json(validateMasterDataResponse.data);
      }

      const attendanceVehicleChangeResponse = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceVehicleChange}`,
        data
      );
      res.status(200).json(attendanceVehicleChangeResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/extendShift",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceExtendShift}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/endShift",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceEndShift}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/recentShift",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceRecentShift}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/checkOwnPatrolVehicleActiveShift",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.checkOwnPatrolVehicleActiveShift}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

router.post("/attendance/autoEndShift", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.attendanceAutoEndShift}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//This is for mobile app google play console purpose
router.post("/appDeleteAccount", async (req: any, res: any) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Request saved successfully",
    });
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/attendance/autoStartShift", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.attendanceAutoStartShift}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/attendance/shiftEndReminder", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.attendanceShiftEndReminder}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/updateUserStatus", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${userServiceUrl}/${endpoint.updateUserStatus}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/autoEndBreaksExceedingLimits", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${userServiceUrl}/autoEndBreaksExceedingLimits`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
  }
});

router.post(
  "/attendance/technician/calendar",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceTechnicianCalendar}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/allTechnicians/calendar",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const authUserData = req.authUserData;
      const managerRoleIds = [6, 11, 12];
      if (!managerRoleIds.includes(authUserData.roleId)) {
        return res.status(200).json({
          success: false,
          error: "Manager not found",
        });
      }

      if (authUserData.regionalManagers.length == 0) {
        return res.status(200).json({
          success: false,
          error: "Regional manager not found",
        });
      }

      const rmIds = authUserData.regionalManagers.map(
        (regionalManager: any) => regionalManager.id
      );

      //FETCH COCO TECHNICIANS
      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getTechnicians}`,
        {
          rmIds: rmIds,
        }
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }
      const technicianIds = masterResponse.data.data.map(
        (technician: any) => technician.id
      );

      data.technicianIds = technicianIds;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.attendanceAllTechniciansCalendar}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//check user exist with id & role;
router.post(
  "/checkUserWithRole",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.checkUserWithRole}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getUsersByManagerRole",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${userServiceMasterUrl}/${userServiceMasterEndpoint.getUsersByManagerRole}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/getUserStatus", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${userServiceUrl}/${endpoint.getUserStatus}`,
      data
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post("/seeder/userPasswordUpdate", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${userServiceBaseUrl}/${endpoint.getAllSeeder}/userPasswordUpdate`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/generateLoginOtp", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.generateLoginOtp}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

function fileExistsAsync(filePath: string): Promise<boolean> {
  return new Promise((resolve) => {
    fs.access(filePath, fs.constants.F_OK, (err) => {
      if (err) {
        resolve(false); // File does not exist
      } else {
        resolve(true); // File exists
      }
    });
  });
}

//User Skill Import;
router.post(
  "/userSkillImport",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${userServiceMasterUrl}/${userServiceMasterEndpoint.userSkillImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/userSkill/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `userSkill_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No User Skill created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              path: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              path: filePath,
            });
          }
        } else {
          return res.status(200).json({
            success: response.data.success,
            message: response.data.message,
          });
        }
      } else {
        return res.status(200).json({
          success: response.data.success,
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/userSkillExport", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;
    let url = `${userServiceMasterUrl}/${userServiceMasterEndpoint.userSkillExport}?`;

    if (format) {
      url += `format=${format}&`;
    }
    if (startDate) {
      url += `startDate=${startDate}&`;
    }
    if (endDate) {
      url += `endDate=${endDate}&`;
    }
    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }

    const response: any = await axios.get(url);
    if (response.data.success) {
      const dir = "./document/master/userSkill/export";
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (format === "csv") {
        const buffer = Buffer.from(response.data.data.data);
        const userSkillFilePath = path.join(
          dir,
          `user_skill_data_${dateFormatted}.csv`
        );
        await fs.promises.writeFile(userSkillFilePath, new Uint8Array(buffer));

        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          path: userSkillFilePath,
        });
      } else {
        const buffer = Buffer.from(response.data.data.data);
        const filePath = path.join(
          dir,
          `user_skill_data_${dateFormatted}.${response.data.format}`
        );

        await fs.promises.writeFile(filePath, new Uint8Array(buffer));
        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          path: filePath,
        });
      }
    } else {
      res.status(200).json(response.data);
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Map View Filters
router.post("/mapViewFilters/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.mapViewFilters.save}`,
      data,
      { headers }
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
  }
});

router.get("/mapViewFilters/get", authMiddleware, async (req: any, res: any) => {
  try {
    const params: any = req.query;
    const response = await axios.get(
      `${userServiceUrl}/${endpoint.mapViewFilters.get}`,
      {
        params,
        headers,
      }
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
  }
});

router.post("/mapViewFilters/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.mapViewFilters.delete}`,
      data,
      { headers }
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
  }
});

//Export router;
export default router;
