const HERO_IMAGES = [
  require("../../assets/img/hero-mountains.jpg"),
  require("../../assets/img/hero-dawn.jpg"),
  require("../../assets/img/hero-dusk.jpg"),
  require("../../assets/img/hero-book.jpg"),
];

export function getStoryHeroImage(storyId) {
  let seed = 0;
  for (let index = 0; index < storyId.length; index += 1) {
    seed = (seed * 31 + storyId.charCodeAt(index)) >>> 0;
  }
  return HERO_IMAGES[seed % HERO_IMAGES.length];
}
