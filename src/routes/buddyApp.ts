import { Router } from "express";
import axios from "axios";
import authMiddleware from "../middlewares/auth.middleware";
import config from "../config/config.json";
import Utils from "../lib/utils";
import path from "path";
import userProfileImage from "../middlewares/userProfileImageUpload.middleware";
import { uploadRateLimiter } from "../middlewares/uploadRateLimiter";
import uploadMiddleware from "../middlewares/upload.middleware";

const router = Router();

//API with endpoint
const userServiceUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.user}`;
const userServiceBaseUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}`;
const endpoint = config.userService.endpoint;

//API with endpoint (Case Service)
const caseServiceUrl = `${config.caseService.host}:${config.caseService.port}/${config.caseService.version}/${config.caseService.serviceAccess.case}`;
const caseServiceEndpoint = config.caseService.endpoint;

//API with endpoint (Master Service)
const masterService = `${config.MasterService.host}:${config.MasterService.port}/${config.MasterService.version}/${config.MasterService.serviceAccess.master}`;
const masterEndpoint = config.MasterService.endpoint;

const headers = {
  "app-id": config.userService["app-id"],
  "api-key": config.userService["api-key"],
};

// Send OTP for Login
router.post("/sendOtp", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.buddyApp.sendOtp}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

// Verify OTP for Login
router.post("/verifyOtp", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.buddyApp.verifyOtp}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

// Resend OTP for Login
router.post("/resendOtp", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.buddyApp.resendOtp}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

// Logout
router.post("/logout", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    // Add authenticated user ID to the request
    data.userId = req.authUserId;
    const response = await axios.post(
      `${userServiceUrl}/${endpoint.buddyApp.logout}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

// Get Work Status
router.get("/getTechnicianWorkStatus", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${masterService}/${masterEndpoint.buddyApp.getWorkStatus}`
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

// Update Work Status
router.put("/updateTechnicianWorkStatus", authMiddleware, async (req: any, res: any) => {
  try {
    req.body.updatedById = req.authUserId;
    const response = await axios.put(
      `${masterService}/${masterEndpoint.buddyApp.updateWorkStatus}`,
      req.body
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

router.post(
  "/asp/captureLocation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.post(
        `${masterService}/${masterEndpoint.asps.captureLocation}`,
        req.body
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${masterEndpoint.asps.captureLocation}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${masterEndpoint.asps.captureLocation}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${masterEndpoint.asps.captureLocation}`,
        req.body,
        error.response?.data || error.message,
        req.authUserId
      );
      return res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

// Live Location Tracking (Background - Every 30 seconds or when crossing 100 meters)
router.post("/saveTechnicianActivityLiveLocation", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${caseServiceUrl}/${caseServiceEndpoint.case.createActivityAspLiveLocations}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

// Mechanic Current Location Tracking (Background - Every 5 minutes)
router.post("/mechanicCurrentLocation", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${caseServiceUrl}/${caseServiceEndpoint.buddyApp.mechanicCurrentLocation}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
});

router.post(
  "/attendance/formData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      // Add routeOrigin to identify this request is from buddyApp route
      const requestBody = {
        ...req.body,
        routeOrigin: "buddyApp",
      };
      const response = await axios.post(
        `${masterService}/${masterEndpoint.attendanceFormData}`,
        requestBody
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${masterEndpoint.attendanceFormData}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${masterEndpoint.attendanceFormData}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${masterEndpoint.attendanceFormData}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/getCocoVehicles",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.post(
        `${masterService}/${masterEndpoint.attendanceGetCocoVehicles}`,
        req.body
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${masterEndpoint.attendanceGetCocoVehicles}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${masterEndpoint.attendanceGetCocoVehicles}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${masterEndpoint.attendanceGetCocoVehicles}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/startShift",
  authMiddleware,
  uploadRateLimiter,
  userProfileImage,
  async (req: any, res: any) => {
    const file: any = req.file;
    try {
      const data = req.body;
      data.routeOrigin = "buddyApp";
      const validateResponse = await axios.post(
        `${masterService}/${masterEndpoint.attendanceValidateShift}`,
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

router.get(
  "/attendance/checkShiftStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.userId = req.authUserId;
      const response = await axios.post(
        `${userServiceUrl}/${endpoint.checkAttendanceShiftStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${userServiceUrl}/${endpoint.checkAttendanceShiftStatus}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${userServiceUrl}/${endpoint.checkAttendanceShiftStatus}`,
          data,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${userServiceUrl}/${endpoint.checkAttendanceShiftStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

//ASP Activity List
router.post(
  "/asp/activities/list",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.userTypeId = req.authUserData.userTypeId;
      data.entityId = req.authUserData.entityId;
      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivitiesListBuddyApp}`,
        data,
      });
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }
      if (response?.data?.data?.count > 0) {
        const masterResponse: any = await axios({
          method: "post",
          url: `${masterService}/${masterEndpoint.getAspActivitiesDataBuddyApp}`,
          data: {
            rows: response.data.data.rows,
            type: data.type, // Pass type parameter to Master Service
          },
        });
        return res.status(200).json({
          success: true,
          message: "Activity list fetched successfully",
          data: {
            count: response.data.data.count,
            rows: masterResponse.data.data,
          },
        });
      } else {
        return res.status(200).json({
          success: false,
          error: "No data found",
        });
      }
    } catch (error: any) {
      if (error.response) {
        res.status(error.response.status).json(error.response.data);
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  }
);

//activity-data
router.post(
  "/asp/activityData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "get",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityDataBuddyApp}`,
        data,
      });
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }
      const masterResponse: any = await axios({
        method: "post",
        url: `${masterService}/${masterEndpoint.getAspActivitiesDataBuddyApp}/detail`,
        data: {
          ...response.data.data,
        },
      });
      return res.status(200).json({
        success: true,
        message: "Activity details fetched successfully",
        data: masterResponse.data.data,
      });
    } catch (error: any) {
      if (error.response) {
        res.status(error.response.status).json(error.response.data);
      } else {
        res.status(500).json({ message: 'Internal server error' });
      }
    }
  }
);

//Get ASP Activity Reject Reason list endpoint;
router.get(
  "/aspActivityRejectReason",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${masterEndpoint.aspActivityRejectReasons.getAllAspActivityRejectReasons}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }
      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Reject Service Request with Reason
router.put(
  "/asp/activity/reject",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityReject}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityReject}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityReject}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityReject}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/slaViolateReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, roleId, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${masterEndpoint.slaViolateReason.getList}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (roleId) {
        url += `roleId=${roleId}&`;
      }
      if (id) {
        url += `id=${id}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }

      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);

      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Accept Service Request
router.put(
  "/asp/activity/accept",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      data.authUserId = req.authUserId;
      // Add routeOrigin to identify this request is from buddyApp route
      data.routeOrigin = "buddyApp";
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAccept}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAccept}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAccept}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAccept}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get ASP Activity Cancel Reason list endpoint;
router.get(
  "/aspActivityCancelReason",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${masterEndpoint.aspActivityCancelReasons.getAllAspActivityCancelReasons}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }
      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Cancel Service Request
router.put(
  "/asp/activity/cancel",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      data.authUserId = req.authUserId;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.activityCancelledReasonUpdate}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityCancelledReasonUpdate}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityCancelledReasonUpdate}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityCancelledReasonUpdate}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// ASP MECHANIC ROUTES
router.get("/aspMechanic/list", authMiddleware, async (req: any, res: any) => {
  try {
    const {
      limit,
      offset,
      apiType,
      search,
      status,
      aspTypeId,
      aspId,
      performanceId,
      priorityId,
      cityId,
      locationCapturedViaId,
      dynamicTypeId,
      financeAdminAspId,
    } = req.query;

    let url = `${masterService}/${masterEndpoint.aspMechanics.list}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (search) {
      url += `search=${search}&`;
    }
    if (status) {
      url += `status=${status}&`;
    }
    if (aspTypeId) {
      url += `aspTypeId=${aspTypeId}&`;
    }
    if (aspId) {
      url += `aspId=${aspId}&`;
    }
    if (performanceId) {
      url += `performanceId=${performanceId}&`;
    }
    if (priorityId) {
      url += `priorityId=${priorityId}&`;
    }
    if (cityId) {
      url += `cityId=${cityId}&`;
    }
    if (locationCapturedViaId) {
      url += `locationCapturedViaId=${locationCapturedViaId}&`;
    }
    if (dynamicTypeId) {
      url += `dynamicTypeId=${dynamicTypeId}&`;
    }
    if (financeAdminAspId) {
      url += `financeAdminAspId=${financeAdminAspId}&`;
    }

    url += `routeOrigin=buddyApp&`;

    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }

    const response: any = await axios.get(url);
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: "No data found",
      });
    }

    if (response.data.data?.rows?.length > 0) {
      const userResponse: any = await axios({
        method: "get",
        url: `${userServiceUrl}/${endpoint.getMechanicLoginData}`,
        data: {
          ...response.data.data,
        },
      });
      return res.status(200).json(userResponse.data);
    } else {
      return res.status(200).json(response.data);
    }
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

// Save ASP Technician
router.post(
  "/asps/technician/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios.post(
        `${masterService}/${masterEndpoint.aspMechanics.saveAspsDriver}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${masterEndpoint.aspMechanics.saveAspsDriver}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${masterEndpoint.aspMechanics.saveAspsDriver}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${masterEndpoint.aspMechanics.saveAspsDriver}`,
        req.body,
        error.response?.data || error.message,
        req.authUserId
      );
      res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

// ASP Owner Case Assignment
router.put(
  "/asp/activity/assign",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAssign}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAssign}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAssign}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.aspActivityAssign}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Update Vehicle Registration Number
router.post(
  "/updateActivityVehicleNumber",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.updateActivityVehicleNumber}`,
        data
      );
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.updateActivityVehicleNumber}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.updateActivityVehicleNumber}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.updateActivityVehicleNumber}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Update Activity Status
router.put(
  "/asp/activity/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      data.authUserId = req.authUserId;
      data.authUserData = req.authUserData;
      // Add routeOrigin to identify this request is from buddyApp route
      data.routeOrigin = "buddyApp";

      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateStatus}`,
        data,
      });

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Send OTP & OTP Verification
router.put(
  "/asp/activity/verifyOtp",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.otpVerification}`,
        data,
      });
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.otpVerification}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.otpVerification}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.otpVerification}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Update Service Start & End Time
router.post(
  "/asp/activity/updateServiceStartAndEndTime",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStartAndEndTime}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStartAndEndTime}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStartAndEndTime}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStartAndEndTime}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Upload Attachment
router.post(
  "/upload",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    // Handle the uploaded files
    const files: any = req.files;
    try {
      // Process and store the files as required
      const data = {
        attachmentTypeId: req.body.attachmentTypeId,
        attachmentOfId: req.body.attachmentOfId,
        entityId: req.body.entityId,
        files: files,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
          data,
          response.data,
          req.authUserId
        );

        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      for (const file of files) {
        const fileName = file.filename;
        const filePath = path.join("./uploads", fileName);
        Utils.removeFileFromPath(filePath);
      }

      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Upload Digital Inventory
router.post(
  "/uploadInventory",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      const data = {
        attachmentTypeId: 616, //Digital Inventory
        attachmentOfId: 102, //Activity
        entityId: req.body.activityId,
        files: files,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
          data,
          response.data,
          req.authUserId
        );

        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      for (const file of files) {
        const fileName = file.filename;
        const filePath = path.join("./uploads", fileName);
        Utils.removeFileFromPath(filePath);
      }

      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.upload}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Upload Service Provider Image
router.post(
  "/asp/activity/uploadServiceProviderImage",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      let data: any = req.body;
      data.authUserId = req.authUserId;
      data.files = files;

      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${caseServiceEndpoint.case.activityUploadServiceProviderImage}`,
        data,
      });

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUploadServiceProviderImage}`,
          req.body,
          response.data,
          req.authUserId
        );

        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUploadServiceProviderImage}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityUploadServiceProviderImage}`,
        req.body,
        error.response.data,
        req.authUserId
      );

      for (const file of files) {
        const fileName = file.filename;
        const filePath = path.join("./uploads", fileName);
        Utils.removeFileFromPath(filePath);
      }
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Add Additional Service Request Form Data
router.get(
  "/rsa/getAdditionalServiceRequestFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response: any = await axios.get(
        `${masterService}/${masterEndpoint.getAdditionalServiceRequestFormData}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get sub service list endpoint;
router.get("/subService", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, apiType, status, serviceId, caseType } =
      req.query;

    //Main URL;
    let url = `${masterService}/${masterEndpoint.subServices.getAllSubServices}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (search) {
      url += `search=${search}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (status) {
      url += `status=${status}&`;
    }
    if (serviceId) {
      url += `serviceId=${serviceId}&`;
    }
    if (caseType) {
      url += `caseType=${caseType}&`;
    }
    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Raise Additional Service (Towing & Custody Request)
router.post(
  "/asp/activity/updateServiceStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.bearerToken = req.bearerToken;

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.activityUpdateServiceStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// RosSuccessReason
router.get(
  "/rosSuccessReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${masterEndpoint.rosSuccessReason.getList}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (id) {
        url += `id=${id}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }

      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);

      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// RosFailureReason
router.get(
  "/rosFailureReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${masterEndpoint.rosFailureReason.getList}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (id) {
        url += `id=${id}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }

      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);

      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowSuccessReason
router.get(
  "/towSuccessReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${masterEndpoint.towSuccessReason.getList}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (id) {
        url += `id=${id}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }

      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);

      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowFailureReason
router.get(
  "/towFailureReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${masterEndpoint.towFailureReason.getList}?`;

      //Limit and Offset;
      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (id) {
        url += `id=${id}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
      }
      if (search) {
        url += `search=${search}&`;
      }
      if (status) {
        url += `status=${status}&`;
      }

      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master service API;
      const response: any = await axios.get(url);

      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Update Repair On Site Status
router.post(
  "/asp/activity/updateRepairOnSiteStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.updateRepairOnSiteStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.updateRepairOnSiteStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.updateRepairOnSiteStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.updateRepairOnSiteStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Update Tow Status
router.post(
  "/asp/activity/updateTowStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.updateTowStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.updateTowStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.updateTowStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.updateTowStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Raise Custody Request
router.post(
  "/asp/activity/raiseCustodyRequest",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.bearerToken = req.bearerToken;

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCustodyRequest}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCustodyRequest}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCustodyRequest}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCustodyRequest}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Raise Cab Assistance Request
router.post(
  "/asp/activity/raiseCabAssistanceRequest",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCabAssistanceRequest}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCabAssistanceRequest}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCabAssistanceRequest}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.raiseCabAssistanceRequest}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Raise Towing Request
router.post(
  "/asp/activity/raiseTowingRequest",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;

      const response = await axios.post(
        `${caseServiceUrl}/${caseServiceEndpoint.case.raiseTowingRequest}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.raiseTowingRequest}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${caseServiceEndpoint.case.raiseTowingRequest}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${caseServiceEndpoint.case.raiseTowingRequest}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

export default router;