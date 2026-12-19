
const express = require("express");
const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");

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
// Get All Students for Demo Admin Dashboard
app.get("/api/students", (req, res) => {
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


// Verify Student
app.get("/api/verify/:id", (req, res) => {
  try {
    const students = readStudents();

    const student = students.find(
      item => item.id === req.params.id
    );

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
