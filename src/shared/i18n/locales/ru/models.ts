export default {
  title: "Модели",
  freeBadge: "(бесплатно)",
  searchPlaceholder: "Поиск моделей...",
  empty: "Моделей пока нет",
  noMatch: "Нет моделей, подходящих под поиск",
  deleteConfirm: "Удалить?",
  displayName: "Отображаемое имя",
  modelId: "Model ID",
  namePlaceholder: "например, Claude Sonnet 4",
  modelIdPlaceholder: "например, anthropic/claude-sonnet-4-20250514",
  baseUrlPlaceholder: "http://localhost:1234/v1",
  subtitle:
    "Управляйте библиотекой моделей. Эти модели появятся в селекторе моделей на странице чата.",
  addModel: "Добавить модель",
  emptyHint:
    "После добавления моделей здесь вы сможете использовать их в селекторе моделей на странице чата. Модели, настроенные в настройках, также будут автоматически добавляться сюда.",
  editModel: "Редактировать модель",
  update: "Обновить",
  deleteModelTitle: "Удалить модель",
  yes: "Да",
  no: "Нет",
  nameRequired: "Требуются имя и Model ID",
  customProviderHint: "Нужно только для кастомных или локальных провайдеров",
  apiKeyLabel: "API Key",
  apiKeyHint:
    "Хранится как переменная окружения. Выбирает подходящий env key по URL или CUSTOM_API_KEY в остальных случаях.",
} as const;
