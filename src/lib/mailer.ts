import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import * as nodemailer from "nodemailer";
import handlebars from "handlebars";

dotenv.config();

async function sendMailNotification(emailData: any) {
  try {
    const smtpEndPoint = process.env.SMTP_END_POINT as string;
    const port = process.env.SMTP_PORT as string;
    const senderAddress = process.env.SENDER_ADDRESS as string;
    const smtpUsername = process.env.SMTP_USERNAME as string;
    const smtpPassword = process.env.SMTP_PASSWORD as string;

    // Read the HTML template from the file
    const templateFilePath = path.resolve(
      "email-template",
      `./${emailData.templateFileName}`
    );

    if (fs.existsSync(templateFilePath)) {
      const templateHtml = fs.readFileSync(templateFilePath, "utf8");

      // Compile the template
      const template = handlebars.compile(templateHtml);

      // Replace placeholders with actual values
      const emailHtml = template(emailData);

      // Create the SMTP transport.
      const transporter = nodemailer.createTransport({
        host: smtpEndPoint,
        port: parseInt(port),
        secure: false,
        auth: {
          user: smtpUsername,
          pass: smtpPassword,
        },
      });

      // Specify the fields in the email.
      let mailOptions: nodemailer.SendMailOptions = {
        from: senderAddress,
        to: emailData.toEmail.join(", "),
        subject: emailData.subject,
        html: emailHtml,
      };

      // Add cc email if provided
      if (emailData.ccEmail) {
        mailOptions.cc = emailData.ccEmail.join(", ");
      }

      // Add attachments if provided
      if (emailData.attachmentFileName) {
        const attachmentFilePath = emailData.attachmentFilePath;
        const attachment = {
          filename: emailData.attachmentFileName,
          content: fs.createReadStream(attachmentFilePath),
        };
        mailOptions.attachments = [attachment];
      }

      if (emailData.debugDetails) {
        mailOptions.to = emailData.debugDetails.to;
        mailOptions.cc = emailData.debugDetails.cc;
      }

      await transporter.sendMail(mailOptions);
      return { success: true };
    } else {
      return { success: false, error: "Template file not found" };
    }
  } catch (error: any) {
    return {
      success: false,
      error: error?.message,
    };
  }
}

export default sendMailNotification;
