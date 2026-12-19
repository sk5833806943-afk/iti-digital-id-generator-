
const studentForm = document.getElementById("studentForm");
const message = document.getElementById("message");
const idCard = document.getElementById("idCard");
const studentDetails = document.getElementById("studentDetails");
const qrImage = document.getElementById("qrImage");

studentForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  message.textContent = "Creating your Digital ID...";

  const studentData = {
    name: document.getElementById("name").value.trim(),
    roll: document.getElementById("roll").value.trim(),
    trade: document.getElementById("trade").value.trim(),
    institute: document.getElementById("institute").value.trim(),
    session: document.getElementById("session").value.trim()
  };

  try {
    const response = await fetch("/api/students", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(studentData)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Registration failed");
    }

    const student = result.student;

    studentDetails.innerHTML = `
      <p><strong>Student Name:</strong> ${escapeHTML(student.name)}</p>
      <p><strong>Student ID:</strong> ${escapeHTML(student.id)}</p>
      <p><strong>Roll Number:</strong> ${escapeHTML(student.roll)}</p>
      <p><strong>Trade:</strong> ${escapeHTML(student.trade)}</p>
      <p><strong>Institute:</strong> ${escapeHTML(student.institute)}</p>
      <p><strong>Session:</strong> ${escapeHTML(student.session)}</p>
      <p><strong>Status:</strong> ${escapeHTML(student.status)}</p>
    `;

    qrImage.src = result.qrCode;
    idCard.style.display = "block";

    message.textContent = "Digital ID created successfully!";
    studentForm.reset();

    idCard.scrollIntoView({ behavior: "smooth" });

  } catch (error) {
    message.textContent = error.message;
  }
});

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[character];
  });
}

// Student ID Verification
document.getElementById("verifyBtn").addEventListener("click", async function () {
  const id = document.getElementById("verifyId").value.trim();
  const resultBox = document.getElementById("verifyResult");

  if (!id) {
    resultBox.textContent = "Please enter Student ID.";
    return;
  }

  resultBox.textContent = "Checking Student ID...";

  try {
    const response = await fetch(
      "/api/verify/" + encodeURIComponent(id)
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Student not found.");
    }

    const student = result.student;

    resultBox.innerHTML = `
      <strong>Verified Student</strong><br>
      Name: ${escapeHTML(student.name)}<br>
      Trade: ${escapeHTML(student.trade)}<br>
      Institute: ${escapeHTML(student.institute)}<br>
      Session: ${escapeHTML(student.session)}<br>
      Status: ${escapeHTML(student.status)}
    `;

  } catch (error) {
    resultBox.textContent = error.message;
  }
});
