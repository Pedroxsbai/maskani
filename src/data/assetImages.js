const images = {
  'property-1': require('../../assets/property-1.png'),
  'property-2': require('../../assets/property-2.png'),
  'property-3': require('../../assets/property-3.png'),
  'property-4': require('../../assets/property-4.png'),
  yassine: require('../../assets/user-yassine.png'),
  imane: require('../../assets/user-imane.png'),
  karim: require('../../assets/user-karim.png'),
  salma: require('../../assets/user-salma.png'),
};

export function getLocalImage(key) {
  return images[key] || images['property-1'];
}
