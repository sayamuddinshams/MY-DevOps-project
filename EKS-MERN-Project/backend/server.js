const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const app = express();
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 3600,
    preflightContinue: true,
}));
app.use(express.json());

const dbConfig = {
    host: process.env.DB_HOST || process.env.host || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || process.env.user || 'root',
    password: process.env.DB_PASSWORD || process.env.password || '',
    database: process.env.DB_NAME || process.env.database || 'school',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
};

const db = mysql.createPool(dbConfig);

// Function to create tables if they do not exist
const createTables = () => {
    const createStudentTable = `
        CREATE TABLE IF NOT EXISTS student (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            roll_number INT NOT NULL,
            class VARCHAR(255) NOT NULL
        );
    `;

    const createTeacherTable = `
        CREATE TABLE IF NOT EXISTS teacher (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            subject VARCHAR(40) NOT NULL,
            class VARCHAR(16) NOT NULL
        );
    `;

    db.query(createStudentTable, (err) => {
        if (err) {
            console.error('Error creating student table:', err);
        } else {
            console.log('Student table created or already exists.');
        }
    });

    db.query(createTeacherTable, (err) => {
        if (err) {
            console.error('Error creating teacher table:', err);
        } else {
            console.log('Teacher table created or already exists.');
        }
    });
};

// Retry initial DB connection until MySQL is ready (important for Docker Compose & EKS startup)
const initDatabaseWithRetry = (retriesLeft = 30, delayMs = 3000) => {
    db.query('SELECT 1', (err) => {
        if (err) {
            console.error(`Database not ready (${err.code || err.message}). Retries left: ${retriesLeft}`);
            if (retriesLeft > 0) {
                setTimeout(() => initDatabaseWithRetry(retriesLeft - 1, delayMs), delayMs);
            } else {
                console.error('Exhausted database connection retries. Exiting.');
                process.exit(1);
            }
            return;
        }
        console.log('Connected to the database.');
        createTables();
    });
};

initDatabaseWithRetry();

app.get('/backend', (req, res) => {
    return res.json("From Backend!!!");
});

app.get('/backend/health', (req, res) => {
    db.query('SELECT 1', (err) => {
        if (err) {
            return res.status(503).json({ status: 'unhealthy', error: err.message });
        }
        return res.status(200).json({ status: 'ok' });
    });
});

const getLastID = (table) => {
    return new Promise((resolve, reject) => {
        const sql = `SELECT MAX(id) AS lastID FROM ${table}`;
        db.query(sql, (err, result) => {
            if (err) {
                console.error(`Error getting last ${table} ID:`, err);
                reject(err);
            } else {
                const lastID = result[0].lastID || 0;
                resolve(lastID);
            }
        });
    });
};

const resequenceIDs = (table, res, successMessage) => {
    const sqlSelect = `SELECT id FROM ${table} ORDER BY id`;
    db.query(sqlSelect, (err, rows) => {
        if (err) {
            console.error(`Error selecting ${table} IDs:`, err);
            return res.status(500).json({ error: `Error selecting ${table} IDs` });
        }

        const updatePromises = rows.map((row, index) => {
            const newId = index + 1;
            return new Promise((resolve, reject) => {
                db.query(`UPDATE ${table} SET id = ? WHERE id = ?`, [newId, row.id], (updateErr) => {
                    if (updateErr) reject(updateErr);
                    else resolve();
                });
            });
        });

        Promise.all(updatePromises)
            .then(() => res.json({ message: successMessage }))
            .catch((updateErr) => {
                console.error(`Error updating ${table} IDs:`, updateErr);
                return res.status(500).json({ error: `Error updating ${table} IDs` });
            });
    });
};

app.get('/backend/student', (req, res) => {
    db.query("SELECT * FROM student", (err, data) => {
        if (err) return res.status(500).json({ error: 'Error fetching students' });
        return res.json(Array.isArray(data) ? data : []);
    });
});

app.get('/backend/teacher', (req, res) => {
    db.query("SELECT * FROM teacher", (err, data) => {
        if (err) return res.status(500).json({ error: 'Error fetching teachers' });
        return res.json(Array.isArray(data) ? data : []);
    });
});

app.post('/backend/addstudent', async (req, res) => {
    try {
        const nextStudentID = (await getLastID('student')) + 1;
        const sql = `INSERT INTO student (id, name, roll_number, class) VALUES (?, ?, ?, ?)`;
        db.query(sql, [nextStudentID, req.body.name, req.body.rollNo, req.body.class], (err) => {
            if (err) {
                console.error('Error inserting data:', err);
                return res.status(500).json({ error: 'Error inserting data' });
            }
            return res.json({ message: 'Data inserted successfully' });
        });
    } catch (error) {
        console.error('Error:', error);
        return res.status(500).json({ error: 'Error inserting data' });
    }
});

app.post('/backend/addteacher', async (req, res) => {
    try {
        const nextTeacherID = (await getLastID('teacher')) + 1;
        const sql = `INSERT INTO teacher (id, name, subject, class) VALUES (?, ?, ?, ?)`;
        db.query(sql, [nextTeacherID, req.body.name, req.body.subject, req.body.class], (err) => {
            if (err) {
                console.error('Error inserting data:', err);
                return res.status(500).json({ error: 'Error inserting data' });
            }
            return res.json({ message: 'Data inserted successfully' });
        });
    } catch (error) {
        console.error('Error:', error);
        return res.status(500).json({ error: 'Error inserting data' });
    }
});

app.delete('/backend/student/:id', (req, res) => {
    db.query('DELETE FROM student WHERE id = ?', [req.params.id], (err) => {
        if (err) {
            console.error('Error deleting student:', err);
            return res.status(500).json({ error: 'Error deleting student' });
        }
        resequenceIDs('student', res, 'Student deleted successfully');
    });
});

app.delete('/backend/teacher/:id', (req, res) => {
    db.query('DELETE FROM teacher WHERE id = ?', [req.params.id], (err) => {
        if (err) {
            console.error('Error deleting teacher:', err);
            return res.status(500).json({ error: 'Error deleting teacher' });
        }
        resequenceIDs('teacher', res, 'Teacher deleted successfully');
    });
});

const PORT = Number(process.env.PORT || 3500);
app.listen(PORT, () => {
    console.log(`listening on Port ${PORT}`);
});
