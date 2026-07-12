const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/life_sentinel';

mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => {
    console.log('✅ MongoDB Connected Successfully!');
    console.log(`📊 Database: life_sentinel`);
    console.log(`📍 MongoDB URI: ${MONGODB_URI}`);
})
.catch(err => {
    console.error('❌ MongoDB Connection Error:', err);
    process.exit(1);
});

// Routes
const userRoutes = require('./routes/userRoutes');
const healthRoutes = require('./routes/healthRoutes');
const chatRoutes = require('./routes/chatRoutes');

app.use('/api/users', userRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/chat', chatRoutes);

// Test route
app.get('/', (req, res) => {
    res.json({ 
        message: 'Life Sentinel API is running!',
        status: 'healthy',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        endpoints: {
            register: 'POST /api/users/register',
            login: 'POST /api/users/login',
            profile: 'GET /api/users/profile',
            analyze: 'POST /api/health/analyze',
            history: 'GET /api/health/history',
            stats: 'GET /api/health/stats',
            chat: 'POST /api/chat/message'
        }
    });
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});