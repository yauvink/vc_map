// Ручная выжимка гайдов gtabase.com (100% Completion Checklist + Trophies List, ноябрь 2026)
// Из этого файла tools/build-data.mjs собирает data/progress-data.json.
//
// Пункт чек-листа (item):
//   id, section, name (RU), nameEn, weight (% к общему прогрессу, как в игре), target, total
//   mapCategories  — категории карты, выполненные точки которых засчитываются в пункт
//   relatedCategories — категории, которые просто полезно показать на карте (не засчитываются)
//   entries        — именованные подпункты с галочками (миссии, игры…)
//   manualComplete — пункт можно отметить целиком кнопкой «Отметить пройденным»
//                    (для того, что не отслеживается точками на карте полностью)
//   money          — цель — сумма в долларах (только для отображения)
//   note           — как выполнить (RU)
//   gap            — чего не хватает в данных (идёт в сноску «Нужна информация»)
//
// Прогресс пункта = выполненные точки mapCategories + отмеченные entries
//                 + свои метки, привязанные к пункту; «Отметить пройденным» засчитывает пункт целиком.

export const SECTIONS = [
  { id: 'story', name: 'Сюжет', nameEn: 'Story Completion', weight: 50 },
  { id: 'tasks', name: 'Задания', nameEn: 'Tasks', weight: 27 },
  { id: 'exploration', name: 'Исследование и активности', nameEn: 'Exploration & Activities', weight: 20 },
  { id: 'discovery', name: 'Открытия', nameEn: 'Discovery', weight: 3 }
];

const CHAPTERS = [
  ['Prologue', 'Gone Fishing', 'Gear Up', 'Unwanted Attention', 'Lab Fees', 'Pipework', 'Just a Scratch', 'Hey Arnold!', 'Island Dreams', 'Feng Shui', 'Coming Home', 'Clean Up After Donnie', 'Buck Me', 'Down to Earth', 'Deposit Cash Into BuckMe', 'Save for the Future', 'Day Release', 'Clear Skies', 'Building a Life', 'Swamped', 'Don Gone', 'Recalibration', 'Tourist Trap', 'Home Sweet Home', 'Discharge Time'],
  ["What's in the Bag?", 'Ambulance Chaser', 'Play Nurse', 'Overnight Charges', 'Just Moved In', "Girls' Trip", 'Moses', 'New Look', 'How Do I Look?', 'Got Pills? Painkiller Supplier', 'Daily Driver', 'Behind on Payments', 'Slam Dunk', 'Breakfast Run', 'Coffee Break', 'Prepare for Vice City', 'Afternoon Delight', 'Checking Out'],
  ['Welcome to Vice City', "Dealer's Choice", 'Meet the Heders', 'Dubious Provenance', 'Mami Knows Best', 'Tyrone', 'Here, Kitty Kitty', 'Send Money to Lorena', 'Car Service', 'Send More Money to Lorena', 'Top Billing', 'Boobie Time', "Yasmani's Jewelry Jobs", 'First Impressions', 'Caught Slipping', 'Crosstown Traffic', 'Credit Check', "Clonin' Keys, Makin' Gs", 'Sinfrontera National Bank', 'Security Expert', 'Heist Planning', 'Ride or Die', 'Company Property', 'The Missing Link', 'Safe Word', 'Cooties', 'South Leonida Real Estate', 'Hidden Charges', 'Bricked Up', 'The Cartel Heist'],
  ['Ocean Beach', 'Another Life', 'Company Cars', 'Lawyer Up', 'Party Hard', 'Heavy Lifting', 'Photo/Shoot', 'Making Gainz', 'Blood Sweat and Gear', 'Too Much Baggage', 'Watch It', 'Cash Injections', 'Amateur Hour', 'Dirty Work', 'Adventures in Babysitting', 'Fresh Evidence', 'Power Play', "Child's Play", 'Headliners', 'Close Surveillance', 'Delivery Method', 'Team Building', 'Fully Catered', 'VCIA Takedown', 'Tie Up Loose Ends', 'Sunset', 'Starting From Zero'],
  ['Bird in the Hand', 'Taking Liberties', 'Doggie Bag', 'VC Baby', 'Operation Savage Glory', 'Honest Abe', 'Unfinished Business', 'Protective Custody', 'The End of the Road']
];

export const mission = (n) => `story.m${String(n).padStart(3, '0')}`;

function buildMissions() {
  const out = [];
  let n = 0;
  CHAPTERS.forEach((list, ci) => {
    list.forEach((name) => {
      n += 1;
      out.push({ id: mission(n), name, group: `Глава ${ci + 1}`, num: n, spoiler: true });
    });
  });
  return out;
}

export const ITEMS = [
  // ===== Сюжет (50%) =====
  {
    id: 'story.main', section: 'story', name: 'Сюжетные миссии', nameEn: 'Main Missions',
    weight: 50, target: 109, total: 109, proportional: true,
    entries: buildMissions(),
    note: 'Все 109 основных миссий в 5 главах. Чек-лист 100% в игре открывается после титров (Progress > Stats > 100% Completion), но всё сделанное раньше засчитывается.'
  },

  // ===== Задания (27%) =====
  {
    id: 'tasks.optional', section: 'tasks', name: 'Необязательные задания', nameEn: 'Optional Tasks',
    weight: 6, target: 100, manualComplete: true,
    note: 'Побочные миссии и квесты (фиолетовые иконки и чёрные с розовыми буквами). Считаются доставки для Moses и Randy, лаборатории Tyrone, рыбалка с Cal, Strangers & Freaks и каждая медитация. Их несколько сотен — 100 наберутся сами.'
  },
  {
    id: 'tasks.gangOps', section: 'tasks', name: 'Нелегальные операции банд', nameEn: 'Gang Operations Cleared',
    weight: 3, target: 39, total: 39,
    mapCategories: ['29133', '29134', '29135', '29136', '29137', '29138', '29139', '29140', '29141'],
    relatedCategories: ['29083'],
    note: 'Жёлтые иконки, появляются вблизи. Нужно забрать все ключевые ценности точки (наведите на иконку — видно сколько). Если что-то пропустили, точка восстановится, но очень нескоро.',
    gap: 'На карте 40 точек, игра считает 39 — неизвестно, какая точка лишняя (возможно, «Kingpin Bowling» посчитан дважды или одна из «Преступников» не входит).'
  },
  {
    id: 'tasks.bankJobs', section: 'tasks', name: 'Ограбления банков', nameEn: 'Bank Jobs Fully Completed',
    weight: 2, target: 22, total: 22, manualComplete: true,
    mapCategories: ['29022', '29023'],
    note: 'После миссии Credit Check (глава 3). Малые банки: касса + сейф. 8 крупных банков ещё и с хранилищем (см. «Хранилища»). Фильтр в игре: Map > Robberies > Bank Jobs.',
    gap: 'На карте 18 банков (10 малых + 8 крупных) из 22 — нет координат ещё 4 банков. Пока ставьте свои метки или отметьте пункт целиком кнопкой.'
  },
  {
    id: 'tasks.payday', section: 'tasks', name: 'Микрозаймы (Payday Loans)', nameEn: 'Payday Loan Jobs Fully Completed',
    weight: 2, target: 7, total: 7,
    mapCategories: ['29024'],
    note: 'Открываются вместе с банками после Credit Check. Наставить оружие на кассира, забрать кассу, затем сейф в подсобке.'
  },
  {
    id: 'tasks.smash', section: 'tasks', name: "Smash 'N' Grab (ломбарды и ювелирные)", nameEn: "Smash 'N' Grabs Fully Completed",
    weight: 2, target: 34, total: 35, manualComplete: true,
    mapCategories: ['29027', '29025', '29026'],
    note: 'Ломбарды — после Coffee Break (глава 2), ювелирные — после Yasmani\'s Jewelry Jobs (глава 3). Обязательно вскрыть сейф в подсобке, а не только витрины.',
    gap: 'На карте 29 точек (13 ломбардов + 16 ювелирных) из 35 — нет координат 6 магазинов.'
  },
  {
    id: 'tasks.stickups', section: 'tasks', name: 'Stick Ups (мелкие магазины)', nameEn: 'Stick Ups Fully Completed',
    weight: 2, target: 50, total: 91,
    mapCategories: ['29051', '29052', '29054'],
    note: 'Минимаркеты, фастфуд, алкомаркеты: наставить оружие на кассира, забрать деньги и уйти. Нужно 50 разных магазинов.',
    gap: 'На карте 107 точек (72 минимаркета + 21 фастфуд + 14 алкомаркетов), а игра считает 91 — неизвестно, какие 16 не являются Stick Up. Прогресс по карте может быть завышен.'
  },
  {
    id: 'tasks.fenceNarcotics', section: 'tasks', name: 'Сбыт наркотиков', nameEn: 'Narcotics Fenced',
    weight: 2, target: 100000, manualComplete: true, money: true, relatedCategories: ['29082'],
    note: 'Наркотики — в операциях банд и в кокаиновых фламинго. Продавать любому скупщику.'
  },
  {
    id: 'tasks.fenceJewelry', section: 'tasks', name: 'Сбыт драгоценностей', nameEn: 'Jewelry Fenced',
    weight: 2, target: 100000, manualComplete: true, money: true, relatedCategories: ['29082'],
    note: 'Драгоценности — из ювелирных магазинов. Ограбление всех ювелирных с запасом закрывает пункт.'
  },
  {
    id: 'tasks.fenceBills', section: 'tasks', name: 'Сбыт меченых купюр', nameEn: 'Marked Bills Fenced',
    weight: 2, target: 250000, manualComplete: true, money: true, relatedCategories: ['29082'],
    note: 'Меченые купюры — из банков и Payday Loans, сбыт возможен после Dye Pack Jammer (Credit Check). Больше всех платит Yasmani в Вайс-Сити.'
  },
  {
    id: 'tasks.vaults', section: 'tasks', name: 'Хранилища банков', nameEn: 'Vaults Hit',
    weight: 2, target: 8, total: 8, manualComplete: true, relatedCategories: ['29023'],
    note: 'Хранилище есть в каждом из 8 крупных банков. Открывается побочной миссией That\'s Where The Money Is... (глава 4): следуйте за инкассатором до банка и заходите, пока хранилище открыто. Всегда 4 звезды — уходите на быстром мотоцикле.'
  },
  {
    id: 'tasks.fenceVehicles', section: 'tasks', name: 'Сбыт транспорта', nameEn: 'Vehicles Fenced',
    weight: 2, target: 200000, manualComplete: true, money: true, relatedCategories: ['29096', '29097', '29029'],
    note: 'С миссии Moses (глава 2) — машины без трекера в гараж Moses в Port Gellhorn. С главы 3 — машины со стандартным трекером в любой Pay \'n\' Spray. Быстрее всего — список Randy (от $35 000 за машину).'
  },

  // ===== Исследование и активности (20%) =====
  {
    id: 'exp.kenton', section: 'exploration', name: 'Сеты Кентона (сокровища)', nameEn: 'Kenton Sets Completed',
    weight: 1, target: 5, total: 7, manualComplete: true, relatedCategories: ['29082'],
    note: 'Квест Kenton Rees (иконка KR в Key Lento) после Island Dreams. Фиолетовые сундуки у затонувших кораблей: нырнуть, откопать металлоискателем, отнести Кентону. Для «Подводных находок» нужны все 7.',
    gap: 'Нет координат 7 кораблекрушений / сундуков Кентона (на карте есть только сам Кентон в категории «Скупщик / Контакт»).'
  },
  {
    id: 'exp.cardSets', section: 'exploration', name: 'Сеты коллекционных карточек', nameEn: 'Collectible Card Sets Found',
    weight: 1, target: 15, total: 18, manualComplete: true,
    relatedCategories: ['29112', '29113', '29114'],
    note: '480 карточек в 18 сетах (по 18–36 штук). Отмечайте найденные карточки на карте; когда соберёте 15 сетов — отметьте пункт пройденным. Прогресс: Progress > Collections > Collectible Cards.',
    gap: 'На карте есть только 3 сета из 18 (Jack of Hearts 36, Delights 18, Nine1Nine 36 = 90 карточек из 480). Нужны координаты и названия остальных 15 сетов.'
  },
  {
    id: 'exp.waink', section: 'exploration', name: 'Локации WAiNK', nameEn: 'WAiNK Locations Scanned',
    weight: 1, target: 100, total: 100, manualComplete: true,
    mapCategories: ['29065', '29066', '29067'],
    note: 'Достопримечательности, диковинки, скульптуры и теги No Flusher — сканировать приложением WAiNK на телефоне. Игра подсказывает, когда точка рядом.',
    gap: 'На карте 89 точек (31 достопримечательность + 35 диковинок + 23 скульптуры). Нет координат тегов «No Flusher» — минимум 11 точек до 100. Найденные вне карты — своими метками, либо отметьте пункт пройденным.'
  },
  {
    id: 'exp.underwater', section: 'exploration', name: 'Подводные находки', nameEn: 'Underwater Discoveries Found',
    weight: 1, target: 33, total: 33, manualComplete: true,
    note: 'Это затонувшие корабли из квеста Кентона — все 7 сетов Кентона закрывают пункт.',
    gap: 'Нет координат 33 подводных находок.'
  },
  {
    id: 'exp.reading', section: 'exploration', name: 'Журналы, книги и комиксы', nameEn: 'Magazines, Books & Comics Found',
    weight: 1, target: 30, total: 34,
    mapCategories: ['29120', '29093'],
    note: 'Подобрать и прочитать. Считаются только уникальные. 27 журналов/книг/комиксов + 7 книгообменов — нужно любые 30 из 34.',
    gap: 'На карте 36 точек (29 журналов + 7 книгообменов), в игре 34 — часть точек, вероятно, дубликаты одного журнала. Неизвестно какие.'
  },
  {
    id: 'exp.meditation', section: 'exploration', name: 'Места для медитации', nameEn: 'Meditation Spots Completed',
    weight: 1, target: 15, total: 18, manualComplete: true,
    note: '10 мест; медитация вдвоём (Джейсон + Люсия) считается дважды — всего 18. Не пропустите медитацию Люсии на балконе в главе 1 (утро после Down to Earth).',
    gap: 'Нет координат 10 мест для медитации.'
  },
  {
    id: 'exp.flamingos', section: 'exploration', name: 'Кокаиновые фламинго', nameEn: 'Cocaine Flamingos Destroyed',
    weight: 1, target: 100, total: 125, manualComplete: true,
    note: 'Розовые садовые фламинго с ЧЁРНО-БЕЛЫМ клювом (обычные — с жёлто-чёрным). Выстрелить — выпадет пакет кокаина (пригодится для сбыта наркотиков).',
    gap: 'Нет координат 125 кокаиновых фламинго.'
  },
  {
    id: 'exp.playlists', section: 'exploration', name: 'Уникальные плейлисты', nameEn: 'Unique Playlists Completed',
    weight: 1, target: 2, total: 2, manualComplete: true, relatedCategories: ['29143'],
    note: 'Открываются сканированием определённых постеров. Отмечайте постеры на карте; когда оба плейлиста готовы — отметьте пункт пройденным.',
    gap: 'На карте 7 постеров для 2 плейлистов — не указано, сколько постеров нужно на каждый плейлист.'
  },
  {
    id: 'exp.styles', section: 'exploration', name: 'Открытые стили', nameEn: 'Discovered Styles',
    weight: 1, target: 70, total: 79, manualComplete: true, relatedCategories: ['29133', '29134', '29135', '29136', '29137', '29138', '29139', '29140', '29141'],
    note: '79 стилей: 13 журнальных тату Джейсона, 15 — Люсии, 17 прочих (сканировать WAiNK) + 34 люксовых часов (золотая иконка, обычно в операциях банд). Любые 70.',
    gap: 'Нет координат 45 журнальных тату и 34 люксовых часов.'
  },
  {
    id: 'exp.races', section: 'exploration', name: 'Уникальные гонки', nameEn: 'Unique Races Won',
    weight: 1, target: 30, total: 40,
    mapCategories: ['29084', '29086', '29087', '29088', '29089', '29090', '29091'],
    note: 'Синие иконки, появляются в ~100 м. Выиграть любые 30 из 40. Отмечайте только выигранные.'
  },
  {
    id: 'exp.raceChallenges', section: 'exploration', name: 'Золото в гоночных испытаниях', nameEn: 'Race Challenge Gold Medals',
    weight: 1, target: 10, total: 13,
    mapCategories: ['29085'],
    note: 'Бронза/серебро/золото по времени или очкам. Нужно золото в 10 из 13 — отмечайте точку, только когда взяли золото.'
  },
  {
    id: 'exp.shooting', section: 'exploration', name: 'Золото в тирах', nameEn: 'Shooting Range Gold Medals',
    weight: 1, target: 42, total: 42, manualComplete: true, relatedCategories: ['29017'],
    note: 'Griffin Shooting Range (18 золотых) и Rodgers Ranch (24). Купите Waiver Pass за $5 у продавца — испытания появятся на карте тира.'
  },
  {
    id: 'exp.videoGames', section: 'exploration', name: 'Видеоигры', nameEn: 'Video Games Played',
    weight: 1, target: 4, total: 4, relatedCategories: ['29028'],
    entries: [
      { id: 'exp.vg.tenebrae', name: 'Tenebrae Lux (консоль дома)' },
      { id: 'exp.vg.streettrash', name: 'Street Trash III (консоль дома)' },
      { id: 'exp.vg.timejackers', name: 'Time Jackers Rewind (консоль дома)' },
      { id: 'exp.vg.bangforbuck', name: 'Bang For Your Buck (игровой автомат)' }
    ],
    note: 'Достаточно запустить каждую игру. Три — на консоли у телевизора дома, Bang For Your Buck — только на игровых автоматах.'
  },
  {
    id: 'exp.pool', section: 'exploration', name: 'Соперники в бильярде', nameEn: 'Pool Opponents Defeated',
    weight: 1, target: 5, total: 7, manualComplete: true, relatedCategories: ['29061'],
    note: 'Соперники ждут в определённых барах, тавернах и кафе. Обыграть любых 5 из 7.',
    gap: 'На карте 17 бильярдных столов — неизвестно, у каких 7 сидят соперники.'
  },
  {
    id: 'exp.minigolf', section: 'exploration', name: 'Мини-гольф', nameEn: 'Mini Golf Locations Played',
    weight: 1, target: 2, total: 3,
    mapCategories: ['29015'],
    note: 'King Gator Adventure Golf, Frontier Adventure Golf, Dino Golf Challenge — сыграть раунд на 2 из 3. Большой гольф не считается.'
  },
  {
    id: 'exp.hoops', section: 'exploration', name: 'Баскетбольные кольца', nameEn: 'Basketball Hoops',
    weight: 1, target: 90, total: 100,
    mapCategories: ['29011'],
    note: 'У каждого кольца лежит мяч. Попасть в 90 разных колец.'
  },
  {
    id: 'exp.drones', section: 'exploration', name: 'Гонки дронов Top Fun', nameEn: 'Drone Time Trials Completed',
    weight: 1, target: 42, total: 42,
    mapCategories: ['29142'],
    note: '14 локаций по 3 заезда. Побить пар-время в первых двух, чтобы открыть третий (его достаточно просто пройти).'
  },
  {
    id: 'exp.stunts', section: 'exploration', name: 'Трюки', nameEn: 'Stunts Completed',
    weight: 1, target: 300, total: 397,
    mapCategories: ['29019', '29060', '29059', '29057'],
    note: '130 трамплинов, 202 пролёта под мостами, 40 полётов на ноже, 25 бейсджампов. Любые 300. Доп. испытание на иконке трюка не обязательно.'
  },
  {
    id: 'exp.challenges', section: 'exploration', name: 'Испытания', nameEn: 'Challenges Completed',
    weight: 1, target: 70, total: 80, manualComplete: true,
    note: '80 испытаний в 8 категориях по 10, доступны с начала. Многие выполнятся сами — оставьте на конец. Progress > Challenges.',
    gap: 'Нет списка 80 испытаний (названия и условия) — пункт отмечается целиком.'
  },
  {
    id: 'exp.bret', section: 'exploration', name: 'Охотничьи колоды Брета', nameEn: "Bret's Target Decks",
    weight: 1, target: 15, total: 15, manualComplete: true,
    note: 'Только Джейсон. После Coffee Break (глава 2) Брет пишет — квест Veteran Hunted в Lummox County. Фиолетовые зоны охоты, нужные животные привозить Брету.',
    gap: 'Нет координат 15 охотничьих зон и списка животных для колод Брета.'
  },

  // ===== Открытия (3%) =====
  {
    id: 'disc.vehicles', section: 'discovery', name: 'Отсканированные модели транспорта', nameEn: 'Base Model Vehicles Scanned',
    weight: 1, target: 200, total: 277, manualComplete: true,
    note: 'Сканируйте транспорт приложением WAiNK, включая лодки и авиацию. Редкий транспорт (Standout) не считается. Progress > Vehicles.'
  },
  {
    id: 'disc.weapons', section: 'discovery', name: 'Стандартное оружие', nameEn: 'Standard Issue Weapons Found',
    weight: 1, target: 50, total: 66, manualComplete: true, relatedCategories: ['29041'],
    note: 'Достаточно один раз подержать оружие. Ammu-Nation с пометкой «Expanded» продают полный ассортимент.'
  },
  {
    id: 'disc.animals', section: 'discovery', name: 'Изученные животные', nameEn: 'Animals Studied',
    weight: 1, target: 100, total: 255, manualComplete: true,
    note: 'Бинокль → навести на животное → удерживать кнопку. Каждая порода собак и кошек считается отдельно, рыбы и птицы тоже.'
  }
];

// ===== Трофеи =====
// name — официальное английское название, nameRu — русское (по русскоязычным спискам трофеев, ноябрь 2026)
// progress:
//   { type: 'entry', entry }                 — отмечен подпункт (миссия)
//   { type: 'item', item, target? }          — прогресс пункта чек-листа (с собственной целью)
//   { type: 'categories', categories, target } — выполненные точки категорий
//   { type: 'eachCategory', categories }     — хотя бы одна выполненная точка в каждой категории
//   { type: 'markers', markers }             — все указанные точки выполнены
//   { type: 'list', entries }                — свои подпункты трофея с галочками
//   { type: 'manual' }                       — просто галочка
//   { type: 'percent100' } / { type: 'allTrophies' }
export const TROPHIES = [
  { id: 't.platinum', name: 'Vice Got a Price!', nameRu: 'У порока есть цена!', grade: 'platinum', desc: 'Получить все остальные трофеи.', progress: { type: 'allTrophies' } },

  { id: 't.justLikeParadise', name: 'Just Like Paradise', nameRu: 'Как в раю', grade: 'bronze', hidden: true, desc: 'Пройти миссию Gone Fishing.', progress: { type: 'entry', entry: mission(2) } },
  { id: 't.paradiseLost', name: 'Paradise Lost', nameRu: 'Потерянный рай', grade: 'bronze', hidden: true, desc: 'Пройти главу 1.', progress: { type: 'entry', entry: mission(25) } },
  { id: 't.drugMoney', name: 'T**s Ass Drug Money', nameRu: 'Деньги, тачки и дурман', grade: 'bronze', hidden: true, desc: 'Пройти главу 2.', progress: { type: 'entry', entry: mission(43) } },
  { id: 't.viceCityBaby', name: 'Vice City, Baby!', nameRu: 'Это Вайс-Сити, детка!', grade: 'bronze', hidden: true, desc: 'Пройти главу 3.', progress: { type: 'entry', entry: mission(73) } },
  { id: 't.topOfTheWorld', name: 'Top Of The World, Ma', nameRu: 'На вершине мира, мам!', grade: 'bronze', hidden: true, desc: 'Пройти главу 4.', progress: { type: 'entry', entry: mission(100) } },
  { id: 't.getOff', name: 'You Gotta Know When to Get Off', nameRu: 'Вовремя сойти с дистанции', grade: 'gold', hidden: true, desc: 'Пройти финальную миссию.', progress: { type: 'entry', entry: mission(109) } },
  { id: 't.trust', name: 'Trust', nameRu: 'Доверие', grade: 'bronze', hidden: true, desc: 'Пройти миссию Breakfast Run.', progress: { type: 'entry', entry: mission(39) } },
  { id: 't.breakTheBank', name: 'Break the Bank', nameRu: 'Сорвать куш', grade: 'bronze', hidden: true, desc: 'Пройти миссию The Cartel Heist.', progress: { type: 'entry', entry: mission(73) } },
  { id: 't.familyMatters', name: 'Family Matters', nameRu: 'Семейные дела', grade: 'bronze', hidden: true, desc: "Пройти миссию Child's Play.", progress: { type: 'entry', entry: mission(91) } },
  { id: 't.dwnfall', name: 'DWNFALL', nameRu: 'Падение', grade: 'bronze', hidden: true, desc: 'Пройти миссию Headliners.', progress: { type: 'entry', entry: mission(92) } },
  { id: 't.hiJacked', name: 'Hi-Jacked', nameRu: 'Перехват', grade: 'bronze', hidden: true, desc: 'Пройти миссию VCIA Takedown.', progress: { type: 'entry', entry: mission(97) } },
  { id: 't.snowStorm', name: 'Snow Storm', nameRu: 'Снежная буря', grade: 'bronze', hidden: true, desc: 'Пройти миссию Operation Savage Glory.', progress: { type: 'entry', entry: mission(105) } },

  { id: 't.longRoad', name: 'A Long Road', nameRu: 'Долгая дорога', grade: 'gold', desc: 'Достичь 100% прохождения.', tip: 'Все пункты вкладки «100%».', progress: { type: 'percent100' } },
  { id: 't.cunningStunts', name: 'Cunning Stunts', nameRu: 'Лихие трюки', grade: 'silver', desc: 'Выполнить 250 трюков.', tip: 'Любые 250 из 397. Быстрее всего — пролёты под мостами.', progress: { type: 'item', item: 'exp.stunts', target: 250 } },
  {
    id: 't.masterOfNone', name: 'Master of None', nameRu: 'Мастер на все руки', grade: 'bronze', desc: 'Попробовать каждый вид активности.',
    tip: 'По разу каждую из 9 активностей.', relatedCategories: ['29099', '29013', '29017', '29061', '29011', '29028'],
    progress: {
      type: 'list', entries: [
        { id: 't.mon.fishing', name: 'Рыбалка' }, { id: 't.mon.hunting', name: 'Охота' }, { id: 't.mon.golf', name: 'Гольф' },
        { id: 't.mon.shooting', name: 'Тир' }, { id: 't.mon.pool', name: 'Бильярд' }, { id: 't.mon.basketball', name: 'Баскетбол (забить мяч)' },
        { id: 't.mon.arcade', name: 'Аркадная игра' }, { id: 't.mon.race', name: 'Победа в гонке (машины, испытание или дроны)' },
        { id: 't.mon.stunt', name: 'Трюк' }
      ]
    }
  },
  { id: 't.shootist', name: 'The Shootist', nameRu: 'Меткий стрелок', grade: 'silver', desc: 'Получить золото во всех испытаниях тира.', tip: '42 золотых медали в двух тирах.', progress: { type: 'item', item: 'exp.shooting', target: 42 } },
  {
    id: 't.topFun', name: 'Top Fun', nameRu: 'Высший пилотаж', grade: 'bronze', desc: 'Выиграть гонку дронов Top Fun в каждой локации.',
    tip: 'По одной победе в каждой из 14 локаций.', relatedCategories: ['29142'], progress: { type: 'manual' },
    gap: 'Точки дронов на карте — это 42 заезда без группировки по 14 локациям, поэтому трофей отмечается вручную.'
  },
  { id: 't.earnCash', name: 'Earn Cash, Not Kudos', nameRu: 'Деньги, а не похвала', grade: 'bronze', desc: 'Выиграть 20 разных гонок.', tip: 'Из 40 уникальных гонок.', progress: { type: 'item', item: 'exp.races', target: 20 } },
  {
    id: 't.baitedTackle', name: 'Baited My Tackle', nameRu: 'Крупный улов', grade: 'bronze', desc: 'Победить Кэла в рыболовном состязании.',
    tip: 'После Feng Shui (глава 1) Кэл отмечает фиолетовую точку рыбалки.', relatedCategories: ['29099'], progress: { type: 'manual' },
    gap: 'Нет координат точек Кэла (на карте есть только общие рыбные места).'
  },
  { id: 't.stickFiddler', name: 'Stick Fiddler', nameRu: 'Мастер джойстика', grade: 'bronze', desc: 'Пройти до конца аркадную игру.', tip: 'Любую: три на консоли дома или Bang For Your Buck на автоматах.', relatedCategories: ['29028'], progress: { type: 'manual' } },
  {
    id: 't.roadToRehab', name: 'Road to Rehabilitation', nameRu: 'Путь к исправлению', grade: 'bronze', hidden: true, desc: 'Выполнить финальное задание для Энди.',
    tip: 'Только Люсия, с главы 3 (адрес в Belville).',
    progress: {
      type: 'list', entries: [
        { id: 't.andy.1', name: 'Climbing the Cellerichain' }, { id: 't.andy.2', name: 'Pay the Cellerica Fee' },
        { id: 't.andy.3', name: 'Peach!' }, { id: 't.andy.4', name: 'Read the Label' }, { id: 't.andy.5', name: 'Puff Puff Pass' }
      ]
    },
    gap: 'Нет координат точки Энди в Belville.'
  },
  { id: 't.noBoatAccident', name: 'This Was No Boat Accident', nameRu: 'Несчастный случай на воде', grade: 'bronze', hidden: true, desc: 'Выполнить финальное задание для Кентона.', tip: 'Сокровища с 7 кораблекрушений.', progress: { type: 'item', item: 'exp.kenton', target: 7 }, relatedCategories: ['29082'] },
  {
    id: 't.loneRider', name: 'The Lone Rider', nameRu: 'Одинокий всадник', grade: 'bronze', hidden: true, desc: 'Выполнить финальное задание для Билли.',
    tip: '5 заданий в Thrillbilly Mud Club (Kelly County) после Coffee Break, последнее — Hometown Heroes.', relatedCategories: ['29086'], progress: { type: 'manual' }
  },
  {
    id: 't.strangers', name: 'Strangers & Freaks', nameRu: 'Чудаки и незнакомцы', grade: 'silver', desc: 'Пройти 8 цепочек заданий незнакомцев по всей Леониде.',
    tip: 'Считаются Kirk, Kyle, Yago, Pilot Pete. НЕ считаются Moses, Tyrone, Yasmani, Andy, Billy, Eddie.', progress: { type: 'manual' },
    gap: 'Неизвестен полный список подходящих цепочек незнакомцев (подтверждены 4 из 8) и их координаты.'
  },
  {
    id: 't.supplyDemand', name: 'Supply & Demand', nameRu: 'Спрос и предложение', grade: 'bronze', hidden: true, desc: 'Выполнить финальное задание для Рэнди.',
    tip: 'Доставить 16 спорткаров из списка Рэнди в его гараж (запад Вайс-Сити).', relatedCategories: ['29096'], progress: { type: 'manual' },
    gap: 'На карте 9 точек «Машины Рэнди», а машин в списке 16 — нет полного списка машин и мест их появления.'
  },
  {
    id: 't.spinOnThis', name: 'Spin On This!', nameRu: 'Покрутись на этом!', grade: 'bronze', hidden: true, desc: 'Выполнить финальное задание для Тайрона.',
    tip: 'Только Джейсон, после Here, Kitty Kitty. Уничтожить синтетические лаборатории (фиолетовые), затем Shut Down the Labs.', progress: { type: 'manual' },
    gap: 'Нет координат и количества лабораторий Тайрона.'
  },
  { id: 't.pma', name: 'Positive Mental Attitude', nameRu: 'Душевный покой', grade: 'bronze', desc: 'Помедитировать во всех местах Леониды.', tip: 'Счётчик до 18. Возможно пропускаемый: медитация Люсии на балконе в главе 1.', progress: { type: 'item', item: 'exp.meditation', target: 18 } },
  {
    id: 't.fairGame', name: 'Fair Game', nameRu: 'Честная добыча', grade: 'bronze', hidden: true, desc: 'Добыть уникальное животное для Брета.', tip: 'Колоды Брета — всё равно нужны все 15 для 100%.', progress: { type: 'manual' },
    gap: 'Не подтверждено, какое животное даёт трофей.'
  },
  { id: 't.dontTouchDeck', name: "Don't Touch My Deck", nameRu: 'Руки прочь от колоды', grade: 'silver', desc: 'Собрать 3 сета коллекционных карточек.', tip: 'Любые 3 сета — на карте как раз есть 3 полных сета.', relatedCategories: ['29112', '29113', '29114'], progress: { type: 'item', item: 'exp.cardSets', target: 3 } },
  { id: 't.wainker', name: 'You WAiNKer!', nameRu: 'Сетевой эксгибиционист', grade: 'silver', desc: 'Сделать WAiNK в 100 локациях.', progress: { type: 'item', item: 'exp.waink', target: 100 } },
  { id: 't.oneLastThing', name: 'One Last Thing', nameRu: 'И напоследок', grade: 'bronze', desc: 'Выполнить 50 испытаний.', progress: { type: 'item', item: 'exp.challenges', target: 50 } },
  { id: 't.hotTogether', name: 'Hot Together', nameRu: 'Жаркая парочка', grade: 'bronze', desc: 'Уйти от 4 звёзд розыска вместе с напарником.', tip: 'После Coffee Break. Ограбление хранилища всегда даёт 4 звезды. Удобно уходить в туннеле к северу от Ambrosia.', progress: { type: 'manual' } },
  { id: 't.retailTherapy', name: 'Retail Therapy', nameRu: 'Шопинг-терапия', grade: 'bronze', desc: 'Ограбить 3 магазина подряд с напарником, не сбросив розыск.', tip: '3 ювелирных на севере Вайс-Сити рядом друг с другом.', relatedCategories: ['29025', '29026'], progress: { type: 'manual' } },
  { id: 't.whipItGood', name: 'Whip It Good', nameRu: 'Знаток автопарка', grade: 'bronze', desc: 'Открыть 100 моделей транспорта.', progress: { type: 'item', item: 'disc.vehicles', target: 100 } },
  { id: 't.gunslinger', name: 'Gunslinger', nameRu: 'Стрелок', grade: 'bronze', desc: 'Убить 5 врагов за одно использование Combat Focus.', tip: 'Заполните Focus, возьмите автомат. Хорошо работает на бандитах в операциях банд.', progress: { type: 'manual' } },
  {
    id: 't.catchMe', name: 'Catch Me If You Can', nameRu: 'Поймай, если сможешь', grade: 'bronze', hidden: true, desc: 'Совершить внеплановый вылет из VCIA.',
    tip: 'Угнать пассажирский лайнер у телетрапа (проще всего гейты E3/E4) и улететь на ~1 км.', markers: ['1091076'], progress: { type: 'manual' },
    gap: 'Нет точной точки гейтов E3/E4 — на карте показана ж/д станция VCIA Terminal рядом.'
  },
  {
    id: 't.challengingTank', name: 'Challenging Tank', nameRu: 'Броня крепка', grade: 'bronze', hidden: true, desc: 'Угнать танк на Mile Zero Air Station и повоевать.',
    tip: 'Танки в южной части базы Mile Zero (юго-западный остров Mariana County).', markers: ['1089703'], progress: { type: 'manual' },
    gap: 'Нет точки танков — на карте показан трамплин «Mile Zero Air Station South» рядом.'
  },
  { id: 't.sneakthief', name: 'Sneakthief', nameRu: 'Тихий грабитель', grade: 'bronze', desc: 'Ограбить ювелирный незаметно.', tip: 'Snap Gun на заднюю дверь, код сейфа в записке. Хорошо подходит Richardson Jewelry & Diamonds.', relatedCategories: ['29025', '29026'], progress: { type: 'manual' } },
  { id: 't.maxWithdrawal', name: 'Maximum Withdrawal', nameRu: 'Максимальное снятие', grade: 'silver', desc: 'Ограбить 5 хранилищ банков и уйти.', progress: { type: 'item', item: 'tasks.vaults', target: 5 }, relatedCategories: ['29023'] },
  { id: 't.classicBlitz', name: 'A Classic Blitz Play', nameRu: 'Классический блиц', grade: 'bronze', desc: 'Ограбить инкассаторскую машину и уйти.', tip: 'Ограбление хранилища тоже считается, если уйти от розыска.', progress: { type: 'manual' } },
  {
    id: 't.goodtimeState', name: 'The Goodtime State', nameRu: 'Штат праздника', grade: 'bronze', desc: 'Исследовать всю Леониду.', tip: 'Убрать туман со всей карты — быстрее всего на самолёте.', progress: { type: 'manual' },
    gap: 'Нет данных о тумане войны — отмечайте трофей вручную.'
  },
  { id: 't.pestControl', name: 'Pest Control', nameRu: 'Дезинсекция', grade: 'bronze', desc: 'Ограбить нелегальную операцию каждой банды.', tip: 'По одной точке у каждой из 9 банд.', progress: { type: 'eachCategory', categories: ['29133', '29134', '29135', '29136', '29137', '29138', '29139', '29140', '29141'] } },
  { id: 't.inTheBeginning', name: 'In The Beginning…', nameRu: 'В самом начале...', grade: 'bronze', hidden: true, desc: 'Выпить коктейль с видом на Ocean Beach.', progress: { type: 'manual' }, gap: 'Точные шаги и место не подтверждены.' },
  { id: 't.capitalOffense', name: 'Capital Offense', nameRu: 'Тяжкое преступление', grade: 'bronze', hidden: true, desc: 'Эффектно вылететь из автосалона.', progress: { type: 'manual' }, gap: 'Точные шаги и место (какой автосалон) не подтверждены.' },
  { id: 't.bowling', name: "Let's Go Bowling", nameRu: 'Пойдем в боулинг', grade: 'bronze', hidden: true, desc: 'Довести дело до конца в боулинге Kolt & Associates.', tip: 'Kingpin Bowling (Port Gellhorn): часы, дробовик и сейф, потом уйти от полиции.', progress: { type: 'markers', markers: ['1091956'] } },
  { id: 't.personalBest', name: 'Personal Best', nameRu: 'Личный рекорд', grade: 'bronze', hidden: true, desc: 'Прокачать силу на максимум обоим героям.', tip: 'Тренируйтесь в спортзалах вместе с напарником.', relatedCategories: ['29030'], progress: { type: 'manual' } },
  { id: 't.actionsSpeak', name: 'Actions Speak Louder', nameRu: 'Поступки громче слов', grade: 'bronze', hidden: true, desc: '500 действий, меняющих криминальный профиль.', tip: 'Придёт само. Не уходите в профиль Irredeemable — он навсегда.', progress: { type: 'manual' } },
  { id: 't.badLuck', name: 'Bad Luck, I Guess', nameRu: 'Видимо, не повезло', grade: 'bronze', hidden: true, desc: '«Со второго раза получится».', progress: { type: 'manual' }, gap: 'Условие трофея не подтверждено.' },
  { id: 't.truthOutThere', name: 'The Truth Is Out There', nameRu: 'Истина где-то рядом', grade: 'bronze', hidden: true, desc: '«Что это сейчас было?» — странное событие.', progress: { type: 'manual' }, gap: 'Условие и место события не подтверждены.' },
  { id: 't.tenPin', name: 'Ten Pin', nameRu: 'Страйк', grade: 'bronze', hidden: true, desc: 'Сбить людей ударом из транспорта (melee drive-by).', progress: { type: 'manual' }, gap: 'Точное условие не подтверждено.' },
  { id: 't.dimeOnDollar', name: 'Dime on the Dollar', nameRu: 'Чистая прибыль', grade: 'bronze', desc: 'Отмыть $250 000 мечеными купюрами через контакты.', progress: { type: 'item', item: 'tasks.fenceBills', target: 250000 }, relatedCategories: ['29082'] },
  { id: 't.treatYoSelf', name: 'Treat Yo Self', nameRu: 'Ни в чем себе не отказывай', grade: 'bronze', desc: 'Потратить $100 000 в магазинах.', tip: 'Быстрее всего — оружие, тюнинг и тату.', progress: { type: 'manual' } },
  { id: 't.littleBoxes', name: 'Little Boxes', nameRu: 'Личные боксы', grade: 'bronze', desc: 'Купить все гаражи.', tip: '8 гаражей в приложении Vice City Real Estate (после Daily Driver), ~$160 000.', progress: { type: 'categories', categories: ['29062'], target: 8 } },
  { id: 't.onTheSpot', name: 'On the Spot', nameRu: 'Всегда под рукой', grade: 'bronze', desc: 'Зарегистрировать 10 машин в приложении Scooter Bros.', tip: 'Гараж Моисея в Port Gellhorn, с главы 3 — любой Pay \'n\' Spray.', relatedCategories: ['29097', '29029'], progress: { type: 'manual' } }
];
