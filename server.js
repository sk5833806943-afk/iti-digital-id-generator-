
const express = require("express");
const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const DATA_FILE = path.join(__dirname, "students.json");

function readStudents() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]");
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function saveStudents(students) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(students, null, 2));
}

// Admin session helpers
function safeEqual(a, b) {
  const first = Buffer.from(String(a));
  const second = Buffer.from(String(b));
  return first.length === second.length &&
    crypto.timingSafeEqual(first, second);
}

function createToken(username) {
  const payload = Buffer.from(JSON.stringify({
    username,
    expires: Date.now() + 8 * 60 * 60 * 1000
  })).toString("base64url");

  const signature = crypto
    .createHmac("sha256", process.env.ADMIN_SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

function verifyToken(token) {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return false;

    const expected = crypto
      .createHmac("sha256", process.env.ADMIN_SESSION_SECRET)
      .update(payload)
      .digest("base64url");

    if (!safeEqual(signature, expected)) return false;

    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    return data.username === process.env.ADMIN_USERNAME &&
      data.expires > Date.now();
  } catch {
    return false;
  }
}

function adminAuth(req, res, next) {
  const cookies = req.headers.cookie || "";
  const match = cookies.match(/(?:^|;\s*)admin_session=([^;]+)/);
  const token = match ? decodeURIComponent(match[1]) : "";

  if (!token || !verifyToken(token)) {
    return res.status(401).json({
      success: false,
      message: "Please login as admin."
    });
  }

  next();
}

// Admin Login
app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};

  if (!process.env.ADMIN_USERNAME ||
      !process.env.ADMIN_PASSWORD ||
      !process.env.ADMIN_SESSION_SECRET) {
    return res.status(503).json({
      success: false,
      message: "Admin settings are missing in server environment."
    });
  }

  if (
    !safeEqual(username || "", process.env.ADMIN_USERNAME) ||
    !safeEqual(password || "", process.env.ADMIN_PASSWORD)
  ) {
    return res.status(401).json({
      success: false,
      message: "Wrong username or password."
    });
  }

  const token = createToken(process.env.ADMIN_USERNAME);

  res.cookie("admin_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 8 * 60 * 60 * 1000,
    path: "/"
  });

  res.json({
    success: true,
    message: "Admin login successful."
  });
});

// Admin Logout
app.post("/api/admin/logout", (req, res) => {
  res.clearCookie("admin_session", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/"
  });

  res.json({ success: true, message: "Logged out." });
});

// Student Registration
app.post("/api/students", async (req, res) => {
  try {
    const { name, roll, trade, institute, session } = req.body;

    if (!name || !roll || !trade || !institute || !session) {
      return res.status(400).json({
        success: false,
        message: "Please fill all fields."
      });
    }

    const students = readStudents();
    const alreadyExists = students.some(
      student => student.roll.toLowerCase() === String(roll).toLowerCase()
    );

    if (alreadyExists) {
      return res.status(409).json({
        success: false,
        message: "This roll number is already registered."
      });
    }

    const id = "ITI" + Date.now().toString().slice(-8);
    const protocol = req.get("x-forwarded-proto") || req.protocol;
    const baseUrl = `${protocol}://${req.get("host")}`;
    const verifyUrl = `${baseUrl}/verify.html?id=${id}`;

    const qrCode = await QRCode.toDataURL(verifyUrl);

    const student = {
      id,
      name: String(name).trim(),
      roll: String(roll).trim(),
      trade: String(trade).trim(),
      institute: String(institute).trim(),
      session: String(session).trim(),
      status: "Active",
      createdAt: new Date().toISOString()
    };

    students.push(student);
    saveStudents(students);

    res.status(201).json({
      success: true,
      message: "Student registered successfully!",
      student,
      qrCode
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Server error."
    });
  }
});

// Protected Admin Student List
app.get("/api/students", adminAuth, (req, res) => {
  try {
    const students = readStudents();

    const safeStudents = students.map(student => ({
      id: student.id,
      name: student.name,
      roll: student.roll,
      trade: student.trade,
      session: student.session
    }));

    res.json(safeStudents);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to load students."
    });
  }
});

// Public Student Verification
app.get("/api/verify/:id", (req, res) => {
  try {
    const students = readStudents();
    const student = students.find(item => item.id === req.params.id);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found."
      });
    }

    res.json({
      success: true,
      student: {
        id: student.id,
        name: student.name,
        trade: student.trade,
        institute: student.institute,
        session: student.session,
        status: student.status
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Verification failed."
    });
  }
});

// Verification Page
app.get("/verify.html", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "verify.html"));
});

// Home Page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`ITI Digital ID Server running on port ${PORT}`);
});
