import multer from "multer";
import fs from "fs";
import path from "path";
import moment from "moment-timezone";
import jsonwebtoken from "jsonwebtoken";

const MAX_FILENAME_LENGTH = 100;

// ============================================
// SECURITY: File Type Validation Configuration
// ============================================

// MIME type to extension mapping for mobile uploads
const MIME_TO_EXT: { [key: string]: string } = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
};

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
  "text/plain",
  "text/csv",
];

// ============================================
// CRITICAL: HTML Injection Prevention
// ============================================

// MIME types that can contain executable HTML/JavaScript
const DANGEROUS_MIME_TYPES = [
  "text/html",
  "text/htm",
  "application/xhtml+xml",
  "application/xml",
  "text/xml",
  "image/svg+xml",           // SVG can contain <script> tags
  "application/x-httpd-php",
  "application/x-sh",
  "application/javascript",
  "text/javascript",
  "application/x-executable",
  "application/x-msdownload",
  "application/x-msdos-program",
];

const ALLOWED_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".txt",
  ".csv",
];

// Dangerous file extensions that should never be allowed
const DANGEROUS_EXTENSIONS = [
  ".exe",
  ".bat",
  ".cmd",
  ".com",
  ".pif",
  ".scr",
  ".vbs",
  ".js",
  ".jar",
  ".zip",
  ".rar",
  ".html",
  ".htm",
  ".svg",         // Can contain embedded scripts
  ".xml",         // Can be used for XXE attacks
  ".xhtml",
  ".sh",
  ".php",
  ".asp",
  ".aspx",
  ".jsp",
  ".py",
  ".rb",
  ".pl",
  ".cgi",
];

export namespace SecureFileServe {

  // ============================================
  // SECURITY: File Validation Utilities
  // ============================================

  /**
   * Sanitizes filename to prevent path traversal and XSS
   */

  // export async function sanitizeFilename(filename: string): Promise<string> {
  //   // Remove any path components
  //   let sanitized = path.basename(filename);

  //   // Remove all whitespace and non-breaking spaces
  //   sanitized = sanitized.replace(/[\s\u00A0]/g, "");

  //   // Remove potentially dangerous characters
  //   sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, "_");

  //   // Prevent double extensions
  //   const parts = sanitized.split(".");
  //   if (parts.length > 2) {
  //     const ext = parts.pop();
  //     const name = parts.join("_");
  //     sanitized = `${name}.${ext}`;
  //   }

  //   // Limit filename length
  //   const maxLength = 100;
  //   if (sanitized.length > maxLength) {
  //     const ext = path.extname(sanitized);
  //     const nameWithoutExt = sanitized.slice(0, maxLength - ext.length);
  //     sanitized = nameWithoutExt + ext;
  //   }

  //   return sanitized;
  // }

  export async function sanitizeFilename(
    filename: string,
    mimetype: string
  ): Promise<string> {
    // Get proper extension (handles blob cases)
    const ext = getFileExtension(filename, mimetype);

    // If filename is blob or has no extension, use generic name
    let baseName = filename;
    if (!path.extname(filename) || filename === 'blob' || filename.startsWith('blob')) {
      baseName = 'upload';
    } else {
      // Remove extension to process the name
      baseName = path.basename(filename, path.extname(filename));
    }

    // Remove all whitespace and non-breaking spaces
    let sanitized = baseName.replace(/[\s\u00A0]/g, '');

    // Remove potentially dangerous characters, allow only safe chars
    sanitized = sanitized.replace(/[^a-zA-Z0-9._-]/g, '_');

    // Remove leading/trailing underscores and dots
    sanitized = sanitized.replace(/^[._-]+|[._-]+$/g, '');

    // If sanitization removed everything, use default name
    if (!sanitized) {
      sanitized = 'upload';
    }

    // Prevent multiple consecutive underscores
    sanitized = sanitized.replace(/_{2,}/g, '_');

    // Limit filename length (excluding extension)
    const maxLength = MAX_FILENAME_LENGTH - ext.length;
    if (sanitized.length > maxLength) {
      sanitized = sanitized.slice(0, maxLength);
    }

    // Add back the extension
    return sanitized + ext;
  }

  /**
 * Validates file content against magic numbers (file signatures)
 */
  export async function validateFileSignature(filepath: string, mimetype: string): Promise<boolean> {
    try {
      const buffer = Buffer.alloc(16);
      const fd = fs.openSync(filepath, "r");
      fs.readSync(fd,  new Uint8Array(buffer), 0, 16, 0);
      fs.closeSync(fd);

      const hex = buffer.toString("hex").toUpperCase();

      // Check common file signatures
      const signatures: { [key: string]: string[] } = {
        "image/jpeg": ["FFD8FF"],
        "image/png": ["89504E47"],
        "image/gif": ["474946383761", "474946383961"],
        "application/pdf": ["255044462D"],
        "application/zip": ["504B0304", "504B0506"], // Also covers .docx, .xlsx
      };

      for (const [type, sigs] of Object.entries(signatures)) {
        if (mimetype.includes(type.split("/")[1])) {
          return sigs.some((sig) => hex.startsWith(sig));
        }
      }

      // Allow if no specific signature check
      return true;
    } catch (error) {
      console.error("File signature validation failed:", error);
      return false;
    }
  }

  /**
   * Scans file content for HTML injection and XSS patterns
   */
  export async function scanFileForXSS(filepath: string, mimetype: string): Promise<boolean> {
    try {
      // Only scan text-based files
      if (!mimetype.startsWith("text/") && mimetype !== "application/pdf") {
        return true; // Skip scanning for binary files
      }

      const content = fs.readFileSync(filepath, "utf8");

      // ============================================
      // CRITICAL: HTML Injection Pattern Detection
      // ============================================

      const maliciousPatterns = [
        // Script tags
        /<script[\s\S]*?>[\s\S]*?<\/script>/gi,
        /<script[\s\S]*?>/gi,

        // JavaScript protocols
        /javascript:/gi,
        /vbscript:/gi,
        /data:text\/html/gi,

        // Event handlers (comprehensive list)
        /on\w+\s*=\s*["'][^"']*["']/gi,
        /on\w+\s*=\s*[^\s>]+/gi,

        // iframes and embeds
        /<iframe[\s\S]*?>/gi,
        /<embed[\s\S]*?>/gi,
        /<object[\s\S]*?>/gi,

        // Forms (can be used for phishing)
        /<form[\s\S]*?>/gi,

        // Dangerous functions
        /eval\s*\(/gi,
        /expression\s*\(/gi,
        /setTimeout\s*\(/gi,
        /setInterval\s*\(/gi,

        // Meta refresh (can redirect)
        /<meta[\s\S]*?http-equiv[\s\S]*?refresh/gi,

        // Base tag hijacking
        /<base[\s\S]*?>/gi,

        // Link with javascript
        /<link[\s\S]*?href[\s\S]*?javascript:/gi,

        // Style with expression (IE specific but still dangerous)
        /style[\s\S]*?expression\s*\(/gi,

        // HTML entities that could be scripts
        /&#x?[0-9a-f]+;?/gi,

        // SVG specific patterns
        /<svg[\s\S]*?>/gi,

        // Import statements
        /@import/gi,
      ];

      // Check for any malicious patterns
      const hasMaliciousContent = maliciousPatterns.some((pattern) =>
        pattern.test(content)
      );

      if (hasMaliciousContent) {
        console.error(`🚨 Malicious content detected in file: ${filepath}`);
        return false;
      }

      // ============================================
      // Additional: Check for HTML document structure
      // ============================================

      // If file contains HTML document structure, it's likely an HTML file
      const htmlStructurePatterns = [
        /<!DOCTYPE\s+html/gi,
        /<html[\s>]/gi,
        /<head[\s>]/gi,
        /<body[\s>]/gi,
      ];

      const hasHTMLStructure = htmlStructurePatterns.some((pattern) =>
        pattern.test(content)
      );

      if (hasHTMLStructure) {
        console.error(`🚨 HTML document structure detected in file: ${filepath}`);
        return false;
      }

      return true;
    } catch (error) {
      console.error("XSS scan failed:", error);
      return false;
    }
  }

  /**
   * NEW: Additional validation specifically for HTML injection
   */
  export async function validateAgainstHTMLInjection(
    filepath: string,
    mimetype: string,
    originalname: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // 1. Check MIME type against dangerous list
      if (isDangerousMimeType(mimetype)) {
        return {
          success: false,
          error: `Dangerous MIME type: ${mimetype}`,
        };
      }

      // 2. Check file extension
      const ext = path.extname(originalname).toLowerCase();
      if (DANGEROUS_EXTENSIONS.includes(ext)) {
        return {
          success: false,
          error: `Dangerous file extension: ${ext}`,
        };
      }

      // 3. For text files, perform deep content inspection
      if (mimetype.startsWith("text/")) {
        const content = fs.readFileSync(filepath, "utf8");

        // Check first 1000 characters for HTML tags
        const preview = content.substring(0, 1000);
        const hasHTMLTags = /<[a-z][\s\S]*>/gi.test(preview);

        if (hasHTMLTags && !mimetype.includes("csv") && !mimetype.includes("plain")) {
          return {
            success: false,
            error: "HTML tags detected in text file",
          };
        }
      }

      // 4. Check for polyglot files (files valid in multiple formats)
      const fileSignature = await getFileSignature(filepath);
      if (isPolyglotFile(fileSignature, mimetype)) {
        return {
          success: false,
          error: "Potential polyglot file detected",
        };
      }

      return { success: true };
    } catch (error: any) {
      console.error("HTML injection validation failed:", error);
      return {
        success: false,
        error: "Validation error: " + error.message,
      };
    }
  }

  // Multer file filter for initial validation
  export function fileFilter(req: any, file: any, cb: any) {
    // 1. CRITICAL: Block dangerous MIME types first
    if (isDangerousMimeType(file.mimetype)) {
      return cb(new Error(`Dangerous file type blocked: ${file.mimetype}`), false);
    }

    // 2. Validate MIME type against whitelist
    if (!isValidMimeType(file.mimetype)) {
      return cb(new Error(`Invalid file type: ${file.mimetype}`), false);
    }

    // 3. Validate extension (with MIME type fallback)
    if (!isValidFileExtension(file.originalname, file.mimetype)) {
      const ext = getFileExtension(file.originalname, file.mimetype);
      return cb(new Error(`File extension not allowed: ${ext || 'unknown'}`), false);
    }

    cb(null, true);
  }
}

// ============================================
// SECURITY: Helper Functions
// ============================================

/**
 * Gets file extension from filename or derives from MIME type
 */
function getFileExtension(filename: string, mimetype: string): string {
  // First try to get extension from filename
  let ext = path.extname(filename).toLowerCase();

  // If no extension or filename is 'blob', derive from MIME type
  if (!ext || filename === 'blob' || filename.startsWith('blob') || filename === 'image') {
    ext = MIME_TO_EXT[mimetype] || '';
  }

  return ext;
}

/**
 * Validates file extension against allowed and dangerous lists
 */
function isValidFileExtension(filename: string, mimetype: string): boolean {
  const ext = getFileExtension(filename, mimetype);

  // If we still don't have an extension, reject
  if (!ext) {
    return false;
  }

  // Block dangerous extensions
  if (DANGEROUS_EXTENSIONS.includes(ext)) {
    return false;
  }

  // Allow only whitelisted extensions
  return ALLOWED_EXTENSIONS.includes(ext);
}

/**
 * Checks if MIME type is in the dangerous list
 */
function isDangerousMimeType(mimetype: string): boolean {
  return DANGEROUS_MIME_TYPES.some(dangerous =>
    mimetype.toLowerCase().includes(dangerous.toLowerCase())
  );
}

/**
 * Validates MIME type against whitelist
 */
function isValidMimeType(mimetype: string): boolean {
  return ALLOWED_MIME_TYPES.includes(mimetype.toLowerCase());
}

/**
 * Gets file signature (magic numbers)
 */
async function getFileSignature(filepath: string): Promise<string> {
  try {
    const buffer = Buffer.alloc(16);
    const fd = fs.openSync(filepath, "r");
    fs.readSync(fd,  new Uint8Array(buffer), 0, 16, 0);
    fs.closeSync(fd);
    return buffer.toString("hex").toUpperCase();
  } catch (error) {
    return "";
  }
}

/**
 * Detects polyglot files (files valid in multiple formats)
 */
function isPolyglotFile(signature: string, mimetype: string): boolean {
  // Example: A file that starts with GIF header but claims to be HTML
  if (signature.startsWith("474946") && mimetype.includes("html")) {
    return true;
  }

  // Add more polyglot detection patterns as needed
  return false;
}

export default SecureFileServe;