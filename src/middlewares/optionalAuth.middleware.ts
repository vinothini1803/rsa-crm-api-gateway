import jsonwebtoken, { JwtPayload } from "jsonwebtoken";
import path from "path";
import fs from "fs";
const config = require("../config/config.json");
import axios from "axios";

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

    if (bearerToken) {
      // Remove the "Bearer " prefix from the token
      const tokenWithoutBearer = bearerToken.replace("Bearer ", "");

      // Verify and decode the token
      const decoded: any = jsonwebtoken.verify(tokenWithoutBearer, PRIV_KEY, {
        algorithms: ["RS256"],
      });

      // Attach decoded user details to the request object if needed
      req.authUserId = decoded.sub;
      req.authRoleId = decoded.role;

      const getAuthUserDetail = await axios.post(
        `${userServiceUrl}/${userServiceEndpoint.getUser}`,
        {
          id: req.authUserId,
          setParanoidFalse: true,
        }
      );
      if (!getAuthUserDetail.data.success) {
        return res.status(200).json(getAuthUserDetail.data);
      }
      req.authUserRoleId = getAuthUserDetail.data.user.roleId;
      req.authUserData = getAuthUserDetail.data.user;
      req.bearerToken = tokenWithoutBearer;
    }

    next();
  } catch (error: any) {
    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export default authorize;
