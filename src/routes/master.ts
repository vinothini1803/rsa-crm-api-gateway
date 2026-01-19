//Requirement's;
import { Router } from "express";
import passport from "passport";
import axios from "axios";
const config = require("../config/config.json");
const router = Router();
import fs from "fs";
import path from "path";
import masterImportMiddleware from "../middlewares/masterImportMiddleware";
import authMiddleware from "../middlewares/auth.middleware";
import multer from "multer";
import tdsAttachmentUploadMiddleware from "../middlewares/tdsUpload.middleware";
import Utils from "../lib/utils";
import { uploadRateLimiter } from "../middlewares/uploadRateLimiter";

const csv = require("csv-parser");
import moment from "moment";

//API with endpoint (Master Service)
const masterService = `${config.MasterService.host}:${config.MasterService.port}/${config.MasterService.version}/${config.MasterService.serviceAccess.master}`;
const endpoint = config.MasterService.endpoint;

//API with endpoint (Case Service);
const caseServiceUrl = `${config.caseService.host}:${config.caseService.port}/${config.caseService.version}/${config.caseService.serviceAccess.case}`;
const caseServiceEndpoint = config.caseService.endpoint;

//SubMaster (Master) Access;
const subMasterDealers = `${config.MasterService.serviceAccess.dealers}`;
const subMasterAsp = `${config.MasterService.serviceAccess.asp}`;
const subMasterVehicleMake = `${config.MasterService.serviceAccess.vehicleMake}`;
const subMasterVehicleModel = `${config.MasterService.serviceAccess.vehicleModel}`;
const subMasterVehicleType = `${config.MasterService.serviceAccess.vehicleType}`;
const subMasterService = `${config.MasterService.serviceAccess.service}`;
const subMasterSla = `${config.MasterService.serviceAccess.sla}`;

//API with endpoint (User Service);
const userServiceUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.user}`;
const userServiceEndpoint = config.userService.endpoint;

//All Master service endpoint's;
//Config--------------------------------------CRUD
//Get config list endpoint;
router.get("/config", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, typeId } = req.query;
    //Main URL;
    let url = `${masterService}/${endpoint.configs.getAllConfig}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (typeId) {
      url += `typeId=${typeId}&`;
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

//vehicleTypes--------------------------------------CRUD
//Get vehicleTypes list endpoint;
router.get("/vehicleTypes", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType, clientId } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.vehicleTypes.getAllVehicleTypes}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (clientId) {
      url += `clientId=${clientId}&`;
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

router.get(
  "/vehicleTypes/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { vehicleTypeId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.vehicleTypes.vehicleTypeGetFormData}?vehicleTypeId=${vehicleTypeId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleTypes/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.vehicleTypeId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.vehicleTypes.saveVehicleType}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleTypes/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.vehicleTypes.deleteVehicleType}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleTypes/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.vehicleTypes.updateVehicleStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// vehicle type export
router.post(
  "/vehicleTypeExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${subMasterVehicleType}/${endpoint.vehicleTypes.vehicleTypeExport}?`;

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
        const dir = "./document/master/vehicleType/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `vehicle_type_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Vehicle Type data Import;
router.post(
  "/vehicleTypeImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${subMasterVehicleType}/${endpoint.vehicleTypes.vehicleTypeImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/vehicleType/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `vehicle_type_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No vehicle type updated or created") {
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
        // const dir = "./document/master/vehicleType/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `vehicle_type_error_data_${dateFormatted}.xlsx`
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

//vehicleMakes--------------------------------------CRUD
//Get vehicleMakes list endpoint;
router.get("/vehicleMakes", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, apiType, status, clientId } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.vehicleMakes.getAllVehicleMakes}?`;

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
    if (clientId) {
      url += `clientId=${clientId}&`;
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

router.get(
  "/vehicleMake/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { vehicleMakeId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.vehicleMakes.vehicleMakeGetFormData}?vehicleMakeId=${vehicleMakeId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/vehicleMake/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.vehicleMakeId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${endpoint.vehicleMakes.saveVehicleMake}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/vehicleMake/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.vehicleMakes.updateVehicleMakeStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleMake/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.vehicleMakes.deleteVehicleMake}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// vehicle make export
router.post(
  "/vehicleMakeExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${subMasterVehicleMake}/${endpoint.vehicleMakes.vehicleMakeExport}?`;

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
        const dir = "./document/master/vehicleMake/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `vehicle_make_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Vehicel Make Import;
router.post(
  "/vehicleMakeImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${subMasterVehicleMake}/${endpoint.vehicleMakes.vehicleMakeImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/vehicleMake/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `vehicle_make_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No vehicle make updated or created") {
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
        // const dir = "./document/master/vehicleMake/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `vehicle_make_error_data_${dateFormatted}.xlsx`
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

//vehicleMakes--------------------------------------CRUD
//Get vehicleMakes list endpoint;
router.get("/vehicleModel", authMiddleware, async (req: any, res: any) => {
  try {
    const {
      limit,
      offset,
      vehicleMakeId,
      vehicleTypeId,
      search,
      apiType,
      status,
    } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.vehicleModels.getAllVehicleModels}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (vehicleMakeId) {
      url += `vehicleMakeId=${vehicleMakeId}&`;
    }
    if (vehicleTypeId) {
      url += `vehicleTypeId=${vehicleTypeId}&`;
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
});

router.get(
  "/vehicleModel/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { vehicleModelId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.vehicleModels.vehicleModelGetFormData}?vehicleModelId=${vehicleModelId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleModel/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.vehicleModelId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.vehicleModels.saveVehicleModel}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleModel/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.vehicleModels.updateVehicleModelStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/vehicleModel/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.vehicleModels.deleteVehicleModel}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// vehicle model export
router.post(
  "/vehicleModelExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${subMasterVehicleModel}/${endpoint.vehicleModels.vehicleModelExport}?`;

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
        const dir = "./document/master/vehicleModel/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `vehicle_model_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Vehicle Model data Import;
router.post(
  "/vehicleModelImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${subMasterVehicleModel}/${endpoint.vehicleModels.vehicleModelImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/vehicleModel/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `vehicle_model_error_data_${dateFormatted}.xlsx`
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
          if (response.data.message == "No vehicle model updated or created") {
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
        // const dir = "./document/master/vehicleModel/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `vehicle_model_error_data_${dateFormatted}.xlsx`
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
// router.post(
//   "/vehicleModelImportMaster",
//   authMiddleware,
//   masterImportMiddleware,
//   async (req: any, res: any) => {
//     try {
//       const jsonDataArray: any = req.convertedData;

//       // // Redirect to the master Dealer service API;
//       const response: any = await axios.post(
//         `${masterService}/${subMasterVehicleModel}/${endpoint.vehicleModels.vehicleModelImport}`,
//         jsonDataArray
//       );
//       if (response!.data.success) {
//         if (response!.data!.errorReportBuffer) {
//           //Error Report path
//           const dir = "./document/master/vehicleModel/errorReport";
//           if (!fs.existsSync(dir)) {
//             fs.mkdirSync(dir, { recursive: true });
//           }
//           //Error Report file generator;
//           const buffer = Buffer.from(response.data.errorReportBuffer.data);
//           const dateFormatted = new Date().toISOString().replace(/:/g, "-");
//           const filePath = path.join(
//             dir,
//             `vehicle_model_error_data_${dateFormatted}.xlsx`
//           );

//           //error fil create;
//           await fs.promises.writeFile(filePath, buffer);
//           return res.status(200).json({
//             success: response.data.success,
//             message: response.data.message,
//             path: filePath,
//           });
//         } else {
//           return res.status(200).json({
//             success: response.data.success,
//             message: response.data.message,
//           });
//         }
//       } else {
//         return res.status(200).json({
//           success: response.data.success,
//           message: response.data.message,
//         });
//       }
//     } catch (error: any) {
//       res.status(error.response.status).json(error.response.data);
//     }
//   }
// );

//Client--------------------------------------CRUD

//Get Client list endpoint;
router.get("/client", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType, callCenterId } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.clients.getAllClients}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (callCenterId) {
      url += `callCenterId=${callCenterId}&`;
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

router.get(
  "/client/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { clientId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.clients.clientGetFormData}?clientId=${clientId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/client/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.clientId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;

    const response = await axios.post(
      `${masterService}/${endpoint.clients.saveClient}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${masterService}/${endpoint.clients.saveClient}`,
        req.body,
        response.data,
        req.authUserId
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${masterService}/${endpoint.clients.saveClient}`,
        req.body,
        response.data,
        req.authUserId
      );
    }
    res.status(200).json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${masterService}/${endpoint.clients.saveClient}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/client/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.clients.deleteClient}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${masterService}/${endpoint.clients.deleteClient}`,
        req.body,
        response.data,
        req.authUserId
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${masterService}/${endpoint.clients.deleteClient}`,
        req.body,
        response.data,
        req.authUserId
      );
    }

    res.status(200).json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${masterService}/${endpoint.clients.deleteClient}`,
      req.body,
      error.response.data,
      req.authUserId
    );
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/client/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.clients.updateClientStatus}`,
        data
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${endpoint.clients.updateClientStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${endpoint.clients.updateClientStatus}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${endpoint.clients.updateClientStatus}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/client/getViewData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { clientId } = req.query;
      let url = `${masterService}/${endpoint.clients.clientGetViewData}?clientId=${clientId}`;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/clientExport", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;

    let url = `${masterService}/${endpoint.clients.clientExport}?`;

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

    //Redirect the master service API;
    const response: any = await axios.get(url);

    if (response.data.success) {
      const dir = "./document/master/client/export";

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const buffer = Buffer.from(response.data.data.data);
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");
      const filePath = path.join(
        dir,
        `client_data_${dateFormatted}.${response.data.format}`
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
        error: response.data.error,
      });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/clientImport",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.clients.clientImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/client/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `client_error_data_${dateFormatted}.xlsx`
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
          if (response.data.message == "No client updated or created") {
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
        // const dir = "./document/master/client/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `client_error_data_${dateFormatted}.xlsx`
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

router.post(
  "/client/getUserClients",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.clients.getUserClients}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/membershipTypes/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/membershipTypes/getList`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/get/membership/details",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      // const response = await axios.post(
      //   `${process.env.RSA_BASE_URL}/crm/get/membership/details`,
      //   data
      // );
      const response = await axios.post(
        `${masterService}/${endpoint.getMembershipAndVehicleData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/get/nonMembership/rateCards",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/crm/get/nonMembership/rateCards`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//subject--------------------------------------CRUD
//Get subject list endpoint;
router.get("/subject", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, clientId, search, status, apiType, caseTypeId } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.subject.getAllSubject}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (clientId) {
      url += `clientId=${clientId}&`;
    }
    if (search) {
      url += `search=${search}&`;
    }
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (caseTypeId) {
      url += `caseTypeId=${caseTypeId}&`;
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

router.get(
  "/subject/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { caseSubjectId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.subject.subjectGetFormData}?caseSubjectId=${caseSubjectId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/subject/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.caseSubjectId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.subject.saveCaseSubject}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/subject/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpoint.subject.deleteCaseSubject}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/subject/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response = await axios.post(
        `${masterService}/${endpoint.subject.updateCaseSubjectStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// case subject export
router.post(
  "/subjectExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.subject.caseSubjectExport}?`;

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
        const dir = "./document/master/subject/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `subject_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//case subject data Import;
router.post(
  "/subjectImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.subject.caseSubjectImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/subject/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `subject_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No case subject updated or created") {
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
        // const dir = "./document/master/subject/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `subject_error_data_${dateFormatted}.xlsx`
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

//case subject questionnaire import
router.post(
  "/caseSubjectQuestionnaire/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.subject.caseSubjectQuestionnaireImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/caseSubjectQuestionnaire/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `caseSubjectQuestionnaire_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message ==
            "No case subject questionnaire created or updated"
          ) {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

//case subject questionnaire export
router.post(
  "/caseSubjectQuestionnaire/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.subject.caseSubjectQuestionnaireExport}?`;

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
        const dir = "./document/master/caseSubjectQuestionnaire/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const caseSubjectQuestionnaireFilePath = path.join(
            dir,
            `caseSubjectQuestionnaire_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(caseSubjectQuestionnaireFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: caseSubjectQuestionnaireFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `caseSubjectQuestionnaire_data_${dateFormatted}.${response.data.format}`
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

//answerType--------------------------------------CRUD
//Get answer type list endpoint;
router.get("/answerType", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.answerType.getAllAnswerType}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/answerType/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { answerTypeId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.answerType.answerTypeGetFormData}?answerTypeId=${answerTypeId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/answerType/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.answerTypeId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.answerType.saveAnswerType}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/answerType/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpoint.answerType.deleteAnswerType}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/answerType/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response = await axios.post(
        `${masterService}/${endpoint.answerType.updateAnswerTypeStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get questionnaires by case subject ID endpoint;
router.get(
  "/subject/getQuestionnairesByCaseSubjectId",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { caseSubjectId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.subject.getQuestionnairesByCaseSubjectId}?caseSubjectId=${caseSubjectId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//service--------------------------------------CRUD
//Get service list endpoint;
router.get("/service", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, apiType, status } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.service.getAllService}?`;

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
});

router.get(
  "/service/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { serviceId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.service.serviceGetFormData}?serviceId=${serviceId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/service/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.serviceId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${endpoint.service.saveService}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/service/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.service.updateServiceStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/service/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.put(
      `${masterService}/${endpoint.service.deleteService}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// service export
router.post(
  "/serviceExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${subMasterService}/${endpoint.service.serviceExport}?`;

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
        const dir = "./document/master/service/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `service_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// service import
router.post(
  "/serviceImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${subMasterService}/${endpoint.service.serviceImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/service/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `service_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));
          return filePath;
        };

        if (response.data.success) {
          const { success, message, errorReportBuffer } = response.data;
          const errorFilePath = errorReportBuffer
            ? await handleReport(errorReportBuffer)
            : undefined;
          return res.status(200).json({ success, message, errorFilePath });
        }
      };
      const handleError = async () => {
        const dir = "./document/master/service/errorReport";
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.errorReportBuffer.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `service_error_data_${dateFormatted}.xlsx`
        );
        await fs.promises.writeFile(filePath, new Uint8Array(buffer));
        return res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          errorFilePath: filePath,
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

router.post(
  "/getSubjectService",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.service.getSubjectService}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//sub service--------------------------------------CRUD
//Get sub service list endpoint;
router.get("/subService", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, apiType, status, serviceId, caseType } =
      req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.subServices.getAllSubServices}?`;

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

router.get(
  "/subService/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { subServiceId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.subServices.subServiceGetFormData}?subServiceId=${subServiceId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/subService/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.subServiceId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${endpoint.subServices.saveSubService}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/subService/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.subServices.updateSubServiceStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/subService/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.subServices.deleteSubService}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// sub service export
router.post(
  "/subServiceExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.subServices.exportSubServiceData}?`;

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
        const dir = "./document/master/subService/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `sub_service_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// sub service import
router.post(
  "/subServiceImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.subServices.importSubServiceData}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/subService/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `sub_service_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No sub service updated or created") {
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
        // const dir = "./document/master/subService/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `sub_service_error_data_${dateFormatted}.xlsx`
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

router.post(
  "/getSubjectSubService",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.subServices.getSubjectSubService}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/get/service/subServices",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.subServices.getServiceSubServices}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//state--------------------------------------CRUD
//Get state list endpoint;
router.get("/state", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType, countryId } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.states.getAllState}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (countryId) {
      url += `countryId=${countryId}&`;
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

router.get("/state/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { stateId } = req.query;
    const response = await axios.get(
      `${masterService}/${endpoint.states.stateGetFormData}?stateId=${stateId}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/state/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.stateId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.states.saveState}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/state/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.states.deleteState}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/state/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.states.updateStateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/state/getByName", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.states.getByName}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/state/getByGoogleMapCode",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.states.getByGoogleMapCode}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// state export
router.post(
  "/stateExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.states.stateExport}?`;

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
        const dir = "./document/master/state/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `_state_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// state data import
router.post(
  "/stateImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.states.stateImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/state/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `state_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No state updated or created") {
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
        // const dir = "./document/master/state/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `state_error_data_${dateFormatted}.xlsx`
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
// router.post(
//   "/stateImportMaster",
//   authMiddleware,
//   masterImportMiddleware,
//   async (req: any, res: any) => {
//     try {
//       const jsonDataArray: any = req.convertedData;

//       // // Redirect to the master Dealer service API;
//       const response: any = await axios.post(
//         `${masterService}/${endpoint.states.stateImport}`,
//         jsonDataArray
//       );
//       if (response!.data.success) {
//         if (response!.data!.errorReportBuffer) {
//           //Error Report path
//           const dir = "./document/master/state/errorReport";
//           if (!fs.existsSync(dir)) {
//             fs.mkdirSync(dir, { recursive: true });
//           }
//           //Error Report file generator;
//           const buffer = Buffer.from(response.data.errorReportBuffer.data);
//           const dateFormatted = new Date().toISOString().replace(/:/g, "-");
//           const filePath = path.join(
//             dir,
//             `state_error_data_${dateFormatted}.xlsx`
//           );

//           //error fil create;
//           await fs.promises.writeFile(filePath, buffer);
//           return res.status(200).json({
//             success: response.data.success,
//             message: response.data.message,
//             path: filePath,
//           });
//         } else {
//           return res.status(200).json({
//             success: response.data.success,
//             message: response.data.message,
//           });
//         }
//       } else {
//         return res.status(200).json({
//           success: response.data.success,
//           message: response.data.message,
//         });
//       }
//     } catch (error: any) {
//       res.status(error.response.status).json(error.response.data);
//     }
//   }
// );

//city--------------------------------------CRUD
//Get city list endpoint;
router.get("/city", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, stateId, search, status, apiType } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.cities.getAllCity}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (stateId) {
      url += `stateId=${stateId}&`;
    }
    if (search) {
      url += `search=${search}&`;
    }
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get("/city/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { cityId } = req.query;
    const response = await axios.get(
      `${masterService}/${endpoint.cities.cityGetFormData}?cityId=${cityId}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/city/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.cityId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${endpoint.cities.saveCity}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/city/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.cities.deleteCity}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/city/getById", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.cities.getById}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  } 
});

router.post(
  "/city/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.cities.updateCityStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/city/getStateBaseCountry", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpoint.cities.getStateBaseCountry}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// city export
router.post("/cityExportMaster", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;
    let url = `${masterService}/${endpoint.cities.cityExport}?`;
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
      const dir = "./document/master/city/export";

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const buffer = Buffer.from(response.data.data.data);
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");
      const filePath = path.join(
        dir,
        `_city_${dateFormatted}.${response.data.format}`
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
        error: response.data.error,
      });
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// city data import
router.post(
  "/cityImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.cities.cityImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/city/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `city_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No city updated or created") {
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
        // const dir = "./document/master/city/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `region_error_data_${dateFormatted}.xlsx`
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

router.get("/region", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType, stateId } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.regions.getAllRegion}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (stateId) {
      url += `stateId=${stateId}&`;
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

router.get(
  "/region/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { regionId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.regions.regionGetFormData}?regionId=${regionId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/region/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.regionId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.regions.saveRegion}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/region/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpoint.regions.deleteRegion}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/region/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response = await axios.post(
        `${masterService}/${endpoint.regions.updateRegionStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/region/getStateBaseCountry", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpoint.regions.getStateBaseCountry}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// city export
router.post(
  "/regionExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.regions.regionExport}?`;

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
        const dir = "./document/master/region/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `region_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// region data import
router.post(
  "/regionImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.regions.regionImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/region/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `region_error_data_${dateFormatted}.xlsx`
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

          if (response.data.message == "No region updated or created") {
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
        // const dir = "./document/master/region/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `region_error_data_${dateFormatted}.xlsx`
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

//ASP && ASP Mechanics--------------------------------------CRUD
router.get("/asp/getFilterData", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${masterService}/${subMasterAsp}/${endpoint.asps.getFilterData}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Get asp list endpoint;
router.get("/asp", authMiddleware, async (req: any, res: any) => {
  try {
    const {
      limit,
      offset,
      stateId,
      cityId,
      apiType,
      search,
      status,
      filterOwnPatrol,
      filterThirdParty,
      filterHasMechanic,
      includeParanoidFalse,
      financeAdminAspId,
    } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.asps.getAllAsp}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (stateId) {
      url += `stateId=${stateId}&`;
    }
    if (cityId) {
      url += `cityId=${cityId}&`;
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
    if (filterOwnPatrol) {
      url += `filterOwnPatrol=${filterOwnPatrol}&`;
    }
    if (filterThirdParty) {
      url += `filterThirdParty=${filterThirdParty}&`;
    }
    if (filterHasMechanic) {
      url += `filterHasMechanic=${filterHasMechanic}&`;
    }
    if (includeParanoidFalse) {
      url += `includeParanoidFalse=${includeParanoidFalse}&`;
    }
    if (financeAdminAspId) {
      url += `financeAdminAspId=${financeAdminAspId}&`;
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

//ASP Mechanics
//Get Asp Mechanic list endpoint;
router.post("/aspMechanic", authMiddleware, async (req: any, res: any) => {
  try {
    // const { aspId, deliveryRequestPickupDate } = req.body;
    const { aspId, serviceScheduledDate } = req.body;

    //Main URL;
    let url = `${masterService}/${endpoint.aspMechanics.getAllAspMechanic}?`;

    //Limit and Offset;
    if (aspId) {
      url += `aspId=${aspId}&`;
    }
    // if (deliveryRequestPickupDate) {
    //   url += `deliveryRequestPickupDate=${deliveryRequestPickupDate}&`;
    // }
    if (serviceScheduledDate) {
      url += `serviceScheduledDate=${serviceScheduledDate}&`;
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

//Get ASP by id;
router.post("/getAspDetails", authMiddleware, async (req: any, res: any) => {
  try {
    const { aspId } = req.body;
    //Main URL;
    let url = `${masterService}/${endpoint.asps.getAspDetails}?`;
    if (aspId) {
      url += `aspId=${aspId}&`;
    }
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/asp/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { aspId } = req.query;
    const response = await axios.get(
      `${masterService}/${subMasterAsp}/${endpoint.asps.getFormData}?aspId=${aspId}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/asp/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.aspId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${subMasterAsp}/${endpoint.asps.save}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/asp/updateStatus", authMiddleware, async (req: any, res: any) => {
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
      `${masterService}/${subMasterAsp}/${endpoint.asps.updateStatus}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/asp/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.put(
      `${masterService}/${subMasterAsp}/${endpoint.asps.delete}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/asp/getViewData", authMiddleware, async (req: any, res: any) => {
  try {
    const { aspId } = req.query;
    let url = `${masterService}/${subMasterAsp}/${endpoint.asps.getViewData}?aspId=${aspId}`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Asp Import;
router.post(
  "/aspImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      // // Redirect to the master Asp service API;
      const response: any = await axios.post(
        `${masterService}/${subMasterAsp}/${endpoint.asps.aspImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/asp/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `asp_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          //In here you getting error report link also (If Error in Excel)
          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No ASP created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
            });
          }
        } else {
          return res.status(200).json({
            success: response.data.success,
            message: response.data.message,
          });
        }
      } else {
        //If It InCase You Getting Buffer Data or Respond Here You must be Check the Excel Validation (If New Validation Add)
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

//Asp Export;
router.post("/aspExportMaster", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;

    let url = `${masterService}/${subMasterAsp}/${endpoint.asps.aspExport}?`;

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
      const dir = "./document/master/asp/export";
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (format === "csv") {
        const buffer = Buffer.from(response.data.data.data);
        const aspFilePath = path.join(dir, `asp_data_${dateFormatted}.csv`);
        await fs.promises.writeFile(aspFilePath, new Uint8Array(buffer));

        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          path: aspFilePath,
        });
      } else {
        const buffer = Buffer.from(response.data.data.data);
        const filePath = path.join(
          dir,
          `asp_data_${dateFormatted}.${response.data.format}`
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

//SYNC FROM ASP PORTAL
router.post("/asp/sync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${subMasterAsp}/${endpoint.asps.sync}`,
      data
    );
    if (response.data.success == false) {
      Utils.logErrorToFile(
        `${masterService}/${subMasterAsp}/${endpoint.asps.sync}`,
        req.body,
        response.data,
        ""
      );
    } else if (response.data.success == true) {
      Utils.logAuditToFile(
        `${masterService}/${subMasterAsp}/${endpoint.asps.sync}`,
        req.body,
        response.data,
        ""
      );
    }
    res.status(200).json(response.data);
  } catch (error: any) {
    Utils.logErrorToFile(
      `${masterService}/${subMasterAsp}/${endpoint.asps.sync}`,
      req.body,
      error.response.data,
      ""
    );
    res.status(error.response.status).json(error.response.data);
  }
});

//dealer--------------------------------------CRUD

router.get(
  "/dealer/getFilterData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getFilterData}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Get dealer list endpoint;
router.post("/dealer", authMiddleware, async (req: any, res: any) => {
  try {
    const {
      limit,
      offset,
      search,
      schemeId,
      loginDealerId,
      pickupDealerId,
      clientId,
      stateId,
      type,
      apiType,
      status,
      includeParanoidFalse,
    } = req.body;

    //Main URL;
    let url = `${masterService}/${endpoint.dealers.getAllDealers}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (schemeId) {
      url += `schemeId=${schemeId}&`;
    }
    if (search) {
      url += `search=${search}&`;
    }
    if (loginDealerId) {
      url += `loginDealerId=${loginDealerId}&`;
    }
    if (pickupDealerId) {
      url += `pickupDealerId=${pickupDealerId}&`;
    }
    if (clientId) {
      url += `clientId=${clientId}&`;
    }
    if (stateId) {
      url += `stateId=${stateId}&`;
    }
    if (type) {
      url += `type=${type}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
    }
    if (status) {
      url += `status=${status}&`;
    }
    if (includeParanoidFalse) {
      url += `includeParanoidFalse=${includeParanoidFalse}&`;
    }

    url += `authUserId=${req.authUserId}&`;
    url += `authUserRoleId=${req.authUserRoleId}&`;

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

//GET DEALER DATA
router.post("/getDealerData", authMiddleware, async (req: any, res: any) => {
  try {
    const { dealerId } = req.body;

    //Main URL;
    let url = `${masterService}/${subMasterDealers}/${endpoint.getDealerDetail}?`;

    //Limit and Offset;
    if (dealerId) {
      url += `dealerId=${dealerId}&`;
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

router.get(
  "/dealer/getViewData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { dealerId } = req.query;
      let url = `${masterService}/${subMasterDealers}/${endpoint.dealers.getViewData}?dealerId=${dealerId}`;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/dealer/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { dealerId } = req.query;
      const response = await axios.get(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getFormData}?dealerId=${dealerId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/dealer/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.dealerId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${subMasterDealers}/${endpoint.dealers.save}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/dealer/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${subMasterDealers}/${endpoint.dealers.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/dealer/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.put(
      `${masterService}/${subMasterDealers}/${endpoint.dealers.delete}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Dealer Import;
router.post(
  "/dealerImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      // // Redirect to the master Dealer service API;
      const response: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.dealerImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/dealer/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `dealer_error_data_${dateFormatted}.xlsx`
          );

          //error fil create;
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));
          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No dealer created or updated") {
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

//Dealer Export;
router.post(
  "/dealerExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${subMasterDealers}/${endpoint.dealers.dealerExport}?`;

      if (format) {
        url += `format=${format}&`;
      }
      if (startDate) {
        url += `startDate=${startDate}&`;
      }

      if (endDate) {
        url += `endDate=${endDate}&`;
      }

      url += `authUserId=${req.authUserId}&`;
      url += `authUserRoleId=${req.authUserRoleId}&`;

      if (url.endsWith("&")) {
        url = url.slice(0, -1);
      }

      //Redirect the master Dealer service API;
      const response: any = await axios.get(url);

      if (response.data.success) {
        const dir = "./document/master/dealer/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `dealer_data_${dateFormatted}.${response.data.format}`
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
        res.status(200).json(response.data);
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getDealersByGroupCode",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getByGroupCode}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/dropDealer", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/dropDealer`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Get Report Deatails from Masters;
router.post(
  "/masterReport",
  // authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;

      //Main URL;
      let url = `${masterService}/${endpoint.masterReport}`;

      //Redirect the master service API;
      const response: any = await axios.post(url, payload);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Case Statuses--------------------------------------CRUD
//Get case status list endpoint;
router.get("/caseStatus", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, apiType, status } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.caseStatuses.getAllCaseStatuses}?`;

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
});

router.get(
  "/caseStatus/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { caseStatusId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.caseStatuses.caseStatusGetFormData}?caseStatusId=${caseStatusId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/caseStatus/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.caseStatusId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${endpoint.caseStatuses.saveCaseStatus}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/caseStatus/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.caseStatuses.updateCaseStatusStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseStatus/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.caseStatuses.deleteCaseStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// case status export
router.post(
  "/caseStatusExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.caseStatuses.exportCaseStatusData}?`;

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

      //Redirect the master service API;
      const response: any = await axios.get(url);

      if (response.data.success) {
        const dir = "./document/master/caseStatus/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `case_status_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseStatusImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.caseStatuses.importCaseStatusData}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/caseStatus/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `case_status_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));
          return filePath;
        };

        if (response.data.success) {
          const { success, message, errorReportBuffer } = response.data;
          const errorFilePath = errorReportBuffer
            ? await handleReport(errorReportBuffer)
            : undefined;
          return res.status(200).json({ success, message, errorFilePath });
        }
      };
      const handleError = async () => {
        const dir = "./document/master/caseStatus/errorReport";
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.errorReportBuffer.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `case_status_error_data_${dateFormatted}.xlsx`
        );
        await fs.promises.writeFile(filePath, new Uint8Array(buffer));
        return res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          errorFilePath: filePath,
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

//Case Cancel Reasons--------------------------------------CRUD
//Get case cancel reasons list endpoint;
router.get("/caseCancelReason", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.caseCancelReasons.getAllCaseCancelReasons}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

//ASP Activity Reject Reasons--------------------------------------CRUD
//Get ASP Activity Reject Reason list endpoint;
router.get(
  "/aspActivityRejectReason",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${endpoint.aspActivityRejectReasons.getAllAspActivityRejectReasons}?`;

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

router.get(
  "/aspActivityRejectReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { aspActivityRejectReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.aspActivityRejectReasons.aspActivityRejectReasonGetFormData}?aspActivityRejectReasonId=${aspActivityRejectReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityRejectReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.aspActivityRejectReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.aspActivityRejectReasons.saveAspActivityRejectReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityRejectReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.aspActivityRejectReasons.updateAspActivityRejectReasonStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityRejectReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.aspActivityRejectReasons.deleteAspActivityRejectReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspRejReasonExport",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.aspActivityRejectReasons.aspActivityRejectReasonExport}?`;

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

      //Redirect the master service API;
      const response: any = await axios.get(url);

      if (response.data.success) {
        const dir = "./document/master/aspRejReason/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `asp_reject_reason_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspRejReasonImport",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.aspActivityRejectReasons.aspActivityRejectReasonImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/aspRejReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `asp_rej_reason_error_data_${dateFormatted}.xlsx`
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

          if (
            response.data.message ==
            "No asp activity reject reason updated or created"
          ) {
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
        // const dir = "./document/master/aspRejReason/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `asp_rej_reason_error_data_${dateFormatted}.xlsx`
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

//ASP Activity Cancel Reasons--------------------------------------CRUD
//Get ASP Activity Cancel Reason list endpoint;
// router.get(
//   "/aspActivityCancelReason",
//   authMiddleware,
//   async (req: any, res: any) => {
//     try {
//       const { limit, offset } = req.query;

//       //Main URL;
//       let url = `${masterService}/${endpoint.aspActivityCancelReasons.getAllAspActivityCancelReasons}?`;

//       //Limit and Offset;
//       if (limit) {
//         url += `limit=${limit}&`;
//       }
//       if (offset) {
//         url += `offset=${offset}&`;
//       }
//       if (url.endsWith("&")) {
//         url = url.slice(0, -1);
//       }

//       //Redirect the master service API;
//       const response: any = await axios.get(url);
//       res.status(200).json(response.data);
//     } catch (error: any) {
//       res.status(error.response.status).json(error.response.data);
//     }
//   }
// );

router.get(
  "/aspActivityCancelReason",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, status, apiType } = req.query;
      //Main URL;
      let url = `${masterService}/${endpoint.aspActivityCancelReasons.getAllAspActivityCancelReasons}?`;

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
      if (status) {
        url += `status=${status}&`;
      }
      if (apiType) {
        url += `apiType=${apiType}&`;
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

//Inventories--------------------------------------CRUD
//Get Inventory list endpoint;
router.post("/inventory", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, categoryId } = req.body;

    //Main URL;
    let url = `${masterService}/${endpoint.inventories.getAllInventories}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (categoryId) {
      url += `categoryId=${categoryId}&`;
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

//Payment Methods--------------------------------------CRUD
//Get Payment Method list endpoint;
router.get("/paymentMethod", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, forReimbursement } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.paymentMethods.getAllPaymentMethods}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (forReimbursement) {
      url += `forReimbursement=${forReimbursement}&`;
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

//Additional Charge--------------------------------------CRUD
//Get Additional Charge list endpoint;
router.post("/additionalCharge", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, typeId } = req.body;

    //Main URL;
    let url = `${masterService}/${endpoint.additionalCharges.getAllAdditionalCharges}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (typeId) {
      url += `typeId=${typeId}&`;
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

router.get("/seeder", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}?`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/serialNumber", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/serialNumber`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/financialYear", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/financialYear`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/seeder/genericSerialNumberCategory",
  async (req: any, res: any) => {
    try {
      //Main URL;
      let url = `${masterService}/${endpoint.seeders.getAllSeeders}/genericSerialNumberCategory`;

      //Redirect the master service API;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/configTypeConfig", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/configTypeConfig`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/aspDataUpdation", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/aspDataUpdation`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/dealerDataUpdation", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/dealerDataUpdation`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/aspMechanicUpdation", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/aspMechanicUpdation`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/mailConfiguration", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/mailConfiguration`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/taluk", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/taluk`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/district", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/district`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/nearestCity", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/nearestCity`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/cityUpdation", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/cityUpdation`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/shiftUpdation", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/shiftUpdation`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/serviceOrganization", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/serviceOrganization`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/vdm/ownPatrolAsp", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/vdm/ownPatrolAsp`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/ownPatrolVehicle", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/ownPatrolVehicle`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/ownPatrolVehicleHelper", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/ownPatrolVehicleHelper`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/aspMechanics", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/aspMechanics`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/aspMechanicSubService", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/aspMechanicSubService`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/disposition", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/disposition`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/language", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/language`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/service", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/service`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/subService", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/subService`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/conditionOfVehicle", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/conditionOfVehicle`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/policyPremium", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/policyPremium`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/manualLocationReason", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/manualLocationReason`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/caseCancelReason", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/caseCancelReason`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/vehicleType", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/vehicleType`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/vehicleMake", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/vehicleMake`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/vehicleModel", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/vehicleModel`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/caseSubject", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/caseSubject`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/entitlement", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/entitlement`;
    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/nspFilter", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/nspFilter`;

    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/escalationReason", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/escalationReason`;

    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/systemIssueReason", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/systemIssueReason`;

    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/fuelType", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/fuelType`;

    const response = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Language--------------------------------------CRUD
router.get("/languages", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.languages.getAllLanguage}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/language/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { languageId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.languages.languageGetFormData}?languageId=${languageId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/language/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.languageId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.languages.saveLanguage}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/language/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${masterService}/${endpoint.languages.deleteLanguage}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/language/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response = await axios.post(
        `${masterService}/${endpoint.languages.updateLanguageStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// language export
router.post(
  "/languageExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      // console.log(req.body);

      let url = `${masterService}/${endpoint.languages.languageExport}?`;
      // console.log(url);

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
        const dir = "./document/master/language/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `_language_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// language import

//Call Center data Import;
router.post(
  "/languageImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.languages.languageImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/language/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `language_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath,new Uint8Array(buffer));
          return filePath;
        };

        if (response.data.success) {
          const { success, message, errorReportBuffer } = response.data;
          const errorFilePath = errorReportBuffer
            ? await handleReport(errorReportBuffer)
            : undefined;
          // return res.status(200).json({ success, message, errorFilePath });

          if (response.data.message == "No language updated or created") {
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
        // const dir = "./document/master/language/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `language_error_data_${dateFormatted}.xlsx`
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

//CALL CENTER --------------------------------------CRUD
//Get call center list endpoint;
router.get("/callCenter", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, stateId, search, apiType, status } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.callCenters.getAllCallCenters}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (stateId) {
      url += `stateId=${stateId}&`;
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
});

router.get(
  "/callCenter/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { callCenterId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.callCenters.callCenterGetFormData}?callCenterId=${callCenterId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/callCenter/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.callCenterId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response: any = await axios.post(
      `${masterService}/${endpoint.callCenters.saveCallCenter}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/callCenter/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.callCenters.updateCallCenterStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/callCenter/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.callCenters.deleteCallCenter}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// call center export
router.post(
  "/callCenterExportMaster",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.callCenters.callCenterExport}?`;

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
        const dir = "./document/master/callCenter/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `call_center_${dateFormatted}.${response.data.format}`
        );

        await fs.promises.writeFile(filePath,new Uint8Array(buffer));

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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Call Center data Import;
router.post(
  "/callCenterImportMaster",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.callCenters.callCenterImport}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/callCenter/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `call_center_error_data_${dateFormatted}.xlsx`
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
          if (response.data.message == "No call center updated or created") {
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
        // const dir = "./document/master/callCenter/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `call_center_error_data_${dateFormatted}.xlsx`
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

// Disposition
router.get("/disposition", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, typeId, apiType, search, status } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.disposition.getList}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (typeId) {
      url += `typeId=${typeId}&`;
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
});

router.post("/disposition", authMiddleware, async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.disposition.save}`;
    req.body.authUserId = req.authUserId;
    req.body.createdById = req.authUserId;
    //Redirect the master service API;
    const response: any = await axios.post(url, req.body);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.put(
  "/disposition/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.disposition.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/disposition/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      //INACTIVE
      if (data && data.status == 0) {
        data.updatedById = userId;
        data.deletedById = userId;
      } else {
        //ACTIVE
        data.updatedById = userId;
        data.deletedById = null;
      }
      const response: any = await axios.put(
        `${masterService}/${endpoint.disposition.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/disposition/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { dispositionId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.disposition.getFormData}?dispositionId=${dispositionId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//SERVICE ORGANISATION --------------------------------------CRUD
//Get service organisations list endpoint;
router.get(
  "/serviceOrganisation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${endpoint.serviceOrganisations.getAllServiceOrganisations}?`;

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

router.get(
  "/serviceOrganisation/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { serviceOrganisationId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.serviceOrganisations.serviceOrganisationGetFormData}?serviceOrganisationId=${serviceOrganisationId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/serviceOrganisation/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.serviceOrganisationId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.serviceOrganisations.saveServiceOrganisation}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/serviceOrganisation/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.serviceOrganisations.updateServiceOrganisationStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/serviceOrganisation/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.serviceOrganisations.deleteServiceOrganisation}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/serviceOrganisationExport",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;

      let url = `${masterService}/${endpoint.serviceOrganisations.exportServiceOrganisation}?`;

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

      //Redirect the master service API;
      const response: any = await axios.get(url);

      if (response.data.success) {
        const dir = "./document/master/serviceOrganisation/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `service_organisatiion_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/serviceOrganisationImport",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.serviceOrganisations.importServiceOrganisation}`,
        { jsonDataArray, authUserId }
      );
      const handleSuccess = async () => {
        const handleReport = async (errorReportBuffer: any) => {
          const dir = "./document/master/serviceOrganisation/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `service_organisation_error_data_${dateFormatted}.xlsx`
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
          if (
            response.data.message ==
            "No Service organisation updated or created"
          ) {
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
        // const dir = "./document/master/serviceOrganisation/errorReport";
        // if (!fs.existsSync(dir)) {
        //   fs.mkdirSync(dir, { recursive: true });
        // }
        // const buffer = Buffer.from(response.data.errorReportBuffer.data);
        // const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        // const filePath = path.join(
        //   dir,
        //   `service_organisation_error_data_${dateFormatted}.xlsx`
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

//Entitlements--------------------------------------CRUD
//Get entitlements list endpoint;
router.get("/entitlements", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, unitId, search, status, apiType } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.entitlement.getAllEntitlement}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (unitId) {
      url += `unitId=${unitId}&`;
    }
    if (search) {
      url += `search=${search}&`;
    }
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/entitlement/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { entitlementId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.entitlement.entitlementGetFormData}?entitlementId=${entitlementId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/entitlement/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.entitlementId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.entitlement.saveEntitlement}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/entitlement/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${masterService}/${endpoint.entitlement.deleteEntitlement}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/entitlement/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response = await axios.post(
        `${masterService}/${endpoint.entitlement.updateEntitlementStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Manual location reasons--------------------------------------CRUD
//Get manual location reason list endpoint;
router.get(
  "/manualLocationReason",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${endpoint.manualLocationReasons.getList}?`;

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

router.get(
  "/manualLocationReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { manualLocationReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.manualLocationReasons.getFormData}?manualLocationReasonId=${manualLocationReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manualLocationReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.manualLocationReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.manualLocationReasons.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manualLocationReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.manualLocationReasons.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manualLocationReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.manualLocationReasons.delete}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manualLocationReasonExport",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.manualLocationReasons.export}?`;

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
        const dir = "./document/master/manualLocationReason/export";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `manual_location_reason_data_${dateFormatted}.${response.data.format}`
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
          error: response.data.error,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/manualLocationReasonImport",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.manualLocationReasons.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/manualLocationReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `manual_location_reason_error_data_${dateFormatted}.xlsx`
          );

          //error fil create;
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));
          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message ==
            "No manual location reason updated or created"
          ) {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

// Export File Delete
router.post(
  "/deleteExportedFile",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { fileName } = req.body;

      if (!fileName) {
        return res.status(200).json({
          success: false,
          error: "'fileName' is required in the request body",
        });
      }

      const filePath = path.join(__dirname, `../../${fileName}`);

      // Check if the file exists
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

      // Delete the file
      await fs.promises.unlink(filePath);

      res.status(200).json({
        success: true,
        message: "File deleted successfully",
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }
);

// Master Sample Export Get
router.get(
  "/getSampleExportPath",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { masterType } = req.query;
      if (!masterType) {
        return res.status(404).json({
          success: false,
          error: "master type not found",
        });
      }
      let localdir = `document/exportSample/${masterType}`;
      const dir = path.join(__dirname, "../../", localdir);

      // List files in the directory
      const [filesInDirectory] = await fs.promises.readdir(dir);
      const filePath = localdir + "/" + filesInDirectory;
      res.status(200).json({
        success: true,
        message: "Sample data export successfully",
        path: filePath,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  }
);

// Call Initiation
router.get(
  "/callInitiation/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { id } = req.query;
      const callInitiationResponse: any = await axios.get(
        `${caseServiceUrl}/${caseServiceEndpoint.case.callInitiationGetFormData}?id=${id}`
      );
      if (!callInitiationResponse.data.success) {
        return res.status(200).json({
          success: false,
          error: callInitiationResponse.data.error,
        });
      }

      const authUserId = req.authUserId;
      let url = `${masterService}/${endpoint.callInitiation.getFormData}`;
      const response: any = await axios.post(url, {
        authUserId: authUserId,
      });
      if (!response.data.success) {
        return res.status(200).json({
          success: false,
          error: response.data.error,
        });
      }
      res.status(200).json({
        success: true,
        data: {
          ...response.data.data,
          callInitiation: callInitiationResponse.data.data.callInitiation,
        },
      });
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/callInitiation/getFilterData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const authUserId = req.authUserId;
      const response = await axios.post(
        `${masterService}/${endpoint.callInitiation.getFilterData}`,
        {
          authUserId: authUserId,
        }
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Vehicle Condition
router.get(
  "/conditionOfVehicle",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, apiType, search, status } = req.query;

      //Main URL;
      let url = `${masterService}/${endpoint.conditionOfVehicle.getList}?`;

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

router.post(
  "/conditionOfVehicle",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.conditionOfVehicle.save}`;
      req.body.createdById = req.authUserId;
      req.body.authUserId = req.authUserId;
      //Redirect the master service API;
      const response: any = await axios.post(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/conditionOfVehicle/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.conditionOfVehicle.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/conditionOfVehicle/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      //INACTIVE
      if (data && data.status == 0) {
        data.updatedById = userId;
        data.deletedById = userId;
      } else {
        //ACTIVE
        data.updatedById = userId;
        data.deletedById = null;
      }
      const response: any = await axios.put(
        `${masterService}/${endpoint.conditionOfVehicle.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/conditionOfVehicle/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { conditionOfVehicleId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.conditionOfVehicle.getFormData}?conditionOfVehicleId=${conditionOfVehicleId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// Policy Premium
router.get("/policyPremium", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, apiType, search, status } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.policyPremium.getList}?`;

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

router.post("/policyPremium", authMiddleware, async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.policyPremium.save}`;
    // req.body.createdById = req.authUserId;
    req.body.authUserId = req.authUserId;
    //Redirect the master service API;
    const response: any = await axios.post(url, req.body);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.put(
  "/policyPremium/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.policyPremium.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/policyPremium/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      //INACTIVE
      if (data && data.status == 0) {
        data.updatedById = userId;
        data.deletedById = userId;
      } else {
        //ACTIVE
        data.updatedById = userId;
        data.deletedById = null;
      }
      const response: any = await axios.put(
        `${masterService}/${endpoint.policyPremium.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/policyPremium/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { policyPremiumId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.policyPremium.getFormData}?policyPremiumId=${policyPremiumId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getNearestDealersByLocation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;
      // Redirect to the master Dealer service API;
      const response: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getNearestDealersByLocation}`,
        payload
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/getDealerDistanceForBdLocation",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const payload = req.body;
      const response: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getDealerDistanceForBdLocation}`,
        payload
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/getReminderFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response: any = await axios.get(
        `${masterService}/${endpoint.reminder.getFormData}`
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

//SLA Master   -------------------------- CRUD
//GetList;
router.get("/sla/getList", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, typeId, apiType, search, status, caseTypeId } =
      req.query;

    //Main URL;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.getList}?`;

    //Limit and Offset;
    if (limit) {
      url += `limit=${limit}&`;
    }
    if (offset) {
      url += `offset=${offset}&`;
    }
    if (typeId) {
      url += `typeId=${typeId}&`;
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
    if (caseTypeId) {
      url += `caseTypeId=${caseTypeId}&`;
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

router.get("/sla/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { slaId } = req.query;
    const response = await axios.get(
      `${masterService}/${subMasterSla}/${endpoint.sla.getFormData}?slaId=${slaId}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Create or Update;
router.post("/sla/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.slaId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;

    //Main URL;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.save}`;

    //Redirect the master service API;
    const response: any = await axios.post(url, data);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/sla/updateStatus", authMiddleware, async (req: any, res: any) => {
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
    //Main URL;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.updateStatus}`;

    //Redirect the master service API;
    const response: any = await axios.post(url, data);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Hard Delete;
router.post("/sla/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;

    //Main URL;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.delete}`;

    //Redirect the master service API;
    const response: any = await axios.post(url, data);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Get By Id
router.get("/slaGetById", authMiddleware, async (req: any, res: any) => {
  try {
    const { typeId } = req.query;

    //Main URL;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.getById}?typeId=${typeId}`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Check SLA Status;
router.post("/slaCheckSla", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;

    //Main URL;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.checkSla}`;

    //Redirect the master service API;
    const response: any = await axios.post(url, data);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/ownPatrolVehicles",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const {
        limit,
        offset,
        apiType,
        search,
        vehicleTypeId,
        aspId,
        serviceOrganisationId,
        status,
      } = req.body;

      //Main URL;
      let url = `${masterService}/${endpoint.ownPatrolVehicle.getList}?`;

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
      if (vehicleTypeId) {
        url += `vehicleTypeId=${vehicleTypeId}&`;
      }
      if (aspId) {
        url += `aspId=${aspId}&`;
      }
      if (serviceOrganisationId) {
        url += `serviceOrganisationId=${serviceOrganisationId}&`;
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

router.get(
  "/ownPatrolVehicle/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { ownPatrolVehicleId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.ownPatrolVehicle.getFormData}?ownPatrolVehicleId=${ownPatrolVehicleId}`
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/ownPatrolVehicle/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.id) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.ownPatrolVehicle.save}`,
        data
      );

      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/ownPatrolVehicle/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      req.body.updatedById = req.authUserId;
      //INACTIVE
      if (req.body.status == 0) {
        req.body.deletedById = req.authUserId;
      } else {
        //ACTIVE
        req.body.deletedById = null;
      }
      const response = await axios.put(
        `${masterService}/${endpoint.ownPatrolVehicle.updateStatus}`,
        req.body
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/ownPatrolVehicle/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.put(
        `${masterService}/${endpoint.ownPatrolVehicle.delete}`,
        req.body
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/ownPatrolVehicle/getViewData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { ownPatrolVehicleId } = req.query;
      let url = `${masterService}/${endpoint.ownPatrolVehicle.getViewData}?ownPatrolVehicleId=${ownPatrolVehicleId}`;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/formData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      // Add routeOrigin to identify this request is from master route
      const requestBody = {
        ...req.body,
        routeOrigin: "master",
      };
      const response = await axios.post(
        `${masterService}/${endpoint.attendanceFormData}`,
        requestBody
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${endpoint.attendanceFormData}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${endpoint.attendanceFormData}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${endpoint.attendanceFormData}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/attendance/getOwnPatrolVehicles",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.post(
        `${masterService}/${endpoint.attendanceGetOwnPatrolVehicles}`,
        req.body
      );
      if (response.data.success == false) {
        Utils.logErrorToFile(
          `${masterService}/${endpoint.attendanceGetOwnPatrolVehicles}`,
          req.body,
          response.data,
          req.authUserId
        );
      } else if (response.data.success == true) {
        Utils.logAuditToFile(
          `${masterService}/${endpoint.attendanceGetOwnPatrolVehicles}`,
          req.body,
          response.data,
          req.authUserId
        );
      }
      return res.status(200).json(response.data);
    } catch (error: any) {
      Utils.logErrorToFile(
        `${masterService}/${endpoint.attendanceGetOwnPatrolVehicles}`,
        req.body,
        error.response.data,
        req.authUserId
      );
      return res.status(error.response.status).json(error.response.data);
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

    let url = `${masterService}/${endpoint.aspMechanics.list}?`;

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

    url += `routeOrigin=master&`;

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
        url: `${userServiceUrl}/${userServiceEndpoint.getMechanicLoginData}`,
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

router.get(
  "/aspMechanic/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { aspMechanicId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.aspMechanics.getFormData}?aspMechanicId=${aspMechanicId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/aspMechanic/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    if (data.aspMechanicId) {
      data.updatedById = req.authUserId;
    } else {
      data.createdById = req.authUserId;
    }
    data.authUserId = req.authUserId;
    const response = await axios.post(
      `${masterService}/${endpoint.aspMechanics.save}`,
      data
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.get("/aspMechanic/view", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios({
      method: "get",
      url: `${masterService}/${endpoint.aspMechanics.view}`,
      data: req.query,
    });
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.put(
  "/aspMechanic/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      req.body.updatedById = req.authUserId;
      //INACTIVE
      if (req.body.status == 0) {
        req.body.deletedById = req.authUserId;
      } else {
        //ACTIVE
        req.body.deletedById = null;
      }
      const response = await axios.put(
        `${masterService}/${endpoint.aspMechanics.updateStatus}`,
        req.body
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/aspMechanic/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.put(
        `${masterService}/${endpoint.aspMechanics.delete}`,
        req.body
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      return res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/aspMechanic/getWorkStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${masterService}/${endpoint.aspMechanics.getWorkStatus}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/aspMechanic/updateWorkStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      req.body.updatedById = req.authUserId;
      const response = await axios.put(
        `${masterService}/${endpoint.aspMechanics.updateWorkStatus}`,
        req.body
      );
      return res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//Asp Import;
router.post(
  "/aspMechanicImport",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.aspMechanics.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/aspMechanic/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `aspMechanic_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No ASP mechanic created or updated") {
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

router.post(
  "/aspMechanicExport",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.aspMechanics.export}?`;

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
        const dir = "./document/master/aspMechanic/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const aspMechanicFilePath = path.join(
            dir,
            `asp_mechanic_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(aspMechanicFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: aspMechanicFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `asp_mechanic_data_${dateFormatted}.${response.data.format}`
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

//TDS
router.get("/tds/getFilterData", authMiddleware, async (req: any, res: any) => {
  try {
    let url = `${process.env.RSA_BASE_URL}/tdsLog/getFilterData`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/tds/getList", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;

    //If logged user is finance admin then get dealers of finance admin and list the tds.
    if (req.authUserRoleId == 31) {
      const financeAdminDealers: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getDealerByFinanceAdminUser}`,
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
      `${process.env.RSA_BASE_URL}/tdsLog/getList`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/tds/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${process.env.RSA_BASE_URL}/tdsLog/getFormData`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/tds/save",
  authMiddleware,
  uploadRateLimiter,
  tdsAttachmentUploadMiddleware,
  async (req: any, res: any) => {
    try {
      const { deletedFilePath, ...data } = req.body;
      const attachment: any = {};
      if (req.file) {
        attachment.originalname = req.file.originalname;
        attachment.mimetype = req.file.mimetype;
        const buffer = fs.readFileSync(req.file.path);
        const bufferData = Buffer.from(new Uint8Array(buffer));
        const base64Data = bufferData.toString("base64");
        attachment.base64Data = base64Data;
        attachment.crmFilePath = req.file.path;
      }
      data.attachment = attachment;

      // REMOVE ATTACHMENT WHICH WAS DELETED IN FRONTEND
      if (deletedFilePath) {
        Utils.removeFileFromPath(deletedFilePath);
      }

      const response = await axios.post(
        `${process.env.RSA_BASE_URL}/tdsLog/save`,
        data
      );
      if (!response.data.success) {
        if (req.file) {
          const fileName = req.file.filename;
          const filePath = path.join("./tdsAttachments", fileName);
          Utils.removeFileFromPath(filePath);
        }
      }

      res.json(response.data);
    } catch (error: any) {
      if (req.file) {
        const fileName = req.file.filename;
        const filePath = path.join("./tdsAttachments", fileName);
        Utils.removeFileFromPath(filePath);
      }
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/tds/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${process.env.RSA_BASE_URL}/tdsLog/delete`,
      data
    );
    if (response.data.success) {
      //DELETE THE ATTACHMENTS
      const attachmentPaths = response.data.attachmentPaths;
      for (const attachmentPath of attachmentPaths) {
        Utils.removeFileFromPath(attachmentPath);
      }
    }
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/tds/view", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${process.env.RSA_BASE_URL}/tdsLog/view`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/tds/export", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;

    //If logged user is finance admin then get dealers of finance admin and list the tds.
    if (req.authUserRoleId == 31) {
      const financeAdminDealers: any = await axios.post(
        `${masterService}/${subMasterDealers}/${endpoint.dealers.getDealerByFinanceAdminUser}`,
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
      `${process.env.RSA_BASE_URL}/tdsLog/export`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/ownPatrolVehicleHelper",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, cityId, apiType, status } = req.body;

      //Main URL;
      let url = `${masterService}/${endpoint.ownPatrolVehicleHelper.getAllOwnPatrolVehicleHelper}?`;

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
      if (cityId) {
        url += `cityId=${cityId}&`;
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

router.get(
  "/ownPatrolVehicleHelper/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { ownPatrolVehicleHelperId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.ownPatrolVehicleHelper.getFormData}?ownPatrolVehicleHelperId=${ownPatrolVehicleHelperId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/ownPatrolVehicleHelper/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.ownPatrolVehicleHelperId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.ownPatrolVehicleHelper.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/ownPatrolVehicleHelper/getViewData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { ownPatrolVehicleHelperId } = req.query;
      let url = `${masterService}/${endpoint.ownPatrolVehicleHelper.getViewData}?ownPatrolVehicleHelperId=${ownPatrolVehicleHelperId}`;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/ownPatrolVehicleHelper/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.ownPatrolVehicleHelper.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/ownPatrolVehicleHelper/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.ownPatrolVehicleHelper.delete}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//aspRejectedCcDetailReasons--------------------------------------CRUD
//Get aspRejectedCcDetailReasons list endpoint;
router.get(
  "/aspRejectedCcDetailReasons",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${endpoint.aspRejectedCcDetailReasons.getAllAspRejCcDetail}?`;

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

      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/aspRejectedCcDetailReasons/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { aspRejCcReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.aspRejectedCcDetailReasons.aspRejCcDetailGetFormData}?aspRejCcReasonId=${aspRejCcReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);
router.post(
  "/aspRejectedCcDetailReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.aspRejCcReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response: any = await axios.post(
        `${masterService}/${endpoint.aspRejectedCcDetailReasons.saveAspRejCcDetail}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspRejectedCcDetailReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.aspRejectedCcDetailReasons.updateAspRejCcDetailStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspRejectedCcDetailReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.aspRejectedCcDetailReasons.deleteAspRejCcDetail}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/nspFilter/getByTypeId",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { typeId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.nspFilters.getByTypeId}?typeId=${typeId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//taluk--------------------------------------CRUD
//Get taluk list endpoint;
router.get("/taluk", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;
    //Main URL;
    let url = `${masterService}/${endpoint.taluks.getAllTaluk}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get("/taluk/getFormData", authMiddleware, async (req: any, res: any) => {
  try {
    const { talukId } = req.query;
    const response = await axios.get(
      `${masterService}/${endpoint.taluks.talukGetFormData}?talukId=${talukId}`
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/taluk/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.talukId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.taluks.saveTaluk}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/taluk/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.taluks.deleteTaluk}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/taluk/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.taluks.updateTalukStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//district--------------------------------------CRUD
//Get district list endpoint;
router.get("/district", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;
    //Main URL;
    let url = `${masterService}/${endpoint.districts.getAllDistrict}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/district/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { districtId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.districts.districtGetFormData}?districtId=${districtId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/district/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.districtId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.districts.saveDistrict}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/district/delete", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.districts.deleteDistrict}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/district/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.districts.updateDistrictStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//nearestCity--------------------------------------CRUD
//Get nearestCity list endpoint;
router.get("/nearestCity", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;
    //Main URL;
    let url = `${masterService}/${endpoint.nearestCities.getAllNearestCity}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/nearestCity/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { nearestCityId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.nearestCities.nearestCityGetFormData}?nearestCityId=${nearestCityId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/nearestCity/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const userId = req.authUserId;
    if (data.nearestCityId) {
      data.updatedById = userId;
    } else {
      data.createdById = userId;
    }
    data.authUserId = userId;
    const response = await axios.post(
      `${masterService}/${endpoint.nearestCities.saveNearestCity}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/nearestCity/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.nearestCities.deleteNearestCity}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/nearestCity/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.nearestCities.updateNearestCityStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

//escalation reason--------------------------------------CRUD
//Get escalation reason list endpoint;
router.get("/escalationReason", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;
    //Main URL;
    let url = `${masterService}/${endpoint.escalationReasons.getAllEscalationReason}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/escalationReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { escalationReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.escalationReasons.escalationReasonGetFormData}?escalationReasonId=${escalationReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);
router.post(
  "/escalationReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.escalationReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.escalationReasons.saveEscalationReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalationReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.escalationReasons.deleteEscalationReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/escalationReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.escalationReasons.updateEscalationReasonStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// SlaViolateReason
router.get(
  "/slaViolateReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, roleId, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${endpoint.slaViolateReason.getList}?`;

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

router.post(
  "/slaViolateReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.slaViolateReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.slaViolateReason.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/slaViolateReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.slaViolateReason.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/slaViolateReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.slaViolateReason.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/slaViolateReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { slaViolateReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.slaViolateReason.getFormData}?slaViolateReasonId=${slaViolateReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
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
      let url = `${masterService}/${endpoint.rosSuccessReason.getList}?`;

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

// RosSuccessReason - Save
router.post(
  "/rosSuccessReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.rosSuccessReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.rosSuccessReason.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// RosSuccessReason - Delete
router.put(
  "/rosSuccessReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.rosSuccessReason.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// RosSuccessReason - Update Status
router.put(
  "/rosSuccessReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.rosSuccessReason.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// RosSuccessReason - Get Form Data
router.get(
  "/rosSuccessReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { rosSuccessReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.rosSuccessReason.getFormData}?rosSuccessReasonId=${rosSuccessReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// RosSuccessReason - Import
router.post(
  "/rosSuccessReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.rosSuccessReason.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/rosSuccessReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `rosSuccessReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message == "No ROS success reason updated or created"
          ) {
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

// RosSuccessReason - Export
router.post(
  "/rosSuccessReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.rosSuccessReason.export}?`;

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
        const dir = "./document/master/rosSuccessReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const rosSuccessReasonFilePath = path.join(
            dir,
            `rosSuccessReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(rosSuccessReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: rosSuccessReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `rosSuccessReason_data_${dateFormatted}.${response.data.format}`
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

// RosFailureReason
router.get(
  "/rosFailureReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${endpoint.rosFailureReason.getList}?`;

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

router.post(
  "/rosFailureReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.rosFailureReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.rosFailureReason.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/rosFailureReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.rosFailureReason.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/rosFailureReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.rosFailureReason.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/rosFailureReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { rosFailureReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.rosFailureReason.getFormData}?rosFailureReasonId=${rosFailureReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/rosFailureReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.rosFailureReason.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/rosFailureReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `rosFailureReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message == "No ROS failure reason updated or created"
          ) {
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

router.post(
  "/rosFailureReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.rosFailureReason.export}?`;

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
        const dir = "./document/master/rosFailureReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const rosFailureReasonFilePath = path.join(
            dir,
            `rosFailureReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(rosFailureReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: rosFailureReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `rosFailureReason_data_${dateFormatted}.${response.data.format}`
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

// TowSuccessReason
router.get(
  "/towSuccessReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${endpoint.towSuccessReason.getList}?`;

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

// TowSuccessReason - Save
router.post(
  "/towSuccessReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.towSuccessReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.towSuccessReason.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowSuccessReason - Delete
router.put(
  "/towSuccessReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.towSuccessReason.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowSuccessReason - Update Status
router.put(
  "/towSuccessReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.towSuccessReason.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowSuccessReason - Get Form Data
router.get(
  "/towSuccessReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { towSuccessReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.towSuccessReason.getFormData}?towSuccessReasonId=${towSuccessReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowSuccessReason - Import
router.post(
  "/towSuccessReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.towSuccessReason.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/towSuccessReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `towSuccessReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message == "No Tow success reason updated or created"
          ) {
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

// TowSuccessReason - Export
router.post(
  "/towSuccessReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.towSuccessReason.export}?`;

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
        const dir = "./document/master/towSuccessReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const towSuccessReasonFilePath = path.join(
            dir,
            `towSuccessReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(towSuccessReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: towSuccessReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `towSuccessReason_data_${dateFormatted}.${response.data.format}`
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

// TowFailureReason
router.get(
  "/towFailureReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, id, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${endpoint.towFailureReason.getList}?`;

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

// TowFailureReason - Save
router.post(
  "/towFailureReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.towFailureReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.towFailureReason.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowFailureReason - Delete
router.put(
  "/towFailureReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.towFailureReason.delete}`;

      //Redirect the master service API;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowFailureReason - Update Status
router.put(
  "/towFailureReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.towFailureReason.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowFailureReason - Get Form Data
router.get(
  "/towFailureReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { towFailureReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.towFailureReason.getFormData}?towFailureReasonId=${towFailureReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

// TowFailureReason - Import
router.post(
  "/towFailureReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.towFailureReason.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/towFailureReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `towFailureReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message == "No Tow failure reason updated or created"
          ) {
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

// TowFailureReason - Export
router.post(
  "/towFailureReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.towFailureReason.export}?`;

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
        const dir = "./document/master/towFailureReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const towFailureReasonFilePath = path.join(
            dir,
            `towFailureReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(towFailureReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: towFailureReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `towFailureReason_data_${dateFormatted}.${response.data.format}`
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

router.get(
  "/activityStatus/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, search, apiType, status } = req.query;

      //Main URL;
      let url = `${masterService}/${endpoint.activityStatuses.getActivityStatuses}?`;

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

//system issue reason--------------------------------------CRUD
//Get system issue reason list endpoint;
router.get("/systemIssueReason", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, search, status, apiType } = req.query;
    //Main URL;
    let url = `${masterService}/${endpoint.systemIssueReasons.getAllSystemIssueReason}?`;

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
    if (status) {
      url += `status=${status}&`;
    }
    if (apiType) {
      url += `apiType=${apiType}&`;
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

router.get(
  "/systemIssueReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { systemIssueReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.systemIssueReasons.systemIssueReasonGetFormData}?systemIssueReasonId=${systemIssueReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/systemIssueReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.systemIssueReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.systemIssueReasons.saveSystemIssueReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/systemIssueReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.systemIssueReasons.deleteSystemIssueReason}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/systemIssueReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.systemIssueReasons.updateSystemIssueReasonStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/ownPatrolVehicle/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.ownPatrolVehicle.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/ownPatrolVehicle/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `ownPatrolVehicle_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No coco vehicle created or updated") {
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

router.post(
  "/ownPatrolVehicle/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.ownPatrolVehicle.export}?`;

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
        const dir = "./document/master/ownPatrolVehicle/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const ownPatrolVehicleFilePath = path.join(
            dir,
            `own_patrol_vehicle_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(ownPatrolVehicleFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: ownPatrolVehicleFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `own_patrol_vehicle_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/ownPatrolVehicleHelper/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.ownPatrolVehicleHelper.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/ownPatrolVehicleHelper/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `ownPatrolVehicleHelper_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message == "No COCO vehicle helper created or updated"
          ) {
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

router.post(
  "/ownPatrolVehicleHelper/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.ownPatrolVehicleHelper.export}?`;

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
        const dir = "./document/master/ownPatrolVehicleHelper/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const ownPatrolVehicleHelperFilePath = path.join(
            dir,
            `own_patrol_vehicle_helper_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(ownPatrolVehicleHelperFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: ownPatrolVehicleHelperFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `own_patrol_vehicle_helper_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/disposition/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.disposition.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/disposition/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `disposition_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No disposition created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post(
  "/disposition/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.disposition.export}?`;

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
        const dir = "./document/master/disposition/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const dispositionFilePath = path.join(
            dir,
            `disposition_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(dispositionFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: dispositionFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `disposition_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/entitlement/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.entitlement.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/entitlement/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `entitlement_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          return res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            errorFilePath: filePath,
          });
        } else {
          return res.status(200).json({
            success: response.data.success,
            message: response.data.message,
          });
        }
      } else {
        return res.status(200).json({
          success: response.data.success,
          message: response.data.message,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/entitlement/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.entitlement.export}?`;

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
        const dir = "./document/master/entitlement/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const entitlementFilePath = path.join(
            dir,
            `entitlement_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(entitlementFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: entitlementFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `entitlement_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/aspRejectedCcDetailReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.aspRejectedCcDetailReasons.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/aspRejectedCcDetailReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `aspRejectedCcDetailReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message ==
            "No asp rejected cc detail created or updated"
          ) {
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

router.post(
  "/aspRejectedCcDetailReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.aspRejectedCcDetailReasons.export}?`;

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
        const dir = "./document/master/aspRejectedCcDetailReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const aspRejectedCcDetailReasonFilePath = path.join(
            dir,
            `aspRejectedCcDetailReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(
            aspRejectedCcDetailReasonFilePath,
            new Uint8Array(buffer)
          );

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: aspRejectedCcDetailReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `aspRejectedCcDetailReason_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/conditionOfVehicle/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.conditionOfVehicle.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/conditionOfVehicle/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `conditionOfVehicle_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message ==
            "No condition of vehicle created or updated"
          ) {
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

router.post(
  "/conditionOfVehicle/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.conditionOfVehicle.export}?`;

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
        const dir = "./document/master/conditionOfVehicle/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const conditionOfVehicleFilePath = path.join(
            dir,
            `conditionOfVehicle_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(conditionOfVehicleFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: conditionOfVehicleFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `conditionOfVehicle_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/systemIssueReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.systemIssueReasons.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/systemIssueReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `systemIssueReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message == "No system issue reason created or updated"
          ) {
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

router.post(
  "/systemIssueReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.systemIssueReasons.export}?`;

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
        const dir = "./document/master/systemIssueReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const systemIssueReasonFilePath = path.join(
            dir,
            `systemIssueReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(systemIssueReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: systemIssueReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `systemIssueReason_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/escalationReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.escalationReasons.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/escalationReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `escalationReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message == "No escalation reason created or updated"
          ) {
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

router.post(
  "/escalationReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.escalationReasons.export}?`;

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
        const dir = "./document/master/escalationReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const escalationReasonFilePath = path.join(
            dir,
            `escalationReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(escalationReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: escalationReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `escalationReason_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/nearestCity/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.nearestCities.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/nearestCity/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `nearestCity_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No nearest city created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post(
  "/nearestCity/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.nearestCities.export}?`;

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
        const dir = "./document/master/nearestCity/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const nearestCityFilePath = path.join(
            dir,
            `nearestCity_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(nearestCityFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: nearestCityFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `nearestCity_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/taluk/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.taluks.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/taluk/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `taluk_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No taluk created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post("/taluk/export", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;
    let url = `${masterService}/${endpoint.taluks.export}?`;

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
      const dir = "./document/master/taluk/export";
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (format === "csv") {
        const buffer = Buffer.from(response.data.data.data);
        const talukFilePath = path.join(dir, `taluk_data_${dateFormatted}.csv`);
        await fs.promises.writeFile(talukFilePath, new Uint8Array(buffer));

        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          path: talukFilePath,
        });
      } else {
        const buffer = Buffer.from(response.data.data.data);
        const filePath = path.join(
          dir,
          `taluk_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/district/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.districts.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/district/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `district_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });
          if (response.data.message == "No district created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post("/district/export", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;
    let url = `${masterService}/${endpoint.districts.export}?`;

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
      const dir = "./document/master/district/export";
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (format === "csv") {
        const buffer = Buffer.from(response.data.data.data);
        const districtFilePath = path.join(
          dir,
          `district_data_${dateFormatted}.csv`
        );
        await fs.promises.writeFile(districtFilePath, new Uint8Array(buffer));

        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          path: districtFilePath,
        });
      } else {
        const buffer = Buffer.from(response.data.data.data);
        const filePath = path.join(
          dir,
          `district_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/policyPremium/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.policyPremium.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/policyPremium/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `policyPremium_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (response.data.message == "No policy premium created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post(
  "/policyPremium/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.policyPremium.export}?`;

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
        const dir = "./document/master/policyPremium/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const policyPremiumFilePath = path.join(
            dir,
            `policyPremium_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(policyPremiumFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: policyPremiumFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `policyPremium_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/slaViolateReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.slaViolateReason.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/slaViolateReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `slaViolateReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message == "No SLA violate reason updated or created"
          ) {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post(
  "/slaViolateReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.slaViolateReason.export}?`;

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
        const dir = "./document/master/slaViolateReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const slaViolateReasonFilePath = path.join(
            dir,
            `slaViolateReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(slaViolateReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: slaViolateReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `slaViolateReason_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/sla/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${subMasterSla}/${endpoint.sla.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/sla/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `sla_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          return res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            errorFilePath: filePath,
          });
        } else {
          return res.status(200).json({
            success: response.data.success,
            message: response.data.message,
          });
        }
      } else {
        return res.status(200).json({
          success: response.data.success,
          message: response.data.message,
        });
      }
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/sla/export", authMiddleware, async (req: any, res: any) => {
  try {
    const { format, startDate, endDate } = req.body;
    let url = `${masterService}/${subMasterSla}/${endpoint.sla.export}?`;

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
      const dir = "./document/master/sla/export";
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (format === "csv") {
        const buffer = Buffer.from(response.data.data.data);
        const slaFilePath = path.join(dir, `sla_data_${dateFormatted}.csv`);
        await fs.promises.writeFile(slaFilePath, new Uint8Array(buffer));

        res.status(200).json({
          success: response.data.success,
          message: response.data.message,
          path: slaFilePath,
        });
      } else {
        const buffer = Buffer.from(response.data.data.data);
        const filePath = path.join(
          dir,
          `sla_data_${dateFormatted}.${response.data.format}`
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

router.get(
  "/aspActivityCancelReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { aspActivityCancelReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.aspActivityCancelReasons.getFormData}?aspActivityCancelReasonId=${aspActivityCancelReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityCancelReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.aspActivityCancelReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.aspActivityCancelReasons.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityCancelReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.aspActivityCancelReasons.delete}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityCancelReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.aspActivityCancelReasons.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/aspActivityCancelReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.aspActivityCancelReasons.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/aspActivityCancelReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `aspActivityCancelReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message ==
            "No asp activity cancel reason created or updated"
          ) {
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

router.post(
  "/aspActivityCancelReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.aspActivityCancelReasons.export}?`;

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
        const dir = "./document/master/aspActivityCancelReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const aspActivityCancelReasonFilePath = path.join(
            dir,
            `aspActivityCancelReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(aspActivityCancelReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: aspActivityCancelReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `aspActivityCancelReason_data_${dateFormatted}.${response.data.format}`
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

router.get(
  "/caseCancelReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { caseCancelReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.caseCancelReasons.getFormData}?caseCancelReasonId=${caseCancelReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseCancelReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.caseCancelReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.caseCancelReasons.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseCancelReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.caseCancelReasons.delete}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseCancelReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
      const response: any = await axios.post(
        `${masterService}/${endpoint.caseCancelReasons.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseCancelReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.caseCancelReasons.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/caseCancelReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `caseCancelReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message == "No case cancel reason created or updated"
          ) {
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

router.post(
  "/caseCancelReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.caseCancelReasons.export}?`;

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
        const dir = "./document/master/caseCancelReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const caseCancelReasonFilePath = path.join(
            dir,
            `caseCancelReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(caseCancelReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: caseCancelReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `caseCancelReason_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/clientServiceEntitlement/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.clients.serviceEntitlementImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/clientServiceEntitlement/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `serviceEntitlement_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          // return res.status(200).json({
          //   success: response.data.success,
          //   message: response.data.message,
          //   path: filePath,
          // });

          if (
            response.data.message ==
            "No client service entitlement created or updated"
          ) {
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

router.post(
  "/clientServiceEntitlement/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.clients.serviceEntitlementExport}?`;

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
        const dir = "./document/master/clientServiceEntitlement/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const clientServiceEntitlementFilePath = path.join(
            dir,
            `clientServiceEntitlement_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(clientServiceEntitlementFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: clientServiceEntitlementFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `clientServiceEntitlement_data_${dateFormatted}.${response.data.format}`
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

router.post(
  "/rsa/getVehicleDetails",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${masterService}/${endpoint.getVehicleData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/get/subService/entitlements",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.subServices.getEntitlements}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/deleteDistanceMatrixApiDetail", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.deleteDistanceMatrixApiDetail}`,
      data
    );
    res.status(response.status).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/importConfiguration", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/importConfiguration`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/getUserLoginStatus", async (req: any, res: any) => {
  try {
    const response: any = await axios.get(
      `${masterService}/${endpoint.getUserLoginStatus}`
    );
    return res.status(response.status).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/get/nonMembership/discountReasons",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${process.env.RSA_BASE_URL}/crm/get/nonMembership/discountReasons`;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/uatAsp", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/uatAsp`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/uatDealer", async (req: any, res: any) => {
  try {
    //Main URL;
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/uatDealer`;

    //Redirect the master service API;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/caseSubServiceList/filterData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${masterService}/${endpoint.getCaseSubServiceListFilterData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/caseList/filterData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${masterService}/${endpoint.getCaseListFilterData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/reimbursementList/filterData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${masterService}/${endpoint.getReimbursementListFilterData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/mapView/filterData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      data.authUserData = req.authUserData;
      const response = await axios.post(
        `${masterService}/${endpoint.mapViewFilterData}`,
        data
      );
      res.json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/city/getByGoogleDetail",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.post(
        `${masterService}/${endpoint.cities.getByGoogleDetail}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post("/latestUpdate/syncFromAspPortal", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.latestUpdate.syncFromAspPortal}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/latestUpdate/deleteFromAspPortal", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response: any = await axios.post(
      `${masterService}/${endpoint.latestUpdate.deleteFromAspPortal}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/getLatestUpdates", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    data.authUserRoleId = req.authUserData.roleId;

    const response: any = await axios.post(
      `${masterService}/${endpoint.latestUpdate.getLatestUpdate}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post(
  "/client/entitlement/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.clients.entitlementImport}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/clientEntitlement/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `clientEntitlement_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message == "No client entitlement created or updated"
          ) {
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

router.post(
  "/client/entitlement/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.clients.entitlementExport}?`;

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
        const dir = "./document/master/clientEntitlement/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const clientEntitlementFilePath = path.join(
            dir,
            `clientEntitlement_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(clientEntitlementFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: clientEntitlementFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `clientEntitlement_data_${dateFormatted}.${response.data.format}`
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

router.get("/seeder/company", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/company`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/asps/driver/save", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    if (data.aspMechanicId) {
      data.updatedById = req.authUserId;
    } else {
      data.createdById = req.authUserId;
    }
    data.authUserId = req.authUserId;
    const response = await axios.post(
      `${masterService}/${endpoint.aspMechanics.saveAspsDriver}`,
      data
    );
    return res.status(200).json(response.data);
  } catch (error: any) {
    return res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/customerFeedback/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const response = await axios.get(
        `${masterService}/${endpoint.customerFeedback.getFormData}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/customerFeedback/getQuestionsByCallStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { callStatusId, clientId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.customerFeedback.getQuestionsByCallStatus}?callStatusId=${callStatusId}&clientId=${clientId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get("/seeder/customerFeedback", async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.seeders.getAllSeeders}/customerFeedback`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get(
  "/proposedDelayReason/getList",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { limit, offset, apiType, search, status } = req.query;
      //Main URL;
      let url = `${masterService}/${endpoint.proposedDelayReason.getList}?`;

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

router.get(
  "/proposedDelayReason/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { proposedDelayReasonId } = req.query;
      const response = await axios.get(
        `${masterService}/${endpoint.proposedDelayReason.getFormData}?proposedDelayReasonId=${proposedDelayReasonId}`
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/proposedDelayReason/save",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const userId = req.authUserId;
      if (data.proposedDelayReasonId) {
        data.updatedById = userId;
      } else {
        data.createdById = userId;
      }
      data.authUserId = userId;
      const response = await axios.post(
        `${masterService}/${endpoint.proposedDelayReason.save}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/proposedDelayReason/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response: any = await axios.put(
        `${masterService}/${endpoint.proposedDelayReason.delete}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/proposedDelayReason/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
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
        `${masterService}/${endpoint.proposedDelayReason.updateStatus}`,
        data
      );
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/proposedDelayReason/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.proposedDelayReason.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/proposedDelayReason/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `proposedDelayReason_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (
            response.data.message == "No proposed delay reason created or updated"
          ) {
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

router.post(
  "/proposedDelayReason/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.proposedDelayReason.export}?`;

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
        const dir = "./document/master/proposedDelayReason/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const proposedDelayReasonFilePath = path.join(
            dir,
            `proposedDelayReason_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(proposedDelayReasonFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: proposedDelayReasonFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `proposedDelayReason_data_${dateFormatted}.${response.data.format}`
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

// Service Description
router.get("/serviceDescription", authMiddleware, async (req: any, res: any) => {
  try {
    const { limit, offset, apiType, search, status } = req.query;

    //Main URL;
    let url = `${masterService}/${endpoint.serviceDescription.getList}?`;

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

router.post("/serviceDescription", authMiddleware, async (req: any, res: any) => {
  try {
    let url = `${masterService}/${endpoint.serviceDescription.save}`;
    req.body.authUserId = req.authUserId;
    //Redirect the master service API;
    const response: any = await axios.post(url, req.body);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.put(
  "/serviceDescription/delete",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.serviceDescription.delete}`;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.put(
  "/serviceDescription/updateStatus",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      let url = `${masterService}/${endpoint.serviceDescription.updateStatus}`;
      req.body.updatedById = req.authUserId;
      req.body.deletedById = req.authUserId;
      const response: any = await axios.put(url, req.body);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.get(
  "/serviceDescription/getFormData",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { serviceDescriptionId } = req.query;
      let url = `${masterService}/${endpoint.serviceDescription.getFormData}?serviceDescriptionId=${serviceDescriptionId}`;
      const response: any = await axios.get(url);
      res.status(200).json(response.data);
    } catch (error: any) {
      res.status(error.response.status).json(error.response.data);
    }
  }
);

router.post(
  "/serviceDescription/import",
  authMiddleware,
  uploadRateLimiter,
  masterImportMiddleware,
  async (req: any, res: any) => {
    try {
      const jsonDataArray: any = req.convertedData;
      const authUserId = req.authUserId;

      const response: any = await axios.post(
        `${masterService}/${endpoint.serviceDescription.import}`,
        {
          jsonDataArray,
          authUserId,
        }
      );
      if (response!.data.success) {
        if (response!.data!.errorReportBuffer) {
          //Error Report path
          const dir = "./document/master/serviceDescription/errorReport";
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }

          //Error Report file generator;
          const buffer = Buffer.from(response.data.errorReportBuffer.data);
          const dateFormatted = new Date().toISOString().replace(/:/g, "-");
          const filePath = path.join(
            dir,
            `serviceDescription_error_data_${dateFormatted}.xlsx`
          );
          await fs.promises.writeFile(filePath, new Uint8Array(buffer));

          if (response.data.message == "No service description created or updated") {
            return res.status(200).json({
              success: false,
              error: response.data.message,
              errorFilePath: filePath,
            });
          } else {
            return res.status(200).json({
              success: response.data.success,
              message: response.data.message,
              errorFilePath: filePath,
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

router.post(
  "/serviceDescription/export",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const { format, startDate, endDate } = req.body;
      let url = `${masterService}/${endpoint.serviceDescription.export}?`;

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
        const dir = "./document/master/serviceDescription/export";
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        if (format === "csv") {
          const buffer = Buffer.from(response.data.data.data);
          const serviceDescriptionFilePath = path.join(
            dir,
            `serviceDescription_data_${dateFormatted}.csv`
          );
          await fs.promises.writeFile(serviceDescriptionFilePath, new Uint8Array(buffer));

          res.status(200).json({
            success: response.data.success,
            message: response.data.message,
            path: serviceDescriptionFilePath,
          });
        } else {
          const buffer = Buffer.from(response.data.data.data);
          const filePath = path.join(
            dir,
            `serviceDescription_data_${dateFormatted}.${response.data.format}`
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

//Export router;
export default router;
