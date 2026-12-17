![Шаблон для Яндекс Игр на Phaser 3.90, TypeScript и Vite](docs/images/cover.svg)

<p align="center">
  <strong>Русский</strong> · <a href="README.en.md">English</a>
  &nbsp; / &nbsp;
  <a href="#быстрый-старт">Быстрый&nbsp;старт</a> ·
  <a href="#сборка-для-яндекс-игр">Сборка&nbsp;для&nbsp;Яндекс&nbsp;Игр</a> ·
  <a href="docs/GUIDE.md">Руководство</a> ·
  <a href="#переход-с-webpack">Переход&nbsp;с&nbsp;Webpack</a>
</p>

**Шаблон для Яндекс Игр на Phaser 3.90.0** с рекламой, облачными сохранениями и меню на 11 языках.
Попробуйте демо — лопните как можно больше шаров за 20 секунд. В конце раунда игра сохранит
рекорд и предложит ещё 10 секунд за просмотр рекламы.

<p align="center">
  <img src="docs/images/ru-menu.jpg" width="32%" alt="Главное меню с выбором языка и настройками">
  <img src="docs/images/game.jpg" width="32%" alt="Игровой раунд с таймером, счётом и цветными шарами">
  <img src="docs/images/ru-result.jpg" width="32%" alt="Новый рекорд и возможность продолжить игру за рекламу">
</p>

## Быстрый старт

Установите [Node.js](https://nodejs.org/) версии **22.12 или новее**. В CI используется Node.js 24.
Все команды выполняются из корня проекта.

```sh
git clone https://github.com/maxmonax/yagames-phaser-template.git my-game
cd my-game
npm ci
npm run dev
```

Откройте [localhost:9100](http://localhost:9100). Для локальной разработки Vite запускает
веб-версию с имитацией рекламы. Можно сразу [начать раунд](http://localhost:9100/?scene=GameScene)
или [открыть панель диагностики](http://localhost:9100/#debug). Она показывает FPS, ошибки,
состояние SDK, язык, паузы, рекламу и синхронизацию прогресса.

Чтобы проверить рекламу без портала, добавьте к адресу `?ads=1` для полного просмотра,
`?ads=skip` для пропуска, `?ads=none` для отсутствия рекламы, `?ads=error` для ошибки или
[`?ads=slow`](http://localhost:9100/?ads=slow#debug) для позднего открытия. Эти режимы работают
только в локальной веб-версии Vite.

## Сборка для Яндекс Игр

```sh
npm run build:yandex
npm run zip -- yandex
```

Загрузите в черновик игры **`dist/<имя>-yandex-<версия>.zip`**. В корне архива уже лежит
`index.html`. Vite подключает `/sdk.js` только в сборке для Яндекса. Команда упаковки проверит
пути к ресурсам, скрипты SDK и отсутствие тестовой рекламы. Перед публикацией пройдите
[чек-лист проверки черновика](docs/YANDEX_RELEASE_CHECKLIST.md).

> [!TIP]
> Для проверки с SDK после сборки выполните `npx @yandex-games/sdk-dev-proxy -p dist/yandex`.
> Сам по себе `npm run dev:yandex` не предоставляет `/sdk.js`. Если SDK недоступен, игра
> запустится в веб-режиме без рекламы. [Как проверить интеграцию](docs/GUIDE.md#yandex-games)

### Что делает интеграция

| Возможность | Поведение в игре |
| --- | --- |
| Загрузка | HTML-экран появляется до запуска Phaser. Игра вызывает `LoadingAPI.ready()` один раз, когда можно играть. Если ресурс не загрузился, появится кнопка повтора. |
| Пауза | Игра учитывает события SDK, рекламу, потерю фокуса и поворот экрана. Управление возвращается, когда сняты все паузы. |
| Реклама | На кнопке видны пометка «Реклама» и бонус. Игра выдаёт награду один раз после подтверждения SDK. Если роликов нет, кнопка показывает время до повтора. |
| Сохранения | У каждого игрока своя локальная копия. Если облако не ответило, игра сохраняет изменения на устройстве. После успешного чтения при следующем запуске она объединит настройки и выберет лучший рекорд. |
| Язык | Меню и заголовок страницы учитывают выбор игрока и язык SDK. Теперь доступны 11 языков, включая турецкий. |
| Таблица лидеров | Чтобы отправлять рекорды, создайте числовую таблицу по убыванию и укажите её техническое имя в [`Config.YANDEX_LEADERBOARD`](src/data/Config.ts). По умолчанию отправка выключена. |

Если SDK отвечает дольше пяти секунд, игра стартует с локальными данными. При позднем
подключении она передаст SDK состояние игры и сохранит текущие язык и хранилище до перезапуска.

Вызовы SDK собраны в [`YandexPlatform.ts`](src/platform/yandex/YandexPlatform.ts).
Пример работы с рекламой, сохранениями и игровыми событиями есть в [`GameScene.ts`](src/scenes/GameScene.ts).

## Как начать свою игру

В свежей копии шаблона один раз выполните команду со своим именем пакета и названием игры.

```sh
npm run init -- my-game "Моя игра"
```

Команда обновит имя пакета, заголовок страницы, ключ сохранений и название в меню на всех
языках. Она создаст README для вашей игры и сохранит инструкции в `TEMPLATE.md` и `TEMPLATE.en.md`.

| Что изменить | Где искать |
| --- | --- |
| Игровой раунд и правила | [`src/scenes/GameScene.ts`](src/scenes/GameScene.ts) и [`src/demo/`](src/demo/) |
| Размер игрового поля и ориентацию | [`src/data/Config.ts`](src/data/Config.ts) |
| Цвета, кнопки и фон | [`src/gui/Theme.ts`](src/gui/Theme.ts) и [`src/styles/main.css`](src/styles/main.css) |
| Тексты и переводы | [`src/locale/`](src/locale/), начиная с [`en.ts`](src/locale/en.ts) |
| Данные игрока | [`src/save/SaveData.ts`](src/save/SaveData.ts) |
| Графику и звук | [`raw-assets/`](raw-assets/) и [`public/assets/`](public/assets/) |

[Как убрать демо](docs/GUIDE.md#replacing-the-demo) · [Адаптивная вёрстка](docs/GUIDE.md#screen-and-layout) · [Работа с атласами](docs/GUIDE.md#assets)

## Другие площадки и проверки

У каждой площадки своя сборка. Игровые сцены у них общие.

| Площадка | Команда | Результат |
| --- | --- | --- |
| Яндекс Игры | `npm run build:yandex` | `dist/yandex/` |
| Веб | `npm run build` | `dist/web/` |
| CrazyGames | `npm run build:crazygames` | `dist/crazygames/` |
| Poki | `npm run build:poki` | `dist/poki/` |

- `npm run check` проверяет типы атласов, TypeScript, ESLint, форматирование и модульные тесты.
- `npm run build:all` собирает все четыре версии. Затем `npm run check:builds` проверяет, что в каждую попал только её адаптер.
- `npm run test:e2e` запускает готовые сборки в Chromium с тестовыми SDK. Перед первым запуском выполните `npx playwright install chromium`.

[Все команды](docs/GUIDE.md#scripts) · [Устройство проекта](docs/GUIDE.md#project-structure) · [Планы и известные ограничения](docs/ROADMAP.md)

## Переход с Webpack

В [предыдущей версии](https://github.com/maxmonax/yagames-phaser-template/tree/5845fbb9e283066505c1a706f240053cdd7ddaea)
проект лежал во вложенной папке. Теперь откройте **корень репозитория** и выполните `npm ci`.
Папку `build/` заменили отдельные каталоги в `dist/`.

| Старая команда | Новая команда |
| --- | --- |
| `npm run dev:open` | `npm run dev -- --open` |
| `npm run build:prod` | `npm run build:yandex` |
| `npm run archive` | `npm run zip -- yandex` |
| `npm run build:archive` | Сначала `npm run build:yandex`, затем `npm run zip -- yandex` |

Если у вас уже есть игра на старом шаблоне, переносите сцены и ресурсы в отдельной копии.
Проверьте чтение прежних сохранений и вызовы `YaGamesApi`. Новая схема сохранений не импортирует
старые данные автоматически. Для запросов отзывов `canReview()` и `requestReview()` потребуется
добавить методы в адаптер.

---

[MIT](LICENSE) · [Шаблон Phaser 3](https://github.com/maxmonax/phaser3-ts-template) · [Шаблон Phaser 4](https://github.com/maxmonax/phaser4-ts-template)
