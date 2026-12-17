import type { LocaleData } from './LocaleKeys';

export const ru: LocaleData = {
  preloader_start: 'Нажмите, чтобы начать',
  menu_title: 'Шаблон Phaser',
  btn_play: 'Играть',
  btn_resume: 'Продолжить',
  btn_settings: 'Настройки',
  btn_menu: 'В меню',
  settings_title: 'Настройки',
  pause_title: 'Пауза',
  language_title: 'Язык',
  load_error: 'Не удалось загрузить игру',
  load_retry: 'Повторить',
  ad_label: 'Реклама',
  ad_unavailable: 'Реклама недоступна',
  ad_retry: 'Повтор через {seconds} с',
  ad_soon: 'Реклама через',

  // Russian has three plural forms: 1 шар, 2 шара, 5 шаров.
  demo_subtitle:
    'Демо: лопните как можно больше шаров за {seconds} {seconds|секунду|секунды|секунд}',
  demo_best: 'Рекорд: {count} {count|шар|шара|шаров}',
  demo_result_title: 'Время вышло!',
  demo_result_score: '{count} {count|шар|шара|шаров}',
  demo_result_record: 'Новый рекорд!',
  demo_btn_again: 'Ещё раз',
  demo_btn_continue: '+{seconds} с',
};
