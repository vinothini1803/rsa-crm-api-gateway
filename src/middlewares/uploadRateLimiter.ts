import rateLimit from "express-rate-limit";
import { Request, Response } from "express";

/**
 * Rate limiter for upload routes
 * Limits how many upload requests a single IP/user can make within a defined window.
 */
export const uploadRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute window
  max: 10, // Allow max 10 upload requests per minute per IP
  message: {
    success: false,
    error: "Too many upload requests. Please try again after a minute.",
  },
  standardHeaders: true, // Include `RateLimit-*` headers
  legacyHeaders: false,  // Disable old `X-RateLimit-*` headers
  handler: (req: Request, res: Response) => {
    return res.status(200).json({
      success: false,
      error: "Rate limit exceeded. Please wait before uploading more files.",
    });
  },
});
