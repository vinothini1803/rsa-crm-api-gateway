import helmet from "helmet";
import { IncomingMessage, ServerResponse } from "http";

/**
 * Enhanced security middleware for setting HTTP security headers
 * Protects against XSS, clickjacking, MIME sniffing, and other attacks
 * 
 * Covers:
 * 1. X-XSS-Protection
 * 2. Strict-Transport-Security (HSTS)
 * 3. X-Content-Type-Options
 * 4. Content-Security-Policy (CSP)
 * 5. X-Frame-Options
 * 6. Referrer-Policy
 * 7. X-Download-Options (for IE)
 * 8. X-Permitted-Cross-Domain-Policies
 */
export default function securityMiddleware() {
  const helmetMiddleware = helmet({
    // 2. HSTS - force HTTPS
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true,
    },

    // 3. X-Content-Type-Options - prevent MIME sniffing
    noSniff: true,

    // 4. Content-Security-Policy (CRITICAL for XSS prevention)
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://maps.googleapis.com",
          "https://checkout.razorpay.com",
        ],
        styleSrc: ["'self'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "https:"],
        mediaSrc: ["'self'"],
        objectSrc: ["'none'"], // Block plugins
        scriptSrcAttr: ["'none'"], // Block inline event handlers
        styleSrcAttr: ["'none'"], // Block inline styles
        baseUri: ["'self'"], // Prevent base tag hijacking
        formAction: ["'self'"], // Restrict form submissions
        frameAncestors: ["'none'"], // prevents clickjacking, stronger than X-Frame-Options
        upgradeInsecureRequests: [],
        blockAllMixedContent: [], // Block mixed HTTP/HTTPS content
      },
    },

    // 5. X-Frame-Options (backup for frameAncestors)
    frameguard: {
      action: "sameorigin",
    },

    // 6. Referrer-Policy
    referrerPolicy: {
      policy: "no-referrer-when-downgrade",
    },

    // Additional security headers
    crossOriginEmbedderPolicy: false, // Set to true if needed
    crossOriginOpenerPolicy: { policy: "same-origin" },
    crossOriginResourcePolicy: { policy: "same-origin" },

    // X-DNS-Prefetch-Control
    dnsPrefetchControl: { allow: false },

    // X-Download-Options for IE
    ieNoOpen: true,

    // X-Permitted-Cross-Domain-Policies
    permittedCrossDomainPolicies: { permittedPolicies: "none" },
  });

  // Combine Helmet with custom X-XSS-Protection
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    helmetMiddleware(req, res, () => {
      // 1. Force X-XSS-Protection for legacy browser support
      res.setHeader("X-XSS-Protection", "1; mode=block");
      next();
    });
  };
}