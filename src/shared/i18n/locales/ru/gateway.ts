export default {
  title: "Gateway",
  messagingGateway: "Messaging Gateway",
  platforms: "Платформы",
  status: "Статус",
  running: "Запущен",
  stopped: "Остановлен",
  working: "Выполняется...",
  restart: "Перезапустить",
  restartFailed:
    "Не удалось перезапустить Gateway. Подробности в gateway-stderr.log.",
  startFailed: "Не удалось запустить Gateway.",
  stopFailed: "Не удалось остановить Gateway.",
  startExited: "Gateway был запущен, но снова остановился до готовности.",
  checkLog: "Проверьте лог Gateway:",
  gatewayHint:
    "Подключает Hermes к Telegram, Discord, Slack и другим платформам",
  apiServerKey: {
    title: "API Server Key",
    configured: "Ключ настроен",
    missing: "Ключ отсутствует — без него чат не будет работать.",
    generate: "Сгенерировать ключ",
    regenerating: "Генерация...",
    generateHint:
      "Этот ключ используется Desktop и локальным Gateway. При генерации нового ключа Gateway перезапускается автоматически.",
  },
} as const;
