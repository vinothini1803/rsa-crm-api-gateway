import multer from "multer";
import fs from "fs";
import path from "path";
import MetadataStripper from "../lib/metadataStripper";
import SecureFileServe from "../lib/secureFileServe";
import sanitizeHtml from "sanitize-html";

// Configure multer storage and file name
function makeid(length: any) {
  let result = "";
  const characters =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const charactersLength = characters.length;
  let counter = 0;
  while (counter < length) {
    result += characters.charAt(Math.floor(Math.random() * charactersLength));
    counter += 1;
  }
  return result;
}

let dir = "./uploads";
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, 0o700);
}

// ============================================
// Multer Configuration with Security
// ============================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/"); // Define the upload directory
  },
  filename: async (req, file, cb) => {
    // const uniqueFileName =
    //   makeid(5) + "-" + Date.now() + "-" + file.originalname;

    const sanitizedOriginalName = await SecureFileServe.sanitizeFilename(file.originalname, file.mimetype);
    const uniqueFileName =
      makeid(5) + "-" + Date.now() + "-" + sanitizedOriginalName;
    cb(null, uniqueFileName);
  },
});

const upload = multer({
  storage: storage,
  fileFilter: SecureFileServe.fileFilter,
  limits: {
    files: 10,
  },
});

// ============================================
// Main Upload Middleware
// ============================================

export const uploadRsaActivityInventoryAttachment = async (
  req: any,
  res: any,
  next: any
) => {
  // Initialize metadata stripper
  const metadataStripper = new MetadataStripper();

  // Use multer upload instance
  upload.fields([
    { name: "vehicleWithDealerBackground" },
    { name: "signatureOfCustomer" },
    { name: "imageOfInnerCabin" },
    { name: "imageOfCarInTowingVehicle" },
    { name: "signatureOfAsp" },
    { name: "photoOfFailedParts" },
    { name: "imageOfCluster" },
    { name: "photoOfVehicles" },
    { name: "signatureOfDealership" },
    { name: "customerVehicleODOReading" },
    { name: "inventoryPhoto" },
    { name: "signatureOfVehicleHandedOver" },
  ])(req, res, async (err: any) => {
    try {
      if (err) {
        await metadataStripper.close();
        // Sanitize error message to prevent information disclosure
        const sanitizedError = err.message.replace(/[<>]/g, "");
        return res.status(200).json({
          success: false,
          error: sanitizedError,
        });
      }

      if (req.files) {
        req.body.attachments = [];

        // ========================================
        // METADATA STRIPPING - SECURITY ENHANCEMENT
        // ========================================

        // Collect all files from all fields
        const allFiles: any[] = [];
        for (let fieldName in req.files) {
          for (let file of req.files[fieldName]) {
            allFiles.push({ fieldName, file });
          }
        }

        // Strip metadata from all files
        const stripPromises = allFiles.map(async ({ fieldName, file }) => {
          try {
            // SECURITY: Validate file signature (magic numbers)
            if (!await SecureFileServe.validateFileSignature(file.path, file.mimetype)) {
              // Remove uploaded files
              fs.unlinkSync(file.path);
              throw new Error(`File signature mismatch: ${file.originalname}`);
            }

            // SECURITY: Scan for XSS in file content
            const isXSSFree = await SecureFileServe.scanFileForXSS(file.path, file.mimetype);
            if (!isXSSFree) {
              // Remove uploaded files
              fs.unlinkSync(file.path);
              throw new Error(`Malicious content detected: ${file.originalname}`);
            }

            // SECURITY: Additional HTML injection validation
            const htmlValidation = await SecureFileServe.validateAgainstHTMLInjection(
              file.path,
              file.mimetype,
              file.originalname
            );
            if (!htmlValidation.success) {
              // Remove uploaded files
              fs.unlinkSync(file.path);
              throw new Error(`Security violation: ${htmlValidation.error}`);
            }

            const filePath = path.join("uploads", file.filename);
            const fileExt = path.extname(file.filename).toLowerCase();

            // Check if file type is supported for metadata stripping
            if (metadataStripper.isSupported(filePath)) {
              await metadataStripper.stripMetadata(filePath);
            } else {
              console.log(`  ⊘ Skipped: ${file.originalname} (${fileExt} not supported for metadata stripping)`);
            }
            return null;
          } catch (metadataError: any) {
            console.error(`Metadata stripping failed for ${file.originalname}:`, metadataError.message);
            return metadataError;
          }
        });

        // Wait for all metadata stripping operations to complete
        const errors = await Promise.all(stripPromises);
        const errorMessages = errors.filter((error) => error instanceof Error);
        if (errorMessages.length > 0) {
          await metadataStripper.close();
          const promiseErrorMessages = errorMessages.map((error: any) =>
            sanitizeHtml(error.message, { allowedTags: [], allowedAttributes: {} })
          );
          return res.status(200).json({
            success: false,
            error: promiseErrorMessages.join(", "),
          });
        }

        // ========================================
        // PROCESS ATTACHMENTS
        // ========================================

        for (let f in req.files) {
          let attachmentTypeId: any;
          if (f === "vehicleWithDealerBackground") {
            attachmentTypeId = req.body.typeId === "161" ? "95" : "89";
          }
          if (f === "signatureOfCustomer") {
            attachmentTypeId = req.body.typeId === "161" ? "94" : "88";
          }
          if (f === "imageOfInnerCabin") {
            attachmentTypeId = req.body.typeId === "161" ? "96" : "90";
          }
          if (f === "imageOfCarInTowingVehicle") {
            attachmentTypeId = req.body.typeId === "161" ? "98" : "92";
          }
          if (f === "signatureOfAsp") {
            attachmentTypeId = req.body.typeId === "161" ? "93" : "87";
          }
          if (f === "photoOfFailedParts") {
            attachmentTypeId = "85";
          }
          if (f === "imageOfCluster") {
            attachmentTypeId = req.body.typeId === "161" ? "97" : "91";
          }
          if (f === "photoOfVehicles") {
            attachmentTypeId = "86";
          }
          if (f === "signatureOfDealership") {
            attachmentTypeId = "99";
          }
          if (f === "customerVehicleODOReading") {
            attachmentTypeId = "600";
          }
          if (f === "inventoryPhoto") {
            attachmentTypeId = "601";
          }

          if (f === "signatureOfVehicleHandedOver") {
            attachmentTypeId = "606";
          }

          for (let file of req.files[f]) {
            req.body.attachments.push({
              attachmentTypeId: attachmentTypeId,
              attachmentOfId: 102,
              entityId: req.body.activityId,
              fileName: file.filename,
              originalName: file.originalname,
            });
          }
        }
      }

      // Clean up metadata stripper resources
      await metadataStripper.close();

      // Proceed to next middleware
      next();
    } catch (error: any) {
      await metadataStripper.close();
      const sanitizedError = sanitizeHtml(error.message, {
        allowedTags: [],
        allowedAttributes: {},
      });
      return res.status(200).json({
        success: false,
        error: sanitizedError,
      });
    }
  });
};
