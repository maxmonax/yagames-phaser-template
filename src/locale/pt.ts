import type { LocaleData } from './LocaleKeys';

/** Brazilian Portuguese: most Portuguese-speaking players of web game portals. */
export const pt: LocaleData = {
  preloader_start: 'Toque para começar',
  menu_title: 'Modelo Phaser',
  btn_play: 'Jogar',
  btn_resume: 'Continuar',
  btn_settings: 'Configurações',
  btn_menu: 'Menu',
  settings_title: 'Configurações',
  pause_title: 'Pausa',
  language_title: 'Idioma',
  load_error: 'Não foi possível carregar o jogo',
  load_retry: 'Tentar novamente',
  ad_label: 'Anúncio',
  ad_unavailable: 'Sem anúncio disponível',
  ad_retry: 'Tente em {seconds} s',
  ad_soon: 'Anúncio em',

  // Plural forms: one|many|other; "many" (a million and more) falls back to the last form.
  demo_subtitle:
    'Demo: estoure o máximo de bolhas que puder em {seconds} {seconds|segundo|segundos}',
  demo_best: 'Recorde: {count} {count|bolha|bolhas}',
  demo_result_title: 'Acabou o tempo!',
  demo_result_score: '{count} {count|bolha|bolhas}',
  demo_result_record: 'Novo recorde!',
  demo_btn_again: 'Jogar de novo',
  demo_btn_continue: '+{seconds} s',
};
