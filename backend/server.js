// backend/server.js
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const fs = require('fs');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Setup local JSON file path for database fallback
const dbPath = path.join(__dirname, 'db.json');

// Make sure local db.json exists with empty arrays
if (!fs.existsSync(dbPath)) {
  fs.writeFileSync(dbPath, JSON.stringify({ users: [], courses: [] }, null, 2));
}

// Helpers to load and save local database file
function loadLocalDb() {
  try {
    return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  } catch (err) {
    return { users: [], courses: [] };
  }
}

function saveLocalDb(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

// Flag for mock database mode
let useMockDb = false;

// Connect to MongoDB (fails fast in 2 seconds if not running)
async function connectToDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/course_portal';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000
    });
    console.log('MongoDB connected successfully!');
    useMockDb = false;
  } catch (err) {
    console.log('MongoDB not running, using local db.json database.');
    useMockDb = true;
  }
}

// Define mongoose schemas for MongoDB mode
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true }
});

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  description: { type: String },
  credits: { type: Number, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
});

const User = mongoose.model('User', userSchema);
const Course = mongoose.model('Course', courseSchema);

// Middlewares
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple cookie session middleware (memory store is fine for student demo)
app.use(session({
  secret: process.env.SESSION_SECRET || 'student_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 } // 24 hours
}));

// Auth checking helper
function checkAuth(req, res, next) {
  if (req.session && req.session.userId) {
    return next();
  }
  res.status(401).json({ error: 'You must be logged in' });
}

// ================= AUTH ROUTES =================

// Register Route
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  console.log('Register request for:', email);

  // Validation checks
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'All fields are required!' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long!' });
  }

  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const exists = db.users.find(u => u.email === email.toLowerCase());
      if (exists) return res.status(400).json({ error: 'User already exists with this email!' });

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const newUser = {
        _id: 'user_' + Math.random().toString(36).substring(2, 9),
        name,
        email: email.toLowerCase(),
        password: hashedPassword
      };

      db.users.push(newUser);
      saveLocalDb(db);

      req.session.userId = newUser._id;
      res.status(201).json({ message: 'Registration successful!', user: { id: newUser._id, name: newUser.name } });
    } else {
      const exists = await User.findOne({ email: email.toLowerCase() });
      if (exists) return res.status(400).json({ error: 'User already exists with this email!' });

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const user = await User.create({ name, email: email.toLowerCase(), password: hashedPassword });
      req.session.userId = user._id;
      res.status(201).json({ message: 'Registration successful!', user: { id: user._id, name: user.name } });
    }
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to register. Server error.' });
  }
});

// Login Route
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  console.log('Login request for:', email);

  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter email and password!' });
  }

  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const user = db.users.find(u => u.email === email.toLowerCase());
      if (!user) return res.status(400).json({ error: 'Invalid email or password!' });

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return res.status(400).json({ error: 'Invalid email or password!' });

      req.session.userId = user._id;
      res.json({ message: 'Logged in successfully!', user: { id: user._id, name: user.name } });
    } else {
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) return res.status(400).json({ error: 'Invalid email or password!' });

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return res.status(400).json({ error: 'Invalid email or password!' });

      req.session.userId = user._id;
      res.json({ message: 'Logged in successfully!', user: { id: user._id, name: user.name } });
    }
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server login error.' });
  }
});

// Logout Route
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ error: 'Logout failed' });
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out successfully!' });
  });
});

// Get Session User Route
app.get('/api/auth/me', async (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in' });

  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const user = db.users.find(u => u._id === req.session.userId);
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user: { _id: user._id, name: user.name, email: user.email } });
    } else {
      const user = await User.findById(req.session.userId).select('-password');
      if (!user) return res.status(404).json({ error: 'User not found' });
      res.json({ user });
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching user details' });
  }
});


// ================= COURSE ROUTES =================

// Get all courses
app.get('/api/courses', checkAuth, async (req, res) => {
  try {
    if (useMockDb) {
      const db = loadLocalDb();
      // populate createdBy name and email
      const populated = db.courses.map(course => {
        const creator = db.users.find(u => u._id === course.createdBy);
        return {
          ...course,
          createdBy: creator ? { _id: creator._id, name: creator.name, email: creator.email } : { name: 'Unknown' }
        };
      });
      res.json(populated);
    } else {
      const courses = await Course.find().populate('createdBy', 'name email');
      res.json(courses);
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching courses' });
  }
});

// Get single course details
app.get('/api/courses/:id', checkAuth, async (req, res) => {
  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const course = db.courses.find(c => c._id === req.params.id);
      if (!course) return res.status(404).json({ error: 'Course not found' });
      const creator = db.users.find(u => u._id === course.createdBy);
      res.json({
        ...course,
        createdBy: creator ? { _id: creator._id, name: creator.name, email: creator.email } : { name: 'Unknown' }
      });
    } else {
      const course = await Course.findById(req.params.id).populate('createdBy', 'name email');
      if (!course) return res.status(404).json({ error: 'Course not found' });
      res.json(course);
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error fetching course' });
  }
});

// Create new course
app.post('/api/courses', checkAuth, async (req, res) => {
  const { title, code, description, credits } = req.body;

  // Manual student-like validations
  if (!title || !code || !credits) {
    return res.status(400).json({ error: 'Title, Code and Credits are required fields!' });
  }
  if (title.length < 3) {
    return res.status(400).json({ error: 'Course Title must be at least 3 characters long!' });
  }
  if (code.length < 3) {
    return res.status(400).json({ error: 'Course Code must be at least 3 characters long!' });
  }
  const parsedCredits = parseInt(credits, 10);
  if (isNaN(parsedCredits) || parsedCredits < 1 || parsedCredits > 6) {
    return res.status(400).json({ error: 'Credits must be a number between 1 and 6!' });
  }

  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const exists = db.courses.find(c => c.code === code.toUpperCase());
      if (exists) return res.status(400).json({ error: 'Course code already exists!' });

      const newCourse = {
        _id: 'course_' + Math.random().toString(36).substring(2, 9),
        title,
        code: code.toUpperCase(),
        description: description || '',
        credits: parsedCredits,
        createdBy: req.session.userId,
        createdAt: new Date().toISOString()
      };

      db.courses.push(newCourse);
      saveLocalDb(db);
      res.status(201).json(newCourse);
    } else {
      const exists = await Course.findOne({ code: code.toUpperCase() });
      if (exists) return res.status(400).json({ error: 'Course code already exists!' });

      const newCourse = await Course.create({
        title,
        code: code.toUpperCase(),
        description: description || '',
        credits: parsedCredits,
        createdBy: req.session.userId
      });
      res.status(201).json(newCourse);
    }
  } catch (err) {
    console.error('Create course error:', err);
    res.status(500).json({ error: 'Failed to create course. Server error.' });
  }
});

// Update a course
app.put('/api/courses/:id', checkAuth, async (req, res) => {
  const { title, code, description, credits } = req.body;

  if (!title || !code || !credits) {
    return res.status(400).json({ error: 'Title, Code and Credits are required fields!' });
  }
  const parsedCredits = parseInt(credits, 10);
  if (isNaN(parsedCredits) || parsedCredits < 1 || parsedCredits > 6) {
    return res.status(400).json({ error: 'Credits must be a number between 1 and 6!' });
  }

  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const index = db.courses.findIndex(c => c._id === req.params.id);
      if (index === -1) return res.status(404).json({ error: 'Course not found' });

      const course = db.courses[index];
      // Check course ownership
      if (course.createdBy !== req.session.userId) {
        return res.status(403).json({ error: 'Not authorized to edit this course!' });
      }

      // Check code conflict
      const codeConflict = db.courses.find(c => c.code === code.toUpperCase() && c._id !== req.params.id);
      if (codeConflict) return res.status(400).json({ error: 'Course code already exists!' });

      course.title = title;
      course.code = code.toUpperCase();
      course.description = description || '';
      course.credits = parsedCredits;

      db.courses[index] = course;
      saveLocalDb(db);
      res.json(course);
    } else {
      const course = await Course.findById(req.params.id);
      if (!course) return res.status(404).json({ error: 'Course not found' });

      if (course.createdBy.toString() !== req.session.userId) {
        return res.status(403).json({ error: 'Not authorized to edit this course!' });
      }

      const codeConflict = await Course.findOne({ code: code.toUpperCase(), _id: { $ne: req.params.id } });
      if (codeConflict) return res.status(400).json({ error: 'Course code already exists!' });

      course.title = title;
      course.code = code.toUpperCase();
      course.description = description || '';
      course.credits = parsedCredits;

      await course.save();
      res.json(course);
    }
  } catch (err) {
    console.error('Update course error:', err);
    res.status(500).json({ error: 'Failed to update course. Server error.' });
  }
});

// Delete a course
app.delete('/api/courses/:id', checkAuth, async (req, res) => {
  try {
    if (useMockDb) {
      const db = loadLocalDb();
      const index = db.courses.findIndex(c => c._id === req.params.id);
      if (index === -1) return res.status(404).json({ error: 'Course not found' });

      const course = db.courses[index];
      if (course.createdBy !== req.session.userId) {
        return res.status(403).json({ error: 'Not authorized to delete this course!' });
      }

      db.courses.splice(index, 1);
      saveLocalDb(db);
      res.json({ message: 'Course deleted successfully!' });
    } else {
      const course = await Course.findById(req.params.id);
      if (!course) return res.status(404).json({ error: 'Course not found' });

      if (course.createdBy.toString() !== req.session.userId) {
        return res.status(403).json({ error: 'Not authorized to delete this course!' });
      }

      await Course.deleteOne({ _id: req.params.id });
      res.json({ message: 'Course deleted successfully!' });
    }
  } catch (err) {
    console.error('Delete course error:', err);
    res.status(500).json({ error: 'Failed to delete course. Server error.' });
  }
});

// Serve frontend static folder
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Return SPA fallback for index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

// Start backend
async function startServer() {
  await connectToDatabase();
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer();
