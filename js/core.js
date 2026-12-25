/* Правила игры без экрана: одна большая пустыня как карта высот, деньги, покупки, сохранение. */
(function (root) {
"use strict";
const CELL = 0.2, CH = 40, NC = 46, G = CH * NC + 1, SIZE = CELL * (G - 1), HALF = SIZE / 2, RAD = 180;   // сетка 1841×1841, куски 40×40
const KGM = 16;                 // кг в кубометре (игровых)
const DONE = 0.98;             // доля расчищенной площади, после которой остаток сдувает ветер
const BED = 0.05, OWN = 0.12;   // клетка расчищена, когда песка меньше BED; в счёт идут клетки, где его было больше OWN
/* p кг/с, r м, reach м от глаз (вдаль копает только жезл), per с на взмах (0 — тянет непрерывно) */
const TOOLS = [
  { id: "hands", name: "Руки", p: 5, r: 0.36, reach: 2.7, per: 0.95, cost: 0, d: "Свои, бесплатные" },
  { id: "scoop", name: "Совок", p: 9, r: 0.38, reach: 2.75, per: 0.7, cost: 60, d: "Стальной, с деревянной ручкой" },
  { id: "bucket", name: "Ведро", p: 12.5, r: 0.42, reach: 2.8, per: 0.78, cost: 200, d: "Жестяное, зачерпывает больше совка" },
  { id: "shovel", name: "Лопата", p: 17, r: 0.5, reach: 3, per: 0.85, cost: 500, d: "Штыковая, берёт глубоко" },
  { id: "pick", name: "Мотыга", p: 20, r: 0.58, reach: 3, per: 0.86, cost: 1300, d: "Тяжёлая, рыхлит слежавшийся песок" },
  { id: "rake", name: "Скребок", p: 24, r: 0.8, reach: 3.1, per: 0.9, cost: 3000, d: "Широкий, сгребает песок полосой" },
  { id: "handvac", name: "Ручной пылесос", p: 34, r: 0.6, reach: 3.1, per: 0, cost: 15000, d: "Песок летит в него сам" },
  { id: "auger", name: "Мотобур", p: 46, r: 0.67, reach: 3.15, per: 0, cost: 32000, d: "Бензиновый шнек, вытягивает песок наверх" },
  { id: "vac", name: "Строительный пылесос", p: 60, r: 0.75, reach: 3.3, per: 0, cost: 65000, d: "Стальная труба и гофрошланг" },
  { id: "twin", name: "Двойной пылесос", p: 85, r: 0.95, reach: 3.4, per: 0, cost: 2.6e5, d: "Два шланга от одной машины" },
  { id: "turbo", name: "Турбопылесос", p: 120, r: 1.1, reach: 3.6, per: 0, cost: 9e5, d: "Турбина от садовой машины" },
  { id: "cyclone", name: "Циклон", p: 165, r: 1.3, reach: 3.8, per: 0, cost: 2.8e6, d: "Закручивает песок в прозрачной бочке" },
  { id: "hydro", name: "Песчаная пушка", p: 195, r: 1.45, reach: 3.9, per: 0, cost: 4.8e6, d: "Шесть стволов, и все втягивают" },
  { id: "jet", name: "Реактивная тяга", p: 230, r: 1.6, reach: 4, per: 0, cost: 8e6, d: "Списанный авиадвигатель на ремне" },
  { id: "sonic", name: "Звуковая пушка", p: 305, r: 1.9, reach: 4.3, per: 0, cost: 1.35e7, d: "Песок сам встаёт в воздух от низкой ноты" },
  { id: "core", name: "Гравитационный захват", p: 400, r: 2.2, reach: 4.6, per: 0, cost: 2.2e7, d: "Опытный образец. Песок теряет вес" },
  { id: "vortex", name: "Карманный смерч", p: 560, r: 2.6, reach: 4.8, per: 0, cost: 5.5e7, d: "Маленький вихрь в кольце. Держите крепче" },
  { id: "plasma", name: "Плазменный резак", p: 720, r: 2.8, reach: 4.9, per: 0, cost: 1.1e8, d: "Режет слежавшийся песок, как масло" },
  { id: "hole", name: "Чёрная дыра в банке", p: 950, r: 3, reach: 5, per: 0, cost: 2.4e8, d: "Крышку не открывать. Песок пролезет и так" },
  { id: "ray", name: "Жезл фараона", p: 1300, r: 3.3, reach: 1000, per: 0, cost: 5e8, d: "Синий луч достаёт до песка через всю пустыню" },
];
/* kind: ground ездит, air летает, static стоит. ag - сколько штук видно на поле, сколько бы их ни купили */
const HELPERS = [
  { id: "rover", name: "Робот-уборщик", kind: "ground", p: 0.35, max: 30, ag: 3, cost: 60, g: 1.2, d: "Ездит рядом и собирает песок" },
  { id: "drone", name: "Дрон-пылесос", kind: "air", p: 0.9, max: 30, ag: 3, cost: 2200, g: 1.2, d: "Снимает верхушки дюн с воздуха" },
  { id: "loader", name: "Погрузчик", kind: "ground", p: 1.6, max: 30, ag: 2, cost: 15000, g: 1.2, d: "Черпает ковшом и сам отвозит" },
  { id: "pump", name: "Песчаный насос", kind: "static", p: 2.6, max: 30, ag: 2, cost: 75000, g: 1.2, d: "Стоит на месте и тянет без остановки" },
  { id: "dozer", name: "Автобульдозер", kind: "ground", p: 5, max: 30, ag: 3, cost: 3.8e5, g: 1.2, d: "Пять тонн, которым не нужен водитель" },
  { id: "blimp", name: "Дирижабль-пылесос", kind: "air", p: 9, max: 20, ag: 1, cost: 1.6e6, g: 1.21, d: "Висит над пустыней и достаёт там, куда не заехать" },
  { id: "excavator", name: "Роторный экскаватор", kind: "ground", p: 16, max: 20, ag: 2, cost: 5.5e6, g: 1.22, d: "Колесо с ковшами срезает целые дюны" },
  { id: "worm", name: "Механический червь", kind: "ground", p: 675, max: 1, ag: 1, cost: 1.85e9, mc: 2e7, g: 1.23, d: "Сто метров длиной, такой в пустыне один. Ходит под песком и ест его снизу" },
];
const HMAX = 30, MPMAX = 20;
/* group: me - вы, bag - мешок и продажа на месте, machines - машины, shop - цены. need: [что, какого уровня] */
const UPS = [
  { id: "bag", group: "bag", name: "Мешок", max: 70, cost: 15, g: 1.33, d: s => "Вмещает " + fmt(cap(s)) + " кг" },
  { id: "phone", group: "bag", name: "Телефон", max: 1, cost: 350, g: 1, d: s => s.up.phone ? "Магазин открывается где угодно" : "Покупать можно будет откуда угодно, не ходя в магазин" },
  { id: "courier", group: "bag", name: "Дрон-курьер", max: 8, cost: 700, g: 2.6, d: s => s.up.courier === 8 ? "Мешок продаётся на месте сразу" : s.up.courier ? "По кнопке продажи забирает мешок на месте, раз в " + wait(s) + " с" : "Жмёте «Продать» где угодно, и он прилетает за мешком" },
  { id: "auto", group: "bag", name: "Автовыгрузка", max: 12, cost: 6e5, g: 1.8, need: ["courier", 8], d: s => s.up.auto ? "Мешок продаётся сам каждые " + num1(autoEvery(s)) + " с" : "Мешок будет продаваться сам" },
  { id: "whole", group: "bag", name: "Оптовый договор", max: 18, cost: 5000, g: 2.3, d: s => s.up.whole ? "Полный мешок дороже на " + s.up.whole * 2 + "%, полупустой на " + s.up.whole + "%" : "Чем полнее мешок при продаже, тем дороже песок" },
  { id: "boots", group: "me", name: "Ботинки", max: 16, cost: 90, g: 1.75, d: s => "Вы ходите быстрее на " + s.up.boots * 6 + "%" },
  { id: "fly", group: "me", name: "Летающий ранец", max: 10, cost: 1500, g: 2.2, d: s => s.up.fly ? "Высота " + flyTop(s) + " м, топлива на " + num1(flyFuel(s)) + "\u00a0с" : "Держите прыжок и летите. Топливо копится на земле" },
  { id: "rhythm", group: "me", name: "Сноровка", max: 16, cost: 900, g: 2.6, d: s => s.up.rhythm ? "Копаете 12 с без остановки, сила растёт до +" + s.up.rhythm * 3 + "%" : "Если копать без остановки, сила будет расти" },
  { id: "wet", group: "me", name: "Поливалка", max: 8, cost: 2500, g: 2.8, d: s => s.up.wet ? "Песок рядом с вами держит склон круче на " + s.up.wet * 3 + "%" : "Влажный песок меньше осыпается в яму" },
  { id: "brush", group: "me", name: "Набор археолога", max: 10, cost: 1500, g: 2.5, d: s => s.up.brush ? "У находок и руин копаете быстрее на " + s.up.brush * 10 + "%" : "Находки и руины откапываются быстрее" },
  { id: "detector", group: "me", name: "Металлоискатель", max: 10, cost: 1200, g: 2.6, d: s => s.up.detector ? "Ценности чаще на " + s.up.detector * 10 + "%, вещи слышно за " + (6 + 2 * s.up.detector) + " м" : "Ценности чаще, закопанные вещи слышно издалека" },
  { id: "magnet", group: "me", name: "Магнит", max: 8, cost: 800, g: 2.4, d: s => s.up.magnet ? "Подбирает вещи за " + num1(1.6 + 0.4 * s.up.magnet) + " м и с глубины " + s.up.magnet * 15 + " см" : "Сам вытягивает закопанные вещи" },
  { id: "team", group: "machines", name: "Обслуживание машин", max: 60, cost: 250, g: 1.42, d: s => "Все машины мощнее на " + s.up.team * 5 + "%" },
  { id: "nav", group: "machines", name: "Навигация машин", max: 10, cost: 4000, g: 2.5, d: s => s.up.nav ? "Машины ездят быстрее на " + s.up.nav * 6 + "%" : "Машины быстрее доезжают до песка" },
  { id: "wide", group: "machines", name: "Широкие ковши", max: 16, cost: 9000, g: 2.6, d: s => s.up.wide ? "Полоса за машиной шире на " + s.up.wide * 3 + "%, мощность +" + s.up.wide + "%" : "Машина снимает полосу шире" },
  { id: "sort", group: "machines", name: "Сортировка на машинах", max: 24, cost: 12000, g: 2.1, d: s => s.up.sort ? "Песок от машин дороже на " + s.up.sort * 2 + "%" : "Песок от машин будет дороже" },
  { id: "night", group: "machines", name: "Ночная смена", max: 10, cost: 1200, g: 2.6, d: s => "Машины работают без вас до " + offHours(s) + " ч" },
  { id: "lamps", group: "machines", name: "Фары", max: 8, cost: 6000, g: 2.7, d: s => "Без вас машины работают на " + Math.round(offEff(s) * 100) + "% силы" },
  { id: "torch", group: "light", name: "Налобный фонарь", max: 8, cost: 80, g: 2.3, d: s => s.up.torch ? "Ночью и в подземельях светит на " + (12 + 5 * s.up.torch) + " м" : "Без него ночью и в подземельях темно" },
  { id: "shine", group: "light", name: "Яркие лампы", max: 6, cost: 900, g: 2.4, d: s => "Налобный фонарь и магазин светят ярче на " + s.up.shine * 25 + "%" },
  { id: "garland", group: "light", name: "Свет в магазине", max: 1, cost: 250, g: 1, d: s => s.up.garland ? "Ночью магазин виден издалека" : "Ночью магазин и лестница будут освещены" },
  { id: "price", group: "shop", name: "Сито", max: 70, cost: 40, g: 1.36, d: s => "Чистый песок дороже на " + s.up.price * 5 + "%" },
  { id: "luck", group: "shop", name: "Оценщик", max: 34, cost: 150, g: 1.8, d: s => "Найденные вещи дороже на " + s.up.luck * 25 + "%" },
  { id: "museum", group: "shop", name: "Музей", max: 16, cost: 8000, g: 2.6, d: s => s.up.museum ? "Каждая находка даёт +" + num1(s.up.museum * 0.1) + "% к цене песка, сейчас +" + num1(museum(s) * 100) + "%" : "Каждая находка и руина поднимет цену песка" },
  { id: "city", group: "shop", name: "Договор с городом", max: 16, cost: 3000, g: 2.7, d: s => s.up.city ? "Платят за расчищенную землю: +" + s.up.city * 2 + "% к цене песка на ней" : "Город заплатит за каждый расчищенный метр" },
];
/* летающий ранец: секунды тяги, потолок над песком, подъём м/с, во сколько раз быстрее в воздухе */
const flyFuel = s => s.up.fly ? 2.2 + 0.8 * s.up.fly : 0, flyTop = s => 5 + 3 * s.up.fly, flyUp = s => 3.6 + 0.35 * s.up.fly, flyRun = s => 1.25 + 0.075 * s.up.fly;
const num1 = v => (Math.abs(v) < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10).toString().replace(".", ",");
/* Места одной пустыни: границы плавные. v — ценность песка, D — глубина, hard — во сколько раз он слежался: столько же килограммов занимают меньше места, поэтому дальние места копаются дольше. Инструмент в руках чувствует это слабее (корень), иначе песок под ним почти не двигался бы; находки — смещения от центра места */
const AREAS = [
  { name: "Край пустыни", x: 0, z: 58, v: 0.5, D: 7.7, hard: 1.4, col: [0.80, 0.60, 0.37], kinds: ["coin", "bottle"], finds: [
    { id: "well", name: "Колодец", x: -22, z: -4, r: 0.95, h: 2, t: "На ведре выцарапано: «Воды нет. Песок есть»." },
    { id: "cart", name: "Повозка", x: 10, z: 17, r: 1.3, h: 1.35, t: "Под сиденьем дневник. Первая строка: «Работы тут на пару дней»." },
    { id: "barrels", name: "Бочки", x: 3, z: -11, r: 1.2, h: 1.5, t: "Внутри сорок пустых мешков. Кто-то уже пробовал здесь убраться." } ] },
  { name: "Высохшее море", x: -45, z: 26, v: 0.9, D: 10.2, hard: 14, col: [0.80, 0.71, 0.54], kinds: ["shell", "bottle"], finds: [
    { id: "boat", name: "Рыбацкий баркас", x: 3, z: -2, r: 2.9, h: 3.4, t: "Запись в журнале: «Море ушло за одну ночь. Вниз»." },
    { id: "anchor", name: "Якорь", x: -9, z: 8, r: 0.9, h: 2.7, t: "Цепь уходит в скалу и там натянута." },
    { id: "light", name: "Маяк", x: -8, z: -11, r: 1.3, h: 3.9, t: "Дневник: «Лампа ещё тёплая. Я её не зажигал»." } ] },
  { name: "Долина костей", x: 45, z: 24, v: 1.4, D: 10.9, hard: 42, col: [0.72, 0.42, 0.27], kinds: ["bone", "gem"], finds: [
    { id: "ribs", name: "Скелет кита", x: -3, z: 1, r: 3.6, h: 3, t: "Кит в пустыне. Дневник: «Перестал удивляться на третий день»." },
    { id: "skull", name: "Череп ящера", x: 9, z: 8, r: 1.4, h: 1.9, t: "Между зубов застрял совок. Точно такой, как у вас." },
    { id: "tusks", name: "Бивни", x: 7, z: -11, r: 1.4, h: 3.2, t: "На бивне зарубки. Тысяча двести дней, дальше не считали." } ] },
  { name: "Забытый аэродром", x: -44, z: -26, v: 2.2, D: 12, hard: 95, col: [0.68, 0.56, 0.44], kinds: ["gear", "watch"], finds: [
    { id: "plane", name: "Самолёт", x: 2, z: 3, r: 3.6, h: 2.9, t: "Записка пилота: «Сверху видно стекло. До самого неба»." },
    { id: "rocket", name: "Ракета", x: -10, z: -7, r: 1.1, h: 4.5, t: "На борту надпись: «План Б: пробить крышку»." },
    { id: "radar", name: "Радар", x: 12, z: -9, r: 1.5, h: 3.8, t: "Тарелка смотрит вверх и ловит тихий, очень ровный шорох." } ] },
  { name: "Долина фараонов", x: 45, z: -26, v: 3.2, D: 14.4, hard: 180, col: [0.83, 0.61, 0.32], kinds: ["scarab", "coin"], finds: [
    { id: "pyramid", name: "Малая пирамида", x: 1, z: 2, r: 4.6, h: 5.2, t: "На стене рисунок: человек, мешок и огромная колба." },
    { id: "obelisk", name: "Обелиск", x: -13, z: -4, r: 0.8, h: 5.2, t: "Знаки складываются в инструкцию к пылесосу." },
    { id: "tomb", name: "Саркофаг", x: 5, z: -14, r: 1.5, h: 1.3, t: "Внутри только песок. И ценник." } ] },
  { name: "Город под песком", x: 0, z: -56, v: 4.5, D: 16.8, hard: 300, col: [0.76, 0.63, 0.49], kinds: ["scarab", "gem"], finds: [
    { id: "ruins", name: "Колоннада", x: -9, z: 6, r: 4.4, h: 5.6, t: "Ни одного следа на полу. Только ваши." },
    { id: "gate", name: "Ворота", x: 10, z: 9, r: 2.8, h: 5.4, t: "Над аркой высечено: «Выход там, где был вход»." },
    { id: "neck", name: "Стеклянная горловина", x: 2, z: -6, r: 1.9, h: 5.6, t: "Последняя запись: «Уборка окончена. Осталось перевернуть». Почерк ваш." } ] },
];
const KINDS = { coin: "Старая монета", bottle: "Бутылка", shell: "Ракушка", bone: "Клык", gem: "Самоцвет", gear: "Шестерня", watch: "Карманные часы", scarab: "Золотой скарабей" };
/* редкие ценности в самом песке: sec — раз во сколько секунд копания в среднем, w — сколько секунд копания стоит. Вместе дают около 13% к доходу от лопаты, на любом инструменте одинаково */
const LOOT = { quartz: { n: "Горный хрусталь", sec: 100, w: 3 }, nugget: { n: "Золотой самородок", sec: 600, w: 25 }, meteor: { n: "Осколок метеорита", sec: 3600, w: 120 }, diamond: { n: "Голубой алмаз", sec: 14400, w: 400 } };
function dropLoot(s, x, z, sec, ev, rnd = Math.random) { let r = rnd(); for (const k of ["diamond", "meteor", "nugget", "quartz"]) { const p = sec / LOOT[k].sec; if (r < p) { const v = LOOT[k].w * digRate(s) * at(B.worth, x, z) * bonus(s, "luck"), q = s.loot[k] || (s.loot[k] = { n: 0, v: 0 }); q.n++; q.v += v; ev.push({ t: "loot", k, x, z, v: v * priceMul(s) }); return k; } r -= p; } return null; }
const lootN = s => Object.values(s.loot).reduce((a, q) => a + q.n, 0), lootV = s => Object.values(s.loot).reduce((a, q) => a + q.v, 0);
const BONUS = [["dig", 6, "к силе инструмента"], ["price", 6, "к цене песка"], ["team", 8, "к скорости машин"]];
const FAR = RAD / 78; for (const a of AREAS) { a.x *= FAR; a.z *= FAR; }      // места расставлены для круга 78 м и разъезжаются вместе с ним
const ALL = []; AREAS.forEach((z, k) => z.finds.forEach((f, i) => { f.area = k; f.bonus = BONUS[i]; f.x += z.x; f.z += z.z; ALL.push(f); }));

/* древние руины: верхушки торчат из песка, dig — глубина основания. Постоянный бонус даётся, только когда раскопано всё */
const RUINS = [
  { id: "henge", name: "Каменный круг", ry: 1.885, x: 50, z: 130, k: 4, r: 17.6, h: 13.6, dig: 11, at: [0, 9.5], m: 1, bonus: ["walk", 20, "к скорости ходьбы"], t: "Камни стоят по кругу, как цифры на часах. Стрелки нет." },
  { id: "granary", name: "Зернохранилище", x: -64, z: 116, k: 3.8, r: 19, ry: Math.PI, h: 14.4, dig: 12, at: [0, 14], m: -1, bonus: ["bag", 30, "к вместимости мешка"], t: "В кувшинах вместо зерна песок. На каждом клеймо с весом." },
  { id: "theatre", name: "Амфитеатр", x: 0, z: 2, k: 3.2, r: 19.6, ry: Math.PI, h: 14, dig: 12, at: [0, 14], m: 1, bonus: ["luck", 50, "к цене ценностей из песка"], t: "Все сиденья повёрнуты к пустой сцене. На ней лежит совок." },
  { id: "temple", name: "Храм Солнца", x: 138, z: -52, k: 3.3, r: 21, mz: -5, h: 18.5, dig: 17.5, at: [0, 12], m: -1, bonus: ["price", 20, "к цене песка"], t: "Над входом надпись: «Каждая песчинка сосчитана»." },
  { id: "colossus", name: "Колосс", x: -138, z: 0, k: 4.2, r: 19, h: 25, dig: 20, at: [0, 14], m: 1, bonus: ["team", 25, "к скорости машин"], t: "Каменный царь держит на коленях мешок. Мешок пуст." },
  { id: "ziggurat", name: "Зиккурат", x: 62, z: -120, r: 22.4, h: 22, dig: 18, at: [0, 18], m: -1, tiers: [[15.6, 0], [12, 5.5], [8.4, 11], [4.8, 16.5]], bonus: ["dig", 20, "к силе инструмента"], t: "На вершине углубление ровно под одну горсть." },
  { id: "great", name: "Великая пирамида", x: 97, z: -3, r: 31.4, h: 32, dig: 27.5, at: [0, 25], m: 1, pyr: [22, 32], seals: 6, bonus: ["price", 40, "к цене песка"], t: "Внутри горят факелы. Кто-то подливает в них масло." },
];
/* вход в подземелье: каменный домик HW на HL и высотой HH, дверь смотрит на +Z (к магазину). Ниша перед дверью глубиной ND, туда попадает песок */
const HW = 3.4, HL = 11, HH = 4.6, ND = 1.5, DW = 1.5;
/* высота камня над основанием в точке: пирамида, ярусы и домик входа. Туда песок только ложится сверху. smooth - без ступеней, для песка под ними */
function stoneTop(f, x, z, smooth) {
  const u = Math.abs(x - f.x), v = Math.abs(z - f.z), m = Math.max(u, v), e = smooth ? 0.3 : 0; let y = 0;
  if (f.pyr) { const d = f.pyr[0] - m, k = f.pyr[1] / f.pyr[0]; if (d > e) y = smooth ? Math.max(0, d * k - 0.65) : Math.min(f.pyr[1], Math.ceil(d * k / 0.5 - 1e-6) * 0.5); }
  if (f.tiers) for (const [w, b] of f.tiers) if (m < w - e) y = b + f.tiers[1][1] - (smooth ? 0.35 : 0);
  const a = x - f.x - f.at[0], d = f.z + f.at[1] - z; if (Math.abs(a) < HW - e && d > e && d < HL - e && !(Math.abs(a) < DW + (smooth ? 0.3 : 0) && d < ND + (smooth ? 0.1 : 0))) y = Math.max(y, HH - (smooth ? 0.35 : 0));
  return y;
}
RUINS.forEach(f => { f.ruin = true; f.area = AREAS.reduce((b, a, i) => Math.hypot(a.x - f.x, a.z - f.z) < Math.hypot(AREAS[b].x - f.x, AREAS[b].z - f.z) ? i : b, 0); ALL.push(f); });
/* насколько далеко от руины земля подстраивается под неё: соседей не задевает */
RUINS.forEach(f => { f.R = f.r + 45; for (const g of ALL) if (g !== f) f.R = Math.min(f.R, Math.hypot(g.x - f.x, g.z - f.z) - g.r - 2); });

function fmt(n) {
  const u = [[1e12, " трлн"], [1e9, " млрд"], [1e6, " млн"], [1e4, " тыс"]];
  for (const [k, t] of u) if (n >= k) { const x = n / (k === 1e4 ? 1e3 : k); return (x >= 100 ? Math.floor(x) : x >= 10 ? Math.floor(x * 10) / 10 : Math.floor(x * 100 + 1e-6) / 100).toString().replace(".", ",") + t; }
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+$)/g, " ");
}
/* ---------- рельеф ---------- */
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
function hash(i, j) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
const mix32 = h => { h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const p = Math.imul(i, 374761393), q = Math.imul(j, 668265263), a = mix32(p + q | 0), b = mix32(p + 374761393 + q | 0), c = mix32(p + q + 668265263 | 0), d = mix32(p + 374761393 + q + 668265263 | 0); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y) => noise(x, y) * 0.53 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.2;
/* дюна с острым гребнем: пологий наветренный склон, крутой подветренный */
function dune(x, z, L, ang, k) { const a = (x * Math.cos(ang) + z * Math.sin(ang)) / L + 1.5 * noise(x / L / 1.9 + k, z / L / 1.9), p = a - Math.floor(a), s = p < 0.7 ? p / 0.7 : (1 - p) / 0.3; return Math.pow(s, 1.3) * (0.3 + 0.95 * noise(x / L / 1.4 + 20 + k, z / L / 2.6)); }
/* дно почти ровное и лежит глубоко: весь рельеф - это песок поверх него, поэтому после уборки не остаётся ни холмов, ни гор */
const SHOP = { x: -12, z: RAD - 28 }, SHOP8 = { x: 0, z: RAD + 5 }, flat = (x, z) => 0.8 * (fbm(x / 45, z / 45) - 0.5);
/* насколько твёрдая земля ушла ниже: дно с холмами и низинами, под дальними местами глубже. Под находками ровно, а руины закопаны почти целиком, наружу торчит верхушка */
const dip = (x, z) => 17 + 5 * ss(150, -150, z) + 13 * (fbm(x / 62 + 40, z / 62) - 0.5) + 2.4 * (noise(x / 13, z / 13 + 70) - 0.5);
function deeper(x, z) { let e = -1; for (const f of ALL) { const R = f.ruin ? f.R : f.r + 7, u = x - f.x, v = z - f.z; if (u > R || u < -R || v > R || v < -R) continue; const l = Math.hypot(u, v); if (l >= R) continue; if (e < 0) e = dip(x, z); const w = 1 - ss(f.r + 1, R, l); e += ((f.ex === undefined ? (f.ex = f.ruin ? Math.max(9, f.dig - bare(f.x, f.z), dip(f.x, f.z) - 8) : dip(f.x, f.z)) : f.ex) - e) * w; } return e < 0 ? dip(x, z) : e; }
const RUINS10 = [[22, 141, 4.4], [-40, 120, 4.6], [0, 2, 5.6], [156, -7, 5.2], [-158, 0, 3.8], [62, -120, 5]];
function deeper10(x, z) { let e = dip(x, z); for (const f of ALL) if (!f.ruin) { const l = Math.hypot(x - f.x, z - f.z), R = f.r + 7; if (l < R) e += (dip(f.x, f.z) - e) * (1 - ss(f.r + 1, R, l)); } for (const [a, b, c] of RUINS10) { const l = Math.hypot(x - a, z - b); if (l < c + 36) e -= e * (1 - ss(c + 1, c + 36, l)); } return e; }
const ground = (x, z) => flat(x, z) - deeper(x, z);
const dunes = (x, z, at = SHOP) => { const w = 0.12 + 0.88 * ss(12, 48, Math.hypot(x - at.x, z - at.z)); return 1.1 * fbm(x / 14, z / 14) + w * (2.1 * dune(x, z, 27, 0.8, 3) + 6.5 * dune(x, z, 58, 1.15, 14) + 3 * dune(x, z, 95, 0.6, 9)); };      // у магазина площадка ровнее
function weights(x, z) { const w = AREAS.map(a => 1 / (1 + Math.pow(((x - a.x) ** 2 + (z - a.z) ** 2) / (500 * FAR * FAR), 2.2))); let t = 0; for (const v of w) t += v; return w.map(v => v / t); }
const mix = (x, z, f) => { const w = weights(x, z); let t = 0; for (let i = 0; i < 6; i++) t += w[i] * f(AREAS[i]); return t; };
const worth = (x, z) => mix(x, z, a => a.v);
const area = (x, z) => { let b = 0, d = 1e9; for (let i = 0; i < 6; i++) { const a = AREAS[i], u = x - a.x, v = z - a.z, q = u * u + v * v; if (q < d) { d = q; b = i; } } return b; };
const SOLID = -1e-7; let B = null; const START = { x: SHOP.x, z: SHOP.z - 16 }, DM = 41, DG = new Float32Array(DM * DM);
/* толщина песка без учёта глубины дна. Карта глубин DG считается при первом обращении */
let dgOk = false; function bare(x, z) { if (!dgOk) { dgOk = true; for (let j = 0; j < DM; j++) for (let i = 0; i < DM; i++) DG[j * DM + i] = mix(i * SIZE / (DM - 1) - HALF, j * SIZE / (DM - 1) - HALF, a => a.D); } return wild(x, z, SHOP, 0); }
/* сколько песка лежит в нетронутой пустыне, и на поле, и дальше до горизонта: нигде не меньше шести метров */
const wild = (x, z, at = SHOP, ex = deeper(x, z)) => { const u = clamp((x + HALF) / SIZE * (DM - 1), 0, DM - 1.001), v = clamp((z + HALF) / SIZE * (DM - 1), 0, DM - 1.001), p = u | 0, q = v | 0, f = u - p, g = v - q, n = q * DM + p; return 4.2 + 0.3 * ((DG[n] * (1 - f) + DG[n + 1] * f) * (1 - g) + (DG[n + DM] * (1 - f) + DG[n + DM + 1] * f) * g) + dunes(x, z, at) + ex; };
/* то же, но у магазина площадка ровная */
const layer = (x, z) => { const a = Math.max(0, SHOP.x - 10.8 - x, x - SHOP.x - 4.8), b = Math.max(0, SHOP.z - 3.3 - z, z - SHOP.z - 3.5), h = wild(x, z); if (a + b > 14) return h; const w = 1 - ss(0.5, 7, Math.hypot(a, b)); return h + (SY - ground(x, z) - h) * w; };
/* магазин стоит на сваях на высоте нетронутого песка: копать можно и вокруг, и под ним. Прямоугольники от его центра: настил, помост под кучей, лестница. Машины туда не заезжают */
const STAND = [[-4.8, 4.8, -3.1, 3.5], [-10.8, -4.8, -3.25, 2.05], [-0.6, 1.8, -13.6, -3.1]], shopAt = (x, z, e = 0) => STAND.some(q => x - SHOP.x > q[0] - e && x - SHOP.x < q[1] + e && z - SHOP.z > q[2] - e && z - SHOP.z < q[3] + e);
let SY = null; const shopY = () => { if (SY === null) { base(); } return SY; };
/* песок у находок: руина торчит из него на свою высоту (dig - глубина основания), остальное закопано целиком. Дно под находкой ровное */
function pads(floor, h0) {
  for (const f of ALL) { const R = f.ruin ? Math.min(f.R, f.r + 26, RAD - 1 - Math.hypot(f.x, f.z)) : f.r + 8, ci = Math.round((f.x + HALF) / CELL), cj = Math.round((f.z + HALF) / CELL), c = cj * G + ci, y = floor[c], k = Math.ceil(R / CELL); for (let j = cj - k; j <= cj + k; j++) for (let i = ci - k; i <= ci + k; i++) { if (i < 0 || j < 0 || i >= G || j >= G) continue; const n = j * G + i; if (h0[n] === 0) continue; const w = 1 - ss(f.r + 1, R, Math.hypot((i - ci) * CELL, (j - cj) * CELL)), h = h0[n]; floor[n] += (y - floor[n]) * w; h0[n] = f.dig ? h + (f.dig - f.ex - h) * w : Math.max(h, h + (f.h + 0.8 - h) * w); } }
}
function base() {
  if (B) return B; bare(0, 0); SY = ground(SHOP.x, SHOP.z) + wild(SHOP.x, SHOP.z); { let n = 3; while (n < 400 && SY - n * 0.22 > ground(SHOP.x + 0.6, SHOP.z - 3.17 - n * 0.3)) n++; STAND[2][2] = -3.2 - n * 0.3; } const floor = new Float32Array(G * G), h0 = new Float32Array(G * G), worthG = new Float32Array(G * G), hard = new Float32Array(G * G);
  const M = 41, st = SIZE / (M - 1), vg = new Float32Array(M * M), hg = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { vg[j * M + i] = worth(i * st - HALF, j * st - HALF); hg[j * M + i] = mix(i * st - HALF, j * st - HALF, a => a.hard); }
  const S = G >> 1, E = S + 1, lo = new Float32Array(E * E), du = new Float32Array(E * E), dp = new Float32Array(E * E); for (let j = 0; j < E; j++) for (let i = 0; i < E; i++) { const x = i * 2 * CELL - HALF, z = j * 2 * CELL - HALF, n = j * E + i; lo[n] = flat(x, z); dp[n] = deeper(x, z); if (x * x + z * z < (RAD + 1) ** 2) { du[n] = layer(x, z) - dp[n]; } }      // формулы дорогие: считаем через клетку, между узлами прямая
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, n = j * G + i, r = Math.sqrt(x * x + z * z), a = (j >> 1) * E + (i >> 1), b = i & 1, c = j & 1 ? E : 0, mid = q => (q[a] + q[a + b] + q[a + c] + q[a + b + c]) / 4;
    const u = Math.min(i / NC, M - 1.001), w = Math.min(j / NC, M - 1.001), p = u | 0, q = w | 0, m = q * M + p, f = u - p, g = w - q, lerp = v => (v[m] * (1 - f) + v[m + 1] * f) * (1 - g) + (v[m + M] * (1 - f) + v[m + M + 1] * f) * g;
    floor[n] = mid(lo); worthG[n] = lerp(vg); hard[n] = lerp(hg); if (r < RAD) h0[n] = mid(du); }
  pads(floor, h0); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const n = j * G + i, a = (j >> 1) * E + (i >> 1), b = i & 1, c = j & 1 ? E : 0, e = (dp[a] + dp[a + b] + dp[a + c] + dp[a + b + c]) / 4; floor[n] -= e; if (h0[n] !== 0) h0[n] = Math.max(0, h0[n] + e); } const lim = new Float32Array(G * G).fill(SOLID); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = i * CELL - HALF, z = j * CELL - HALF; if (x * x + z * z >= RAD * RAD) lim[j * G + i] = 1e6; }      // под песком всюду твёрдый слой: он не копается и не осыпается. Чуть меньше нуля, чтобы отличать от нуля под находками
  for (const f of ALL) { const e = f.r + 0.6, i0 = Math.floor((f.x - e + HALF) / CELL), j0 = Math.floor((f.z - e + HALF) / CELL), k = Math.ceil(2 * e / CELL) + 1; for (let j = j0; j <= j0 + k; j++) for (let i = i0; i <= i0 + k; i++) if ((f.x - i * CELL + HALF) ** 2 + (f.z - j * CELL + HALF) ** 2 < e * e) lim[j * G + i] = 0; }
  for (const f of RUINS) { const i0 = Math.floor((f.x - f.r + HALF) / CELL), j0 = Math.floor((f.z - f.r + HALF) / CELL), k = Math.ceil(2 * f.r / CELL); for (let j = j0; j <= j0 + k; j++) for (let i = i0; i <= i0 + k; i++) { const y = stoneTop(f, i * CELL - HALF, j * CELL - HALF, true), n = j * G + i; if (y > 0) { floor[n] += y; h0[n] = Math.max(0, h0[n] - y); } } }      // постройка поднимает дно: песок лежит только сверху
  const no = new Uint8Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (shopAt(i * CELL - HALF, j * CELL - HALF, 0.3)) no[j * G + i] = 1;      // между сваями убирает только игрок
  const own = new Uint8Array(G * G), oz = [0, 0, 0, 0, 0, 0], ov = [0, 0, 0, 0, 0, 0], cv0 = new Float64Array(NC * NC * 6), ce0 = new Float64Array(NC * NC * 6), oc = new Uint16Array(NC * NC); let on = 0, v = 0, mass = 0; for (let n = 0; n < G * G; n++) { v += h0[n]; mass += h0[n] * hard[n]; if (lim[n] <= 0 && h0[n] > OWN) { const i = n % G, j = n / G | 0, z = area(i * CELL - HALF, j * CELL - HALF); own[n] = z + 1; oz[z]++; on++; const c = (j / CH | 0) * NC + (i / CH | 0); oc[c]++; cv0[c * 6 + z] += h0[n]; ce0[c * 6 + z]++; } }
  cv0.forEach((v, k) => { ov[k % 6] += v; });      // сколько песка в каждом куске и месте вначале
  return B = { cv0, ce0, floor, h0, lim, worth: worthG, hard, mass: mass * CELL * CELL * KGM, vol: v * CELL * CELL, own, oz, ov, oc, on, no };
}
function at(a, x, z) { const u = clamp((x + HALF) / CELL, 0, G - 1.001), v = clamp((z + HALF) / CELL, 0, G - 1.001), i = u | 0, j = v | 0, n = j * G + i, p = u - i, q = v - j; return (a[n] * (1 - p) + a[n + 1] * p) * (1 - q) + (a[n + G] * (1 - p) + a[n + G + 1] * p) * q; }
const outside = (x, z) => x * x + z * z >= RAD * RAD;
/* песок за краем поля, как он лежит сам: к расчищенному краю он сползает пологим склоном, а в финале исчезает. H - нетронутая толщина, её можно передать, чтобы не считать заново */
const RIM = RAD - 0.5, rim = (s, a, d) => at(s.h, Math.cos(a) * RIM, Math.sin(a) * RIM);
function outH(s, x, z, H = layer(x, z)) {
  if (s.cleared) return 0; const r = Math.hypot(x, z), d = r - RIM; if (d > 45) return H; const a = Math.atan2(z, x); let e = rim(s, a); if (d > 0.2) { const k = ss(0, 5, d), w = 2.2 / RAD; e += ((rim(s, a - w) + rim(s, a + w) + rim(s, a - 2 * w) + rim(s, a + 2 * w) + e) / 5 - e) * k; }
  return Math.min(H, e + 1.2 * Math.max(0, d));
}
/* копать можно и там, сколько угодно далеко. Глубина ям хранится кусками 8×8 м (d - на сколько ниже нетронутого песка) и сохраняется. Кусков не больше OUTN: самые далёкие от игрока ямы заносит ветром */
const OUTN = 600, OG = (G - 1) / 2, outInfo = { ver: 0, i0: 1e9, i1: -1e9, j0: 1e9, j1: -1e9 }, okey = (a, b) => (a + 5e5) * 1e6 + b + 5e5;
let lastC = null, lastO = null;
function ocell(s, i, j, mk) { const o = s.rt.far, a = Math.floor(i / CH), b = Math.floor(j / CH); if (lastC && lastO === o && lastC.a === a && lastC.b === b && o.size) return lastC; const k = okey(a, b); let c = o.get(k); if (!c && mk) { if (o.size >= OUTN) { let w = -1, q = null; for (const [e, f] of o) { let l = (f.a - a) ** 2 + (f.b - b) ** 2; if (!f.u && l > 18) l += 1e9; if (l > w) { w = l; q = e; } } o.delete(q); lastC = null; } c = { a, b, d: new Float32Array(CH * CH), m: new Uint8Array(CH * CH), H: new Float32Array(CH * CH).fill(NaN), y: new Float32Array(CH * CH), t: "" }; o.set(k, c); } if (c) { lastC = c; lastO = o; } return c || null; }
const fillH = (c, m, i, j) => { if (c.H[m] !== c.H[m]) { c.H[m] = layer(i * CELL, j * CELL); c.y[m] = ground(i * CELL, j * CELL); } return c.H[m]; };
const od = (s, i, j) => { const c = ocell(s, i, j); return c ? c.d[(j - c.b * CH) * CH + i - c.a * CH] : 0; };
function outD(s, x, z) { if (!s.rt.far.size) return 0; const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return (od(s, i, j) * (1 - f) + od(s, i + 1, j) * f) * (1 - g) + (od(s, i, j + 1) * (1 - f) + od(s, i + 1, j + 1) * f) * g; }
function outS(s, x, z, H = layer(x, z)) { const h = outH(s, x, z, H), d = s.cleared ? 0 : outD(s, x, z); return d > 0 ? Math.max(0, Math.min(h, H - d)) : h; }
/* осыпание идёт кусками: проснулись те, где копают или куда сползло, остальные спят. Поэтому яма может быть любой ширины */
const wake = (s, a, b, dug) => { const q = s.rt.oq, k = okey(a, b), e = q.get(k); if (e) { if (dug) e.dug = 1; } else q.set(k, { a, b, dug }); };
const edge = (s, x, z) => { const u = x / CELL, v = z / CELL, e = 12; for (const i of [u - e, u + e]) for (const j of [v - e, v + e]) wake(s, Math.floor(i / CH), Math.floor(j / CH), 1); };
/* высоты нового куска считаются понемногу, по fillN клеток за шаг, чтобы игра не дёргалась */
let fillN = 0;
function ready(s, A, B0) { for (let b = B0 - 1; b <= B0 + 1; b++) for (let a = A - 1; a <= A + 1; a++) { const c = ocell(s, a * CH, b * CH, 1); while ((c.f | 0) < CH * CH) { const m = c.f | 0, i = a * CH + m % CH, j = b * CH + (m / CH | 0); c.f = m + 1; if (c.H[m] === c.H[m] || !outside(i * CELL, j * CELL)) continue; if (fillN-- <= 0) { c.f = m; return false; } fillH(c, m, i, j); } } return true; }
const relaxOut = (s, passes) => { const q = s.rt.oq; if (!q.size) return; let k = 3; fillN = 260; for (const [key, e] of [...q].sort((x, y) => (y[1].dug || 0) - (x[1].dug || 0)).slice(0, 12)) { if (k-- <= 0) break; if (!ready(s, e.a, e.b)) break; q.delete(key); relaxBox(s, e.a, e.b, e.dug ? passes : 1, e.dug); } };
/* сколько песка лежит в клетке без ям. Меняется редко (только когда копают у края поля), поэтому запоминается на 20 шагов */
function lie(s, c, m, i, j, H) { const n = s.rt.n4 || 0; if (!c.o) { c.o = new Float32Array(CH * CH); c.w = new Int32Array(CH * CH).fill(-99); } if (n - c.w[m] > 20 || n < c.w[m] - 8) { c.w[m] = n + (m * 7 & 7); c.o[m] = outH(s, i * CELL, j * CELL, H); } return c.o[m]; }
function takeOut(s, x, z, r, vol) {
  const q = Math.max(r / CELL, 1.4), cx = x / CELL, cz = z / CELL, L = []; let w = 0;
  for (let j = Math.ceil(cz - q); j <= cz + q; j++) for (let i = Math.ceil(cx - q); i <= cx + q; i++) { if (!outside(i * CELL, j * CELL)) continue; const f = Math.max(0, 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (q * q)) * (1 + (hash(i, j) - 0.5) * (r < 0.52 ? 0.5 : 0.06)); if (f <= 0) continue; const c = ocell(s, i, j, 1), m = (j - c.b * CH) * CH + i - c.a * CH, H = fillH(c, m, i, j); const y = Math.max(0, Math.min(H - c.d[m], lie(s, c, m, i, j, H))); if (y <= 1e-4) continue; L.push(c, m, f, H - y, H); w += f; }
  if (!w) return 0; const k = vol / (CELL * CELL) / w; let got = 0; for (let e = 0; e < L.length; e += 5) { const d = Math.min(L[e + 4], L[e + 3] + k * L[e + 2]); got += d - L[e + 3]; L[e].d[L[e + 1]] = d; L[e].t = ""; L[e].u = 1; } return got * CELL * CELL;
}
/* осыпание вокруг ямы у края и за ним. Снаружи песок заваливает на поле только ямы ниже дна: расчищенное он не заносит */
const OW = 56, oy = new Float32Array(OW * OW), og = new Float32Array(OW * OW), om = new Uint8Array(OW * OW), ol = new Float32Array(OW * OW), ob0 = new Float32Array(OW * OW), ONB = [1, -1, OW, -OW, OW + 1, OW - 1, -OW + 1, -OW - 1];
function relaxBox(s, A, B0, passes, dug) {
  const oa = A * CH - 8, ob = B0 * CH - 8, N = OW, hi = 1.38 * CELL, lo = 0.92 * CELL; let any = 0;
  for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n++) { const I = oa + i, J = ob + j; if (outside(I * CELL, J * CELL)) { const c = ocell(s, I, J, 1), m = (J - c.b * CH) * CH + I - c.a * CH, H = fillH(c, m, I, J); om[n] = c.m[m]; ob0[n] = 1e9; ol[n] = c.y[m]; oy[n] = c.y[m] + Math.max(0, Math.min(H - c.d[m], lie(s, c, m, I, J, H))); } else { const q = (J + OG) * G + I + OG; om[n] = 0; ob0[n] = B.floor[q]; ol[n] = B.floor[q] + B.lim[q]; oy[n] = B.floor[q] + s.h[q]; } og[n] = oy[n]; }
  for (let p = 0; p < passes; p++) for (let jj = 1; jj < N - 1; jj++) for (let ii = 1; ii < N - 1; ii++) { const i = p & 1 ? N - 1 - ii : ii, j = p & 1 ? N - 1 - jj : jj, n = j * N + i, lim = (om[n] ? lo : hi) * (0.94 + 0.12 * hash(oa + i, ob + j)); let y = oy[n], mv = 0; if (y <= ol[n]) { om[n] = 0; continue; } for (let q = 0; q < 8; q++) { const m = n + ONB[q], df = y - oy[m] - (q < 4 ? lim : lim * 1.414); if (df > 2e-4) { let t = Math.min(y - ol[n], df * (q < 4 ? 0.24 : 0.12)); if (ob0[n] > 1e8 && ob0[m] < 1e8 && oy[m] - ob0[m] < 0.5) continue; /* на расчищенное поле песок из-за края не сыплется */ y -= t; oy[m] += t; om[m] = mv = 1; } } oy[n] = y; om[n] = mv; any |= mv; }
  for (let j = 0, n = 0; j < N; j++) for (let i = 0; i < N; i++, n++) { const I = oa + i, J = ob + j, df = oy[n] - og[n]; if (Math.abs(df) > 1e-4 && (i < 10 || j < 10 || i > N - 11 || j > N - 11)) for (const [p, q] of [[I - 2, J - 2], [I + 2, J - 2], [I - 2, J + 2], [I + 2, J + 2]]) { const a = Math.floor(p / CH), b = Math.floor(q / CH); if (a !== A || b !== B0) wake(s, a, b); } if (ob0[n] > 1e8) { const c = ocell(s, I, J, 1), m = (J - c.b * CH) * CH + I - c.a * CH; c.m[m] = om[n]; if (Math.abs(df) > 1e-6) { c.d[m] = Math.max(0, c.H[m] - oy[n] + c.y[m]); c.t = ""; c.u = 1; } } else if (Math.abs(df) > 1e-6) { const q = (J + OG) * G + I + OG, v = oy[n] - B.floor[q]; s.vol += (Math.max(0, v) - Math.max(0, s.h[q])) * CELL * CELL; s.h[q] = v; touch(s, I + OG, J + OG); } }
  if (any) wake(s, A, B0); if (any || dug) { const o = outInfo; o.ver++; o.i0 = Math.min(o.i0, oa); o.i1 = Math.max(o.i1, oa + N); o.j0 = Math.min(o.j0, ob); o.j1 = Math.max(o.j1, ob + N); }
}
/* у самой границы часть узлов сетки принадлежит полю, часть - дальним пескам: высота берётся по узлам, как её и рисуют */
const nodeY = (s, i, j) => { const x = i * CELL, z = j * CELL; if (outside(x, z)) return ground(x, z) + outS(s, x, z); const n = (j + OG) * G + i + OG; return B.floor[n] + s.h[n]; };
function rimY(s, x, z) { const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return (nodeY(s, i, j) * (1 - f) + nodeY(s, i + 1, j) * f) * (1 - g) + (nodeY(s, i, j + 1) * (1 - f) + nodeY(s, i + 1, j + 1) * f) * g; }
/* вспученный песок: крупное тело под землёй приподнимает поверхность над собой. Это добавка к высоте по сетке в 1 м: самого песка от неё не прибавляется, и когда тело ушло, бугор оседает */
const LG = 370, LO = 185; function lift(s, x, z) {
  const r = s.rt, U = r.up; if (!U) return 0; const a = Math.floor((x + HALF) / 8), b = Math.floor((z + HALF) / 8); if (a < 0 || b < 0 || a >= NC || b >= NC || !r.ua[b * NC + a]) return 0;
  const u = x + LO, v = z + LO, i = Math.round(u), j = Math.round(v), f = u - i, g = v - j, x0 = 0.5 * (0.5 - f) * (0.5 - f), x1 = 0.75 - f * f, x2 = 0.5 * (0.5 + f) * (0.5 + f), k = j * LG + i;
  return (U[k - LG - 1] * x0 + U[k - LG] * x1 + U[k - LG + 1] * x2) * 0.5 * (0.5 - g) * (0.5 - g) + (U[k - 1] * x0 + U[k] * x1 + U[k + 1] * x2) * (0.75 - g * g) + (U[k + LG - 1] * x0 + U[k + LG] * x1 + U[k + LG + 1] * x2) * 0.5 * (0.5 + g) * (0.5 + g);
}
/* у магазина, у находок и у края поля песок не вспучивается */
const calm = (x, z) => { let m = 1 - ss(RAD - 18, RAD - 8, Math.hypot(x, z)); m = Math.min(m, ss(11, 20, Math.hypot(x - SHOP.x, z - SHOP.z))); if (m > 0) for (const f of ALL) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 9) m = Math.min(m, ss(f.r + 2, f.r + 9, d)); } return m; };
/* body - точки тела от головы к хвосту: x, z, d (глубина оси), R - его радиус */
function heave(s, body, R, dt) {
  const r = s.rt; if (!r.up) { if (!body.length) return; r.up = new Float32Array(LG * LG); r.um = new Float32Array(LG * LG).fill(NaN); r.ua = new Uint8Array(NC * NC); } const U = r.up, M = r.um, next = new Uint8Array(NC * NC), up = Math.min(1, dt * 5), dn = Math.min(1, dt * 0.9), W = [];
  for (let i = 0; i + 1 < body.length; i++) { const p = body[i], q = body[i + 1]; if (Math.min(p.d, q.d) < R + 20 && Math.max(p.d, q.d) > -R) W.push([p.x, p.z, q.x - p.x, q.z - p.z, p.d, q.d - p.d, 1 / ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 + 1e-6)]); }
  for (let c = 0; c < NC * NC; c++) {
    const cx = (c % NC + 0.5) * 8 - HALF, cz = ((c / NC | 0) + 0.5) * 8 - HALF, L = []; for (const w of W) { const t = clamp(((cx - w[0]) * w[2] + (cz - w[1]) * w[3]) * w[6], 0, 1), e = cx - w[0] - w[2] * t, f = cz - w[1] - w[3] * t; if (e * e + f * f < 676) L.push(w); } if (!L.length && !r.ua[c]) continue;
    const i0 = Math.ceil(cx - 4) + LO, j0 = Math.ceil(cz - 4) + LO; let ch = 0;
    for (let j = j0; j < j0 + 8; j++) for (let i = i0; i < i0 + 8; i++) { if (i < 1 || j < 1 || i > LG - 2 || j > LG - 2) continue; const k = j * LG + i, x = i - LO, z = j - LO; let h = 0;
      for (const w of L) { const t = clamp(((x - w[0]) * w[2] + (z - w[1]) * w[3]) * w[6], 0, 1), e = x - w[0] - w[2] * t, f = z - w[1] - w[3] * t, o = Math.sqrt(e * e + f * f), d = w[4] + w[5] * t; let y;
        if (d >= R) { const g = (d - R) / 9, l = o / (6.5 + (d - R) * 0.35); y = 2.6 * Math.exp(-g * g - l * l); } else if (d > -R) { const q = Math.sqrt(R * R - d * d), a = q / R, l = Math.max(0, o - q) / (6.5 - 3 * a); y = (2.6 - 1.5 * a) * (d < 0 ? 1 + d / R : 1) * Math.exp(-l * l); } else y = 0; if (y > h) h = y; }
      const v = U[k]; if (h > 0.004) { if (M[k] !== M[k]) M[k] = calm(x, z); h *= M[k] * ss(0.6, 2.6, at(s.h, x, z)); } let n = v + (h - v) * (h > v ? up : dn); if (n < 0.004) n = 0; if (n !== v) { U[k] = n; if (Math.abs(n - v) > 0.0015) ch = 1; }
      if (n > 0) for (const a of [i - 2, i + 2]) for (const b of [j - 2, j + 2]) { const A = Math.floor((a - LO + HALF) / 8), B2 = Math.floor((b - LO + HALF) / 8); if (A >= 0 && B2 >= 0 && A < NC && B2 < NC) next[B2 * NC + A] = 1; } }
    if (ch) { const a = c % NC, b = c / NC | 0; for (let q = Math.max(0, b - 1); q <= Math.min(NC - 1, b + 1); q++) for (let p = Math.max(0, a - 1); p <= Math.min(NC - 1, a + 1); p++) { const m = q * NC + p; if (m === c || r.ua[m] || next[m]) r.view[m] = 1; } }
  }
  r.ua = next;
}
/* тело прошло по поверхности: песок с его пути ложится валами по бокам. Сколько снято, столько и насыпано, в расчищенное не сыплет. ux, uz - ход, ds - пройдено, c - полуширина */
function plow(s, x, z, ux, uz, ds, c, deep) {
  const h = s.h, lm = B.lim, H = 4.5, q = c + 9, i0 = Math.max(2, Math.ceil((x - q + HALF) / CELL)), i1 = Math.min(G - 3, Math.floor((x + q + HALF) / CELL)), j0 = Math.max(2, Math.ceil((z - q + HALF) / CELL)), j1 = Math.min(G - 3, Math.floor((z + q + HALF) / CELL)), L = []; let T = 0, W = 0; if (calm(x, z) < 0.99) return 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = i * CELL - HALF, Z = j * CELL - HALF, e = X - x, f = Z - z, a = e * ux + f * uz; if (a <= -H || a >= H) continue; const wt = (1 - Math.abs(a) / H) * ds / H, o = Math.abs(e * uz - f * ux), n = j * G + i; if (o >= c + 7 || h[n] <= 1.2 || lm[n] > 0 || B.no[n] || !B.own[n]) continue;
    if (o < c) { const t = Math.min(h[n] - 1.2, wt * deep * (1 - (o / c) ** 2) * (0.75 + 0.5 * noise(X * 0.5 + 7, Z * 0.5))); T += t; L.push(n, -t); } else { const g = (o - c) / 7, w = wt * g * (1 - g) * (1 - g) * (0.5 + noise(X * 0.45, Z * 0.45 + 31)); W += w; L.push(n, w); } }
  if (W < 1e-3 * ds || T <= 0) return 0; const k = Math.min(T / W, 14), cut = k * W / T; for (let e = 0; e < L.length; e += 2) { const n = L[e], v = L[e + 1]; h[n] += v < 0 ? v * cut : v * k; touch(s, n % G, n / G | 0); } return T * cut * CELL * CELL;
}
const surf = (s, x, z) => x * x + z * z >= RIM * RIM ? (x * x + z * z < (RAD + 0.5) ** 2 ? rimY(s, x, z) : ground(x, z) + outS(s, x, z)) : at(B.floor, x, z) + at(s.h, x, z) + lift(s, x, z);
/* куски сетки, где что-то менялось: act — осыпается, view — перерисовать, sav — пересохранить */
function touch(s, i, j) {
  const w = s.rt.wk, m = j * G + i; if (i > 0 && j > 0 && i < G - 1 && j < G - 1) { w[m - 1] = w[m] = w[m + 1] = w[m - G - 1] = w[m - G] = w[m - G + 1] = w[m + G - 1] = w[m + G] = w[m + G + 1] = 1; } mark(s.rt, i, j);
}
function mark(r, i, j) {
  const a = Math.min(NC - 1, i / CH | 0), b = Math.min(NC - 1, j / CH | 0), n = b * NC + a; r.act[n] = r.view[n] = r.sav[n] = r.cnt[n] = 1;
  const p = i % CH, q = j % CH; if (p > 1 && q > 1 && p < CH - 1 && q < CH - 1) return; const l = p <= 1 && a > 0, t = q <= 1 && b > 0, R = p >= CH - 1 && a < NC - 1, D = q >= CH - 1 && b < NC - 1;
  if (l) mk(r, n - 1); if (R) mk(r, n + 1); if (t) mk(r, n - NC); if (D) mk(r, n + NC); if (l && t) mk(r, n - NC - 1); if (R && t) mk(r, n - NC + 1); if (l && D) mk(r, n + NC - 1); if (R && D) mk(r, n + NC + 1);
}
const mk = (r, n) => { r.act[n] = r.view[n] = r.sav[n] = r.cnt[n] = 1; };
/* расчищенная площадь: у каждого куска своё число, пересчитываем только те, где песок двигался */
function count(s, c) {
  const r = s.rt, a = (c % NC) * CH, b = (c / NC | 0) * CH, own = B.own, h = s.h, k = c * 6; r.cnt[c] = 0; if (!B.oc[c]) return; const q = [0, 0, 0, 0, 0, 0], w = [0, 0, 0, 0, 0, 0], e = [0, 0, 0, 0, 0, 0]; let all = 0, sum = 0, fk = 0;
  for (let j = 0; j < CH; j++) for (let i = 0, n = (b + j) * G + a; i < CH; i++, n++) if (own[n]) { if (h[n] > 0) { w[own[n] - 1] += h[n]; if (h[n] > BED) e[own[n] - 1] += h[n] >= B.h0[n] ? 1 : Math.sqrt(Math.sqrt(h[n] / B.h0[n])); } if (h[n] <= BED) { q[own[n] - 1]++; all++; } else { sum += h[n]; if (B.lim[n] === 0 || B.no[n]) fk++; } }
  for (let z = 0; z < 6; z++) { r.zone[z] += q[z] - r.cz[k + z]; r.cz[k + z] = q[z]; r.zv[z] += w[z] - r.cv[k + z]; r.cv[k + z] = w[z]; r.ze[z] += e[z] - r.ce[k + z]; r.ce[k + z] = e[z]; } r.done += all - r.ca[c]; r.ca[c] = all; r.fk[c] = fk; r.thick[c] = B.oc[c] > all ? sum / (B.oc[c] - all) : 0;
}
function tally(s) { for (let c = 0; c < NC * NC; c++) count(s, c); }

/* снять vol м³ вокруг точки; сколько есть, столько и отдаст */
function take(s, x, z, r, vol, deep = false) {
  const h = s.h, lm = B.lim, ar = CELL * CELL, rg = r < 0.52 ? 2.4 : 0.25, r1 = 1 - rg, cx = (x + HALF) / CELL, cz = (z + HALF) / CELL; let need = vol / ar, top = 0;   // рука и лопата берут рвано, пылесос тянет ровно
  let got = 0; for (let pass = 0; pass < (deep ? 5 : 3) && need > 1e-7; pass++) {      // сначала весь песок над твёрдым дном, и только потом вглубь: там слежалось и берётся вдвое медленнее
    const low = deep && pass > 1; if (low && pass === 2) need *= 0.5; if (pass > (deep ? 2 : 0)) r *= 1.25;
    const q = Math.max(r / CELL, 1.4), qq = 1 / (q * q), i0 = Math.max(0, Math.ceil(cx - q)), i1 = Math.min(G - 1, Math.floor(cx + q)), j0 = Math.max(0, Math.ceil(cz - q)), j1 = Math.min(G - 1, Math.floor(cz + q)); let w = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0, n = j * G + i0, e = 1 - (j - cz) * (j - cz) * qq; i <= i1; i++, n++) { const f = e - (i - cx) * (i - cx) * qq; if (f > 0 && h[n] > (low || lm[n] > 0 ? lm[n] : 0)) w += f * (RUG[n] * rg + r1); }
    if (w <= 0) continue; const k = need / w;
    for (let j = j0; j <= j1; j++) for (let i = i0, n = j * G + i0, e = 1 - (j - cz) * (j - cz) * qq; i <= i1; i++, n++) { const f = e - (i - cx) * (i - cx) * qq; if (f <= 0) continue; const v = h[n], b = low || lm[n] > 0 ? lm[n] : 0; if (v <= b) continue; const t = Math.min(v - b, k * f * (RUG[n] * rg + r1)); if (t > 0) { top += Math.max(0, v) - Math.max(0, v - t); h[n] = v - t; need -= t; got += t; touch(s, i, j); } }
  }
  s.vol -= top * ar; return got * ar;
}
/* машина срезает слой по уровню: с бугров берёт больше, с низин ничего. Поэтому за ней остаётся ровное место, а не канава */
/* машины ездят по песку: под собой оставляют слой KEEP и только в почти убранной местности дочищают до земли. rt.kp - слой по местностям, 0 - пора дочищать */
const KEEP = 0.7, LAST = 0.95, keepN = (s, n) => B.own[n] ? s.rt.kp[B.own[n] - 1] : 0, keepAt = (s, x, z) => { const i = Math.round((x + HALF) / CELL), j = Math.round((z + HALF) / CELL); return i < 0 || j < 0 || i >= G || j >= G ? 0 : keepN(s, j * G + i); };
const keepC = (s, c) => keepN(s, ((c / NC | 0) * CH + CH / 2) * G + (c % NC) * CH + CH / 2);
function shave(s, x, z, r, vol, low = false) {      // low - ровнять и землю ниже дна: машина выбирается со склона ямы
  const h = s.h, lm = B.lim, fl = B.floor, ar = CELL * CELL, cx = (x + HALF) / CELL, cz = (z + HALF) / CELL; let need = vol / ar, got = 0, top = 0;
  for (let pass = 0; pass < 2 && need > vol / ar * 0.05; pass++, r *= 1.4) {
    const q = Math.max(r / CELL, 1.4), qq = 1 / (q * q), i0 = Math.max(0, Math.ceil(cx - q)), i1 = Math.min(G - 1, Math.floor(cx + q)), j0 = Math.max(0, Math.ceil(cz - q)), j1 = Math.min(G - 1, Math.floor(cz + q)); let w = 0, a = 0, y = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0, n = j * G + i0, e = 1 - (j - cz) * (j - cz) * qq; i <= i1; i++, n++) { const f = e - (i - cx) * (i - cx) * qq; if (f > 0 && lm[n] < 1e5) { a += f; y += f * (fl[n] + h[n]); } }
    if (a <= 0) continue; const lev = y / a - 0.25;
    for (let j = j0; j <= j1; j++) for (let i = i0, n = j * G + i0, e = 1 - (j - cz) * (j - cz) * qq; i <= i1; i++, n++) { const f = e - (i - cx) * (i - cx) * qq, d = fl[n] + h[n] - lev; if (f > 0 && d > 0 && h[n] > (low || lm[n] > 0 ? lm[n] : keepN(s, n)) && lm[n] < 1e5) w += f * d; }
    if (w <= 0) continue; const k = need / w;
    for (let j = j0; j <= j1; j++) for (let i = i0, n = j * G + i0, e = 1 - (j - cz) * (j - cz) * qq; i <= i1; i++, n++) { const f = e - (i - cx) * (i - cx) * qq, v = h[n], d = fl[n] + v - lev; const b = low || lm[n] > 0 ? lm[n] : keepN(s, n); if (f <= 0 || d <= 0 || v <= b || lm[n] > 1e5) continue; const t = Math.min(v - b, k * f * d); h[n] = v - t; got += t; top += Math.max(0, v) - Math.max(0, v - t); need -= t; touch(s, i, j); }
  }
  s.vol -= top * ar; return got * ar;
}
/* шаг у края ямы: крутой песок под ногой срывается вниз */
function shake(s, x, z, r = 0.45) { const q = Math.ceil(r / CELL), a = Math.round((x + HALF) / CELL), b = Math.round((z + HALF) / CELL), fl = B.floor, h = s.h; for (let j = Math.max(1, b - q); j <= Math.min(G - 2, b + q); j++) for (let i = Math.max(1, a - q); i <= Math.min(G - 2, a + q); i++) { const n = j * G + i, y = fl[n] + h[n]; if (h[n] > 0 && Math.max(y - fl[n + 1] - h[n + 1], y - fl[n - 1] - h[n - 1], y - fl[n + G] - h[n + G], y - fl[n - G] - h[n - G]) > 0.95 * CELL) { s.rt.mov[n] = 1; touch(s, i, j); } } }
/* осыпание: внутри песок влажный и держит откос ~50°, поэтому яма идёт вниз, а не вширь; считаем только шевелящиеся куски */
const RUG = Float32Array.from({ length: G * G }, (_, n) => 0.92 + 0.16 * hash(n % G, n / G | 0));      // песок лежит неровно: где-то держится круче, где-то срывается раньше
const NB = [1, -1, G, -G, G + 1, G - 1, -G + 1, -G - 1];
const FARN = 1500;      // сколько клеток вдали от игрока можно пересмотреть за проход: дальние обвалы идут медленнее, зато цена шага не растёт с числом ям
function relax(s, me) {
  const r = s.rt, was = r.act; r.act = r.act2; r.act2 = was; r.act.fill(0); r.flip = !r.flip; r.turn = (r.turn || 0) + 1; const far = [], from = r.from || 0; let k = 0, left = FARN;
  for (let c = 0; c < NC * NC; c++) if (was[c]) { const x = (c % NC + 0.5) * 8 - HALF, z = ((c / NC | 0) + 0.5) * 8 - HALF; if (me && (x - me.x) * (x - me.x) + (z - me.z) * (z - me.z) > 169) far.push(c); else if (me && (c + r.turn) % 2 && (x - me.x) * (x - me.x) + (z - me.z) * (z - me.z) > 49 && !(r.dig && (x - r.dig.x) * (x - r.dig.x) + (z - r.dig.z) * (z - r.dig.z) < 49)) r.act[c] = 1; else slide(s, c, me ? 1 + 0.03 * s.up.wet : 1); }
  while (k < far.length && far[k] < from) k++;      // дальние - по кругу, каждый не чаще раза в четыре прохода
  for (let q = 0; q < far.length; q++) { const c = far[(k + q) % far.length]; if (left <= 0 || (c + r.turn) % 4) { r.act[c] = 1; continue; } left -= slide(s, c); if (left <= 0) r.from = c + 1; }
}
/* один кусок 8×8 м. Смотрим только клетки, у которых рядом что-то изменилось: остальные стоят и будут стоять */
function slide(s, c, wet = 1) {
  const r = s.rt, h = s.h, fl = B.floor, hi = 1.38 * CELL, lo = 0.92 * CELL, mov = r.mov, lm = B.lim, wk = r.wk, st = r.flip ? 1 : -1, a = c % NC, b = c / NC | 0, i0 = Math.max(1, a * CH), j0 = Math.max(1, b * CH), i1 = Math.min(G - 2, a * CH + CH - 1), j1 = Math.min(G - 2, b * CH + CH - 1), w = i1 - i0 + 1; let dv = 0, seen = 0;
  for (let jj = j0; jj <= j1; jj++) { const j = r.flip ? jj : j0 + j1 - jj; let n = j * G + (r.flip ? i0 : i1);
    for (let e = 0; e < w; e++, n += st) {
      if (wk[n] === 0) continue; wk[n] = 0; seen++; const bt = lm[n]; let v = h[n]; if (v <= bt) { mov[n] = 0; continue; } let y = fl[n] + v, mv = 0, best = 0, bm = 0; const lim = (mov[n] ? lo : hi) * RUG[n] * wet, dl = lim * 1.414;
      for (let q = 0; q < 8; q++) { const m = n + NB[q], L = q < 4 ? lim : dl, u = h[m], df = y - fl[m] - u; if (df <= L + 8e-4 || lm[m] > 1e5) continue; let t = Math.min(v - bt, (df - L) * (q < 4 ? 0.24 : 0.12)); if (v < t) { t = u < 0 ? Math.max(v, Math.min(t, -u)) : v; if (t < 2e-5) continue; }      // земля ниже дна осыпается только в ямы ниже дна: расчищенное она не засыпает
        if (v - t < 0 || u < 0) dv += Math.max(0, v - t) - Math.max(0, v) + Math.max(0, u + t) - Math.max(0, u); v -= t; h[m] = u + t; y -= t; mv = 1; mov[m] = 1; wk[m] = 1; if (t > best) { best = t; bm = m; } }
      mov[n] = mv; if (mv) { h[n] = v; const i = n - j * G; touch(s, i, j); if (best > 0.002 && r.fl.length < 40 && Math.random() < 0.3) r.fl.push([i * CELL - HALF, j * CELL - HALF, (bm % G - i), ((bm / G | 0) - j), best]); }
    } }
  s.vol += dv * CELL * CELL; return seen;
}
/* ---------- формулы ---------- */
function bonus(s, k) { let b = 1; for (const f of ALL) if (s.found[f.id] && f.bonus[0] === k) b += f.bonus[1] / 100; return b; }
const SQ = Math.sqrt(1.42), gain = s => Math.pow(1.8, s.loop), cap = s => 40 * Math.pow(SQ, s.up.bag) * bonus(s, "bag"), autoEvery = s => [0, 12, 10, 8.5, 7, 6, 5, 4, 3.3, 2.7, 2, 1.5, 1][s.up.auto], offHours = s => 1 + s.up.night, offEff = s => 0.5 + 0.05 * s.up.lamps;
const wait = s => [1e9, 60, 45, 32, 24, 16, 11, 8, 0][s.up.courier], museum = s => s.up.museum * 0.001 * ALL.reduce((n, f) => n + (s.found[f.id] ? 1 : 0), 0);
/* инструмент: мощность, ширина, длина, темп. Уровни остаются, когда покупаешь следующий инструмент */
const TUNE = { tp: { name: "Мощность", per: 5, cost: 14, g: 1.2 }, tw: { name: "Ширина", per: 1.2, cost: 45, g: 1.95 }, tr: { name: "Длина", per: 0.6, cost: 60, g: 3.3 }, tt: { name: "Темп", per: 1.2, cost: 60, g: 1.9 } };
const TUNED = { tp: s => "Сила +" + num1(s.tp * 1.5) + "%", tw: s => "След шире на " + s.tw * 2 + "%", tr: s => "Достаёт дальше на " + s.tr * 3 + "%", tt: s => TOOLS[s.tool].per ? "Взмахи чаще на " + s.tt * 2 + "%" : "Обороты выше, песка больше на " + s.tt * 2 + "%" };
const digRate = s => TOOLS[s.tool].p * (1 + 0.015 * s.tp) * (1 + 0.007 * s.tw) * (1 + 0.02 * s.tt) * bonus(s, "dig") * gain(s), radius = s => TOOLS[s.tool].r * (1 + 0.02 * s.tw), reach = s => TOOLS[s.tool].reach * (1 + 0.03 * s.tr), per = s => TOOLS[s.tool].per / (1 + 0.02 * s.tt), walk = s => (1 + 0.06 * s.up.boots) * bonus(s, "walk");
const mile = n => (n >= 10 ? 1.5 : 1) * (n >= 20 ? 1.5 : 1) * (n >= 30 ? 1.5 : 1), helperRate = (s, i) => HELPERS[i].p * s.help[i] * mile(s.help[i]) * (1 + 0.05 * s.mp[i]) * (1 + 0.05 * s.up.team) * (1 + 0.01 * s.up.wide) * bonus(s, "team") * gain(s);
const teamRate = s => HELPERS.reduce((t, _, i) => t + helperRate(s, i), 0), priceMul = s => (1 + 0.05 * s.up.price) * (1 + museum(s)) * bonus(s, "price") * Math.pow(1.3, s.loop);
function offer(s, kind, i) {
  if (kind === "tool") { const lock = i > s.tool + 1; return { cost: TOOLS[i].cost, lvl: s.tool >= i ? 1 : 0, max: 1, lock, why: lock ? "Сначала купите предыдущий" : "" }; }
  if (TUNE[kind]) { const u = TUNE[kind], l = s[kind], max = Math.round(u.per * TOOLS.length), lock = l < max && l >= Math.round(u.per * (s.tool + 1)); return { cost: u.cost * Math.pow(u.g, l), lvl: l, max: Math.max(max, l), lock, why: lock ? "Дальше нужен инструмент получше" : "" }; }
  if (kind === "help") { const u = HELPERS[i], lock = i > 0 && !s.help[i - 1] && !s.help[i]; return { cost: u.cost * Math.pow(u.g, s.help[i]), lvl: s.help[i], max: u.max, lock, why: lock ? "Сначала купите предыдущую" : "" }; }
  if (kind === "mp") { const lock = !s.help[i]; return { cost: (HELPERS[i].mc || HELPERS[i].cost) * 1.5 * Math.pow(1.45, s.mp[i]), lvl: s.mp[i], max: MPMAX, lock, why: lock ? "Сначала купите машину" : "" }; }
  const u = UPS[i], l = s.up[u.id], lock = !!u.need && s.up[u.need[0]] < u.need[1]; return { cost: u.cost * Math.pow(u.g, l), lvl: l, max: u.max, lock, why: lock ? `Сначала «${UPS.find(q => q.id === u.need[0]).name}», уровень ${u.need[1]}` : "" };
}
function buy(s, kind, i) {
  const o = offer(s, kind, i); if (o.lock || o.lvl >= o.max || s.money < o.cost) return false; s.money -= o.cost;
  if (kind === "tool") s.tool = i; else if (TUNE[kind]) s[kind]++; else if (kind === "help" || kind === "mp") s[kind][i]++; else s.up[UPS[i].id]++;
  return true;
}
/* процент на экране - доля убранного песка: сколько его осталось, столько и осталось работы. cleanArea - доля земли, расчищенной до дна, по ней наступает финал */
/* процент на экране - насколько пустыня выглядит убранной. Песка в глубину 28 м, поэтому кубометры обманывают: вынесли 80%, а вокруг всё те же дюны. Клетка до дна - 100%,
   а пока песок есть, она даёт 1 - корень 4-й степени из оставшейся доли: осталась половина - 16%, пятая часть - 33%. Кубометры считает sandGone */
const sum6 = a => a.reduce((p, v) => p + v, 0), cleanArea = s => s.cleared ? 1 : s.rt.done / B.on, gone = v => v < 1e-9 ? 0 : v > 1 ? 1 : v, progress = s => s.cleared ? 1 : gone(1 - sum6(s.rt.ze) / B.on), areaProgress = s => B.oz.map((n, z) => s.cleared || s.rt.zone[z] >= n * DONE ? 1 : clamp(1 - s.rt.ze[z] / n, 0, 0.999)), sandGone = s => s.cleared ? 1 : gone(1 - sum6(s.rt.zv) / sum6(B.ov)), sandLeft = s => s.cleared ? 0 : sum6(s.rt.zv) * CELL * CELL * KGM;
/* ---------- ход игры ---------- */
function bury() { base(); const out = []; for (let n = 0; n < 400; n++) for (let t = 0; t < 40; t++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * (RAD - 7), x = n < 6 ? START.x + (Math.random() - 0.5) * 16 : Math.cos(a) * r, z = n < 6 ? START.z - 7 + Math.random() * 9 : Math.sin(a) * r; if (ALL.some(f => Math.hypot(f.x - x, f.z - z) < f.r + 0.5)) continue; const k = AREAS[area(x, z)].kinds; out.push({ x, z, d: n < 6 ? at(B.h0, x, z) - 0.3 - 0.8 * Math.random() : at(B.h0, x, z) * (0.05 + 0.85 * Math.random()), k: k[Math.random() < 0.7 ? 0 : 1], got: 0 }); break; } return out; }
const runtime = () => ({ swing: 9, sell: 0, agents: [], act: new Uint8Array(NC * NC), act2: new Uint8Array(NC * NC), wk: new Uint8Array(G * G), view: new Uint8Array(NC * NC).fill(1), sav: new Uint8Array(NC * NC), cnt: new Uint8Array(NC * NC), ca: new Uint16Array(NC * NC), cz: new Uint16Array(NC * NC * 6), cv: base().cv0.slice(), zv: base().ov.slice(), ce: base().ce0.slice(), ze: base().oz.slice(), thick: new Float32Array(NC * NC), fk: new Uint16Array(NC * NC), zone: [0, 0, 0, 0, 0, 0], kp: [KEEP, KEEP, KEEP, KEEP, KEEP, KEEP], done: 0, far: new Map(), oq: new Map(), skip: new Map(), txt: [], dig: null, mov: new Uint8Array(G * G), fl: [] });
function fresh() { const b = base(); return { v: 4, deep: 11, seal: {}, chest: {}, door: {}, money: 0, bag: 0, bagV: 0, loot: {}, loop: 0, tool: 0, tp: 0, tw: 0, tr: 0, tt: 0, best: 0, help: HELPERS.map(() => 0), mp: HELPERS.map(() => 0), up: Object.fromEntries(UPS.map(u => [u.id, 0])), h: b.h0.slice(), vol: b.vol, buried: bury(), found: {}, trinkets: {}, cleared: false, post: null, kg: 0, earned: 0, time: 0, clock: 1 / 3, day: 1, sound: true, sens: 1, ts: Date.now(), rt: runtime() }; }
function earn(s, m) { s.money += m; s.earned += m; }
function sell(s) { if (s.bag <= 0 && !lootN(s)) return 0; const m = (s.bagV * (1 + 0.02 * s.up.whole * clamp(s.bag / cap(s), 0, 1)) + lootV(s)) * priceMul(s); s.bag = s.bagV = 0; s.loot = {}; s.rt.sell = 0; earn(s, m); return m; }
/* доля раскопанного у руин: 1 — всё, до основания */
function dug(s, f) { let a = 0, b = 0; const r = f.r * 0.95, st = r / 9; for (let x = -r; x <= r; x += st) for (let z = -r; z <= r; z += st) if (x * x + z * z <= r * r) { a += Math.max(0, at(s.h, f.x + x, f.z + z)); b += at(B.h0, f.x + x, f.z + z); } return clamp((1 - a / b) / 0.97, 0, 1); }
function shown(s, f) { let a = 0, n = 0; const r = f.r * 0.9, st = Math.max(CELL, r / 7); for (let x = -r; x <= r; x += st) for (let z = -r; z <= r; z += st) if (x * x + z * z <= r * r) { n++; a += clamp(1 - at(s.h, f.x + x, f.z + z) / f.h, 0, 1); } return a / n; }
function collect(s, b, ev) { b.got = 1; s.trinkets[b.k] = (s.trinkets[b.k] || 0) + 1; const a = AREAS[area(b.x, b.z)], m = (b.k === a.kinds[1] ? 3 : 1) * a.v * 60 * Math.pow(1 + s.earned / 300, 0.55) * (1 + 0.25 * s.up.luck); earn(s, m); ev.push({ t: "trinket", b, m }); }
/* дверь руины: откопана ли ниша перед ней. Пирамида ждёт печати из остальных руин */
const seals = s => RUINS.reduce((n, f) => n + (!f.seals && s.seal[f.id] ? 1 : 0), 0);
function sandAt(s, f) { let m = 0; const x = f.x + f.at[0], z = f.z + f.at[1]; for (let a = -1.2; a <= 1.21; a += 0.4) for (let b = -1.4; b <= 0.61; b += 0.4) m = Math.max(m, at(s.h, x + a, z + b)); return m; }
function door(s, f) { if (s.door[f.id]) return "open"; if (sandAt(s, f) > 0.45) return "sand"; if (f.seals && seals(s) < f.seals) return "seal"; s.door[f.id] = 1; return "new"; }
/* сундук в глубине: деньги как за w секунд копания лучшим местом и печать. key - id руины, "2" - второй сундук пирамиды */
function treasure(s, f, key) { if (s.chest[key]) return 0; s.chest[key] = 1; if (key === f.id) s.seal[f.id] = 1; const w = f.seals ? (key === f.id ? 3600 : 1500) : 700, m = w * digRate(s) * at(B.worth, f.x, f.z) * bonus(s, "luck") * (1 + 0.25 * s.up.luck) * priceMul(s) * 0.5; earn(s, m); return m; }
/* фонарь: забрать, если стоишь рядом, иначе поставить */
/* металлоискатель: ближайшая ненайденная вещь */
function detect(s, me) { if (!s.up.detector) return null; let q = null, d = 6 + 2 * s.up.detector; for (const b of s.buried) if (!b.got) { const l = Math.hypot(b.x - me.x, b.z - me.z); if (l < d) { d = l; q = { x: b.x, z: b.z, d: l, k: b.k }; } } return q; }
const open = (s, b) => at(s.h, b.x, b.z) <= b.d + 0.02;
/* ---------- машины ----------
   BODY - полуразмер, LOOK - на сколько метров вперёд смотрят, SPEED - м/с, TURN - рад/с, BITE - наименьший радиус среза. Порядок как в HELPERS */
/* BULK - во сколько раз машина крупнее исходной модели: бульдозер вдвое выше человека, экскаватор с двухэтажный дом, червь - 104 метра.
   FEEL - то же для езды и среза: червь толщиной 16 метров, длину считает LONG */
const BULK = [1.5, 1.6, 1.9, 1.6, 1.75, 2.4, 2.2, 20], FEEL = BULK.map(v => Math.min(v, 9)), BODY = [0.4, 0.45, 0.95, 0.7, 1.5, 2.4, 2.3, 0.9].map((v, i) => v * FEEL[i]), LOOK = [2.4, 3, 3.6, 0, 5, 6, 6, 5].map((v, i) => v * FEEL[i] ** 0.7), SPEED = [1.2, 2.6, 1.8, 0, 1.4, 1.6, 1, 2.95], TURN = [2.4, 2.2, 1.7, 0, 1.15, 0.6, 0.7, 1.1], BITE = [0.45, 0.7, 0.9, 1.2, 1.5, 2.2, 2.4, 1.8].map((v, i) => v * FEEL[i] ** 0.7), STEEP = 0.78, WRAP = a => Math.atan2(Math.sin(a), Math.cos(a)), OFF = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1];
const PITR = BODY.map(b => b > 6 ? b * 1.5 : 4);      // яма уже самого червя ему не помеха
const AIR = HELPERS.map(q => q.kind === "air"), STILL = HELPERS.map(q => q.kind === "static"), WORM = HELPERS.findIndex(q => q.id === "worm"), BLIMP = HELPERS.findIndex(q => q.id === "blimp"), BIG = HELPERS.map(q => ({ dozer: 1, blimp: 1, excavator: 2, worm: 3 })[q.id] || 0), CREW = ["siteA", "siteB", "siteC", "siteD"];      // бригады: у каждой свой участок, чтобы крупные машины не толпились
const LONG = 53;      // половина длины червя: ближе он к магазину не подходит
/* ближайшая к точке часть червя, который лежит наверху: он длинный, и кругом его не описать */
const along = (w, x, z, yaw) => { const ux = -Math.sin(yaw), uz = -Math.cos(yaw), k = clamp((x - w.x) * ux + (z - w.z) * uz, 8 - LONG, LONG - 8); return (w.x + ux * k - x) ** 2 + (w.z + uz * k - z) ** 2; };
const under = a => a.t === WORM && a.dive > 0.5, level = a => a.t === BLIMP ? 2 : AIR[a.t] ? 1 : under(a) ? 3 : 0;      // кто на какой высоте: на разных не сталкиваются
/* насколько глубоко точка зашла в запретное: находки, магазин, край поля, другие машины. 0 - свободно. Дирижабль висит выше находок */
function inside(s, a, x, z) {
  const b = BODY[a.t], lv = level(a); let d = Math.sqrt(x * x + z * z) - (RAD - (AIR[a.t] ? 0.8 : 3)); if (lv !== 2) for (const f of ALL) { const q = f.r + b + 0.1, e = q * q - (f.x - x) * (f.x - x) - (f.z - z) * (f.z - z); if (e > 0) d = Math.max(d, q - Math.sqrt(q * q - e)); }
  const w = a.t === WORM ? LONG : b; for (const q of STAND) d = Math.max(d, Math.min(x - SHOP.x - q[0] + w, q[1] + w - x + SHOP.x, z - SHOP.z - q[2] + w, q[3] + w - z + SHOP.z) + 0.1);
  for (const o of s.rt.agents) if (o !== a && level(o) === lv) { const q = b + BODY[o.t] + (STILL[o.t] ? 1.8 : 0.2), e = lv ? (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) : o.t === WORM ? along(o, x, z, o.yaw) : a.t === WORM ? along({ x, z }, o.x, o.z, a.yaw) : (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z); if (e < q * q) d = Math.max(d, q - Math.sqrt(e)); }
  return d > 0 ? d : 0;
}
/* то же про игрока и место, где он копает */
function close(s, a, x, z, me) { if (!me || AIR[a.t] || under(a)) return 0; const w = a.t === WORM, b = w ? LONG : BODY[a.t], g = s.rt.hole; let d = Math.max(0, w ? BODY[a.t] + (a.dive > 0.5 || a.up ? 13 : 3) - Math.sqrt(along({ x, z }, me.x, me.z, a.yaw)) : b + 0.8 - Math.hypot(me.x - x, me.z - z)); /* у червя расстояние считается до тела, а не до середины: рядом с ним можно стоять и смотреть */ if (g && s.time < g.t) d = Math.max(d, g.r + b - Math.hypot(g.x - x, g.z - z)); return d; }
/* уклон под машиной по ходу и поперёк */
function tilt(s, t, x, z, ux, uz) { const e = Math.max(0.4, BODY[t] * 0.8); return Math.max(Math.abs(surf(s, x + ux * e, z + uz * e) - surf(s, x - ux * e, z - uz * e)), Math.abs(surf(s, x - uz * e, z + ux * e) - surf(s, x + uz * e, z - ux * e))) / 2 / e; }
/* яма: высота, на которую надо подняться, чтобы уехать самым лёгким путём. Если хотя бы три стороны из восьми открыты (подножие склона, карьер), это не яма */
const P8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
function pit(s, x, z, r = 4) { let a = 1e9, b = 1e9, c = 1e9; for (const p of P8) { const y = surf(s, x + r * p[0], z + r * p[1]); if (y < a) { c = b; b = a; a = y; } else if (y < b) { c = b; b = y; } else if (y < c) c = y; } return c - surf(s, x, z); }
/* видит ли игрок точку: всё, что не за спиной и не вплотную, считаем видимым */
function seen(me, x, z) { if (!me) return false; const dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz); if (l < 6) return true; return typeof me.yaw === "number" ? (-Math.sin(me.yaw) * dx - Math.cos(me.yaw) * dz) / l > 0.2 : l < 60; }
function agents(s, me) {
  const a = s.rt.agents, c = me || { x: 0, z: START.z - 12 };
  HELPERS.forEach((u, t) => { const want = s.help[t] ? Math.min(u.ag, 1 + Math.floor(s.help[t] * 3 / u.max)) : 0; let have = 0; for (const q of a) if (q.t === t) have++; while (have++ < want) { const n = { t, x: 0, z: 0, tx: 0, tz: 0, wait: 0, yaw: 0, hd: 0, v: 0, lost: 0, dive: t === WORM ? 1 : 0, down: t === WORM, turnover: 6 }; let best = -1e9;
    for (let k = 0; k < 60; k++) { const g = Math.random() * 6.28, r = 4 + BODY[t] + Math.random() * (4 + k / 3); let x = c.x + Math.cos(g) * r, z = c.z + Math.sin(g) * r; const e = Math.hypot(x, z); if (e > RAD - 6) { x *= (RAD - 6) / e; z *= (RAD - 6) / e; } const v = -9 * (inside(s, n, x, z) + close(s, n, x, z, me)) - (AIR[t] ? 0 : 4 * tilt(s, t, x, z, 1, 0) + 3 * Math.max(0, pit(s, x, z))) - k * 0.02; if (v > best) { best = v; n.x = n.tx = x; n.z = n.tz = z; n.yaw = n.hd = g; } }
    a.push(n); } });
  return a;
}
/* точка, которую игрок указал машинам. Нет точки - работают там, где он сам. Бригады сразу бросают прежние участки */
function post(s, p) { const l = p ? Math.max(1, Math.hypot(p.x, p.z) / (RAD - 8)) : 1; s.post = p ? { x: p.x / l, z: p.z / l } : null; for (const k of CREW) s.rt[k] = null; s.rt.skip.clear(); for (const a of s.rt.agents) { a.wait = 0; a.late = 0; } }
const away = (s, a) => { const S = s.rt[CREW[BIG[a.t]]]; return S ? Math.hypot(a.x - S.x, a.z - S.z) : 0; }, TREK = t => (BIG[t] ? 12 : 8) + 14;      // дальше этого от участка машина не работает, а едет к нему
/* до участка далеко, и машину никто не видит: сразу ставим её поближе, оттуда доедет сама */
function hop(s, a, me) {
  const S = s.rt[CREW[BIG[a.t]]], hid = (x, z) => !seen(me, x, z) || Math.hypot(x - me.x, z - me.z) > 130; if (!hid(a.x, a.z)) return;
  for (let k = 0; k < 10; k++) { const g = Math.random() * 6.28, r = 8 + BODY[a.t] + Math.random() * 26, x = S.x + Math.cos(g) * r, z = S.z + Math.sin(g) * r; if (Math.hypot(x, z) > RAD - 7 || !hid(x, z) || inside(s, a, x, z) > 0 || close(s, a, x, z, me) > 0 || (!AIR[a.t] && (tilt(s, a.t, x, z, 1, 0) > 0.5 || pit(s, x, z) > 0.6))) continue; a.x = a.tx = x; a.z = a.tz = z; a.yaw = a.hd = Math.atan2(x - S.x, z - S.z); a.v = a.w = a.wait = a.lost = 0; return; }
}
/* червю нужен толстый песок: кусок и почти все соседние ещё не вычищены. Мелкое место он оставляет другим машинам */
const THICK = 2.6; function rich(s, c) { const r = s.rt, i = c % NC, j = c / NC | 0; let k = 0, n = 0; for (let b = Math.max(0, j - 1); b <= Math.min(NC - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(NC - 1, i + 1); a++) { const m = b * NC + a; if (!B.oc[m]) continue; if (!r.thick[m] && r.ca[m] < B.oc[m]) count(s, m); const ok = r.thick[m] > THICK * 1.3 && r.ca[m] < B.oc[m] * 0.1; if (m === c && !ok) return false; n++; if (ok) k++; } return k > n * 0.75; }
/* участок, который машины расчищают до дна, прежде чем перейти к соседнему. Крупные держат свой, мелкие - ближе к игроку */
function site(s, big, me) {
  const r = s.rt, k = CREW[big], q = r[k], far = big === 3 ? 115 : big ? 45 : 24, ring = big === 3 && me && !s.post, p = s.post || me || q || { x: 0, z: START.z - 14 }, tail = r.done / B.on > 0.9; let w = Math.hypot(p.x, p.z) / (RAD - 9); w = Math.max(1, w); const px = p.x / w, pz = p.z / w;
  const left = c => { const k = keepC(s, c); if (k && !r.thick[c] && r.ca[c] < B.oc[c]) count(s, c); /* ещё не измеренный кусок - не значит пустой */ return k && r.thick[c] < k * 1.4 ? 0 : B.oc[c] - r.ca[c] - r.fk[c]; }, need = c => tail ? 0 : B.oc[c] * 0.04 + 2;
  if (q && s.time < q.next) return q; if (q && (big !== 3 || q.poor || rich(s, q.c))) { q.next = s.time + 2; const dull = q.want > 0 && q.got < q.want * 0.4 && q.was - left(q.c) < 60; if (s.time > q.end) { q.end = s.time + 12; q.got = q.want = 0; q.was = left(q.c); if (dull) r.skip.set(q.c, s.time + 200); } if (left(q.c) > need(q.c) && !(r.skip.get(q.c) > s.time) && (tail || (d => d < far && (!ring || d > 60))(Math.hypot(q.x - px, q.z - pz)))) return q; }
  const hold = q && Math.hypot(q.x - px, q.z - pz) < far, thin = s.post ? 4 : 9;      // к прежнему участку привязаны, только пока он рядом с игроком или точкой. Где песка меньше, там и начинают, но далеко ради этого не уезжают
  let best = 1e9, b = -1, poor = false; if (big === 3) { for (let c = 0; c < NC * NC; c++) { if (!B.oc[c]) continue; const x = (c % NC + 0.5) * 8 - HALF, z = ((c / NC | 0) + 0.5) * 8 - HALF; if (x * x + z * z > (RAD - 14) ** 2) continue; const v = (ring ? Math.abs(Math.hypot(x - px, z - pz) - 82) : Math.hypot(x - px, z - pz)) + (q ? Math.hypot(x - q.x, z - q.z) * 0.6 : 0) + (r.skip.get(c) > s.time ? 60 : 0); if (v >= best || !rich(s, c)) continue; let w = v; for (let k = 0; k < 24 && w < best; k++) { const g = k * 0.5236, l = k < 12 ? 30 : 55; if (at(s.h, x + Math.cos(g) * l, z + Math.sin(g) * l) < THICK) w += 9; }      /* песок широкий - есть где вынырнуть во всю длину */ if (w < best) { best = w; b = c; } } poor = b < 0; }
  if (b < 0) for (let c = 0; c < NC * NC; c++) { if (!B.oc[c] || left(c) <= need(c) || r.skip.get(c) > s.time) continue; const x = (c % NC + 0.5) * 8 - HALF, z = ((c / NC | 0) + 0.5) * 8 - HALF; let v = (ring ? Math.abs(Math.hypot(x - px, z - pz) - 82) : Math.hypot(x - px, z - pz)) * (big ? 0.7 : 1.3) + (hold ? Math.hypot(x - q.x, z - q.z) * 0.6 : 0) + (keepC(s, c) ? 0 : Math.min(thin, r.thick[c]) * (big ? 0.3 : 1.5) - 14 * r.ca[c] / B.oc[c]) + (x * x + z * z > (RAD - 8) ** 2 ? 20 : 0); for (const n of [c - 1, c + 1, c - NC, c + NC]) if (B.oc[n] && r.ca[n] > B.oc[n] * 0.6) v -= 2.5; for (const e of CREW) if (e !== k && r[e] && Math.hypot(x - r[e].x, z - r[e].z) < 13) v += tail ? 4 : 12; if (v < best) { best = v; b = c; } }
  if (b < 0) { r.skip.clear(); b = q ? q.c : 0; } const x = (b % NC + 0.5) * 8 - HALF, z = ((b / NC | 0) + 0.5) * 8 - HALF; return r[k] = { c: b, x, z, next: s.time + 2, end: s.time + 20, was: left(b), got: 0, want: 0, poor };
}
/* случайная ещё не расчищенная клетка куска */
function crumb(s, c) { for (let k = 0; k < 14; k++) { const n = ((c / NC | 0) * CH + Math.random() * CH | 0) * G + (c % NC) * CH + (Math.random() * CH | 0); if (B.own[n] && s.h[n] > BED + keepN(s, n) && B.lim[n] !== 0 && !B.no[n]) return n; } for (let j = 0, o = (c / NC | 0) * CH * G + (c % NC) * CH; j < CH; j += 1) for (let i = 0; i < CH; i++) { const n = o + j * G + i; if (B.own[n] && s.h[n] > BED + keepN(s, n) && B.lim[n] !== 0 && !B.no[n]) return n; } return -1; }
/* куда ехать дальше: туда, где на участке ещё есть песок, лучше на своей высоте, подальше от ям и от других машин */
function goal(s, a, me) {
  const t = a.t, air = AIR[t], free = air || under(a), S = site(s, BIG[t], me), y0 = surf(s, a.x, a.z), fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), R = BIG[t] ? 12 : 8; let best = -1e9, bx = a.x, bz = a.z, sx = a.x, sz = a.z; const arm = (a.R || BITE[t]) * 0.65 + BODY[t] * 0.4;
  const over = (x, z) => at(s.h, x, z) - keepAt(s, x, z), trek = !STILL[t] && a.lost <= 3 && away(s, a) > TREK(t), N = trek ? 6 : !STILL[t] && a.fed < 0.7 ? 28 : 16;
  for (let q = 0; q < N; q++) {
    const g = Math.random() * 6.28, r = Math.sqrt(Math.random()) * R; let x = S.x + Math.cos(g) * r, z = S.z + Math.sin(g) * r, want = over(x, z);
    if (q > 5 && q < 10 && !STILL[t]) { const g2 = Math.random() * 6.28, r2 = 2 + BODY[t] + Math.random() * 4; x = a.x + Math.cos(g2) * r2; z = a.z + Math.sin(g2) * r2; want = over(x, z); if (Math.hypot(x - S.x, z - S.z) > R + 4) continue; }      // сначала то, что под боком
    if (q > 15) { const g2 = (q + Math.random()) * 0.5236, ux = Math.cos(g2), uz = Math.sin(g2); want = 0; for (let k = 1 + BODY[t]; k < 24; k += k < 10 ? 0.7 : 1.5) { x = a.x + ux * k; z = a.z + uz * k; if (x * x + z * z > (RAD - 1.5) * (RAD - 1.5)) break; const h = over(x, z); if (h > 0.25) { want = h; break; } } if (!want) continue; }      // голодная машина оглядывается по кругу: где ближайший песок
    else if (q > 9) { if (a.lost > 3) { x = a.x + Math.cos(g) * r; z = a.z + Math.sin(g) * r; want = over(x, z); } else { let c = S.c; if (a.fed < 0.35 && q < 15) { const i = clamp((a.x + HALF) / 8 + Math.random() * 3 - 1.5 | 0, 0, NC - 1), j = clamp((a.z + HALF) / 8 + Math.random() * 3 - 1.5 | 0, 0, NC - 1); c = j * NC + i; if (B.oc[c] - s.rt.ca[c] - s.rt.fk[c] < 40) continue; } const n = crumb(s, c); if (n < 0) continue;      // машина голодает - ищет песок рядом с собой, а не на участке
      x = n % G * CELL - HALF; z = (n / G | 0) * CELL - HALF; want = Math.max(0.3, s.h[n] - keepN(s, n)); if (t !== BLIMP) for (const f of ALL) { const e = f.r + BODY[t] + 0.2, l = Math.hypot(x - f.x, z - f.z); if (l < e) { const g = l > 0.1 ? Math.atan2(z - f.z, x - f.x) : Math.random() * 6.28; x = f.x + Math.cos(g) * e; z = f.z + Math.sin(g) * e; } } } }
    const e = Math.hypot(x, z); const lim = RAD - (air ? 1 : 3.2); if (e > lim) { x *= lim / e; z *= lim / e; }
    let px = x, pz = z; if (!free && !STILL[t] && !trek && want > BED) { const l = Math.hypot(x - a.x, z - a.z), ux = (x - a.x) / (l + 1e-6), uz = (z - a.z) / (l + 1e-6); let p = y0, d = -1; for (let k = 1; k < l; k++) { const y = surf(s, a.x + ux * k, a.z + uz * k); if (y - p > 0.55 && at(s.h, a.x + ux * k, a.z + uz * k) > 0.3) { d = k; break; } p = y; } if (d < 0 && tilt(s, t, x, z, ux, uz) > 0.45) d = l; if (d >= 0) { const k = Math.max(0, d - arm); px = a.x + ux * (d + 0.4); pz = a.z + uz * (d + 0.4); x = a.x + ux * k; z = a.z + uz * k; want = Math.max(want, over(px, pz)); } }      // песок на склоне: встать у подножия и брать оттуда, а не лезть на стену
    const dx = x - a.x, dz = z - a.z, l = Math.hypot(dx, dz) + 1e-3, y = surf(s, x, z); let v = Math.random() * 0.6 + 0.9 * Math.min(want, 3) - (want < BED ? 30 : 0) - (inside(s, a, x, z) + close(s, a, x, z, me) > 0 ? 25 : 0) - (l < BODY[t] * 2 + 0.6 ? 2 : 0) - l * 0.4;
    if (STILL[t]) v += l * 0.4 - 3 * Math.max(0, pit(s, x, z)) - (!(a.late > 2) && seen(me, x, z) ? 25 : 0); else if (free) v += air ? 0.5 * clamp(y - y0, -4, 4) : 0; else { v += 0.6 * clamp(y - y0, -3, 1.5) - 3 * Math.max(0, pit(s, x, z)) - 6 * Math.max(0, tilt(s, t, x, z, 1, 0) - 0.35); let p = y0; const lo = Math.min(y0, y); for (let k = 1; k <= 8; k++) { const w = surf(s, a.x + dx * k / 8, a.z + dz * k / 8); v -= 5 * Math.max(0, lo - 0.5 - w) + 8 * Math.max(0, Math.abs(w - p) / (l / 8 + 0.1) - 0.6); p = w; } }
    if (t === WORM) for (let k = 1; k <= 5; k++) if (at(s.h, a.x + dx * k / 5, a.z + dz * k / 5) < THICK) v -= k === 5 ? 12 : 3;
    if (!STILL[t]) v += (dx * fx + dz * fz) / l;      // лучше вперёд, чем крутиться на месте
    for (const o of s.rt.agents) if (o !== a && o.t === t && Math.hypot(o.tx - x, o.tz - z) < 4 + BODY[t]) v -= 3;
    if (v > best) { best = v; bx = x; bz = z; sx = px; sz = pz; }
  }
  a.tx = bx; a.tz = bz; a.gx = sx; a.gz = sz; return best;
}
/* на сколько круче дозволенного станет, если сделать шаг. Туда, где положе, чем сейчас, пускаем всегда. Кто застрял надолго, тому можно чуть круче */
function wall(s, a, x, z, ux, uz) { const e = BODY[a.t] * 0.5, k = tilt(s, a.t, x + ux * e, z + uz * e, ux, uz), m = a.deep > 10 ? 1.2 : a.deep > 3 || a.lost > 4 ? 1.02 : STEEP; return k < m || k < tilt(s, a.t, a.x, a.z, ux, uz) ? 0 : k - m + 0.01; }
/* руль: из дюжины направлений выбрать самое прямое, где нет ни ямы, ни стены, ни препятствия */
function steer(s, a, me) {
  const t = a.t, fly = AIR[t] || under(a), g0 = Math.atan2(a.x - a.tx, a.z - a.tz), y0 = surf(s, a.x, a.z), in0 = inside(s, a, a.x, a.z), cl0 = close(s, a, a.x, a.z, me), L = LOOK[t], st = L / 4, hole = !fly && pit(s, a.x, a.z, PITR[t]) > (BODY[t] > 1 ? 0.7 : 0.5); let best = 1e9, hd = a.yaw;
  for (const o of OFF) {
    const g = g0 + o, ux = -Math.sin(g), uz = -Math.cos(g); let c = (hole ? 0.3 : 1) * Math.abs(o) + 0.35 * Math.abs(WRAP(g - a.yaw)), p = y0; if (c >= best) continue; if (inside(s, a, a.x + ux * 0.1, a.z + uz * 0.1) > in0) c += 18; if (!fly) { if (close(s, a, a.x + ux * 0.1, a.z + uz * 0.1, me) > cl0) c += 9; const q = wall(s, a, a.x + ux * 0.1, a.z + uz * 0.1, ux, uz); if (q) c += 9 + 10 * q; }
    for (let k = 1; k <= 4 && (c < best || hole); k++) { const x = a.x + ux * st * k, z = a.z + uz * st * k, d = inside(s, a, x, z), f = close(s, a, x, z, me); if (d > in0 || (d > 0 && k > 2)) c += 14 / k + 4 * d; if (f > cl0 || (f > 0 && k > 2)) c += 8 / k + 2 * f; if (t === WORM && at(s.h, x, z) < THICK) c += 1.5; if (fly) continue; const y = surf(s, x, z), sl = Math.abs(y - p) / st; if (k < 3 && at(s.h, x, z) < 0.15 && at(s.h, a.x, a.z) > 0.15) c += 2.5;      /* с песка на голую землю без нужды не съезжает */ if (sl > 0.62) c += (3 + 16 * (sl - 0.62)) / Math.sqrt(k); p = y; if (hole) c -= clamp(y - y0, -1, 1) * 1.2; else if (k === 2 || k === 4) c += 6 * Math.max(0, pit(s, x, z) - 0.35); }
    if (c < best) { best = c; hd = g; }
  }
  a.hd = hd; a.hole = hole; return best;
}
function drive(s, a, dt, me, vs) {
  const t = a.t, dx = a.tx - a.x, dz = a.tz - a.z, l = Math.hypot(dx, dz), top = SPEED[t] * Math.min(3.2, (1 + Math.min(0.7, vs * 0.0017)) * (l > 14 ? away(s, a) > TREK(t) ? 2.6 : 1.7 : 1) * (1 + 0.06 * s.up.nav));
  if (t === WORM) burrow(s, a, dt, me);
  if (l < Math.min(BODY[t], 2.4) + 0.5 || (a.wait -= dt) <= 0) { goal(s, a, me); a.wait = 6 + Math.hypot(a.tx - a.x, a.tz - a.z) / top * 1.6; if (away(s, a) > TREK(t)) a.wait = Math.min(a.wait, 8); a.plan = 0; }
  if ((a.plan = (a.plan || 0) - dt) <= 0) { a.plan = a.deep > 3 ? 1.5 : 0.2; if (steer(s, a, me) > 16 && a.wait > 1) a.wait = 1; }
  a.deep = a.hole ? (a.deep || 0) + dt : 0;      // из ямы выбирается упорно: держит направление и срезает склон перед собой
  const turn = WRAP(a.hd - a.yaw), tr = t === WORM && a.dive < 0.95 ? 0.16 : TURN[t], w = clamp(turn * 3, -tr, tr); a.w = (a.w || 0) + clamp(w - (a.w || 0), -6 * dt, 6 * dt); a.yaw = WRAP(a.yaw + a.w * dt); const al = Math.cos(turn), want = top * clamp((al + 0.05) / 0.75, 0, 1); a.v += clamp(want - a.v, -4 * dt, 1.6 * dt);
  const ux = -Math.sin(a.yaw), uz = -Math.cos(a.yaw), x = a.x + ux * a.v * dt, z = a.z + uz * a.v * dt; a.move = a.v > 0.15; if (a.v < 1e-3) return;
  const d = inside(s, a, x, z), f = close(s, a, x, z, me); let ok = (d <= 0 || d < inside(s, a, a.x, a.z)) && (f <= 0 || f < close(s, a, a.x, a.z, me)); if (ok && !AIR[t] && !under(a)) ok = !wall(s, a, a.x + ux * 0.1, a.z + uz * 0.1, ux, uz);
  if (ok) for (const o of s.rt.agents) if (o !== a && level(o) === level(a)) { const q = BODY[t] + BODY[o.t] + 0.1, l1 = (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z); if (l1 < q * q && l1 < (o.x - a.x) * (o.x - a.x) + (o.z - a.z) * (o.z - a.z)) { ok = false; break; } }      // к другой машине вплотную не подъезжает, даже когда уходит от чего-то ещё
  if (ok) { a.x = x; a.z = z; a.lost = Math.max(0, a.lost - dt * 0.3); } else { a.v = 0; a.move = false; if (!(a.deep > 3)) a.plan = Math.min(a.plan, 0.05); a.lost = Math.min(8, a.lost + dt); }
}
/* червь: ныряет там, где песка хватает, и время от времени показывается. dive: 0 - весь наверху, 1 - под песком */
function burrow(s, a, dt, me) {
  const ux = -Math.sin(a.yaw), uz = -Math.cos(a.yaw), sandy = [-45, -30, -15, 0, 15, 30, 45, 60].every(k => at(s.h, a.x + ux * k, a.z + uz * k) > THICK);      // песок нужен под всем телом и впереди: на голое дно не выползает
  if ((a.turnover -= dt) <= 0) { a.down = !a.down; a.turnover = a.down ? 18 + Math.random() * 8 : 24 + Math.random() * 8; } if (!a.down && (!sandy || (a.dive < 0.5 && close(s, a, a.x, a.z, me) > 0))) { a.down = true; a.turnover = sandy ? 8 : 3; }
  if (!a.down && a.dive > 0.5) { const d = a.dive; a.dive = 0; a.up = 1; const busy = inside(s, a, a.x, a.z) > 0 || close(s, a, a.x, a.z, me) > 0 || tilt(s, a.t, a.x, a.z, ux, uz) > STEEP || ALL.some(f => along(a, f.x, f.z, a.yaw) < (f.r + BODY[WORM]) ** 2); a.dive = d; a.up = 0; if (busy) { a.down = true; a.turnover = 2; } }      // под машиной и на стене не всплывает
  a.dive = clamp(a.dive + (a.down ? dt : -dt) / 7, 0, 1);
}
function work(s, dt, me) {
  const rt = s.rt, ag = agents(s, me); if (!ag.length) return; if (rt.n4 % 30 === 1) for (let k = 0; k < 6; k++) rt.kp[k] = 1 - rt.zv[k] / B.ov[k] < LAST ? KEEP : 0; const cnt = HELPERS.map(() => 0); for (const a of ag) cnt[a.t]++; const V = HELPERS.map((_, i) => cnt[i] ? helperRate(s, i) / cnt[i] : 0), pay = priceMul(s) * (1 + 0.02 * s.up.sort); let ai = 0;
  for (const a of ag) {
    const t = a.t, vs = V[t]; if (!STILL[t]) { drive(s, a, dt, me, vs); if (me && t !== WORM && (rt.n4 + t) % 15 === 0 && away(s, a) > 45) hop(s, a, me); if (a.tip > 2.5 && (rt.n4 + t) % 15 === 0 && !seen(me, a.x, a.z)) for (let k = 0; k < 4; k++) { const v = goal(s, a, me); if (v > -15 && !seen(me, a.tx, a.tz) && !inside(s, a, a.tx, a.tz) && tilt(s, t, a.tx, a.tz, 1, 0) < 0.6) { a.x = a.tx; a.z = a.tz; a.v = a.tip = a.lost = 0; break; } } }      // застряла на откосе, а игрок не видит - переставляют, как насос
   
    else if ((a.wait -= dt) <= 0) { a.wait = 1.5 + Math.random() * 2; const S = site(s, 0, me); a.late = s.post && Math.hypot(a.x - S.x, a.z - S.z) > 16 ? (a.late || 0) + 1 : 0; if ((a.fed < 0.3 || at(s.h, a.x, a.z) < 0.08 + keepAt(s, a.x, a.z) || pit(s, a.x, a.z) > 1.6 || Math.hypot(a.x - S.x, a.z - S.z) > 16) && (a.late > 2 || !seen(me, a.x, a.z))) for (let k = 0; k < 4; k++) { const x = a.x, z = a.z; if (goal(s, a, me) > -15 && (a.late > 2 || !seen(me, a.tx, a.tz))) { a.x = a.tx; a.z = a.tz; a.late = 0; break; } a.tx = x; a.tz = z; } }      // насос переставляют, только пока игрок смотрит в другую сторону. К указанной точке - и на глазах, если долго не отворачивается
    a.acc = (a.acc || 0) + dt; if ((rt.n4 + ai++) % (me ? (q => q > 1600 ? 12 : q > 400 ? 8 : 4)((a.x - me.x) * (a.x - me.x) + (a.z - me.z) * (a.z - me.z)) : 4)) continue; const span = a.acc, hd = KGM * at(B.hard, a.x, a.z), vol = vs / hd, wide = vs / KGM / Math.sqrt(hd / KGM), R0 = clamp(Math.sqrt(wide / 0.45), BITE[t], BODY[t] > 2 ? 9 : 7.5) * (1 + 0.03 * s.up.wide), tip = !AIR[t] && !STILL[t] && !under(a) && tilt(s, t, a.x, a.z, -Math.sin(a.yaw), -Math.cos(a.yaw)) > 0.8; a.tip = tip ? (a.tip || 0) + span : 0; const e = AIR[t] || STILL[t] || a.tip > 0.3 ? 0 : BODY[t] * (a.hole ? 1.6 : 0.5); a.R = R0;      // стоит на крутом склоне - ровняет место под собой
    let x = a.x - Math.sin(a.yaw) * e, z = a.z - Math.cos(a.yaw) * e; if (e && a.gx !== undefined && !a.hole) { const dx = a.gx - a.x, dz = a.gz - a.z, l = Math.hypot(dx, dz), q = R0 * 0.65 + e; if (l < q * 2) { const k = Math.min(1, q / (l + 1e-6)); x = a.x + dx * k; z = a.z + dz * k; } }
    const due = vol * span, back = Math.min(a.debt || 0, due), free = a.hole || a.tip > 0 ? Math.max(0.03, wide * span * 3) : 0, got = Math.min(shave(s, x, z, R0, a.tip > 0.3 ? Math.max(due, free) : Math.max(due + back, free), a.tip > 0.3), due + back) * hd;      /* из ямы и на склоне машина пробивает себе выезд в полную силу даже в плотном песке, но платят только за обычную выработку */
    a.debt = clamp((a.debt || 0) + due - got / hd, 0, vol * 10); a.acc = 0;      // недобранное в дороге навёрстывает на месте, не больше чем вдвое быстрее обычного
         // чем мощнее машина, тем шире снимает слой, а не глубже роет под собой. Плотный песок ширину почти не сужает: иначе вместо слоя выходят канавы, и машины в них застревают
    s.kg += got; earn(s, got * at(B.worth, a.x, a.z) * pay); a.fed = (a.fed === undefined ? 1 : a.fed) + (got / (vs * span + 1e-9) - (a.fed === undefined ? 1 : a.fed)) * Math.min(1, dt); if (rt.tal) rt.tal[t] += got; const S = rt[CREW[BIG[t]]]; if (S) { S.got += got; S.want += vs * span; }
  }
}
/* inp: {x,z} точка под прицелом или null; me {x,z} игрок */
function step(s, dt, inp, me) {
  const ev = [], rt = s.rt; s.time += dt; rt.swing += dt; rt.cour = Math.max(0, (rt.cour || 0) - dt); rt.dig = null; if (s.cleared) return ev;
  const T = { per: per(s) }, room = cap(s) - s.bag; rt.full = room <= cap(s) * 1e-6;
  rt.heat = clamp((rt.heat || 0) + (inp && !rt.full ? dt / 12 : -dt / 2), 0, 1); let vigor = 1 + 0.03 * s.up.rhythm * rt.heat; if (inp && s.up.brush) for (const f of ALL) if ((f.x - inp.x) ** 2 + (f.z - inp.z) ** 2 < (f.r + 1.5) ** 2) { vigor *= 1 + 0.1 * s.up.brush; break; }      // сноровка и набор археолога
  if (inp && !rt.full) {
    let kg = 0; if (T.per) { if (rt.swing >= T.per) { rt.swing = 0; rt.pend = 1; rt.tot = T.per * digRate(s) * vigor; rt.out = rt.sg = 0; } } else kg = dt * digRate(s) * vigor;
    let end = false; if (rt.pend > 0 && rt.swing >= 0.24 * T.per) { if (!rt.out) ev.push({ t: "bite", x: inp.x, z: inp.z }); const k = Math.min(1, (rt.swing / T.per - 0.24) / 0.24 + 0.08); kg = rt.tot * k - rt.out; rt.out += kg; if (k >= 1) { rt.pend = 0; end = true; } }      // рука загребает песок постепенно, пока идёт сквозь него
    if (kg) { const wk = Math.min(1, (RAD - 5) / (Math.hypot(inp.x, inp.z) + 1e-6)), R = radius(s), hd = KGM * Math.sqrt(at(B.hard, inp.x * wk, inp.z * wk)), V = Math.min(room, kg) / hd, rr = Math.hypot(inp.x, inp.z) - RAD, fo = clamp(rr / (2 * R) + 0.5, 0, 1), got = ((fo < 1 ? take(s, inp.x, inp.z, R, V * (1 - fo), true) : 0) + (fo > 0 ? takeOut(s, inp.x, inp.z, R, V * fo) : 0)) * hd; if (rr > -7) edge(s, inp.x, inp.z); rt.low = rr < 0 && at(s.h, inp.x, inp.z) < 0.06 && at(B.lim, inp.x, inp.z) > -1; s.bag += got; if (s.bag > cap(s) * 0.998) s.bag = cap(s); s.bagV += got * at(B.worth, inp.x * wk, inp.z * wk); s.kg += got; rt.dig = { x: inp.x, z: inp.z, got, frac: got / kg }; rt.sg = (rt.sg || 0) + got; if (end) ev.push({ t: "scoop", x: inp.x, z: inp.z, got: rt.sg }); if (got > 0) dropLoot(s, inp.x, inp.z, got / digRate(s) / vigor * (1 + 0.1 * s.up.detector), ev); }
  } else rt.pend = 0;
  if (s.up.auto) { rt.sell += dt; if (rt.sell >= autoEvery(s) && (s.bag > 0 || lootN(s))) ev.push({ t: "sell", m: sell(s), auto: 1 }); }
  if (rt.dig) { const g = rt.hole || (rt.hole = {}); g.x = inp.x; g.z = inp.z; g.r = radius(s) * 1.6 + 1.2; g.t = s.time + 8; }
  rt.n4 = (rt.n4 || 0) + 1; work(s, dt, me); tick(s, ev);
  { const b = rt.dig && T.per ? 4 : 2; rt.rx = Math.min(b + 1, (rt.rx || 0) + dt * b * 60); const n = Math.min(b, rt.rx + 1e-6 | 0); rt.rx -= n; if (n) relaxOut(s, rt.dig ? 3 : 1); for (let i = 0; i < n; i++) relax(s, me); }      // на экранах 120-165 Гц песок сыплется с той же скоростью и не считается вдвое чаще
  const mg = 1.6 + 0.4 * s.up.magnet; if (me) for (const b of s.buried) if (!b.got && Math.abs(b.x - me.x) < mg && Math.abs(b.z - me.z) < mg && at(s.h, b.x, b.z) <= b.d + 0.02 + 0.15 * s.up.magnet) collect(s, b, ev);
  if ((rt.chk = (rt.chk || 0) + dt) > 0.5) { rt.chk = 0; for (const f of ALL) if (!s.found[f.id] && (f.ruin ? dug(s, f) >= 1 : at(s.h, f.x, f.z) < f.h && shown(s, f) > 0.78)) { s.found[f.id] = 1; ev.push({ t: "find", f }); } }
  if (rt.n4 % 4 === 0) for (let k = 0; k < NC * NC; k++) { const c = rt.pk = ((rt.pk || 0) + 1) % (NC * NC); if (rt.sav[c] && !rt.act[c]) { rt.txt[c] = chunkText(s, c); rt.sav[c] = 0; break; } }      // улёгшиеся куски готовим к сохранению заранее, по одному: само сохранение тогда не дёргает картинку
  if (rt.done / B.on >= DONE) { tally(s); if (rt.done / B.on >= DONE) finish(s, ev); }
  return ev;
}
/* счёт площади по кускам и оплата города за новую расчищенную землю */
function tick(s, ev) {
  const r = s.rt; for (let k = 0, left = 3; k < NC * NC && left; k++) { const c = r.ck = ((r.ck || 0) + 1) % (NC * NC); if (r.cnt[c]) { count(s, c); left--; if (r.done > s.best) { if (s.up.city) earn(s, (r.done - s.best) * B.vol / B.on * KGM * at(B.hard, (c % NC + 0.5) * 8 - HALF, ((c / NC | 0) + 0.5) * 8 - HALF) * at(B.worth, (c % NC + 0.5) * 8 - HALF, ((c / NC | 0) + 0.5) * 8 - HALF) * priceMul(s) * 0.02 * s.up.city); s.best = r.done; } } }
}
function all1(s) { s.rt.view.fill(1); s.rt.sav.fill(1); s.rt.cnt.fill(1); }
function finish(s, ev) { let kg = 0; for (let n = 0; n < G * G; n++) if (B.lim[n] < 1e5 && s.h[n] > 0) kg += s.h[n] * B.hard[n]; kg *= CELL * CELL * KGM; s.kg += kg; sell(s); earn(s, kg * priceMul(s)); for (let n = 0; n < G * G; n++) s.h[n] = Math.min(0, s.h[n]); s.vol = 0; s.rt.far.clear(); all1(s); tally(s); for (const b of s.buried) if (!b.got) collect(s, b, ev); for (const f of ALL) if (!s.found[f.id]) { s.found[f.id] = 1; ev.push({ t: "find", f }); } s.cleared = true; ev.push({ t: "clear" }); }
/* игровые сутки: 20 минут. С 5 до 21 часа идёт 15 минут, ночь короче, 5 минут. clock - доля суток, 0 - полночь */
function dayTick(s, dt) { const h = s.clock * 24, v = h >= 5 && h < 21 ? 16 / 900 : 8 / 300; s.clock += v * dt / 24; if (s.clock >= 1) { s.clock %= 1; s.day++; } }
const hhmm = s => { const m = Math.floor(s.clock * 1440 + 1e-6); return String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
/* высота светила над горизонтом (меньше нуля - ночь) и сторона света. Солнце встаёт в 6 и садится в 20 */
function sunAt(c) { const h = c * 24, d = (h - 6) / 14; if (d >= 0 && d <= 1) return { e: 0.95 * Math.sin(Math.PI * d), az: 0.9 + (d - 0.5) * 3, day: true, m: 0 }; const n = ((h - 20 + 24) % 24) / 10; return { e: -0.6 * Math.sin(Math.PI * n), az: 0.9 + (n - 0.5) * 2.6, day: false, m: 0.8 * Math.sin(Math.PI * n) }; }
function flip(s) { if (!s.cleared) return false; Object.assign(s, fresh(), { loop: s.loop + 1, found: s.found, trinkets: s.trinkets, kg: s.kg, earned: s.earned, time: s.time, sound: s.sound, sens: s.sens, clock: s.clock, day: s.day }); s.rt.sav.fill(1); return true; }
/* без игрока машины работают вполсилы (фары помогают) и роют карьер до самого дна вокруг своего участка: площадь растёт честно. Песок у находок не трогают.
   За час без игрока уходит не больше AWAY всего песка и за один раз столько же: пустыню убирает игрок, а не выключенный компьютер */
const AWAY = 0.05;
function offline(s, sec, me) {
  me = s.post || me;
  if (s.cleared || !(sec > 0)) return null; const lim = Math.min(sec, offHours(s) * 3600), v = Math.min(Math.max(0, s.vol) * 0.5, B.vol * AWAY * Math.min(1, lim / 3600), teamRate(s) * offEff(s) * lim / KGM / at(B.hard, me ? me.x : 0, me ? me.z : START.z - 12)); if (v <= 0) return null;
  const c = me || { x: 0, z: START.z - 12 }, k = Math.max(1, Math.hypot(c.x, c.z) / (RAD - 8)), cx = c.x / k, cz = c.z / k, p = priceMul(s) * (1 + 0.02 * s.up.sort), D = new Float32Array(G * G).fill(-1), ar = CELL * CELL; let kg = 0, m = 0, vol = 0;
  for (let n = 0; n < G * G; n++) if (B.own[n] && s.h[n] > 0) { const x = n % G * CELL - HALF, z = (n / G | 0) * CELL - HALF; if (B.lim[n] !== 0) D[n] = Math.hypot(x - cx, z - cz); }
  const cut = (R, go) => { let q = 0; for (let n = 0; n < G * G; n++) if (D[n] >= 0) { const t = s.h[n] - Math.max(0, (D[n] - R) * 1.2); if (t > 0) { q += t; if (go) { s.h[n] -= t; vol += t; kg += t * B.hard[n]; m += t * B.hard[n] * B.worth[n]; touch(s, n % G, n / G | 0); } } } return q * ar; };
  let a = -70, b = 2 * RAD + 20; for (let i = 0; i < 18; i++) { const R = (a + b) / 2; if (cut(R) > v) b = R; else a = R; } cut(a, true); s.vol -= vol * ar; kg *= ar * KGM; m *= ar * KGM * p; s.kg += kg; earn(s, m); tally(s); s.best = Math.max(s.best, s.rt.done); return { sec: lim, kg, m };
}
/* песок хранится кусками и только там, где его трогали */
const enc = h => 256 + clamp(Math.round(h > -5 ? (h + 5) * 1000 + 2500 : (h + 55) * 50), 0, 54900), dec10 = v => (v -= 256) >= 2500 ? (v - 2500) / 1000 - 5 : v / 50 - 55;
function chunkText(s, c) { const u = new Uint16Array(CH * CH), a = (c % NC) * CH, b = (c / NC | 0) * CH; let k = 0, ch = false, any = false; for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const n = (b + j) * G + a + i, h = s.h[n]; if (Math.abs(h - B.h0[n]) > 1e-4) ch = true; if (h !== 0) any = true; u[k++] = enc(h); } return !ch ? "" : !any ? "0" : String.fromCharCode.apply(null, u); }
/* сохранение готовится заранее, по n кусков за кадр, чтобы сама запись не дёргала игру. Возвращает, осталось ли что-то */
function prepack(s, n) { const r = s.rt; for (let c = r.pc | 0, k = 0; k < NC * NC; k++, c = (c + 1) % (NC * NC)) if (r.sav[c]) { if (n-- <= 0) { r.pc = c; return true; } r.txt[c] = chunkText(s, c); r.sav[c] = 0; } return false; }
function pack(s, pos) { const r = s.rt; for (let c = 0; c < NC * NC; c++) if (r.sav[c]) { r.txt[c] = chunkText(s, c); r.sav[c] = 0; } const h = {}; r.txt.forEach((t, c) => { if (t) h[c] = t; }); const o = Object.assign({}, s, { h, ts: Date.now(), pos, eco: 2, tool: TOOLS[s.tool].id, help: Object.fromEntries(HELPERS.map((q, i) => [q.id, s.help[i]])), mp: Object.fromEntries(HELPERS.map((q, i) => [q.id, s.mp[i]])) }); o.out = []; for (const c of r.far.values()) { if (!c.t && c.d.some(v => v > 1e-3)) c.t = String.fromCharCode.apply(null, Uint16Array.from(c.d, v => 256 + Math.min(54900, Math.round(v * 500)))); if (c.t) o.out.push([c.a, c.b, c.t]); } delete o.rt; delete o.moved; delete o.deeper; delete o.bigger; return JSON.stringify(o); }
/* прежние сохранения: инструмент и машины лежали по номеру, а уровней было меньше и шаг был крупнее. Сила покупок остаётся той же */
const OLD_TOOLS = ["hands", "scoop", "shovel", "handvac", "vac", "turbo", "jet", "core"], OLD_HELP = ["rover", "drone", "pump", "dozer"];
function levels(u, old) { if (!old) return u; const o = Object.assign({}, u); for (const k of ["bag", "price", "team", "luck", "boots", "night"]) o[k] = (u[k] || 0) * 2; o.courier = [0, 3, 5, 7, 8][u.courier | 0] || 0; o.auto = [0, 5, 6, 7, 9, 10, 12][u.auto | 0] || 0; return o; }
/* магазин переехал с края поля внутрь, и песок у старого и нового места лёг иначе. Выкопанное остаётся выкопанным: к песку прибавляется только разница между картами */
function resite(s) {
  const PH = wild(SHOP8.x, SHOP8.z, SHOP8, 0), old = (x, z) => { const a = Math.max(0, Math.abs(x - SHOP8.x) - 9.5), b = Math.max(0, Math.abs(z - SHOP8.z) - 4.2); return Math.max(wild(x, z, SHOP8, 0), PH - Math.max(0, Math.hypot(a, b) - 0.6)); };
  for (let c = 0; c < NC * NC; c++) if (s.rt.sav[c]) for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const I = (c % NC) * CH + i, J = (c / NC | 0) * CH + j, n = J * G + I, x = I * CELL - HALF, z = J * CELL - HALF; if (B.lim[n] > 1e5 || s.h[n] <= BED || Math.min(Math.hypot(x - SHOP.x, z - SHOP.z), Math.hypot(x - SHOP8.x, z - SHOP8.z)) > 49) continue; let k = 1; for (const f of RUINS10) k *= ss(f[2] + 1, f[2] + 20, Math.hypot(x - f[0], z - f[1])); s.h[n] = clamp(s.h[n] + (layer(x, z) - deeper(x, z) - old(x, z)) * k, 0.06, 30); }
}
/* переносных фонарей больше нет: кто их покупал, получает деньги назад */
const refund = o => { const n = o.up && o.up.lantern; return typeof n === "number" && n > 0 ? Math.ceil(300 * (Math.pow(1.45, Math.min(16, Math.floor(n))) - 1) / 0.45) : 0; };
function unpack(text) {
  const o = JSON.parse(text); if (!o || o.v !== 4 || !o.h || typeof o.h !== "object") throw new Error("не сохранение"); const s = fresh();
  const num = (v, a, b, d) => typeof v === "number" && isFinite(v) ? clamp(v, a, b) : d, int = (v, a, b) => Math.floor(num(v, a, b, a));
  for (const k of ["money", "bag", "bagV", "kg", "earned", "time"]) s[k] = num(o[k], 0, 1e300, 0);
  s.loop = int(o.loop, 0, 50); const old = o.eco !== 2, U = levels(o.up || {}, old), id = old ? OLD_TOOLS[int(o.tool, 0, 7)] : o.tool; s.tool = Math.max(0, TOOLS.findIndex(q => q.id === id)); s.tp = int(old ? Math.ceil(num(o.tp, 0, 10, 0) * 10 / 3) : o.tp, 0, Math.round(TUNE.tp.per * TOOLS.length)); s.tw = int(old ? num(o.tw, 0, 5, 0) * 3 : o.tw, 0, Math.round(TUNE.tw.per * TOOLS.length)); s.tr = int(o.tr, 0, Math.round(TUNE.tr.per * TOOLS.length)); s.tt = int(o.tt, 0, Math.round(TUNE.tt.per * TOOLS.length)); s.clock = o.day === undefined ? 0.3 + 0.4 * num(o.clock, 0, 1, 0.1) : num(o.clock, 0, 1, 1 / 3) % 1; s.day = int(o.day, 1, 1e6, 1);
  const oh = o.help || {}, om = o.mp || {}; s.help = HELPERS.map(q => int(old ? oh[OLD_HELP.indexOf(q.id)] : oh[q.id], 0, q.max)); s.mp = HELPERS.map(q => int(om[q.id], 0, MPMAX)); for (const u of UPS) s.up[u.id] = int(U[u.id], 0, u.max); for (const k of ["seal", "chest", "door"]) for (const f of RUINS) for (const e of ["", "2"]) if (o[k] && o[k][f.id + e]) s[k][f.id + e] = 1; s.money += refund(o);
  const now = o.deep >= 8 && o.deep <= 11, dec = o.deep >= 10 ? dec10 : v => (v -= 256) >= 2500 ? (v - 2500) / 1700 - 5 : v / 50 - 55; if (now) for (const key in o.h) { const c = +key, t = o.h[key], zero = t === "0"; if (!(c >= 0 && c < NC * NC) || typeof t !== "string" || (!zero && t.length !== CH * CH)) throw new Error("битый песок"); const a = (c % NC) * CH, b = (c / NC | 0) * CH; let k = 0; for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) s.h[(b + j) * G + a + i] = zero ? 0 : dec(t.charCodeAt(k++)); s.rt.sav[c] = 1; }
  if (o.deep === 8 && !o.cleared) resite(s);
  /* земля ушла вниз, а поверхность и ямы остались где были. Под новыми большими руинами песок лежит заново */
  if (now && o.deep < 11 && !o.cleared) { for (let c = 0; c < NC * NC; c++) if (s.rt.sav[c]) for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) { const I = (c % NC) * CH + i, J = (c / NC | 0) * CH + j, n = J * G + I, x = I * CELL - HALF, z = J * CELL - HALF; if (B.lim[n] > 1e5) continue; const d = deeper(x, z) - (o.deep < 10 ? 0 : deeper10(x, z)); if (Math.abs(d) > 1e-3) s.h[n] = Math.max(0, s.h[n] + d); } for (const f of RUINS) { const k = Math.ceil((f.r + 1) / CELL), a = Math.round((f.x + HALF) / CELL), b = Math.round((f.z + HALF) / CELL); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (i * i + j * j <= k * k) { const n = (b + j) * G + a + i; s.h[n] = B.h0[n]; } } if (o.deep < 10) s.deeper = true; else s.bigger = true; }
  let v = 0; for (let n = 0; n < G * G; n++) { if (B.lim[n] > 1e5) s.h[n] = 0; else if (s.h[n] < 0) s.h[n] = 0; v += Math.max(0, s.h[n]); } s.vol = v * CELL * CELL;
  if (now) s.buried = (Array.isArray(o.buried) ? o.buried : []).slice(0, 600).filter(q => q && Object.hasOwn(KINDS, q.k)).map(q => ({ x: num(q.x, -RAD, RAD, 0), z: num(q.z, -RAD, RAD, 0), d: num(q.d, 0, 60, 0) + (o.deep < 11 ? deeper(num(q.x, -RAD, RAD, 0), num(q.z, -RAD, RAD, 0)) - (o.deep < 10 ? 0 : deeper10(num(q.x, -RAD, RAD, 0), num(q.z, -RAD, RAD, 0))) : 0), k: q.k, got: q.got ? 1 : 0 }));
  if (now && Array.isArray(o.out)) for (const q of o.out.slice(0, OUTN)) { if (!Array.isArray(q) || !Number.isInteger(q[0]) || !Number.isInteger(q[1]) || typeof q[2] !== "string" || q[2].length !== CH * CH) continue; const c = ocell(s, q[0] * CH, q[1] * CH, 1); for (let k = 0; k < CH * CH; k++) c.d[k] = Math.max(0, (q[2].charCodeAt(k) - 256) / 500); c.t = q[2]; c.u = 1; }
  s.loot = {}; for (const k in LOOT) { const q = (o.loot || {})[k]; if (q && int(q.n, 0, 1e6)) s.loot[k] = { n: int(q.n, 0, 1e6), v: num(q.v, 0, 1e300, 0) }; }
  s.found = {}; for (const f of ALL) if (o.found && o.found[f.id]) s.found[f.id] = 1; s.trinkets = {}; for (const k in KINDS) { const c = int((o.trinkets || {})[k], 0, 1e9); if (c) s.trinkets[k] = c; }
  s.cleared = o.deep >= 10 && !!o.cleared; if (o.post && Number.isFinite(o.post.x) && Number.isFinite(o.post.z)) post(s, o.post); tally(s); s.best = Math.max(s.rt.done, o.deep >= 10 ? int(o.best, 0, B.on) : 0); s.sound = o.sound !== false; s.sens = num(o.sens, 0.2, 3, 1); s.ts = num(o.ts, 0, 1e15, Date.now()); s.bag = Math.min(s.bag, cap(s)); s.moved = !now; s.pos = now && Array.isArray(o.pos) && [0, 1, 2, 3].every(i => typeof o.pos[i] === "number" && isFinite(o.pos[i])) ? o.pos.slice(0, 4) : null;
  return s;
}
const api = { lift, heave, plow, calm, stoneTop, HW, HL, HH, ND, DW, seals, door, sandAt, treasure, deeper10, G, CH, NC, CELL, SIZE, HALF, RAD, KGM, DONE, TOOLS, HELPERS, UPS, AREAS, KINDS, ALL, RUINS, dug, fmt, noise, fbm, hash, ss, clamp, mix, area, worth, ground, base, at, surf, pit, tilt, seen, inside, BODY, BULK, PITR, LONG, cleanArea, sandGone, sandLeft, KEEP, keepAt, flyFuel, flyTop, flyUp, flyRun, agents, post, shave, outside, prepack, dayTick, hhmm, sunAt, layer, deeper, outH, outS, outInfo, shopAt, shopY, STAND, AWAY, take, relax, shake, LOOT, dropLoot, lootN, lootV, bonus, cap, digRate, radius, helperRate, teamRate, priceMul, progress, areaProgress, tally, count, detect, offer, buy, TUNE, TUNED, reach, per, walk, museum, offEff, MPMAX, HMAX, BED, OWN, START, pads,  fresh, sell, shown, open, step, finish, flip, offline, wait, SHOP, pack, unpack, autoEvery };
if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Core = api;
})(typeof window !== "undefined" ? window : globalThis);
