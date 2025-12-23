import multer from "multer";
import fs from "fs";
import path from "path";
import moment from "moment-timezone";
import jsonwebtoken from "jsonwebtoken";
import SecureFileServe from "../lib/secureFileServe";

// Require Auth File
const pathToKey = path.join(__dirname, "..", "..", "certs", "id_rsa_priv.pem");
const PRIV_KEY = fs.readFileSync(pathToKey, "utf8");

export namespace Utils {
  export async function removeFileFromPath(filePath: string) {
    const fileExists = await checkFileExistsAsync(filePath);
    let response = false;
    if (fileExists) {
      fs.unlinkSync(filePath);
      response = true;
    }
    return response;
  }

  export async function checkFileExistsAsync(filePath: string) {
    try {
      await fs.promises.access(filePath);
      return true;
    } catch (error) {
      return false;
    }
  }

  export function multerStorage(dir: string) {
    try {
      const makeId = makeUniqueId(5);
      const storage = multer.diskStorage({
        destination: (req, file, cb) => {
          cb(null, dir);
        },
        filename: async (req, file, cb) => {
          // const uniqueFileName =
          //   makeId + "-" + Date.now() + "-" + file.originalname;

          const sanitizedOriginalName = await SecureFileServe.sanitizeFilename(file.originalname, file.mimetype);
          const uniqueFileName =
            makeId + "-" + Date.now() + "-" + sanitizedOriginalName;
          cb(null, uniqueFileName);
        },
      });
      return storage;
    } catch (error) {
      throw error;
    }
  }

  // Function to log errors to a file
  export function logErrorToFile(
    endPointUrl: any,
    inData: any,
    res: any,
    created_by: any
  ) {
    const currentDate = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
    const logsDir = path.join(__dirname, "..", "..", "logs");
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { mode: 0o777 });
      // fs.mkdirSync(logsDir);
      // fs.chmodSync(logsDir, 0o777);
    }

    const logFileName = `error_${currentDate}.log`;
    const currentDate1 = moment()
      .tz("Asia/Kolkata")
      .format("DD-MM-YY hh:mm:ss a");
    if (!fs.existsSync(path.join(__dirname, "..", "..", "logs", logFileName))) {
      fs.writeFileSync(
        path.join(__dirname, "..", "..", "logs", logFileName),
        ""
      );
    }
    const errorLog = `${currentDate1}\n - ${endPointUrl}\n - Payload Data: ${JSON.stringify(
      inData
    )}\n - response: ${JSON.stringify(res)}\n - created_by: ${created_by}\n`;
    fs.appendFileSync(
      path.join(__dirname, "..", "..", "logs", logFileName),
      errorLog
    );
    return "";
  }

  // Function to log audits to a file
  export function logAuditToFile(
    endPointUrl: any,
    inData: any,
    res: any,
    created_by: any
  ) {
    const currentDate = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
    const logsDir = path.join(__dirname, "..", "..", "auditLogs");
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { mode: 0o777 });
    }

    const logFileName = `audit_${currentDate}.log`;
    const currentDate1 = moment()
      .tz("Asia/Kolkata")
      .format("DD-MM-YY hh:mm:ss a");
    if (
      !fs.existsSync(path.join(__dirname, "..", "..", "auditLogs", logFileName))
    ) {
      fs.writeFileSync(
        path.join(__dirname, "..", "..", "auditLogs", logFileName),
        ""
      );
    }
    const auditLog = `${currentDate1}\n - ${endPointUrl}\n - Payload Data: ${JSON.stringify(
      inData
    )}\n - response: ${JSON.stringify(res)}\n - created_by: ${created_by}\n`;
    fs.appendFileSync(
      path.join(__dirname, "..", "..", "auditLogs", logFileName),
      auditLog
    );
    return "";
  }

  export async function removeOldLogs(
    logDir: any,
    prefix: any,
    DAYS_TO_KEEP: any
  ) {
    fs.readdir(logDir, (err, files) => {
      if (err) {
        return {
          success: false,
          error: `Error reading directory ${logDir}: ${err}`,
        };
      }

      files.forEach((file) => {
        // Expects format: audit_YYYY-MM-DD.log or error_YYYY-MM-DD.log
        const regex = new RegExp(`^${prefix}_(\\d{4}-\\d{2}-\\d{2})\\.log$`);
        const match = file.match(regex);
        if (!match) {
          return {
            success: false,
            error: `Invalid log file name: ${file}`,
          };
        }

        const fileDateStr = match[1]; // 'YYYY-MM-DD'
        const fileDate = moment.tz(fileDateStr, "YYYY-MM-DD", "Asia/Kolkata");
        const today = moment().tz("Asia/Kolkata");

        if (today.diff(fileDate, "days") > DAYS_TO_KEEP) {
          const filePath = path.join(logDir, file);
          fs.unlink(filePath, (err) => {
            if (err) {
              console.error(`❌ Failed to delete ${filePath}:`, err);
            }
          });
        }
      });
    });

    return {
      success: true,
      message: "The log file removed successfully",
    };
  }

  export async function removeAllFiles(folderPath: any) {
    fs.readdir(folderPath, (err, files) => {
      if (err) {
        return {
          success: false,
          error: `Error reading directory ${folderPath}: ${err}`,
        };
      }

      files.forEach((file) => {
        const filePath = path.join(folderPath, file);
        fs.stat(filePath, (err, stat) => {
          if (err) {
            return {
              success: false,
              error: `Error stating file ${filePath}: ${err}`,
            };
          }

          if (stat.isFile()) {
            fs.unlink(filePath, (err) => {
              if (err) {
                console.error(`❌ Failed to delete ${filePath}:`, err);
              }
            });
          }
        });
      });
    });

    return {
      success: true,
      message: "The file removed successfully",
    };
  }

  export function issueJWT(user: any) {
    const _id = user.id;
    const _roleId = user.role.id;

    const expiresIn = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

    const payload = {
      sub: _id,
      role: _roleId,
      iat: Date.now(),
      user: user,
    };

    const signedToken = jsonwebtoken.sign(payload, PRIV_KEY, {
      expiresIn: expiresIn,
      algorithm: "RS256",
    });

    return {
      token: signedToken,
      expires: expiresIn,
    };
  }
}

function makeUniqueId(length: number) {
  try {
    let result = "";
    const characters =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const charactersLength = characters.length;

    for (let counter = 0; counter < length; counter++) {
      result += characters.charAt(Math.floor(Math.random() * charactersLength));
    }
    return result;
  } catch (error) {
    throw error;
  }
}

export default Utils;
