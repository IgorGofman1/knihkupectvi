// ОБЩИЕ правила валидации формы заказа.
// Этот файл работает и в браузере (подключается как <script>), и в Node.js (require).
// Так правила описаны один раз, а проверка выполняется ДВАЖДЫ:
//   1) на фронтенде — чтобы сразу показать ошибку пользователю;
//   2) на бэкенде — потому что запрос можно отправить в обход браузера.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();          // Node.js
  } else {
    root.OrderValidation = factory();    // браузер → window.OrderValidation
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Буквы любого алфавита (включая č, ř, ž…), пробел, дефис, апостроф
  var NAME_RE = /^[\p{L}][\p{L}\s'’-]*$/u;
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var PHONE_RE = /^(\+42[01])?\d{9}$/;   // CZ/SK: 777123456 или +420777123456
  var ZIP_RE = /^\d{5}$/;                // PSČ: 5 цифр

  var RULES = {
    firstName: { min: 2, max: 50 },
    lastName: { min: 2, max: 50 },
    email: { max: 100 },
    phone: {},
    street: { min: 3, max: 100 },
    city: { min: 2, max: 60 },
    zip: {},
    note: { max: 500 },
  };

  function str(v) {
    return typeof v === 'string' ? v.trim() : '';
  }

  function checkLength(value, rule, label) {
    if (rule.min && value.length < rule.min) return label + ' musí mít alespoň ' + rule.min + ' znaky.';
    if (rule.max && value.length > rule.max) return label + ' může mít nejvýše ' + rule.max + ' znaků.';
    return null;
  }

  // Принимает данные формы, возвращает { valid, errors, values }.
  // errors — объект { имяПоля: 'текст ошибки' }, values — очищенные данные.
  function validateCustomer(input) {
    input = input || {};
    var errors = {};
    var v = {
      firstName: str(input.firstName),
      lastName: str(input.lastName),
      email: str(input.email).toLowerCase(),
      phone: str(input.phone).replace(/[\s-]/g, ''),
      street: str(input.street),
      city: str(input.city),
      zip: str(input.zip).replace(/\s/g, ''),
      note: str(input.note),
      gdprConsent: input.gdprConsent === true || input.gdprConsent === 'on' || input.gdprConsent === 'true',
    };

    // Jméno a příjmení
    [['firstName', 'Jméno'], ['lastName', 'Příjmení']].forEach(function (f) {
      var key = f[0], label = f[1];
      if (!v[key]) errors[key] = label + ' je povinné.';
      else errors[key] = checkLength(v[key], RULES[key], label) ||
        (NAME_RE.test(v[key]) ? null : label + ' smí obsahovat pouze písmena, mezery a pomlčky.');
    });

    // E-mail
    if (!v.email) errors.email = 'E-mail je povinný.';
    else if (v.email.length > RULES.email.max) errors.email = 'E-mail je příliš dlouhý.';
    else if (!EMAIL_RE.test(v.email)) errors.email = 'Zadejte e-mail ve správném formátu (např. jan@example.cz).';

    // Telefon
    if (!v.phone) errors.phone = 'Telefon je povinný.';
    else if (!PHONE_RE.test(v.phone)) errors.phone = 'Zadejte 9místné číslo, případně s předvolbou +420 / +421.';

    // Ulice a číslo popisné
    if (!v.street) errors.street = 'Ulice a číslo popisné jsou povinné.';
    else errors.street = checkLength(v.street, RULES.street, 'Ulice') ||
      (/\d/.test(v.street) ? null : 'Uveďte také číslo popisné.');

    // Město
    if (!v.city) errors.city = 'Město je povinné.';
    else errors.city = checkLength(v.city, RULES.city, 'Město');

    // PSČ
    if (!v.zip) errors.zip = 'PSČ je povinné.';
    else if (!ZIP_RE.test(v.zip)) errors.zip = 'PSČ musí mít 5 číslic (např. 110 00).';

    // Poznámka (nepovinná)
    if (v.note.length > RULES.note.max) errors.note = 'Poznámka může mít nejvýše ' + RULES.note.max + ' znaků.';

    // Souhlas se zpracováním osobních údajů
    if (!v.gdprConsent) errors.gdprConsent = 'Pro dokončení objednávky je nutný souhlas.';

    // Убираем поля без ошибок
    Object.keys(errors).forEach(function (k) { if (!errors[k]) delete errors[k]; });

    return { valid: Object.keys(errors).length === 0, errors: errors, values: v };
  }

  return { validateCustomer: validateCustomer, RULES: RULES };
});
