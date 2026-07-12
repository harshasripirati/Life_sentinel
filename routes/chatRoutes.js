const express = require('express');
const router = express.Router();
const ChatMessage = require('../models/ChatMessage');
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

// Get chatbot response
function getChatbotResponse(message) {
    const msg = message.toLowerCase();
    
    const responses = {
        'fever': '🤒 For fever: Rest well, stay hydrated, take paracetamol if needed. Consult doctor if fever exceeds 102°F for 3 days.',
        'cold': '🤧 For cold: Drink warm water with honey, steam inhalation, rest well.',
        'cough': '💊 For cough: Stay hydrated, use honey in warm water, avoid cold drinks. Consult doctor if persists for more than a week.',
        'headache': '🤕 For headache: Rest in a dark room, stay hydrated, apply cold compress. If severe or recurring, consult a doctor.',
        'bp': '💉 For blood pressure: Reduce salt intake, exercise regularly, manage stress, avoid smoking and alcohol. Normal BP is 120/80.',
        'blood pressure': '💉 For blood pressure: Reduce salt intake, exercise regularly, manage stress. Normal BP is 120/80.',
        'sugar': '🍬 For blood sugar: Control carbohydrate intake, exercise daily, monitor regularly, take medications as prescribed.',
        'diabetes': '🍬 For diabetes: Control carbohydrate intake, exercise daily, monitor blood sugar regularly, and take medications as prescribed.',
        'exercise': '🏃 Recommended exercises: Walking 30 min daily, yoga, stretching, light cardio 5 days/week, strength training twice a week.',
        'diet': '🥗 Healthy diet: Include fruits, vegetables, whole grains, lean proteins. Avoid processed foods, excess sugar, and saturated fats.',
        'sleep': '😴 For good sleep: Adults need 7-8 hours. Maintain regular schedule, avoid screens before bed, create relaxing bedtime routine.',
        'heart': '❤️ For heart health: Normal heartbeat 60-100 bpm. Exercise regularly, avoid smoking, control cholesterol, manage stress.',
        'heartbeat': '❤️ Normal heartbeat is 60-100 bpm. Regular exercise, healthy diet, and stress management help maintain healthy heart rate.',
        'oxygen': '🫁 Normal oxygen level is 95-100%. Practice deep breathing exercises. If below 92%, seek medical attention immediately.',
        'temperature': '🌡️ Normal body temperature is 97°F to 99°F (36.1°C to 37.2°C). Above 100.4°F (38°C) indicates fever.',
        'weight': '⚖️ Maintain healthy weight through balanced diet and regular exercise. BMI between 18.5-24.9 is considered normal.',
        'bmi': '📊 BMI Categories: Underweight (<18.5), Normal (18.5-24.9), Overweight (25-29.9), Obese (≥30).',
        'stress': '🧘 For stress management: Practice meditation, deep breathing, regular exercise, adequate sleep, and take breaks from work.',
        'hydration': '💧 Drink 8-10 glasses of water daily. Increase intake during exercise or hot weather. Proper hydration is essential for health.',
        'vitamin': '🥦 Essential vitamins: Vitamin C (citrus fruits), D (sunlight), B12 (eggs, dairy), A (carrots, spinach).',
        'thank': 'You\'re welcome! 😊 Stay healthy and take care of yourself! Always consult a doctor for serious concerns.',
        'thanks': 'You\'re welcome! 😊 Stay healthy and take care of yourself! Always consult a doctor for serious concerns.',
        'hello': 'Hello! 👋 I\'m your health assistant. How can I help you today? Ask me about fever, BP, sugar, exercise, diet, sleep, or any health concern!',
        'hi': 'Hi there! 👋 I\'m here to help with your health questions. What would you like to know?'
    };
    
    for (const [key, value] of Object.entries(responses)) {
        if (msg.includes(key)) {
            return value;
        }
    }
    
    return '💡 I can help with: fever, cold, cough, headache, BP, sugar/diabetes, exercise, diet, sleep, heart health, oxygen levels, weight, BMI, stress, hydration, and vitamins. Please ask a specific health question!';
}

// @route   POST /api/chat/message
// @desc    Send chat message and get response
// @access  Private
router.post('/message', protect, async (req, res) => {
    try {
        const { message } = req.body;
        
        if (!message) {
            return res.status(400).json({ success: false, message: 'Message is required' });
        }
        
        const response = getChatbotResponse(message);
        
        // Save chat message to database
        const chatMessage = await ChatMessage.create({
            user: req.user._id,
            message: message,
            response: response
        });
        
        res.json({
            success: true,
            data: {
                message: message,
                response: response,
                timestamp: chatMessage.createdAt
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error', error: error.message });
    }
});

// @route   GET /api/chat/history
// @desc    Get user's chat history
// @access  Private
router.get('/history', protect, async (req, res) => {
    try {
        const messages = await ChatMessage.find({ user: req.user._id })
            .sort({ createdAt: -1 })
            .limit(50);
        
        res.json({
            success: true,
            count: messages.length,
            data: messages
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

// @route   DELETE /api/chat/history
// @desc    Clear user's chat history
// @access  Private
router.delete('/history', protect, async (req, res) => {
    try {
        await ChatMessage.deleteMany({ user: req.user._id });
        
        res.json({
            success: true,
            message: 'Chat history cleared successfully'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Server Error' });
    }
});

module.exports = router;