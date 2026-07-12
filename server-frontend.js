const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection
const MONGODB_URI = 'mongodb://localhost:27017/life_sentinel';

mongoose.connect(MONGODB_URI)
.then(() => {
    console.log('✅ MongoDB Connected Successfully!');
})
.catch(err => {
    console.error('❌ MongoDB Connection Error:', err);
});

// ========== SCHEMAS ==========
const userSchema = new mongoose.Schema({
    name: String,
    age: Number,
    village: String,
    phone: { type: String, unique: true },
    password: String,
    createdAt: { type: Date, default: Date.now }
});

const healthRecordSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    healthData: Object,
    analysis: Object,
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const HealthRecord = mongoose.model('HealthRecord', healthRecordSchema);

// ========== HELPERS ==========
const generateToken = (id) => {
    return jwt.sign({ id }, 'secret_key', { expiresIn: '30d' });
};

// ========== API ROUTES ==========

// REGISTER
app.post('/api/users/register', async (req, res) => {
    try {
        console.log('Register request received:', req.body);
        
        const { name, age, village, phone, password } = req.body;
        
        // Validation
        if (!name || !age || !village || !phone || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'All fields are required' 
            });
        }
        
        // Check if user exists
        const existingUser = await User.findOne({ phone });
        if (existingUser) {
            return res.status(400).json({ 
                success: false, 
                message: 'User already exists with this phone number' 
            });
        }
        
        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        // Create user
        const user = await User.create({
            name,
            age,
            village,
            phone,
            password: hashedPassword
        });
        
        const token = generateToken(user._id);
        
        res.status(201).json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                age: user.age,
                village: user.village,
                phone: user.phone
            }
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Server error' 
        });
    }
});

// LOGIN
app.post('/api/users/login', async (req, res) => {
    try {
        console.log('Login request received:', req.body);
        
        const { phone, password } = req.body;
        
        if (!phone || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Phone and password required' 
            });
        }
        
        const user = await User.findOne({ phone });
        if (!user) {
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid credentials' 
            });
        }
        
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ 
                success: false, 
                message: 'Invalid credentials' 
            });
        }
        
        const token = generateToken(user._id);
        
        res.json({
            success: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                age: user.age,
                village: user.village,
                phone: user.phone
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Server error' 
        });
    }
});

// GET PROFILE
app.get('/api/users/profile', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                message: 'No token provided' 
            });
        }
        
        const decoded = jwt.verify(token, 'secret_key');
        const user = await User.findById(decoded.id).select('-password');
        
        if (!user) {
            return res.status(404).json({ 
                success: false, 
                message: 'User not found' 
            });
        }
        
        res.json({ success: true, user });
    } catch (error) {
        console.error('Profile error:', error);
        res.status(401).json({ 
            success: false, 
            message: 'Invalid token' 
        });
    }
});

// ANALYZE HEALTH
app.post('/api/health/analyze', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                message: 'No token provided' 
            });
        }
        
        const decoded = jwt.verify(token, 'secret_key');
        const healthData = req.body;
        
        // Calculate BMI
        const heightM = healthData.height / 100;
        const bmi = (healthData.weight / (heightM * heightM)).toFixed(1);
        
        // Determine risk level
        let riskLevel = 'Low';
        if (healthData.temperature > 38 || healthData.heartbeat > 100 || 
            healthData.oxygen < 92 || healthData.sugar > 140) {
            riskLevel = 'Critical';
        } else if (healthData.temperature > 37 || healthData.heartbeat > 90 || 
                   healthData.sugar > 120) {
            riskLevel = 'Medium';
        }
        
        const healthRecord = await HealthRecord.create({
            user: decoded.id,
            healthData: healthData,
            analysis: {
                bmi: parseFloat(bmi),
                riskLevel: riskLevel,
                suggestions: []
            }
        });
        
        res.status(201).json({ 
            success: true, 
            data: healthRecord 
        });
    } catch (error) {
        console.error('Health analyze error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Server error' 
        });
    }
});

// GET HISTORY
app.get('/api/health/history', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                message: 'No token provided' 
            });
        }
        
        const decoded = jwt.verify(token, 'secret_key');
        const records = await HealthRecord.find({ user: decoded.id })
            .sort({ createdAt: -1 })
            .limit(10);
        
        res.json({ 
            success: true, 
            data: records 
        });
    } catch (error) {
        console.error('History error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Server error' 
        });
    }
});

// GET STATS
app.get('/api/health/stats', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                message: 'No token provided' 
            });
        }
        
        const decoded = jwt.verify(token, 'secret_key');
        const records = await HealthRecord.find({ user: decoded.id });
        
        const stats = {
            totalChecks: records.length,
            averageBMI: 0,
            riskDistribution: { Low: 0, Medium: 0, Critical: 0 }
        };
        
        let totalBMI = 0;
        records.forEach(record => {
            totalBMI += record.analysis?.bmi || 0;
            stats.riskDistribution[record.analysis?.riskLevel || 'Low']++;
        });
        
        stats.averageBMI = records.length > 0 ? (totalBMI / records.length).toFixed(1) : 0;
        
        res.json({ 
            success: true, 
            data: stats 
        });
    } catch (error) {
        console.error('Stats error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Server error' 
        });
    }
});

// TEST ROUTE
app.get('/api/test', (req, res) => {
    res.json({ message: 'API is working!' });
});

// SERVE FRONTEND
app.use(express.static(path.join(__dirname, 'public')));

// ALL OTHER ROUTES - Serve index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// START SERVER
const PORT = 5001;
app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📍 Frontend: http://localhost:${PORT}`);
    console.log(`📍 API Test: http://localhost:${PORT}/api/test\n`);
});