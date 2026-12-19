# Telegram-бот на Supabase Edge Functions

Бот отвечает на команды в чате. Две функции на TypeScript работают независимо. [set-webhook](../supabase/functions/set-webhook/index.ts) сообщает Telegram адрес доставки. [telegram-webhook](../supabase/functions/telegram-webhook/index.ts) принимает обновления и запускает команды. Регистрация не выполняется при запуске обработчика.

## Настройка

[Конфигурация](../supabase/src/config.ts) читает переменные окружения. Для локальной работы используйте игнорируемый Git файл `supabase/functions/.env`, для развёрнутых функций задайте значения в секретах проекта.

| Переменная | Назначение |
|---|---|
| `PUBLIC_URL` | Публичный HTTPS-адрес проекта или туннеля, например `https://<project-ref>.supabase.co`. Нужен при регистрации. Путь заменяется на `/functions/v1/telegram-webhook`. |
| `TELEGRAM_BOT_TOKEN` | Токен бота для вызовов Bot API. При пустом значении код использует `TELEGRAM_TOKEN`. |
| `TELEGRAM_WEBHOOK_SECRET` | Общий секрет регистрации и приёма обновлений. От 1 до 256 латинских букв, цифр, символов `_` или `-`. |
| `WEATHER_API_KEY` | Ключ WeatherAPI для `/weather`. Без него остальные команды работают. |

## Локальная разработка с Supabase и Cloudflare Tunnel

[Схема локального окружения](c4/deployment-development.puml) показывает путь сообщения от Telegram до локальной функции. Для проверки бота в Telegram понадобятся два терминала и доступ в интернет.

### 1. Подготовьте Mac

Проверьте установленные инструменты. Команды запуска ниже рассчитаны на Supabase CLI 3.7.0 и [конфигурацию проекта](../supabase/config.jsonc).

```sh
docker --version
supabase --version
cloudflared --version
curl --version
openssl version
```

Если какой-то программы нет, выполните только соответствующую команду через [Homebrew](https://brew.sh/). В macOS уже есть curl и openssl.

```sh
brew install --cask docker-desktop
brew install supabase/tap/supabase
brew install cloudflared
```

Откройте Docker Desktop, завершите первоначальную настройку и дождитесь запуска движка. В терминале 2 перейдите в корень репозитория и проверьте соединение с Docker.

```sh
cd ~/Web/03-supabase
docker info
```

Если проект лежит в другом каталоге, замените путь. Если этот проект уже запущен с полным набором сервисов, выполните `supabase stop` перед повторным запуском. Облачный проект Supabase, отдельная установка PostgreSQL, Deno, Node.js и собственный Dockerfile для этого сценария не нужны.

Создайте тестового бота через команду `/newbot` в [@BotFather](https://t.me/BotFather) или используйте существующего тестового бота. Сохраните токен для шага 3. Регистрация [вебхука](https://core.telegram.org/bots/api#setwebhook) заменит прежний адрес доставки для этого токена.

### 2. Терминал 1 — запустите временный туннель

[Quick Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) даёт временный публичный HTTPS-адрес. Команда ниже открывает **весь локальный шлюз**, включая `set-webhook` без авторизации. Используйте её только для короткой проверки с тестовым ботом и остановите туннель сразу после проверки. Для постоянного доступа разрешите извне только путь `/functions/v1/telegram-webhook`.

```sh
cloudflared tunnel --url http://127.0.0.1:54321
```

Скопируйте адрес вида `https://example.trycloudflare.com`. Оставьте процесс запущенным. До запуска Supabase по этому адресу возможен ответ 502.

### 3. Терминал 2 — заполните окружение

Из корня проекта создайте локальный файл из [шаблона](../supabase/functions/.env.example). Параметр `-n` сохраняет существующий файл. Последняя команда генерирует случайный секрет.

```sh
cp -n supabase/functions/.env.example supabase/functions/.env
chmod 600 supabase/functions/.env
openssl rand -hex 32
```

Откройте `supabase/functions/.env` в редакторе и заполните три строки. Если переносите настройки из корневого шаблона, значение `TELEGRAM_TOKEN` можно использовать как `TELEGRAM_BOT_TOKEN`. Переменная `PORT` не нужна, порт шлюза задан в `supabase/config.jsonc`.

- В `PUBLIC_URL` вставьте HTTPS-адрес из терминала 1 без пути. Функция регистрации добавит путь сама.
- В `TELEGRAM_BOT_TOKEN` вставьте токен от BotFather.
- В `TELEGRAM_WEBHOOK_SECRET` вставьте вывод OpenSSL. Этот секрет достаточно создать один раз.

Сохраните файл. Git игнорирует его. Для проверки через `/start` ключ погоды не нужен. Для `/weather` раскомментируйте `WEATHER_API_KEY` и укажите ключ [WeatherAPI](https://www.weatherapi.com/).

### 4. Терминал 2 — запустите бота со Studio и логами

```sh
supabase start -x gotrue,realtime,storage-api,imgproxy,mailpit,postgrest,supavisor
docker ps --filter name=03-supabase --format '{{.Names}}  {{.Status}}'
```

Ожидаются семь контейнеров. PostgreSQL (`db`) нужен локальному стеку CLI, Kong (`kong`) принимает запросы на порту 54321, Edge Runtime (`edge_runtime`) выполняет обе функции. [Studio](http://127.0.0.1:54323) предоставляет панель управления, а [postgres-meta](https://github.com/supabase/supabase/blob/master/docker/CONFIG.md) позволяет ей читать структуру базы. Vector собирает логи и передаёт их в Logflare (`analytics`). После проверки бота откройте в Studio раздел Logs и выберите Edge Functions.

При первом запуске дождитесь загрузки образов. [Supabase CLI загружает окружение функций при старте](https://supabase.com/docs/guides/functions/secrets), поэтому отдельно запускать `supabase functions serve` не требуется.

Проверьте обработчик без отправки сообщения в Telegram.

```sh
curl -i -X POST http://127.0.0.1:54321/functions/v1/telegram-webhook
```

Ожидается **403 Forbidden**. Запрос специально отправлен без секретного заголовка. Ответ 503 с текстом `Webhook unavailable` означает, что функция не получила токен или корректный секрет. Проверьте файл и перезапустите стек.

### 5. Терминал 2 — зарегистрируйте адрес и проверьте ответ

```sh
curl -fsS -X POST http://127.0.0.1:54321/functions/v1/set-webhook
```

Убедитесь, что `result.ok` равен `true`, а `webhook` содержит текущий адрес туннеля с путём `/functions/v1/telegram-webhook`. Отправьте тестовому боту `/start` в личном чате. Ответ бота подтверждает, что работают и доставка обновлений, и отправка сообщений.

Если регистрация завершилась ошибкой, проверьте токен и доступность адреса туннеля. Для просмотра ошибок функций выполните в терминале 2 команду ниже. Ctrl+C завершит просмотр логов.

```sh
docker logs --tail 50 -f supabase_edge_runtime_03-supabase
```

### Остановка и повторный запуск

Остановите туннель в терминале 1 сочетанием Ctrl+C. В терминале 2 остановите локальный стек.

```sh
supabase stop
```

При следующем запуске получите новый адрес туннеля, обновите только `PUBLIC_URL` в существующем файле и повторите шаги 4 и 5. Если меняете окружение при работающем стеке, сначала остановите его через `supabase stop`. Остановка локальных процессов сохраняет регистрацию вебхука в Telegram.

## Регистрация и проверка в облачном проекте Supabase

1. Разверните обе функции в одном проекте с настройками из [config.jsonc](../supabase/config.jsonc).
2. Убедитесь, что адрес обработчика доступен. Для регистрации выполните команду ниже, задав в терминале тот же `PUBLIC_URL`, что и в окружении функции.
3. Проверьте поля `webhook` и `result.ok` в ответе. Отправьте боту `/start` и проверьте приветствие. Повторите регистрацию при смене адреса или секрета.

```sh
curl -fsS -X POST "${PUBLIC_URL%/}/functions/v1/set-webhook"
```

**Регистрация публична.** Обе функции используют `withSupabase({ auth: "none" })` и `verify_jwt: false`. У `set-webhook` нет проверки вызывающего или ограничения на однократный запуск. Любой, кто знает адрес, может повторить запрос. Адрес назначения берётся из окружения функции. Перед публичной эксплуатацией ограничьте доступ к регистрации.

Функция вызывает только `setWebhook`, передаёт `secret_token`, записывает адрес и результат в журнал и возвращает `{ webhook, result }`. Команды для подсказок заданы в [bot-command-menu.ts](../supabase/src/presentation/bot-command-menu.ts). Вызов `setMyCommands` в этот процесс не входит.

## Приём обновлений

Telegram отправляет `POST /functions/v1/telegram-webhook`. Функция проверяет заголовок `X-Telegram-Bot-Api-Secret-Token` до чтения JSON. Для проверки отказа отправьте запрос без секрета в настроенную функцию. При этом бот не отправит сообщение.

```sh
curl -i -X POST "${PUBLIC_URL%/}/functions/v1/telegram-webhook" -d '{}'
```

| HTTP | Условие |
|---|---|
| 405 | Метод, отличный от POST. Разрешённый метод указан в `Allow`. |
| 503 | Токен бота пуст или секрет в конфигурации отсутствует либо имеет неверный формат. |
| 403 | Секрет в запросе отсутствует или не совпадает. |
| 400 | Некорректный JSON или `update_id` не проходит `Number.isSafeInteger`. |
| 200 | Обновление принято. Ответ содержит `{"ok":true}`. |

Обработчик передаёт в [dispatchCommand](../supabase/src/presentation/telegram-webhook-router.ts) только `message` с целочисленным `chat.id` в безопасном диапазоне и строкой `text`. Стикеры, фото без текстового поля и правки сообщений получают HTTP 200 без ответа в чат.

В Edge Runtime обработчик передаёт задачу в `EdgeRuntime.waitUntil`. HTTP 200 подтверждает приём обновления. Доставка сообщения в чат может завершиться позже. Если фоновая обработка недоступна, функция ждёт завершения задачи. Ошибки фиксируются с идентификатором обновления.

## Команды

| Пример | Действие | Сценарий |
|---|---|---|
| `/start` или `/` | Приветствие с именем, если оно указано, и четыре примера | [Приветствие](use-cases/user/uc-start.puml) |
| `/convert 100 USD EUR` | Сумма, курс и дата по данным Frankfurter | [Конвертация](specs/01-currency-exchange.md) |
| `/weather Минск` | Текущая погода и местное время по данным WeatherAPI | [Погода](specs/02-weather.md) |
| `/joke programming` | Шутка JokeAPI на английском в режиме safe-mode | [Шутки](specs/03-joke.md) |
| `/dog` | Фотография Dog CEO без подписи | [Фото](specs/04-dog.md) |
| `/foo` или обычный текст | Подсказка с четырьмя командами | [Подсказка](use-cases/user/uc-get-command-help.puml) |

Маршрутизатор приводит имя команды к нижнему регистру, допускает суффикс `@имя_бота` и сводит пробельные символы в аргументах к одному пробелу. В личном чате команды `/convert`, `/weather` и `/joke` без аргументов могут добавить кнопку «Заполнить команду». Для ссылки адаптер запрашивает имя бота через `getMe` с тайм-аутом 3 секунды. При ошибке отправляется обычный текст.

## Архитектура и проверка

- [Контекст](c4/context.puml) и [контейнеры](c4/container.puml) показывают внешние сервисы и границы функций.
- [Компоненты](c4/component.puml) показывают путь от обработчика через `presentation`, `application` и `adapters` к Telegram. [Приветствие и подсказка](c4/component-simple-replies.puml) обходятся без запросов к поставщикам данных.
- [Локальная разработка](c4/deployment-development.puml) и [рабочее окружение](c4/deployment-production.puml) используют одни и те же Edge Functions. При разработке входящие запросы проходят через Cloudflare Tunnel.
- [Пример диалога](telegram-dialog.png) иллюстрирует работу в чате.

Из корня репозитория выполните проверку типов и линтер.

```sh
deno check supabase/functions/*/index.ts
deno lint supabase/functions supabase/src
```
