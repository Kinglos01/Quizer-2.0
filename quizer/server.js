require('dotenv').config();
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(cors());

// Serve Static Files (Frontend) this serves index.html and any other assets in the root directory
app.use(express.static(__dirname));

// MongoDB Connection
const uri = process.env.MONGODB_URI || 'mongodb+srv://Kinglos:Kinglos0725@quizcluster.4belbc4.mongodb.net/?appName=QuizCluster';
const client = new MongoClient(uri);

let db;
let users;
let history;

async function connectDB() {
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    db = client.db('quizer_db');
    users = db.collection('users');
    history = db.collection('history');
  } catch (err) {
    console.error('MongoDB connection error:', err);
  }
}
connectDB();

// routes

// Auth: Signup
app.post('/api/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    // Check if exists
    const existing = await users.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      return res.status(400).json({ error: 'Username or Email already exists' });
    }

    const newUser = { username, email, password, createdAt: new Date() };
    const result = await users.insertOne(newUser);
    
    res.json({ _id: result.insertedId, username, email });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Auth: Login
app.post('/api/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    const user = await users.findOne({ 
      $or: [{ email: identifier }, { username: identifier }],
      password: password 
    });
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    res.json({ _id: user._id, username: user.username, email: user.email });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// History: Save Result
app.post('/api/history', async (req, res) => {
  try {
    const { userId, score, total } = req.body;
    await history.insertOne({ 
      userId: new ObjectId(userId), 
      score, 
      total, 
      date: new Date() 
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// History: Get User History
app.get('/api/history/:userId', async (req, res) => {
  try {
    const data = await history.find({ userId: new ObjectId(req.params.userId) }).toArray();
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Leaderboard
app.get('/api/leaderboard', async (req, res) => {
  try {
    const allUsers = await users.find().toArray();
    const rankings = [];

    for (const user of allUsers) {
      const userHistory = await history.find({ userId: user._id }).toArray();
      if (userHistory.length > 0) {
        let bestPct = 0;
        userHistory.forEach(h => {
          const pct = (h.score / h.total) * 100;
          if (pct > bestPct) bestPct = pct;
        });
        rankings.push({
          username: user.username,
          bestPct: Math.round(bestPct),
          quizzes: userHistory.length
        });
      }
    }

    rankings.sort((a, b) => b.bestPct - a.bestPct || b.quizzes - a.quizzes);
    res.json(rankings.slice(0, 10));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Fallback Route: Serve index.html for any other requests
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));