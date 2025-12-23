import multer from "multer";
import { Request, Response, NextFunction } from "express";
import fs from "fs";
import Utils from "../lib/utils";
import MetadataStripper from "../lib/metadataStripper";
import SecureFileServe from "../lib/secureFileServe";
import sanitizeHtml from "sanitize-html";
require("dotenv").config();

const dir = "./tdsAttachments";
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { mode: 0o700 });
}

// Create multer upload instance
const upload = multer({
  storage: Utils.multerStorage(dir),
  fileFilter: SecureFileServe.fileFilter,
  limits: {
    files: 10,
  },
});

// Custom file upload middleware
const tdsAttachmentUploadMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Initialize metadata stripper
  const metadataStripper = new MetadataStripper();

  // Use multer upload instance
  upload.single("file")(req, res, async (err: any) => {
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
      const file: any | undefined = req.file;

      // ============================================
      // SECURITY: Enhanced File Validation
      // ============================================

      if (file !== undefined) {
        const allowedTypes = ["application/pdf"];
        if (!allowedTypes.includes(file.mimetype)) {
          // Remove uploaded files
          fs.unlinkSync(file.path);
          await metadataStripper.close();
          return res.status(200).json({
            success: false,
            error: `Invalid file type: ${file.originalname}`,
          });
        }

        if (file.size <= 0) {
          // Remove uploaded files
          fs.unlinkSync(file.path);
          await metadataStripper.close();
          return res.status(200).json({
            success: false,
            error: `Upload valid file: ${file.originalname}`,
          });
        }

        // SECURITY: Validate file signature (magic numbers)
        if (!await SecureFileServe.validateFileSignature(file.path, file.mimetype)) {
          // Remove uploaded files
          fs.unlinkSync(file.path);
          await metadataStripper.close();
          return res.status(200).json({
            success: false,
            error: `File signature mismatch: ${file.originalname}`,
          });
        }

        // SECURITY: Scan for XSS in file content
        const isXSSFree = await SecureFileServe.scanFileForXSS(file.path, file.mimetype);
        if (!isXSSFree) {
          // Remove uploaded files
          fs.unlinkSync(file.path);
          await metadataStripper.close();
          return res.status(200).json({
            success: false,
            error: `Malicious content detected: ${file.originalname}`,
          });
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
          await metadataStripper.close();
          return res.status(200).json({
            success: false,
            error: `Security violation: ${htmlValidation.error}`,
          });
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

        req.file = file;
      }

      // Close metadata stripper
      await metadataStripper.close();

      // Continue with the next middleware or route handler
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

export default tdsAttachmentUploadMiddleware;
