const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Verify authenticated user
async function authMiddleware(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (
            !authHeader ||
            !authHeader.startsWith("Bearer ")
        ) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

        const user = await User.findById(
            decoded.userId
        );

        if (!user) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        req.user = user;

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
}

// Role-based authorization
function requireRole(...allowedRoles) {

    return function (req, res, next) {

        if (!req.user) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        const userRole = req.user.role || "fan";

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        next();
    };
}

// Admin-only authorization
const adminMiddleware = requireRole("admin");

// Preserve existing middleware imports
module.exports = authMiddleware;

// Additional role-based middleware
module.exports.requireRole = requireRole;
module.exports.adminMiddleware = adminMiddleware;