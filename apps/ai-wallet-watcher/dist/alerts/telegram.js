"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendTelegramAlert = void 0;
const config_1 = require("../config");
const formatter_1 = require("./formatter");
async function sendTelegramAlert(alert) {
    if (!config_1.config.telegramBotToken || !config_1.config.telegramChatId) {
        return false;
    }
    const url = `https://api.telegram.org/bot${config_1.config.telegramBotToken}/sendMessage`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            chat_id: config_1.config.telegramChatId,
            text: (0, formatter_1.formatAlertText)(alert),
            disable_web_page_preview: true
        })
    });
    return response.ok;
}
exports.sendTelegramAlert = sendTelegramAlert;
