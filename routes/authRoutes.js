const express = require("express");
const router = express.Router();
const upload = require("../middleware/upload");
const { loginUser, createTestUser } = require("../controllers/authController");

router.post("/login", upload.single("user_image"), loginUser);
router.post("/create", createTestUser);

module.exports = router;
