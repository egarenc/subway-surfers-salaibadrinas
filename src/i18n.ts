// Two languages: Catalan (default) and Spanish.
import { load, save } from './storage';

export type Lang = 'ca' | 'es';
const S = {
  ca: {
    title: 'Subway Run Edifici IE Sala i Badrinas', titleLine1: 'Subway Run Edifici', titleLine2: 'IE Sala i Badrinas', tagline: 'Dels barracons fins a la parcel·la del futur edifici.', play: 'Jugar', best: 'Rècord', coinsTotal: 'Monedes',
    ctrlKeys: '← → / A D canviar de carril · ↑ W Espai saltar · ↓ S rodar · Esc pausa',
    ctrlTouch: 'Llisca a esquerra/dreta per canviar de carril · amunt per saltar · avall per rodar',
    tapToStart: 'Toca o prem Espai per començar', paused: 'Pausa', resume: 'Continuar', restart: 'Tornar a començar', home: 'Inici',
    over: 'T’han atrapat!', score: 'Puntuació', coins: 'Monedes', distance: 'Distància', newBest: 'Nou rècord!', again: 'Tornar a jugar',
    preparing: 'Preparant…', loading: 'Carregant', loadFail: 'No s’ha pogut carregar. Actualitza la pàgina.',
    hintJumpKeys: 'Prem ↑ per saltar', hintJumpTouch: 'Llisca amunt per saltar',
    hintSlideKeys: 'Prem ↓ per passar per sota', hintSlideTouch: 'Llisca avall per passar per sota',
    hintLaneKeys: 'Prem ← → per esquivar', hintLaneTouch: 'Llisca a esquerra o dreta per esquivar',
    hintRamp: 'Puja per la rampa per sobre dels obstacles',
    magnet: 'Imant', shoes: 'Sabatilles de salt', double: 'Puntuació doble', careful: 'Compte! Un altre cop i t’atraparan', mute: 'Silenci', sound: 'So',
    mult: 'Multiplicador', meters: 'm', lang: 'Idioma', boy: 'Noi', girl: 'Noia',
    zoneReached: 'Zona assolida',
    zoneBarracones: 'Barracons de l’escola',
    zoneArboleda: 'Parc i arbreda',
    zoneIndustrial: 'Carrers industrials',
    zoneUnifamiliar: 'Carrers unifamiliars',
    zoneDescampado: 'Descampat',
    zoneParcela: 'Parcel·la del futur edifici',
    zoneParcelaArrived: 'Parcel·la del futur edifici! Volem l’edifici definitiu!',
    signSchoolTitle: 'IE SALA I BADRINAS',
    signBarraconesSub: 'ESCOLA EN BARRACONS',
    signBarraconesClaim: 'VOLEM L’EDIFICI DEFINITIU!',
    signParcelaTitle: 'PARCEL·LA FUTUR EDIFICI',
    signParcelaClaim: 'IE SALA I BADRINAS · EDIFICI JA!',
    politicianLine1: 'BLA BLA',
    politicianLine2: 'falses promeses...',
    specSignLine1: 'EN VENDA',
    specSignLine2: 'ESPECULACIÓ IMMOBILIÀRIA',
  },
  es: {
    title: 'Subway Run Edifici IE Sala i Badrinas', titleLine1: 'Subway Run Edifici', titleLine2: 'IE Sala i Badrinas', tagline: 'De los barracones hasta la parcela del futuro edificio.', play: 'Jugar', best: 'Récord', coinsTotal: 'Monedas',
    ctrlKeys: '← → / A D cambiar de carril · ↑ W Espacio saltar · ↓ S rodar · Esc pausa',
    ctrlTouch: 'Desliza a izquierda/derecha para cambiar de carril · arriba para saltar · abajo para rodar',
    tapToStart: 'Toca o pulsa Espacio para empezar', paused: 'Pausa', resume: 'Continuar', restart: 'Reiniciar', home: 'Inicio',
    over: '¡Te han atrapado!', score: 'Puntuación', coins: 'Monedas', distance: 'Distancia', newBest: '¡Nuevo récord!', again: 'Volver a jugar',
    preparing: 'Preparando…', loading: 'Cargando', loadFail: 'No se ha podido cargar. Actualiza la página.',
    hintJumpKeys: 'Pulsa ↑ para saltar', hintJumpTouch: 'Desliza arriba para saltar',
    hintSlideKeys: 'Pulsa ↓ para pasar por debajo', hintSlideTouch: 'Desliza abajo para pasar por debajo',
    hintLaneKeys: 'Pulsa ← → para esquivar', hintLaneTouch: 'Desliza a izquierda o derecha para esquivar',
    hintRamp: 'Sube por la rampa por encima de los obstáculos',
    magnet: 'Imán', shoes: 'Zapatillas de salto', double: 'Puntuación doble', careful: '¡Cuidado! Un golpe más y te atraparán', mute: 'Silencio', sound: 'Sonido',
    mult: 'Multiplicador', meters: 'm', lang: 'Idioma', boy: 'Chico', girl: 'Chica',
    zoneReached: 'Zona alcanzada',
    zoneBarracones: 'Barracones de la escuela',
    zoneArboleda: 'Parque y arboleda',
    zoneIndustrial: 'Calles industriales',
    zoneUnifamiliar: 'Calles unifamiliares',
    zoneDescampado: 'Descampado',
    zoneParcela: 'Parcela del futuro edificio',
    zoneParcelaArrived: '¡Parcela del futuro edificio! ¡Queremos el edificio definitivo!',
    signSchoolTitle: 'IE SALA I BADRINAS',
    signBarraconesSub: 'ESCUELA EN BARRACONES',
    signBarraconesClaim: '¡QUEREMOS EL EDIFICIO DEFINITIVO!',
    signParcelaTitle: 'PARCELA FUTURO EDIFICIO',
    signParcelaClaim: 'IE SALA I BADRINAS · ¡EDIFICIO YA!',
    politicianLine1: 'BLA BLA',
    politicianLine2: 'falsas promesas...',
    specSignLine1: 'EN VENTA',
    specSignLine2: 'ESPECULACIÓN INMOBILIARIA',
  },
};
export type Key = keyof (typeof S)['ca'];

export function detectLang(): Lang {
  const saved = load<string | null>('lang', null);
  if (saved === 'ca' || saved === 'es') return saved;
  return 'ca';
}

let lang: Lang = detectLang();
export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
  save('lang', l);
  document.documentElement.lang = l;
}
export const t = (k: Key) => S[lang][k];
export const LANGS: Lang[] = ['ca', 'es'];
export const LANG_LABEL: Record<Lang, string> = { ca: 'Català', es: 'Español' };
