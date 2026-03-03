const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(bodyParser.json());

// Database Setup
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        createTables();
    }
});

function createTables() {
    db.serialize(() => {
        // Classes Table
        db.run(`CREATE TABLE IF NOT EXISTS classes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            section TEXT NOT NULL
        )`);

        // Teachers Table
        db.run(`CREATE TABLE IF NOT EXISTS teachers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            subject TEXT,
            phone TEXT,
            specialization TEXT
        )`);

        // Students Table
        db.run(`CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            roll_number TEXT UNIQUE NOT NULL,
            class_id INTEGER,
            dob TEXT,
            gender TEXT,
            address TEXT,
            phone TEXT,
            FOREIGN KEY (class_id) REFERENCES classes(id)
        )`);

        // Attendance Table
        db.run(`CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER,
            date TEXT NOT NULL,
            status TEXT CHECK(status IN ('Present', 'Absent', 'Late')),
            FOREIGN KEY (student_id) REFERENCES students(id)
        )`);

        // Fees Table
        db.run(`CREATE TABLE IF NOT EXISTS fees (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER,
            amount REAL NOT NULL,
            date TEXT NOT NULL,
            status TEXT CHECK(status IN ('Paid', 'Pending')),
            FOREIGN KEY (student_id) REFERENCES students(id)
        )`);


        // Grades Table
        db.run(`CREATE TABLE IF NOT EXISTS grades (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER,
            subject TEXT NOT NULL,
            score INTEGER,
            grade TEXT,
            FOREIGN KEY (student_id) REFERENCES students(id)
        )`);

        // Schedule Table
        db.run(`CREATE TABLE IF NOT EXISTS schedule (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            class_id INTEGER,
            subject TEXT NOT NULL,
            teacher_id INTEGER,
            day TEXT NOT NULL,
            time TEXT NOT NULL,
            FOREIGN KEY (class_id) REFERENCES classes(id),
            FOREIGN KEY (teacher_id) REFERENCES teachers(id)
        )`);

        // Messages Table
        db.run(`CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id INTEGER,
            receiver_id INTEGER,
            sender_name TEXT,
            content TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Notifications Table
        db.run(`CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            type TEXT, -- e.g., 'Payment', 'Schedule', 'Message'
            message TEXT NOT NULL,
            is_read BOOLEAN DEFAULT 0,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);



        console.log('Database tables initialized.');
        seedData();
    });
}

function seedData() {
    db.get("SELECT COUNT(*) as count FROM classes", (err, row) => {
        if (row.count === 0) {
            db.run("INSERT INTO classes (name, section) VALUES ('Class 10', 'A'), ('Class 10', 'B'), ('Class 11', 'A')");
            db.run("INSERT INTO teachers (name, email, subject, phone, specialization) VALUES ('John Doe', 'john@school.com', 'Mathematics', '123-456-7890', 'Algebra')");
            db.run("INSERT INTO students (name, email, roll_number, class_id, dob, gender, address, phone) VALUES ('Alice Smith', 'alice@student.com', 'S101', 1, '2008-05-15', 'Female', '123 Main St', '555-0101')");
            db.run("INSERT INTO fees (student_id, amount, date, status) VALUES (1, 500.00, '2026-03-01', 'Paid')");
            db.run("INSERT INTO schedule (class_id, subject, teacher_id, day, time) VALUES (1, 'Mathematics', 1, 'Monday', '09:00 AM')");
            db.run("INSERT INTO messages (sender_name, content) VALUES ('System', 'Welcome to SchoolBee!'), ('John Doe', 'Please review the math syllabus.')");
            db.run("INSERT INTO notifications (type, message) VALUES ('Payment', 'Your fee for March has been processed.'), ('Schedule', 'New schedule released for Class 10A.')");
            console.log('Seed data inserted.');

        }
    });
}


// API Routes
app.get('/api/dashboard', (req, res) => {
    const stats = {};
    db.get("SELECT COUNT(*) as count FROM students", (err, row) => {
        stats.students = row.count;
        db.get("SELECT COUNT(*) as count FROM teachers", (err, row) => {
            stats.teachers = row.count;
            db.get("SELECT COUNT(*) as count FROM classes", (err, row) => {
                stats.classes = row.count;
                res.json(stats);
            });
        });
    });
});

// Students CRUD
app.get('/api/students', (req, res) => {
    db.all("SELECT s.*, c.name as class_name FROM students s LEFT JOIN classes c ON s.class_id = c.id", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/students', (req, res) => {
    const { name, email, roll_number, class_id, dob, gender, address, phone } = req.body;
    db.run(
        `INSERT INTO students (name, email, roll_number, class_id, dob, gender, address, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [name, email, roll_number, class_id, dob, gender, address, phone],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

// Teachers CRUD
app.get('/api/teachers', (req, res) => {
    db.all("SELECT * FROM teachers", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/teachers', (req, res) => {
    const { name, email, subject, phone, specialization } = req.body;
    db.run(
        `INSERT INTO teachers (name, email, subject, phone, specialization) VALUES (?, ?, ?, ?, ?)`,
        [name, email, subject, phone, specialization],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

// Classes CRUD
app.get('/api/classes', (req, res) => {
    db.all("SELECT * FROM classes", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/classes', (req, res) => {
    const { name, section } = req.body;
    db.run(
        `INSERT INTO classes (name, section) VALUES (?, ?)`,
        [name, section],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

// Attendance CRUD
app.get('/api/attendance', (req, res) => {
    db.all("SELECT a.*, s.name as student_name FROM attendance a JOIN students s ON a.student_id = s.id", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/attendance', (req, res) => {
    const records = req.body; // Expecting array of { student_id, status, date }
    const stmt = db.prepare(`INSERT INTO attendance (student_id, status, date) VALUES (?, ?, ?)`);
    db.serialize(() => {
        records.forEach(r => {
            stmt.run(r.student_id, r.status, r.date);
        });
        stmt.finalize((err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, count: records.length });
        });
    });
});

// Fees CRUD
app.get('/api/fees', (req, res) => {
    db.all("SELECT f.*, s.name as student_name FROM fees f JOIN students s ON f.student_id = s.id", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/fees', (req, res) => {
    const { student_id, amount, date, status } = req.body;
    db.run(
        `INSERT INTO fees (student_id, amount, date, status) VALUES (?, ?, ?, ?)`,
        [student_id, amount, date, status],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

// Schedule CRUD
app.get('/api/schedule', (req, res) => {
    db.all(`
        SELECT sc.*, c.name as class_name, t.name as teacher_name 
        FROM schedule sc 
        JOIN classes c ON sc.class_id = c.id 
        JOIN teachers t ON sc.teacher_id = t.id
    `, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/schedule', (req, res) => {
    const { class_id, subject, teacher_id, day, time } = req.body;
    db.run(
        `INSERT INTO schedule (class_id, subject, teacher_id, day, time) VALUES (?, ?, ?, ?, ?)`,
        [class_id, subject, teacher_id, day, time],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});


// Messages API
app.get('/api/messages', (req, res) => {
    db.all("SELECT * FROM messages ORDER BY timestamp DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/messages', (req, res) => {
    const { sender_name, content } = req.body;
    db.run(
        "INSERT INTO messages (sender_name, content) VALUES (?, ?)",
        [sender_name, content],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

// Notifications API
app.get('/api/notifications', (req, res) => {
    db.all("SELECT * FROM notifications ORDER BY timestamp DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.post('/api/notifications', (req, res) => {
    const { type, message } = req.body;
    db.run(
        "INSERT INTO notifications (type, message) VALUES (?, ?)",
        [type, message],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

app.put('/api/notifications/:id/read', (req, res) => {
    db.run("UPDATE notifications SET is_read = 1 WHERE id = ?", [req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

