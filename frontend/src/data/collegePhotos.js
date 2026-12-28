/**
 * Photos on the About page. The first one is the large photo at the top.
 * To add a photo: put a WebP (about 200 KB) in public/college, add it here and list it in docs/PHOTO_CREDITS.md.
 * Only use photos you took yourself or whose licence allows it, and always give the credit.
 */
const CC_BY_SA_4 = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const commons = (file) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const COLLEGE_PHOTOS = [
  {
    src: '/college/campus-lawn.webp', width: 1280, height: 722,
    caption: 'The campus lawn with the "I love NSEC" sign',
    alt: 'Green lawn in front of cream and red college buildings, with a yellow "I love NSEC" sign and red flowers in front',
    title: 'Netaji college at Garia', author: 'Siriusblack03', source: commons('Netaji_college_at_Garia.jpg'), licence: CC_BY_SA_4, changes: 'resized',
  },
  {
    src: '/college/campus-from-above.webp', width: 1600, height: 1200,
    caption: 'The garden and buildings from above',
    alt: 'View from above of a lawn with flower beds between white and orange college buildings',
    title: 'NSEC Campus new look', author: 'Vistaindia', source: commons('NSEC_Campus_new_look.jpg'), licence: CC_BY_SA_4, changes: 'resized',
  },
  {
    src: '/college/building-and-garden.webp', width: 1200, height: 1600,
    caption: 'A college building seen across the garden',
    alt: 'Four-storey cream and red building behind a lawn, with leaves and red flowers close to the camera',
    title: 'Netaji college front', author: 'Siriusblack03', source: commons('Netaji_college_front.jpg'), licence: CC_BY_SA_4, changes: 'resized',
  },
  {
    src: '/college/first-year-building.webp', width: 1600, height: 1175,
    caption: 'The First Year Building entrance with flower garlands',
    alt: 'Building entrance with red pillars, and stair railings decorated with orange flower garlands',
    title: 'NSECFirstYearBuilding', author: 'Saptarshi Sengupta', source: commons('NSECFirstYearBuilding.jpg'), licence: CC_BY_SA_4, changes: 'resized, plaque blurred',
  },
  {
    src: '/college/campus-tree.webp', width: 1600, height: 1200,
    caption: 'A tall tree between the campus buildings',
    alt: 'Tall pine-like tree in front of a yellow building with a red roof, framed by two darker buildings',
    title: 'NSECTree1', author: 'Saptarshi Sengupta', source: commons('NSECTree1.jpg'), licence: CC_BY_SA_4, changes: 'resized',
  },
];
