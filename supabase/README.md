# Telegram-бот

[Настройка, регистрация вебхука и команды](../docs/README.md)

- [health](functions/health/index.ts) отвечает HTTP 200 и `{"status":"ok"}` без авторизации и внешних запросов.
- [set-webhook](functions/set-webhook/index.ts) регистрирует публичный адрес в Telegram.
- [telegram-webhook](functions/telegram-webhook/index.ts) проверяет секрет и обрабатывает сообщения.
- [src](src/) содержит сценарии команд, форматирование ответов и интеграции с API.

[Общие типы команд](src/command-types.ts) используют адаптеры и презентеры погоды и шуток. В сообщениях о неизвестном городе или категории [презентеры](src/presentation/) сокращают длинный ввод, сохраняя подсказку. Проверить эти случаи можно из корня проекта командой `deno test --no-lock tests`.

Переменные окружения читает [config.ts](src/config.ts). Локальные секреты храните в `functions/.env` вне Git.
