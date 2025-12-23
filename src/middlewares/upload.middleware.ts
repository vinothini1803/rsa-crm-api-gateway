import multer from "multer";
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
// import { createCanvas, loadImage } from "canvas";
import axios from "axios";
import moment from "moment";
import MetadataStripper from "../lib/metadataStripper";
import SecureFileServe from "../lib/secureFileServe";
import sanitizeHtml from "sanitize-html";
require("dotenv").config();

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

// Function to wrap text within a specified width
function wrapText(
  context: any,
  text: any,
  x: any,
  y: any,
  maxWidth: any,
  lineHeight: any
) {
  const words = text.split(" ");
  let line = "";

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + " ";
    const metrics = context.measureText(testLine);
    const testWidth = metrics.width;

    if (testWidth > maxWidth && n > 0) {
      context.fillText(line, x, y);
      line = words[n] + " ";
      y += lineHeight;
    } else {
      line = testLine;
    }
  }

  context.fillText(line, x, y);
}

// Register a font for the watermark (if needed)
const fontName = "Arial";

// ============================================
// Multer Configuration with Security
// ============================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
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

const uploadMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Initialize metadata stripper
  const metadataStripper = new MetadataStripper();

  // Use multer upload instance
  upload.array("files", 10)(req, res, async (err: any) => {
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

      // Retrieve uploaded files
      const files: any = req.files;

      // if (!files || files.length === 0) {
      //   await metadataStripper.close();
      //   return res.status(200).json({
      //     success: false,
      //     error: "File data not found",
      //   });
      // }

      let isFileOptional = false;
      if (req.body.isFileOptional) {
        isFileOptional = true;
      }

      let disableFileMaxSizeCheck = false;
      if (req.body.disableFileMaxSizeCheck) {
        disableFileMaxSizeCheck = true;
      }

      if (!isFileOptional) {
        if (!files || files.length === 0) {
          await metadataStripper.close();
          return res.status(200).json({
            success: false,
            error: "File data not found",
          });
        }
      }

      // ============================================
      // SECURITY: Enhanced File Validation
      // ============================================

      const uploadAttachmentPromises = files.map(async (file: any) => {
        try {
          // Validate file types and sizes
          // const allowedTypes = [
          //   "image/jpg",
          //   "image/jpeg",
          //   "image/png",
          //   "application/pdf",
          // ];
          const maxSize = 5 * 1024 * 1024; // 5MB

          // if (!allowedTypes.includes(file.mimetype)) {
          //   // Remove uploaded files
          //   fs.unlinkSync(file.path);
          //   throw new Error(`Invalid file type: ${file.originalname}`);
          // }

          if (file.size <= 0) {
            // Remove uploaded files
            fs.unlinkSync(file.path);
            throw new Error(`Upload valid file: ${file.originalname}`);
          }

          if (!disableFileMaxSizeCheck && file.size > maxSize) {
            // Remove uploaded files
            fs.unlinkSync(file.path);
            throw new Error(`File too large: ${file.originalname}`);
          }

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

          // ========================================
          // METADATA STRIPPING - SECURITY ENHANCEMENT
          // ========================================

          try {
            // Check if file type is supported for metadata stripping
            if (metadataStripper.isSupported(file.path)) {
              await metadataStripper.stripMetadata(file.path);
            } else {
              console.log(`⊘ Skipped: ${file.originalname} (Not supported for metadata stripping)`);
            }
          } catch (metadataError: any) {
            console.error(`Metadata stripping failed for ${file.originalname}:`, metadataError.message);
          }

          // Get current location name based on latitude and longitude
          const latitude = req.body.latitude;
          const longitude = req.body.longitude;
          const disableWaterMark = process.env.DISABLE_WATERMARK || "false";
          const attachmentTypeId = req.body.attachmentTypeId;

          // if (
          //   disableWaterMark == "false" &&
          //   latitude &&
          //   longitude &&
          //   (attachmentTypeId == "63" ||
          //     attachmentTypeId == "64" ||
          //     attachmentTypeId == "65" ||
          //     attachmentTypeId == "66" ||
          //     attachmentTypeId == "67" ||
          //     attachmentTypeId == "68" ||
          //     attachmentTypeId == "71" ||
          //     attachmentTypeId == "72" ||
          //     attachmentTypeId == "73" ||
          //     attachmentTypeId == "74" ||
          //     attachmentTypeId == "75" ||
          //     attachmentTypeId == "76")
          // ) {
          //   // Use Promise.all to speed up geocoding requests
          //   const [locationResponse, image] = await Promise.all([
          //     axios.get(
          //       `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${process.env.GOOGLE_MAP_API_KEY}`
          //     ),
          //     loadImage(file.path),
          //   ]);

          //   if (!locationResponse) {
          //     // Remove uploaded files
          //     fs.unlinkSync(file.path);
          //     throw new Error("Something Went Wrong In Get Google Location");
          //   }

          //   // Check if the response contains location data
          //   if (
          //     locationResponse &&
          //     locationResponse.data &&
          //     locationResponse.data.results &&
          //     locationResponse.data.results.length > 0
          //   ) {
          //     const locationData = locationResponse.data.results[0];
          //     const locationName = locationData.formatted_address;

          //     // Add location name to the watermark text
          //     const watermarkText = `${locationName} - ${moment(new Date())
          //       .utcOffset(330)
          //       .format("DD/MM/YYYY hh:mm A")}`;
          //     const watermarkedFileName = file.filename;
          //     const watermarkedImagePath = path.join(
          //       "uploads",
          //       watermarkedFileName
          //     );

          //     // Create a canvas
          //     const canvas = createCanvas(image.width, image.height);
          //     const ctx = canvas.getContext("2d");

          //     // Draw the image onto the canvas
          //     ctx.drawImage(image, 0, 0, image.width, image.height);

          //     // Calculate the position for the top-right corner
          //     const x = canvas.width - 20; // Adjust the X-coordinate as needed
          //     let y = canvas.height - 60; // Adjust the initial Y-coordinate as needed

          //     // Add the watermark text to the top-right corner
          //     ctx.font = "45px " + fontName;
          //     ctx.fillStyle = "lightgray";
          //     ctx.textAlign = "right"; // Set text alignment to right
          //     ctx.textBaseline = "bottom"; // Set text baseline to top

          //     const maxWidth = image.width; // Set the maximum width for wrapped text
          //     const lineHeight = 30; // Set the line height

          //     // Wrap and draw the watermark text
          //     wrapText(ctx, watermarkText, x, y, maxWidth, lineHeight);

          //     // Save the watermarked image
          //     const out = fs.createWriteStream(watermarkedImagePath);
          //     const streamData = canvas.createJPEGStream();
          //     streamData.pipe(out);
          //   }
          // }

          return null; // Success
        } catch (error: any) {
          return error; // Return error for this specific file
        }
      });

      const errors = await Promise.all(uploadAttachmentPromises);
      const errorMessages = errors.filter((error) => error instanceof Error);

      // Close metadata stripper
      await metadataStripper.close();

      if (errorMessages.length > 0) {
        const promiseErrorMessages = errorMessages.map((error: any) =>
          sanitizeHtml(error.message, { allowedTags: [], allowedAttributes: {} })
        );
        return res.status(200).json({
          success: false,
          error: promiseErrorMessages.join(", "),
        });
      }

      // Attach files to the request object
      req.files = files;

      // Proceed to the next middleware or route handler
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

export default uploadMiddleware;
