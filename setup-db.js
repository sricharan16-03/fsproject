const mysql = require('mysql2/promise');

async function setupDatabase() {
    try {
        const connection = await mysql.createConnection({
            host: 'localhost',
            user: 'root',
            password: 'charan'
        });

        console.log('Connected to MySQL server.');

        await connection.query('CREATE DATABASE IF NOT EXISTS quiz_engine_db;');
        console.log('Database created or already exists.');

        await connection.query('USE quiz_engine_db;');

        await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(50) NOT NULL UNIQUE,
          password VARCHAR(255) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);
        console.log('Users table created.');

        await connection.query(`
      CREATE TABLE IF NOT EXISTS questions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          question_text TEXT NOT NULL,
          option_a VARCHAR(255) NOT NULL,
          option_b VARCHAR(255) NOT NULL,
          option_c VARCHAR(255) NOT NULL,
          option_d VARCHAR(255) NOT NULL,
          correct_option CHAR(1) NOT NULL
      );
    `);
        console.log('Questions table created.');

        // Force re-insertion to ensure we have all 10
        await connection.query('TRUNCATE TABLE questions');
        await connection.query(`
      INSERT INTO questions (id, question_text, option_a, option_b, option_c, option_d, correct_option) VALUES
      (1, 'What does HTML stand for?', 'Hyper Text Markup Language', 'High Text Markup Language', 'Hyper Tabular Markup Language', 'None of these', 'A'),
      (2, 'Which language is used for styling web pages?', 'HTML', 'JQuery', 'CSS', 'XML', 'C'),
      (3, 'Which of the following is NOT a JavaScript framework?', 'React', 'Angular', 'Django', 'Vue', 'C'),
      (4, 'The core of Node.js is primarily written in which language?', 'Java', 'JavaScript', 'C++', 'C', 'C'),
      (5, 'PDFKit is used for?', 'Image Processing', 'PDF Generation', 'Video Editing', 'Audio Compression', 'B'),
      (6, 'Which HTML tag is used to define an internal style sheet?', '<script>', '<style>', '<css>', '<link>', 'B'),
      (7, 'Which property is used to change the background color?', 'color', 'bgcolor', 'background-color', 'background', 'C'),
      (8, 'Inside which HTML element do we put the JavaScript?', '<js>', '<scripting>', '<script>', '<javascript>', 'C'),
      (9, 'How do you create a function in JavaScript?', 'function:myFunction()', 'function myFunction()', 'function = myFunction()', 'new function()', 'B'),
      (10, 'How to write an IF statement in JavaScript?', 'if i = 5 then', 'if i == 5 then', 'if (i == 5)', 'if i = 5', 'C');
    `);
        console.log('10 questions inserted/updated.');

        console.log('Database setup complete.');
        await connection.end();
    } catch (error) {
        console.error('Error setting up database:', error);
    }
}

setupDatabase();
