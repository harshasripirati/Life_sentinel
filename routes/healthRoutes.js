const express = require('express');
const router = express.Router();
const HealthRecord = require('../models/HealthRecord');
const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Middleware to verify token
const protect = async (req, res, next) => {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        try {
            token = req.headers.authorization.split(' ')[1];
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.user = await User.findById(decoded.id).select('-password');
            next();
        } catch (error) {
            console.error(error);
            res.status(401).json({ success: false, message: 'Not authorized' });
        }
    }
    
    if (!token) {
        res.status(401).json({ success: false, message: 'Not authorized' });
    }
};

// @route   POST /api/health/analyze
// @desc    Save health analysis
// @access  Private
router.post('/analyze', protect, async (req, res) => {
    try {
        const healthData = req.body;
        
        // Calculate risk level
        let riskLevel = 'Low';
        let doctorRecommended = 'General Physician';
        const suggestions = [];
        
        if (healthData.temperature > 38 || healthData.heartbeat > 100 || 
            healthData.oxygen < 92 || healthData.sugar > 140) {
            riskLevel = 'Critical';
            doctorRecommended = 'Cardiologist / Endocrinologist';
            suggestions.push('⚠️ Immediate medical attention recommended');
        } else if (healthData.temperature > 37 || healthData.heartbeat > 90 || 
                   healthData.sugar > 120) {
            riskLevel = 'Medium';
            doctorRecommended = 'Physician / Dietitian';
            suggestions.push('📋 Schedule a checkup soon');
        } else {
            suggestions.push('✅ You are doing great! Keep maintaining healthy habits');
        }
        
        // Add specific suggestions
        if (healthData.temperature > 37) suggestions.push('💧 Stay hydrated and take rest');
        if (healthData.heartbeat > 90) suggestions.push('🧘 Practice deep breathing exercises');
        if (healthData.oxygen < 95) suggestions.push('🌬️ Do breathing exercises regularly');
        if (healthData.sugar > 120) suggestions.push('🍎 Reduce sugar intake');
        if (healthData.sleepHours < 6) suggestions.push('😴 Try to get 7-8 hours of sleep');
        
        const healthRecord = await HealthRecord.create({
            user: req.user._id,
            healthData: healthData,
            analysis: {
                riskLevel: riskLevel,
                doctorRecommended: doctorRecommended,
                suggestions: suggestions
            }
        });
        
        res.status(201).json({
            success: true,
            data: healthRecord
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});

// @route   GET /api/health/history
// @desc    Get user's health history
// @access  Private
router.get('/history', protect, async (req, res) => {
    try {
        const records = await HealthRecord.find({ user: req.user._id })
            .sort({ createdAt: -1 })
            .limit(10);
        
        res.json({
            success: true,
            count: records.length,
            data: records
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// @route   GET /api/health/latest
// @desc    Get user's latest health record
// @access  Private
router.get('/latest', protect, async (req, res) => {
    try {
        const latestRecord = await HealthRecord.findOne({ user: req.user._id })
            .sort({ createdAt: -1 });
        
        if (!latestRecord) {
            return res.status(404).json({ 
                success: false, 
                message: 'No health records found' 
            });
        }
        
        res.json({
            success: true,
            data: latestRecord
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// @route   GET /api/health/stats
// @desc    Get user's health statistics
// @access  Private
router.get('/stats', protect, async (req, res) => {
    try {
        const records = await HealthRecord.find({ user: req.user._id });
        
        if (records.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'No health records found' 
            });
        }
        
        const stats = {
            totalChecks: records.length,
            averageBMI: 0,
            averageHeartbeat: 0,
            averageOxygen: 0,
            riskDistribution: { Low: 0, Medium: 0, Critical: 0 },
            lastCheck: records[0]?.createdAt || null
        };
        
        let totalBMI = 0;
        let totalHeartbeat = 0;
        let totalOxygen = 0;
        
        records.forEach(record => {
            totalBMI += record.analysis.bmi || 0;
            totalHeartbeat += record.healthData.heartbeat || 0;
            totalOxygen += record.healthData.oxygen || 0;
            stats.riskDistribution[record.analysis.riskLevel]++;
        });
        
        stats.averageBMI = parseFloat((totalBMI / records.length).toFixed(1));
        stats.averageHeartbeat = Math.round(totalHeartbeat / records.length);
        stats.averageOxygen = Math.round(totalOxygen / records.length);
        
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// @route   DELETE /api/health/:id
// @desc    Delete a health record
// @access  Private
router.delete('/:id', protect, async (req, res) => {
    try {
        const record = await HealthRecord.findById(req.params.id);
        
        if (!record) {
            return res.status(404).json({ success: false, message: 'Record not found' });
        }
        
        // Check if user owns the record
        if (record.user.toString() !== req.user._id.toString()) {
            return res.status(401).json({ success: false, message: 'Not authorized' });
        }
        
        await record.deleteOne();
        
        res.json({
            success: true,
            message: 'Health record deleted successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

module.exports = router;