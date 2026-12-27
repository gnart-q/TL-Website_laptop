// Định tuyến các API Chatbot AI tư vấn laptop (/api/chatbot)

const express = require('express');
const router = express.Router();

const { getSuggestions, askChatbot } = require('../controllers/chatbotController');
const { optionalAuth } = require('../middlewares/authMiddleware');

router.get('/suggestions', getSuggestions);
router.post('/', optionalAuth, askChatbot);

module.exports = router;
