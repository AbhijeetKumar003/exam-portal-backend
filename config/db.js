const mysql = require("mysql2");
require("dotenv").config();

const db = mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

db.connect((err) => {
  if (err) {
    console.error("Database connection failed:", err);
  } else {
    console.log("MySQL Connected Successfully");

    db.query(
      "UPDATE users SET failed_attempts = 0, is_locked = FALSE",
      (err) => {
        if (err) {
          console.log("Error resetting users:", err.message);
        } else {
          console.log("All user accounts reset on server restart");
        }
      }
    );
  }
});

module.exports = db;
