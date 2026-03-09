import express, { Request, Response } from "express";
import cors from "cors";
import nodemailer from "nodemailer";
import connection from "./db";
import OpenAI from "openai";

/* --------------------------
   Basic Setup
-------------------------- */

const app = express();
const PORT = 1234;

app.use(cors());
app.use(express.json());

/* --------------------------
   OpenAI Setup
-------------------------- */

const openai = new OpenAI({
  apiKey: "YOUR_OPENAI_API_KEY"
});

/* --------------------------
   Root API
-------------------------- */

app.get("/", (req: Request, res: Response) => {
  res.send("Mail-AI backend running");
});

/* --------------------------
   Generate Email (AI)
-------------------------- */

app.post("/generate-email", async (req: Request, res: Response) => {

  try {

    const { idea, tone } = req.body;

    if (!idea) {
      return res.status(400).json({
        message: "Please provide an email idea"
      });
    }

    const prompt = `
Write a professional email.

Idea: ${idea}
Tone: ${tone}

Rules:
- Add subject
- Start with Hello
- End with Regards
- Do not include any name
`;

    const aiResponse = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "user", content: prompt }
      ]
    });

    const emailText = aiResponse.choices[0].message.content;

    res.json({
      email: emailText
    });

  } catch (error) {

    console.log("AI Error:", error);

    res.status(500).json({
      message: "Failed to generate email"
    });

  }

});

/* --------------------------
   Send OTP Email
-------------------------- */

app.post("/send-otp", (req: Request, res: Response) => {

  try {

    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email is required"
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000);

    console.log("Generated OTP:", otp);

    /* Save OTP in DB */

    const query = "INSERT INTO otp_verification (email, otp) VALUES (?, ?)";

    connection.query(query, [email, otp], (err) => {

      if (err) {
        console.log("DB Error:", err);
        return res.status(500).json({
          message: "Database error"
        });
      }

      /* Send Email */

      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: "mailaiservice123@gmail.com",
          pass: ""                    //create a password and set it here.
        }
      });

      const mailOptions = {
        from: "mailaiservice123@gmail.com",
        to: email,
        subject: "Mail-AI OTP Verification",
        text: `Your OTP is ${otp}`
      };

      transporter.sendMail(mailOptions, (error) => {

        if (error) {
          console.log("Email Error:", error);
          return res.status(500).json({
            message: "Failed to send OTP"
          });
        }

        res.json({
          message: "OTP sent successfully"
        });

      });

    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: "Server error"
    });

  }

});

/* --------------------------
   Verify OTP
-------------------------- */

app.post("/verify-otp", (req: Request, res: Response) => {

  try {

    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        message: "Email and OTP required"
      });
    }

    const query =
      "SELECT * FROM otp_verification WHERE email=? AND otp=? ORDER BY created_at DESC LIMIT 1";

    connection.query(query, [email, otp], (err, results: any) => {

      if (err) {
        console.log("DB Error:", err);
        return res.status(500).json({
          message: "Database error"
        });
      }

      if (results.length === 0) {
        return res.status(400).json({
          message: "Invalid OTP"
        });
      }

      res.json({
        message: "OTP verified successfully"
      });

    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      message: "Server error"
    });

  }

});

/* --------------------------
   Start Server
-------------------------- */

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});