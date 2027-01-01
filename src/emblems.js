// The sticker for each game, drawn with a fat marker on coloured paper: [paper, drawing in a 100 x 100 box].
// `i` is the ink outline every shape shares; the other letters are flat fills. Used by the home and lobby cards.
(function () {
  'use strict';
  const LM = window.LM = window.LM || {};
  const ART = {
    // a dining chair that is definitely not a person
    ph: ['mint', `<path class="i w" d="M31 12L69 9L71 47L30 49Z"/><path class="i r" d="M38 19L62 17L63 40L38 42Z"/>
      <ellipse class="i b" cx="45" cy="29" rx="7" ry="8.5"/><ellipse class="i b" cx="58" cy="28" rx="7" ry="8.5"/><circle class="k" cx="47" cy="31" r="3"/><circle class="k" cx="60" cy="30" r="3"/>
      <path class="i w" d="M24 50L77 47L81 58L21 61Z"/><path class="i w" d="M25 61L33 60L32 84L25 84Z"/><path class="i w" d="M69 59L77 58L77 84L69 84Z"/>
      <path class="i r" d="M17 83C22 79 30 80 34 84L34 91L15 91Z"/><path class="i r" d="M67 84C72 79 81 80 86 85L87 91L67 91Z"/>`],
    // a bomb with its gloves up
    bomb: ['butter', `<path class="i n" d="M53 27C55 12 66 9 74 15"/><path class="i r" d="M73 4L78 11L87 9L82 17L88 24L79 22L74 30L72 21L63 19L71 14Z"/>
      <path class="i s" d="M42 24L60 22L62 33L42 34Z"/><path class="i d" d="M50 31C71 30 81 45 79 60C77 77 65 86 50 86C34 86 22 76 21 60C20 44 32 32 50 31Z"/>
      <path class="i b" d="M34 50L48 55C47 63 36 63 34 50Z"/><path class="i b" d="M68 49L54 55C56 63 66 62 68 49Z"/><circle class="k" cx="43" cy="57" r="2.6"/><circle class="k" cx="59" cy="57" r="2.6"/><path class="i n lt" d="M41 74C47 69 55 69 61 74"/>
      <path class="i r" d="M7 61C5 50 17 45 24 51C31 57 28 70 20 72C12 73 8 69 7 61Z"/><path class="i r" d="M93 58C94 47 82 43 76 50C70 57 74 69 82 70C90 70 93 66 93 58Z"/>`],
    // somebody with a sack on their head, at the end of a torch beam
    slash: ['tomato', `<path class="i y" d="M50 4L96 30L92 94L8 95L4 34Z"/><path class="i w" d="M30 20C38 10 62 9 70 19C76 32 77 52 72 66L62 72L39 73L28 66C23 50 24 33 30 20Z"/>
      <path class="k" d="M34 38C40 33 47 36 47 43C43 50 35 49 34 38Z"/><path class="k" d="M66 37C60 32 53 36 53 43C57 50 65 48 66 37Z"/>
      <path class="i n" d="M38 60L62 58M42 55L43 64M49 55L50 64M56 54L57 63"/><path class="i n" d="M50 11L51 21M46 14L55 13M47 19L56 18"/>
      <path class="i d" d="M10 95C12 78 26 70 38 72L50 79L63 71C77 70 89 80 91 94Z"/><path class="i r" d="M38 71L62 70L58 80L43 81Z"/>`],
    // the knife, and the tag the constable tied on it
    mur: ['bone', `<path class="i s" d="M49 5C59 16 61 36 58 54L42 55C39 36 41 17 49 5Z"/><path class="i n" d="M50 16L50 50"/><path class="i y" d="M29 54L71 51L72 61L30 64Z"/>
      <path class="i d" d="M43 63L57 62L59 88C54 93 47 93 42 89Z"/><path class="i r" d="M57 20C66 32 62 42 57 42C51 42 50 33 57 20Z"/>
      <path class="i n" d="M56 76C66 70 70 78 74 76"/><path class="i b" d="M73 68L94 64L97 82L77 86L70 78Z"/><circle class="k" cx="77" cy="76" r="1.9"/><path class="i n" d="M83 74L91 72M84 79L92 77"/>`],
    // a box doing a runner with the lamp
    move: ['peach', `<path class="i y" d="M57 7L82 4L92 24L53 28Z"/><path class="i n" d="M73 27L74 42"/><path class="i r" d="M20 24L44 20L48 43L24 46Z"/><path class="i n" d="M25 31L45 28"/>
      <path class="i c" d="M14 42L84 38L87 76L17 79Z"/><path class="i w" d="M45 41L57 40L59 77L47 78Z"/><path class="i c" d="M14 42L4 53L9 56L17 50Z"/><path class="i c" d="M84 38L96 49L91 53L85 47Z"/>
      <path class="i n" d="M31 79L21 92L10 88M68 77L76 90L89 88"/>`],
    // Mortimer's owl
    shuf: ['lilac', `<path class="i b" d="M16 10L82 5L87 90L21 95Z"/><path class="i c" d="M31 24L41 31L60 30L69 21C76 34 76 58 70 70C62 82 42 83 34 72C27 60 26 38 31 24Z"/>
      <circle class="i y" cx="41" cy="44" r="10.5"/><circle class="i y" cx="61" cy="43" r="10.5"/><circle class="k" cx="42" cy="45" r="4.6"/><circle class="k" cx="60" cy="44" r="4.6"/><path class="i r" d="M47 53L56 52L52 62Z"/>
      <path class="i n" d="M41 68C44 71 47 71 49 68C52 71 55 71 57 67"/><path class="r" d="M22 17C25 13 29 15 27 20L23 25L19 21C18 17 20 15 22 17Z"/><path class="r" d="M81 83C78 87 74 85 76 80L80 75L84 79C85 83 83 85 81 83Z"/>`],
    // one red rubber ball, one face
    dodge: ['teal', `<path class="i n" d="M4 31L20 36M2 50L16 50M5 69L20 64"/><path class="i w" d="M58 18C80 12 95 29 94 51C93 73 79 87 60 83C48 79 45 64 47 50C47 35 49 23 58 18Z"/>
      <path class="i n" d="M71 37L80 43L72 48M90 38L83 43L90 48M71 66C76 59 84 60 88 66"/><path class="i r" d="M43 20C60 20 62 36 60 51C59 67 56 80 42 80C26 80 15 67 15 50C15 33 27 20 43 20Z"/><path class="i n" d="M22 34C34 41 46 42 59 39M20 64C32 57 46 57 58 61"/><path class="wh" d="M27 31C31 26 36 25 40 26L39 30C35 30 32 31 30 34Z"/>`],
    // a mitten, loaded
    snow: ['sky', `<path class="i b" d="M29 9C43 1 63 4 69 17C76 31 68 47 53 49C37 52 23 43 22 29C21 20 23 13 29 9Z"/><path class="i n" d="M33 19C36 15 40 14 44 15M56 37C60 35 62 31 62 27"/>
      <path class="i r" d="M19 43C12 36 22 27 29 35L36 46C47 51 60 49 68 40C76 34 84 42 79 50L70 72L37 75C32 62 26 52 19 43Z"/><path class="i b" d="M33 73L73 69L76 83L36 88Z"/><path class="i n" d="M44 73L46 86M54 72L56 85M64 71L66 84"/>
      <circle class="i b" cx="88" cy="18" r="5"/><circle class="i b" cx="10" cy="66" r="4.4"/><circle class="i b" cx="90" cy="70" r="3.6"/>`],
    // two people made of jelly
    brawl: ['pink', `<path class="i g" d="M17 33C17 19 38 17 41 32C43 42 41 52 42 62C43 75 39 90 31 90C27 90 27 80 25 80C22 80 21 91 16 90C8 88 13 72 14 60C15 50 17 42 17 33Z"/>
      <path class="i v" d="M60 30C61 16 82 17 83 32C83 42 85 50 87 60C89 72 92 88 84 90C79 91 78 80 75 80C72 80 73 91 68 90C60 89 58 74 58 62C58 51 59 40 60 30Z"/>
      <path class="i g" d="M37 47C47 48 54 40 59 33L66 39C60 50 50 58 38 57Z"/><path class="i v" d="M62 58C52 60 45 52 40 44L34 50C40 62 51 69 63 67Z"/>
      <circle class="k" cx="27" cy="33" r="2.6"/><circle class="k" cx="35" cy="32" r="2.6"/><path class="i n" d="M27 41C30 38 33 38 36 41M66 30L72 33M79 29L73 33"/><path class="i r" d="M50 6L54 14L63 12L57 19L62 26L53 24L49 31L46 23L37 23L44 17L40 9L48 13Z"/>`],
    // the house next door is not pleased, and neither is the ground
    hood: ['moss', `<path class="i r" d="M5 41L42 9L87 30L80 39L42 22L12 50Z"/><path class="i w" d="M15 47L42 22L77 38L70 72L20 73Z"/><path class="i c" d="M62 17L72 20L70 31L60 27Z"/>
      <path class="i y" d="M25 46L39 51L36 61L24 59Z"/><path class="i y" d="M68 46L53 51L55 61L66 60Z"/><path class="i n" d="M23 42L40 47M70 42L53 47"/><path class="i d" d="M39 73C39 64 53 63 53 72Z"/>
      <path class="i g" d="M4 74L45 72L52 82L47 95L8 94Z"/><path class="i g" d="M96 70L58 73L64 82L58 94L95 93Z"/>`],
    // pointy end towards the neighbours
    missile: ['steel', `<path class="i y" d="M27 66L11 92L39 76Z"/><path class="i r" d="M30 69L21 84L37 73Z"/><path class="i r" d="M32 46L12 48L19 64L36 60Z"/><path class="i r" d="M54 68L52 88L38 82L42 64Z"/>
      <path class="i b" d="M31 62C36 38 56 17 89 11C84 43 63 64 39 70Z"/><path class="i r" d="M89 11C79 12 70 16 62 20L80 37C85 29 88 20 89 11Z"/>
      <circle class="i s" cx="57" cy="40" r="6.5"/><path class="i w" d="M40 62L45 56L47 63L53 56L54 62L61 55L60 50L52 52L46 52Z"/>`],
    // nobody suspicious here
    gw: ['rust', `<path class="i d" d="M23 34C25 14 76 13 77 33L77 42L22 43Z"/><path class="i w" d="M24 38C36 33 64 32 76 37C80 62 70 88 50 89C30 89 20 63 24 38Z"/><path class="i d" d="M10 37L90 34L91 41L11 44Z"/>
      <circle class="i b" cx="38" cy="52" r="10.5"/><circle class="i b" cx="62" cy="51" r="10.5"/><path class="i n" d="M48 51L52 51"/><circle class="k" cx="41" cy="52" r="3.6"/><circle class="k" cx="65" cy="51" r="3.6"/>
      <path class="i pk" d="M45 56C44 66 56 66 55 56Z"/><path class="i d" d="M50 67C43 64 36 66 30 75C38 78 46 76 50 71C55 76 63 77 71 73C64 64 56 64 50 67Z"/>`],
  };
  const svg = k => `<svg viewBox="0 0 100 100" aria-hidden="true">${(ART[k] || ART.ph)[1]}</svg>`;
  const paper = k => (ART[k] || ['bone'])[0];
  // `tint` goes in a style attribute: the cut shape and the flat colour under it
  LM.EMBLEM = { svg, tint: k => `--paper:var(--cut-${paper(k)});--hue:var(--c-${paper(k)})` };

  // The title: letters cut out of a box and painted. Each sits a little differently.
  const TILT = [[-6, 2, 'tomato'], [3, -3, 'butter'], [-2, 3, 'mint'], [6, -2, 'sky'], [-5, 1, 'pink'], [3, 4, 'butter'], [-4, -2, 'tomato']];
  LM.EMBLEM.title = word => [...word].map((c, i) => {
    const [turn, drop, paint] = TILT[i % TILT.length];
    return `<i style="--turn:${turn}deg;--drop:${drop}px;--paint:var(--c-${paint})">${c}</i>`;
  }).join('');
})();
