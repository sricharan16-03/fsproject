const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const cors = require('cors');
const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3005;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
    secret: 'quiz_engine_secret_key_12345',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 1000 * 60 * 60 * 24 } // 24 hours
}));

// Database Connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root', // User provided credentials
    password: 'charan',
    database: 'quiz_engine_db'
});

db.connect((err) => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
        return;
    }
    console.log('Connected to MySQL database');
});

// Create public directory if it doesn't exist
if (!fs.existsSync(path.join(__dirname, 'public'))) {
    fs.mkdirSync(path.join(__dirname, 'public'));
}

// --- Routes ---

// Check Auth Status
app.get('/api/check-auth', (req, res) => {
    if (req.session.userId && req.session.username) {
        res.json({ authenticated: true, username: req.session.username });
    } else {
        res.json({ authenticated: false });
    }
});

// Register
app.post('/api/register', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        const query = 'INSERT INTO users (username, password) VALUES (?, ?)';
        db.query(query, [username, hashedPassword], (err, result) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(400).json({ error: 'Username already exists' });
                }
                console.error(err);
                return res.status(500).json({ error: 'Database error' });
            }
            res.status(201).json({ message: 'User registered successfully' });
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }

    const query = 'SELECT * FROM users WHERE username = ?';
    db.query(query, [username], async (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Database error' });
        }

        if (results.length === 0) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }

        const user = results[0];
        const match = await bcrypt.compare(password, user.password);

        if (match) {
            req.session.userId = user.id;
            req.session.username = user.username;
            res.json({ message: 'Login successful', username: user.username });
        } else {
            res.status(401).json({ error: 'Invalid username or password' });
        }
    });
});

// Logout
app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Could not log out' });
        }
        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out successfully' });
    });
});

// Middleware to check if user is logged in
const requireLogin = (req, res, next) => {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Unauthorized. Please log in.' });
    }
    next();
};

// Get Questions
app.get('/api/questions', requireLogin, (req, res) => {
    const query = 'SELECT id, question_text, option_a, option_b, option_c, option_d FROM questions ORDER BY RAND() LIMIT 10';
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// Submit Quiz
app.post('/api/submit', requireLogin, (req, res) => {
    const { answers } = req.body; // e.g., { "1": "A", "2": "C" }

    if (!answers || Object.keys(answers).length === 0) {
        return res.status(400).json({ error: 'No answers provided' });
    }

    const query = 'SELECT id, correct_option FROM questions';
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Database error' });
        }

        let score = 0;
        let total = Object.keys(answers).length;

        // Create a map of correct answers for easy lookup
        const correctAnswers = {};
        results.forEach(q => {
            correctAnswers[q.id] = q.correct_option;
        });

        // Calculate score
        for (const [questionId, userAnswer] of Object.entries(answers)) {
            if (correctAnswers[questionId] === userAnswer) {
                score++;
            }
        }

        // Passing marks arbitrarily set to 60%
        const passingScore = Math.ceil(total * 0.6);
        const passed = score >= passingScore;

        // Save result in session for certificate generation
        req.session.lastScore = score;
        req.session.totalQuestions = total;
        req.session.passed = passed;

        res.json({ score, total, passed });
    });
});

// Generate Certificate
app.get('/api/certificate', requireLogin, (req, res) => {
    const { username, passed, lastScore, totalQuestions } = req.session;

    if (!passed) {
        return res.status(403).json({ error: 'You must pass the quiz to get a certificate.' });
    }

    const doc = new PDFDocument({
        layout: 'landscape',
        size: 'A4',
    });

    // Handle PDF generation and piping to response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=certificate_${username}.pdf`);

    doc.pipe(res);

    // Draw Certificate Border
    doc.rect(20, 20, doc.page.width - 40, doc.page.height - 40).stroke();
    doc.rect(25, 25, doc.page.width - 50, doc.page.height - 50).stroke();

    // Add content to the PDF
    doc.font('Helvetica-Bold')
        .fontSize(40)
        .text('Certificate of Completion', { align: 'center' })
        .moveDown(1);

    doc.font('Helvetica')
        .fontSize(20)
        .text('This is to certify that', { align: 'center' })
        .moveDown(0.5);

    doc.font('Helvetica-Bold')
        .fontSize(30)
        .fillColor('#3B82F6')
        .text(username.toUpperCase(), { align: 'center' })
        .moveDown(0.5);

    doc.font('Helvetica')
        .fontSize(20)
        .fillColor('black')
        .text('has successfully completed the automated quiz with a score of', { align: 'center' })
        .moveDown(0.5);

    doc.font('Helvetica-Bold')
        .fontSize(25)
        .text(`${lastScore} out of ${totalQuestions}`, { align: 'center' })
        .moveDown(1.5);

    const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    doc.font('Helvetica')
        .fontSize(16)
        .text(`Awarded on: ${date}`, { align: 'center' });

    // Finalize the PDF
    doc.end();
});

// Fallback to index.html for SPA
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
