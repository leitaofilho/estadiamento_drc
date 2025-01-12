// src/app/utils/debug.ts

export const debugLog = (component: string, message: string, data?: any) => {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${component}] ${message}`;

    if (data) {
        console.log(logMessage, data);
        // Também vamos salvar no localStorage para debug persistente
        const logs = JSON.parse(localStorage.getItem('debug_logs') || '[]');
        logs.push({ timestamp, component, message, data: JSON.stringify(data) });
        localStorage.setItem('debug_logs', JSON.stringify(logs.slice(-50))); // Mantém os últimos 50 logs
    } else {
        console.log(logMessage);
    }
};

export const clearDebugLogs = () => {
    localStorage.removeItem('debug_logs');
};

export const getDebugLogs = () => {
    return JSON.parse(localStorage.getItem('debug_logs') || '[]');
};