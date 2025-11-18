// --- ARM ROBOT CONTROLLER SERVER (server.js) ---
const express = require('express');
const cors = require('cors'); // Required to allow the frontend HTML file to communicate with the server
const app = express();
const PORT = 3000;

// Configuration
const MIN_ANGLE = 0;
const MAX_ANGLE = 180;

// Internal State Management
let robotState = {
    // 1. Base Movement Command (for ESP 1)
    movementCommand: "STOP", // e.g., 'FRONT', 'BACK', 'LEFT', 'RIGHT', 'STOP'
    
    // 2. Arm Angles (for ESP 2)
    // Array order: [Rotate, Link 1, Link 2, Holder, Gripper]
    armAngles: [90, 90, 90, 90, 90]
};

// Middleware
app.use(cors()); // Enable Cross-Origin Resource Sharing
app.use(express.json()); // Enable the server to parse JSON bodies from POST requests

// ===========================================
// 1. FRONTEND -> SERVER (POST Endpoints)
// These endpoints are called by the web application to *set* the desired robot state.
// ===========================================

/**
 * POST /api/sarm/move
 * Receives the desired base movement direction from the frontend.
 * Expected body: { "direction": "FRONT" | "BACK" | "LEFT" | "RIGHT" | "STOP" }
 */
app.post('/api/sarm/move', (req, res) => {
    // The frontend sends { direction: '...' }
    const { direction } = req.body; 
    
    if (direction && ['FRONT', 'BACK', 'LEFT', 'RIGHT', 'STOP'].includes(direction.toUpperCase())) {
        robotState.movementCommand = direction.toUpperCase();
        console.log(`[POST /api/sarm/move] New movement command set: ${robotState.movementCommand}`);
        res.status(200).json({ status: 'OK', message: `Direction set: ${robotState.movementCommand}` });
    } else {
        res.status(400).json({ status: 'Error', message: 'Invalid or missing direction parameter. Must be FRONT, BACK, LEFT, RIGHT, or STOP.' });
    }
});

/**
 * POST /api/sarm/arm
 * Receives an array of 5 servo angle values from the frontend sliders.
 * Expected body: { "angles": [angle1, angle2, angle3, angle4, angle5] }
 * Angles must be between 0 and 180.
 */
app.post('/api/sarm/arm', (req, res) => {
    const { angles } = req.body;
    
    if (Array.isArray(angles) && angles.length === 5) {
        // Validate all angles are numbers and within the 0-180 range
        const validAngles = angles.every(angle => 
            typeof angle === 'number' && angle >= MIN_ANGLE && angle <= MAX_ANGLE
        );
        
        if (validAngles) {
            robotState.armAngles = angles;
            console.log(`[POST /api/sarm/arm] New arm angles set: ${robotState.armAngles.join(', ')}`);
            res.status(200).json({ status: 'OK', message: 'Arm angles updated successfully.' });
        } else {
            res.status(400).json({ status: 'Error', message: 'Invalid angle values. Must be 5 numbers between 0 and 180.' });
        }
    } else {
        res.status(400).json({ status: 'Error', message: `Invalid array format. Expected an array of 5 angle values.` });
    }
});


// ===========================================
// 2. ESP SERVER -> ESP (GET Endpoints)
// These endpoints are called by the two ESP devices to *fetch* the current command data.
// ===========================================

/**
 * GET /api/sarm/fetch/base (For ESP 1 - Base Movement)
 * ESP 1 will poll this API to get the current desired movement command.
 * Response: Plain text string (e.g., "FRONT", "STOP")
 */
app.get('/api/sarm/fetch/base', (req, res) => {
    // Sends only the plain text command, which is easiest for the ESP to read
    res.type('text/plain').send(robotState.movementCommand);
    console.log(`[GET /api/sarm/fetch/base] ESP 1 requested command: ${robotState.movementCommand}`);
});

/**
 * GET /api/sarm/fetch/arm (For ESP 2 - Arm Control)
 * ESP 2 will poll this API to get the latest 5 servo angles.
 * Response: JSON array of 5 values (e.g., [90, 120, 45, 10, 180])
 */
app.get('/api/sarm/fetch/arm', (req, res) => {
    // Sends the array of angles: [Rotate, Link 1, Link 2, Holder, Gripper]
    res.json(robotState.armAngles);
    console.log(`[GET /api/sarm/fetch/arm] ESP 2 requested angles: ${robotState.armAngles.join(', ')}`);
});

// Start the server
app.listen(PORT, () => {
    console.log(`\n=================================================`);
    console.log(`✅ SARM Robot Control Server is running at http://localhost:${PORT}`);
    console.log(`=================================================`);
    console.log(`\nEndpoints for Frontend (POST):`);
    console.log(`- Base Movement: http://localhost:${PORT}/api/sarm/move`);
    console.log(`- Arm Control: http://localhost:${PORT}/api/sarm/arm`);
    console.log(`\nEndpoints for ESPs (GET):`);
    console.log(`- ESP 1 (Movement): http://localhost:${PORT}/api/sarm/fetch/base`);
    console.log(`- ESP 2 (Arm Angles): http://localhost:${PORT}/api/sarm/fetch/arm`);
    console.log(`\n--- IMPORTANT: ESP Connection ---`);
    console.log(`Remember to replace 'localhost' with your computer's actual local IP address (e.g., 192.168.1.XX) when using the ESPs.`);
});