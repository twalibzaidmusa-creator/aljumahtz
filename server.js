// --- 1. EXTERNAL MODULE IMPORTS ---
import express from 'express';           // The core web framework
import path from 'path';                  // Tool to handle folder paths safely
import { fileURLToPath } from 'url';      // Needed to find folder locations in ES Modules
import 'dotenv/config'; // This must be the first line!

// --- 2. INTERNAL ROUTE IMPORTS ---
import paymentRoutes from './routes/paymentRoutes.js'; // Logic for Flutterwave payments
/// import authrouter from './routes/auth.js';              // Logic for Login/Signup/Reset

// --- 3. PATH CONFIGURATION ---
// These two lines recreate "__dirname" which is missing in modern ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- 4. INITIALIZE THE APPLICATION ---
const app = express(); // Creates the server instance (MUST be done before app.use)

// --- 5. GLOBAL MIDDLEWARE (Security & Data Parsing) ---
app.use(express.json());                         // Allows server to read JSON data from Flutterwave
app.use(express.urlencoded({ extended: true }));  // Allows server to read data from HTML forms

// Add CORS middleware for development
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Idempotency-Key, X-Trace-Id, verif-hash');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// --- 6. ROUTE MOUNTING (MUST BE BEFORE STATIC FILES) ---
app.use('/payments', paymentRoutes); // Links payment logic to http://localhost/payments/...
// app.use('/auth', authrouter);        // Links login logic to http://localhost/auth/...

// --- 7. STATIC FILE SERVING (Frontend Folders) ---
// Serve customer files (CSS, JS, Images) from 'public' folder at root URL (/)
app.use(express.static(path.join(__dirname, 'public')));

// Serve admin dashboard files from 'admin' folder at (/admin) URL
app.use('/admin', express.static(path.join(__dirname, 'admin')));

// --- 8. BASE TEST ROUTE ---
app.get('/', (req, res) => {
  // Simple message to confirm the server is alive
  res.send('Hello Tanzania! this is mush from IT NIT  im samson a one of a shekhe jumah');
});

// --- 9. ERROR HANDLING MIDDLEWARE ---
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// --- 10. SERVER STARTUP ---
const port = process.env.PORT || 3000; // Hardcoded for testing
console.log('About to listen on port', port);
app.listen(port, () => {
  // Logs a message to the terminal so you know it's working
  console.log(`🚀 Server is flying at http://localhost:${port}`);
  console.log(`📂 Customer area: http://localhost:${port}/`);
  console.log(`🔐 Admin area: http://localhost:${port}/admin`);
});

export default app; // Allows other files to test or use this app instance