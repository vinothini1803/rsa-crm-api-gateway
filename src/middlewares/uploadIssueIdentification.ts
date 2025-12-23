import multer from "multer";
import fs from "fs";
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

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    const fileOriginalName = file.originalname.replace(/[\s\u00A0]/g, "");

    // const uniqueFileName =
    //   makeid(5) + "-" + Date.now() + "-" + file.originalname;
    const uniqueFileName =
      makeid(5) + "-" + Date.now() + "-" + fileOriginalName;
    cb(null, uniqueFileName);
  },
});

// Create multer upload instance
const upload = multer({ storage: storage });
export const uploadIssueIdentificationAttachment = async (
  req: any,
  res: any,
  next: any
) => {
  upload.fields([{ name: "recordings" }, { name: "issueImages" }])(
    req,
    res,
    async (err: any) => {
      try {
        if (err) {
          return res.status(200).json({
            success: false,
            error: err.message,
          });
        }

        req.body.attachments = [];
        if (req.files) {
          for (let f in req.files) {
            let attachmentTypeId = null;
            let attachmentOfId = 102; //Activity
            if (f == "recordings") {
              attachmentTypeId = 83; //Activity Issue Identification Recordings
            }
            if (f == "issueImages") {
              attachmentTypeId = 603; //Activity Issue Identification Images
            }

            for (let file of req.files[f]) {
              req.body.attachments.push({
                attachmentTypeId: attachmentTypeId,
                attachmentOfId: attachmentOfId,
                entityId: req.body.entityId,
                fileName: file.filename,
                originalName: file.originalname,
              });
            }
          }
        }
        next();
      } catch (error: any) {
        return res.status(200).json({
          success: false,
          error: error?.message,
        });
      }
    }
  );
};
