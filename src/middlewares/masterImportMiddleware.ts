import multer from "multer";
import { Request, Response } from "express";
import fs from "fs";
import csv from "csv-parser";
import xlsx from "xlsx";
import { promisify } from "util";
import path from "path";

const dir = "./document/master";

const mkdirAsync = promisify(fs.mkdir);
const unlinkAsync = promisify(fs.unlink);

declare module "express" {
  interface Request {
    convertedData?: any;
  }
}

const isValidFileExtension = (fileName: string, validExtensions: string[]) => {
  const fileExtension = fileName.split(".").pop()?.toLowerCase();
  return fileExtension && validExtensions.includes(fileExtension);
};

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const masterType = req.body.masterType;
    const baseDir = path.join(dir, masterType || "default", "import");

    if (!fs.existsSync(baseDir)) {
      await mkdirAsync(baseDir, { recursive: true, mode: 0o700 });
    }

    cb(null, baseDir);
  },
  filename: (req, file, cb) => {
    const dateFormatted = new Date().toISOString().replace(/:/g, "-");
    const uniqueFileName = dateFormatted + file.originalname;
    cb(null, uniqueFileName);
  },
});

const upload = multer({ storage: storage });

const masterImportMiddleware = (req: Request, res: Response, next: any) => {
  upload.array("files", 10)(req, res, async (err: any) => {
    try {
      if (err) {
        return res.status(200).json({ success: false, error: err.message });
      }

      const files: any = req.files;

      if (!files || files.length === 0) {
        return res.status(200).json({
          success: false,
          error: "File data not found",
        });
      }

      const jsonDataArray: any[] = [];

      for (const file of files) {
        const maxSize = 5 * 1024 * 1024; // 5MB

        if (file.size < 0 || file.size > maxSize) {
          await unlinkAsync(file.path);
          throw new Error(`Invalid file: ${file.originalname}`);
        }

        // const allowedExtensions = ["csv", "xlsx", "xls"];
        const allowedExtensions = ["xlsx", "xls"];

        if (!isValidFileExtension(file.originalname, allowedExtensions)) {
          await unlinkAsync(file.path);
          return res.status(200).json({
            success: false,
            error: `Unsupported file type: ${file.originalname}. Only XLSX files are allowed.`,
          });
        }

        let label = "import_data";

        if (file.originalname.includes("asp")) {
          label = "asp";
        } else if (file.originalname.includes("dealer")) {
          label = "dealer";
        } else if (file.originalname.includes("mechanic")) {
          label = "mechanic";
        } else if (file.originalname.includes("user")) {
          label = "user";
        } else if (file.originalname.includes("vehicleMake")) {
          label = "vehicleMake";
        } else if (file.originalname.includes("vehicleModel")) {
          label = "vehicleModel";
        } else if (file.originalname.includes("vehicleType")) {
          label = "vehicleType";
        } else if (file.originalname.includes("service")) {
          label = "service";
        } else if (file.originalname.includes("subject")) {
          label = "subject";
        } else if (file.originalname.includes("state")) {
          label = "state";
        } else if (file.originalname.includes("subService")) {
          label = "subService";
        } else if (file.originalname.includes("caseStatus")) {
          label = "caseStatus";
        } else if (file.originalname.includes("aspRejReason")) {
          label = "aspRejReason";
        } else if (file.originalname.includes("serviceOrganisation")) {
          label = "serviceOrganisation";
        } else if (file.originalname.includes("client")) {
          label = "client";
        } else if (file.originalname.includes("manualLocationReason")) {
          label = "manualLocationReason";
        } else if (file.originalname.includes("aspMechanic")) {
          label = "aspMechanic";
        }

        if (file.originalname.endsWith("csv")) {
          const jsonArray = await parseCSV(file.path);
          file.convertedData = jsonArray;

          jsonDataArray.push({
            label: label,
            fileName: file.originalname,
            data: file.convertedData,
          });
        } else if (
          file.originalname.endsWith("xlsx") ||
          file.originalname.endsWith("xls")
        ) {
          const jsonArray = parseXLSX(file.path);
          file.convertedData = jsonArray;

          Object.keys(file.convertedData).forEach((fileData: any) => {
            // const dataArray = file.convertedData[fileData];
            const dataArray = file.convertedData[fileData].data;

            let label = "import_data";

            if (fileData.toLowerCase().includes("asp")) {
              label = "asp";
            } else if (fileData.toLowerCase().includes("dealer")) {
              label = "dealer";
            } else if (fileData.toLowerCase().includes("mechanic")) {
              label = "mechanic";
            } else if (fileData.toLowerCase().includes("user")) {
              label = "user";
            } else if (file.originalname.includes("vehicleMake")) {
              label = "vehicleMake";
            } else if (file.originalname.includes("vehicleModel")) {
              label = "vehicleModel";
            } else if (file.originalname.includes("vehicleType")) {
              label = "vehicleType";
            } else if (file.originalname.includes("service")) {
              label = "service";
            } else if (file.originalname.includes("subject")) {
              label = "subject";
            } else if (file.originalname.includes("state")) {
              label = "state";
            } else if (file.originalname.includes("subService")) {
              label = "subService";
            } else if (file.originalname.includes("caseStatus")) {
              label = "caseStatus";
            } else if (file.originalname.includes("aspRejReason")) {
              label = "aspRejReason";
            } else if (file.originalname.includes("serviceOrganisation")) {
              label = "serviceOrganisation";
            } else if (file.originalname.includes("client")) {
              label = "client";
            } else if (file.originalname.includes("manualLocationReason")) {
              label = "manualLocationReason";
            } else if (file.originalname.includes("aspMechanic")) {
              label = "aspMechanic";
            }

            jsonDataArray.push({
              label: label,
              fileName: file.originalname,
              data: dataArray,
              headers: file.convertedData[fileData].headers,
            });
          });
        }
      }

      req.files = files;
      req.convertedData = jsonDataArray;
      next();
    } catch (error: any) {
      return res.status(200).json({
        success: false,
        error: error.message,
      });
    }
  });
};

const parseCSV = async (filePath: string) => {
  return new Promise((resolve, reject) => {
    const jsonArray: any = [];
    const fileStream = fs.createReadStream(filePath);

    fileStream
      .pipe(csv())
      .on("data", (data: any) => {
        jsonArray.push(data);
      })
      .on("end", () => {
        resolve(jsonArray);
      })
      .on("error", (error: any) => reject(error));
  });
};

const getColumnName = (col: number): string => {
  const letters = [];
  while (col >= 0) {
    letters.unshift(String.fromCharCode((col % 26) + 65)); // Get letter, start with least significant
    col = Math.floor(col / 26) - 1; // Move to the next "digit"
  }
  return letters.join("");
};

const parseXLSX = (filePath: string) => {
  const workbook = xlsx.readFile(filePath);
  const sheetNames = workbook.SheetNames;

  // const sheetData: Record<string, any[]> = {};
  const sheetData: any = {};

  sheetNames.forEach((sheetName) => {
    const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
    // sheetData[sheetName] = data;

    const headers: any = [];
    for (let col = 0; col < 52; col++) {
      const cellRef = getColumnName(col) + "1";
      const cell = workbook.Sheets[sheetName][cellRef];

      if (cell && cell.v) {
        // Only push if there's a valid value
        headers.push(cell.v); // Add the value of the header cell
      } else {
        break;
      }
    }
    sheetData[sheetName] = { headers, data };
  });

  return sheetData;
};

export default masterImportMiddleware;
