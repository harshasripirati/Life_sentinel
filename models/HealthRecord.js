const mongoose = require('mongoose');

const healthRecordSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  weight: { type: Number, required: true },
  height: { type: Number, required: true },
  bmi: { type: Number },
  temperature: { type: Number, required: true },
  heartbeat: { type: Number, required: true },
  oxygen: { type: Number, required: true, min: 0, max: 100 },
  bp: { type: String, required: true },
  sugar: { type: Number, required: true },
  sleepHours: { type: Number, required: true, min: 0, max: 24 },
  foodType: { type: String, enum: ['Veg', 'NonVeg'], required: true },
  disease: { type: String, default: 'General' },
  riskLevel: { type: String, enum: ['Low', 'Medium', 'Critical'], default: 'Low' },
  doctorRecommended: { type: String },
  suggestions: { type: [String] },
  imageUrl: { type: String },
  createdAt: { type: Date, default: Date.now }
});

healthRecordSchema.pre('save', function(next) {
  const heightInMeters = this.height / 100;
  this.bmi = parseFloat((this.weight / (heightInMeters * heightInMeters)).toFixed(1));
  
  if (this.temperature > 38 || this.heartbeat > 100 || this.oxygen < 92 || this.sugar > 140) {
    this.riskLevel = 'Critical';
    this.doctorRecommended = 'Cardiologist / Endocrinologist';
  } else if (this.temperature > 37 || this.heartbeat > 90 || this.sugar > 120) {
    this.riskLevel = 'Medium';
    this.doctorRecommended = 'Physician / Dietitian';
  } else {
    this.riskLevel = 'Low';
    this.doctorRecommended = 'General Physician';
  }
  
  next();
});

module.exports = mongoose.model('HealthRecord', healthRecordSchema);