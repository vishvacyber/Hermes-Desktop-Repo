export default {
  title: "Инструменты",
  subtitle:
    "Включайте или отключайте наборы инструментов, которые агент может использовать во время диалогов",
  web: {
    label: "Веб-поиск",
    description: "Искать в интернете и извлекать содержимое из URL",
  },
  browser: {
    label: "Браузер",
    description:
      "Открывать страницы, нажимать, вводить текст и взаимодействовать с веб-страницами",
  },
  terminal: {
    label: "Терминал",
    description: "Выполнять shell-команды и скрипты",
  },
  file: {
    label: "Операции с файлами",
    description: "Читать, записывать, искать и управлять файлами",
  },
  code_execution: {
    label: "Выполнение кода",
    description: "Выполнять Python и shell-код напрямую",
  },
  vision: {
    label: "Vision",
    description: "Анализировать изображения и визуальный контент",
  },
  image_gen: {
    label: "Генерация изображений",
    description: "Генерировать изображения с DALL-E и другими моделями",
  },
  tts: {
    label: "Text-to-Speech",
    description: "Преобразовывать текст в озвученную речь",
  },
  skills: {
    label: "Навыки",
    description: "Создавать, управлять и выполнять переиспользуемые навыки",
  },
  memory: {
    label: "Память",
    description: "Сохранять и вспоминать постоянные знания",
  },
  session_search: {
    label: "Поиск по сессиям",
    description: "Искать по прошлым диалогам",
  },
  clarify: {
    label: "Уточняющие вопросы",
    description: "Задавать пользователю уточняющие вопросы при необходимости",
  },
  delegation: {
    label: "Делегирование",
    description: "Запускать субагентов для параллельных задач",
  },
  cronjob: {
    label: "Cron-задачи",
    description: "Создавать и управлять запланированными задачами",
  },
  moa: {
    label: "Mixture of Agents",
    description: "Координировать несколько AI-моделей вместе",
  },
  todo: {
    label: "Планирование задач",
    description: "Создавать и управлять списками задач для сложной работы",
  },
  mcpServers: "MCP-серверы",
  mcpDescription:
    "Серверы Model Context Protocol, настроенные в config.yaml. Управляйте ими через <code>hermes mcp add/remove</code> в терминале.",
  http: "HTTP",
  stdio: "stdio",
  disabled: "отключено",
} as const;
