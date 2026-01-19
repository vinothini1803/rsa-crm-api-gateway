//Requirement's;
import { Request, Response, Router } from "express";
import passport from "passport";
import axios from "axios";
import fs from "fs";
import authMiddleware from "../middlewares/auth.middleware";
import optionalAuthMiddleware from "../middlewares/optionalAuth.middleware";
import uploadMiddleware from "../middlewares/upload.middleware";
import AdditionalChargeUploadMiddleware from "../middlewares/additionalChargeUpload";
import { uploadRsaActivityInventoryAttachment } from "../middlewares/uploadRsaInventory";
import { uploadIssueIdentificationAttachment } from "../middlewares/uploadIssueIdentification";
import path from "path";
import multer from "multer";
const upload = multer();
import moment from "moment-timezone";
import emailNotification from "../lib/mailer";

import Utils from "../lib/utils";
import { uploadRateLimiter } from "../middlewares/uploadRateLimiter";
// import { io } from "../index";
require("dotenv").config();
const config = require("../config/config.json");
const router = Router();


//API with endpoint (Case Service);
const caseServiceUrl = `${config.caseService.host}:${config.caseService.port}/${config.caseService.version}/${config.caseService.serviceAccess.case}`;
const endpoint = config.caseService.endpoint;

//API with endpoint (User Service);
const userServiceUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.user}`;
const userMasterServiceUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.userMaster}`;
const userServiceBaseUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}`;
const userServiceEndpoint = config.userService.endpoint;

//API with endpoint (Master);
const masterService = `${config.MasterService.host}:${config.MasterService.port}/${config.MasterService.version}/${config.MasterService.serviceAccess.master}`;
const endpointMaster = config.MasterService.endpoint;

//SubMaster (Master) Access;
const subMasterDealers = `${config.MasterService.serviceAccess.dealers}`;
const subMasterSla = `${config.MasterService.serviceAccess.sla}`;

//All Case service endpoint's;
//Case--------------------------------------CRUD
//Get Case list endpoint;
router.get("/caseList", authMiddleware, async (req: any, res: any) => {
  try {
    const requestData = req.query;

    //If logged user is finance admin then get dealers of finance admin and list the cases.
    if (req.authUserRoleId == 31) {
      const financeAdminDealers: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpointMaster.dealers.getDealerByFinanceAdminUser}`,
        {
          financeAdminUserId: req.authUserId,
        }
      );
      let financeAdminDealerIds = [];
      if (financeAdminDealers && financeAdminDealers.data.success) {
        financeAdminDealerIds = financeAdminDealers.data.data.map(
          (financeAdminDealer: any) => financeAdminDealer.id
        );
      }
      requestData.userIds = financeAdminDealerIds;
    }

    // Fetch all cases using caseService API
    const caseListResponse = await axios.post(
      `${caseServiceUrl}/${endpoint.case.getAllCaseList}`,
      requestData
    );

    if (!caseListResponse.data.success) {
      return res.status(200).json({
        success: false,
        error: caseListResponse.data.error,
      });
    }
    // Fetch master data using case master data
    const masterDataResponse = await axios.get(
      `${masterService}/${endpointMaster.getMasterCaseData}`,
      { data: caseListResponse.data.data }
    );
    return res.status(200).json({
      success: true,
      message: "Case list fetched successfully",
      data: {
        count: caseListResponse.data.data.count,
        rows: masterDataResponse.data.data,
      },
    });
  } catch (error: any) {
    // Error Handling
    console.log(error);
    res.status(error.response.status || 500).json(error.response.data);
  }
});

router.post("/updateSla", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.getSlaCases}`,
      data
    );
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }
    // Check SLA using master service API
    const slaCheckUrl = `${masterService}/${subMasterSla}/${endpointMaster.sla.checkSla}`;
    const slaCheckResponse: any = await axios.post(
      slaCheckUrl,
      response.data.data
    );
    res.status(slaCheckResponse.status).json(slaCheckResponse.data);
  } catch (error: any) {
    //Error Handling;
    res.status(error.response.status).json(error.response.data);
  }
});
//Get Case By Id list endpoint;
router.post("/getCaseDetail", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;

    const response = await axios({
      method: "get",
      url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}?`,
      data,
    });
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }
    const masterResponse: any = await axios({
      method: "get",
      url: `${masterService}/${endpointMaster.getCaseData}`,
      data: response.data.data,
    });
    return res.status(200).json({
      success: true,
      message: "Case data fetched successfully",
      data: masterResponse.data.data,
    });
  } catch (error: any) {
    //Error Handling;
    res.status(error.response.status).json(error.response.data);
  }
});

//case creation
router.post(
  "/createCase",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;

      const masterDataValidationResponse: any = await axios({
        method: "get",
        url: `${masterService}/${endpointMaster.vehicleDeliveryFormValidation}`,
        data: data,
      });

      if (!masterDataValidationResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.createCase}`,
          data,
          masterDataValidationResponse.data.error,
          req.body.createdById
        );
        return res.status(200).json({
          success: false,
          error: masterDataValidationResponse.data.error,
        });
      }

      let getPickupAndDropDealerDetail = null;
      // GET PICKUP AND DROP DEALER IF SCHEME IS OEM OR SCHEME IS DEALER AND LOCATION TYPE IS DEALER
      if (
        data.deliveryRequestSchemeId == 21 ||
        (data.deliveryRequestSchemeId == 22 && data.locationTypeId == 452)
      ) {
        getPickupAndDropDealerDetail = await axios.get(
          `${masterService}/${subMasterDealers}/${endpointMaster.getPickupAndDropDealerDetail}?pickupDealerId=${data.dealerId}&dropDealerId=${data.deliveryRequestDropDealerId}`
        );
        if (!getPickupAndDropDealerDetail.data.success) {
          Utils.logErrorToFile(
            `${caseServiceUrl}/${endpoint.case.createCase}`,
            data,
            getPickupAndDropDealerDetail.data.error,
            req.body.createdById
          );
          return res.status(200).json({
            success: false,
            error: getPickupAndDropDealerDetail.data.error,
          });
        }
      }

      const vehicleModel: string =
        masterDataValidationResponse.data.data.vehicleModelName;
      const vehicleMake: string =
        masterDataValidationResponse.data.data.vehicleMakeName;
      const finalData: any = { ...data, vehicleMake, vehicleModel };

      const createNewCaseData = {
        data: finalData,
        pickupDealerData: getPickupAndDropDealerDetail
          ? getPickupAndDropDealerDetail.data.data.pickupDealerData
          : null,
        dropDealerData: getPickupAndDropDealerDetail
          ? getPickupAndDropDealerDetail.data.data.dropDealerData
          : null,
      };
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.createCase}`,
        createNewCaseData
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.createCase}`,
          createNewCaseData,
          response.data,
          req.body.createdById
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.createCase}`,
          createNewCaseData,
          response.data,
          req.body.createdById
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.createCase}`,
        req.body,
        error.response.data,
        req.body.createdById
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//case agent updation
router.post("/updateCase", authMiddleware, async (req: any, res: any) => {
  try {
    let data: any = req.body;

    //GET CALL CENTER ID;
    let getCallCenterUrl = `${userServiceUrl}/${userServiceEndpoint.getCallCenterByAgent}?`;
    if (data.agentId) {
      getCallCenterUrl += `agentId=${data.agentId}&`;
    }
    const getCallCenterResponse: any = await axios.get(getCallCenterUrl);
    if (!getCallCenterResponse || !getCallCenterResponse.data) {
      return res.status(200).json({
        success: false,
        error: "Something went wrong at server",
      });
    }
    if (!getCallCenterResponse.data.success) {
      return res.json(getCallCenterResponse.data);
    }

    //APPEND CALL CENTER ID
    data.callCenterId = getCallCenterResponse.data.callCenterId;
    data.authUserRoleId = req.authUserRoleId;
    data.authUserId = req.authUserId;
    data.authUserData = req.authUserData;
    const response = await axios({
      method: "put",
      url: `${caseServiceUrl}/${endpoint.case.updateCase}`,
      data,
    });
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/updateAgentPickedActivity",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      data.authUserId = req.authUserId;
      data.authUserData = req.authUserData;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.updateAgentPickedActivity}`,
        data,
      });
      res.json(response.data);
    } catch (error: any) {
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
        `${caseServiceUrl}/${endpoint.case.updateActivityVehicleNumber}`,
        data
      );
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateActivityVehicleNumber}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateActivityVehicleNumber}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateActivityVehicleNumber}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Update Charges Details - WEB API NOT USED
router.post(
  "/updateActivityChargesDetails",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateActivityChargesDetails}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activityRouteDeviationKmUpdate",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      if (!data.activityId) {
        return res.status(200).json({
          success: false,
          error: "Activity ID is required",
        });
      }
      if (!data.routeDeviationKm) {
        return res.status(200).json({
          success: false,
          error: "Route deviation KM is required",
        });
      }

      const routeDeviationKm = data.routeDeviationKm;
      delete data.routeDeviationKm;

      const activityDetailResponse = await axios({
        method: "get",
        url: `${caseServiceUrl}/${endpoint.case.getActivityServiceDetail}`,
        data,
      });
      if (!activityDetailResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRouteDeviationKmUpdate}`,
          data,
          activityDetailResponse.data,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: activityDetailResponse.data.error,
        });
      }

      //GET SERVICE COST DETAILS
      const serviceCostRequest = {
        clientId: activityDetailResponse.data.data.activity.caseDetail.clientId,
        estimatedTotalKm: activityDetailResponse.data.data.estimatedOnlineKm
          ? activityDetailResponse.data.data.estimatedOnlineKm
          : activityDetailResponse.data.data.estimatedTotalKm,
        estimatedAdditionalCharge:
          activityDetailResponse.data.data.estimatedAdditionalCharge,
        routeDeviationKm: routeDeviationKm,
        aspId: activityDetailResponse.data.data.aspId,
        subServiceId: activityDetailResponse.data.data.subServiceId,
        caseDate: moment
          .tz(
            activityDetailResponse.data.data.activity.caseDetail.createdAt,
            "Asia/Kolkata"
          )
          .format("YYYY-MM-DD"),
      };

      const serviceCostDetail = await axios.post(
        `${masterService}/${endpointMaster.getServiceCostForRouteDeviationKm}`,
        serviceCostRequest
      );
      if (!serviceCostDetail.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRouteDeviationKmUpdate}`,
          serviceCostRequest,
          serviceCostDetail.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: serviceCostDetail.data.error,
        });
      }

      const routeDeviationKmUpdateRequest = {
        activityId: data.activityId,
        routeDeviationKm: routeDeviationKm,
        ...serviceCostDetail.data.data,
      };

      const routeDeviationKmUpdateResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityRouteDeviationKmUpdate}`,
        routeDeviationKmUpdateRequest
      );
      if (routeDeviationKmUpdateResponse.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRouteDeviationKmUpdate}`,
          routeDeviationKmUpdateRequest,
          routeDeviationKmUpdateResponse.data,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: routeDeviationKmUpdateResponse.data.error,
        });
      } else if (routeDeviationKmUpdateResponse.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityRouteDeviationKmUpdate}`,
          routeDeviationKmUpdateRequest,
          routeDeviationKmUpdateResponse.data,
          req.authUserId
        );
      }

      res.json(routeDeviationKmUpdateResponse.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRouteDeviationKmUpdate}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Update Charges Details
router.put(
  "/activitySendForApproval",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.put(
        `${caseServiceUrl}/${endpoint.case.activitySendForApproval}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activitySendForApproval}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activitySendForApproval}`,
          req.body,
          response.data,
          req.authUserId
        );
      }

      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activitySendForApproval}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/activityRequest", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;

    // CHECK REQUEST HAS ALREADY BEEN SENT OR NOT
    const validateSendRequestResponse = await axios({
      method: "get",
      url: `${caseServiceUrl}/${endpoint.case.validateSendRequest}`,
      data: {
        caseDetailId: data.caseDetailId,
        aspId: data.aspId,
        subServiceId: data.subServiceId,
      },
    });

    if (!validateSendRequestResponse.data.success) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        req.body,
        validateSendRequestResponse.data.error,
        req.authUserId
      );

      return res.status(200).json({
        success: false,
        error: validateSendRequestResponse.data.error,
      });
    }

    // CHECK OWN PATROL VEHICLE EXISTS OR NOT
    if (data?.isOwnPatrol && !data?.ownPatrolVehicleExists) {
      return res.status(200).json({
        success: false,
        error:
          "No vehicle is added to this ASP. Please add the vehicle in the COCO Vehicle Masters.",
      });
    }

    // GET ASP Data (Lat & Long);
    const getASPDetail = axios.get(
      `${masterService}/${endpointMaster.asps.getAspDetails}?aspId=${data.aspId}`
    );

    // GET CLIENT ID, PICKUP DEALER ID AND DROP DEALER ID FROM GET CASE DETAIL
    const response = await axios({
      method: "get",
      url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}`,
      data: {
        caseDetailId: data.caseDetailId,
      },
    });

    if (!response.data.success) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        req.body,
        response.data.error,
        req.authUserId
      );

      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }

    // GET PICKUP AND DROP DEALER DATA (LAT & LONG)
    const caseData = response.data.data;
    const clientId = caseData.clientId;
    let aspData = null;
    let dealerData = null;
    let ownPatrolVehicleRegistrationNumber = null;
    let cocoAspTechnicianId = null;
    let cocoAspTechnicianName = null;
    // GET PICKUP AND DROP DEALER IF SCHEME IS OEM OR (SCHEME IS DEALER AND LOCATION TYPE IS DEALER)
    if (
      caseData.deliveryRequestSchemeId == 21 ||
      (caseData.deliveryRequestSchemeId == 22 && caseData.locationTypeId == 452)
    ) {
      const pickupDealerId = caseData.dealerId;
      const dropDealerId = caseData.deliveryRequestDropDealerId;
      const getPickupAndDropDealerDetail = axios.get(
        `${masterService}/${subMasterDealers}/${endpointMaster.getPickupAndDropDealerDetail}?pickupDealerId=${pickupDealerId}&dropDealerId=${dropDealerId}&setParanoidFalse=true`
      );

      // Execute all requests in parallel
      const [aspDetailResponse, pickupDropDealerResponse] = await Promise.all([
        getASPDetail,
        getPickupAndDropDealerDetail,
      ]);

      if (!aspDetailResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          aspDetailResponse.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: aspDetailResponse.data.error,
        });
      }

      if (!pickupDropDealerResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          pickupDropDealerResponse.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: pickupDropDealerResponse.data.error,
        });
      }

      aspData = aspDetailResponse.data.data;
      dealerData = pickupDropDealerResponse.data.data;
      ownPatrolVehicleRegistrationNumber = aspDetailResponse.data
        .ownPatrolVehicleData
        ? aspDetailResponse.data.ownPatrolVehicleData.vehicleRegistrationNumber
        : null;
      cocoAspTechnicianId = aspDetailResponse.data.cocoAspTechnicianData
        ? aspDetailResponse.data.cocoAspTechnicianData.id
        : null;
      cocoAspTechnicianName = aspDetailResponse.data.cocoAspTechnicianData
        ? aspDetailResponse.data.cocoAspTechnicianData.name
        : null;
    } else {
      //IF SCHEME DEALER AND LOCATION TYPE CUSTOMER MEANS THERE IS NO PICKUP DEALER AND DROP DEALER BUT WE HAVE PIKCUP AND DROP DETAILS
      const aspDetailResponse = await getASPDetail;
      if (!aspDetailResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          aspDetailResponse.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: aspDetailResponse.data.error,
        });
      }

      aspData = aspDetailResponse.data.data;
      dealerData = {
        pickupDealerData: {
          lat: caseData.pickupLatitude,
          long: caseData.pickupLongitude,
        },
        dropDealerData: {
          lat: caseData.dropLatitude,
          long: caseData.dropLongitude,
        },
      };
      ownPatrolVehicleRegistrationNumber = aspDetailResponse.data
        .ownPatrolVehicleData
        ? aspDetailResponse.data.ownPatrolVehicleData.vehicleRegistrationNumber
        : null;
      cocoAspTechnicianId = aspDetailResponse.data.cocoAspTechnicianData
        ? aspDetailResponse.data.cocoAspTechnicianData.id
        : null;
      cocoAspTechnicianName = aspDetailResponse.data.cocoAspTechnicianData
        ? aspDetailResponse.data.cocoAspTechnicianData.name
        : null;
    }
    const latLong = {
      caseDetailId: data.caseDetailId,
      aspId: data.aspId,
      aspLocation: {
        latitude: aspData.latitude,
        longitude: aspData.longitude,
      },
      clientId: clientId,
      pickupLocation: {
        latitude: dealerData.pickupDealerData.lat,
        longitude: dealerData.pickupDealerData.long,
      },
      dropLocation: {
        latitude: dealerData.dropDealerData.lat,
        longitude: dealerData.dropDealerData.long,
      },
      apiType: "vdmActivityRequest", // NEW PARAM ADDED TO OMIT GET ACTIVITY ASP DETAIL API CALL
    };

    //CALCULATE TOTAL KM AND DEALER SERVICE COST
    const costDetail = await axios.post(
      `${masterService}/${endpointMaster.getTotalKmAndServiceCost}`,
      latLong
    );
    if (!costDetail.data.success) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        latLong,
        costDetail.data.error,
        req.authUserId
      );

      return res.status(200).json({
        success: false,
        error: costDetail.data.error,
      });
    }

    //CALCULATE ASP SERVICE COST
    const aspServiceCostData = {
      caseDetailId: data.caseDetailId,
      aspId: data.aspId,
      subServiceId: data.subServiceId,
      totalKm: costDetail.data.data.estimatedTotalKm,
      caseDate: moment
        .tz(caseData.createdAt, "Asia/Kolkata")
        .format("YYYY-MM-DD"),
      typeId: 1,
      apiType: "vdmActivityRequest", // NEW PARAM ADDED TO OMIT GET ACTIVITY ASP DETAIL API CALL
    };
    const aspServiceCostDetail = await axios.post(
      `${masterService}/${endpointMaster.getAspServiceCost}`,
      aspServiceCostData
    );
    if (!aspServiceCostDetail.data.success) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        aspServiceCostData,
        aspServiceCostDetail.data.error,
        req.authUserId
      );

      return res.status(200).json({
        success: false,
        error: aspServiceCostDetail.data.error,
      });
    }

    // Add totalKm and serviceCost to the existing data object
    const updatedData = {
      ...data,
      estimatedTotalKmBetweenLocations:
        costDetail.data.data.estimatedTotalKmBetweenLocations,
      estimatedTotalKmDurationBetweenLocations:
        costDetail.data.data.estimatedTotalKmDurationBetweenLocations,
      estimatedTotalKm: costDetail.data.data.estimatedTotalKm,
      estimatedTotalDuration: costDetail.data.data.estimatedTotalDuration,
      estimatedServiceCost: costDetail.data.data.estimatedServiceCost,
      estimatedTotalTax: costDetail.data.data.estimatedTotalTax,
      estimatedTotalAmount: costDetail.data.data.estimatedTotalAmount,
      estimatedAspServiceCost: aspServiceCostDetail.data.data.aspServiceCost,
      estimatedAspTotalTax: aspServiceCostDetail.data.data.aspTotalTax,
      estimatedAspTotalAmount: aspServiceCostDetail.data.data.aspTotalAmount,
      aspRateCard: {
        rangeLimit: aspServiceCostDetail.data.data.aspRateCard.range_limit,
        belowRangePrice:
          aspServiceCostDetail.data.data.aspRateCard.below_range_price,
        aboveRangePrice:
          aspServiceCostDetail.data.data.aspRateCard.above_range_price,
        waitingChargePerHour:
          aspServiceCostDetail.data.data.aspRateCard.waiting_charge_per_hour,
        emptyReturnRangePrice:
          aspServiceCostDetail.data.data.aspRateCard.empty_return_range_price,
      },
      ownPatrolVehicleRegistrationNumber: ownPatrolVehicleRegistrationNumber,
      cocoAspTechnicianId: cocoAspTechnicianId,
      cocoAspTechnicianName: cocoAspTechnicianName,
      clientRateCard: {
        clientId: clientId,
        rangeLimit: costDetail.data.data.deliveryRequestPrice.rangeLimit,
        belowRangePrice:
          costDetail.data.data.deliveryRequestPrice.belowRangePrice,
        aboveRangePrice:
          costDetail.data.data.deliveryRequestPrice.aboveRangePrice,
        waitingChargePerHour:
          costDetail.data.data.deliveryRequestPrice.waitingChargePerHour,
      },
    };

    //create activity request with totalKm and serviceCost;
    const createActivityRequest = await axios.post(
      `${caseServiceUrl}/${endpoint.case.activityRequest}`,
      updatedData
    );

    if (createActivityRequest.data.success == false) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        updatedData,
        createActivityRequest.data,
        req.authUserId
      );
    } else if (createActivityRequest.data.success == true) {
      Utils.logAuditToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        updatedData,
        createActivityRequest.data,
        req.authUserId
      );
    }

    // Respond with the updated data
    res.json(createActivityRequest.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.activityRequest}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

//ASP Activity List
router.post(
  "/asp/activities/dashboardDetail",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${endpoint.case.aspActivityDashboardDetail}`,
        data,
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//ASP Activity List
router.post(
  "/asp/activities/list",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${endpoint.case.aspActivitiesList}`,
        data,
      });
      if (response?.data?.data?.count > 0) {
        const masterResponse: any = await axios({
          method: "post",
          url: `${masterService}/${endpointMaster.getAspActivitiesData}`,
          data: response.data.data.rows,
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
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//GET ACTIVITY SERVICE DETAIL
router.post(
  "/asp/activity/getServiceDetail",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "get",
        url: `${caseServiceUrl}/${endpoint.case.getActivityServiceDetail}`,
        data,
      });
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      //ASP
      const aspId = response.data.data.aspId;
      const caseDetailDealerData = response.data.data.activity.caseDetail;
      let aspLocationData: any = {};
      if (aspId) {
        //Get ASP Detail;
        const getASPDetailResponse = await axios.get(
          `${masterService}/${endpointMaster.asps.getAspDetails}?aspId=${aspId}&setParanoidFalse=true`
        );
        if (!getASPDetailResponse.data.success) {
          return res.status(200).json({
            success: false,
            error: getASPDetailResponse.data.error,
          });
        }
        const aspData = getASPDetailResponse.data.data;
        aspLocationData = {
          latitude: aspData.latitude,
          longitude: aspData.longitude,
          details: {
            aspName: aspData.name,
            aspContactNumber: aspData.contactNumber,
            addressLineOne: aspData.addressLineOne,
            addressLineTwo: aspData.addressLineTwo,
          },
        };
      }

      let sendMasterDataInput: any = {};
      //VDM
      if (caseDetailDealerData.typeId == 32) {
        let dealerData = null;
        // GET PICKUP AND DROP DEALER IF SCHEME IS OEM OR (SCHEME IS DEALER AND LOCATION TYPE IS DEALER)
        if (
          caseDetailDealerData.deliveryRequestSchemeId == 21 ||
          (caseDetailDealerData.deliveryRequestSchemeId == 22 &&
            caseDetailDealerData.locationTypeId == 452)
        ) {
          //Pickup and drop dealer Detail;
          const pickupDealerId = caseDetailDealerData.dealerId;
          const dropDealerId = caseDetailDealerData.deliveryRequestDropDealerId;
          const getPickupAndDropDealerDetailResponse = await axios.get(
            `${masterService}/${subMasterDealers}/${endpointMaster.getPickupAndDropDealerDetail}?pickupDealerId=${pickupDealerId}&dropDealerId=${dropDealerId}&setParanoidFalse=true`
          );
          if (!getPickupAndDropDealerDetailResponse.data.success) {
            return res.status(200).json({
              success: false,
              error: getPickupAndDropDealerDetailResponse.data.error,
            });
          }
          // Dealer's Details
          dealerData = getPickupAndDropDealerDetailResponse.data.data;
        } else {
          //IF SCHEME DEALER AND LOCATION TYPE CUSTOMER MEANS THERE IS NO PICKUP DEALER AND DROP DEALER DATA BUT WE HAVE PIKCUP AND DROP DETAILS
          dealerData = {
            pickupDealerData: {
              name: null,
              mobileNumber: null,
              correspondenceAddress:
                caseDetailDealerData.deliveryRequestPickUpLocation,
              lat: caseDetailDealerData.pickupLatitude,
              long: caseDetailDealerData.pickupLongitude,
            },
            dropDealerData: {
              name: null,
              mobileNumber: null,
              correspondenceAddress:
                caseDetailDealerData.deliveryRequestDropLocation,
              lat: caseDetailDealerData.dropLatitude,
              long: caseDetailDealerData.dropLongitude,
            },
          };
        }

        const pickupLocationData = {
          latitude: dealerData.pickupDealerData.lat,
          longitude: dealerData.pickupDealerData.long,
          details: {
            pickUpContactName: dealerData.pickupDealerData.name,
            pickUpContactNumber: dealerData.pickupDealerData.mobileNumber,
            address: dealerData.pickupDealerData.correspondenceAddress,
          },
        };

        const dropLocationData = {
          latitude: dealerData.dropDealerData.lat,
          longitude: dealerData.dropDealerData.long,
          details: {
            dropContactName: dealerData.dropDealerData.name,
            dropContactNumber: dealerData.dropDealerData.mobileNumber,
            address: dealerData.dropDealerData.correspondenceAddress,
          },
        };

        //merger master data;
        sendMasterDataInput = {
          ...response.data.data,
          aspLocationData,
          pickupLocationData,
          dropLocationData,
        };
      } else if (caseDetailDealerData.typeId == 31) {
        //RSA
        if (!caseDetailDealerData.caseInformation) {
          return res.status(200).json({
            success: false,
            error: "Case information not found",
          });
        }

        const breakdownLocationData = {
          latitude: caseDetailDealerData.caseInformation.breakdownLat,
          longitude: caseDetailDealerData.caseInformation.breakdownLong,
          details: {
            address: caseDetailDealerData.caseInformation.breakdownLocation,
          },
        };

        let dropLocationData = null;
        //TOWING
        if (caseDetailDealerData.caseInformation.serviceId == 1) {
          dropLocationData = {
            latitude: caseDetailDealerData.caseInformation.dropLocationLat,
            longitude: caseDetailDealerData.caseInformation.dropLocationLong,
            details: {
              address: caseDetailDealerData.caseInformation.dropLocation,
            },
          };
        }

        //merger master data;
        sendMasterDataInput = {
          ...response.data.data,
          aspLocationData,
          breakdownLocationData,
          dropLocationData,
        };
      }

      //master data merging;
      const masterResponse: any = await axios({
        method: "get",
        url: `${masterService}/${endpointMaster.getAspActivityServiceData}`,
        data: sendMasterDataInput,
      });

      if (!masterResponse.data.data) {
        return res.status(500).json({
          success: false,
          error: masterResponse.data.error,
        });
      }

      return res.status(200).json({
        success: true,
        message: "Activity service details fetched successfully",
        data: masterResponse.data.data,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//ASP Accept
router.put(
  "/asp/activity/accept",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      data.authUserId = req.authUserId;
      // Add routeOrigin to identify this request is from case route
      data.routeOrigin = "case";
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.aspActivityAccept}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.aspActivityAccept}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.aspActivityAccept}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.aspActivityAccept}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//ASP Activity Reject
router.put(
  "/asp/activity/reject",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.aspActivityReject}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.aspActivityReject}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.aspActivityReject}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.aspActivityReject}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//AspAssign activity to mechanic
router.put(
  "/asp/activity/assign",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.aspActivityAssign}`,
        data,
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.aspActivityAssign}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.aspActivityAssign}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.aspActivityAssign}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//ASP Mechanic Accept
router.put(
  "/asp/activity/mechanic/accept",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.aspMechanicActivityAccept}`,
        data,
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Activity Update Status
router.put(
  "/asp/activity/updateStatus",
  authMiddleware,
  // uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      let data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;
      data.authUserId = req.authUserId;
      data.authUserData = req.authUserData;
      // data.files = files;

      // const { isFileOptional, ...restData } = data;
      // data = restData;

      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.activityUpdateStatus}`,
        data,
      });

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateStatus}`,
          req.body,
          response.data,
          req.authUserId
        );

        // for (const file of files) {
        //   const fileName = file.filename;
        //   const filePath = path.join("./uploads", fileName);
        //   Utils.removeFileFromPath(filePath);
        // }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityUpdateStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );

      // for (const file of files) {
      //   const fileName = file.filename;
      //   const filePath = path.join("./uploads", fileName);
      //   Utils.removeFileFromPath(filePath);
      // }
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//OTP Verification
router.put(
  "/asp/activity/verifyOtp",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "put",
        url: `${caseServiceUrl}/${endpoint.case.otpVerification}`,
        data,
      });
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.otpVerification}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.otpVerification}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.otpVerification}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//activity-data
router.post(
  "/asp/activityData",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios({
        method: "get",
        url: `${caseServiceUrl}/${endpoint.case.aspActivityData}`,
        data,
      });
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: "No data found",
        });
      }
      const masterResponse: any = await axios({
        method: "get",
        url: `${masterService}/${endpointMaster.getAspActivitiesData}`,
        data: {
          ...response.data.data,
          activityLogs: response.data.activityLogs,
        },
      });
      // console.log(masterResponse.data.data,"masterResponse.data.data");
      
      return res.status(200).json({
        success: true,
        message: "Activity details fetched successfully",
        data: masterResponse.data.data,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/activity/addInventory",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.addActivityInventory}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.addActivityInventory}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.addActivityInventory}`,
          req.body,
          response.data,
          req.authUserId
        );
      }

      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.addActivityInventory}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Activity Update Service Start, End, Duration
router.post(
  "/asp/activity/updateServiceStartAndEndTime",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStartAndEndTime}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStartAndEndTime}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStartAndEndTime}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStartAndEndTime}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Activity Update Service Status
router.post(
  "/asp/activity/updateServiceStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.bearerToken = req.bearerToken;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityUpdateServiceStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Case add service
router.post("/addService", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.authUserId = req.authUserId;
    data.authUserData = req.authUserData;

    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.addService}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.addService}`,
        req.body,
        response.data,
        req.authUserId
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${caseServiceUrl}/${endpoint.case.addService}`,
        req.body,
        response.data,
        req.authUserId
      );
    }
    res.json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.addService}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/sendReminder", authMiddleware, async (req: any, res: any) => {
  try {
     const data: any = req.body;
    data.authUserId = req.authUserId;
   
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.sendReminder}`,
      data
    );
    res.json(response?.data);
  } catch (error :any) { 
    console.log("error",error)
    // res.status(error?.response?.status).json(error?.response?.data);
  }
})

router.post(
  "/activities/updateCustodyAspArrivalStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateCustodyAspArrivalStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateCustodyAspArrivalStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateCustodyAspArrivalStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateCustodyAspArrivalStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/dealer/activity/acceptAndPay",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios.put(
        `${caseServiceUrl}/${endpoint.case.dealerActivityAcceptAndPay}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.dealerActivityAcceptAndPay}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.dealerActivityAcceptAndPay}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.dealerActivityAcceptAndPay}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/upload",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    // Handle the uploaded files
    const files: any = req.files;
    try {
      // Handle the uploaded files
      // const files: any = req.files;

      // Process and store the files as required
      const data = {
        attachmentTypeId: req.body.attachmentTypeId,
        attachmentOfId: req.body.attachmentOfId,
        entityId: req.body.entityId,
        // fileNames: files.map((file: any) => file.filename),
        files: files,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.upload}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.upload}`,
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
          `${caseServiceUrl}/${endpoint.case.upload}`,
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
        `${caseServiceUrl}/${endpoint.case.upload}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get all attachments;
router.post(
  "/listAttachments",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getAttachments}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      if (response.data.data) {
        const masterResponse: any = await axios({
          method: "get",
          url: `${masterService}/${endpointMaster.getMasterCaseAttachmentData}`,
          data: response.data.data,
        });
        return res.status(200).json({
          success: true,
          message: "Attachements fetched successfully",
          data: masterResponse.data.data,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/updateAdditionalCharge",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserRoleId = req.authUserRoleId;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateAdditionalCharges}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateAdditionalCharges}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateAdditionalCharges}`,
          data,
          response.data,
          req.authUserId
        );
      }

      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateAdditionalCharges}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/updateActualTotalKm",
  authMiddleware,
  async (req: any, res: any) => {
    let apiUrl = `${caseServiceUrl}/${endpoint.case.updateActivityActualKmAndCost}`;
    //RSA
    if (req.body.caseTypeId && req.body.caseTypeId == 31) {
      apiUrl = `${caseServiceUrl}/${endpoint.case.rsaUpdateActivityActualKmAndCost}`;
    }
    try {
      const data = req.body;
      data.authUserRoleId = req.authUserRoleId;
      //WAITING TIME AND CHARGE UPDATE
      if (
        data.aspWaitingTimeInMinutes !== null &&
        data.aspWaitingTimeInMinutes !== undefined &&
        data.aspWaitingTimeInMinutes !== ""
      ) {
        const aspWaitingTimeData = {
          activityId: data.activityId,
          aspId: data.aspId,
          aspCode: data.aspCode,
          subServiceName: data.subServiceName,
          caseDate: moment
            .tz(data.createdDate, "DD-MM-YYYY", "Asia/Kolkata")
            .format("YYYY-MM-DD"),
          waitingTimeInMinutes: data.aspWaitingTimeInMinutes,
          caseDetailId: data.caseDetailId || null,
        };
        const aspWaitingTimeUpdateResponse = await axios.post(
          `${caseServiceUrl}/${endpoint.case.aspActivityUpdateAspWaitingTime}`,
          aspWaitingTimeData
        );

        if (!aspWaitingTimeUpdateResponse.data.success) {
          Utils.logErrorToFile(
            apiUrl,
            aspWaitingTimeData,
            aspWaitingTimeUpdateResponse.data,
            req.authUserId
          );

          return res.status(200).json({
            success: false,
            error: aspWaitingTimeUpdateResponse.data.error,
          });
        }
      }

      let actualServiceCostApiUrl = `${masterService}/${endpointMaster.getServiceCostByTravelledKm}`;
      //RSA
      if (data.caseTypeId && data.caseTypeId == 31) {
        actualServiceCostApiUrl = `${masterService}/${endpointMaster.rsaGetServiceCostByTravelledKm}`;
      }
      const response = await axios.post(actualServiceCostApiUrl, data);
      if (!response.data.success) {
        Utils.logErrorToFile(apiUrl, data, response.data, req.authUserId);

        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      //CALCULATE ASP SERVICE COST
      const aspServiceCostData = {
        activityId: data.activityId,
        aspId: data.aspId,
        subServiceId: data.subServiceId,
        totalKm: data.totalKm,
        caseDate: moment
          .tz(data.createdDate, "DD-MM-YYYY", "Asia/Kolkata")
          .format("YYYY-MM-DD"),
        typeId: 2,
        authUserRoleId: data.authUserRoleId,
      };
      const aspServiceCostDetail = await axios.post(
        `${masterService}/${endpointMaster.getAspServiceCost}`,
        aspServiceCostData
      );
      if (!aspServiceCostDetail.data.success) {
        Utils.logErrorToFile(
          apiUrl,
          aspServiceCostData,
          aspServiceCostDetail.data,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: aspServiceCostDetail.data.error,
        });
      }

      const activityData: any = {
        activityId: data.activityId,
        caseDetailId: data.caseDetailId || null,
        aspId: data.aspId,
        logTypeId: data.logTypeId,
        actualTotalKm: data.totalKm,
        actualTotalKmReason: data.totalKmReason,
        actualServiceCost: response.data.data.serviceCost,
        actualTotalTax: response.data.data.totalTax,
        actualTotalAmount: response.data.data.totalAmount,
        actualAspServiceCost: aspServiceCostDetail.data.data.aspServiceCost,
        actualAspTotalTax: aspServiceCostDetail.data.data.aspTotalTax,
        actualAspTotalAmount: aspServiceCostDetail.data.data.aspTotalAmount,
        aspRateCard: {
          rangeLimit: aspServiceCostDetail.data.data.aspRateCard.range_limit,
          belowRangePrice:
            aspServiceCostDetail.data.data.aspRateCard.below_range_price,
          aboveRangePrice:
            aspServiceCostDetail.data.data.aspRateCard.above_range_price,
          waitingChargePerHour:
            aspServiceCostDetail.data.data.aspRateCard.waiting_charge_per_hour,
          emptyReturnRangePrice:
            aspServiceCostDetail.data.data.aspRateCard.empty_return_range_price,
        },
        authUserId: req.authUserId,
        aspWaitingTimeInMinutes: data.aspWaitingTimeInMinutes
          ? data.aspWaitingTimeInMinutes
          : null,
        isAspAcceptedCcDetail:
          data.isAspAcceptedCcDetail !== undefined
            ? data.isAspAcceptedCcDetail
            : null,
        aspRejectedCcDetailReasonId: data.aspRejectedCcDetailReasonId
          ? data.aspRejectedCcDetailReasonId
          : null,
        authUserRoleId: data.authUserRoleId,
      };

      //RSA
      if (data.caseTypeId && data.caseTypeId == 31) {
        if (response?.data?.data?.customerNonMembershipRateCard) {
          activityData.clientRateCard = {
            rangeLimit:
              response.data.data.customerNonMembershipRateCard.range_limit,
            belowRangePrice:
              response.data.data.customerNonMembershipRateCard
                .below_range_price,
            aboveRangePrice:
              response.data.data.customerNonMembershipRateCard
                .above_range_price,
            waitingChargePerHour: null,
          };
        }
      } else {
        //VDM
        activityData.clientRateCard = {
          rangeLimit: response.data.data.deliveryRequestPrice.rangeLimit,
          belowRangePrice:
            response.data.data.deliveryRequestPrice.belowRangePrice,
          aboveRangePrice:
            response.data.data.deliveryRequestPrice.aboveRangePrice,
          waitingChargePerHour:
            response.data.data.deliveryRequestPrice.waitingChargePerHour,
        };
      }

      const activityResponse = await axios.post(apiUrl, activityData);
      if (activityResponse.data.success == false) {
        Utils.logErrorToFile(
          apiUrl,
          activityData,
          activityResponse.data,
          req.authUserId
        );
      } else if (activityResponse.data.success == true) {
        Utils.logAuditToFile(
          apiUrl,
          activityData,
          activityResponse.data,
          req.authUserId
        );
      }
      res.json(activityResponse.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        apiUrl,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/listActivityCharges",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.query.activityId;
      const response = await axios.get(
        `${caseServiceUrl}/${endpoint.case.getActivityCharges}?activityId=` +
        req.query.activityId
      );
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      if (response.data.data) {
        const masterResponse: any = await axios({
          method: "get",
          url: `${masterService}/${endpointMaster.getActivityCharges}`,
          data: response.data.data,
        });
        return res.status(200).json({
          success: true,
          message: "Activitiy charges fetched successfully",
          data: masterResponse.data.data,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//GET CASE ACTIVITY LIST FOR ASP SEND REQUEST RESTRICTION lOGIC
router.post(
  "/sendRequest/activities",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${endpoint.case.sendRequestActivities}`,
        data,
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/getNspLocs", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios({
      method: "get",
      url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}?`,
      data,
    });
    if (!response.data.success) {
      Utils.logErrorToFile(
        `${masterService}/${endpointMaster.getNspLocs}`,
        data,
        response.data,
        req.authUserId
      );
      return res.status(200).json(response.data);
    }

    let URL = `${masterService}/${endpointMaster.getNspLocs}?`;

    // Limit and Offset;
    if (response.data.data.dealerId) {
      URL += `dealerId=${response.data.data.dealerId}&`;
    }

    if (response.data.data.deliveryRequestDropDealerId) {
      URL += `dropDealerId=${response.data.data.deliveryRequestDropDealerId}&`;
    }

    if (response.data.data.deliveryRequestPickupDate) {
      URL += `deliveryRequestPickupDate=${response.data.data.deliveryRequestPickupDate}&`;
    }

    if (data.caseDetailId) {
      URL += `caseDetailId=${data.caseDetailId}&`;
    }

    if (response.data.data.deliveryRequestSchemeId) {
      URL += `deliveryRequestSchemeId=${response.data.data.deliveryRequestSchemeId}&`;
    }

    if (response.data.data.locationTypeId) {
      URL += `locationTypeId=${response.data.data.locationTypeId}&`;
    }

    if (response.data.data.pickupLatitude) {
      URL += `pickupLatitude=${response.data.data.pickupLatitude}&`;
    }

    if (response.data.data.pickupLongitude) {
      URL += `pickupLongitude=${response.data.data.pickupLongitude}&`;
    }

    if (response.data.data.dropLatitude) {
      URL += `dropLatitude=${response.data.data.dropLatitude}&`;
    }

    if (response.data.data.dropLongitude) {
      URL += `dropLongitude=${response.data.data.dropLongitude}&`;
    }

    // Filter Option;
    if (data.filterId) {
      URL += `filterId=${data.filterId}&`;
    }

    //ASP CODE / NAME SEARCH
    if (data.search) {
      URL += `search=${data.search}&`;
    }

    URL += `subServiceId=${response.data.data.deliveryRequestSubServiceId}&`;

    // Pass clientId from request body
    if (data.clientId) {
      URL += `clientId=${data.clientId}&`;
    }

    if (URL.endsWith("&")) {
      URL = URL.slice(0, -1);
    }

    const masterResponse: any = await axios({
      method: "get",
      url: URL,
    });

    if (masterResponse.data.success == false) {
      Utils.logErrorToFile(
        `${masterService}/${endpointMaster.getNspLocs}`,
        data,
        masterResponse.data,
        req.authUserId
      );
    } else if (masterResponse.data.success == true) {
      Utils.logAuditToFile(
        `${masterService}/${endpointMaster.getNspLocs}`,
        data,
        masterResponse.data,
        req.authUserId
      );
    }

    return res.status(200).json({
      success: true,
      message: "Nearby ASP service providers data fetched successfully",
      data: masterResponse.data.data,
    });
  } catch (error: any) {
    // Error Handling;
    Utils.logErrorToFile(
      `${masterService}/${endpointMaster.getNspLocs}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/nsp/newCocoTechnician/create",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.createdById = req.authUserId;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${masterService}/${endpointMaster.aspMechanics.createNewCocoTechnician}`,
        data
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      // Error Handling;
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Calculate Cost by Km (NOT USED)
router.get(
  "/calculateCostByKm",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { activityId } = req.query;
      const response = await axios.get(
        `${caseServiceUrl}/${endpoint.case.getCaseKmByActivityId}?activityId=${activityId}`
      );

      const KmData = response?.data?.data;

      const costDetail = await axios.get(
        `${masterService}/${endpointMaster.getPriceByClient}?clientId=${KmData.clientId}&totalKm=${KmData.totalKm}`
      );
      res.json(costDetail.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//GET DEALER WALLET BALANCE
router.post("/dealer/getData", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;

    //If logged user is finance admin then get dealers of finance admin.
    if (req.authUserRoleId == 31) {
      const financeAdminDealers: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpointMaster.dealers.getDealerByFinanceAdminUser}`,
        {
          financeAdminUserId: req.authUserId,
        }
      );
      let financeAdminDealerCodes = [];
      if (financeAdminDealers && financeAdminDealers.data.success) {
        financeAdminDealerCodes = financeAdminDealers.data.data.map(
          (financeAdminDealer: any) => financeAdminDealer.code
        );
      }
      data.dealerCodes = financeAdminDealerCodes;
    }

    const response = await axios.post(
      `${process.env.RSA_BASE_URL}/crm/dealer/getData`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//DEBIT DEALER WALLET BALANCE
router.post(
  "/dealer/debitWalletTransaction",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealer/debitWalletTransaction`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${process.env.RSA_BASE_URL}/crm/dealer/debitWalletTransaction`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${process.env.RSA_BASE_URL}/crm/dealer/debitWalletTransaction`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${process.env.RSA_BASE_URL}/crm/dealer/debitWalletTransaction`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//DEALER WALLET LOGS
router.post(
  "/dealer/getWalletLogs",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;

      //If logged user is finance admin then get dealers of finance admin and list the wallet logs.
      if (req.authUserRoleId == 31) {
        const financeAdminDealers: any = await axios.post(
          `${masterService}/${subMasterDealers}/${endpointMaster.dealers.getDealerByFinanceAdminUser}`,
          {
            financeAdminUserId: req.authUserId,
          }
        );
        let financeAdminDealerCodes = [];
        if (financeAdminDealers && financeAdminDealers.data.success) {
          financeAdminDealerCodes = financeAdminDealers.data.data.map(
            (financeAdminDealer: any) => financeAdminDealer.code
          );
        }
        data.dealerCodes = financeAdminDealerCodes;
      }

      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealer/getWalletLogs`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//DEALER WALLET TOPUP RAZORPAY ORDER CREATION
router.post(
  "/dealer/walletTopup/razorpay/orderCreation",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealer/walletTopup/razorpay/orderCreation`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//DEALER WALLET TOPUP RAZORPAY CALLBACK RESPONSE
router.post(
  "/dealer/walletTopup/razorpay/callback/response",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealer/walletTopup/razorpay/callback/response`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//DEALER WALLET TOPUP RAZORPAY GET TRANSACTION STATUS
router.post(
  "/dealer/walletTopup/razorpay/order/getTransactionStatus",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealer/walletTopup/razorpay/order/getTransactionStatus`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/mapView",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { aspId, caseDetailId, activityId } = req.body;

      // GET CLIENT ID, PICKUP DEALER ID AND DROP DEALER ID FROM GET CASE DETAIL
      const response = await axios({
        method: "get",
        url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}`,
        data: {
          caseDetailId,
        },
      });

      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      // GET ASP Data (Lat & Long);
      const getASPDetail = axios.get(
        `${masterService}/${endpointMaster.asps.getAspDetails}?aspId=${aspId}`
      );

      // // GET PICKUP AND DROP DEALER DATA (LAT & LONG)
      const caseData = response.data.data;
      const clientId = caseData.clientId;
      let aspData = null;
      let dealerData = null;
      // GET PICKUP AND DROP DEALER IF SCHEME IS OEM OR (SCHEME IS DEALER AND LOCATION TYPE IS DEALER)
      if (
        caseData.deliveryRequestSchemeId == 21 ||
        (caseData.deliveryRequestSchemeId == 22 &&
          caseData.locationTypeId == 452)
      ) {
        const pickupDealerId = caseData.dealerId;
        const dropDealerId = caseData.deliveryRequestDropDealerId;
        const getPickupAndDropDealerDetail = axios.get(
          `${masterService}/${subMasterDealers}/${endpointMaster.getPickupAndDropDealerDetail}?pickupDealerId=${pickupDealerId}&dropDealerId=${dropDealerId}&setParanoidFalse=true`
        );

        // // Execute all requests in parallel
        const [aspDetailResponse, pickupDropDealerResponse] = await Promise.all(
          [getASPDetail, getPickupAndDropDealerDetail]
        );

        if (!aspDetailResponse.data.success) {
          return res.status(200).json({
            success: false,
            error: aspDetailResponse.data.error,
          });
        }

        if (!pickupDropDealerResponse.data.success) {
          return res.status(200).json({
            success: false,
            error: pickupDropDealerResponse.data.error,
          });
        }

        aspData = aspDetailResponse.data.data;
        dealerData = pickupDropDealerResponse.data.data;
      } else {
        //IF SCHEME DEALER AND LOCATION TYPE CUSTOMER MEANS THERE IS NO PICKUP DEALER AND DROP DEALER DATA BUT WE HAVE PIKCUP AND DROP DETAILS
        const aspDetailResponse = await getASPDetail;
        if (!aspDetailResponse.data.success) {
          return res.status(200).json({
            success: false,
            error: aspDetailResponse.data.error,
          });
        }
        aspData = aspDetailResponse.data.data;

        dealerData = {
          pickupDealerData: {
            name: null,
            mobileNumber: null,
            lat: caseData.pickupLatitude,
            long: caseData.pickupLongitude,
            correspondenceAddress: caseData.deliveryRequestPickUpLocation,
          },
          dropDealerData: {
            name: null,
            mobileNumber: null,
            lat: caseData.dropLatitude,
            long: caseData.dropLongitude,
            correspondenceAddress: caseData.deliveryRequestDropLocation,
          },
        };
      }

      const locationDetails = {
        caseDetailId: caseDetailId,
        activityId: activityId,
        aspId: aspId,
        clientId: clientId,
        aspLocation: {
          latitude: aspData.latitude,
          longitude: aspData.longitude,
          details: {
            aspName: aspData.name,
            aspContactNumber: aspData.contactNumber,
            addressLineOne: aspData.addressLineOne,
            addressLineTwo: aspData.addressLineTwo,
          },
        },
        pickupLocation: {
          latitude: dealerData.pickupDealerData.lat,
          longitude: dealerData.pickupDealerData.long,
          details: {
            pickUpContactName: dealerData.pickupDealerData.name,
            pickUpContactNumber: dealerData.pickupDealerData.mobileNumber,
            address: dealerData.pickupDealerData.correspondenceAddress,
          },
        },
        dropLocation: {
          latitude: dealerData.dropDealerData.lat,
          longitude: dealerData.dropDealerData.long,
          details: {
            dropContactName: dealerData.dropDealerData.name,
            dropContactNumber: dealerData.dropDealerData.mobileNumber,
            address: dealerData.dropDealerData.correspondenceAddress,
          },
        },
      };

      // //CALCULATE TOTAL KM AND SERVICE COST
      const costDetail = await axios.post(
        `${masterService}/${endpointMaster.getTotalKmAndServiceCost}`,
        locationDetails
      );
      if (!costDetail.data.success) {
        return res.status(200).json({
          success: false,
          error: costDetail.data.error,
        });
      }

      // Add Estimated totalKm and serviceCost to the existing data object
      const updatedData = {
        success: true,
        data: {
          estimatedTotalKm: costDetail.data.data.estimatedTotalKm,
          estimatedServiceCost: costDetail.data.data.estimatedServiceCost,
          estimatedTotalAmount: costDetail.data.data.estimatedTotalAmount,
          ...costDetail.data.data.estimatedTotalKmBetweenLocations,
          ...costDetail.data.data.estimatedTotalKmDurationBetweenLocations,
          ...locationDetails,
        },
      };

      res.json(updatedData);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/rsa/asp/mapView",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { aspId, caseDetailId, serviceId, activityId } = req.body;

      const [aspDetailResponse, response]: any = await Promise.all([
        //GET ASP Data (Lat & Long);
        axios.get(
          `${masterService}/${endpointMaster.asps.getAspDetails}?aspId=${aspId}`
        ),
        //GET CASE DETAILS
        axios({
          method: "get",
          url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}`,
          data: {
            caseDetailId,
            activityId,
          },
        }),
      ]);

      if (!aspDetailResponse.data.success) {
        return res.status(200).json({
          success: false,
          error: aspDetailResponse.data.error,
        });
      }

      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }
      if (!response.data.data.caseInformation) {
        return res.status(200).json({
          success: false,
          error: "Case information not found",
        });
      }
      const caseInformation = response.data.data.caseInformation;
      const caseData = response.data.data;
      const aspData = aspDetailResponse.data.data;
      const locationDetails: any = {
        caseDetailId: caseDetailId,
        activityId: activityId ? activityId : null,
        caseInformation: caseInformation,
        aspId: aspId,
        clientId: caseData.clientId,
        aspLocation: {
          latitude: aspData.latitude,
          longitude: aspData.longitude,
          details: {
            aspName: aspData.name,
            aspContactNumber: aspData.contactNumber,
            addressLineOne: aspData.addressLineOne,
            addressLineTwo: aspData.addressLineTwo,
          },
        },
        breakdownLocation: {
          latitude: caseInformation.breakdownLat,
          longitude: caseInformation.breakdownLong,
          details: {
            address: caseInformation.breakdownLocation,
          },
        },
      };

      //INCLUDE DROP LOCATION IF IT IS TOWING SERVICE
      if (serviceId == 1) {
        locationDetails.dropLocation = {
          latitude: caseInformation.dropLocationLat,
          longitude: caseInformation.dropLocationLong,
          details: {
            address: caseInformation.dropLocation,
          },
        };
      }

      locationDetails.activityDetail = {
        customerNeedToPay: response.data.activityDetail.customerNeedToPay,
        subServiceId:
          response.data.activityDetail.activityAspDetail.subServiceId,
        nonMembershipType: response.data.activityDetail.nonMembershipType,
        additionalChargeableKm:
          response.data.activityDetail.additionalChargeableKm,
      };

      //CALCULATE TOTAL KM AND SERVICE COST
      const costDetail = await axios.post(
        `${masterService}/${endpointMaster.rsaGetTotalKmAndServiceCost}`,
        locationDetails
      );
      if (!costDetail.data.success) {
        return res.status(200).json({
          success: false,
          error: costDetail.data.error,
        });
      }

      // Add Estimated totalKm and serviceCost to the existing data object
      const updatedData = {
        success: true,
        data: {
          nonMembershipType: costDetail.data.data.nonMembershipType,
          excessKm: costDetail.data.data.excessKm,
          estimatedTotalKm: costDetail.data.data.estimatedTotalKm,
          estimatedServiceCost: costDetail.data.data.estimatedServiceCost,
          estimatedAdditionalCharge:
            costDetail.data.data.estimatedAdditionalCharge,
          estimatedDiscountAmount: costDetail.data.data.estimatedDiscountAmount,
          estimatedTotalAmount: costDetail.data.data.estimatedTotalAmount,
          ...costDetail.data.data.estimatedTotalKmBetweenLocations,
          ...costDetail.data.data.estimatedTotalKmDurationBetweenLocations,
          ...locationDetails,
        },
      };

      res.json(updatedData);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/aspLiveLocation/update",
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${endpoint.case.createActivityAspLiveLocations}`,
        data,
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/getAspLiveLocation",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios({
        method: "post",
        url: `${caseServiceUrl}/${endpoint.case.GetActivityAspLiveLocations}`,
        data,
      });
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//LatLong convert to text file;
router.post("/latLongFile", authMiddleware, async (req, res) => {
  try {
    const { lat, long } = req.body;

    const folderPath = path.join(__dirname, "../../location");
    const filename = "location_log.txt";
    const filePath = path.join(folderPath, filename);

    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }

    const localTime = new Date().toLocaleString();
    const formattedLocalTime = localTime.replace(/[/,]/g, ":");

    const fileContent = `Local Time: ${formattedLocalTime}\nLatitude: ${lat}\nLongitude: ${long}\n`;

    fs.appendFileSync(filePath, fileContent);

    res.status(200).json({ message: "Location data saved to file" });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put(
  "/dealer/activity/payBalanceAmount",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.put(
        `${caseServiceUrl}/${endpoint.case.activityPayBalanceAmount}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityPayBalanceAmount}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityPayBalanceAmount}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityPayBalanceAmount}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put("/updateCaseClose", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.authUserRoleId = req.authUserRoleId;
    data.authUserId = req.authUserId;
    data.authUserData = req.authUserData;
    const response = await axios.put(
      `${caseServiceUrl}/${endpoint.case.updateCaseClose}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateCaseClose}`,
        data,
        response.data,
        req.authUserId
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${caseServiceUrl}/${endpoint.case.updateCaseClose}`,
        data,
        response.data,
        req.authUserId
      );
    }

    res.json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.updateCaseClose}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.put(
  "/updateCaseCancelled",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.authUserData = req.authUserData;
      const response = await axios.put(
        `${caseServiceUrl}/${endpoint.case.updateCaseCancelled}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateCaseCancelled}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateCaseCancelled}`,
          data,
          response.data,
          req.authUserId
        );
      }

      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateCaseCancelled}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/updateActivityCancelled",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.authUserRoleId = req.authUserRoleId;
      const response = await axios.put(
        `${caseServiceUrl}/${endpoint.case.activityCancelledReasonUpdate}`,
        data
      );

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityCancelledReasonUpdate}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityCancelledReasonUpdate}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityCancelledReasonUpdate}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/additionalChargeUpload",
  authMiddleware,
  uploadRateLimiter,
  AdditionalChargeUploadMiddleware,
  async (req: any, res: any) => {
    // Handle the uploaded files
    const files: any = req.files;
    try {
      // Handle the uploaded files
      // const files: any = req.files;
      const dataObject = {
        activityId: req.body.activityId,
        chargeId: req.body.chargeId,
        // fileNames: files.map((file: any) => file.filename),
        files: files,
      };

      // Process and store the files as required
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.uploadAdditionalCharge}`,
        dataObject
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.uploadAdditionalCharge}`,
          dataObject,
          response.data,
          req.authUserId
        );

        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploadAdditionalCharges", fileName);
          Utils.removeFileFromPath(filePath);
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.uploadAdditionalCharge}`,
          dataObject,
          response.data,
          req.authUserId
        );
      }

      res.json(response.data);
    } catch (error: any) {
      for (const file of files) {
        const fileName = file.filename;
        const filePath = path.join("./uploadAdditionalCharges", fileName);
        Utils.removeFileFromPath(filePath);
      }

      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.uploadAdditionalCharge}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get all attachments;
router.post(
  "/listAdditionalChargeAttachments",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getAdditionalChargeAllAttachment}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }
      if (response.data.data) {
        const masterResponse: any = await axios({
          method: "get",
          url: `${masterService}/${endpointMaster.getMasterCaseAdditionalChargeAttachmentData}`,
          data: response.data.data,
        });
        return res.status(200).json({
          success: true,
          message: "Attachments Fetched Successfully",
          data: masterResponse.data.data,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Delete Attachment;
router.post("/deleteAttachment", async (req: Request, res: Response) => {
  try {
    const data: any = req.body;

    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.deleteAttachment}`,
      data
    );
    if (response.data.success) {
      // Total Files;
      const fileNames = response.data.data.map((item: any) => item.fileName);

      // Iterate over each file name and delete the corresponding file;
      for (const fileName of fileNames) {
        const filePath = path.join("./uploads", fileName);
        const fileExists = await fileExistsAsync(filePath);

        if (fileExists) {
          fs.unlinkSync(filePath);
          console.log(`File ${fileName} deleted successfully`);
        } else {
          console.log(`File ${fileName} does not exist`);
        }
      }
      res.status(200).json({
        success: true,
        message: "Attachment deleted successfully",
      });
    } else {
      res.json(response.data);
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Delete Additional Charge Attachment;
router.post(
  "/deleteAdditionalChargeAttachment",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.deleteAdditionalChargeAttachment}`,
        data
      );

      if (response.data.success) {
        // Total Files;
        const fileNames = response.data.data.map((item: any) => item.fileName);

        // Iterate over each file name and delete the corresponding file;
        for (const fileName of fileNames) {
          const filePath = path.join("./uploadAdditionalCharges", fileName);
          const fileExists = await fileExistsAsync(filePath);

          if (fileExists) {
            fs.unlinkSync(filePath);
            console.log(`File ${fileName} deleted successfully`);
          } else {
            console.log(`File ${fileName} does not exist`);
          }
        }
        res.status(200).json({
          success: true,
          message: "Attachment deleted successfully",
        });
      } else {
        res.json(response.data);
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Delete Additional Charge Attachment By Charge;
router.post(
  "/deleteAdditionalAttachmentByCharge",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.deleteAdditionalAttachmentByCharge}`,
        data
      );

      if (response.data.success) {
        // Total Files;
        const fileNames = response.data.data.map((item: any) => item.fileName);

        // Iterate over each file name and delete the corresponding file;
        for (const fileName of fileNames) {
          const filePath = path.join("./uploadAdditionalCharges", fileName);
          const fileExists = await fileExistsAsync(filePath);

          if (fileExists) {
            fs.unlinkSync(filePath);
            console.log(`File ${fileName} deleted successfully`);
          } else {
            console.log(`File ${fileName} does not exist`);
          }
        }
        res.status(200).json({
          success: true,
          message: "Attachment deleted successfully",
        });
      } else {
        res.json(response.data);
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateDeliveryRequestPickupDateAndTime",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.put(
        `${caseServiceUrl}/${endpoint.case.updateDeliveryRequestPickupDateAndTime}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getUnbilledDealerDeliveryRequests",
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getUnbilledDealerDeliveryRequests}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateDealerInvoiceDetails",
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateDealerInvoiceDetails}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/dealerInvoice/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.query;

      //If logged user is finance admin then get dealers of finance admin and list invoices.
      if (req.authUserRoleId == 31) {
        const financeAdminDealers: any = await axios.post(
          `${masterService}/${subMasterDealers}/${endpointMaster.dealers.getDealerByFinanceAdminUser}`,
          {
            financeAdminUserId: req.authUserId,
          }
        );
        let financeAdminDealerCodes = [];
        if (financeAdminDealers && financeAdminDealers.data.success) {
          financeAdminDealerCodes = financeAdminDealers.data.data.map(
            (financeAdminDealer: any) => financeAdminDealer.code
          );
        }
        data.dealerCodes = financeAdminDealerCodes;
      }

      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealerInvoice/getList`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/dealerInvoice/view",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/dealerInvoice/view`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/interaction/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${masterService}/${endpointMaster.interactionGetFormData}`
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/addInteraction", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.createdById = req.authUserId;
    data.authUserData = req.authUserData;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.addInteraction}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/callInitiation", authMiddleware, async (req: any, res: any) => {
  req.body.createdById = req.authUserId;
  try {
    // master check
    let masterUrl = `${masterService}/${endpointMaster.callInitiation.validateSave}`;
    const masterResponse: any = await axios.post(masterUrl, req.body);
    if (masterResponse?.data.success) {
      let url = `${caseServiceUrl}/${endpoint.case.callInitiation}`;
      const response: any = await axios.post(url, req.body);
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.callInitiation}`,
          req.body,
          response.data,
          req.body.createdById
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.callInitiation}`,
          req.body,
          response.data,
          req.body.createdById
        );
      }
      res.status(200).json(response.data);
    } else {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.callInitiation}`,
        req.body,
        masterResponse.data,
        req.body.createdById
      );
      res.status(200).json(masterResponse.data);
    }
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.callInitiation}`,
      req.body,
      error.response.data,
      req.body.createdById
    );
    res.status(error.response.status).json(error.response.data);
  }
});
//case Info creation
router.post(
  "/createCaseInformation",
  authMiddleware,
  async (req: any, res: any) => {
    const data: any = req.body;
    data.createdById = req.authUserId;
    try {
      const caseCreateMasterDataResponse = await axios.post(
        `${masterService}/${endpointMaster.caseInformation.getCaseCreateMasterDetails}`,
        {
          makeId: data.vehicleMakeId,
          modelId: data.vehicleModelId,
          clientId: data.clientId,
        }
      );

      if (!caseCreateMasterDataResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.createCaseInformation}`,
          data,
          caseCreateMasterDataResponse.data,
          data.createdById
        );

        return res.status(200).json({
          success: false,
          error: caseCreateMasterDataResponse.data.error,
        });
      }

      const getCaseInformationRequestMasterData = await axios.post(
        `${masterService}/${endpointMaster.getCaseInformationRequestMasterData}`,
        {
          breakdownAreaId: data.breakdownAreaId,
        }
      );
      if (!getCaseInformationRequestMasterData.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.createCaseInformation}`,
          data,
          getCaseInformationRequestMasterData.data,
          data.createdById
        );
        return res.status(200).json({
          success: false,
          error: getCaseInformationRequestMasterData.data.error,
        });
      }

      const vehicleModel: string =
        caseCreateMasterDataResponse.data.data.vehicleModel.name;
      const vehicleMake: string =
        caseCreateMasterDataResponse.data.data.vehicleMake.name;
      const breakdownAreaRmId = getCaseInformationRequestMasterData.data.data
        .breakdownAreaData
        ? getCaseInformationRequestMasterData.data.data.breakdownAreaData.rmId
        : null;
      const clientName: string =
        caseCreateMasterDataResponse.data.data.client.name;
      const customerTollFreeNumber: string =
        caseCreateMasterDataResponse.data.data.client.customerTollFreeNumber;

      const finalData: any = {
        ...data,
        vehicleMake,
        vehicleModel,
        breakdownAreaRmId,
        clientName,
        customerTollFreeNumber,
      };
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.createCaseInformation}`,
        finalData
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.createCaseInformation}`,
          data,
          response.data,
          data.createdById
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.createCaseInformation}`,
          req.body,
          response.data,
          data.createdById
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.createCaseInformation}`,
        data,
        error.response.data,
        data.createdById
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/save/tempCaseFormDetail",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.saveTempCaseFormDetail}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.saveTempCaseFormDetail}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.saveTempCaseFormDetail}`,
          req.body,
          response.data,
          req.authUserId
        );
      }

      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.saveTempCaseFormDetail}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/remove/tempCaseFormDetail", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.removeTempCaseFormDetail}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Custom Report Export;
router.post("/checkCaseReport", authMiddleware, async (req: any, res: any) => {
  try {
    const payload = req.body;

    if (payload.columns.includes(88)) {
      if (!payload.columns.includes(87)) {
        return res.status(200).json({
          success: false,
          error:
            "Please select ASP PickupTime Difference of Actual vs Expected column",
        });
      }
    }

    if (payload.columns.includes(95)) {
      if (!payload.columns.includes(94)) {
        return res.status(200).json({
          success: false,
          error:
            "Please select Agent Time Difference of Pickup vs Assigned column",
        });
      }
    }

    if (payload.columns.includes(100)) {
      if (!payload.columns.includes(99)) {
        return res.status(200).json({
          success: false,
          error:
            "Please select Dealer Time Difference Payment Request Vs paid column",
        });
      }
    }

    if (req.authUserRoleId == 31) {
      const financeAdminDealers: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpointMaster.dealers.getDealerByFinanceAdminUser}`,
        {
          financeAdminUserId: req.authUserId,
        }
      );
      let financeAdminDealerIds = [];
      if (financeAdminDealers && financeAdminDealers.data.success) {
        financeAdminDealerIds = financeAdminDealers.data.data.map(
          (financeAdminDealer: any) => financeAdminDealer.id
        );
      }
      payload.dealers = financeAdminDealerIds;
    }

    let url = `${caseServiceUrl}/${endpoint.case.checkCaseReport}`;

    //Redirect the master Report Columns API;
    const response: any = await axios.post(url, payload);

    if (response.data.success) {
      let userObject = Object();
      if (response.data.data.masterTables.user.length > 0) {
        let userObjectReq = await axios.post(
          `${userMasterServiceUrl}/${userServiceEndpoint.master.getUserObjects}`,
          {
            masterTables: response.data.data.masterTables,
            tablePrimaryIds: response.data.data.tablePrimaryIds,
            tableColumns: response.data.data.tableColumns,
          },
          {
            maxBodyLength: Infinity,
          }
        );
        if (userObjectReq.data.success) {
          userObject = userObjectReq.data.data;
        }
      }
      let url = `${masterService}/${endpointMaster.masterReport}`;

      //Redirect the master Report Columns API;
      let result: any = await axios.post(
        url,
        {
          ...response.data.data,
          userObject,
        },
        {
          maxBodyLength: Infinity,
        }
      );

      if (result.data.success) {
        const dir = "./document/master/reports/";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(result.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `master_report_${dateFormatted}.${result.data.format}`
        );

        await fs.promises.writeFile(filePath, new Uint8Array(buffer));

        // In here you getting error report link also (If Error in Excel)
        res.status(200).json({
          success: result.data.success,
          message: result.data.message,
          path: filePath,
        });
      } else {
        res.status(200).json({
          success: result.data.success,
          errors: result.data.error,
        });
      }
    } else {
      //If It In Case You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
      res.status(200).json({
        success: response.data.success,
        errors: response.data.error,
      });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Column List for Custom Report
router.post(
  "/checkreportColumnsList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;
      payload.orgRoleId = req.authRoleId;

      let url = `${caseServiceUrl}/${endpoint.case.checkreportColumnsList}`;

      //Redirect the master Report Columns API;
      const response: any = await axios.post(url, payload);

      if (response.data.success) {
        res.status(200).json({
          success: response.data.success,
          data: response.data.data,
        });
      } else {
        //If It In Case You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
        res.status(200).json({
          success: response.data.success,
          errors: response.data.errors,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Role Based Column List
router.post(
  "/roleBasedColumnList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;
      const roleList = await axios.post(
        `${userServiceBaseUrl}/${userServiceEndpoint.listRole}`,
        {}
      );
      let url = `${caseServiceUrl}/${endpoint.case.roleBasedColumnList}`;

      //Redirect the master Report Columns API;
      const response: any = await axios.post(url, {
        ...payload,
        roleList: roleList.data.data.rows,
      });

      if (response.data.success) {
        res.status(200).json({
          success: response.data.success,
          data: response.data.data,
        });
      } else {
        //If It In Case You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
        res.status(200).json({
          success: response.data.success,
          errors: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Role Column List for Custom Report
router.post("/roleBasedColumn", authMiddleware, async (req: any, res: any) => {
  try {
    const payload = req.body;
    payload.orgRoleId = req.authRoleId;

    let url = `${caseServiceUrl}/${endpoint.case.roleBasedColumn}`;

    //Redirect the master Report Columns API;
    const response: any = await axios.post(url, payload);

    if (response.data.success) {
      res.status(200).json({
        success: response.data.success,
        data: response.data.data,
        message: response.data.message,
      });
    } else {
      //If It In Case You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
      res.status(200).json({
        success: response.data.success,
        errors: response.data.error,
      });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Delete Role Column List for Role Id
router.post(
  "/delRoleBasedColumn",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;

      let url = `${caseServiceUrl}/${endpoint.case.delRoleBasedColumn}`;

      //Redirect the master Report Columns API;
      const response: any = await axios.post(url, payload);

      if (response.data.success) {
        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
        });
      } else {
        //If It In Case You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
        res.status(200).json({
          success: response.data.success,
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Save Location Logs
router.post("/saveLocationLogsOld", async (req: any, res: any) => {
  const data = req.body;
  data.createdById = "customer";
  try {
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
        data,
        response.data,
        data.createdById
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
        req.body,
        response.data,
        data.createdById
      );
      // if (io) {
      //   console.log("before emitting================");
      //   io.emit(`locationTrack-${req.body.token}`, {
      //     latitude: req.body.latitude,
      //     longitude: req.body.longitude,
      //   });
      //   console.log("after emitting================");
      // }
    }
    res.json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
      data,
      error.response.data,
      data.createdById
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/saveLocationLogs",
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const data = req.body;
    const files: any = req.files;
    data.createdById = "customer";
    data.files = files;
    try {
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
          data,
          response.data,
          data.createdById
        );

        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
          req.body,
          response.data,
          data.createdById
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
        `${caseServiceUrl}/${endpoint.case.saveLocationLogs}`,
        data,
        error.response.data,
        data.createdById
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/sendLocationUrl", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.sendLocationUrl}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Get Case List
router.get(
  "/searchCasesForInteraction",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { searchKey, levelId } = req.query;
      const userId = req.authUserData?.id;
      const authUserRoleId = req.authUserRoleId;
      const url = `${caseServiceUrl}/${endpoint.case.searchCasesForInteraction}?searchKey=${searchKey || ""}${levelId ? `&levelId=${levelId}` : ""}${userId ? `&userId=${userId}` : ""}${authUserRoleId ? `&authUserRoleId=${authUserRoleId}` : ""}`;
      const response: any = await axios.get(url);
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(error.response?.data || {
        success: false,
        error: error.message,
      });
    }
  }
);

router.get("/getCaseList", authMiddleware, async (req: any, res: any) => {
  try {
    const {
      limit,
      offset,
      vehicleOrVinNumber,
      policyNumber,
      caseId,
      mobileNo,
    } = req.query;
    let url = `${caseServiceUrl}/${endpoint.case.getCaseList}?`;
    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (vehicleOrVinNumber) {
      url += `vehicleOrVinNumber=${vehicleOrVinNumber}&`;
    }
    if (policyNumber) {
      url += `policyNumber=${policyNumber}&`;
    }
    if (caseId) {
      url += `caseId=${caseId}&`;
    }
    if (mobileNo) {
      url += `mobileNo=${mobileNo}&`;
    }
    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }
    const response: any = await axios.get(url);
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }
    const masterResponse: any = await axios.post(
      `${masterService}/${endpointMaster.getCaseList}`,
      response.data.data
    );
    if (!masterResponse.data.success) {
      return res.status(200).json({
        success: false,
        message: masterResponse.data.message,
        error: masterResponse.data.error,
      });
    }
    return res.status(200).json({
      success: true,
      message: "Case list fetched successfully",
      data: masterResponse.data.data,
    });
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});
// Get Case Details
router.post(
  "/getCaseInformation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { caseId } = req.body;
      let url = `${caseServiceUrl}/${endpoint.case.getCaseInformation}`;
      const response: any = await axios.post(url, { caseId });
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }
      const masterResponse: any = await axios.post(
        `${masterService}/${endpointMaster.getCaseInformations}`,
        response.data.data
      );
      return res.status(200).json({
        success: true,
        message: "Case list fetched successfully",
        data: masterResponse.data.data,
      });
    } catch (error: any) {
      //Error Handling;
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Get Vehicle List
router.get("/getVehicleList", authMiddleware, async (req: any, res: any) => {
  try {
    const {
      limit,
      offset,
      vehicleOrVinNumber,
      policyNumber,
      caseId,
      mobileNo,
    } = req.query;
    let url = `${caseServiceUrl}/${endpoint.case.getVehicleList}?`;
    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (vehicleOrVinNumber) {
      url += `vehicleOrVinNumber=${vehicleOrVinNumber}&`;
    }
    if (policyNumber) {
      url += `policyNumber=${policyNumber}&`;
    }
    if (caseId) {
      url += `caseId=${caseId}&`;
    }
    if (mobileNo) {
      url += `mobileNo=${mobileNo}&`;
    }
    if (url.endsWith("&")) {
      url = url.slice(0, -1);
    }
    const response: any = await axios.get(url);
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }
    return res.status(200).json({
      success: true,
      message: "Vehicle list fetched successfully",
      data: response.data.data,
    });
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// Get Location Details from Key
router.post(
  "/getLocationDetails",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getLocationDetails}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/checkLocationExpiry", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.checkLocationExpiry}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/userNotificationList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getNotyLogList}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//SLA CASE AUTO CANCEL
router.post(
  "/caseAutoCancel",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.autoCaseCancel}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getCustomerEntitlementDetails",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      req.body.createdById = req.authUserId;
      let url = `${caseServiceUrl}/${endpoint.case.getCustomerEntitlementDetails}`;
      const response: any = await axios.post(url, req.body);
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.getCustomerEntitlementDetails}`,
          req.body,
          response.data,
          req.body.createdById
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.getCustomerEntitlementDetails}`,
          req.body,
          response.data,
          req.body.createdById
        );
      } else {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.getCustomerEntitlementDetails}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.getCustomerEntitlementDetails}`,
        req.body,
        error.response.data,
        req.body.createdById
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getCustomerServiceEntitlements",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      req.body.createdById = req.authUserId;
      let url = `${caseServiceUrl}/${endpoint.case.getCustomerServiceEntitlements}`;
      const response: any = await axios.post(url, req.body);
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.getCustomerServiceEntitlements}`,
          req.body,
          response.data,
          req.body.createdById
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.getCustomerServiceEntitlements}`,
          req.body,
          response.data,
          req.body.createdById
        );
      }
      res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.getCustomerServiceEntitlements}`,
        req.body,
        error.response.data,
        req.body.createdById
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Case Info;
router.post("/caseInfoList", authMiddleware, async (req: any, res: any) => {
  try {
    // const data = req.query;
    const data = req.body;
    data.authUserData = req.authUserData;
    data.levelId = req.authUserData.levelId;

    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.getAllCaseInfoList}`,
      data
    );
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }
    // Get all master data using case master data;
    const masterResponse: any = await axios({
      method: "get",
      url: `${masterService}/${endpointMaster.getMasterCaseInfoData}`,
      data: response.data.data.rows,
    });
    return res.status(200).json({
      success: true,
      message: "Case info list fetched successfully",
      data: {
        count: response.data.data.count,
        rows: masterResponse.data.data,
      },
    });
  } catch (error: any) {
    //Error Handling;
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/refundCaseInfoList", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    data.authUserData = req.authUserData;
    data.levelId = req.authUserData.levelId;

    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.getAllRefundCaseInfoList}`,
      data
    );
    if (!response.data.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }
    // Get all master data using case master data;
    const masterResponse: any = await axios({
      method: "get",
      url: `${masterService}/${endpointMaster.getMasterCaseInfoData}`,
      data: response.data.data.rows,
    });
    return res.status(200).json({
      success: true,
      message: "Refund case info list fetched successfully",
      data: {
        count: response.data.data.count,
        rows: masterResponse.data.data,
      },
    });
  } catch (error: any) {
    //Error Handling;
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/caseInfoGridList", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.query;
    data.authUserData = req.authUserData;

    data.levelId = req.authUserData.levelId;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.getCaseInfoGridList}`,
      data
    );
    if (!response.data.success) {
      return res.status(200).json(response.data);
    }

    const masterResponse: any = await axios({
      method: "get",
      url: `${masterService}/${endpointMaster.getCaseInfoGridData}`,
      data: response.data.data.rows,
    });
    return res.status(200).json({
      success: true,
      message: "Case info list fetched successfully",
      data: {
        count: response.data.data.count,
        rows: masterResponse.data.data,
      },
    });
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/rsa/getNspLocations",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { subServiceId, ...data } = req.body;
      const response = await axios({
        method: "get",
        url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}?`,
        data: {
          caseDetailId: data.caseDetailId,
          activityId: data.activityId ? data.activityId : null,
        },
      });
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${masterService}/${endpointMaster.getNspLocations}`,
          data,
          response.data,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: "No data found",
        });
      }

      let URL = `${masterService}/${endpointMaster.getNspLocations}`;

      const postData: any = {};

      // Limit and Offset;
      if (response.data.data.caseInformation) {
        postData.breakdownLat = response.data.data.caseInformation.breakdownLat;
        postData.breakdownLong =
          response.data.data.caseInformation.breakdownLong;
        postData.breakdownLocation =
          response.data.data.caseInformation.breakdownLocation;
        postData.dropLocationLat =
          response.data.data.caseInformation.dropLocationLat;
        postData.dropLocationLong =
          response.data.data.caseInformation.dropLocationLong;
        postData.dropLocation = response.data.data.caseInformation.dropLocation;
      }

      if (data.serviceId === 1) {
        //TOWING
        if (response.data.data.caseInformation) {
          postData.dropDealerId =
            response.data.data.caseInformation.dropDealerId;
        }
      }

      //Case Id
      if (data.caseDetailId) {
        postData.caseDetailId = data.caseDetailId;
      }

      if (response.data.data.caseNumber) {
        postData.caseNumber = response.data.data.caseNumber;
      }

      //INITIALLY CREATED AND NOT IMMEDIATE SERVICE 
      if (response.data.activityDetail.isInitiallyCreated == 1 && response.data.activityDetail.isImmediateService == 0) {
        postData.serviceScheduledDate =
          moment.tz(response.data.activityDetail.serviceInitiatingAt, "Asia/Kolkata").format("YYYY-MM-DD");
      } else if (response.data.activityDetail.isInitiallyCreated == 0) {
        //NOT INITIALLY CREATED
        postData.serviceScheduledDate = moment.tz(response.data.activityDetail.createdAt, "Asia/Kolkata").format("YYYY-MM-DD");
      } else {
        //INITIALLY CREATED AND IMMEDIATE SERVICE
        postData.serviceScheduledDate = response.data.data.date;
      }

      //Asp Name And Code Search
      if (data.search) {
        postData.search = data.search;
      }

      //3rd Party ASP Add and Remove
      if (data.isOwnPatrol) {
        postData.isOwnPatrol = data.isOwnPatrol;
      }

      // Filter Option;
      if (data.filterId) {
        postData.filterId = data.filterId;
      }

      if (data.serviceId) {
        postData.serviceId = data.serviceId;
      }

      postData.subServiceId = subServiceId;

      // Pass clientId from request body
      if (data.clientId) {
        postData.clientId = data.clientId;
      }

      const masterResponse: any = await axios.post(URL, postData);

      if (masterResponse.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${endpointMaster.getNspLocations}`,
          postData,
          masterResponse.data,
          req.authUserId
        );
      } else if (masterResponse.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${endpointMaster.getNspLocations}`,
          postData,
          masterResponse.data,
          req.authUserId
        );
      }

      res.json(masterResponse.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${endpointMaster.getNspLocations}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/updateCaseVin", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.updatedById = req.authUserId;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.updateCaseVin}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/updateCaseVehicleNumber",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.updatedById = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateCaseVehicleNumber}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateCaseVehicleType",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.updatedById = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateCaseVehicleType}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateCaseVehicleModel",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.updatedById = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateCaseVehicleModel}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/activities/acceptOrRejectCcDetail",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.aspActivityAcceptOrRejectCcDetail}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/activities/updateAspWaitingTime",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      if (data?.caseDate) {
        data.caseDate = moment
          .tz(data.caseDate, "DD-MM-YYYY", "Asia/Kolkata")
          .format("YYYY-MM-DD");
      }
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.aspActivityUpdateAspWaitingTime}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/approved/activities",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.aspInvoice.approvedActivityList}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/activity/encryption",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${process.env.RSA_BASE_URL}/case-pkg/activity/encryption`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/approved/activity/preview",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { encryptionKey, aspId } = req.body;
      const response = await axios.get(
        `${caseServiceUrl}/${endpoint.case.aspInvoice.approvedActivityPreview}?encryptionKey=${encryptionKey}&aspId=${aspId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/asp/invoice/create",
  authMiddleware,
  upload.single("file"),
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.activity_id =
        data.activity_id && !Array.isArray(data.activity_id)
          ? data.activity_id.slice(1, -1).split(",")
          : data.activity_id;
      data.from = "VDM";

      data.apiLogRequest = {
        from: data.from,
        activity_id: data.activity_id,
        asp_code: data.asp_code,
        invoice_number: data.invoice_number,
        irn: data.irn || "",
        invoice_date: data.invoice_date || "",
      };

      const invoice_copy: any = {};
      if (req.file) {
        data.apiLogRequest.fileMimeType = req.file.mimetype;
        data.apiLogRequest.fileOriginalName = req.file.originalname;

        invoice_copy.mimetype = req.file.mimetype;
        invoice_copy.originalname = req.file.originalname;
        const bufferData = Buffer.from(req.file.buffer);
        const base64Data = bufferData.toString("base64");
        invoice_copy.base64Data = base64Data;
      }
      data.invoice_copy = invoice_copy;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.aspInvoice.create}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/asp/invoice/list", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.aspInvoice.list}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/asp/invoice/view", authMiddleware, async (req: any, res: any) => {
  try {
    const { invoiceId } = req.body;
    const response = await axios.get(
      `${caseServiceUrl}/${endpoint.case.aspInvoice.view}?invoiceId=${invoiceId}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Create or Update;
router.post(
  "/updateCaseSlaViolateReason",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      data.userId = userId;
      console.log(
        `${caseServiceUrl}/${endpoint.case.updateCaseSlaViolateReason}`
      );
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateCaseSlaViolateReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspInvoice/pushOldCasesToAspPortal",
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.aspInvoicePushOldCasesToAspPortal}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getLorryReceiptDetail",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getLorryReceiptDetail}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.lorryReceiptMasterDetail}`,
        response.data.data
      );
      res.json(masterResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/uploadDealerDocument",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      const data = {
        attachmentTypeId: req.body.attachmentTypeId,
        attachmentOfId: req.body.attachmentOfId,
        entityId: req.body.entityId,
        files: files,
        attachmentIds: req.body.attachmentIds ? req.body.attachmentIds : null,
        authUserId: req.authUserId || null,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.uploadDealerDocument}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.uploadDealerDocument}`,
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
          `${caseServiceUrl}/${endpoint.case.uploadDealerDocument}`,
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
        `${caseServiceUrl}/${endpoint.case.uploadDealerDocument}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateDealerDocumentComments",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateDealerDocumentComments}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateDealerDocumentComments}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateDealerDocumentComments}`,
          data,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateDealerDocumentComments}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/removeOldLogs", async (req: Request, res: Response) => {
  try {
    const data: any = req.body;
    const DAYS_TO_KEEP = process.env.DAYS_TO_KEEP_LOGS || 31;
    if (data?.logType == "audit") {
      const AUDIT_LOG_DIR = path.join(__dirname, "..", "..", "auditLogs");
      const response = await Utils.removeOldLogs(
        AUDIT_LOG_DIR,
        "audit",
        DAYS_TO_KEEP
      );
      return res.status(200).json(response);
    } else if (data?.logType == "error") {
      const ERROR_LOG_DIR = path.join(__dirname, "..", "..", "logs");
      const response = await Utils.removeOldLogs(
        ERROR_LOG_DIR,
        "error",
        DAYS_TO_KEEP
      );
      return res.status(200).json(response);
    } else {
      return res.status(200).json({ success: true });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/export/dealerWalletLogs",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;

      //If logged user is finance admin then get dealers of finance admin and list the wallet logs.
      if (data.roleId == 31) {
        const financeAdminDealers: any = await axios.post(
          `${masterService}/${subMasterDealers}/${endpointMaster.dealers.getDealerByFinanceAdminUser}`,
          {
            financeAdminUserId: req.authUserId,
          }
        );
        let financeAdminDealerCodes = [];
        if (financeAdminDealers && financeAdminDealers.data.success) {
          financeAdminDealerCodes = financeAdminDealers.data.data.map(
            (financeAdminDealer: any) => financeAdminDealer.code
          );
        }
        data.dealerCodes = financeAdminDealerCodes;
      }

      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/export/dealerWalletLogs`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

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

router.get("/rsa/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { id } = req.query;
    const response: any = await axios.post(
      `${masterService}/${endpointMaster.getRsaFormData}`,
      {
        tempCaseFormDetailId: id,
      }
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/rsa/getAdditionalServiceRequestFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response: any = await axios.get(
        `${masterService}/${endpointMaster.getAdditionalServiceRequestFormData}`
      );
      console.log( `${masterService}/${endpointMaster.getAdditionalServiceRequestFormData}`);
      
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/getCallInitiationList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const {
        limit,
        offset,
        searchKey,
        clientId,
        subjectId,
        dispositionId,
        callFromId,
        startDate,
        endDate,
      } = req.query;
      let url = `${caseServiceUrl}/${endpoint.case.callInitiationList}?`;

      if (limit) {
        url += `limit=${limit}&`;
      }
      if (offset) {
        url += `offset=${offset}&`;
      }
      if (searchKey) {
        url += `searchKey=${searchKey}&`;
      }
      if (clientId) {
        url += `clientId=${clientId}&`;
      }
      if (subjectId) {
        url += `subjectId=${subjectId}&`;
      }
      if (dispositionId) {
        url += `dispositionId=${dispositionId}&`;
      }
      if (callFromId) {
        url += `callFromId=${callFromId}&`;
      }
      if (startDate) {
        url += `startDate=${startDate}&`;
      }
      if (endDate) {
        url += `endDate=${endDate}&`;
      }

      url += `authUserId=${req.authUserId}&`;
      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }
      const response: any = await axios.get(url);
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      const masterResponse: any = await axios.post(
        `${masterService}/${endpointMaster.callInitiation.getCallInitiationList}`,
        response.data.data.rows
      );
      return res.status(200).json({
        success: true,
        message: "Data fetched successfully",
        data: {
          count: response.data.data.count,
          rows: masterResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/processNonMembership",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityProcessNonMembership}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityProcessNonMembership}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityProcessNonMembership}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityProcessNonMembership}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/storeAdditionalPaymentDisagreement",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.storeAdditionalPaymentDisagreement}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.storeAdditionalPaymentDisagreement}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.storeAdditionalPaymentDisagreement}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.storeAdditionalPaymentDisagreement}`,
        req.body,
        error.response?.data || error.message,
        req.authUserId
      );
      res.status(error.response?.status || 500).json(
        error.response?.data || {
          success: false,
          error: error.message,
        }
      );
    }
  }
);

router.post("/activity/paymentStatusUpdate", async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.activityPaymentStatusUpdate}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityPaymentStatusUpdate}`,
        data,
        response.data,
        ""
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${caseServiceUrl}/${endpoint.case.activityPaymentStatusUpdate}`,
        data,
        response.data,
        ""
      );
    }
    res.json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.activityPaymentStatusUpdate}`,
      req.body,
      error.response.data,
      ""
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/activity/checkPaymentLinkExpiredOrNot",
  authMiddleware,
  async (req: Request, res: Response) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/nonMembership/checkPaymentLinkExpiredOrNot`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/resendPaymentLink",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityResendPaymentLink}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityResendPaymentLink}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityResendPaymentLink}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityResendPaymentLink}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/rsa/activityRequest",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const {
        serviceId,
        activityId,
        isSelf,
        assignedToSelfActivityDetails,
        ...data
      } = req.body;

      const [validateSendRequestResponse, aspDetailResponse, response] =
        await Promise.all([
          // CHECK REQUEST HAS ALREADY BEEN SENT OR NOT
          axios({
            method: "get",
            url: `${caseServiceUrl}/${endpoint.case.validateSendRequest}`,
            data: {
              caseDetailId: data.caseDetailId,
              aspId: data.aspId,
              subServiceId: data.subServiceId,
              // ignoreActiveActivityExistsCondition: true,
            },
          }),
          // GET ASP Data (Lat & Long);
          axios.get(
            `${masterService}/${endpointMaster.asps.getAspDetails}?aspId=${data.aspId}`
          ),
          // GET CASE DETAIL
          axios({
            method: "get",
            url: `${caseServiceUrl}/${endpoint.case.getCaseDetail}`,
            data: {
              caseDetailId: data.caseDetailId,
              activityId: activityId ? activityId : null, // For additional service request - towing, custody others, cab assistance others, case creation, rejection we have used this activityID to get the notes
            },
          }),
        ]);

      if (!validateSendRequestResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          validateSendRequestResponse.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: validateSendRequestResponse.data.error,
        });
      }

      if (!aspDetailResponse.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          aspDetailResponse.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: aspDetailResponse.data.error,
        });
      }

      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          response.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }

      if (!response.data.data.caseInformation) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          req.body,
          "Case information not found",
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: "Case information not found",
        });
      }

      // CHECK OWN PATROL VEHICLE EXISTS OR NOT
      if (data?.isOwnPatrol && !data?.ownPatrolVehicleExists) {
        return res.status(200).json({
          success: false,
          error:
            "No vehicle is added to this ASP. Please add the vehicle in the COCO Vehicle Masters.",
        });
      }

      const caseData = response.data.data;
      const clientId = caseData.clientId;
      const aspData = aspDetailResponse.data.data;
      const latLong: any = {
        caseDetailId: data.caseDetailId,
        caseInformation: caseData.caseInformation,
        aspId: data.aspId,
        aspLocation: {
          latitude: aspData.latitude,
          longitude: aspData.longitude,
        },
        clientId: clientId,
        breakdownLocation: {
          latitude: caseData.caseInformation.breakdownLat,
          longitude: caseData.caseInformation.breakdownLong,
        },
      };

      //INCLUDE DROP LOCATION IF IT IS TOWING SERVICE
      if (serviceId == 1) {
        latLong.dropLocation = {
          latitude: caseData.caseInformation.dropLocationLat,
          longitude: caseData.caseInformation.dropLocationLong,
        };
      }

      //NOTES RELATED DATA WILL BE TAKEN FROM GIVEN ACTIVITY ON ABOVE GET CASE DETAIL FUNCTION.
      //IF THE CUSTODY REQUEST OR CAB ASSISTANCE IS MYSELF THEN NOTES RELATED DATA WILL COME FROM ADDITIONAL SERVICE FUNCTION. 
      //FOR CUSTODY REQUEST OR CAB ASSISTANCE SELF, ACTIVITY ID WILL NOT BE PASSED SINCE WE ARE GOING TO CREATE ACTIVITY NOW ONLY.
      //For additional service request - towing, custody others,cab assistance others, case creation update activity details
      let activityNoteDetails = [];
      let activityNoteResponse = null;

      //GET NOTES FROM ACTIVITY IF ACTIVITY ID EXISTS (FOR UPDATE ACTIVITY REQUEST AND REJECTION SCENARIOS)
      if (activityId && response.data.activityDetail) {
        activityNoteResponse = await axios({
          method: "post",
          url: `${caseServiceUrl}/${endpoint.case.getActivityNotes}`,
          data: {
            caseDetailId: data.caseDetailId,
            serviceId: serviceId,
            subServiceId: data.subServiceId,
          },
        });
        if (!activityNoteResponse.data.success) {
          Utils.logErrorToFile(
            `${caseServiceUrl}/${endpoint.case.activityRequest}`,
            req.body,
            activityNoteResponse.data.error,
            req.authUserId
          );

          return res.status(200).json({
            success: false,
            error: activityNoteResponse.data.error,
          });
        }
      }

      if (
        activityId &&
        response.data.activityDetail &&
        !response.data.activityDetail.activityAspDetail.aspId &&
        activityNoteResponse
      ) {
        //GET NOTES FROM ACTIVITY FOR UPDATE ACTIVITY REQUEST
        latLong.activityDetail = {
          customerNeedToPay:
            activityNoteResponse.data.data.notes.customerNeedToPay,
          subServiceId: data.subServiceId,
          nonMembershipType:
            activityNoteResponse.data.data.notes.nonMembershipType,
          additionalChargeableKm:
            activityNoteResponse.data.data.notes.additionalChargeableKm,
        };
        activityNoteDetails = activityNoteResponse.data.data.notes;
        latLong.activityId = activityId;

        // //COMMENTED: OLD CODE - USING ACTIVITY DETAIL DIRECTLY FROM RESPONSE
        // latLong.activityDetail = {
        //   customerNeedToPay: response.data.activityDetail.customerNeedToPay,
        //   subServiceId: data.subServiceId,
        //   nonMembershipType: response.data.activityDetail.nonMembershipType,
        //   additionalChargeableKm:
        //     response.data.activityDetail.additionalChargeableKm,
        // };
        // latLong.activityId = activityId;
      } else if (isSelf == 1) {
        //For custody myself and cab assistance myself create new activity
        latLong.activityDetail = {
          customerNeedToPay: assignedToSelfActivityDetails.customerNeedToPay,
          subServiceId: data.subServiceId,
          nonMembershipType: assignedToSelfActivityDetails.nonMembershipType,
          additionalChargeableKm:
            assignedToSelfActivityDetails.additionalChargeableKm,
        };
        latLong.apiType = "rsaCreateActivityRequest";
      } else if (
        activityId &&
        response.data.activityDetail &&
        response.data.activityDetail.activityAspDetail.aspId &&
        activityNoteResponse
      ) {
        //For rejection create new activity - GET NOTES FROM REJECTED SERVICE AND USE IT FOR NEW ACTIVITY
        latLong.activityDetail = {
          customerNeedToPay:
            activityNoteResponse.data.data.notes.customerNeedToPay,
          subServiceId: data.subServiceId,
          nonMembershipType:
            activityNoteResponse.data.data.notes.nonMembershipType,
          additionalChargeableKm:
            activityNoteResponse.data.data.notes.additionalChargeableKm,
        };
        activityNoteDetails = activityNoteResponse.data.data.notes;
        // data.ignoreActiveActivityExistsCondition = true;
        latLong.apiType = "rsaCreateActivityRequest";
      }

      //CALCULATE TOTAL KM AND CUSTOMER RATE CARD
      const costDetail = await axios.post(
        `${masterService}/${endpointMaster.rsaGetTotalKmAndServiceCost}`,
        latLong
      );
      if (!costDetail.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          latLong,
          costDetail.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: costDetail.data.error,
        });
      }

      //CALCULATE ASP SERVICE COST
      const aspServiceCostData: any = {
        caseDetailId: data.caseDetailId,
        aspId: data.aspId,
        subServiceId: data.subServiceId,
        totalKm: costDetail.data.data.estimatedTotalKm,
        caseDate: moment
          .tz(caseData.createdAt, "Asia/Kolkata")
          .format("YYYY-MM-DD"),
        typeId: 1,
      };

      //For additional service request - towing, custody others,cab assistance others, case creation update activity details
      if (
        activityId &&
        response.data.activityDetail &&
        !response.data.activityDetail.activityAspDetail.aspId
      ) {
        aspServiceCostData.activityId = activityId;
      } else if (isSelf == 1) {
        //For custody myself and cab assistance myself create new activity
        aspServiceCostData.apiType = "rsaCreateActivityRequest";
      } else if (
        activityId &&
        response.data.activityDetail &&
        response.data.activityDetail.activityAspDetail.aspId
      ) {
        //For rejection create new activity
        aspServiceCostData.apiType = "rsaCreateActivityRequest";
      }

      const aspServiceCostDetail = await axios.post(
        `${masterService}/${endpointMaster.getAspServiceCost}`,
        aspServiceCostData
      );
      if (!aspServiceCostDetail.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          aspServiceCostData,
          aspServiceCostDetail.data.error,
          req.authUserId
        );

        return res.status(200).json({
          success: false,
          error: aspServiceCostDetail.data.error,
        });
      }

      // Add totalKm and serviceCost to the existing data object
      const updatedData = {
        ...data,
        estimatedTotalKmBetweenLocations:
          costDetail.data.data.estimatedTotalKmBetweenLocations,
        estimatedTotalKmDurationBetweenLocations:
          costDetail.data.data.estimatedTotalKmDurationBetweenLocations,
        estimatedTotalKm: costDetail.data.data.estimatedTotalKm,
        estimatedTotalDuration: costDetail.data.data.estimatedTotalDuration,
        estimatedServiceCost: costDetail.data.data.estimatedServiceCost,
        estimatedTotalTax: costDetail.data.data.estimatedTotalTax,
        estimatedTotalAmount: costDetail.data.data.estimatedTotalAmount,
        estimatedAspServiceCost: aspServiceCostDetail.data.data.aspServiceCost,
        estimatedAspTotalTax: aspServiceCostDetail.data.data.aspTotalTax,
        estimatedAspTotalAmount: aspServiceCostDetail.data.data.aspTotalAmount,
        aspRateCard: {
          rangeLimit: aspServiceCostDetail.data.data.aspRateCard.range_limit,
          belowRangePrice:
            aspServiceCostDetail.data.data.aspRateCard.below_range_price,
          aboveRangePrice:
            aspServiceCostDetail.data.data.aspRateCard.above_range_price,
          waitingChargePerHour:
            aspServiceCostDetail.data.data.aspRateCard.waiting_charge_per_hour,
          emptyReturnRangePrice:
            aspServiceCostDetail.data.data.aspRateCard.empty_return_range_price,
        },
        ownPatrolVehicleRegistrationNumber: aspDetailResponse.data
          .ownPatrolVehicleData
          ? aspDetailResponse.data.ownPatrolVehicleData
            .vehicleRegistrationNumber
          : null,
        cocoAspTechnicianId: aspDetailResponse.data.cocoAspTechnicianData
          ? aspDetailResponse.data.cocoAspTechnicianData.id
          : null,
        cocoAspTechnicianName: aspDetailResponse.data.cocoAspTechnicianData
          ? aspDetailResponse.data.cocoAspTechnicianData.name
          : null,
        // clientRateCard: {
        //   clientId: clientId,
        //   rangeLimit:
        //     costDetail.data.data.customerNonMembershipRateCard?.range_limit ||
        //     null,
        //   belowRangePrice:
        //     costDetail.data.data.customerNonMembershipRateCard
        //       ?.below_range_price || null,
        //   aboveRangePrice:
        //     costDetail.data.data.customerNonMembershipRateCard
        //       ?.above_range_price || null,
        //   waitingChargePerHour: null,
        // },
        authUserId: req.authUserId ? req.authUserId : null,
      };

      if (costDetail.data.data.customerNonMembershipRateCard) {
        updatedData.clientRateCard = {
          clientId: clientId,
          rangeLimit:
            costDetail.data.data.customerNonMembershipRateCard.range_limit,
          belowRangePrice:
            costDetail.data.data.customerNonMembershipRateCard
              .below_range_price,
          aboveRangePrice:
            costDetail.data.data.customerNonMembershipRateCard
              .above_range_price,
          waitingChargePerHour: null,
        };
      }

      // IF ACTIVITY EXISTS AND NO ASP ASSIGNED THEN IT WILL BE UPDATE ACTIVITY.
      // IF ACTIVITY EXISTS AND ASP ASSIGNED THEN IT WILL BE NEW ACTIVITY CREATION (ASP REJECT && CUSTODY SELF && CAB ASSISTANCE SELF SCENARIO).
      let apiUrl = `${caseServiceUrl}/${endpoint.case.activityRequest}`;

      //For additional service request - towing, custody others, cab assistance others, case creation update activity details
      if (
        activityId &&
        response.data.activityDetail &&
        !response.data.activityDetail.activityAspDetail.aspId
      ) {
        updatedData.activityId = response.data.activityDetail.id;
        updatedData.activityAspDetailId =
          response.data.activityDetail.activityAspDetail.id;

        //UPDATE ACTIVITY URL
        apiUrl = `${caseServiceUrl}/${endpoint.case.updateActivityRequest}`;
        updatedData.sendCrmPushNotification = true;
        updatedData.saveActivityNote = 1;
        updatedData.activityNoteDetails = activityNoteDetails;
      } else if (isSelf == 1) {
        //For custody myself and cab assistance myself create new activity
        updatedData.saveActivityNote = 1;
        updatedData.activityNoteDetails = assignedToSelfActivityDetails;

        //SERVICE EXPECTED CONFIGURATION
        updatedData.saveServiceExpectedConfig = 1;
        updatedData.isInitiallyCreated = 0;
        updatedData.isImmediateService = 1;
        updatedData.serviceInitiatingAt = null;
        updatedData.serviceExpectedAt = null;
        updatedData.aspAutoAllocation = 0;
        updatedData.sendCrmPushNotification = false;
      } else if (
        activityId &&
        response.data.activityDetail &&
        response.data.activityDetail.activityAspDetail.aspId
      ) {
        //For rejection create new activity
        updatedData.saveActivityNote = 1;
        updatedData.activityNoteDetails = activityNoteDetails;

        //SERVICE EXPECTED CONFIGURATION
        updatedData.saveServiceExpectedConfig = 1;
        updatedData.isInitiallyCreated = 0;
        updatedData.isImmediateService = 1;
        updatedData.serviceInitiatingAt = null;
        updatedData.serviceExpectedAt = null;
        updatedData.aspAutoAllocation = 0;

        //GET AGENT PICKED AT FROM REJECTED OR CANCELLED ACTIVITY AND SAVE THAT IN NEW ACTIVITY FOR RSA CRM CASE.
        updatedData.saveAgentPickedAt = 1;
        // updatedData.agentPickedAt = response.data.activityDetail.agentPickedAt;
        //SAVE CURRENT DATE TIME AS AGENT PICKED AT FOR NEW ACTIVITY CREATED FOR REJECTED OR CANCELLED ACTIVITY IN RSA CRM CASE.
        updatedData.agentPickedAt = new Date();
        updatedData.sendCrmPushNotification = true;
      }

      //create activity request with totalKm and serviceCost;
      const createActivityRequest = await axios.post(apiUrl, updatedData);

      if (createActivityRequest.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          updatedData,
          createActivityRequest.data,
          req.authUserId
        );
      } else if (createActivityRequest.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityRequest}`,
          updatedData,
          createActivityRequest.data,
          req.authUserId
        );
      }

      // Respond with the updated data
      res.json(createActivityRequest.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityRequest}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/process/policyInterestedCustomer",
  authMiddleware,
  async (req: any, res: any) => {
    const data = req.body;
    try {
      data.createdById = req.authUserId;
      data.authUserData = req.authUserData;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.processPolicyInterestedCustomer}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.processPolicyInterestedCustomer}`,
          data,
          response.data,
          data.createdById
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.processPolicyInterestedCustomer}`,
          data,
          response.data,
          data.createdById
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.processPolicyInterestedCustomer}`,
        data,
        error.response.data,
        data.createdById
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/sendPolicyInterestedCustomerReport",
  async (req: any, res: any) => {
    const data = req.body;
    try {
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getPolicyInterestedCustomer}`,
        data
      );

      if (response.data.success) {
        const mailConfiguration = await axios.post(
          `${masterService}/${endpointMaster.mailConfigurations.getById}`,
          {
            id: 2, //POLICY INTERESTED CUSTOMER
          }
        );
        if (!mailConfiguration.data.success) {
          return res.status(200).json({
            success: false,
            error: mailConfiguration.data.error,
          });
        }

        const dir = "./document/report";
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }

        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `policy-interested-customer-${dateFormatted}.${response.data.format}`
        );

        await fs.promises.writeFile(filePath, new Uint8Array(buffer));
        const oneDayAgo = moment()
          .tz("Asia/Kolkata")
          .subtract(1, "days")
          .format("DD-MM-YYYY");

        const emailData = {
          subject: `Policy Interested Customer Report On ${oneDayAgo}`,
          templateFileName: "policy-interested-customer-report.html",
          toEmail: mailConfiguration.data.data.toEmail.split(","),
          ccEmail: mailConfiguration.data.data.ccEmail
            ? mailConfiguration.data.data.ccEmail.split(",")
            : null,
          content: `Kindly find the attachment for the policy interested customers`,
          portalLogoUrl: `${process.env.API_GATEWAY_URL}images/portalLogo.png`,
          attachmentFileName: `policy-interested-customer-${dateFormatted}.${response.data.format}`,
          attachmentFilePath: filePath,
          debugDetails: response.data.debugDetails,
        };
        const sendMailResponse = await emailNotification(emailData);

        //DELETE ATTACHMENT FROM PATH
        const fileExists = await fs.promises
          .access(filePath)
          .then(() => true)
          .catch(() => false);

        if (!fileExists) {
          return res.status(200).json({
            success: false,
            error: "File not found",
          });
        }
        await fs.promises.unlink(filePath);

        if (!sendMailResponse.success) {
          return res.status(200).json({
            success: false,
            error: sendMailResponse.error,
          });
        }

        res.status(200).json({
          success: response.data.success,
          message: "Report sent successfully",
        });
      } else {
        res.status(200).json({
          success: response.data.success,
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/uploadAccidentalDocument",
  optionalAuthMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      // const files: any = req.files;
      const data = {
        attachmentTypeId: req.body.attachmentTypeId,
        attachmentOfId: req.body.attachmentOfId,
        entityId: req.body.entityId,
        // fileNames: files.map((file: any) => file.filename),
        files: files,
        attachmentIds: req.body.attachmentIds ? req.body.attachmentIds : null,
        linkId: req.body.linkId ? req.body.linkId : null,
        linkToken: req.body.linkToken ? req.body.linkToken : null,
        authUserId: req.authUserId || null,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.uploadAccidentalDocument}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.uploadAccidentalDocument}`,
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
          `${caseServiceUrl}/${endpoint.case.uploadAccidentalDocument}`,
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
        `${caseServiceUrl}/${endpoint.case.uploadAccidentalDocument}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateAccidentalDocumentRemarks",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateAccidentalDocumentRemarks}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateAccidentalDocumentRemarks}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateAccidentalDocumentRemarks}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateAccidentalDocumentRemarks}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updateIssueIdentification",
  authMiddleware,
  uploadRateLimiter,
  uploadIssueIdentificationAttachment,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      const data = {
        entityId: req.body.entityId, //ACTIVITY ID
        issueComments: req.body.issueComments ? req.body.issueComments : null,
        attachments:
          req.body.attachments && req.body.attachments.length > 0
            ? req.body.attachments
            : [],
        authUserId: req.authUserId,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateIssueIdentification}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateIssueIdentification}`,
          data,
          response.data,
          req.authUserId
        );

        if (req.body.attachments && req.body.attachments.length > 0) {
          for (const file of req.body.attachments) {
            const fileName = file.fileName;
            const filePath = path.join("./uploads", fileName);
            Utils.removeFileFromPath(filePath);
          }
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateIssueIdentification}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateIssueIdentification}`,
        req.body,
        error.response.data,
        req.authUserId
      );

      if (req.body.attachments && req.body.attachments.length > 0) {
        for (const file of req.body.attachments) {
          const fileName = file.fileName;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      }
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/rsa/approve/activity",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.rsaApproveActivity}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.rsaApproveActivity}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.rsaApproveActivity}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.rsaApproveActivity}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get asp activity statuses
router.post(
  "/getAspActivityStatuses",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getAspActivityStatuses}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/customerServiceEntitlement", async (req: any, res: any) => {
  try {
    console.log("seeder/customerServiceEntitlement");
    //Main URL;
    let url = `${caseServiceUrl}/${endpoint.case.seeders.getAllSeeders}/customerServiceEntitlement`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/elasticsearch", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.updatedById = req.authUserId;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.elasticsearch.elasticsearch}`,
      data
    );
    if (!response?.data?.success) {
      return res.status(200).json({
        success: false,
        error: response.data.error,
      });
    }

    if (
      response?.data?.success &&
      // response?.data?.searchResults &&
      data.isSearchFromCallInitiation &&
      data.isSearchFromCallInitiation == 1
    ) {
      const callInitiationRequest = {
        subjectId: 392, //RSA
        clientId: data.clientId,
        contactName:
          response?.data?.data?.customer?.[0]?._source?.policies?.name || null,
        mobileNumber:
          response?.data?.data?.customer?.[0]?._source?.mobileNumber.toString() ||
          data.mobileNumber ||
          null,
        callFromId: 375, //CUSTOMER
        dispositionId: 3, //Breakdown
        remarks: data.callInitiationRemarks,
        createdById: req.authUserId,
      };

      const callInitiationValidateResponse: any = await axios.post(
        `${masterService}/${endpointMaster.callInitiation.validateSave}`,
        callInitiationRequest
      );
      if (!callInitiationValidateResponse.data.success) {
        res.status(200).json(callInitiationValidateResponse.data);
      }

      const callInitiationResponse: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.callInitiation}`,
        callInitiationRequest
      );
      if (!callInitiationResponse.data.success) {
        res.status(200).json(callInitiationResponse.data);
      }
      response.data.callInitiationId =
        callInitiationResponse.data.callInitiationId;
    }
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/elasticsearch/indexData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.elasticsearch.indexData}`,
        data
      );
      return res.json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/elasticsearch/createMappings",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.updatedById = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.elasticsearch.createMappings}`,
        data
      );
      return res.json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/elasticsearch/vehicle",
  // authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.elasticsearch.vehicleSave}`,
        data
      );
      return res.json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/elasticsearch/policy",
  // authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.elasticsearch.policySave}`,
        data
      );
      return res.json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/rsaServiceDetails", authMiddleware, async (req: any, res: any) => {
  try {
    const { activityId } = req.query;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.rsaServiceDetails}?activityId=${activityId}`,
      {
        activityId: activityId,
      }
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/rsaActivityInventory",
  authMiddleware,
  uploadRateLimiter,
  uploadRsaActivityInventoryAttachment,
  async (req: any, res: any) => {
    try {
      req.body.createOrUpdatebyId = req.authUserId;
      req.body.authUserData = req.authUserData;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.rsaActivityInventory}`,
        req.body
      );

      if (response.data.success == false) {
        if (req.body.attachments && req.body.attachments.length > 0) {
          for (const file of req.body.attachments) {
            const fileName = file.fileName;
            const filePath = path.join("./uploads", fileName);
            Utils.removeFileFromPath(filePath);
          }
        }
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.rsaActivityInventory}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.rsaActivityInventory}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      if (req.body.attachments && req.body.attachments.length > 0) {
        for (const file of req.body.attachments) {
          const fileName = file.fileName;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      }
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.rsaActivityInventory}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      return res.status(500).json(error.response.data);
    }
  }
);

// Delete 2 months older logs
const deleteFilesInDirectory = (directoryPath: any, prefix: any) => {
  try {
    const files = fs.readdirSync(directoryPath);

    // Iterate through each file in the directory
    for (const file of files) {
      if (file.startsWith(prefix)) {
        const filePath = path.join(directoryPath, file);

        // Delete the file
        fs.unlinkSync(filePath);
      }
    }
  } catch (err) {
    console.error("Error deleting files:", err);
  }
};

router.post("/addReminder", authMiddleware, async (req: any, res: any) => {
  try {
    // master check
    let configMasterUrl = `${masterService}/${endpointMaster.configs.checkConfigExists}`;
    let reminderMasterUrl = `${masterService}/${endpointMaster.reminder.reminderTimeSettingsCheck}`;
    let body: any = {};
    if (req.body.priority) body.priority = req.body.priority;
    if (req.body.type) body.type = req.body.type;
    if (req.body.status) body.status = req.body.status;

    const [configMasterResponse, reminderMasterResponse] = await Promise.all([
      axios.post(configMasterUrl, body),
      axios.post(reminderMasterUrl, req.body.reminder),
    ]);

    if (
      configMasterResponse?.data.success &&
      reminderMasterResponse?.data.success
    ) {
      req.body.createdById = req.authUserId;
      req.body.authUserRoleId = req.authUserRoleId;
      req.body.authUserId = req.authUserId;
      req.body.authUserData = req.authUserData;
      let url = `${caseServiceUrl}/${endpoint.case.reminder.addReminder}`;
      const response: any = await axios.post(url, req.body);
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reminder.addReminder}`,
          req.body,
          response.data,
          req.body.createdById
        );
      } else {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reminder.addReminder}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } else {
      return res.status(200).json(configMasterResponse.data);
    }
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.addReminder}`,
      req.body,
      error.response.data,
      req.body.createdById
    );
    return res.status(error.response.status).json(error.response.data);
  }
});

router.get("/getReminderList", authMiddleware, async (req: any, res: any) => {
  try {
    let url = `${caseServiceUrl}/${endpoint.case.reminder.getReminderList}`;
    const response: any = await axios({
      method: "get",
      url: url,
      data: { createdById: req.authUserId },
    });
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.put("/updateReminder", authMiddleware, async (req: any, res: any) => {
  try {
    req.body.updatedById = req.authUserId;
    let url = `${caseServiceUrl}/${endpoint.case.reminder.updateReminder}`;
    const response: any = await axios.put(url, req.body);
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.get("/triggerReminder", async (req: any, res: any) => {
  try {
    let url = `${caseServiceUrl}/${endpoint.case.reminder.triggerReminder}`;
    const response: any = await axios.get(url);
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.get("/getReminderById", async (req: any, res: any) => {
  try {
    let url = `${caseServiceUrl}/${endpoint.case.reminder.getReminderById}`;
    const response: any = await axios({
      method: "get",
      url: url,
      data: {
        reminderId: req.query.reminderId,
      },
    });
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/rsa/asp/overAll/mapView",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpointMaster.rsaAspOverallMapView}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      return res.status(200).json({
        success: true,
        data: response.data.data,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/rsa/technician/overAll/mapView",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpointMaster.rsaTechnicianOverallMapView}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      return res.status(200).json({
        success: true,
        data: response.data.data,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/get/aspMechanic/overAll/mapView/details",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getAspMechanicOverAllMapViewDetails}`,
        payload
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      return res.status(200).json({
        success: true,
        data: response.data.data,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/accidentalDocument/sendTrackerUrl",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.accidentalDocumentSendTrackerUrl}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/accidentalDocument/checkExpiry", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.accidentalDocumentCheckExpiry}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/crmSla", async (req: any, res: any) => {
  try {
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.crmSla}`
    );
    return res.json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/activity/sendCustomerInvoice",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activitySendCustomerInvoice}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activitySendCustomerInvoice}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activitySendCustomerInvoice}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activitySendCustomerInvoice}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalation/template/formData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.formData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalation/template/list",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.list}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalation/template/sendToData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.sendToData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalation/template/detail",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.detail}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalation/template/preview",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.preview}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/template/sendNotification",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserId = req.authUserId;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.sendNotification}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalation/getAspLiveLocation",
  // authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.template.getAspLiveLocation}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/caseSubServiceList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.query;
      data.authUserData = req.authUserData;

      data.levelId = req.authUserData.levelId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getCaseSubServiceList}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      const masterResponse: any = await axios({
        method: "get",
        url: `${masterService}/${endpointMaster.getCaseSubServiceData}`,
        data: response.data.data.rows,
      });
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      return res.status(200).json({
        success: true,
        message: "Case sub service list fetched successfully",
        data: {
          count: response.data.data.count,
          rows: masterResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseSubServiceGridList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      // const data = req.query;
      const data = req.body;
      data.authUserData = req.authUserData;

      data.levelId = req.authUserData.levelId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getCaseSubServiceGridList}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      const masterResponse: any = await axios({
        method: "get",
        url: `${masterService}/${endpointMaster.getCaseSubServiceGridData}`,
        data: response.data.data.rows,
      });
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      return res.status(200).json({
        success: true,
        message: "Case sub service list fetched successfully",
        data: {
          count: response.data.data.count,
          rows: masterResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/escalationTemplate", async (req: any, res: any) => {
  try {
    let url = `${caseServiceUrl}/${endpoint.case.seeders.getAllSeeders}/escalationTemplate`;

    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/seeder/escalationTemplateSendToDetail",
  async (req: any, res: any) => {
    try {
      let url = `${caseServiceUrl}/${endpoint.case.seeders.getAllSeeders}/escalationTemplateSendToDetail`;

      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/rsa/overAllMapCaseView",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.rsaOverAllMapCaseViewDetails}`,
        data
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/mapView/getVehicleCaseDetails",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getMapViewVehicleCaseDetails}`,
        data
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

router.post(
  "/mapView/getTechnicianCaseDetails",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getMapViewTechnicianCaseDetails}`,
        data
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

router.post(
  "/mapView/getCaseServiceDetails",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getMapViewCaseServiceDetails}`,
        data
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

router.get(
  "/otherService/getActivityStatuses",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${masterService}/${endpointMaster.activityStatuses.getOtherServiceStatuses}`
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/otherService/updateStatus",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      const data = {
        files: files,
        activityId: req.body.activityId,
        attachmentTypeId: 100, //Other Service Status Attachments
        attachmentOfId: 102, //Activity
        attachmentIds: req.body.attachmentIds ? req.body.attachmentIds : null,
        remarks: req.body.remarks,
        activityStatusId: req.body.activityStatusId,
        activityStatusName: req.body.activityStatusName,
        serviceId: req.body.serviceId,
        authUserData: req.authUserData,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.otherService.updateStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.otherService.updateStatus}`,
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
          `${caseServiceUrl}/${endpoint.case.otherService.updateStatus}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.otherService.updateStatus}`,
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

router.post(
  "/otherService/updateVehicleHandoverStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverStatus}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverStatus}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/otherService/updateVehicleHandoverDetail",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      const data = {
        activityId: req.body.activityId,
        name: req.body.name,
        files: files,
        attachmentTypeId: 606, //Other Service - Vehicle Hand Over Signature
        attachmentOfId: 102, //Activity
        attachmentIds: req.body.attachmentIds ? req.body.attachmentIds : null,
        otp: req.body.otp,
        authUserId: req.authUserId,
      };
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverDetail}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverDetail}`,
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
          `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverDetail}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.otherService.updateVehicleHandoverDetail}`,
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

router.post(
  "/reimbursement/mapping",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.mapping}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.mapping}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.mapping}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.mapping}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/activityStatusUpdate",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.activityStatusUpdate}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.activityStatusUpdate}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.activityStatusUpdate}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.activityStatusUpdate}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/change",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.change}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.change}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.change}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.change}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/updateDetails",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      let data = req.body;
      const { isFileOptional, ...restData } = data;
      data = restData;
      data.authUserData = req.authUserData;

      data.bankDetailAttachments = [];
      // Process bank detail attachments - read files and pass file data to Case-Management
      if (files && files.length > 0) {
        const processedFiles = files.map((file: any) => {
          const fileData: any = {
            filename: file.filename,
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
          };

          // Read file content as buffer and convert to base64 for transmission
          if (fs.existsSync(file.path)) {
            const fileBuffer = fs.readFileSync(file.path);
            // Convert buffer to base64 for JSON transmission
            fileData.buffer = fileBuffer.toString("base64");
          }

          return fileData;
        });
        data.bankDetailAttachments = processedFiles;
      }

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.updateDetails}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.updateDetails}`,
          data,
          response.data,
          req.authUserId
        );

        // Clean up uploaded files on error
        if (files && files.length > 0) {
          for (const file of files) {
            const fileName = file.filename;
            const filePath = path.join("./uploads", fileName);
            Utils.removeFileFromPath(filePath);
          }
        }
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.updateDetails}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.updateDetails}`,
        req.body,
        error.response.data,
        req.authUserId
      );

      // Clean up uploaded files on error
      if (files && files.length > 0) {
        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      }
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/verifyVPA",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.verifyVPA}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.verifyVPA}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.verifyVPA}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.verifyVPA}`,
        req.body,
        error.response?.data || error.message,
        req.authUserId
      );
      res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
    }
  }
);

router.get(
  "/reimbursement/getStatusList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${masterService}/${endpointMaster.reimbursement.getStatusList}`
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/statusChange",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.statusChange}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.statusChange}`,
          data,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.statusChange}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.statusChange}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      // const data = req.query;
      const data = req.body;
      data.authUserData = req.authUserData;

      data.levelId = req.authUserData.levelId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.getList}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }

      const masterResponse: any = await axios({
        method: "get",
        url: `${masterService}/${endpointMaster.reimbursement.getListMasterData}`,
        data: response.data.data.rows,
      });
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      return res.status(200).json({
        success: true,
        message: "Reimbursement list fetched successfully",
        data: {
          count: response.data.data.count,
          rows: masterResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAttendanceCount",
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

      //GET TECHNICIAN ATTENDANCE COUNT
      const userResponse = await axios.post(
        `${userServiceBaseUrl}/${userServiceEndpoint.manager.getAttendanceCount}`,
        {
          technicianIds: technicianIds,
          date: data.date,
        }
      );
      if (!userResponse.data.success) {
        return res.status(200).json(userResponse.data);
      }

      res.json(userResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAttendanceDetails",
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
      const technicianResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getTechnicians}`,
        {
          rmIds: rmIds,
        }
      );
      if (!technicianResponse.data.success) {
        return res.status(200).json(technicianResponse.data);
      }

      const technicians = technicianResponse.data.data.map(
        (technician: any) => ({
          id: technician.id,
          code: technician.code,
          name: technician.name,
        })
      );

      //GET TECHNICIAN ATTENDANCE DETAILS
      data.technicians = technicians;
      const userResponse = await axios.post(
        `${userServiceBaseUrl}/${userServiceEndpoint.manager.getAttendanceDetail}`,
        data
      );
      if (!userResponse.data.success) {
        return res.status(200).json(userResponse.data);
      }

      //GET ATTENDANCE MASTER LEVEL DETAILS
      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getAttendanceMasterDetails}`,
        userResponse.data.data
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      //IF ACTIVE TECHNICIAN DETAILS AVAILABLE THEN GET TECHNICIAN TOTAL REQUESTS
      if (masterResponse.data.data.activeDetails.length > 0) {
        const caseResponse = await axios.post(
          `${caseServiceUrl}/${endpoint.case.manager.getTechnicianTotalRequests}`,
          {
            date: data.date,
            activeDetails: masterResponse.data.data.activeDetails,
            rmIds: rmIds,
          }
        );
        if (caseResponse.data.success) {
          masterResponse.data.data.activeDetails =
            caseResponse.data.data.activeDetails;
        }
      }

      res.json(masterResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAspMechanicDetail",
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

      let ownPatrolVehicleId = null;
      let shiftStartTime = null;
      //PRESENT
      if (data.apiType == 1) {
        //GET ATTENDANCE LOG
        const userServiceResponse = await axios.post(
          `${userServiceBaseUrl}/${userServiceEndpoint.manager.getAspMechanicAttendanceDetail}`,
          {
            attendanceLogId: data.attendanceLogId,
          }
        );
        if (!userServiceResponse.data.success) {
          return res.status(200).json(userServiceResponse.data);
        }
        ownPatrolVehicleId = userServiceResponse.data.data.vehicleId;
        shiftStartTime = moment
          .tz(userServiceResponse.data.data.shiftStartDateTime, "Asia/Kolkata")
          .format("h:mm A");
      }

      //GET ASP MECHANIC & OWN PATROL VEHICLE DETAILS
      const masterServiceResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getAspMechanicMasterDetail}`,
        {
          aspMechanicId: data.aspMechanicId,
          ownPatrolVehicleId: ownPatrolVehicleId,
        }
      );
      if (!masterServiceResponse.data.success) {
        return res.status(200).json(masterServiceResponse.data);
      }

      let requestAndPerformanceDetails: any = {};
      //PRESENT
      if (data.apiType == 1) {
        const caseServiceResponse = await axios.post(
          `${caseServiceUrl}/${endpoint.case.manager.getAspMechanicRequestDetail}`,
          {
            date: data.date,
            aspMechanicId: data.aspMechanicId,
            exceededExpectationSlaMins: masterServiceResponse.data.data
              .exceededExpectationSlaMinData
              ? masterServiceResponse.data.data.exceededExpectationSlaMinData
                .name
              : null,
            rmIds: rmIds,
          }
        );
        if (caseServiceResponse.data.success) {
          requestAndPerformanceDetails = { ...caseServiceResponse.data.data };
        }
      }

      let finalData: any = {
        ...masterServiceResponse.data.data,
        shiftStartTime: shiftStartTime,
      };

      //PRESENT
      if (data.apiType == 1) {
        finalData = {
          ...finalData,
          ...requestAndPerformanceDetails,
        };
      }

      res.json({
        success: true,
        data: finalData,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getCocoAssets",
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

      data.rmIds = rmIds;
      //FETCH COCO ASSETS
      const cocoAssetResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getCocoAssets}`,
        data
      );
      if (!cocoAssetResponse.data.success) {
        return res.status(200).json(cocoAssetResponse.data);
      }
      res.json(cocoAssetResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getCocoAssetView",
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

      //GET COCO ASSET DETAILS
      const getCocoAssetResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getCocoAssetView}`,
        data
      );
      if (!getCocoAssetResponse.data.success) {
        return res.status(200).json(getCocoAssetResponse.data);
      }

      //COCO ASSET REQUEST DETAILS
      const getCocoAssetRequestResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getCocoAssetRequests}`,
        {
          aspId: getCocoAssetResponse.data.data.aspId,
          dateRange: data.dateRange ? data.dateRange : null,
          exceededExpectationSlaMins: getCocoAssetResponse.data.data
            .exceededExpectationSlaMinData
            ? getCocoAssetResponse.data.data.exceededExpectationSlaMinData.name
            : null,
          rmIds: rmIds,
        }
      );
      if (!getCocoAssetRequestResponse.data.success) {
        return res.status(200).json(getCocoAssetRequestResponse.data);
      }

      getCocoAssetResponse.data.data.requests =
        getCocoAssetRequestResponse.data.data;
      res.json(getCocoAssetResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/updateCocoAssetStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;

      const response = await axios.post(
        `${masterService}/${endpointMaster.manager.updateCocoAssetStatus}`,
        data
      );
      if (!response.data.success) {
        return res.status(200).json(response.data);
      }
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/manager/cocoAssetActiveReminder", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpointMaster.manager.cocoAssetActiveReminder}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/manager/getCaseCount",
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

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getCaseCount}`,
        {
          rmIds: rmIds,
          dateRange: data.dateRange,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json(caseResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getCaseList",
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

      data.rmIds = rmIds;
      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getCaseList}`,
        data
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getCaseList}`,
        {
          caseLists: caseResponse.data.data.caseLists,
          caseCount: caseResponse.data.data.caseCount,
        }
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }
      res.json(masterResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getCaseListView",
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

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getCaseListView}`,
        data
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getCaseListView}`,
        caseResponse.data.data
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }
      res.json(masterResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAspPerformanceCount",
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

      data.rmIds = rmIds;
      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getAspPerformanceCount}`,
        data
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json(caseResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAspPerformanceList",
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

      data.rmIds = rmIds;
      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getAspPerformanceList}`,
        data
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getAspPerformanceList}`,
        {
          lists: caseResponse.data.data.lists,
        }
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }
      res.json({
        success: true,
        count: caseResponse.data.data.count,
        lists: masterResponse.data.data.aspPerformances,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAspSlaPerformanceCount",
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

      data.rmIds = rmIds;
      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getAspSlaPerformanceCount}`,
        data
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json(caseResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// STATE WISE ASP SLA PERFORMANCE
router.post(
  "/manager/getStateWiseAspSlaPerformanceList",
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

      data.rmIds = rmIds;
      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getStateWiseAspSlaPerformanceList}`,
        data
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getStateWiseAspSlaPerformanceList}`,
        {
          dateRange: data.dateRange,
          states: masterResponse.data.data.states,
          exceededExpectationSlaMins: masterResponse.data.data
            .exceededExpectationSlaMinData
            ? masterResponse.data.data.exceededExpectationSlaMinData.name
            : null,
          rmIds: rmIds,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json({
        success: true,
        data: {
          totalCount: masterResponse.data.data.totalCount,
          lists: caseResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// NEAREST CITY WISE ASP SLA PERFORMANCE
router.post(
  "/manager/getAspSlaPerformanceList",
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

      data.rmIds = rmIds;
      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getAspSlaPerformanceList}`,
        data
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getAspSlaPerformanceList}`,
        {
          dateRange: data.dateRange,
          nearestCities: masterResponse.data.data.nearestCities,
          exceededExpectationSlaMins: masterResponse.data.data
            .exceededExpectationSlaMinData
            ? masterResponse.data.data.exceededExpectationSlaMinData.name
            : null,
          rmIds: rmIds,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json({
        success: true,
        data: {
          totalCount: masterResponse.data.data.totalCount,
          lists: caseResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getAspSlaPerformanceListView",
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

      data.rmIds = rmIds;
      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getAspSlaPerformanceListView}`,
        data
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getAspSlaPerformanceListView}`,
        {
          dateRange: data.dateRange,
          nearestCityAsps: masterResponse.data.data.nearestCityAsps,
          exceededExpectationSlaMins: masterResponse.data.data
            .exceededExpectationSlaMinData
            ? masterResponse.data.data.exceededExpectationSlaMinData.name
            : null,
          rmIds: rmIds,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json({
        success: true,
        data: {
          totalCount: masterResponse.data.data.totalCount,
          lists: caseResponse.data.data,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getClientPerformanceCount",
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

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getClientPerformanceCount}`,
        {
          rmIds: rmIds,
          dateRange: data.dateRange,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getClientPerformanceCount}`,
        {
          lists: caseResponse.data.data.caseDetails,
        }
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }
      res.json({
        success: true,
        data: masterResponse.data.data,
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/manager/getNetworkCount",
  authMiddleware,
  async (req: any, res: any) => {
    try {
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

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getNetworkCount}`,
        {
          rmIds: rmIds,
        }
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      res.json(masterResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/getServicePerformanceCount",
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

      data.rmIds = rmIds;
      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.getServicePerformanceCount}`,
        data
      );
      if (!masterResponse.data.success) {
        return res.status(200).json(masterResponse.data);
      }

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getServicePerformanceCount}`,
        {
          aspIds: masterResponse.data.data.aspIds,
          services: masterResponse.data.data.services,
          exceededExpectationSlaMins: masterResponse.data.data
            .exceededExpectationSlaMinData
            ? masterResponse.data.data.exceededExpectationSlaMinData.name
            : null,
          dateRange: data.dateRange,
          rmIds: rmIds,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json(caseResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/addInteraction",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.createdById = req.authUserId;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.addInteraction}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manager/interactionList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.interactionList}`,
        data
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      const masterResponse = await axios.post(
        `${masterService}/${endpointMaster.manager.interactionList}`,
        { interactions: caseResponse.data.data }
      );
      res.json(masterResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/updatePolicyDetail",
  authMiddleware,
  uploadRateLimiter,
  uploadMiddleware,
  async (req: any, res: any) => {
    const files: any = req.files;
    try {
      const data = {
        caseDetailId: req.body.caseDetailId,
        policyNumber: req.body.policyNumber,
        policyStartDate: req.body.policyStartDate,
        policyEndDate: req.body.policyEndDate,
        policyTypeId: req.body.policyTypeId,
        policyTypeName: req.body.policyTypeName,
        serviceEligibilityId: req.body.serviceEligibilityId,
        serviceEligibilityName: req.body.serviceEligibilityName,
        existingPolicyTypeId: req.body.existingPolicyTypeId,
        customerStateId: req.body.customerStateId,
        customerStateName: req.body.customerStateName,
        files: files,
        authUserData: req.authUserData,
        attachmentIds: req.body.attachmentIds || null,
      };

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updatePolicyDetail}`,
        data
      );
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updatePolicyDetail}`,
          data,
          response.data,
          req.authUserId
        );

        for (const file of files) {
          const fileName = file.filename;
          const filePath = path.join("./uploads", fileName);
          Utils.removeFileFromPath(filePath);
        }
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updatePolicyDetail}`,
          data,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updatePolicyDetail}`,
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

router.post(
  "/policyDetailUpdate/formData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.policyDetailUpdateFormData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put("/agentReplacement", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.put(
      `${caseServiceUrl}/${endpoint.case.agentReplacement}`,
      data
    );
    return res.json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post("/getLatestPositiveActivity", async (req: any, res: any) => {
  try {
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.getLatestPositiveActivity}`,
      req.body
    );
    return res.json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post("/serviceProviderIdCardDetail", async (req: any, res: any) => {
  try {
    let data: any = req.body;
    const response = await axios({
      method: "post",
      url: `${caseServiceUrl}/${endpoint.case.serviceProviderIdCardDetail}`,
      data,
    });
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/clickToCall", authMiddleware, async (req: any, res: any) => {
  try {
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.clickToCall}`,
      req.body
    );
    return res.json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.post("/dialerCallDetails/save", async (req: any, res: any) => {
  try {
    if (req.body?.data) {
      const data = JSON.parse(req.body.data);
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.saveDialerCallDetails}`,
        data
      );
      res.json(response.data);
    } else {
      return res.status(200).json({
        success: false,
        error: "Data is not found",
      });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/responseAfterCall", async (req: any, res: any) => {
  try {
    const response: any = await axios.post(
      `${caseServiceUrl}/${endpoint.case.responseAfterCall}`,
      req.query
    );
    return res.json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

//Update rsa case location details
router.post(
  "/rsa/updateLocation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.rsaCaseUpdateLocation}`,
        data
      );
      if (!response.data.success) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.rsaCaseUpdateLocation}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.rsaCaseUpdateLocation}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.rsaCaseUpdateLocation}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Update vdm case location details
router.post("/updateLocation", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.authUserData = req.authUserData;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.updateLocation}`,
      data
    );
    if (!response.data.success) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateLocation}`,
        req.body,
        response.data,
        req.authUserId
      );
    } else if (response.data.success) {
      Utils.logAuditToFile(
        `${caseServiceUrl}/${endpoint.case.updateLocation}`,
        req.body,
        response.data,
        req.authUserId
      );
    }
    res.json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.updateLocation}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/activity/processCashPaymentMethod",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityProcessCashPaymentMethod}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityProcessCashPaymentMethod}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityProcessCashPaymentMethod}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityProcessCashPaymentMethod}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/uploadServiceProviderImage",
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
        url: `${caseServiceUrl}/${endpoint.case.activityUploadServiceProviderImage}`,
        data,
      });

      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityUploadServiceProviderImage}`,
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
          `${caseServiceUrl}/${endpoint.case.activityUploadServiceProviderImage}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityUploadServiceProviderImage}`,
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

router.post(
  "/manager/getTotalCases",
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

      const caseResponse = await axios.post(
        `${caseServiceUrl}/${endpoint.case.manager.getTotalCases}`,
        {
          rmIds: rmIds,
        }
      );
      if (!caseResponse.data.success) {
        return res.status(200).json(caseResponse.data);
      }

      res.json(caseResponse.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/callInitiationExport",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.callInitiationExport}`,
        data
      );
      if (response.data.success) {
        const dir = "./document/exports";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (data.format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `callInitiation_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: filePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `callInitiation_${dateFormatted}.${response.data.format}`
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
  }
);

router.get("/laterServiceProcess", async (req: any, res: any) => {
  try {
    const response: any = await axios.get(
      `${caseServiceUrl}/${endpoint.case.laterServiceProcess}`
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.laterServiceProcess}`,
      {},
      error,
      "Later Service Cron"
    );
    return res.status(500).json(error);
  }
});

router.get("/agentFollowUp", async (req: any, res: any) => {
  try {
    const response: any = await axios.get(
      `${caseServiceUrl}/${endpoint.case.agentFollowUp}`
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${caseServiceUrl}/${endpoint.case.agentFollowUp}`,
      {},
      error,
      "Agent Follow up"
    );
    return res.status(500).json(error);
  }
});

//FOR ASP AUTO ASSIGNMENT PURPOSE IF NO ASP AVAILABLE CREATE NEW ACTIVITY WITH REJECTED ACTIVITY DETAILS
router.post(
  "/aspManualAssignment/createActivity",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.createActivityForAspManualAssignment}`,
        data
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      //Error Handling;
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/dashboard/agentOnGoingCases",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.dashboard.agentOnGoingCases}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/dashboard/agentServiceCount",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.dashboard.agentServiceCount}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/addService/updateDropLocation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      data.authUserData = req.authUserData;
      data.bearerToken = req.bearerToken;

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateDropLocation}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.updateDropLocation}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.updateDropLocation}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.updateDropLocation}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getServiceProviderLiveLocation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getServiceProviderLiveLocation}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/checkPaymentStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityCheckPaymentStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityCheckPaymentStatus}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityCheckPaymentStatus}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityCheckPaymentStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/activities/transactions",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { activityId } = req.query;
      let url = `${caseServiceUrl}/${endpoint.case.getActivityTransactions}`;
      if (activityId) {
        url += `?activityId=${activityId}`;
      }
      const response: any = await axios.get(url);
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(error.response?.data || { error: error.message });
    }
  }
);

router.post(
  "/clearStaleCaseProcessingLocks",
  async (req: Request, res: Response) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.clearStaleCaseProcessingLocks}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursement/updatePaymentStatus",
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.reimbursement.updatePaymentStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.updatePaymentStatus}`,
          data,
          response.data,
          ""
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.reimbursement.updatePaymentStatus}`,
          data,
          response.data,
          ""
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.reimbursement.updatePaymentStatus}`,
        req.body,
        error.response.data,
        ""
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Customer Feedback routes
router.post("/customerFeedback/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.createdById = req.authUserId;
    data.authUserData = req.authUserData;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.customerFeedback.save}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/customerFeedback/getByCaseId", authMiddleware, async (req: any, res: any) => {
  try {
    const { caseDetailId } = req.query;
    const response = await axios.get(
      `${caseServiceUrl}/${endpoint.case.customerFeedback.getByCaseId}?caseDetailId=${caseDetailId}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/questionnaire/getByCaseId", authMiddleware, async (req: any, res: any) => {
  try {
    const { caseId } = req.query;
    const response = await axios.get(
      `${caseServiceUrl}/${endpoint.case.questionnaire.getByCaseId}?caseId=${caseId}`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/activity/initiateCancellation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.authUserId = req.authUserId;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityInitiateCancellation}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityInitiateCancellation}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityInitiateCancellation}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityInitiateCancellation}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/update/cancellationStatus",
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityUpdateCancellationStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateCancellationStatus}`,
          data,
          response.data,
          ""
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateCancellationStatus}`,
          data,
          response.data,
          ""
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityUpdateCancellationStatus}`,
        req.body,
        error.response.data,
        ""
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/update/refundStatus",
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityUpdateRefundStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateRefundStatus}`,
          data,
          response.data,
          ""
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityUpdateRefundStatus}`,
          data,
          response.data,
          ""
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityUpdateRefundStatus}`,
        req.body,
        error.response.data,
        ""
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/activity/check/refundStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.activityCheckRefundStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${caseServiceUrl}/${endpoint.case.activityCheckRefundStatus}`,
          data,
          response.data,
          data.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${caseServiceUrl}/${endpoint.case.activityCheckRefundStatus}`,
          data,
          response.data,
          data.authUserId
        );
      }
      res.json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${caseServiceUrl}/${endpoint.case.activityCheckRefundStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Agent Productivity Update - Called by cron job only (every minute)
router.post(
  "/updateAllAgentsProductivity",
  async (req: Request, res: Response) => {
    try {
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateAllAgentsProductivity}`,
        {}
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(
        error.response?.data || { success: false, error: "Internal server error" }
      );
    }
  }
);

// Update Previous Day Agent Productivity Status - Called by cron job only (5:00 AM daily)
router.post(
  "/updatePreviousDayAgentProductivityStatus",
  async (req: Request, res: Response) => {
    try {
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updatePreviousDayAgentProductivityStatus}`,
        {}
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(
        error.response?.data || { success: false, error: "Internal server error" }
      );
    }
  }
);

router.post(
  "/getAgentProductivityList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      data.userId = req.authUserId;
      data.roleId = req.authUserRoleId;

      // Validate admin or team leader role
      if (req.authUserRoleId !== 1 && req.authUserRoleId !== 7) {
        return res.status(200).json({
          success: false,
          error: "Access denied. Admin or Team leader role required.",
        });
      }

      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.getAgentProductivityList}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response?.status || 500).json(
        error.response?.data || { success: false, error: "Internal server error" }
      );
    }
  }
);

router.post("/reminder/getList", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    data.authUserData = req.authUserData;
    data.userId = req.authUserId;
    data.roleId = req.authUserData.roleId;
    data.levelId = req.authUserData.levelId;
    const response = await axios.post(
      `${caseServiceUrl}/${endpoint.case.reminder.getList}`,
      data
    );
    if (!response.data.success) {
      return res.status(200).json(response.data);
    }
    return res.status(200).json({
      success: true,
      message: "Reminder list fetched successfully",
      data: response.data.data,
    });
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/reminder/autoReminderForActivities", async (req: any, res: any) => {
  try {
    const response = await axios.post(
      `${caseServiceUrl}/reminder/autoReminderForActivities`,
      {}
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});


router.post(
  "/updateCaseCancellationInvoice",
  async (req: any, res: any) => {
    try {
      const data: any = req.body;
      const response = await axios.post(
        `${caseServiceUrl}/${endpoint.case.updateCaseCancellationInvoice}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Export router;
export default router;
