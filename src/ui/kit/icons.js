/** Font Awesome Free SVGs bundled with the app (no CDN). A new icon name must be added to the list below. */
const solid = import.meta.glob(
  '/node_modules/@fortawesome/fontawesome-free/svgs/solid/{address-card,apple-whole,arrow-down,arrow-up,bars,basket-shopping,bicycle,bolt,book-open,bookmark,bug,burger,cake-candles,calendar-day,camera,camera-retro,car,cat,champagne-glasses,chevron-down,circle-check,circle-info,cloud,cloud-sun,code,comment,compact-disc,copy,crow,crown,cubes,dog,download,dragon,droplet,envelope,eye,eye-slash,face-angry,face-grin-stars,face-grin-tongue,face-kiss-wink-heart,face-laugh-beam,face-sad-tear,face-smile,face-surprise,feather,film,fire,fish,flag,font,gem,ghost,gift,glasses,grip-vertical,guitar,hand-peace,hand-spock,hands-clapping,hat-cowboy,hat-wizard,headphones,heart,heart-crack,hippo,hourglass-half,ice-cream,image,layer-group,leaf,lemon,lightbulb,link,list-check,location-dot,martini-glass,medal,message,minus,moon,mug-hot,music,palette,paw,pen,phone,pizza-slice,plane,plus,print,puzzle-piece,qrcode,rainbow,receipt,ribbon,rocket,ruler,seedling,ship,skull,sliders,snowflake,star,sun,thumbs-up,trash,tree,triangle-exclamation,trophy,umbrella,umbrella-beach,wallet,wand-magic-sparkles,wifi,wind,xmark}.svg',
  { query: '?raw', import: 'default', eager: true },
);
const brands = import.meta.glob('/node_modules/@fortawesome/fontawesome-free/svgs/brands/{github,bluetooth-b}.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const byName = (files) => new Map(Object.entries(files).map(([path, svg]) => [path.split('/').pop().slice(0, -4), svg]));
const SETS = { solid: byName(solid), brands: byName(brands) };

/** SVG source of an icon, or null when it is not in the bundled list. Unset family: solid, then brands. */
export function iconSvg(name, family) {
  if (family === 'brands') return SETS.brands.get(name) ?? null;
  return SETS.solid.get(name) ?? SETS.brands.get(name) ?? null;
}
