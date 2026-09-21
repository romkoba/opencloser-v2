import type { TranscriptLine } from "../../talk-ratio";
import type { Archetype } from "../../objection-engine-v2";

export const ARCHETYPES: Archetype[] = [
  {
    id: "expensive",
    label: "Дорого",
    triggers: ["дорого", "не по бюджету", "ціна", "too expensive"],
    core_response: "Розкласти на вартість місяця та порівняти з ціною бездіяльності",
    framework: "Monthly Cost Reframe",
    urgency: "high",
  },
  {
    id: "let_me_think",
    label: "Подумаю",
    triggers: ["подумаю", "мені треба подумати", "let me think", "need to think"],
    core_response: "Прояснити що саме незрозуміло і домовитись про дату",
    framework: "Clarify + Date Commit",
    urgency: "medium",
  },
  {
    id: "authority",
    label: "Авторитет",
    triggers: ["talk to my boss", "мені треба поговорити з", "my cto"],
    core_response: "Ідентифікувати справжнього DM",
    framework: "MEDDPICC economic buyer",
    urgency: "high",
  },
  {
    id: "competitor",
    label: "Конкурент",
    triggers: ["half the price", "у конкурента", "we're on", "ми на"],
    core_response: "Не атакуй конкурента — знайди differentiator",
    framework: "Value diff",
    urgency: "medium",
  },
];

/**
 * Healthy discovery call — pain surfaced, success criteria named,
 * champion language, budget stated. Ready to advance to proposal.
 */
export const HEALTHY_DISCOVERY: TranscriptLine[] = [
  { role: "model", text: "Вітаю, мене звати Роман. Маєте 15 хвилин обговорити?" },
  { role: "user", text: "Так, давайте." },
  { role: "model", text: "Розкажіть як зараз побудований процес виходу на нових лідів?" },
  { role: "user", text: "У нас команда 4 SDR, ми користуємось HubSpot, вручну шукаємо контакти на LinkedIn." },
  { role: "model", text: "Що в цьому процесі зараз не працює?" },
  { role: "user", text: "Ми втрачаємо 20 годин на тиждень на ручний пошук — це проблема." },
  { role: "model", text: "Що це вам коштує?" },
  { role: "user", text: "Приблизно 30 годин на місяць команди, і найголовніше — success would mean returning those hours to actual outreach." },
  { role: "model", text: "Хто вирішує запуск нових інструментів у вас?" },
  { role: "user", text: "Я + мій CTO Anna. Ми маємо бюджет $500 на місяць на новий tool. Хотіли б стартувати by Q1." },
  { role: "user", text: "Наша команда could really use this. Коли ми запустимо — чи допоможете з онбордингом?" },
];

/**
 * Objection-heavy call — prospect said "expensive" and "let me think"
 * back to back, agent said "thanks for your time" — classic failure mode.
 */
export const OBJECTION_STORM: TranscriptLine[] = [
  { role: "model", text: "Вітаю, давайте розповім про наш продукт." },
  { role: "user", text: "Ок." },
  { role: "model", text: "Це allows you to scale outreach 10x. Наша ціна — $500 на місяць." },
  { role: "user", text: "Це занадто дорого для нас." },
  { role: "model", text: "Розумію." },
  { role: "user", text: "Мені треба подумати." },
  { role: "model", text: "Ок, дякую за ваш час." },
];

/**
 * Monologue — agent uses 12 long turns, prospect says "ok".
 */
export const MONOLOGUE_CALL: TranscriptLine[] = (() => {
  const t: TranscriptLine[] = [];
  for (let i = 0; i < 12; i++) {
    t.push({ role: "model", text: "Ось як наш продукт вирішує це " + "слово ".repeat(50) });
    t.push({ role: "user", text: "ok" });
  }
  return t;
})();

/**
 * Ready-to-close — explicit interest, no open objections.
 */
export const READY_TO_CLOSE: TranscriptLine[] = [
  { role: "model", text: "Отже, ми домовились по обʼєму." },
  { role: "user", text: "Так, наша команда would really use this. We have budget of $500 per month. Мій CTO Anna погоджується. When can we start? Давайте пробувати." },
  { role: "user", text: "Success would mean +20 hours per week back." },
];
