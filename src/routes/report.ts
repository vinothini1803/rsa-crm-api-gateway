import { Router, Request, Response } from "express";
import axios from "axios";
import config from "../config/config.json";
import authMiddleware from "../middlewares/auth.middleware";
import fs from "fs";
import path from "path";
const router = Router();
import Utils from "../lib/utils";

//API with endpoint
const reportServiceUrl = `${config.reportService.host}:${config.reportService.port}/${config.reportService.version}/${config.reportService.serviceAccess.report}`;
const reportServiceBaseUrl = `${config.reportService.host}:${config.reportService.port}/${config.reportService.version}`;
const endpoint = config.reportService.endpoint;

router.post("/getReportList", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;

    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.getReportList}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/getReportColumns", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;

    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.getReportColumns}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/reportExport", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    data.authUserRoleId = req.authUserRoleId;
    data.authUserId = req.authUserId;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.reportExport}`,
      data
    );
    if (response.data.success) {
      const dir = "./document/report";
      const dateFormatted = new Date().toISOString().replace(/:/g, "-");

      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const buffer = Buffer.from(response.data.data.buffer);
      const filePath = path.join(
        dir,
        `${response.data.data.excelName}-${dateFormatted}.xlsx`
      );

      await fs.promises.writeFile(filePath, new Uint8Array(buffer));
      res.status(200).json({
        success: response.data.success,
        message: response.data.message,
        path: filePath,
      });
    } else {
      res.status(200).json(response.data);
    }
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/reports", async (req: any, res: any) => {
  try {
    let url = `${reportServiceUrl}/${endpoint.seeders.getAllSeeders}/reports`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/reportColumns", async (req: any, res: any) => {
  try {
    let url = `${reportServiceUrl}/${endpoint.seeders.getAllSeeders}/reportColumns`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.get("/seeder/reportQueryBuilder", async (req: any, res: any) => {
  try {
    let url = `${reportServiceUrl}/${endpoint.seeders.getAllSeeders}/reportQueryBuilder`;
    const response: any = await axios.get(url);
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/mobileAppUsageReport/sync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncMobileAppUsageReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

// NOT USED
router.post(
  "/vdm/mobileAppUsageReport/download",
  authMiddleware,
  async (req: any, res: any) => {
    try {
      const data = req.body;
      const response = await axios.post(
        `${reportServiceUrl}/${endpoint.downloadVdmMobileAppUsageReport}`,
        data
      );

      if (response.data.success) {
        const dir = "./document/report";

        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const buffer = Buffer.from(response.data.data.data);
        const dateFormatted = new Date().toISOString().replace(/:/g, "-");
        const filePath = path.join(
          dir,
          `mobile-app-usage-report-${dateFormatted}.${response.data.format}`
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

router.post("/removeOldReports", async (req: Request, res: Response) => {
  try {
    const data: any = req.body;
    const response = await Utils.removeAllFiles("./document/report");
    return res.status(200).json(response);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/aspRejectionReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncAspRejectionReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/autoAllocatedAspReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncAutoAllocatedAspReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/loginLogoutReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncLoginLogoutReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/aspPortalSyncCallsReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncAspPortalSyncCallsReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/interactionReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncInteractionReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/attendanceReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncAttendanceReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/reminderReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncReminderReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/mechanicStatusReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncMechanicStatusReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/aspActivityReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncAspActivityReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/customerFeedbackReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncCustomerFeedbackReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/agentProductivityReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncAgentProductivityReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/serviceSummaryReport/getOverall", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.getServiceSummaryReport}`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: "Internal server error" });
  }
});

router.get("/serviceSummaryReport/filterDetails", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${reportServiceUrl}/serviceSummaryReport/filterDetails`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: "Internal server error" });
  }
});

router.post("/serviceSummaryReport/export", authMiddleware, async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/serviceSummaryReport/export`,
      data,
      { responseType: 'arraybuffer' }
    );

    // Forward headers from report service
    res.setHeader('Content-Type', response.headers['content-type'] || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', response.headers['content-disposition'] || `attachment; filename=Service_Summary_Report_${new Date().toISOString().split('T')[0]}.xlsx`);

    res.send(Buffer.from(response.data));
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: "Internal server error" });
  }
});

router.post("/ownPatrolContributionReport/getData", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/ownPatrolContributionReport/getData`,
      data
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
  }
});

router.get("/ownPatrolContributionReport/filterDetails", authMiddleware, async (req: any, res: any) => {
  try {
    const response = await axios.get(
      `${reportServiceUrl}/ownPatrolContributionReport/filterDetails`
    );
    res.json(response.data);
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: "Internal server error" });
  }
});

router.post("/ownPatrolContributionReport/export", authMiddleware, async (req: any, res: any) => {
  try {
    const data: any = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/ownPatrolContributionReport/export`,
      data
    );
    if (response.data.success) {
      const buffer = Buffer.from(response.data.data.buffer, 'base64');
      const fileName = `${response.data.data.excelName}.xlsx`;

      // Set headers for file download
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Length', buffer.length);

      // Send the buffer directly as response
      res.status(200).send(buffer);
    } else {
      res.status(200).json(response.data);
    }
  } catch (error: any) {
    res.status(error.response?.status || 500).json(error.response?.data || { success: false, error: error.message });
  }
});

router.post("/clientReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncClientReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/clientReportWithMobileNumberSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncClientReportWithMobileNumber}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/caseReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncCaseReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/exceptionReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncExceptionReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/financialReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncFinancialReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

router.post("/activityReportSync", async (req: any, res: any) => {
  try {
    const data = req.body;
    const response = await axios.post(
      `${reportServiceUrl}/${endpoint.syncActivityReport}`,
      data
    );
    res.status(200).json(response.data);
  } catch (error: any) {
    res.status(error.response.status).json(error.response.data);
  }
});

//Export router;
export default router;
