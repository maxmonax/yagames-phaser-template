import type { LocaleData } from './LocaleKeys';

export const es: LocaleData = {
  preloader_start: 'Toca para empezar',
  menu_title: 'Plantilla Phaser',
  btn_play: 'Jugar',
  btn_resume: 'Continuar',
  btn_settings: 'Ajustes',
  btn_menu: 'Menú',
  settings_title: 'Ajustes',
  pause_title: 'Pausa',
  language_title: 'Idioma',
  load_error: 'No se pudo cargar el juego',
  load_retry: 'Reintentar',
  ad_label: 'Anuncio',
  ad_unavailable: 'Sin anuncios disponibles',
  ad_retry: 'Reintentar en {seconds} s',
  ad_soon: 'Anuncio en',

  // Plural forms: one|many|other; "many" (a million and more) falls back to the last form.
  demo_subtitle:
    'Demo: revienta todas las burbujas que puedas en {seconds} {seconds|segundo|segundos}',
  demo_best: 'Récord: {count} {count|burbuja|burbujas}',
  demo_result_title: '¡Se acabó el tiempo!',
  demo_result_score: '{count} {count|burbuja|burbujas}',
  demo_result_record: '¡Nuevo récord!',
  demo_btn_again: 'Jugar otra vez',
  demo_btn_continue: '+{seconds} s',
};
