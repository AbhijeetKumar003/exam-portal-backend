const db = require("../config/db");
const bcrypt = require("bcrypt");

exports.createTestUser = async (req, res) => {
  try {
    const { full_name, email, password } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    db.query(
      "INSERT INTO users (full_name, email, password) VALUES (?, ?, ?)",
      [full_name, email, hashedPassword],
      (err) => {
        if (err) {
          if (err.code === "ER_DUP_ENTRY") {
            return res.status(400).json({ message: "Email already exists" });
          }
          return res.status(500).json({ message: "Database error" });
        }

        res.json({ message: "User created successfully" });
      }
    );
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};


exports.loginUser = (req, res) => {
  const { email, password } = req.body;
  const userImage = req.file ? req.file.filename : null;
  const ipAddress = req.ip;
  const deviceInfo = req.headers["user-agent"];

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
    if (err) return res.status(500).json({ message: "Database error" });

    if (results.length === 0) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const user = results[0];

    if (user.is_locked) {
      db.query(
        "INSERT INTO login_attempts (user_id, ip_address, status, user_image, device_info) VALUES (?, ?, 'LOCKED', ?)",
        [user.user_id, ipAddress, userImage]
      );

      return res.status(403).json({
        message: "Account is locked due to multiple failed attempts"
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      const newAttempts = user.failed_attempts + 1;

      db.query(
        "UPDATE users SET failed_attempts = ? WHERE user_id = ?",
        [newAttempts, user.user_id]
      );

      db.query(
        "INSERT INTO login_attempts (user_id, ip_address, status, user_image) VALUES (?, ?, 'FAILED', ?)",
        [user.user_id, ipAddress, userImage]
      );

      if (newAttempts > 4) {
        db.query(
          "UPDATE users SET is_locked = TRUE WHERE user_id = ?",
          [user.user_id]
        );

        return res.status(403).json({
          message: "Account locked after 4 failed attempts"
        });
      }

      return res.status(401).json({
        message: "Incorrect password",
        remainingAttempts: 5 - newAttempts
      });
    }

    db.query(
      "UPDATE users SET failed_attempts = 0, is_locked = FALSE WHERE user_id = ?",
      [user.user_id]
    );

    db.query(
      "INSERT INTO login_attempts (user_id, ip_address, status, user_image) VALUES (?, ?, 'SUCCESS', ?)",
      [user.user_id, ipAddress, userImage]
    );

    res.json({
      message: "Login successful",
      user: {
        id: user.user_id,
        name: user.full_name,
        email: user.email
      }
    });
  });
};
