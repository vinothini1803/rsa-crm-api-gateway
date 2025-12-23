import jsonwebtoken, { JwtPayload } from "jsonwebtoken";
import path from "path";
import fs from "fs";
const config = require("../config/config.json");
import axios from "axios";
import moment from "moment-timezone";

// Require Auth File
const pathToKey = path.join(__dirname, "..", "..", "certs", "id_rsa_priv.pem");
const PRIV_KEY = fs.readFileSync(pathToKey, "utf8");

//API with endpoint (User Service);
const userServiceUrl = `${config.userService.host}:${config.userService.port}/${config.userService.version}/${config.userService.serviceAccess.user}`;
const userServiceEndpoint = config.userService.endpoint;

// Middleware function for handling authorization
const authorize = async (req: any, res: any, next: any) => {
  try {
    const bearerToken = req.headers.authorization;

    if (!bearerToken || bearerToken === "") {
      return res.status(401).json({
        success: false,
        error: "Bearer token is required",
      });
    }

    // Remove the "Bearer " prefix from the token
    const tokenWithoutBearer = bearerToken.replace("Bearer ", "");

    // Check if token is empty after removing prefix
    if (!tokenWithoutBearer || tokenWithoutBearer.trim() === "") {
      return res.status(401).json({
        success: false,
        error: "Bearer token is required",
      });
    }

    // Decode WITHOUT verifying signature
    const tokenDetails: any = jsonwebtoken.decode(tokenWithoutBearer, { complete: true });

    if (!tokenDetails || !tokenDetails.payload) {
      return res.status(401).json({
        success: false,
        error: "Invalid Bearer token format",
      });
    }

    // Verify and decode the token only for web since mobile app has no expiration
    if (req.headers.sourcefrom === "web") {
      const decoded: any = jsonwebtoken.verify(tokenWithoutBearer, PRIV_KEY, {
        algorithms: ["RS256"],
      });

      // Optional: auto-expire DB flag if token is expired
      const getUser = await axios.post(
        `${userServiceUrl}/${userServiceEndpoint.getUser}`,
        {
          id: decoded.sub,
          setParanoidFalse: false,
        }
      );

      if (!getUser.data.success) {
        return res.status(403).json({
          success: false,
          error: "Invalid user",
        });
      }
      const userData = getUser.data.user;
      if (userData.tokenExpiryAt && moment().tz("Asia/Kolkata").toDate() > moment.tz(userData.tokenExpiryAt, "Asia/Kolkata").toDate()) {
        await axios.post(
          `${userServiceUrl}/${userServiceEndpoint.logout}`,
          {
            userId: userData.id,
            userLogId: decoded.userLogId ? decoded.userLogId : null,
          });
        return res.status(403).json({
          success: false,
          error: "Invalid user",
        });
      }
    }

    // Attach decoded user details to the request object if needed
    req.authUserId = tokenDetails.payload.sub;
    req.authRoleId = tokenDetails.payload.role;

    const getAuthUserDetail = await axios.post(
      `${userServiceUrl}/${userServiceEndpoint.getUser}`,
      {
        id: req.authUserId,
        setParanoidFalse: false,
      }
    );
    if (!getAuthUserDetail.data.success) {
      return res.status(403).json({
        success: false,
        error: "Invalid user",
      });
    }

    if (req.headers.sourcefrom !== "agent-auto-service" && getAuthUserDetail.data.user.tokenVersion !== tokenDetails.payload.tokenVersion) {
      return res.status(403).json({
        success: false,
        error: "Invalid user",
      });
    }

    req.authUserRoleId = getAuthUserDetail.data.user.roleId;
    req.authUserData = getAuthUserDetail.data.user;
    req.bearerToken = tokenWithoutBearer;

    next();
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export default authorize;
