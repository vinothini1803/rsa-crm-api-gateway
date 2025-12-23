import { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import mime from "mime-types";

/**
 * Secure file serving middleware to prevent XSS via file access
 * This middleware should be used for all file serving routes
 */

const SAFE_MIME_TYPES: { [key: string]: string } = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

/**
 * Middleware to serve files securely with proper headers
 */
export function secureFileServe(baseDir: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Get the requested file path
      const requestedPath = req.path;

      // Prevent path traversal attacks
      const normalizedPath = path.normalize(requestedPath).replace(/^(\.\.[\/\\])+/, "");
      const filePath = path.join(baseDir, normalizedPath);

      // Ensure the file is within the allowed directory
      const resolvedPath = path.resolve(filePath);
      const resolvedBaseDir = path.resolve(baseDir);

      if (!resolvedPath.startsWith(resolvedBaseDir)) {
        return res.status(403).json({
          success: false,
          error: "Access denied",
        });
      }

      // Check if file exists
      if (!fs.existsSync(resolvedPath)) {
        return res.status(404).json({
          success: false,
          error: "File not found",
        });
      }

      // Get file extension
      const ext = path.extname(resolvedPath).toLowerCase();

      // Block dangerous file types
      const dangerousExtensions = [".html", ".htm", ".svg", ".xml", ".js", ".exe"];
      if (dangerousExtensions.includes(ext)) {
        return res.status(403).json({
          success: false,
          error: "File type not allowed",
        });
      }

      // Get MIME type
      const mimeType = SAFE_MIME_TYPES[ext] || "application/octet-stream";

      // Set security headers
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Type", mimeType);
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("X-XSS-Protection", "1; mode=block");

      // For HTML-like content, force download
      if ([".html", ".htm", ".svg", ".xml"].includes(ext)) {
        res.setHeader("Content-Disposition", `attachment; filename="${path.basename(resolvedPath)}"`);
      }

      // Prevent caching of sensitive files
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.setHeader("Pragma", "no-cache");

      // Stream the file
      const fileStream = fs.createReadStream(resolvedPath);
      fileStream.pipe(res);

      fileStream.on("error", (error) => {
        console.error("File streaming error:", error);
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            error: "Error serving file",
          });
        }
      });
    } catch (error) {
      console.error("Secure file serve error:", error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: "Internal server error",
        });
      }
    }
  };
}

/**
 * Sanitize HTML content to prevent XSS
 * Use this when displaying user-uploaded content
 */
export function sanitizeHTMLResponse(content: string): string {
  return content
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Validate and sanitize file metadata before returning to client
 */
export function sanitizeFileMetadata(metadata: any) {
  return {
    filename: sanitizeHTMLResponse(metadata.filename || ""),
    size: parseInt(metadata.size) || 0,
    mimetype: sanitizeHTMLResponse(metadata.mimetype || ""),
    uploadDate: metadata.uploadDate || new Date().toISOString(),
  };
}